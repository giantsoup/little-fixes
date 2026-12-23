import { type Kind } from "./cast";
import { box as cuboid, disc as cylinder, paint, type Shape } from "./solids";
import {
  cream,
  gold,
  ink,
  metal,
  mint,
  navy,
  ochre,
  pine,
  silver,
  teal,
  toys,
} from "./toys";

const size = (units: number, tall: number) => ({ units, tall });
/** Width and height of each drawing in its own units. */
export const sizes: Record<Kind, { units: number; tall: number }> = {
  practice: size(55, 36),
  pair: size(120, 36),
  robot: size(75, 75),
  radio: size(108, 66),
  owl: size(76, 78),
  lantern: size(54, 78),
  music: size(102, 78),
  torch: size(88, 78),
  badge: size(78, 78),
  moth: size(110, 78),
  clock: size(86, 78),
  alarm: size(72, 78),
  lighthouse: size(78, 78),
  jar: size(66, 78),
  doorbell: size(50, 78),
  jukebox: size(66, 78),
  watch: size(90, 78),
  dancer: size(80, 78),
  train: size(104, 66),
  curtain: size(104, 78),
  winch: size(104, 78),
};
const two = [0.28, 0.72],
  three = [0.25, 0.5, 0.75];
/** Where each lead leaves the drawing, as a fraction of its width from the left. */
export const exits: Record<Kind, number[]> = {
  practice: two,
  pair: [0.14, 0.34, 0.66, 0.86],
  robot: two,
  radio: two,
  owl: [0.17, 0.37, 0.63, 0.83],
  lantern: two,
  music: two,
  torch: two,
  badge: two,
  moth: three,
  clock: three,
  alarm: two,
  lighthouse: two,
  jar: three,
  doorbell: three,
  jukebox: three,
  watch: three,
  dancer: three,
  train: two,
  curtain: [0.17, 0.37, 0.63, 0.83],
  winch: two,
};

/** The colour of a light when it is off, working, far too bright, and around it. */
const tones = {
  red: [0x651f27, 0xff3820, 0xffb14e, 0xff4621],
  amber: [0x5c3514, 0xffa21f, 0xfff2b8, 0xff9420],
  blue: [0x1b2f5e, 0x3f93ff, 0xd2f0ff, 0x2f7dff],
  warm: [0x54483a, 0xffdd8c, 0xffffff, 0xffb84a],
  green: [0x17442f, 0x4bf080, 0xe6ffc4, 0x35e070],
};
export type Tone = keyof typeof tones;
export type Light = {
  lens: number[];
  halo: number[];
  glow(level: number): { lens: number[]; halo: number[] };
};
/** A piece that moves. It stands on an upright axis, tipped towards the player. */
export type Moving = {
  mesh: number[];
  /** Where the axis stands. */
  axis: [x: number, y: number, z: number];
  tilt: number;
  /** Turns the bench's 0 to 1 into an angle and a stretch away from the axis. */
  pose: (turn: number) => { angle: number; wide: number };
};
export type Kit = ReturnType<typeof kit>;

/** The palette and tools that every drawing shares. */
function kit() {
  // Bake a soft upper-left highlight into a single unlit shell mesh.
  const shell: number[] = [],
    moving: Moving[] = [];
  let into = shell;
  function add(
    shape: Shape,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    angle = 0,
    out = into,
  ) {
    const rgb = paint(color),
      c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i < shape.length; i += 6) {
      const [px, py, pz, a, b, nz] = shape.slice(i, i + 6);
      const nx = a * c - b * s,
        ny = a * s + b * c;
      out.push(px * c - py * s + x, px * s + py * c + y, pz + z);
      // A moving piece keeps its normals, so the highlight stays put as it turns.
      if (into !== shell) {
        out.push(nx, ny, nz, ...rgb);
        continue;
      }
      const shade = 0.63 + 0.37 * nz + 0.34 * ny - 0.21 * nx;
      out.push(0, 0, 1, ...rgb.map((v) => v * shade));
    }
  }
  /** Whatever `make` adds becomes one moving piece, measured from its axis. */
  function move(
    axis: Moving["axis"],
    tilt: number,
    pose: Moving["pose"],
    make: () => void,
  ) {
    const mesh: number[] = [];
    moving.push({ mesh, axis, tilt, pose });
    into = mesh;
    make();
    into = shell;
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

  // A radial gradient keeps the lens readable even in small shelf previews.
  function radial(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    height: (t: number) => number,
    shade: (t: number, slope: number) => number,
    angle = 0,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const out: number[] = [];
    const put = (ring: number, turn: number) => {
      const t = ring / 8,
        a = (turn / 32) * Math.PI * 2;
      const u = t * Math.cos(a),
        v = t * Math.sin(a),
        f = shade(t, v - u);
      const p = u * rx,
        q = v * ry;
      out.push(p * c - q * s + x, p * s + q * c + y, z + height(t));
      out.push(0, 0, 1, f, f, f);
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
  const lights: Light[] = [];
  /** Adds a light with any lens, and a round halo at each x, y, z, radius. */
  function light(tone: Tone, lens: number[], ...halos: number[][]) {
    const [dark, on, hot, air] = tones[tone].map(paint);
    lights.push({
      lens,
      halo: halos.flatMap(([x, y, z, r]) =>
        radial(
          x,
          y,
          z,
          r,
          r,
          () => 4,
          (t) => (1 - t) ** 2,
        ),
      ),
      glow(level) {
        const low = clamp(level),
          high = clamp((level * 4 - 4) / 9.5);
        return {
          lens: [...mix(mix(dark, on, low), hot, high), 1],
          halo: [...air, 0.65 * low + 0.35 * high],
        };
      },
    });
  }
  const dome = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry = rx,
    angle = 0,
  ) =>
    radial(
      x,
      y,
      z,
      rx,
      ry,
      (t) => 1.1 + 2.6 * (1 - t * t),
      (t, slope) => 1 - 0.65 * t ** 3 + slope * 0.13,
      angle,
    );
  /** A round lens in a dark rim. */
  function bulb(tone: Tone, x: number, y: number, z: number, r: number) {
    disc(ink, x, y, z, r + 2, 2);
    light(tone, dome(x, y, z, r), [x, y, z, Math.min(17, r * 3)]);
  }
  /** The LED holder used in lessons. */
  function holder(tone: Tone, x = 0) {
    box(ink, x, 0, 5, 54, 35, 10, 4);
    box(navy, x, 0.6, 7, 53, 33, 9, 4);
    for (const s of [-1, 1]) screw(x + s * 21, 0, 11.5);
    disc(metal, x, 0, 12, 13.5, 2);
    disc(silver, x, 0, 13, 12.4, 2);
    bulb(tone, x, 0, 14, 9.2);
  }
  return {
    shell,
    moving,
    lights,
    move,
    add,
    box,
    disc,
    screw,
    light,
    dome,
    bulb,
    holder,
  };
}

function robot({ box, disc, screw, bulb }: Kit) {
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
  bulb("red", 0, 10, 24, 9);
}

function radio({ box, disc, bulb }: Kit) {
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
  bulb("red", 38, 14, 21, 4.7);
}

export function gadget(kind: Kind) {
  const k = kit();
  if (kind === "practice") k.holder("red");
  else
    (kind === "robot"
      ? robot
      : kind === "radio"
        ? radio
        : toys[kind === "winch" ? "curtain" : kind])(k);
  const { shell, moving, lights } = k;
  return { units: sizes[kind].units, shell, moving, lights };
}
