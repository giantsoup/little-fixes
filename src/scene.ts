import {
  points,
  isHole,
  midpoint,
  wireColor,
  boardTall,
  rail,
  type Board,
} from "./game";
import type { Kind } from "./cast";
import { gadget } from "./gadgets";
import { bands, fixtures, pin, railed } from "./jobs";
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
function breadboard(rails: boolean) {
  const { out, add } = model(),
    tall = rails ? boardTall("watch") : boardTall("practice");
  add(box(45, tall, 7.8, 0.72), 0x939c98, 0, 0.27, -4.6);
  add(box(44.6, tall - 2, 2, 0.4), 0xb3b8b3, 0, 0, -2.7);
  if (rails)
    for (const k of [-1, 1]) {
      add(box(45, 3.2, 3, 0.4), 0xfdfbf2, 0, k * 19.3, -1.5);
      add(
        box(42.4, 0.34, 0.2, 0.05),
        k < 0 ? 0xd9452f : 0x2f5f9e,
        0,
        k * 20.25,
        0.02,
      );
    }
  for (const k of [-1, 1]) {
    add(box(45, 15.26, 3, 0.58), 0xfdfbf2, 0, k * 9.87, -1.5);
    add(box(44.7, 0.8, 1, 0.2), 0xd2d4c9, 0, k * 1.9, -0.97);
  }
  return out;
}
/** The socket rings are flat colour, and only their faces can be seen. */
function sockets(rails: boolean) {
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
      if (isHole(id) && (rails || Math.abs(p.y) < rail))
        add(face, color, p.x, p.y, z);
  }
  return out;
}
/** Chips and transistors that are already in the board. */
function seats(k: Kind) {
  const { out, add } = model();
  for (const f of fixtures[k] ?? []) {
    const legs = f.kind === "chip" ? f.pins : 3;
    for (let n = 1; n <= legs; n++) {
      const { x, y } = points[pin(f, n)];
      add(box(0.9, 1.5, 0.8, 0.15), 0xb9c1c2, x, y, 0.7);
    }
    if (f.kind === "chip") {
      const a = points[pin(f, 1)],
        z = points[pin(f, f.pins / 2)],
        x = (a.x + z.x) / 2;
      add(box(z.x - a.x + 2.2, 6.5, 2.6, 0.3), 0x263036, x, 0, 1.5);
      // A half circle cut into the pin 1 end.
      const cut = Array.from({ length: 12 }, (_, i) =>
        [null, i, i + 1].flatMap((n) => {
          const turn = ((n ?? 0) / 12 - 0.5) * Math.PI,
            r = n === null ? 0 : 0.95;
          return [r * Math.cos(turn), r * Math.sin(turn), 0, 0, 0, 1];
        }),
      ).flat();
      add(cut, 0x0b1012, a.x - 1.1, 0, 2.9);
      add(disc(0.36, 0.2, 16), 0x9fb0b0, a.x, 2.3, 2.85);
    } else {
      const { x, y } = points[f.holes[1]];
      add(box(6.4, 3.1, 3.4, 0.9), 0x263036, x, y, 2.6);
    }
  }
  return out;
}
function part(p: Part) {
  const { out, add } = model();
  const a = points[p.a],
    b = points[p.b],
    m = midpoint(p),
    r = p.kind !== "wire";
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
  if (p.kind === "diode") {
    band(0, 4.6, 0x20282c, 1.12);
    band(1.5, 0.7, 0xdfe5e4, 1.17);
    return out;
  }
  if (p.kind === "cap") {
    // Seen from above, a capacitor is a can with a pale stripe down its 0 V side.
    add(disc(1.95, 5, 40), 0x25507c, m.x, m.y, 4);
    add(disc(1.5, 0.3, 40), 0xc9d2d4, m.x, m.y, 6.6);
    for (const turn of [0, Math.PI / 2])
      add(box(2, 0.16, 0.1, 0.03), 0x87969a, m.x, m.y, 6.82, turn + 0.6);
    return out;
  }
  band(0, 6.3, 0xeac990, 1.06);
  for (const i of [-1, 1]) band(i * 2.43, 1.43, 0xe5bd83, 1.2);
  [...bands(p.ohms!), 0xb5892b].forEach((c, i) =>
    band(
      [-2.32, -1.13, 0.1, 2.19][i],
      0.55,
      c,
      i === 0 || i === 3 ? 1.22 : 1.1,
    ),
  );
  return out;
}
function meter(mode: Board["mode"]) {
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
  const a = { V: -0.63, C: 0.63, A: 0 }[mode];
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
  // For a moving piece: where its axis stands, then its angle, stretch and tilt.
  uniform vec3 axis, pose;
  varying vec3 n, tint;
  void main() {
    float c = cos(pose.x), s = sin(pose.x), u = cos(pose.z), v = sin(pose.z);
    mat3 move = mat3(1.0, 0.0, 0.0, 0.0, u, v, 0.0, -v, u) * mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    n = move * normal;
    tint = color;
    vec3 q = move * (position * vec3(pose.y, 1.0, 1.0)) + axis;
    vec3 p = q * place.z + vec3(place.xy, 0.0);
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
    vec3 lamp = mix(vec3(1.0), (key + 1.78) / 3.14159265, min(lit, 1.0));
    // Gadgets are painted with their own soft highlight.
    if (lit > 1.5) lamp = vec3(0.63 + 0.37 * n.z + 0.34 * n.y - 0.21 * n.x);
    vec3 c = tint * glow.rgb * lamp;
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
    glow = at("glow"),
    axis = at("axis"),
    pose = at("pose");
  const planted = () => {
    gl.uniform3f(axis, 0, 0, 0);
    gl.uniform3f(pose, 0, 1, 0);
  };
  planted();
  gl.enable(gl.DEPTH_TEST);
  // The page shows through wherever a glow reaches past its gadget.
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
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
  /** Builds a mesh the first time it's needed. */
  const once = <K, V>(make: (key: K) => V) => {
    const made = new Map<K, V>();
    return (key: K) => {
      if (!made.has(key)) made.set(key, make(key));
      return made.get(key)!;
    };
  };
  const boards = once((rails: boolean) => ({
      top: upload(breadboard(rails)),
      holes: upload(sockets(rails)),
    })),
    seated = once((k: Kind) => fixtures[k] && upload(seats(k))),
    meters = once((mode: Board["mode"]) => upload(meter(mode))),
    gadgets = once((k: Kind) => {
      const { units, shell, moving, lights } = gadget(k);
      return {
        units,
        shell: upload(shell),
        moving: moving.map(({ mesh, ...way }) => ({
          ...way,
          mesh: upload(mesh),
        })),
        lights: lights.map(({ lens, halo, glow }) => ({
          lens: upload(lens),
          halo: upload(halo),
          glow,
        })),
      };
    });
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
  function show3(k: Kind, el: Element | null, levels: number[], turn: number) {
    if (!el) return;
    const g = gadgets(k);
    if (!over(el, g.units)) return;
    const lit = g.lights.map(({ glow, ...mesh }, i) => ({
      ...mesh,
      ...{ color: glow(levels[i] ?? 0) },
    }));
    show(g.shell);
    for (const m of g.moving) {
      const { angle, wide } = m.pose(turn);
      gl.uniform3f(axis, ...m.axis);
      gl.uniform3f(pose, angle, wide, m.tilt);
      show(m.mesh, 2);
    }
    if (g.moving.length) planted();
    for (const { lens, color } of lit) show(lens, 0, color.lens);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    for (const { halo, color } of lit)
      if (color.halo[3]) show(halo, 0, color.halo);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  function draw(
    b: Board,
    k: Kind,
    levels: number[],
    turn: number,
    shelf: { kind: Kind; levels: number[]; turn: number }[],
  ) {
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
      const key = k + JSON.stringify(p);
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
      const { top, holes } = boards(railed(k)),
        fixed = seated(k);
      show(top, 1);
      show(holes);
      if (fixed) show(fixed, 1);
      for (const { mesh } of pieces.values()) show(mesh, 1);
    }
    show3(k, document.querySelector("#gadget"), levels, turn);
    gl.disable(gl.SCISSOR_TEST);
    if (over(document.querySelector("#meter")!, 84)) show(meters(b.mode), 1);
    for (const g of shelf)
      show3(g.kind, document.querySelector("#s-" + g.kind), g.levels, g.turn);
  }
  return draw;
}
