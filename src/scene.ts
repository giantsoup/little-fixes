import {
  points,
  isHole,
  midpoint,
  kind,
  wireColor,
  type Board,
  type Job,
} from "./game";
import { gadget } from "./gadgets";
import { type Part } from "./circuit";
import { box, curve, disc, paint, tube, type Shape } from "./solids";

const dark = 0x253337;
/** Collects coloured shapes into one mesh. Board coordinates run down the page. */
export function model() {
  const out: number[] = [];
  return {
    out,
    add(shape: Shape, color: number, x = 0, y = 0, z = 0, turn = 0) {
      const rgb = paint(color),
        c = Math.cos(turn),
        s = Math.sin(turn);
      for (let i = 0; i < shape.length; i += 6) {
        const [px, py, pz, nx, ny, nz] = shape.slice(i, i + 6);
        out.push(
          px * c - py * s + x,
          px * s + py * c - y,
          pz + z,
          nx * c - ny * s,
          nx * s + ny * c,
          nz,
          ...rgb,
        );
      }
    },
  };
}
function breadboard() {
  const { out, add } = model();
  add(box(45, 35, 7.8, 0.72), 0x939c98, 0, 0.27, -4.6);
  add(box(44.6, 33, 2, 0.4), 0xb3b8b3, 0, 0, -2.7);
  for (const k of [-1, 1]) {
    add(box(45, 15.26, 3, 0.58), 0xfdfbf2, 0, k * 9.87, -1.5);
    add(box(44.7, 0.8, 1, 0.2), 0xd2d4c9, 0, k * 1.9, -0.97);
  }
  return out;
}
/** The socket rings are flat colour, and only their faces can be seen. */
function sockets() {
  const { out, add } = model();
  for (const [s, z, color] of [
    [1.61, 0.05, 0xc3c6bf],
    [1.21, 0.09, 0x617174],
    [0.91, 0.13, 0x263137],
  ]) {
    const h = s / 2;
    const face = [
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, -h],
      [h, h],
      [-h, h],
    ].flatMap(([x, y]) => [x, y, 0, 0, 0, 1]);
    for (const [id, p] of Object.entries(points))
      if (isHole(id)) add(face, color, p.x, p.y, z);
  }
  return out;
}
function part(p: Part) {
  const { out, add } = model();
  const a = points[p.a],
    b = points[p.b],
    m = midpoint(p),
    r = p.kind === "resistor";
  const color = r ? 0x82888d : wireColor(p);
  add(
    tube(
      curve([a.x, -a.y, 1.4], [m.x, -m.y, 3.2], [b.x, -b.y, 1.4], 16),
      r ? 0.25 : 0.57,
      10,
    ),
    color,
  );
  for (const q of [a, b]) {
    add(disc(0.91, 1.04, 40), dark, q.x, q.y, 0.63);
    add(disc(0.66, 0.7, 40), color, q.x, q.y, 1.35);
  }
  if (!r) return out;
  const angle = Math.atan2(a.y - b.y, b.x - a.x);
  const band = (x: number, w: number, c: number, rad: number) =>
    add(
      disc(rad, w, 18, rad, true),
      c,
      m.x + x * Math.cos(angle),
      m.y - x * Math.sin(angle),
      3.2,
      angle,
    );
  band(0, 6.3, 0xeac990, 1.06);
  for (const i of [-1, 1]) band(i * 2.43, 1.43, 0xe5bd83, 1.2);
  const colors =
    p.ohms === 680
      ? [0x1257be, 0x717989, 0x733924]
      : p.ohms === 330
        ? [0xf47720, 0xf47720, 0x733924]
        : [0x733924, 0x242124, 0xd02514];
  [...colors, 0xb5892b].forEach((c, i) =>
    band(
      [-2.32, -1.13, 0.1, 2.19][i],
      0.55,
      c,
      i === 0 || i === 3 ? 1.22 : 1.1,
    ),
  );
  return out;
}
function meter(volts: boolean) {
  const { out, add } = model();
  add(box(84, 167, 40, 6), 0xde9226, 0, 1, 20);
  add(box(84, 165, 12, 6), 0xffc541, 0, 0, 39);
  add(box(74, 154, 4, 2), 0x263438, 0, -1, 44);
  add(box(66, 36, 3, 1.4), 0x121c1e, 0, -44, 46);
  add(box(62, 32, 2, 0.8), 0xc0d2b5, 0, -44, 48);
  add(disc(22, 4, 40), 0x11191e, 0, 15, 47);
  add(disc(19, 4, 40), 0x4b585c, 0, 15, 50);
  for (const i of [-1, 1]) {
    add(disc(8, 4, 40), i === 1 ? 0xe94b37 : 0x161a1d, i * 19, 62, 48);
    add(disc(5, 3, 40), 0x161c1e, i * 19, 62, 51);
  }
  const a = volts ? -0.63 : 0.63;
  add(box(10, 39, 5, 2), 0x647276, 0, 15, 54, a);
  add(
    box(4, 7, 2, 0.6),
    0xffcc51,
    -Math.sin(a) * 14,
    15 - Math.cos(a) * 14,
    57,
  );
  return out;
}

