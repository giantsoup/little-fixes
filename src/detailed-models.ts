import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { points, isHole } from "./game";

const pi = Math.PI;
const brass = 0xe6aa55,
  bronze = 0x8c532d,
  tin = 0xd8bda3,
  seam = 0x362322,
  red = 0xc63721;
type Finish = "metal" | "paint" | "rubber";
type Profile = [number, number][];

// Batch by surface finish, preserving smooth normals and the indices of turned parts.
function assembly(group: T.Group) {
  const buckets = new Map<
    Finish,
    { p: number[]; n: number[]; c: number[]; i: number[] }
  >();
  function add(
    geo: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    finish: Finish = "paint",
  ) {
    let b = buckets.get(finish);
    if (!b) {
      b = { p: [], n: [], c: [], i: [] };
      buckets.set(finish, b);
    }
    const origin = b.p.length / 3,
      p = geo.getAttribute("position"),
      n = geo.getAttribute("normal"),
      rgb = geo.getAttribute("color"),
      base = new T.Color(color);
    for (let j = 0; j < p.count; j++) {
      b.p.push(p.getX(j) + x, p.getY(j) + y, p.getZ(j) + z);
      b.n.push(n.getX(j), n.getY(j), n.getZ(j));
      if (rgb)
        b.c.push(
          rgb.getX(j) * base.r,
          rgb.getY(j) * base.g,
          rgb.getZ(j) * base.b,
        );
      else b.c.push(base.r, base.g, base.b);
    }
    for (let j = 0; j < (geo.index?.count ?? p.count); j++)
      b.i.push(origin + (geo.index ? geo.index.getX(j) : j));
    geo.dispose();
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    f: Finish = "paint",
    angle = 0,
  ) {
    add(
      (r
        ? new RoundedBoxGeometry(w, h, d, 2, r)
        : new T.BoxGeometry(w, h, d)
      ).rotateZ(angle),
      c,
      x,
      y,
      z,
      f,
    );
  }
  function disc(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    f: Finish = "metal",
  ) {
    add(new T.CylinderGeometry(r, r, d, 48).rotateX(pi / 2), c, x, y, z, f);
  }
  function ring(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    f: Finish = "metal",
  ) {
    add(new T.TorusGeometry(r, t, 8, 48), c, x, y, z, f);
  }
  function ball(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    f: Finish = "metal",
  ) {
    add(
      new T.SphereGeometry(r, r > 2 ? 24 : 12, r > 2 ? 16 : 8),
      c,
      x,
      y,
      z,
      f,
    );
  }
  function turn(
    c: number,
    x: number,
    y: number,
    z: number,
    profile: Profile,
    f: Finish = "metal",
    angle = 0,
  ) {
    add(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        48,
      ).rotateZ(angle),
      c,
      x,
      y,
      z,
      f,
    );
  }
  function finish() {
    for (const [surface, b] of buckets) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
      geometry.setAttribute("normal", new T.Float32BufferAttribute(b.n, 3));
      geometry.setAttribute("color", new T.Float32BufferAttribute(b.c, 3));
      geometry.setIndex(b.i);
      const [metalness, roughness] =
        surface === "metal"
          ? [0.62, 0.32]
          : surface === "paint"
            ? [0.14, 0.36]
            : [0, 0.74];
      group.add(
        new T.Mesh(
          geometry,
          new T.MeshStandardMaterial({
            vertexColors: true,
            metalness,
            roughness,
          }),
        ),
      );
    }
  }
  return { add, box, disc, ring, ball, turn, finish };
}

