/** Small triangle-list shapes for Simple graphics. Each vertex is x, y, z and its normal. */
export type Shape = number[];
type V3 = [number, number, number];

/** Rec. 709 light from an sRGB hex colour. */
export const paint = (hex: number): V3 =>
  [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => {
    const c = v / 255;
    return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as V3;

/** A box, with one bevel along each edge when it has a radius. */
export function box(w: number, h: number, d: number, r = 0): Shape {
  const out: Shape = [],
    size = [w / 2, h / 2, d / 2];
  r = Math.min(...size, r);
  const steps = r ? [-1, -1, 1, 1] : [-1, 1];
  const last = steps.length - 1;
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const u = (axis + 1) % 3,
        v = (axis + 2) % 3;
      const put = (i: number, j: number) => {
        const p = [0, 0, 0],
          n = [0, 0, 0];
        for (const [k, s, edge] of [
          [axis, side, true],
          [u, steps[i], i % last === 0],
          [v, steps[j], j % last === 0],
        ] as [number, number, boolean][]) {
          p[k] = s * (size[k] - r);
          n[k] = k === axis || (r && edge) ? s : 0;
        }
        const l = Math.hypot(...n);
        out.push(
          ...p.map((c, k) => c + (n[k] / l) * r),
          ...n.map((c) => c / l),
        );
      };
      for (let i = 0; i < last; i++)
        for (let j = 0; j < last; j++)
          for (const [a, b] of [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
            [1, 1],
            [0, 1],
          ])
            put(i + a, j + b);
    }
  return out;
}

/** A capped cylinder along z, or along x. The far end can have its own radius. */
export function disc(
  near: number,
  d: number,
  n: number,
  far = near,
  alongX = false,
) {
  const out: Shape = [];
  const put = (r: number, a: number, end: number, nz: number) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      slope = (far - near) / d,
      k = nz ? 0 : 1 / Math.hypot(1, slope);
    const p = [r * c, r * s, (end * d) / 2],
      q = [c * k, s * k, nz || slope * k];
    out.push(...(alongX ? [p[2], p[0], p[1], q[2], q[0], q[1]] : [...p, ...q]));
  };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      b = ((i + 1) / n) * Math.PI * 2;
    for (const [angle, end] of [
      [a, -1],
      [b, -1],
      [b, 1],
      [a, -1],
      [b, 1],
      [a, 1],
    ])
      put(end > 0 ? near : far, angle, end, 0);
    for (const end of [-1, 1]) {
      const r = end > 0 ? near : far;
      put(0, a, end, end);
      put(r, a, end, end);
      put(r, b, end, end);
    }
  }
  return out;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** A centripetal Catmull-Rom through three points, sampled at even distances. */
export function curve(a: V3, m: V3, b: V3, steps: number) {
  const before = sub(a, sub(m, a)),
    after = sub(b, sub(m, b));
  const point = (t: number): V3 => {
    const [p0, p1, p2, p3] = t < 0.5 ? [before, a, m, b] : [a, m, b, after],
      k = t < 0.5 ? t * 2 : t * 2 - 1;
    const gap = (p: V3, q: V3) => Math.sqrt(Math.hypot(...sub(p, q))) || 1;
    const d0 = gap(p0, p1),
      d1 = gap(p1, p2),
      d2 = gap(p2, p3);
    return [0, 1, 2].map((i) => {
      const [w, x, y, z] = [p0[i], p1[i], p2[i], p3[i]];
      const u = ((x - w) / d0 - (y - w) / (d0 + d1) + (y - x) / d1) * d1,
        v = ((y - x) / d1 - (z - x) / (d1 + d2) + (z - y) / d2) * d1;
      return (
        x +
        u * k +
        (-3 * x + 3 * y - 2 * u - v) * k * k +
        (2 * x - 2 * y + u + v) * k ** 3
      );
    }) as V3;
  };
  const fine = Array.from({ length: 201 }, (_, i) => point(i / 200)),
    length = [0];
  for (let i = 1; i < fine.length; i++)
    length.push(length[i - 1] + Math.hypot(...sub(fine[i], fine[i - 1])));
  let at = 1;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const want = (i / steps) * length[200];
    while (at < 200 && length[at] < want) at++;
    const k = (want - length[at - 1]) / (length[at] - length[at - 1] || 1);
    return point((at - 1 + k) / 200);
  });
}
export function tube(path: V3[], r: number, sides: number): Shape {
  const out: Shape = [];
  let normal: V3 | undefined;
  const rings = path.map((p, i) => {
    const t = unit(
      sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(0, i - 1)]),
    );
    // Carry one side of the tube along the path, so the skin never twists.
    const seed: V3 = normal ?? (Math.abs(t[0]) < 0.6 ? [1, 0, 0] : [0, 1, 0]);
    const side = cross(t, seed);
    normal = unit(cross(side, t));
    const other = cross(t, normal);
    return Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * Math.PI * 2;
      const n = normal!.map((c, k) => c * Math.cos(a) + other[k] * Math.sin(a));
      return [...p.map((c, k) => c + n[k] * r), ...n];
    });
  });
  for (let i = 1; i < rings.length; i++)
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides,
        a = rings[i - 1],
        b = rings[i];
      out.push(...a[j], ...b[j], ...b[k], ...a[j], ...b[k], ...a[k]);
    }
  return out;
}