/** Everything in Simple is a painted mesh under one lamp, so it needs one short shader. */
const vertex = `
  attribute vec3 position, normal, color;
  uniform vec3 place;
  uniform vec2 view;
  varying vec3 n, tint;
  void main() {
    n = normal;
    tint = color;
    vec3 p = position * place.z + vec3(place.xy, 0.0);
    gl_Position = vec4(p.xy / view * 2.0 - 1.0, -p.z / 4000.0, 1.0);
  }`;
const fragment = `
  precision highp float;
  uniform float lit;
  uniform vec4 glow;
  varying vec3 n, tint;
  void main() {
    // A warm key from the upper left, over even fill.
    vec3 key = vec3(1.0, 0.930, 0.855) * 1.76 * max(0.0, dot(normalize(n), normalize(vec3(-3.0, 6.0, 9.0))));
    vec3 c = tint * glow.rgb * mix(vec3(1.0), (key + 1.78) / 3.14159265, lit);
    c = clamp(c, 0.0, 1.0);
    gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), glow.a);
  }`;
const plain = [1, 1, 1, 1];

export function scene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: true })!;
  if (!gl) throw Error("WebGL is unavailable.");
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  const attributes = ["position", "normal", "color"];
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const place = at("place"),
    view = at("view"),
    lit = at("lit"),
    glow = at("glow");
  gl.enable(gl.DEPTH_TEST);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
  attributes.forEach((_, i) => gl.enableVertexAttribArray(i));

  function upload(data: number[]) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { buffer, count: data.length / 9 };
  }
  type Mesh = ReturnType<typeof upload>;
  function show(mesh: Mesh, light = 0, color = plain) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    attributes.forEach((_, i) =>
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12),
    );
    gl.uniform1f(lit, light);
    gl.uniform4fv(glow, color);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }
  const board = upload(breadboard()),
    holes = upload(sockets()),
    volts = upload(meter(true)),
    ohms = upload(meter(false));
  const gadgets = new Map(
    (["practice", "radio", "robot"] as const).map((id) => {
      const g = gadget(id);
      return [
        id as string,
        {
          shell: upload(g.shell),
          lens: upload(g.lens),
          halo: upload(g.halo),
          light: g.light,
          units: g.units,
        },
      ];
    }),
  );
  const pieces = new Map<string, { key: string; mesh: Mesh }>();
  let w = 0,
    h = 0;
  /** Moves the origin to the middle of an element. Hidden elements draw nothing. */
  function over(el: Element, units: number) {
    const r = el.getBoundingClientRect();
    gl.uniform3f(
      place,
      r.x + r.width / 2,
      h - r.y - r.height / 2,
      r.width / units,
    );
    return r.width > 0;
  }
  function show3(id: string, el: Element | null, ma: number) {
    const g = gadgets.get(id)!;
    if (!el || !over(el, g.units)) return;
    const { lens, halo } = g.light(ma);
    show(g.shell);
    show(g.lens, 0, lens);
    if (!halo[3]) return;
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    show(g.halo, 0, halo);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  function draw(b: Board, j: Job, ma: number, shelf: boolean, done: string[]) {
    const ratio = Math.min(2, window.devicePixelRatio);
    w = innerWidth;
    h = innerHeight;
    const wide = Math.floor(w * ratio),
      high = Math.floor(h * ratio);
    if (canvas.width !== wide || canvas.height !== high) {
      canvas.width = wide;
      canvas.height = high;
    }
    gl.viewport(0, 0, wide, high);
    gl.uniform2f(view, w, h);
    // Bending a single wire should leave every other mesh on the GPU.
    const removed = new Set(pieces.keys());
    for (const p of b.parts) {
      const key = JSON.stringify(p);
      removed.delete(p.id);
      const current = pieces.get(p.id);
      if (current?.key === key) continue;
      if (current) gl.deleteBuffer(current.mesh.buffer);
      pieces.set(p.id, { key, mesh: upload(part(p)) });
    }
    for (const id of removed) {
      gl.deleteBuffer(pieces.get(id)!.mesh.buffer);
      pieces.delete(id);
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const area = document.getElementById("space")!.getBoundingClientRect();
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(
      Math.floor(area.left * ratio),
      Math.floor((h - area.bottom) * ratio),
      Math.max(0, Math.floor(area.width * ratio)),
      Math.max(0, Math.floor(area.height * ratio)),
    );
    if (over(document.querySelector("#board")!, 45)) {
      show(board, 1);
      show(holes);
      for (const { mesh } of pieces.values()) show(mesh, 1);
    }
    show3(kind(j), document.querySelector("#gadget"), ma);
    gl.disable(gl.SCISSOR_TEST);
    if (over(document.querySelector("#meter")!, 84))
      show(b.mode === "V" ? volts : ohms, 1);
    if (shelf)
      for (const id of ["robot", "radio"])
        if (done.includes(id)) show3(id, document.querySelector("#s-" + id), 4);
  }
  return draw;
}