export function robot() {
  const group = new T.Group();
  group.name = "robot";
  const { add, box, disc, ring, ball, turn, finish } = assembly(group);
  // Rolled seams separate the enamel skirt, riveted belt and spun dome.
  turn(seam, 0, 0, 0, [
    [0, -23],
    [18, -23],
    [20, -22],
    [20, 4],
    [0, 4],
  ]);
  turn(
    red,
    0,
    0,
    0,
    [
      [17, -22.5],
      [19.6, -22.1],
      [20.65, -21.4],
      [21, -20],
      [20.2, -2],
      [20, -1.5],
    ],
    "paint",
  );
  turn(bronze, 0, 0, 0, [
    [18, -22.8],
    [20, -22.35],
    [20.45, -21.8],
    [20.5, -21.5],
  ]);
  const dome: Profile = [[20, 2.4]];
  for (let j = 0; j <= 24; j++)
    dome.push([20 * Math.cos((j * pi) / 48), 4 + 22 * Math.sin((j * pi) / 48)]);
  turn(0xc7b09e, 0, 0, 0, dome);
  turn(seam, 0, 0, 0, [
    [20, -3],
    [20.5, -2.7],
    [20.5, 2.6],
    [20, 3],
  ]);
  turn(tin, 0, 0, 0, [
    [20.45, -2.5],
    [20.8, -2.1],
    [20.8, 2],
    [20.4, 2.5],
  ]);
  for (const y of [-2.15, 2.12])
    turn(0xf2d6ad, 0, y, 0, [
      [20.7, -0.18],
      [20.9, 0],
      [20.7, 0.18],
    ]);
  for (const x of [-18, -11, 0, 11, 18]) {
    const z = Math.sqrt(20.8 ** 2 - x * x);
    ball(seam, x, 0, z, 0.85);
    ball(brass, x, 0.08, z + 0.34, 0.66);
  }
  turn(bronze, 0, 26, 0, [
    [2.6, -0.5],
    [2.4, 0.6],
    [1.15, 1],
    [1.15, 2],
  ]);
  turn(brass, 0, 27, 0, [
    [0.82, 0],
    [0.82, 6],
  ]);
  ball(brass, 0, 33.8, 0, 3.32);
  ball(0xffefbd, -1.22, 35.25, 2.57, 0.64);
  for (const s of [-1, 1]) {
    // Two-stage boots with a dark sole and rolled toe cap.
    const x = s * 14;
    turn(
      bronze,
      x,
      -28,
      0,
      [
        [4.8, -4],
        [4.2, 3],
        [4.4, 7],
        [0, 7],
      ],
      "metal",
      s * 0.12,
    );
    turn(tin, x, -28, 0, [
      [4.9, -2],
      [4.7, -1.5],
      [4.25, 2.8],
      [4.5, 3.2],
    ]);
    turn(seam, x, -34, 1, [
      [0, -2],
      [6.5, -2],
      [6.6, -0.6],
      [6, 1],
    ]);
    turn(tin, x, -34, 1, [
      [6.65, -0.8],
      [6.55, 0.6],
      [6, 2.4],
      [5.1, 3.5],
      [4.8, 3.9],
    ]);
    turn(brass, x, -34, 1, [
      [6.5, -1],
      [6.8, -0.65],
      [6.55, -0.27],
    ]);
    turn(bronze, x, -30, 1, [
      [4.8, -0.5],
      [5.25, 0],
      [4.8, 0.52],
    ]);
    ball(bronze, 22 * s, -3, 0, 4.65);
    ball(brass, 22.45 * s, -2.7, 0.55, 4.22);
    turn(
      seam,
      20.8 * s,
      -3,
      0,
      [
        [4.7, -0.52],
        [4.85, 0],
        [4.7, 0.52],
      ],
      "metal",
      pi / 2,
    );
    const angle = s * 0.77;
    turn(
      bronze,
      28 * s,
      -8.7,
      0,
      [
        [2.5, -6.5],
        [3.1, -5.5],
        [3.1, 4.5],
        [2.5, 6],
      ],
      "metal",
      angle,
    );
    turn(
      red,
      28 * s,
      -8.7,
      0,
      [
        [3, -4.65],
        [3.35, -4.3],
        [3.35, 3.5],
        [3, 3.95],
      ],
      "paint",
      angle,
    );
    const arc = new T.TorusGeometry(3.6, 1.23, 10, 36, pi * 1.45).rotateZ(
      s === 1 ? -0.14 : -0.45 * pi + 0.14,
    );
    add(arc, tin, s * 32.5, -15.3, 0.3, "metal");
    for (const a of [0, 1.45 * pi]) {
      const theta = a + (s === 1 ? -0.14 : -0.45 * pi + 0.14);
      ball(
        tin,
        s * 32.5 + 3.6 * Math.cos(theta),
        -15.3 + 3.6 * Math.sin(theta),
        0.3,
        1.23,
      );
    }
    for (const y of [-5, 5]) {
      const px = s * (y < 0 ? 10 : 16),
        pz = Math.sqrt(20 ** 2 - px ** 2);
      ball(seam, px, y, pz + 0.3, 0.94);
      ball(brass, px, y + 0.12, pz + 0.71, 0.68);
    }
  }
  for (const y of [-7.15, -9.9, -12.65]) {
    const z = 20.2 + (-y - 2) * 0.044;
    box(0xe7643e, 0, y - 0.32, z, 8.5, 1.52, 0.48, 0.23);
    box(0x281a19, 0, y, z + 0.18, 8.4, 1.36, 0.48, 0.23, "rubber");
  }
  // Seeded flecks of exposed metal follow the tapered body, clustered by the hem.
  let seed = 143;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 125; i++) {
    const a = (random() - 0.5) * 2.65,
      y = -19.9 + random() ** 1.65 * 16.6;
    if (Math.abs(a) < 0.25 && y > -14) continue;
    const r = 20.2 + ((-y - 2) * 0.8) / 18;
    const chip = new T.CircleGeometry(0.08 + random() ** 3 * 0.53, 5)
      .scale(1, 0.3 + random(), 1)
      .rotateZ(random() * pi)
      .rotateY(a);
    add(
      chip,
      [tin, bronze, 0x75251b, 0xf48b58][i % 4],
      Math.sin(a) * (r + 0.06),
      y,
      Math.cos(a) * (r + 0.06),
      "metal",
    );
  }
  const eye = 12.3;
  disc(seam, 0, eye, 18, 9.2, 6);
  disc(bronze, 0, eye, 21, 8.9, 1.5);
  ring(brass, 0, eye, 21.65, 8.22, 0.76);
  disc(brass, 0, eye, 21.8, 7.95, 1);
  ring(seam, 0, eye, 22.45, 6.22, 0.62);
  ring(0xffdb85, 0, eye, 22.77, 5.86, 0.23);
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    ball(0x553321, 7.35 * Math.sin(a), eye + 7.35 * Math.cos(a), 22.3, 0.39);
  }
  ball(0xfff0c8, -2.24, eye + 2.47, 24.81, 0.77);
  ball(0xc1d9ed, -0.9, eye + 3.4, 24.8, 0.33);
  finish();
  const lens = new T.MeshStandardMaterial({
    color: 0x0b101a,
    roughness: 0.18,
    metalness: 0.33,
  });
  const glass = new T.Mesh(new T.SphereGeometry(5.75, 40, 24), lens);
  glass.scale.z = 0.55;
  glass.position.set(0, eye, 22.42);
  group.add(glass);
  const bloom = new T.RingGeometry(0, 17, 48, 16);
  const pos = bloom.getAttribute("position"),
    rgb = [];
  for (let i = 0; i < pos.count; i++) {
    const v =
      (1 - Math.min(1, Math.hypot(pos.getX(i), pos.getY(i)) / 17)) ** 2.4;
    rgb.push(v, v, v);
  }
  bloom.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  const glow = new T.MeshBasicMaterial({
    color: 0xff751b,
    vertexColors: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const halo = new T.Mesh(bloom, glow);
  halo.position.set(0, eye, 26);
  group.add(halo);
  const ember = new T.Color(0xff3210),
    hot = new T.Color(0xffb539);
  function light(ma: number) {
    const power = T.MathUtils.clamp(ma / 4, 0, 1);
    lens.emissive
      .copy(ember)
      .lerp(hot, T.MathUtils.clamp((ma - 4) / 9.5, 0, 1));
    lens.emissiveIntensity = power;
    glow.opacity = power * 0.95;
    halo.visible = power > 0;
  }
  light(0);
  return { group, light };
}

export function breadboard() {
  const g = new T.Group();
  const { add, box, finish } = assembly(g);
  const ivory = 0xffebcd;
  box(0xa78160, 0, -0.25, -4.3, 45, 35, 5.3, 0.93, "rubber");
  box(0xcca878, 0, 0, -2.65, 44.9, 34.65, 2, 0.62, "rubber");
  box(0x947358, 0, 0, -1.57, 44.4, 4, 0.27, 0.13, "rubber");
  for (const s of [-1, 1]) {
    box(0xe1c8a4, 0, s * 1.78, -1.09, 44.6, 0.69, 1.08, 0.21, "rubber");
    const shell = new RoundedBoxGeometry(45, 15.4, 3, 3, 0.75);
    // Leave the flat cap open. The tiled face below includes the socket walls.
    const p = shell.getAttribute("position"),
      indices: number[] = [];
    for (let i = 0; i < p.count; i += 3) {
      if ([0, 1, 2].every((j) => p.getZ(i + j) > 1.49999)) continue;
      indices.push(i, i + 1, i + 2);
    }
    shell.setIndex(indices);
    add(shell, ivory, 0, s * 9.8, -1.5, "rubber");
  }
  const verts: number[] = [],
    colors: number[] = [];
  type Corner = [number, number, number];
  function quad(
    a: Corner,
    b: Corner,
    c: Corner,
    d: Corner,
    paint: number,
    inner = paint,
  ) {
    const outside = new T.Color(paint),
      inside = new T.Color(inner);
    for (const v of [a, b, d, b, c, d]) {
      verts.push(...v);
      const col = v === a || v === b ? outside : inside;
      colors.push(col.r, col.g, col.b);
    }
  }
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
    for (const corner of edge) {
      if (Math.abs(corner[0]) > 21.58) corner[0] = Math.sign(x) * 21.75;
      if (Math.abs(corner[1]) > 15.23) corner[1] = Math.sign(y) * 16.75;
      if (Math.abs(corner[1]) < 2.55) corner[1] = Math.sign(y) * 2.85;
    }
    const lip = square(0.91, 0),
      throat = square(0.57, -0.39),
      socket = square(0.49, -0.95);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(edge[i], edge[j], lip[j], lip[i], ivory, 0xf9e4c7);
      quad(lip[i], lip[j], throat[j], throat[i], 0xf3dabc, 0xb89873);
      quad(
        throat[i],
        throat[j],
        socket[j],
        socket[i],
        i % 2 ? 0x846342 : 0x54372b,
        0x291e19,
      );
    }
    quad(socket[0], socket[1], socket[2], socket[3], 0x201917);
  }
  const face = new T.BufferGeometry();
  face.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  face.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  face.computeVertexNormals();
  add(face, 0xffffff, 0, 0, 0, "rubber");
  finish();
  return g;
}

