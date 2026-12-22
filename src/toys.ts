import { type Kind } from "./cast";
import { type Kit } from "./gadgets";
import { disc as cylinder, tube, type Shape } from "./solids";

type V2 = [number, number];
type V3 = [number, number, number];
const { PI, sin, cos, hypot } = Math;
const sides = [-1, 1];
/** The palette that every drawing shares. */
export const ink = 0x192939,
  navy = 0x30465b,
  metal = 0x849b9e,
  silver = 0xd1dcd5,
  cream = 0xffefca,
  mint = 0x81debf,
  teal = 0x299d91,
  pine = 0x186463,
  ochre = 0xb66826,
  gold = 0xf5b43b;
const white = 0xffffff,
  walnut = 0x9a5a34,
  bark = 0x68392a;

/** Points along an ellipse, anticlockwise from the right. */
const arc = (
  rx: number,
  ry = rx,
  from = 0,
  to = 2 * PI,
  n = 28,
  x = 0,
  y = 0,
) =>
  Array.from({ length: n + 1 }, (_, i): V2 => {
    const a = from + ((to - from) * i) / n;
    return [x + rx * cos(a), y + ry * sin(a)];
  });
const middle = (points: V2[]) =>
  [0, 1].map((k) => points.reduce((t, p) => t + p[k], 0) / points.length);
const grow = (points: V2[], by: number) => {
  const m = middle(points);
  return points.map((p) => p.map((v, k) => m[k] + (v - m[k]) * by) as V2);
};
/** Rounds every corner of a closed outline. */
const soft = (points: V2[], times = 2): V2[] =>
  times
    ? soft(
        points.flatMap((p, i) => {
          const q = points[(i + 1) % points.length];
          return [0.25, 0.75].map(
            (t) => p.map((v, k) => v + (q[k] - v) * t) as V2,
          );
        }),
        times - 1,
      )
    : points;
/** The same for an open profile, which keeps its two ends. */
const round = (points: V2[]) => [
  points[0],
  ...soft(points).slice(2, -6),
  points[points.length - 1],
];
const mirror = (points: V2[], s: number) =>
  points.map(([x, y]): V2 => [x * s, y]);
const rod = (path: V2[], r: number, n = 8) =>
  tube(
    path.map(([x, y]): V3 => [x, y, 0]),
    r,
    n,
  );

/**
 * Turns a profile of [radius, height] points, given from the bottom up. It
 * stands upright, a little flattened and with only its front half, and `lean`
 * tips the top towards the player. With `face` it points at the player instead.
 */
function spin(profile: number[][], lean = 0, face = false): Shape {
  const out: Shape = [],
    n = face ? 32 : 18;
  const edges = profile.slice(1).map(([r, y], i) => {
    const a = y - profile[i][1],
      b = profile[i][0] - r,
      l = hypot(a, b) || 1;
    return [a / l, b / l];
  });
  const put = (edge: number, end: number, turn: number) => {
    const [r, y] = profile[edge + end],
      own = edges[edge],
      next = edges[edge + end * 2 - 1];
    // Smooth over gentle bends, and keep sharp corners crisp.
    let [u, v] = own;
    if (next && u * next[0] + v * next[1] > 0.6) {
      u += next[0];
      v += next[1];
      const l = hypot(u, v);
      u /= l;
      v /= l;
    }
    const a = (turn / n) * PI * (face ? 2 : 1),
      c = cos(a),
      s = sin(a);
    out.push(
      ...(face
        ? [r * c, r * s, y, u * c, u * s, v]
        : [-r * c, y - lean * r * s, r * s * 0.4, -u * c, v, u * s]),
    );
  };
  for (let i = 0; i < edges.length; i++)
    for (let j = 0; j < n; j++) {
      put(i, 0, j);
      put(i, 0, j + 1);
      put(i, 1, j + 1);
      put(i, 0, j);
      put(i, 1, j + 1);
      put(i, 1, j);
    }
  return out;
}

