import * as T from "three";
import spec from "./stage.json";

const { bench, shop, overscan, aspect } = spec;
export const deg = Math.PI / 180;

/** Seat-to-overhead camera path. 0 is the bench, 1 is the workshop. */
export function pose(cam: T.PerspectiveCamera, t: number, ratio: number) {
  const mix = T.MathUtils.lerp;
  const [, back, up] = shop.eye;
  // Orbit the bench while the lens widens, keeping the mat in frame all the way.
  const pitch = mix(90, shop.pitch, t) * deg;
  const wide = Math.max(
    shop.fov,
    2 * Math.atan(Math.tan((shop.fov * deg) / 2) * (1.32 / ratio)) * (1 / deg),
  );
  const near = 2 * Math.atan(bench.height / 2 / bench.eye),
    fov = mix(near, wide * deg, t);
  const look = -back - up / Math.tan(shop.pitch * deg);
  const reach = mix(bench.eye, up / Math.sin(shop.pitch * deg), t);
  cam.position.set(
    0,
    reach * Math.sin(pitch),
    mix(0, look, t) + reach * Math.cos(pitch),
  );
  cam.rotation.set(-pitch, 0, 0);
  cam.fov = fov / deg;
  cam.aspect = ratio;
  cam.near = 1;
  cam.far = 90;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

function lens(t: number) {
  const cam = new T.PerspectiveCamera();
  pose(cam, t, aspect);
  const half =
    t === 0 ? bench.height / 2 / bench.eye : Math.tan((shop.fov * deg) / 2);
  cam.fov = (2 * Math.atan(half * overscan)) / deg;
  cam.updateProjectionMatrix();
  return cam;
}
const project = (cam: T.PerspectiveCamera) =>
  new T.Matrix4().multiplyMatrices(
    cam.projectionMatrix,
    cam.matrixWorldInverse,
  );

/** What the seated camera could see, so the lamp is not painted again on the wall behind it. */
export function sightline(renderer: T.WebGLRenderer, room: T.Mesh[]) {
  const map = new T.WebGLRenderTarget(2048, 1024, {
    format: T.RedFormat,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthTexture: new T.DepthTexture(2048, 1024, T.UnsignedIntType),
  });
  const scene = new T.Scene(),
    cam = lens(1),
    flat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  for (const m of room) {
    const copy = new T.Mesh(m.geometry, flat);
    copy.position.copy(m.position);
    copy.quaternion.copy(m.quaternion);
    copy.scale.copy(m.scale);
    copy.frustumCulled = false;
    scene.add(copy);
  }
  renderer.setRenderTarget(map);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  flat.dispose();
  return map;
}

/** Rain on glass, seen at a point of the window. */
export const rain = `
      uniform sampler2D outside;
      uniform float time;
      vec3 hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1130, 0.0973));
        q += dot(q, q.yxz + 33.33);
        return fract((q.xxy + q.yzz) * q.zyx);
      }
      // Each bead returns its lens slope and coverage.
      vec3 beads(vec2 p, float size, float keep) {
        vec2 cell = floor(p);
        vec3 h = hash(cell);
        vec2 q = fract(p) - 0.5 - (h.xy - 0.5) * 0.62;
        q.y *= 0.82 + 0.3 * h.z;
        float life = smoothstep(0.0, 0.12, fract(h.z * 7.0 + time * 0.021)) * smoothstep(1.0, 0.7, fract(h.z * 7.0 + time * 0.021));
        float r = size * (0.35 + 0.65 * h.x) * step(1.0 - keep, h.y) * life;
        float d = length(q);
        return vec3(q / max(r, 0.001), 1.0) * smoothstep(r, r * 0.72, d) * step(0.02, r);
      }
      vec3 runs(vec2 p, float speed) {
        float col = floor(p.x);
        vec3 h = hash(vec2(col, 7.0));
        float x = fract(p.x) - 0.5;
        float t = time * speed * (0.5 + h.x) + h.y * 9.0;
        float lap = floor(t);
        vec3 k = hash(vec2(col, lap));
        // Drops stick, then slip.
        float f = fract(t);
        float fall = f + 0.055 * sin(f * 19.0 + k.x * 6.0);
        float head = 1.12 - fall * 1.3;
        float wander = (k.y - 0.5) * 0.5 + 0.1 * sin(p.y * 9.0 + k.z * 20.0);
        vec2 q = vec2(x - wander, (p.y - head) * 13.0);
        q.y *= q.y > 0.0 ? 0.62 : 1.1;
        float r = 0.17 + 0.11 * k.z;
        float drop = smoothstep(r, r * 0.7, length(q));
        vec3 res = vec3(q / r, 1.0) * drop;
        float above_ = step(head, p.y) * smoothstep(0.75, 0.0, p.y - head);
        float thread = smoothstep(0.075, 0.02, abs(x - wander)) * above_;
        res += vec3((x - wander) * 8.0, 0.0, 0.5) * thread * (1.0 - drop);
        vec2 b = vec2(x - wander, fract(p.y * 26.0 + k.x) - 0.5);
        b.y *= 0.55;
        float rb = 0.11 * above_ * (0.4 + 0.6 * hash(vec2(floor(p.y * 26.0 + k.x), col)).x);
        res += vec3(b / max(rb, 0.001), 1.0) * smoothstep(rb, rb * 0.6, length(b)) * step(0.02, rb) * (1.0 - drop);
        return res * step(0.2, k.x);
      }
      vec3 rain(vec2 vUv) {
        vec2 p = vUv * vec2(1.32, 1.0);
        vec3 w = beads(p * 62.0, 0.34, 0.62);
        w += beads(p * 31.0 + 4.7, 0.3, 0.5) * (1.0 - w.z);
        w += beads(p * 118.0 + 9.1, 0.36, 0.55) * 0.7 * (1.0 - clamp(w.z, 0.0, 1.0));
        vec3 r = runs(vec2(p.x * 24.0, p.y), 0.085);
        r += runs(vec2(p.x * 33.0 + 0.37, p.y + 0.2), 0.13) * (1.0 - r.z);
        w = mix(w, r, clamp(r.z, 0.0, 1.0));
        float wet = clamp(w.z, 0.0, 1.0);
        vec2 slope = w.xy;
        vec3 fog = textureLod(outside, vUv, 1.4).rgb * 0.95;
        vec3 lens = textureLod(outside, vUv - slope * vec2(0.055, 0.075), 0.0).rgb;
        float up = clamp(slope.y, -1.0, 1.0);
        vec3 col = mix(fog, lens * (0.82 - 0.5 * up) + vec3(0.02, 0.045, 0.1) * (1.0 - up), wet * 0.88);
        col += vec3(0.55, 0.72, 1.0) * smoothstep(0.36, 0.0, length(slope - vec2(-0.32, 0.42))) * wet * 0.34;
        // Dusk outside: deeper blue, with the street lamps left bright.
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        col = mix(vec3(lum), col, 1.18) * mix(0.5, 1.0, smoothstep(0.12, 0.5, lum));
        return max(col, 0.0);
      }`;

/** The attic is real geometry. Its path-traced light is projected back from both viewpoints. */
export function attic(
  seated: T.Texture,
  above: T.Texture,
  outside: T.Texture,
  seen: T.Texture,
) {
  const blend = { value: 0 },
    time = { value: 0 };
  const [x, y, z] = spec.lamp.at;
  const walls = new T.ShaderMaterial({
    uniforms: {
      seated: { value: seated },
      seen: { value: seen },
      above: { value: above },
      fromSeat: { value: project(lens(1)) },
      seatedEye: { value: lens(1).position },
      shadeCenter: { value: new T.Vector3(x, z, -y) },
      fromAbove: { value: project(lens(0)) },
      blend,
    },
    side: T.DoubleSide,
    vertexShader: `
      uniform mat4 fromSeat, fromAbove;
      varying vec4 vSeat, vAbove;
      varying vec3 world;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        world = p.xyz;
        vSeat = fromSeat * p;
        vAbove = fromAbove * p;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D seated, above;
      uniform highp sampler2D seen;
      uniform float blend;
      uniform vec3 seatedEye, shadeCenter;
      varying vec4 vSeat, vAbove;
      varying vec3 world;
      float range(float d) { return 180.0 / (91.0 - (d * 2.0 - 1.0) * 89.0); }
      void main() {
        vec2 a = vSeat.xy / vSeat.w * 0.5 + 0.5, b = vAbove.xy / vAbove.w * 0.5 + 0.5;
        vec2 edge = min(b, 1.0 - b);
        float inside = smoothstep(0.0, 0.015, min(edge.x, edge.y));
        vec4 seat = textureGrad(seated, clamp(a, 0.001, 0.999), dFdx(a), dFdy(a));
        vec4 over = textureGrad(above, clamp(b, 0.001, 0.999), dFdx(b), dFdy(b));
        // Behind the lamp or a leaf there is no painted light, only the dusky wood around it.
        float hidden = 0.0;
        for (int i = 0; i < 4; i++) {
          vec2 o = (vec2(i & 1, i >> 1) - 0.5) * 1.6 / vec2(2048.0, 1024.0);
          hidden += step(range(texture2D(seen, a + o).r) + 0.35, vSeat.w) * 0.25;
        }
        vec3 dusk = min(textureLod(seated, clamp(a + vec2(0.0, -0.05), 0.001, 0.999), 6.0).rgb, vec3(0.013, 0.0062, 0.003));
        seat.rgb = mix(seat.rgb, dusk, hidden);
        vec3 paint = mix(over.rgb, seat.rgb, max(blend, 1.0 - inside));
        // The back of the task lamp turns into view between the two baked views.
        // Give the unphotographed enamel its own light instead of stretching
        // the rim and the wall texture across it at grazing angles.
        vec3 n = normalize(cross(dFdx(world), dFdy(world)));
        vec3 offset = world - shadeCenter;
        if (dot(offset,offset) < 6.4 && blend < 1.0) {
          float facing = dot(n, normalize(seatedEye - world));
          float missing = max(hidden, 1.0-smoothstep(0.0,0.32,facing));
          float diffuse = 0.48 + 0.52*dot(n, normalize(vec3(0.65,1.0,0.2)));
          vec3 enamel = vec3(0.012,0.073,0.031)*diffuse;
          paint = mix(paint,enamel,missing*(1.0-smoothstep(0.83,1.0,blend)));
        }
        gl_FragColor = vec4(paint, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  walls.toneMapped = false;
  const hole = { value: 0 };
  const glass = new T.ShaderMaterial({
    uniforms: { outside: { value: outside }, time, hole },
    vertexShader: `
      varying vec2 at;
      void main() {
        at = vec2(uv.x, 1.0 - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float hole;
      varying vec2 at;
      ${rain}
      void main() {
        // At rest the panes are open, and pane.ts draws the rain behind them.
        if (hole > 0.5) { gl_FragColor = vec4(0.0); return; }
        gl_FragColor = vec4(rain(at), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  glass.toneMapped = false;
  return { walls, glass, blend, time, hole };
}