export function meter() {
  const g = new T.Group();
  const { box, disc, ring, finish } = assembly(g);
  const yellow = 0xffb124,
    black = 0x171518,
    charcoal = 0x302e30;
  box(0x9e5214, 0, -1, 19, 83.8, 165, 38, 9, "rubber");
  box(yellow, 0, 0.35, 33, 84, 165, 24, 10);
  box(0xca7416, 0, 0, 39, 76, 156, 13, 6, "rubber");
  box(black, 0, 0.4, 40, 74.7, 154.8, 12, 5.8, "rubber");
  box(charcoal, 0, 1, 41, 73, 153, 11, 5.3, "rubber");
  // LCD in a stepped bezel, centered under the DOM readout.
  box(0x625957, 0, 43.7, 45.5, 67.3, 37.7, 4, 1.96, "metal");
  box(0x110f12, 0, 44, 46, 66.6, 36.7, 4.4, 2.1, "rubber");
  box(0x625d4d, 0, 44, 47.25, 63.5, 33.5, 2.6, 1.28, "rubber");
  box(0xc5c49e, 0, 43.7, 48.1, 62, 32, 1.9, 0.91, "rubber");
  disc(black, 0, -15, 46.6, 23.1, 1.2, "rubber");
  ring(0x776b5d, 0, -15, 47, 22.5, 0.47);
  ring(0x100f10, 0, -15, 47.3, 21.5, 0.81, "rubber");
  disc(0x242124, 0, -15, 47.4, 20.4, 1, "rubber");
  ring(0x423c3a, 0, -15, 47.95, 19.8, 0.39, "rubber");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = s * (0.63 + i * 0.345);
      box(
        i ? 0xb4aa91 : 0xffda73,
        -Math.sin(a) * 25,
        -15 + Math.cos(a) * 25,
        46.7,
        i ? 0.66 : 1.55,
        i ? 1.6 : 2.5,
        0.6,
        0.23,
        "rubber",
        a,
      );
    }
    const x = s * 19,
      jacket = s > 0 ? 0xd82b1c : 0x272426;
    disc(black, x, -62, 47, 8.5, 1.6, "rubber");
    ring(0x776657, x, -62, 47.8, 8.1, 0.42);
    ring(jacket, x, -62, 48.6, 6.9, 1.07);
    disc(0x100e10, x, -62, 48, 5.95, 1.9, "rubber");
    disc(jacket, x, -62, 50.1, 5.27, 3.9);
    ring(s > 0 ? 0xf54025 : 0x494445, x, -62, 52, 4.78, 0.52);
    box(jacket, x, -65.2, 52.4, 8, 12, 4.8, 2.32, "rubber");
    for (let j = 0; j < 4; j++)
      box(
        jacket,
        x,
        -69 - j * 1.67,
        53.2,
        7 - j * 0.61,
        1.33,
        2.6,
        0.64,
        "rubber",
      );
  }
  finish();
  const knob = new T.Group();
  knob.position.set(0, -15, 48);
  const grip = assembly(knob);
  grip.box(black, 0, 0, 1.5, 12, 40, 4, 1.98, "rubber");
  grip.box(0x494649, 0, 0, 4, 10.3, 39, 6, 2.64, "rubber");
  grip.box(0x363335, 0, 0, 6.5, 7.9, 36.6, 1.7, 0.83, "rubber");
  for (let j = 0; j < 7; j++)
    grip.box(
      0x514c4a,
      0,
      -13 + j * 2.48,
      7.36,
      6.8,
      0.66,
      0.52,
      0.25,
      "rubber",
    );
  grip.box(0xffdd85, 0, 14, 7.45, 2.9, 6.8, 0.89, 0.38);
  grip.finish();
  g.add(knob);
  function mode(voltage: boolean) {
    knob.rotation.z = voltage ? -0.63 : 0.63;
  }
  mode(false);
  return { g, mode };
}