/** A flat shape cut from a sheet, with a bevel and an optional raised middle. */
function slab(points: V2[], d = 2, bevel = 0.8, peak = 0): Shape {
  const out: Shape = [],
    m = middle(points);
  let area = 0;
  points.forEach(([x, y], i) => {
    const q = points[(i + 1) % points.length];
    area += x * q[1] - y * q[0];
  });
  if (area < 0) points = [...points].reverse();
  const tri = (...p: number[][]) => {
    const [[a, b, c], [d, e, f]] = [1, 2].map((i) =>
      p[i].map((v, k) => v - p[0][k]),
    );
    const n = [b * f - c * e, c * d - a * f, a * e - b * d],
      l = hypot(...n) || 1;
    for (const v of p) out.push(...v, ...n.map((k) => k / l));
  };
  const rings = points.map((p) => {
    const t = Math.min(1, bevel / hypot(p[0] - m[0], p[1] - m[1]));
    return [
      [...p, -d / 2],
      [...p, d / 2 - bevel],
      [...p.map((v, k) => v + (m[k] - v) * t), d / 2],
    ];
  });
  rings.forEach((a, i) => {
    const b = rings[(i + 1) % rings.length];
    for (const k of [0, 1]) {
      tri(a[k], b[k], b[k + 1]);
      tri(a[k], b[k + 1], a[k + 1]);
    }
    tri(a[2], b[2], [...m, d / 2 + peak]);
  });
  return out;
}
const diamond = (w: number, h: number): V2[] => [
  [w, 0],
  [0, h],
  [-w, 0],
  [0, -h],
];
/** A polished ball or dome that faces the player. */
const button = (r: number, h: number) => spin(arc(r, h, 0, PI / 2, 6), 0, true);
const ball = (r: number, tall = r) => spin(arc(r, tall, -PI / 2, PI / 2, 9));

export const toys: Record<
  Exclude<Kind, "practice" | "robot" | "radio">,
  (k: Kit) => void
