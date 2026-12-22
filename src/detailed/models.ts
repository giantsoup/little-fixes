import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { midpoint, points, isHole, type XY } from "../game";
import { wireColor } from "../scene";
import type { Part } from "../circuit";

// Board space: 45 × 35 units, contact face at z = 0. Real boards are 8–10 mm thick. Beside the meter this one
// reads as a full-size 170 mm board, so it takes that board's proportion (about 5%) rather than a mini's 18%.
export const boardDepth = 2.4;
/** Where a lead lands. Terminals take it under their brass screw. */
export const landing = (id: string): XY =>
  isHole(id) ? points[id] : { x: points[id].x, y: points[id].y + 1.701 };

function soften(ctx: CanvasRenderingContext2D, size: number) {
  const image = ctx.createImageData(size, size);
  const edge = (v: number) => {
    const d = Math.min(v, 1 - v) / 0.2;
    return d >= 1 ? 1 : d * d * (3 - 2 * d);
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      image.data[(y * size + x) * 4 + 3] =
        255 * edge((x + 0.5) / size) * edge((y + 0.5) / size);
  ctx.putImageData(image, 0, 0);
}
/** Soft darkening where an object meets the surface below it. */
export function contactShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  soften(canvas.getContext("2d")!, 96);
  const mat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    color: 0x000000,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    toneMapped: false,
  });
  const geo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  return () => {
    const m = new T.Mesh(geo, mat);
    m.renderOrder = 1;
    return m;
  };
}
export function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 12; i++)
    g.addColorStop(i / 12, `rgba(255,255,255,${(1 - i / 12) ** 2.6})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}

function lettering() {
  const canvas = document.createElement("canvas"),
    k = 40;
  canvas.width = 45 * k;
  canvas.height = 35 * k;
  const ctx = canvas.getContext("2d")!;
  ctx.font = `700 ${1.28 * k}px "Space Mono", ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#140c06";
  const put = (text: string, x: number, y: number) =>
    ctx.fillText(text, (x + 22.5) * k, (y + 17.5) * k);
  for (let i = 1; i <= 17; i++)
    for (const y of [-16.35, 16.4]) put(String(i), points["A" + i].x, y);
  for (const l of "ABCDEFGHIJ")
    for (const x of [-21.75, 21.75]) put(l, x, points[l + 1].y);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const m = new T.Mesh(
    new T.PlaneGeometry(45, 35),
    new T.MeshStandardMaterial({
      map,
      transparent: true,
      roughness: 0.9,
      envMapIntensity: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  m.position.z = 0.03;
  m.receiveShadow = true;
  return m;
}

/** Moulded sockets are modelled, so they catch light and stay sharp at full zoom. */
export function breadboard() {
  const group = new T.Group();
  const verts: number[] = [],
    colors: number[] = [];
  type Corner = [number, number, number];
  const ivory = new T.Color(0xf3e6cd),
    shade = (k: number, warm = 0) =>
      new T.Color(
        ivory.r * k,
        ivory.g * k * (1 - warm * 0.18),
        ivory.b * k * (1 - warm * 0.4),
      );
  function quad(q: Corner[], tones: T.Color[]) {
    for (const i of [0, 1, 3, 1, 2, 3]) {
      verts.push(...q[i]);
      colors.push(tones[i].r, tones[i].g, tones[i].b);
    }
  }
  const lit = shade(1),
    rim = shade(0.9),
    deep = shade(0.36, 1),
    dark = new T.Color(0x060302),
    metal = new T.Color(0x3d2b1a);
  for (const [id, point] of Object.entries(points)) {
    if (!isHole(id)) continue;
    const x = point.x,
      y = -point.y;
    const square = (r: number, z: number): Corner[] => [
      [x - r, y - r, z],
      [x + r, y - r, z],
      [x + r, y + r, z],
      [x - r, y + r, z],
    ];
    const edge = square(1.27, 0);
    for (const c of edge) {
      if (Math.abs(c[0]) > 21.58) c[0] = Math.sign(x) * 21.9;
      if (Math.abs(c[1]) > 15.23) c[1] = Math.sign(y) * 16.9;
      if (Math.abs(c[1]) < 2.55) c[1] = Math.sign(y) * 2.5;
    }
    const lip = square(0.86, 0),
      bevel = square(0.76, -0.12),
      throat = square(0.55, -0.95),
      floor = square(0.5, -1.9);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad([edge[i], edge[j], lip[j], lip[i]], [lit, lit, lit, lit]);
      quad([lip[i], lip[j], bevel[j], bevel[i]], [lit, lit, rim, rim]);
      quad([bevel[i], bevel[j], throat[j], throat[i]], [rim, rim, deep, deep]);
      quad(
        [throat[i], throat[j], floor[j], floor[i]],
        [metal, metal, dark, dark],
      );
    }
    quad(floor, [dark, dark, dark, dark]);
  }
  const face = new T.BufferGeometry();
  face.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  face.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  face.computeVertexNormals();
  const plastic = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.5,
    envMapIntensity: 0.6,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
  });
  const body = new T.MeshPhysicalMaterial({
    color: ivory,
    roughness: 0.42,
    clearcoat: 0.25,
    clearcoatRoughness: 0.45,
  });
  const add = (geo: T.BufferGeometry, mat: T.Material, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(0, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  add(face, plastic);
  for (const s of [-1, 1]) {
    const shell = new RoundedBoxGeometry(45, 15.6, boardDepth, 5, 0.6);
    // Open the flat cap where the sockets sit.
    const p = shell.getAttribute("position"),
      keep: number[] = [];
    for (let i = 0; i < p.count; i += 3)
      if (![0, 1, 2].every((j) => p.getZ(i + j) > boardDepth / 2 - 1e-4))
        keep.push(i, i + 1, i + 2);
    shell.setIndex(keep);
    add(shell, body, s * 9.7, -boardDepth / 2);
  }
  const trench = body.clone();
  trench.color = shade(0.62, 0.5);
  add(
    new T.BoxGeometry(44.6, 4.4, boardDepth - 1.1),
    trench,
    0,
    -boardDepth / 2 - 0.55,
  );
  group.add(lettering());
  return group;
}

const cache = new Map<string, T.Material>();
function paint(key: string, make: () => T.Material) {
  let m = cache.get(key);
  if (!m) cache.set(key, (m = make()));
  return m;
}
export function disposePaint() {
  cache.forEach((m) => m.dispose());
  cache.clear();
}
export const vinyl = (color: number) =>
  paint("vinyl" + color, () => {
    // The Simple palette is tuned flat; under lamplight these need deeper pigment.
    const c = new T.Color(color),
      hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1), hsl.l * 0.8);
    return new T.MeshPhysicalMaterial({
      color: c,
      roughness: 0.36,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
    });
  });
