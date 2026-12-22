import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  points,
  isHole,
  midpoint,
  kind,
  type Board,
  type Job,
  type XY,
  dist,
} from "./game";
import { gadget } from "./gadgets";
import { type Part } from "./circuit";

const materials = new Map<number, T.MeshLambertMaterial>();
function mesh(
  g: T.Group,
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
) {
  let m = materials.get(c);
  if (!m) {
    m = new T.MeshLambertMaterial({ color: c });
    materials.set(c, m);
  }
  const item = new T.Mesh(geo, m);
  item.position.set(x, -y, z);
  g.add(item);
  return item;
}
const box = (
  g: T.Group,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
) =>
  mesh(
    g,
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    c,
    x,
    y,
    z,
  );
const disc = (
  g: T.Group,
  c: number,
  x: number,
  y: number,
  z: number,
  r: number,
  d: number,
) =>
  mesh(g, new T.CylinderGeometry(r, r, d, 40).rotateX(Math.PI / 2), c, x, y, z);
const dark = 0x253337;
function breadboard() {
  const g = new T.Group();
  box(g, 0x939c98, 0, 0.27, -4.6, 45, 35, 7.8, 0.72);
  box(g, 0xb3b8b3, 0, 0, -2.7, 44.6, 33, 2, 0.4);
  for (const k of [-1, 1]) {
    box(g, 0xfdfbf2, 0, k * 9.87, -1.5, 45, 15.26, 3, 0.58);
    box(g, 0xd2d4c9, 0, k * 1.9, -0.97, 44.7, 0.8, 1, 0.2);
  }
  const holes = Object.entries(points).filter(([id]) => isHole(id));
  for (const [s, z, col] of [
    [1.61, 0.02, 0xc3c6bf],
    [1.21, 0.06, 0x617174],
    [0.91, 0.1, 0x263137],
  ]) {
    const m = new T.InstancedMesh(
      new T.BoxGeometry(s, s, 0.06),
      new T.MeshBasicMaterial({ color: col }),
      holes.length,
    );
    holes.forEach(([, p], i) =>
      m.setMatrixAt(i, new T.Matrix4().makeTranslation(p.x, -p.y, z)),
    );
    g.add(m);
  }
  return g;
}
export const wireColor = (p: Part) =>
  [p.a, p.b].includes("+")
    ? 0xe7432c
    : [p.a, p.b].includes("-")
      ? 0x233642
      : [p.a, p.b].includes("anode")
        ? 0xe66035
        : [p.a, p.b].includes("cathode")
          ? 0x334653
          : 0x008eb6;