> = {
  pair({ holder }) {
    holder("amber", -31);
    holder("blue", 31);
  },

  owl({ add, box, disc, bulb }) {
    const plum = 0x8a78c0,
      dusk = 0x54467f;
    add(cylinder(4.5, 62, 20, 4.5, true), walnut, 0, -34, 5);
    for (const s of sides) {
      add(cylinder(4.9, 3, 20, 4.9, true), bark, s * 31, -34, 5);
      add(
        slab(
          [
            [-7, -8],
            [8, -5],
            [7, 11],
          ].map(([x, y]): V2 => [x * s, y]),
          6,
          1.5,
        ),
        dusk,
        s * 20,
        28,
        4,
      );
      add(slab(arc(8.5, 19), 6, 2.5), dusk, s * 28, -7, 10, s * 0.2);
      for (let i = 0; i < 3; i++)
        add(
          slab(arc(5.5, 5, PI, 2 * PI, 10), 2),
          plum,
          s * (28.6 - i * 0.3),
          -3 - i * 6,
          14 - i * 0.6,
          s * 0.2,
        );
      for (let i = -1; i < 2; i++)
        box(gold, s * 11 + i * 4.4, -30, 13, 4, 8, 6, 2);
    }
    add(
      spin(
        round([
          [14, -30],
          [24, -26],
          [30, -14],
          [30, 0],
          [27, 12],
          [28, 20],
          [24, 30],
          [14, 35],
          [0, 36],
        ]),
      ),
      plum,
      0,
      0,
      0,
    );
    add(slab(arc(18, 19), 3), cream, 0, -9, 12.5);
    for (let row = 0; row < 4; row++) {
      const n = [4, 5, 4, 3][row];
      for (let i = 0; i < n; i++)
        add(
          slab(arc(4, 6, PI, 2 * PI, 10), 2),
          row % 2 ? ochre : gold,
          (i - (n - 1) / 2) * 7.4,
          0 - row * 6.4,
          16 - row * 0.7,
        );
    }
    for (const s of sides) {
      disc(dusk, s * 13.4, 15, 14, 14.4, 4);
      disc(gold, s * 13.4, 15, 16, 12.8, 3);
      disc(cream, s * 13.4, 15, 17, 11.2, 3);
      bulb(s < 0 ? "amber" : "blue", s * 13.4, 15, 18.5, 7.6);
    }
    add(
      slab(
        [
          [0, -8],
          [5, 2],
          [0, 6],
          [-5, 2],
        ],
        3,
        0.8,
        5,
      ),
      gold,
      0,
      5,
      21,
    );
  },

  lantern({ add, box, disc, light, dome }) {
    add(rod(arc(5.2), 1.5), gold, 0, 32, 4);
    for (const s of sides)
      add(
        rod(mirror(arc(23, 24, -1.15, 1.15, 14, 0, -5), s), 1.9),
        ochre,
        0,
        0,
        1,
      );
    add(
      spin(
        [
          [21, -37],
          [22, -36],
          [20, -33],
          [18, -28],
          [12, -24],
          [12, -21],
          [0, -21],
        ],
        0.08,
      ),
      gold,
    );
    add(
      spin(
        [
          [21.5, -35.5],
          [21.5, -33],
        ],
        0.08,
      ),
      navy,
      0,
      0,
      1,
    );
    add(
      spin(
        [
          [13, 11],
          [14, 14],
          [9, 18],
          [9, 22],
          [12.5, 23],
          [9, 27],
          [0, 28],
        ],
        0.08,
      ),
      gold,
    );
    add(slab(arc(12, 17), 1), ink, 0, -5, 2);
    const lens: number[] = [];
    add(
      spin(
        round([
          [11, -22],
          [15, -13],
          [15.5, -6],
          [13, 3],
          [10, 12],
        ]),
      ),
      0xb8b8b8,
      0,
      0,
      0,
      0,
      lens,
    );
    lens.push(...dome(0, -7, 8, 5, 7.5));
    light("warm", lens, [0, -6, 8, 27]);
    disc(ochre, 0, -16.5, 9, 4.5, 4);
    box(ochre, 0, -19, 7, 3, 6, 4);
    for (const s of sides)
      add(
        rod(
          arc(8, 19, -PI / 2, PI / 2, 16).map(([x, y]) => [x * s + s * 0.6, y]),
          0.8,
          6,
        ),
        gold,
        0,
        -5,
        12,
      );
    for (const y of [-15, 4])
      add(rod(arc(17, 3, PI, 2 * PI, 16), 1, 6), gold, 0, y, 12);
  },

  music({ add, box, disc, bulb }) {
    const wine = 0x8c2f4a,
      x = -5;
    box(bark, x, 18, 1, 88, 40, 5, 3);
    box(walnut, x, 19, 2, 86, 38, 5, 3);
    box(wine, x, 19, 4.5, 78, 30, 2, 1);
    add(rod(arc(34, 12), 0.6, 6), gold, x, 20, 5.5);
    for (const s of sides) {
      add(slab(arc(3.2, 2.4)), gold, x - 1.6 + s * 5, 14, 7, 0.4);
      box(gold, x + 1 + s * 5, 20, 7, 1.3, 12, 1.5);
      box(bark, x + s * 36, -36.5, 9, 12, 5, 14, 2);
    }
    box(gold, x + 1, 26, 7, 11.3, 3, 1.6);
    box(ink, x, -4, 6, 80, 14, 6);
    add(cylinder(6.8, 58, 24, 6.8, true), gold, x, 2, 12);
    for (const s of sides)
      add(cylinder(8.4, 3, 24, 8.4, true), ochre, x + s * 29, 2, 12);
    for (let i = 0; i < 36; i++) {
      const a = (i % 4) * 0.42 - 0.25;
      box(
        bark,
        x - 25 + ((i * 17) % 53),
        2 + 6.8 * sin(a),
        12 + 6.8 * cos(a),
        1.5,
        1.5,
        1.6,
      );
    }
    for (let i = 0; i < 14; i++)
      box(
        i % 2 ? silver : metal,
        x - 26 + i * 4,
        -7 + i * 0.16,
        19,
        3.2,
        8 + i * 0.32,
        1,
        0.4,
      );
    box(bark, x, -21, 11, 90, 29, 22, 3);
    box(walnut, x, -21, 14, 84, 23, 19, 2);
    box(gold, x, -8, 13, 90, 2.6, 21, 1);
    for (const s of sides) {
      add(slab(diamond(13, 7), 2, 0.8, 1.5), gold, x + s * 25, -21, 24);
      add(slab(diamond(7, 3.6), 2, 0.8, 1), wine, x + s * 25, -21, 26);
    }
    disc(gold, x, -21, 24, 9.4, 3);
    bulb("red", x, -21, 25.5, 5.6);
    box(metal, 43, -18, 12, 8, 4, 4, 1.5);
    box(silver, 46.5, -11, 14, 4, 18, 4, 1.5);
    disc(gold, 46.5, -18, 16, 3.2, 3);
    box(cream, 46.5, 1, 15, 7, 10, 7, 3);
  },

  torch({ add, box, disc, light, dome }) {
    const red = 0xe2503c,
      a = -0.95;
    /** Everything on the torch is measured along its own length. */
    const on = (along: number, across = 0): V2 => [
      -7 + across * cos(a) - along * sin(a),
      -2 + across * sin(a) + along * cos(a),
    ];
    const turn = (color: number, profile: number[][], z = 9) =>
      add(spin(profile, 0.42), color, ...on(0), z, a);
    box(ink, 0, -36, 6, 74, 5, 18, 2);
    box(navy, 0, -34.6, 6, 72, 5, 17, 2);
    box(navy, 13, -20, 3, 9, 30, 6, 2);
    turn(metal, [
      [8, -36],
      [11, -34],
      [11.8, -31],
      [11.8, -26],
    ]);
    turn(red, [
      [11, -26],
      [11, 10],
    ]);
    for (let i = 0; i < 4; i++)
      turn(0xa9322b, [
        [11.8, -22 + i * 4],
        [11.8, -20 + i * 4],
      ]);
    turn(
      metal,
      [
        [12, 6],
        [12, 9],
      ],
      9.5,
    );
    turn(silver, [
      [12, 9],
      [14, 13],
      [20, 22],
      [21.5, 25],
      [21.5, 30],
    ]);
    turn(red, [
      [22.4, 25],
      [22.4, 29],
    ]);
    add(slab(arc(22, 9.6), 3, 1.4), silver, ...on(30), 18, a);
    add(slab(arc(18.6, 7.9), 2), ink, ...on(30), 19.5, a);
    light("warm", dome(...on(30), 20, 17.4, 7.2, a), [...on(30), 21, 27]);
    box(cream, ...on(-3.4), 15, 7, 13, 3, 1.4, a);
    box(gold, ...on(-1.8), 17, 4.6, 5, 3, 1.2, a);
  },

  badge({ add, box, disc, bulb }) {
    const blue = 0x2f5fb3;
    disc(ochre, 0, 3, 4, 36, 6);
    disc(gold, 0, 3.6, 6, 35.4, 5);
    disc(cream, 0, 3.6, 8, 32.4, 3);
    disc(gold, 0, 3.6, 8.6, 27.6, 3);
    disc(blue, 0, 3.6, 9.4, 26.4, 3);
    for (let i = 0; i < 24; i++)
      disc(
        blue,
        30 * sin((i * PI) / 12),
        3.6 + 30 * cos((i * PI) / 12),
        9.5,
        i % 2 ? 0.9 : 1.6,
        1,
      );
    const star = Array.from({ length: 10 }, (_, i): V2 => {
      const r = i % 2 ? 11.5 : 25;
      return [-r * sin((i * PI) / 5), r * cos((i * PI) / 5)];
    });
    add(slab(star, 3, 0.8, 5), gold, 0, 3, 12);
    for (const s of sides)
      add(
        slab(
          mirror(
            [
              [20, -6],
              [37, -4],
              [32, 1],
              [37, 7],
              [20, 5],
            ],
            s,
          ),
        ),
        0xa8322f,
        0,
        -31,
        9,
      );
    box(0xd9483b, 0, -32, 12, 52, 13, 4, 1.5);
    box(cream, 0, -32, 14, 45, 1.6, 1, 0.4);
    disc(ochre, 0, 3, 17, 10.6, 3);
    bulb("red", 0, 3, 19, 7.4);
  },

  moth({ add, box, disc, light, dome }) {
    const dusk = 0x5d4a78,
      lens: number[] = [];
    box(bark, 0, -36.4, 4, 66, 5, 14, 2);
    box(walnut, 0, -34.8, 4, 64, 5, 13, 2);
    box(ochre, 0, -27, 2, 6, 16, 5, 1);
    for (const s of sides) {
      const upper = soft(
        mirror(
          [
            [3, 2],
            [12, 22],
            [32, 36],
            [55, 38],
            [54, 22],
            [44, 4],
            [26, -6],
            [6, -6],
          ],
          s,
        ),
      );
      const lower = soft(
        mirror(
          [
            [4, 0],
            [28, -4],
            [44, -8],
            [42, -24],
            [28, -34],
            [14, -26],
          ],
          s,
        ),
      );
      for (const [wing, z] of [
        [lower, 4],
        [upper, 7],
      ] as [V2[], number][]) {
        add(slab(wing, 3, 1.2), dusk, 0, 0, z);
        add(slab(grow(wing, 0.84), 2), 0xe8e8e8, 0, 0, z + 1.6, 0, lens);
        add(slab(grow(wing, 0.5), 2), 0xa0a0a0, s * 3, 1, z + 2.4, 0, lens);
      }
      for (const [x, y, r, z] of [
        [37, 20, 6.4, 11],
        [29, -18, 4.6, 8],
      ]) {
        disc(dusk, s * x, y, z, r, 2);
        disc(gold, s * x, y, z + 0.6, r * 0.72, 2);
        disc(ink, s * x, y, z + 1.2, r * 0.36, 2);
      }
      for (const y of [31, 23, 13])
        add(
          rod(
            [
              [s * 8, 4],
              [s * (y / 2 + 30), y - 1],
            ],
            0.55,
            5,
          ),
          dusk,
          0,
          0,
          10,
        );
      const feeler = arc(17, 14, PI, PI / 2 + 0.2, 10, 20, 21).map(
        ([x, y]): V2 => [s * x, y],
      );
      add(rod(feeler, 0.9, 6), ochre, 0, 0, 14);
      feeler.forEach(
        ([x, y], i) =>
          i > 2 &&
          box(ochre, x, y, 14, 0.8, 6.5 - i * 0.3, 0.8, 0, s * (i * 0.1 - 1)),
      );
    }
    light(
      "amber",
      lens,
      [-30, 14, 10, 30],
      [30, 14, 10, 30],
      [-26, -16, 8, 20],
      [26, -16, 8, 20],
    );
    for (let i = 0; i < 5; i++)
      add(
        ball(7.4 - i * 0.9, 6),
        i % 2 ? ochre : cream,
        0,
        -2 - i * 5.6,
        12 - i * 0.5,
      );
    add(ball(9.5, 8), cream, 0, 5, 13);
    add(ball(9.6, 9), ochre, 0, 17, 13);
    // The light sensor has the zigzag track of a real one.
    disc(navy, 0, 17.4, 18, 7.8, 3);
    disc(cream, 0, 17.4, 19, 6.6, 3);
    add(
      rod(
        Array.from({ length: 8 }, (_, i): V2 => [
          ((i + 1) >> 1) % 2 ? 3.6 : -3.6,
          3.6 - (i >> 1) * 2.4,
        ]),
        0.75,
        5,
      ),
      0xd9482e,
      0,
      17.4,
      20.8,
    );
  },

  clock({ add, box, disc, light }) {
    const wood = 0xa1452f,
      deep = 0x6b2a26,
      lens: number[] = [];
    box(deep, 0, -36, 9, 84, 6, 20, 2);
    box(wood, 0, -31, 9, 76, 6, 18, 2);
    const arch = [
      ...arc(27, 25, 0, PI, 24, 0, -9),
      [-27, -30],
      [27, -30],
    ] as V2[];
    add(slab(arch, 12, 2), deep, 0, 0, 6);
    add(slab(grow(arch, 0.92), 4, 1.4), wood, 0, -0.6, 12);
    for (const s of sides) {
      box(gold, s * 32.5, -26.5, 10, 9, 4, 9, 1.5);
      add(
        spin([
          [3.2, -25],
          [2.8, -4],
        ]),
        cream,
        s * 32.5,
        0,
        10,
      );
      box(gold, s * 32.5, -3.5, 10, 9, 4, 9, 1.5);
      add(ball(3.6), gold, s * 32.5, 2, 10);
    }
    disc(gold, 0, -9, 14, 19.6, 4);
    disc(cream, 0, -9, 15.5, 17.2, 4);
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6,
        h = i % 3 ? 2.4 : 4.4;
      box(
        navy,
        (15.4 - h / 2) * sin(a),
        -9 + (15.4 - h / 2) * cos(a),
        17.6,
        i % 3 ? 1 : 1.9,
        h,
        0.5,
        0,
        -a,
      );
    }
    box(ink, -3.2, -6.6, 18.4, 2.2, 9.4, 0.8, 0.4, 0.93);
    box(ink, 3.8, -5, 18.8, 1.7, 13, 0.8, 0.4, -0.75);
    disc(gold, 0, -9, 19, 2.2, 1.6);
    add(
      spin(
        [
          [13, 13],
          [13, 15],
          [8, 17],
          [8, 19],
          [10.5, 21],
          [10.5, 23],
        ],
        0.06,
      ),
      gold,
      0,
      0,
      6,
    );
    add(ball(13, 12), white, 0, 26.8, 4, 0, lens);
    light("warm", lens, [0, 27, 8, 27]);
    add(
      spin(
        [
          [10.6, 20.6],
          [10.6, 22.4],
        ],
        0.06,
      ),
      ochre,
      0,
      0,
      7,
    );
  },

  alarm({ add, box, disc, bulb }) {
    const sky = 0x7cb9dc,
      sea = 0x3f7ba6;
    add(rod(arc(13, 10, 0, PI, 14), 1.8), metal, 0, 26, 2);
    box(metal, 0, 25, 5, 2.4, 12, 3, 1);
    box(ochre, 0, 32, 6, 11, 5, 6, 2);
    for (const s of sides) {
      box(sea, s * 15, -32, 5, 8, 13, 9, 3, s * 0.45);
      disc(gold, s * 17.4, -36.2, 6, 2.6, 6);
      box(metal, s * 15, 19, 4, 3, 10, 3, 0, -s * 0.6);
      add(
        spin(
          [
            [13, 0],
            [13, 2],
            [11.5, 7],
            [7.5, 11],
            [2.5, 12.4],
            [2.5, 14.5],
            [0, 15],
          ],
          0.1,
        ),
        gold,
        s * 17.5,
        20,
        5,
        -s * 0.6,
      );
    }
    disc(sea, 0, -6, 7, 29, 14);
    disc(sky, 0, -5.4, 10, 28.4, 13);
    disc(gold, 0, -5.4, 15, 24, 5);
    disc(cream, 0, -5.4, 16.5, 22, 4);
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      if (i !== 6)
        disc(
          i % 3 ? sky : sea,
          19 * sin(a),
          -5.4 + 19 * cos(a),
          18.6,
          i % 3 ? 1 : 1.7,
          1,
        );
    }
    // Heavy lids, pink cheeks and a yawn that has not quite started.
    for (const s of sides) {
      add(rod(arc(4.6, 3.4, PI, 2 * PI, 12), 0.95, 6), navy, s * 9, 0.4, 19);
      for (const i of [-1, 0, 1])
        box(
          navy,
          s * 9 + i * 3,
          -4 + Math.abs(i) * 0.9,
          19,
          0.9,
          2.6,
          0.8,
          0,
          i * 0.5,
        );
      disc(0xf2a08c, s * 13, -7.6, 18.4, 2.8, 1);
    }
    box(ink, -0.3, -1.6, 19.4, 2, 8, 0.8, 0.4, 0.1);
    box(ink, 3, 0.4, 19.6, 1.6, 13, 0.8, 0.4, -0.5);
    disc(gold, 0, -5.4, 20, 2, 1.4);
    disc(gold, 0, -17.6, 18.6, 7.4, 2);
    bulb("amber", 0, -17.6, 19.4, 4.4);
  },

  lighthouse({ add, box, disc, light }) {
    const red = 0xdd4a3c,
      lens: number[] = [];
    const rocks: [number, number, V2[]][] = [
      [
        0x6d7f8b,
        5,
        [
          [-35, -38],
          [35, -38],
          [31, -27],
          [20, -20],
          [2, -17],
          [-18, -19],
          [-30, -26],
        ],
      ],
      [
        0x8b9ca4,
        9,
        [
          [-30, -38],
          [-4, -38],
          [-6, -29],
          [-15, -23],
          [-26, -28],
        ],
      ],
      [
        0x7e909a,
        11,
        [
          [2, -38],
          [30, -38],
          [26, -29],
          [15, -24],
          [6, -29],
        ],
      ],
    ];
    for (const [color, z, points] of rocks)
      add(slab(points, 6, 3, 3), color, 0, 0, z);
    for (let i = 0; i < 7; i++)
      add(
        slab(arc(6.4, 5, 0, PI, 12), 3),
        i % 2 ? teal : mint,
        (i - 3) * 10.6,
        -39,
        16 + (i % 2),
      );
    const wide = (y: number) => 15.5 - (y + 22) * 0.16;
    for (let i = 0; i < 5; i++) {
      const y = -22 + i * 7.6;
      add(
        spin(
          [
            [wide(y), y],
            [wide(y + 7.6), y + 7.6],
          ],
          0.1,
        ),
        i % 2 ? cream : red,
        0,
        0,
        6,
      );
    }
    box(navy, 0, -17.6, 14, 7, 11, 2, 1);
    disc(navy, 0, -12.4, 14, 3.5, 2);
    disc(gold, 2, -17.6, 15.4, 0.8, 1);
    for (const y of [-3, 7]) box(navy, 0, y, 12, 3.4, 5, 2, 1);
    add(
      spin(
        [
          [10, 14],
          [14, 16.4],
          [14, 18.6],
          [0, 18.6],
        ],
        0.1,
      ),
      navy,
      0,
      0,
      6,
    );
    add(
      spin(
        [
          [8.6, 17],
          [8.6, 29],
        ],
        0.08,
      ),
      white,
      0,
      0,
      6,
      0,
      lens,
    );
    light("warm", lens, [0, 23, 10, 30]);
    for (const x of [-8.4, -3.2, 3.2, 8.4]) box(navy, x, 23, 10, 1.1, 12, 1.4);
    add(rod(arc(13.4, 1.4, PI, 2 * PI, 12), 0.7, 6), cream, 0, 21, 13);
    for (let i = -2; i < 3; i++) box(cream, i * 6.4, 19.4, 13, 0.9, 4.4, 0.9);
    add(
      spin(
        [
          [12, 28.4],
          [12, 30],
          [7, 34],
          [1.6, 36],
          [0, 36],
        ],
        0.08,
      ),
      red,
      0,
      0,
      6,
    );
    add(ball(2.2), gold, 0, 36.6, 7);
  },

  jar({ add, box, disc, bulb }) {
    const blue = 0x3f74b8,
      dough = 0xd39a57;
    const pot: V2[] = [
      [22, -36.6],
      [26, -35],
      [30, -24],
      [31, -10],
      [28, 4],
      [23, 11],
      [23, 14],
    ];
    add(spin(round(pot), 0.1), cream);
    for (const [y, r] of [
      [-33, 27.7],
      [-29.5, 28.8],
      [6.4, 27.4],
    ])
      add(
        spin(
          [
            [r, y],
            [r + 0.5, y + 2.2],
          ],
          0.1,
        ),
        blue,
        0,
        0,
        0.6,
      );
    add(
      spin(
        round([
          [25.5, 13],
          [26, 16],
          [24, 19],
          [14, 23],
          [6, 24.5],
          [0, 25],
        ]),
        0.1,
      ),
      blue,
      0,
      0,
      1,
    );
    add(
      spin(
        [
          [26.4, 13.6],
          [26.4, 15.6],
        ],
        0.1,
      ),
      cream,
      0,
      0,
      1.4,
    );
    disc(0xa86c35, 0, 30, 5, 9, 5);
    disc(dough, 0, 30.3, 6.4, 8.7, 5);
    for (const [x, y] of [
      [-4, 33],
      [2, 35],
      [4.6, 30],
      [-1, 29.4],
      [-5, 27.6],
      [2.4, 25.6],
    ])
      disc(0x4a2a20, x, y, 9, 1.4, 1);
    box(gold, 0, 9, 13, 12, 16, 4, 2);
    box(ochre, 0, 11, 15.4, 7, 7, 1, 0.5);
    box(ochre, 0, -13.6, 13, 45, 30, 5, 4);
    box(gold, 0, -13, 14.4, 44, 29, 5, 4);
    for (const s of sides) {
      disc(ochre, s * 13, -13, 17, 7.6, 2);
      disc(cream, s * 13, -13, 17.8, 6.2, 2);
      disc(ink, s * 13, -11.4, 19, 2.3, 0.6);
      box(ink, s * 13, -14.8, 19, 2, 6, 0.6);
      for (const y of [-24, -2]) disc(ochre, s * 18, y, 17, 1.5, 1);
    }
    bulb("green", 0, -13, 17, 3.7);
  },

  doorbell({ add, box, disc, screw, bulb }) {
    const wood = 0x9a6138;
    box(0x6b4026, 0, -0.5, 3, 48, 77, 6, 6);
    box(wood, 0, 0, 4.6, 47, 76, 6, 6);
    const plate = [
      ...arc(20, 20, 0, PI, 16, 0, 16),
      ...arc(20, 20, PI, 2 * PI, 16, 0, -16),
    ];
    add(slab(plate, 4, 1.6), gold, 0, 0, 8.6);
    for (const s of sides) for (const y of [-19, 5]) screw(s * 15.5, y, 10.6);
    disc(ochre, 0, 19, 11, 15.4, 2);
    add(button(14.4, 10), silver, 0, 19, 11);
    add(button(3, 2), ochre, 0, 19, 20.4);
    disc(ochre, 0, -7, 11, 11.4, 3);
    disc(ink, 0, -7, 12, 9.4, 3);
    add(
      spin(
        [
          [7.6, 0],
          [7.6, 3],
          [6.4, 4.4],
          [0, 4],
        ],
        0,
        true,
      ),
      cream,
      0,
      -7,
      13,
    );
    disc(ochre, 0, -26, 11, 7.6, 2);
    bulb("blue", 0, -26, 12, 4.6);
  },

  jukebox({ add, box, disc, light }) {
    const rose = 0xe0566c,
      deep = 0x9c2f48,
      lens: number[] = [];
    const arch = (w: number, foot: number): V2[] => [
      ...arc(w, w, 0, PI, 28, 0, 7),
      [-w, foot],
      [w, foot],
    ];
    for (const s of sides) box(ink, s * 22, -36.5, 6, 14, 5, 14, 1.5);
    add(slab(arch(31.5, -35), 12, 2), deep, 0, 0, 5);
    add(slab(arch(30.6, -34), 4, 1.5), rose, 0, 0, 10.4);
    const path = (w: number) =>
      [[w, -29], ...arc(w, w, 0, PI, 28, 0, 7), [-w, -29]] as V2[];
    for (const w of [28.4, 21]) add(rod(path(w), 1), silver, 0, 0, 13);
    add(rod(path(24.7), 2.7, 10), white, 0, 0, 13, 0, lens);
    const halos = path(24.7)
      .filter((_, i) => i % 7 === 1)
      .map(([x, y]) => [x, y, 15, 17]);
    for (const s of sides) halos.push([s * 24.7, -13, 15, 17]);
    light("amber", lens, ...halos);
    for (const s of sides)
      for (const y of [-29, -9, 7]) box(silver, s * 24.7, y, 15, 8.6, 3, 4, 1);
    add(slab(arch(18.6, 1), 2), navy, 0, 0, 12.5);
    disc(ink, 0, 11.4, 14, 12.4, 2);
    for (const r of [10, 8]) add(rod(arc(r), 0.3, 4), metal, 0, 11.4, 15);
    disc(teal, 0, 11.4, 15, 5, 1.6);
    disc(cream, 0, 11.4, 15.6, 1.4, 1.6);
    box(silver, 11.5, 15, 16.4, 1.8, 13, 1.6, 0.7, -0.5);
    box(silver, 0, -2.4, 14, 39, 7.6, 5, 2);
    for (let i = 0; i < 7; i++)
      box(i % 2 ? cream : 0xf2b45a, (i - 3) * 4.9, -2.4, 17, 3.7, 4, 1.4, 0.5);
    box(ink, 0, -20, 12, 37, 25, 3, 2);
    for (let i = -4; i < 5; i++)
      box(i % 2 ? silver : gold, i * 4, -20, 14, 1.7, 23, 2, 0.7);
    add(slab(diamond(9, 11), 3, 1, 3), rose, 0, -20, 16.4);
    add(slab(diamond(4.4, 5.6), 2, 0.6, 2), cream, 0, -20, 20);
  },

  watch({ add, box, disc, bulb }) {
    const plank = 0x6f9db0,
      x = -11;
    for (let i = 0; i < 4; i++) box(bark, -33 + i * 22, -33, 2, 6, 11, 8, 2);
    for (let i = 0; i < 8; i++)
      add(
        slab(arc(6.2, 4.6, 0, PI, 12), 3),
        i % 2 ? teal : mint,
        (i - 3.5) * 10.4,
        -39,
        12 + (i % 2),
      );
    box(bark, 0, -29.4, 8, 84, 5, 18, 1.5);
    box(walnut, 0, -28, 8, 83, 4, 17, 1.5);
    box(navy, x, -8, 5, 52, 38, 10, 1);
    for (let i = 0; i < 7; i++)
      box(i % 2 ? plank : 0x82b0c0, x, -23.4 + i * 5.3, 9, 52, 5.1, 6, 1);
    add(
      slab(
        [
          [-26, 10],
          [26, 10],
          [0, 30],
        ],
        8,
        1,
      ),
      plank,
      x,
      0,
      7,
    );
    for (const s of sides)
      box(0xc4513f, x + s * 16, 19.5, 11, 41, 6, 16, 2, -s * 0.65);
    box(0x8f3a35, x, 32.6, 11, 9, 6, 17, 2);
    disc(cream, x, 17, 13, 4.2, 5);
    disc(navy, x, 17, 14, 3, 5);
    // The keeper leans at the hatch, cap on and wide awake.
    box(cream, x, -4.6, 12, 34, 27, 4, 1.5);
    box(0x26384a, x, -4.4, 13, 30, 23, 4, 1);
    add(ball(11, 7), navy, x, -12, 12);
    add(ball(7.4, 8), 0xf0b98d, x, -4.6, 13);
    add(slab(arc(7.4, 8.4, PI, 2 * PI, 14), 3, 1.2), 0xeef0e8, x, -5.4, 17);
    add(button(1.9, 1.6), 0xe0906c, x, -4.6, 19);
    for (const s of sides) disc(ink, x + s * 3, -2.4, 17, 1, 1.4);
    add(slab(arc(8.6, 6, 0, PI, 14), 4, 1.5), navy, x, 0.6, 17);
    box(ink, x, 0.8, 19.4, 16, 2.2, 4, 1);
    disc(gold, x, 3.8, 19.4, 1.4, 1);
    box(walnut, x, -17.6, 16, 38, 4, 10, 1.5);
    // The harbour lamp hangs out over the quay.
    box(metal, 32, -2, 8, 3.6, 50, 5, 1.2);
    box(ochre, 32, -24, 8, 8, 5, 8, 1.5);
    disc(gold, 32, 6, 11, 11, 4);
    bulb("red", 32, 6, 13, 7.4);
    add(
      spin(
        [
          [9, 15],
          [9, 17],
          [4, 21],
          [0, 22],
        ],
        0.1,
      ),
      gold,
      32,
      0,
      10,
    );
  },
};