// The radio shares the robot's metal finish and the existing indicator model.
export function radio() {
  const group = new T.Group(),
    { box, disc, ring, finish } = assembly(group);
  box(0x4a2419, 0, -3, 0, 108, 62, 31, 9);
  box(0x9d4c24, 0, -3, 8, 106, 60, 19, 8);
  box(brass, 0, -3, 14, 100, 54, 10, 5, "metal");
  box(0xdeb67a, 0, -3, 16, 97, 51, 8, 4);
  box(0x261913, -18, -3, 20, 53, 44, 3, 1.4, "rubber");
  for (let i = -5; i <= 5; i++)
    box(brass, -18, i * 3.6 - 3, 22, 54, 1.65, 1.5, 0.7, "metal");
  for (let i = -2; i <= 2; i++)
    box(bronze, -18 + i * 9, -3, 21.8, 1, 44, 1, 0.4, "metal");
  for (let i = 0; i < 2; i++) box(seam, (i ? 1 : -1) * 36, 29, 0, 5, 15, 6, 2);
  box(0x693720, 0, 35, 0, 76, 6, 7, 2);
  disc(0x24150c, 28, 3, 21, 16, 3);
  ring(brass, 28, 3, 23, 15.7, 1);
  disc(0xc4813c, 28, 3, 24, 11, 6);
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.292;
    box(
      0xfbd395,
      28 + 13 * Math.sin(a),
      3 + 13 * Math.cos(a),
      23,
      0.65,
      2,
      1,
      0.16,
      "paint",
      -a,
    );
  }
  box(seam, 32, 8, 27, 1.6, 6, 0.6, 0.2, "rubber", -0.67);
  ring(bronze, 28, -19, 21, 4.4, 0.9);
  finish();
  const lens = new T.MeshStandardMaterial({
    color: 0x63170d,
    emissive: 0xff3905,
    emissiveIntensity: 0,
  });
  const bulb = new T.Mesh(new T.SphereGeometry(3.7, 24, 16), lens);
  bulb.position.set(28, -19, 22);
  group.add(bulb);
  return {
    group,
    light: (ma: number) => {
      lens.emissiveIntensity = Math.min(3, ma * 0.46);
    },
  };
}

