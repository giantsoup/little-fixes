import * as T from "three";
import { rain } from "./room";

/** Sharp enough for beads seen across a room, at a fraction of the pixels. */
const density = 1.5;

/** The living part of the settled workshop: one small quad of rain behind the still picture. */
export function pane(
  front: HTMLCanvasElement,
  window_: T.Mesh,
  view: ImageBitmap,
) {
  const canvas = document.createElement("canvas");
  canvas.id = "rain";
  canvas.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  front.before(canvas);
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!gl) {
    canvas.remove();
    return;
  }
  const program = gl.createProgram();
  for (const [type, source] of [
    [
      gl.VERTEX_SHADER,
      `#version 300 es
      uniform mat4 view;
      in vec3 position;
      in vec2 uv;
      out vec2 at;
      void main() {
        at = vec2(uv.x, 1.0 - uv.y);
        gl_Position = view * vec4(position, 1.0);
      }`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `#version 300 es
      precision highp float;
      in vec2 at;
      out vec4 color;
      ${rain}
      void main() {
        vec3 c = min(rain(at), 1.0);
        color = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
      }`,
    ],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  window_.updateMatrixWorld(true);
  const { position, uv } = window_.geometry.attributes,
    index = window_.geometry.index!;
  const corners = Array.from({ length: index.count }, (_, i) => index.getX(i)),
    v = new T.Vector3();
  const world = corners.map((i) =>
    v
      .fromBufferAttribute(position, i)
      .applyMatrix4(window_.matrixWorld)
      .clone(),
  );
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array(
      world.flatMap((p, i) => [
        p.x,
        p.y,
        p.z,
        uv.getX(corners[i]),
        uv.getY(corners[i]),
      ]),
    ),
    gl.STATIC_DRAW,
  );
  for (const [name, size, from] of [
    ["position", 3, 0],
    ["uv", 2, 12],
  ] as const) {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, from);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.SRGB8_ALPHA8,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    view,
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const time = gl.getUniformLocation(program, "time"),
    place = gl.getUniformLocation(program, "view");
  const crop = new T.Matrix4(),
    full = new T.Matrix4();

  return {
    /** Fits the canvas around the window as this camera sees it. */
    frame(cam: T.Camera, w: number, h: number, top: number) {
      let x0 = w,
        y0 = h,
        x1 = 0,
        y1 = 0;
      for (const p of world) {
        v.copy(p).project(cam);
        const x = ((v.x + 1) / 2) * w,
          y = ((1 - v.y) / 2) * h;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      // A coarse grid keeps the buffer the same size while the view leans.
      const grid = 32;
      x0 = Math.max(0, Math.floor((x0 - 1) / grid) * grid);
      y0 = Math.max(0, Math.floor((y0 - 1) / grid) * grid);
      x1 = Math.min(w, Math.ceil((x1 + 1) / grid) * grid);
      y1 = Math.min(h, Math.ceil((y1 + 1) / grid) * grid);
      const wide = Math.max(1, x1 - x0),
        high = Math.max(1, y1 - y0);
      const k = Math.min(density, devicePixelRatio);
      const W = Math.round(wide * k),
        H = Math.round(high * k);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
        gl.viewport(0, 0, W, H);
      }
      Object.assign(canvas.style, {
        left: x0 + "px",
        top: top + y0 + "px",
        width: wide + "px",
        height: high + "px",
      });
      const sx = w / wide,
        sy = h / high;
      crop.set(
        sx,
        0,
        0,
        sx - 1 - (2 * x0) / wide,
        0,
        sy,
        0,
        1 - sy + (2 * y0) / high,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      );
      full.multiplyMatrices(crop, cam.projectionMatrix);
      full.multiply(cam.matrixWorldInverse);
      gl.uniformMatrix4fv(place, false, full.elements);
      canvas.hidden = false;
    },
    draw(clock: number) {
      gl.uniform1f(time, clock);
      gl.drawArrays(gl.TRIANGLES, 0, world.length);
    },
    hide() {
      canvas.hidden = true;
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
