import * as T from "three";
import { kind, points, type Board, type Job } from "../game";
import spec from "./stage.json";
import { attic, pose, sightline } from "./room";
import type { Assets } from "./assets";
import {
  boardDepth,
  breadboard,
  cable,
  contactShadow,
  disposePaint,
  glowTexture,
  landing,
  part,
  release,
  stock,
} from "./models";

type Rect = { x: number; y: number; w: number; h: number };
type View = {
  board: Board;
  job: Job;
  ma: number;
  shelf: boolean;
  done: string[];
  still: boolean;
  course?: { positive: boolean; negative: boolean; shorted: boolean };
};
const desk = 0.075,
  eye = spec.bench.eye,
  tall = spec.bench.height;
const flat = -Math.PI / 2;
const $ = (id: string) => document.getElementById(id)!;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The bench DOM pieces that live on 3D surfaces. They share one projection with the models. */
const surfaces = [
  "note",
  "supply",
  "meter",
  "probes",
  "rack",
  "board",
] as const;
type Surface = (typeof surfaces)[number];

export function stage(assets: Assets, onSettle: () => void) {
  const canvas = document.createElement("canvas");
  canvas.id = "stage";
  canvas.setAttribute("aria-hidden", "true");
  $("scene").after(canvas);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x120a06);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera();
  // Reflections: the attic itself, plus a soft card over the bench so metal seen from above has something to catch.
  const mirror = new T.Scene();
  mirror.background = assets.around;
  const card = new T.Mesh(
    new T.CircleGeometry(8.5, 40).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color: new T.Color(2.1, 1.95, 1.8) }),
  );
  card.position.set(-2.5, 8, 1.5);
  mirror.add(card);
  const pmrem = new T.PMREMGenerator(renderer),
    around = pmrem.fromScene(mirror, 0.03);
  pmrem.dispose();
  card.geometry.dispose();
  card.material.dispose();
  scene.environment = around.texture;
  scene.environmentIntensity = 0.72;

  // ---- light: the lamp casts shadows, the reflections above supply its colour in metal ----
  const lamp = new T.SpotLight(0xfff1df, 800, 0, 0.72, 0.8, 2);
  lamp.position.set(-10.5, 16, -2.6);
  lamp.target.position.set(0.6, 0, -1.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 6;
  lamp.shadow.camera.far = 34;
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.025;
  const window_ = new T.DirectionalLight(0x9dbcf2, 0.75);
  window_.position.set(4, 7, -11);
  const fill = new T.DirectionalLight(0xf3efff, 0.85);
  fill.position.set(3, 14, 13);
  const bulb = new T.PointLight(0xffb35c, 0, 9, 2);
  scene.add(lamp, lamp.target, window_, fill, bulb);

  // ---- room ----
  const seen = sightline(renderer, assets.room);
  const shell = attic(
    assets.seated,
    assets.above,
    assets.outside,
    seen.depthTexture!,
  );
  for (const m of assets.room) {
    m.material = m.name === "panes" ? shell.glass : shell.walls;
    m.frustumCulled = false;
    scene.add(m);
  }
  const catcher = new T.ShadowMaterial({ color: 0x050202, opacity: 0.62 });
  const receive = (
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    upright = false,
  ) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), catcher);
    if (!upright) m.rotation.x = flat;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const shelfY = spec.shelf.z,
    shelfZ = -spec.shelf.y;
  receive(30, 15.4, 0, desk, 0.4);
  const ledge = [
    receive(17.8, 2.6, 0.2, shelfY + 0.006, -8.25),
    receive(17.8, 0.6, 0.2, shelfY + 0.3, -9.56, true),
  ];

  // ---- props ----
  const prop = assets.prop;
  const blob = contactShadow(),
    glowMap = glowTexture();
  const halo = (color: number, size: number) => {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        color,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0,
        toneMapped: false,
      }),
    );
    s.scale.setScalar(size);
    return s;
  };
  const lens = (color: number, glow: number) =>
    new T.MeshPhysicalMaterial({
      color,
      emissive: glow,
      emissiveIntensity: 0,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    });

  function robot() {
    const g = new T.Group(),
      mat = lens(0x07090e, 0xff5a12);
    const iris = prop("eye", mat);
    iris.position.set(0, 3.42, 1.14);
    const spark = halo(0xff7a24, 3.6);
    spark.position.set(0, 3.42, 1.9);
    const core = halo(0xffd08a, 1.0);
    core.position.set(0, 3.42, 1.75);
    g.add(prop("robot"), iris, core, spark);
    return {
      g,
      wide: 4.9,
      deep: 1.39,
      mid: 2.6,
      shelf: 0.8,
      tail: [0.3, 0.98, 0.9],
      light(ma: number) {
        const k = Math.min(1, ma / 4),
          hot = T.MathUtils.clamp((ma - 4) / 9, 0, 1);
        mat.emissive.setRGB(1, 0.17 + hot * 0.2, 0.02 + hot * 0.05);
        mat.emissiveIntensity = k * 1.5;
        core.material.opacity = k * 0.75;
        spark.material.opacity = k * (0.42 + hot * 0.3);
      },
    };
  }
  function radio() {
    const g = new T.Group(),
      mat = lens(0x4a0c06, 0xff2a08);
    const pip = prop("lamplet", mat);
    pip.position.set(1.72, 0.72, 0.84);
    const spark = halo(0xff4a1c, 1.5);
    spark.position.set(1.72, 0.72, 1.05);
    const dial = halo(0xffa83c, 2.1);
    dial.position.set(1.38, 1.95, 1.2);
    g.add(prop("radio"), pip, spark, dial);
    return {
      g,
      wide: 5.2,
      deep: 0.76,
      mid: 1.95,
      shelf: 0.8,
      tail: [0.42, 0.06, 0.3],
      light(ma: number) {
        const k = Math.min(1, ma / 4);
        mat.emissiveIntensity = k * 2;
        spark.material.opacity = k * 0.8;
        dial.material.opacity = k * 0.42;
      },
    };
  }
  function indicator() {
    const g = new T.Group(),
      mat = lens(0x8c1009, 0xff2408);
    mat.transparent = true;
    mat.opacity = 0.93;
    const dome = new T.Mesh(
      new T.LatheGeometry(
        [
          [0.37, 0.36],
          [0.37, 0.42],
          [0.31, 0.43],
          [0.31, 0.78],
          ...Array.from({ length: 9 }, (_, i) => [
            0.31 * Math.cos((i * Math.PI) / 16),
            0.78 + 0.31 * Math.sin((i * Math.PI) / 16),
          ]),
        ].map(([r, y]) => new T.Vector2(r, y)),
        36,
      ),
      mat,
    );
    dome.position.z = -0.08;
    dome.castShadow = true;
    const spark = halo(0xff3414, 2.6);
    spark.position.set(0, 1.35, -0.08);
    const core = halo(0xffc0a0, 0.7);
    core.position.set(0, 1.3, -0.08);
    g.add(prop("holder"), dome, core, spark);
    return {
      g,
      wide: 2.2,
      deep: 0.3,
      mid: 0,
      shelf: 0,
      tail: [0.45, 0.17, 0.92],
      light(ma: number) {
        const k = Math.min(1, ma / 9);
        mat.emissiveIntensity = ma ? 0.5 + k * 1.2 : 0;
        core.material.opacity = ma ? 0.4 + k * 0.5 : 0;
        spark.material.opacity = ma ? 0.3 + k * 0.6 : 0;
      },
    };
  }
  const gadgets = { robot: robot(), radio: radio(), practice: indicator() };
  type Name = keyof typeof gadgets;
  const under = new Map<string, T.Mesh>();
  const shadowOf = (id: string) => {
    let m = under.get(id);
    if (!m) {
      m = blob();
      under.set(id, m);
      scene.add(m);
    }
    return m;
  };
  for (const g of Object.values(gadgets)) scene.add(g.g);

  const meter = new T.Group(),
    knob = prop("knob");
  knob.position.set(0, 1.12, 0.62);
  meter.add(prop("meter"), knob);
  const clipboard = new T.Group(),
    back = prop("boardback"),
    sheet = prop("sheet"),
    clip = prop("clip");
  clipboard.add(back, sheet, clip);
  const supply = new T.Group(),
    rockerMat = new T.MeshPhysicalMaterial({
      color: 0xc22b12,
      roughness: 0.3,
      clearcoat: 0.6,
      emissive: 0xff4a10,
      emissiveIntensity: 0,
    }),
    rocker = prop("rocker", rockerMat),
    supplyGlow = halo(0xff6a22, 1.5);
  rocker.position.y = 0.4;
  supplyGlow.position.y = 0.8;
  supply.add(prop("supply"), rocker, supplyGlow);
  const board = new T.Group();
  board.rotation.x = flat;
  const pieces = new T.Group();
  board.add(breadboard(), pieces);
  for (const id of ["+", "anode", "cathode", "-"]) {
    const t = prop("terminal");
    t.rotation.x = Math.PI / 2;
    t.scale.setScalar(6.3);
    t.position.set(points[id].x, -points[id].y, -2.2);
    t.userData.id = id;
    board.add(t);
  }
  const leads = new T.Group(),
    cords = new T.Group();
  const bins = new Map<string, T.Group>();
  const probes = {} as Record<"red" | "black", { g: T.Group; ring: T.Mesh }>;
  for (const id of ["red", "black"] as const) {
    const g = new T.Group();
    const skin = new T.MeshPhysicalMaterial({
      color: id === "red" ? 0xb5170d : 0x191719,
      roughness: 0.32,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
    });
    g.add(
      prop(
        "tip",
        new T.MeshStandardMaterial({
          color: 0xe6ddcf,
          metalness: 1,
          roughness: 0.2,
        }),
      ),
      prop("grip", skin),
    );
    const ring = new T.Mesh(
      new T.TorusGeometry(1.45, 0.2, 10, 40),
      new T.MeshBasicMaterial({
        color: id === "red" ? 0xff5136 : 0x9fe8ff,
        toneMapped: false,
      }),
    );
    board.add(ring);
    ring.position.z = 0.25;
    probes[id] = { g, ring };
    scene.add(g);
  }

  // ---- the first lesson's battery and bulb ----
  const lesson = new T.Group(),
    cell = prop("battery"),
    socket = prop("socket");
  const glassMat = new T.MeshPhysicalMaterial({
    color: 0xfff4e2,
    transparent: true,
    opacity: 0.2,
    roughness: 0.04,
    clearcoat: 1,
    side: T.DoubleSide,
    depthWrite: false,
    emissive: 0xff9a34,
    emissiveIntensity: 0,
  });
  const hot = new T.MeshStandardMaterial({
    color: 0x5a4a3c,
    metalness: 0.6,
    roughness: 0.4,
    emissive: 0xffc060,
    emissiveIntensity: 0,
  });
  const envelope = prop("glass", glassMat);
  envelope.children[0].castShadow = false;
  envelope.children[0].renderOrder = 3;
  const bloom = halo(0xffa53c, 6.4),
    heart = halo(0xffe2ae, 2.2);
  bloom.position.set(0, 1.4, -2.5);
  heart.position.set(0, 1.2, -2.35);
  socket.add(envelope, prop("filament", hot), heart, bloom);
  const loop = new T.Group(),
    sparks = Array.from({ length: 14 }, () => halo(0xfff0bd, 0.5));
  lesson.add(cell, socket, loop, ...sparks);
  let routes: T.CatmullRomCurve3[] = [];
  scene.add(meter, clipboard, supply, board, leads, cords, lesson);

  // ---- layout: the DOM decides where things go, in bench pixels ----
  let w = 1,
    h = 1,
    ratio = 1;
  const rects = {} as Record<Surface | "gadget" | "space" | "lamp", Rect>;
  const buttons = new Map<string, Rect>();
  const height = {} as Record<Surface, number>;
  const tags = new Map<string, HTMLElement>();
  let top = 0;
  const unit = () => tall / h;

  function measure() {
    const head = document.querySelector("header")!.getBoundingClientRect();
    top = head.bottom;
    w = Math.max(1, innerWidth);
    h = Math.max(1, innerHeight - top);
    ratio = w / h;
    for (const id of surfaces) $(id).style.transform = "";
    const read = (el: Element | null): Rect => {
      if (!el) return { x: 0, y: 0, w: 0, h: 0 };
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y - top, w: r.width, h: r.height };
    };
    for (const id of [...surfaces, "gadget", "space"] as const)
      rects[id] = read($(id));
    rects.lamp = read(document.querySelector(".lf-picture"));
    buttons.clear();
    for (const el of document.querySelectorAll<HTMLElement>(
      "#rack [data-act], #probes [data-act]",
    ))
      buttons.set(el.dataset.act!, read(el));
    renderer.setPixelRatio(density);
    renderer.setSize(w, h, false);
    canvas.style.top = top + "px";
    canvas.style.height = h + "px";
  }
  /** World position of a bench pixel, and scale for a model whose key face is `plane` above its base. */
  function seat(
    g: T.Object3D,
    r: Rect,
    units: number,
    plane: number,
    base = desk,
  ) {
    const a = (r.w * unit()) / units,
      s = (a * (1 - base / eye)) / (1 + (a * plane) / eye);
    at(g, r.x + r.w / 2, r.y + r.h / 2, base + plane * s);
    g.position.y = base;
    g.scale.setScalar(s);
    g.visible = r.w > 0;
    return s;
  }
  function at(g: T.Object3D, px: number, py: number, y: number) {
    const k = unit() * (1 - y / eye);
    g.position.set((px - w / 2) * k, y, (py - h / 2) * k);
  }
  const lay = (id: string, r: Rect, spread = 1.16, y = desk + 0.004) => {
    const m = shadowOf(id);
    m.visible = r.w > 0;
    at(m, r.x + r.w / 2, r.y + r.h / 2, y);
    const k = unit();
    m.scale.set(r.w * k * spread, 1, r.h * k * spread);
    return m;
  };

  let view: View | undefined,
    t = 0,
    goal = 0,
    started = 0,
    from = 0,
    dirty = true,
    frame = 0,
    clock = 0,
    last = 0,
    disposed = false,
    rolling = false,
    calm = false,
    slow = 0,
    density = Math.min(2, devicePixelRatio);
  const settle = () => {
    document.body.classList.remove("gliding");
    onSettle();
  };
  const sway = new T.Vector2(),
    lean = new T.Vector2();
  const active = (): Name => kind(view!.job) as Name;
  const bench = { p: new T.Vector3(), q: new T.Quaternion(), s: 1 },
    perch = { p: new T.Vector3(), q: new T.Quaternion(), s: 1 };

  let wired = "";
  const live = new Map<string, { key: string; g: T.Group }>();
  function sync() {
    const { board: b, course } = view!;
    // clipboard
    const n = rects.note;
    const open = n.w > 90;
    clipboard.visible = open;
    if (open) {
      const s = (n.w * unit()) / 3.18;
      at(clipboard, n.x + n.w / 2, n.y + n.h / 2, desk + 0.2 * s);
      clipboard.position.y = desk;
      const tallness = n.h / n.w;
      back.scale.set(s, s, (s * (tallness * 3.18 + 0.52)) / 6.96);
      sheet.scale.set(s * 1.0, s, (s * (tallness * 3.18 + 0.12)) / 6.5);
      sheet.position.y = 0.12 * s;
      const c = Math.min(s * 0.74, 74 * unit());
      clip.scale.setScalar(c);
      clip.position.set(0, 0.06 * s, -(((tallness * 3.18) / 2) * s - 0.14 * c));
      height.note = desk + 0.2 * s;
    }
    lay(
      "note",
      { x: n.x - 10, y: n.y - 10, w: open ? n.w + 20 : 0, h: n.h + 20 },
      1.1,
    );

    height.meter = desk + 1.12 * seat(meter, rects.meter, 3.5, 1.12);
    knob.rotation.y = b.mode === "V" ? -0.72 : 0.72;
    lay("meter", rects.meter);
    height.supply = desk + 0.36 * seat(supply, rects.supply, 1.72, 0.36);
    lay("supply", rects.supply);
    rocker.rotation.x = b.power ? 0 : 0;
    rocker.scale.z = b.power ? -1 : 1;
    rockerMat.emissiveIntensity = b.power ? 0.85 : 0;
    supplyGlow.material.opacity = b.power ? 0.6 : 0;

    // bins
    height.rack = height.probes = desk;
    for (const [id, r] of buttons) {
      if (!/^(part:|reveal)/.test(id)) continue;
      let g = bins.get(id);
      if (!g) {
        g = new T.Group();
        g.add(prop("bin"));
        if (id !== "reveal") {
          const inner = stock(id.slice(5));
          inner.name = "stock";
          g.add(inner);
        }
        bins.set(id, g);
        scene.add(g);
      }
      const s = seat(g, r, 1.5, 0.38);
      const deep = (r.h * unit()) / 1.5;
      g.scale.z = (deep / ((r.w * unit()) / 1.5)) * s;
      const inner = g.getObjectByName("stock");
      if (inner) {
        const k = Math.min(1, deep / s);
        inner.scale.set(k * 0.98, k, (k * s) / g.scale.z);
        inner.position.z = -0.02;
      }
      height.rack = desk + 0.38 * s;
      lay(id, r, 1.12);
    }
    for (const [id, g] of bins)
      if (!buttons.get(id)?.w) g.visible = shadowOf(id).visible = false;

    // board
    const scale = (() => {
      const r = rects.board;
      const a = (r.w * unit()) / 45,
        s = (a * (1 - desk / eye)) / (1 + (a * boardDepth) / eye);
      at(board, r.x + r.w / 2, r.y + r.h / 2, desk + boardDepth * s);
      board.scale.setScalar(s);
      board.visible = r.w > 0;
      height.board = desk + boardDepth * s;
      lay("board", r, 1.14);
      return s;
    })();
    const css = (id: string) =>
      getComputedStyle(
        document.querySelector(`[data-contact="${CSS.escape(id)}"]`)!,
      ).display !== "none";
    for (const o of board.children)
      if (o.userData.id) o.visible = css(o.userData.id);
    const removed = new Set(live.keys());
    for (const p of b.parts) {
      const key = JSON.stringify(p);
      removed.delete(p.id);
      const had = live.get(p.id);
      if (had?.key === key) continue;
      if (had) release(had.g);
      const g = part(p);
      pieces.add(g);
      live.set(p.id, { key, g });
    }
    for (const id of removed) {
      release(live.get(id)!.g);
      live.delete(id);
    }

    // gadget on the bench
    const g = gadgets[active()];
    const r = rects.gadget;
    {
      const a = (r.w * unit()) / g.wide,
        s = a / (1 + (a * g.deep) / eye);
      const probe = new T.Object3D();
      at(probe, r.x + r.w / 2, r.y + r.h / 2, desk + g.deep * s);
      bench.p.copy(probe.position);
      if (active() === "practice") bench.p.y = desk;
      else bench.p.z += g.mid * s;
      bench.q.setFromAxisAngle(
        new T.Vector3(1, 0, 0),
        active() === "practice" ? 0 : flat,
      );
      bench.s = s;
    }
    lay(
      "gadget",
      { x: r.x + r.w * 0.2, y: r.y + r.h * 0.16, w: r.w * 0.6, h: r.h * 0.76 },
      1.2,
    );

    // cords from the gadget to its terminals, and from the meter to its probes
    const key = JSON.stringify([
      rects.gadget,
      rects.board,
      rects.meter,
      buttons.get("red"),
      buttons.get("black"),
      b.red,
      b.black,
      active(),
      h,
    ]);
    if (key !== wired) {
      wired = key;
      for (const c of [...leads.children, ...cords.children]) release(c);
      const local = (id: string, z: number) => {
        const q = landing(id);
        return new T.Vector3(q.x * scale, z * scale, q.y * scale).add(
          board.position,
        );
      };
      if (r.w && rects.board.w)
        for (const [id, side] of [
          ["anode", -1],
          ["cathode", 1],
        ] as const) {
          const [x, y, z] = g.tail;
          const start = new T.Vector3(side * x, y, z)
            .multiplyScalar(bench.s)
            .applyQuaternion(bench.q)
            .add(bench.p);
          const end = local(id, 0);
          end.z -= 4.4 * scale;
          const mid = start.clone().lerp(end, 0.5);
          const c = cable(
            [
              start,
              start.clone().add(new T.Vector3(0, 0, 0.12)),
              new T.Vector3(
                start.x * 0.4 + end.x * 0.6,
                mid.y + 0.12,
                start.z * 0.65 + end.z * 0.35,
              ),
              new T.Vector3(end.x, end.y + 0.1, end.z - 0.22),
              end,
            ],
            0.6 * scale,
            side < 0 ? 0xe03a22 : 0x1c1b1d,
          );
          leads.add(c);
        }
      for (const id of ["red", "black"] as const) {
        const { g: p, ring } = probes[id];
        const home = buttons.get(id),
          spot = b[id];
        p.visible = ring.visible = false;
        if (!home?.w || !rects.meter.w) {
          shadowOf(id).visible = false;
          continue;
        }
        let tail: T.Vector3, lead: T.Vector3;
        const long = 4.86;
        const area = rects.space;
        const q = spot ? points[spot] : undefined;
        const px = q
            ? rects.board.x + rects.board.w / 2 + (q.x / 45) * rects.board.w
            : 0,
          py = q
            ? rects.board.y + rects.board.h / 2 + (q.y / 45) * rects.board.w
            : 0;
        const reach =
          !!q &&
          px >= area.x &&
          px <= area.x + area.w &&
          py >= area.y &&
          py <= area.y + area.h;
        const angle = id === "red" ? 0.72 : -0.62;
        if (reach) {
          const lift = 0.3,
            dir = new T.Vector3(
              Math.cos(angle) * Math.cos(lift),
              Math.sin(lift),
              Math.sin(angle) * Math.cos(lift),
            );
          p.scale.setScalar((Math.min(210, h * 0.23) * unit()) / long);
          at(p, px, py, height.board);
          p.position.y -= 0.02;
          p.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir);
          tail = p.position.clone().addScaledVector(dir, long * p.scale.x);
          lead = dir.clone().multiplyScalar(0.7);
          ring.visible = true;
          ring.position.x = q!.x;
          ring.position.y = -q!.y;
          shadowOf(id).visible = false;
        } else {
          const length = home.h - 34;
          p.scale.setScalar((length * unit()) / long);
          at(p, home.x + home.w / 2, home.y + 4, desk + 0.44 * p.scale.x);
          p.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), flat);
          tail = p.position.clone();
          tail.z += long * p.scale.x;
          lead = new T.Vector3(0, 0, 0.35);
          const m = lay(
            id,
            {
              x: home.x + home.w / 2 - 9,
              y: home.y + 20,
              w: 18,
              h: length - 20,
            },
            1.5,
          );
          m.visible = true;
        }
        p.visible = true;
        const s = meter.scale.x,
          jack = new T.Vector3(
            (id === "red" ? 0.76 : -0.76) * s,
            1.2 * s,
            3.14 * s,
          ).add(meter.position);
        const low = (rects.meter.y + rects.meter.h - h / 2) * unit();
        const drop = Math.min(
          tall / 2 - 0.2,
          low + (id === "red" ? 0.42 : 0.66),
        );
        const pts = reach
          ? [
              jack,
              jack.clone().add(new T.Vector3(0, -0.06, 0.22)),
              new T.Vector3(jack.x - 0.5, desk + 0.1, drop),
              new T.Vector3(
                meter.position.x - 2.0 * s,
                view!.board.zoom > 1.001 ? height.board + 0.12 : desk + 0.12,
                low - (id === "red" ? 0.3 : 1.2),
              ),
              tail.clone().add(lead),
              tail,
            ]
          : [
              jack,
              jack.clone().add(new T.Vector3(0, -0.06, 0.22)),
              new T.Vector3(
                jack.x + (id === "red" ? 0.2 : 0.35),
                desk + 0.12,
                drop - 0.12,
              ),
              new T.Vector3((jack.x + tail.x) / 2 + 0.15, desk + 0.1, drop),
              new T.Vector3(
                tail.x - 0.04,
                desk + 0.12,
                Math.max(drop - 0.2, tail.z + 0.3),
              ),
              tail,
            ];
        cords.add(cable(pts, 0.072, id === "red" ? 0xd12a18 : 0x1c1b1d, 90));
      }
    }

    // first lesson
    const lampRect = rects.lamp;
    lesson.visible = !!course && lampRect.w > 0;
    if (lesson.visible) {
      const k = lampRect.w / 700;
      const px = (x: number, y: number): [number, number] => [
        lampRect.x + x * k,
        lampRect.y + y * k,
      ];
      const size = 104 * k * unit();
      at(socket, ...px(350, 232), desk + 0.5 * size);
      socket.position.y = desk;
      socket.scale.setScalar(size);
      const cs = 64 * k * unit();
      at(cell, ...px(350, 411), desk + 0.25 * cs);
      cell.position.y = desk;
      cell.scale.setScalar(cs);
      lay("socket", {
        x: px(190, 0)[0],
        y: px(0, 172)[1],
        w: 320 * k,
        h: 122 * k,
      });
      lay("cell", {
        x: px(186, 0)[0],
        y: px(0, 350)[1],
        w: 328 * k,
        h: 124 * k,
      });
      const { positive, negative, shorted } = course!;
      const on = positive && negative && !shorted;
      glassMat.emissiveIntensity = on ? 0.55 : 0;
      glassMat.opacity = on ? 0.34 : 0.2;
      hot.emissiveIntensity = on ? 6 : 0;
      bloom.material.opacity = on ? 0.85 : 0;
      heart.material.opacity = on ? 0.95 : 0;
      bulb.intensity = on ? 16 : 0;
      at(bulb, ...px(350, 110), 1.6);
      for (const c of [...loop.children]) release(c);
      routes = [];
      const p3 = (x: number, y: number, z: number) => {
        const o = new T.Object3D();
        at(o, ...px(x, y), z);
        return o.position.clone();
      };
      for (const [i, joined] of [positive, negative].entries()) {
        const m = (x: number) => (i ? 700 - x : x);
        const endX = joined ? 236 : 144,
          z = desk + 0.62 * size;
        const pts = [
          p3(m(184), 411, desk + 0.34 * cs),
          p3(m(140), 408, 0.34),
          p3(m(78), 366, 0.26),
          p3(m(62), 318, 0.26),
          p3(m(80), 264, 0.3),
          p3(m(Math.min(126, endX - 28)), 236, joined ? z * 0.9 : 0.36),
          p3(m(endX), 232, joined ? z : 0.34),
        ];
        const c = cable(pts, 9.5 * k * unit(), i ? 0x2a7fd4 : 0xd9341c, 70);
        loop.add(c);
        routes.push(new T.CatmullRomCurve3(pts, false, "centripetal"));
        const lug = new T.Mesh(
          new T.TorusGeometry(
            19 * k * unit(),
            6.5 * k * unit(),
            12,
            32,
          ).rotateX(flat),
          new T.MeshStandardMaterial({
            color: 0xc9903f,
            metalness: 1,
            roughness: 0.25,
          }),
        );
        lug.position.copy(pts.at(-1)!);
        lug.castShadow = true;
        loop.add(lug);
      }
      if (shorted)
        loop.add(
          cable(
            [
              p3(184, 411, 0.4),
              p3(214, 340, 0.9),
              p3(350, 318, 1),
              p3(486, 340, 0.9),
              p3(516, 411, 0.4),
            ],
            8 * k * unit(),
            0xf0a51e,
            50,
          ),
        );
    } else {
      bulb.intensity = 0;
      shadowOf("socket").visible = shadowOf("cell").visible = false;
    }
    dirty = true;
  }

  // ---- per frame ----
  const m3 = new T.Matrix4(),
    plane = new T.Matrix4(),
    screenOf = new T.Matrix4();
  function pin() {
    // Carry each DOM surface along with the 3D face beneath it.
    if (t === 0) {
      for (const id of surfaces) $(id).style.transform = "";
      return;
    }
    screenOf.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (const id of surfaces) {
      const r = rects[id];
      if (!r.w) continue;
      const y = height[id],
        k = unit() * (1 - y / eye);
      // bench pixel -> world -> clip -> stage pixel, as a homography
      plane.set(
        k,
        0,
        0,
        (-w / 2) * k,
        0,
        0,
        0,
        y,
        0,
        k,
        0,
        (-h / 2) * k,
        0,
        0,
        0,
        1,
      );
      m3.multiplyMatrices(screenOf, plane);
      const e = m3.elements;
      const row = (i: number) => [e[i], e[i + 4], e[i + 12]];
      const X = row(0),
        Y = row(1),
        W = row(3);
      const px = X.map((v, i) => ((v + W[i]) * w) / 2),
        py = Y.map((v, i) => ((W[i] - v) * h) / 2);
      const ox = id === "board" ? r.x + r.w / 2 : r.x,
        oy = id === "board" ? r.y + r.h / 2 : r.y;
      const local = (q: number[]) => [
        q[0],
        q[1],
        q[0] * r.x + q[1] * r.y + q[2],
      ];
      const W2 = local(W),
        X2 = local(px).map((v, i) => v - ox * W2[i]),
        Y2 = local(py).map((v, i) => v - oy * W2[i]);
      const n = W2[2];
      const f = (v: number) => (v / n).toFixed(9);
      $(id).style.transform =
        `matrix3d(${f(X2[0])},${f(Y2[0])},0,${f(W2[0])},${f(X2[1])},${f(Y2[1])},0,${f(W2[1])},0,0,1,0,${f(X2[2])},${f(Y2[2])},0,1)`;
    }
  }
  const spot = { robot: spec.shelf.robot, radio: spec.shelf.radio };
  function gadgetPoses() {
    const { ma, done } = view!;
    const now = active();
    for (const name of ["robot", "radio", "practice"] as const) {
      const g = gadgets[name];
      const shadow = shadowOf("shelf-" + name);
      if (name === "practice") {
        g.g.visible = now === name && rects.gadget.w > 0;
        g.g.position.copy(bench.p);
        g.g.quaternion.copy(bench.q);
        g.g.scale.setScalar(bench.s);
        if (g.g.visible) g.light(ma);
        shadow.visible = false;
        continue;
      }
      perch.p.set(spot[name], shelfY, shelfZ - 0.25);
      perch.q.setFromAxisAngle(
        new T.Vector3(0, 1, 0),
        name === "robot" ? 0.06 : -0.14,
      );
      perch.s = g.shelf;
      const working = now === name && rects.gadget.w > 0;
      // The piece being repaired travels between the shelf and the mat with the camera.
      const k = working ? ease(T.MathUtils.clamp((t - 0.12) / 0.8, 0, 1)) : 1;
      g.g.visible = working || t > 0;
      g.g.position.lerpVectors(bench.p, perch.p, k);
      g.g.position.y += Math.sin(k * Math.PI) * 2.4;
      g.g.quaternion.slerpQuaternions(bench.q, perch.q, k);
      g.g.scale.setScalar(T.MathUtils.lerp(bench.s, perch.s, k));
      g.light(
        k < 0.5
          ? ma
          : Math.max(done.includes(name) ? 4.4 : 0, working ? ma : 0),
      );
      shadow.visible = k > 0.96;
      shadow.position.set(perch.p.x, shelfY + 0.01, perch.p.z);
      shadow.scale.set(g.wide * g.shelf * 0.95, 1, 2.6);
    }
    const onMat = t < 0.1 && gadgets[now].g.visible;
    shadowOf("gadget").visible = onMat;
    leads.visible = t < 0.16;
  }
  function loopDots() {
    const c = view!.course,
      on =
        !!c &&
        c.positive &&
        c.negative &&
        !c.shorted &&
        routes.length === 2 &&
        lesson.visible;
    sparks.forEach((s, i) => {
      s.visible = on;
      if (!on) return;
      const side = i % 2,
        k = ((i >> 1) / 7 + clock * 0.055) % 1;
      s.position.copy(routes[side].getPoint(side ? 1 - k : k));
      s.position.y += 0.14;
      s.material.opacity = 0.85;
      s.scale.setScalar(0.34);
    });
    return on;
  }
  /** Trade sharpness, then idle rain, for a steady response on slower devices. */
  function keepPace(gap: number) {
    if (!rolling) return;
    slow = gap > 58 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 5) return;
    slow = 0;
    if (density > 0.8) {
      density = Math.max(0.75, density * 0.75);
      renderer.setPixelRatio(density);
    } else calm = true;
  }
  function tick(now: number) {
    frame = 0;
    if (disposed || !view) return;
    // Idle rain needs no more than 30 frames a second; the camera glide gets every frame.
    if (rolling && t === goal && !dirty && now - last < 30) return wake();
    keepPace(now - last);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (t !== goal) {
      if (view.still) t = goal;
      else {
        const k = T.MathUtils.clamp((now - started) / 1150, 0, 1);
        t = T.MathUtils.lerp(from, goal, ease(k));
        if (k === 1) t = goal;
      }
      dirty = true;
      if (t === goal) settle();
    }
    if (!view.still) clock += dt;
    const flowing = loopDots();
    pose(cam, t, ratio);
    if (t > 0 && !view.still) {
      // Leaning changes the parallax between the shelf, the lamp and the rain.
      sway
        .set(
          lean.x * 0.8 + Math.sin(clock * 0.32) * 0.22,
          lean.y * 0.35 + Math.sin(clock * 0.21) * 0.09,
        )
        .multiplyScalar(t * t);
      cam.position.x += sway.x;
      cam.position.y += sway.y;
      cam.rotation.y = sway.x * 0.028;
      cam.updateMatrixWorld();
    }
    shell.blend.value = T.MathUtils.smoothstep(t, 0.12, 0.8);
    shell.time.value = clock + 40;
    for (const l of ledge) l.visible = t > 0;
    if (dirty) {
      gadgetPoses();
      renderer.shadowMap.needsUpdate = true;
      dirty = false;
    }
    pin();
    paint();
    rolling = t !== goal || (!view.still && !calm && (t > 0 || flowing));
    if (rolling) wake();
  }
  function paint() {
    const zoomed = t === 0 && view!.board.zoom > 1.001;
    const inside = [
      board,
      leads,
      gadgets[active()].g,
      shadowOf("board"),
      shadowOf("gadget"),
    ];
    if (!zoomed) return renderer.render(scene, cam);
    // A magnified board stays within its part of the bench.
    const was = inside.map((o) => o.visible);
    inside.forEach((o) => (o.visible = false));
    renderer.autoClear = true;
    renderer.render(scene, cam);
    inside.forEach((o, i) => (o.visible = was[i]));
    const s = rects.space;
    renderer.setScissor(s.x, h - s.y - s.h, s.w, s.h);
    renderer.setScissorTest(true);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, cam);
    renderer.setScissorTest(false);
  }
  function wake() {
    if (!frame && !disposed) frame = requestAnimationFrame(tick);
  }
  const follow = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      lean.lerp(
        new T.Vector2(
          (e.clientX / innerWidth) * 2 - 1,
          1 - (e.clientY / innerHeight) * 2,
        ),
        0.12,
      );
    }
  };
  addEventListener("pointermove", follow);

  /** Where a tag should hang on the shelf lip, in page pixels. */
  function hook(x: number) {
    const c = new T.PerspectiveCamera();
    pose(c, 1, ratio);
    const v = new T.Vector3(x, shelfY - 0.36, -spec.shelf.lip).project(c);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
  }

  return {
    canvas,
    draw(next: View) {
      view = next;
      sync();
      if (t > 0) {
        pose(cam, t, ratio);
        pin();
      }
      wake();
    },
    measure,
    hooks: () => ({
      sign: hook(spec.shelf.sign),
      robot: hook(spec.shelf.robot),
      radio: hook(spec.shelf.radio),
    }),
    glide(toShelf: boolean, jump = false) {
      const next = toShelf ? 1 : 0;
      if (jump || view?.still) {
        t = goal = next;
        dirty = true;
        if (view) {
          pose(cam, t, ratio);
          pin();
        }
        settle();
      } else if (next !== goal) {
        document.body.classList.add("gliding");
        from = t;
        goal = next;
        started = performance.now();
      }
      wake();
    },
    settled: () => t === goal,
    dispose() {
      disposed = true;
      document.body.classList.remove("gliding");
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", follow);
      for (const id of surfaces) $(id).style.transform = "";
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Sprite) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) m.dispose();
        }
      });
      disposePaint();
      assets.dispose();
      around.dispose();
      seen.depthTexture!.dispose();
      seen.dispose();
      glowMap.dispose();
      lamp.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      tags.clear();
    },
  };
}
export type Stage = ReturnType<typeof stage>;