// Model origin is the metal tip. A unit length on X follows the cable.
export function probe(red: boolean) {
  const g = new T.Group();
  const { add, box, finish } = assembly(g);
  const jacket = red ? 0xc7190e : 0x222127;
  const shaft = (
    x: number,
    end: number,
    r: number,
    r2: number,
    color: number,
    finish: Finish = "rubber",
  ) => {
    add(
      new T.CylinderGeometry(r2, r, end - x, 24).rotateZ(-Math.PI / 2),
      color,
      (x + end) / 2,
      0,
      0,
      finish,
    );
  };
  shaft(0, 7, 0.14, 1.9, 0xe9e3d1, "metal");
  shaft(7, 28, 1.9, 2.1, 0xbdb7ae, "metal");
  shaft(25, 45, 3.1, 6.4, jacket, "paint");
  shaft(45, 94, 6.4, 5.9, jacket, "paint");
  shaft(43, 47, 10, 10, jacket);
  shaft(47, 50, 8, 7, jacket);
  for (let x = 54; x <= 75; x += 4) shaft(x, x + 2, 6.8, 6.8, jacket);
  shaft(94, 103, 5.9, 3.5, jacket);
  box(0xffe0b9, 85, 0, 6, 7, 1, 0.5, 0.2);
  if (red) box(0xffe0b9, 85, 0, 6, 1, 7, 0.5, 0.2);
  finish();
  return g;
}

