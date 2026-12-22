import { box as cuboid, disc as cylinder, paint, type Shape } from "./solids";

export function gadget(kind: "practice" | "robot" | "radio") {
  const ink = 0x192939,
    navy = 0x30465b,
    metal = 0x849b9e,
    silver = 0xd1dcd5;
  const cream = 0xffefca,
    mint = 0x81debf,
    teal = 0x299d91,
    pine = 0x186463;
  const ochre = 0xb66826,
    gold = 0xf5b43b;

  // Bake a soft upper-left highlight into a single unlit shell mesh.
  const shell: number[] = [];
  function add(
    shape: Shape,
    color: number,
    x: number,
    y: number,
    z: number,
    angle = 0,
  ) {
    const rgb = paint(color),
      c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i < shape.length; i += 6) {
      const [px, py, pz, a, b, nz] = shape.slice(i, i + 6);
      const nx = a * c - b * s,
        ny = a * s + b * c;
      const shade = 0.63 + 0.37 * nz + 0.34 * ny - 0.21 * nx;
      shell.push(px * c - py * s + x, px * s + py * c + y, pz + z, 0, 0, 1);
      shell.push(...rgb.map((v) => v * shade));
    }
  }
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    angle = 0,
  ) {
    add(cuboid(w, h, d, r), color, x, y, z, angle);
  }
  function disc(
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
  ) {
    add(cylinder(r * 0.94, d, 32, r), color, x, y, z);
  }
  function screw(x: number, y: number, z: number) {
    disc(ink, x, y, z, 1.8, 0.6);
    disc(metal, x, y, z + 0.4, 1.45, 0.5);
    box(navy, x, y, z + 0.7, 2, 0.48, 0.16, 0, 0.7);
  }

  if (kind === "robot") {
    box(metal, 0, 29, 7, 2.4, 10, 3, 1);
    disc(pine, 0, 33, 8, 3.8, 4);
    disc(mint, 0, 33.5, 10, 2.8, 1);
    box(ink, 0, -8, 6, 24, 10, 9, 2);
    box(pine, 0, -19, 7, 43, 19, 14, 4);
    box(teal, 0, -18, 9, 42, 18, 13, 4);
    box(cream, 0, -18, 15, 28, 11, 3, 1.5);
    for (let i = -2; i <= 2; i++) box(pine, i * 4, -18, 16.6, 2, 6, 0.7, 0.35);
    for (const s of [-1, 1]) {
      box(navy, s * 12, -29, 6, 11, 8, 8, 2);
      box(pine, s * 13, -32, 8, 19, 9, 15, 3);
      box(mint, s * 13, -31, 12, 18, 7, 9, 3);
      box(metal, s * 24, -17, 7, 9, 8, 8, 2);
      box(teal, s * 28, -20, 8, 10, 16, 12, 4, s * 0.18);
      box(cream, s * 29, -25, 10, 10, 7, 10, 3);
      box(pine, s * 31, 10, 8, 12, 19, 11, 4);
      box(mint, s * 34, 11, 10, 6, 14, 9, 2);
    }
    box(pine, 0, 9, 8, 61, 36, 16, 7);
    box(mint, 0, 10, 11, 60, 35, 16, 7);
    box(cream, 0, 10, 18, 50, 26, 5, 2.5);
    for (const s of [-1, 1]) {
      screw(s * 19, 10, 20.5);
      box(teal, s * 18, 4, 20.6, 7, 1.6, 0.6, 0.3);
    }
    disc(pine, 0, 10, 21, 14, 3);
    disc(silver, 0, 10, 23, 12.6, 2);
  } else if (kind === "radio") {
    box(ochre, 0, -2, 8, 107, 61, 16, 6);
    box(gold, 0, -1, 10, 106, 60, 15, 6);
    box(navy, 34, 29, 8, 17, 7, 9, 2);
    box(cream, -23, -1, 17, 49, 49, 4, 2);
    disc(navy, -23, -1, 19, 22.5, 2);
    for (let i = -4; i <= 4; i++) {
      const w = 2 * Math.sqrt(19 ** 2 - (i * 4) ** 2);
      box(ink, -23, -1 + i * 4, 20, w, 2.6, 1, 0.5);
      box(metal, -23, -2.4 + i * 4, 20, w - 1, 0.55, 0.5);
    }
    box(ochre, 25, 14, 17.5, 44, 19, 3, 1.5);
    box(ink, 25, 14, 19, 42, 17, 2, 1);
    for (let i = 0; i <= 12; i++) {
      const h = i % 3 ? 3 : 6;
      box(cream, 8 + i * 1.85, 18 - h / 2, 20.2, 0.7, h, 0.5);
    }
    box(0xff6941, 18, 14, 20.6, 1.5, 12, 0.5);
    disc(gold, 38, 14, 20, 7, 2);
    for (const x of [14, 36]) {
      disc(ochre, x, -11, 18, 10.2, 2);
      disc(navy, x, -10, 20, 9.5, 3);
      disc(cream, x, -10, 22, 8, 3);
      const a = x === 14 ? 0.6 : -0.85;
      box(
        navy,
        x - 4 * Math.sin(a),
        -10 + 4 * Math.cos(a),
        23.6,
        1.8,
        5,
        0.6,
        0.3,
        a,
      );
    }
  } else {
    box(ink, 0, 0, 5, 54, 35, 10, 4);
    box(navy, 0, 0.6, 7, 53, 33, 9, 4);
    for (const s of [-1, 1]) screw(s * 21, 0, 11.5);
    disc(metal, 0, 0, 12, 13.5, 2);
    disc(silver, 0, 0, 13, 12.4, 2);
  }

  const [x, y, z, r] =
    kind === "radio"
      ? [38, 14, 21, 4.7]
      : kind === "robot"
        ? [0, 10, 24, 9]
        : [0, 0, 14, 9.2];
  disc(ink, x, y, z, r + 2, 2);

  // A radial gradient keeps the lens readable even in small shelf previews.
  function radial(
    radius: number,
    height: (t: number) => number,
    shade: (t: number, slope: number) => number,
  ) {
    const out: number[] = [];
    const put = (ring: number, turn: number) => {
      const t = ring / 8,
        a = (turn / 32) * Math.PI * 2;
      const u = t * Math.cos(a),
        v = t * Math.sin(a),
        f = shade(t, v - u);
      out.push(x + u * radius, y + v * radius, z + height(t), 0, 0, 1, f, f, f);
    };
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 32; j++)
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ])
          put(i + a, j + b);
    return out;
  }
  const mix = (a: number[], b: number[], k: number) =>
    a.map((v, i) => v + (b[i] - v) * k);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const dark = paint(0x651f27),
    on = paint(0xff3820),
    hot = paint(0xffb14e),
    red = paint(0xff4621);
  return {
    /** Width of the drawing in its own units. */
    units: { practice: 55, robot: 75, radio: 108 }[kind],
    shell,
    lens: radial(
      r,
      (t) => 1.1 + 2.6 * (1 - t * t),
      (t, slope) => 1 - 0.65 * t ** 3 + slope * 0.13,
    ),
    halo: radial(
      Math.min(17, r * 3),
      () => 4,
      (t) => (1 - t) ** 2,
    ),
    light(ma: number) {
      const low = clamp(ma / 4),
        high = clamp((ma - 4) / 9.5);
      return {
        lens: [...mix(mix(dark, on, low), hot, high), 1],
        halo: [...red, 0.65 * low + 0.35 * high],
      };
    },
  };
}