export function path(p: Part) {
  const a = points[p.a],
    b = points[p.b],
    c = midpoint(p);
  return new T.CatmullRomCurve3([
    new T.Vector3(a.x, -a.y, 1.4),
    new T.Vector3(c.x, -c.y, 3.2),
    new T.Vector3(b.x, -b.y, 1.4),
  ]);
}
function part(g: T.Group, p: Part) {
  const a = points[p.a],
    b = points[p.b],
    m = midpoint(p),
    r = p.kind === "resistor";
  const color = r ? 0x82888d : wireColor(p);
  const tube = new T.TubeGeometry(path(p), 16, r ? 0.25 : 0.57, 10, false);

  mesh(g, tube, color, 0, 0, 0);
  for (const q of [a, b]) {
    disc(g, dark, q.x, q.y, 0.63, 0.91, 1.04);
    disc(g, color, q.x, q.y, 1.35, 0.66, 0.7);
  }
  if (!r) return;
  const body = new T.Group();
  g.add(body);
  body.position.set(m.x, -m.y, 3.2);
  body.rotation.z = Math.atan2(a.y - b.y, b.x - a.x);
  const band = (x: number, w: number, c: number, rad: number) =>
    mesh(
      body,
      new T.CylinderGeometry(rad, rad, w, 18).rotateZ(Math.PI / 2),
      c,
      x,
      0,
      0,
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
}
function meter() {
  const g = new T.Group();
  box(g, 0xde9226, 0, 1, 20, 84, 167, 40, 6);
  box(g, 0xffc541, 0, 0, 39, 84, 165, 12, 6);
  box(g, 0x263438, 0, -1, 44, 74, 154, 4, 2);
  box(g, 0x121c1e, 0, -44, 46, 66, 36, 3, 1.4);
  box(g, 0xc0d2b5, 0, -44, 48, 62, 32, 2, 0.8);
  disc(g, 0x11191e, 0, 15, 47, 22, 4);
  disc(g, 0x4b585c, 0, 15, 50, 19, 4);
  for (const i of [-1, 1]) {
    disc(g, i === 1 ? 0xe94b37 : 0x161a1d, i * 19, 62, 48, 8, 4);
    disc(g, 0x161c1e, i * 19, 62, 51, 5, 3);
  }
  const knob = box(g, 0x647276, 0, 15, 54, 10, 39, 5, 2);
  const tick = box(g, 0xffcc51, 0, 0, 57, 4, 7, 2, 0.6);
  return {
    g,
    mode: (v: boolean) => {
      const a = v ? -0.63 : 0.63;
      knob.rotation.z = a;
      tick.position.set(-Math.sin(a) * 14, -15 + Math.cos(a) * 14, 57);
    },
  };
}
function dispose(g: T.Group) {
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    }
  });
  g.clear();
}
export function scene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  const world = new T.Scene(),
    cam = new T.OrthographicCamera(0, 1, 1, 0, 0.1, 8000);
  cam.position.z = 4000;
  const light = new T.DirectionalLight(0xfff7ee, 1.76);
  light.position.set(-3, 6, 9);
  world.add(light, new T.AmbientLight(0xffffff, 1.78));
  const board = breadboard(),
    parts = new T.Group(),
    meter3 = meter();
  board.add(parts);
  const shelfModels = { robot: gadget("robot"), radio: gadget("radio") };
  const models = {
    practice: gadget("practice"),
    radio: gadget("radio"),
    robot: gadget("robot"),
  };
  const benchWorld = new T.Scene();
  benchWorld.add(
    light.clone(),
    new T.AmbientLight(0xffffff, 1.78),
    board,
    ...Object.values(models).map((m) => m.group),
  );
  world.add(meter3.g, ...Object.values(shelfModels).map((m) => m.group));
  renderer.autoClear = false;
  const pieces = new Map<string, { key: string; group: T.Group }>();
  let w = 0,
    h = 0;
  function place(g: T.Group, el: Element, units: number) {
    const rect = el.getBoundingClientRect();
    g.position.set(rect.x + rect.width / 2, h - rect.y - rect.height / 2, 0);
    g.scale.setScalar(rect.width / units);
    g.visible = !!rect.width;
  }
  function draw(b: Board, j: Job, ma: number, shelf: boolean, done: string[]) {
    if (w !== innerWidth || h !== innerHeight) {
      w = innerWidth;
      h = innerHeight;
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      renderer.setSize(w, h, false);
      cam.right = w;
      cam.top = h;
      cam.updateProjectionMatrix();
    }
    // Bending a single wire should leave every other mesh on the GPU.
    const removed = new Set(pieces.keys());
    for (const p of b.parts) {
      const key = JSON.stringify(p);
      removed.delete(p.id);
      const current = pieces.get(p.id);
      if (current?.key === key) continue;
      if (current) {
        current.group.removeFromParent();
        dispose(current.group);
      }
      const group = new T.Group();
      part(group, p);
      parts.add(group);
      pieces.set(p.id, { key, group });
    }
    for (const id of removed) {
      const { group } = pieces.get(id)!;
      group.removeFromParent();
      dispose(group);
      pieces.delete(id);
    }
    place(board, document.querySelector("#board")!, 45);
    place(meter3.g, document.querySelector("#meter")!, 84);
    meter3.mode(b.mode === "V");
    Object.entries(models).forEach(([id, m]) => {
      const active = id === kind(j);
      const target = active ? document.querySelector("#gadget") : null;
      if (target)
        place(
          m.group,
          target,
          id === "practice" ? 55 : id === "robot" ? 75 : 108,
        );
      else m.group.visible = false;
      m.light(ma);
    });
    for (const [id, m] of Object.entries(shelfModels)) {
      const slot =
        shelf && done.includes(id) ? document.querySelector("#s-" + id) : null;
      if (slot) {
        place(m.group, slot, id === "robot" ? 75 : 108);
        m.light(4);
      } else m.group.visible = false;
    }
    const area = document.getElementById("space")!.getBoundingClientRect();
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.setScissor(area.left, h - area.bottom, area.width, area.height);
    renderer.setScissorTest(true);
    renderer.render(benchWorld, cam);
    renderer.setScissorTest(false);
    renderer.render(world, cam);
  }
  return draw;
}