// Coordinates use a 1000-unit shelf, with the front lip at y=0.
export function shelf() {
  const g = new T.Group();
  const { box, add, finish } = assembly(g);
  box(0x441d0a, 0, -3, -24, 1020, 18, 64, 3);
  box(0x995124, 0, 4, -24, 1020, 6, 64, 2);
  box(0x6a3417, 0, -3, 6, 1020, 7, 4, 1);
  box(0xbc7937, 0, 1, 7, 1020, 1.1, 3, 0.4);
  for (let i = 0; i < 3; i++) {
    const x = (i === 2 ? -1 : 1) * (i === 0 ? 379 : 425);
    const height = i === 0 ? 48 : i === 1 ? 36 : 42;
    const core = i === 0 ? 0x9c3619 : i === 1 ? 0xd3c5a9 : 0xb47726;
    const bobbin = (radius: number, y: number, h: number, color: number) => {
      add(
        new T.CylinderGeometry(radius, radius, h, 36),
        color,
        x,
        y + 7,
        -20,
        "metal",
      );
    };
    bobbin(17, height / 2, height, core);
    for (let j = 3; j < height - 2; j += 2) bobbin(17.5, j, 1.4, core);
    bobbin(21, 1, 3, bronze);
    bobbin(21, height, 3, tin);
    bobbin(6, height + 2, 2, seam);
  }
  finish();
  return g;
}