const steel = () =>
  paint(
    "steel",
    () =>
      new T.MeshStandardMaterial({
        color: 0xcfc6b8,
        metalness: 1,
        roughness: 0.28,
      }),
  );
const boot = () =>
  paint(
    "boot",
    () => new T.MeshStandardMaterial({ color: 0x141213, roughness: 0.48 }),
  );
const gloss = (color: number) =>
  paint(
    "gloss" + color,
    () =>
      new T.MeshPhysicalMaterial({
        color,
        roughness: 0.35,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2,
      }),
  );

function solid(
  g: T.Group,
  geo: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

const bodyProfile = (() => {
  const p: T.Vector2[] = [new T.Vector2(0, -3.35)];
  for (let i = 0; i <= 40; i++) {
    const t = i / 20 - 1,
      end = Math.abs(t);
    const round = end > 0.86 ? Math.sqrt(1 - ((end - 0.86) / 0.14) ** 2) : 1;
    const barrel = 1.12 + 0.3 * T.MathUtils.smoothstep(end, 0.5, 0.72);
    p.push(new T.Vector2(Math.max(0.3, barrel * round), t * 3.35));
  }
  p.push(new T.Vector2(0, 3.35));
  return p;
})();
const bands: Record<number, number[]> = {
  330: [0xd9621a, 0xd9621a, 0x5a2a14],
  680: [0x1c55b4, 0x73767c, 0x5a2a14],
  1000: [0x5a2a14, 0x171413, 0xb3190e],
};
/** Ceramic body with colour bands, along X. */
export function resistor(ohms: number) {
  const g = new T.Group();
  solid(
    g,
    new T.LatheGeometry(bodyProfile, 28).rotateZ(Math.PI / 2),
    gloss(0xd9ae70),
  );
  [...bands[ohms], 0xb8862f].forEach((c, i) => {
    const x = [-2.25, -0.75, 0.35, 2.25][i],
      r = (i === 0 || i === 3 ? 1.42 : 1.12) + 0.025;
    solid(
      g,
      new T.CylinderGeometry(r, r, 0.62, 28, 1, true).rotateZ(Math.PI / 2),
      gloss(c),
      x,
    );
  });
  return g;
}
/** The jack and grip both have straight strain reliefs. Cubics preserve their
 * tangents and stay within the height range of the controls, above the mat. */
export function meterCord(
  jack: T.Vector3,
  tail: T.Vector3,
  lead: T.Vector3,
  drop: number,
  rest: number,
  lane?: number,
) {
  const path = new T.CurvePath<T.Vector3>();
  const side = lane ?? tail.x;
  const bottom = new T.Vector3((side + jack.x) / 2, rest, drop);
  const reach = (side - jack.x) * 0.35;
  const exit = jack
    .clone()
    .add(new T.Vector3(0, -0.036, (drop - jack.z) * 0.87));
  const v = new T.Vector3(reach, 0, 0);
  path.add(new T.CubicBezierCurve3(jack, exit, bottom.clone().sub(v), bottom));
  const bend = tail.clone().add(lead);
  if (lane === undefined) {
    path.add(
      new T.CubicBezierCurve3(bottom, bottom.clone().add(v), bend, tail),
    );
  } else {
    // Round the lower corner of the meter, then run beside the case.
    const turn = new T.Vector3(lane, rest, drop - 0.42);
    const along = new T.Vector3(0, 0, 0.27);
    path.add(
      new T.CubicBezierCurve3(
        bottom,
        bottom.clone().add(v),
        turn.clone().add(along),
        turn,
      ),
    );
    const gap = turn.z - bend.z;
    if (gap > 1.3) {
      const high = new T.Vector3(
        lane,
        bend.y * 0.6 + rest * 0.4,
        bend.z + Math.min(1, gap / 2),
      );
      path.add(
        new T.CubicBezierCurve3(
          turn,
          turn.clone().sub(along),
          high.clone().add(along),
          high,
        ),
      );
      path.add(
        new T.CubicBezierCurve3(
          high,
          high.clone().sub(along.clone().multiplyScalar(3)),
          bend,
          tail,
        ),
      );
    } else {
      path.add(
        new T.CubicBezierCurve3(turn, turn.clone().sub(along), bend, tail),
      );
    }
  }
  return path;
}
export function cable(
  pts: T.Vector3[] | T.Curve<T.Vector3>,
  radius: number,
  color: number,
  steps = 40,
) {
  const geo = new T.TubeGeometry(
    Array.isArray(pts)
      ? new T.CatmullRomCurve3(pts, false, "centripetal")
      : pts,
    steps,
    radius,
    10,
  );
  const m = new T.Mesh(geo, vinyl(color));
  m.castShadow = m.receiveShadow = true;
  return m;
}
const pin = new T.CylinderGeometry(0.72, 0.9, 2.5, 18).rotateX(Math.PI / 2);
const collar = new T.CylinderGeometry(0.62, 0.72, 0.5, 18).rotateX(Math.PI / 2);

export function part(p: Part) {
  const g = new T.Group();
  const a = landing(p.a),
    b = landing(p.b),
    m = midpoint(p);
  if (p.kind === "resistor") {
    const angle = Math.atan2(a.y - b.y, b.x - a.x),
      z = 2.5,
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    const body = resistor(p.ohms!);
    body.position.set(m.x, -m.y, z);
    body.rotation.z = angle;
    g.add(body);
    for (const [q, s] of [
      [a, -1],
      [b, 1],
    ] as const) {
      const lead = new T.CatmullRomCurve3(
        [
          new T.Vector3(q.x, -q.y, -1.2),
          new T.Vector3(q.x, -q.y, z - 1.1),
          new T.Vector3(q.x - s * dx * 0.5, -q.y - s * dy * 0.5, z - 0.12),
          new T.Vector3(q.x - s * dx * 1.2, -q.y - s * dy * 1.2, z),
          new T.Vector3(m.x + s * dx * 3.1, -m.y + s * dy * 3.1, z),
        ],
        false,
        "centripetal",
      );
      solid(g, new T.TubeGeometry(lead, 24, 0.24, 8), steel());
    }
    return g;
  }
  const span = Math.hypot(a.x - b.x, a.y - b.y),
    top = 3.4 + Math.min(4.2, span * 0.24);
  const lift = (q: XY, z: number) => new T.Vector3(q.x, -q.y, z);
  const blend = (q: XY, k: number, z: number) =>
    new T.Vector3(q.x + (m.x - q.x) * k, -(q.y + (m.y - q.y) * k), z);
  g.add(
    cable(
      [
        lift(a, 1.6),
        lift(a, 2.9),
        blend(a, 0.45, top * 0.92),
        lift(m, top),
        blend(b, 0.45, top * 0.92),
        lift(b, 2.9),
        lift(b, 1.6),
      ],
      0.6,
      wireColor(p),
      36,
    ),
  );
  for (const q of [a, b]) {
    solid(g, pin, boot(), q.x, -q.y, 1.1);
    solid(g, collar, steel(), q.x, -q.y, 2.5);
  }
  return g;
}
/** Parts resting in a bin, in the bin's own 1.5 × 1.5 footprint. */
export function stock(kind: string) {
  const g = new T.Group();
  if (kind === "wire") {
    [0xc3200f, 0x1f78b8, 0xe0a51d].forEach((c, i) => {
      const r = 0.52 - i * 0.13,
        pts = Array.from({ length: 9 }, (_, k) => {
          const a = Math.PI * (k / 8);
          return new T.Vector3(
            -Math.cos(a) * r,
            0.17 + i * 0.03,
            0.2 - Math.sin(a) * r * 1.05,
          );
        });
      g.add(cable(pts, 0.036, c, 24));
      for (const s of [-1, 1])
        solid(
          g,
          new T.CylinderGeometry(0.05, 0.05, 0.13, 14).rotateX(Math.PI / 2),
          boot(),
          s * r,
          0.17 + i * 0.03,
          0.22,
        );
    });
  } else
    for (let i = 0; i < 3; i++) {
      const r = resistor(Number(kind));
      r.rotation.x = -Math.PI / 2;
      r.scale.setScalar(0.098);
      r.position.set((i - 1) * 0.02, 0.21, -0.46 + i * 0.29);
      r.rotation.z = (i - 1) * 0.03;
      g.add(r);
      solid(
        g,
        new T.CylinderGeometry(0.016, 0.016, 1.2, 8).rotateZ(Math.PI / 2),
        steel(),
        (i - 1) * 0.02,
        0.21,
        -0.46 + i * 0.29,
      );
    }
  return g;
}
export function release(root: T.Object3D) {
  root.removeFromParent();
  root.traverse((o) => {
    if (o instanceof T.Mesh && o.geometry !== pin && o.geometry !== collar)
      o.geometry.dispose();
  });
}
