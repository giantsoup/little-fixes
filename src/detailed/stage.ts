import * as T from "three";
import { isHole, leadColor, points, type Board } from "../game";
import { leads as leadsOf, type Kind } from "../cast";
import { feeds } from "../feed";
import { fixtures, pin as pinOf, railed } from "../jobs";
import models from "./cast.json";
import { lampKit, postHeight, type LampState } from "./lamp";
import spec from "./stage.json";
import { ambience } from "./ambience";
import { attic, pose, sightline } from "./room";
import { pane } from "./pane";
import { sparks } from "./sparks";
import { piece, type Assets, type Piece } from "./assets";
import {
  boardDepth,
  breadboard,
  cable,
  contactShadow,
  disposePaint,
  fixture,
  glowTexture,
  landing,
  meterCord,
  part,
  release,
  stock,
} from "./models";

type Rect = { x: number; y: number; w: number; h: number };
type View = {
  board: Board;
  kind: Kind;
  /** How brightly each of its lights shines. 1 is as designed. */
  levels: number[];
  /** How far round or along its moving part is, from 0 to 1. */
  turn: number;
  shelf: boolean;
  /** The gadgets on this page of the shelf, left to right. */
  shown: { kind: Kind; levels: number[]; turn: number }[];
  still: boolean;
  course?: LampState;
};
/** Reports how much of a gadget's own artwork has arrived. */
export type OnPiece = (share?: number, failed?: boolean) => void;
type V3 = [number, number, number];
type Model = {
  g: T.Group;
  wide: number;
  deep: number;
  mid: number;
  shelf: number;
  /** Where each lead leaves the model. */
  tail: Record<string, V3>;
  light(levels: number[]): void;
  move?(turn: number): void;
};
type Entry = {
  wide: number;
  high: number;
  deep: number;
  mid: number;
  shelf: number;
  tail: Record<string, V3>;
  lights: { at: V3; size: number; color: string; lens: string }[];
  /** Pieces that turn about an upright axis, or gather towards one side. */
  moving?: { at: V3; way: "turn" | "slide"; tilt?: number }[];
};
const made = models as unknown as Partial<Record<Kind, Entry>>;
/** Lesson 23 borrows the curtain, with an empty board. */
const artOf = (k: Kind) => (k === "winch" ? "curtain" : k);
const two = ([x, y, z]: V3, at = 0, a = "anode", k = "cathode") => ({
  [a]: [at - x, y, z] as V3,
  [k]: [at + x, y, z] as V3,
});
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

export function stage(assets: Assets, onSettle: () => void, onPiece: OnPiece) {
  const sound = ambience();
  const canvas = document.createElement("canvas");
  canvas.id = "stage";
  canvas.setAttribute("aria-hidden", "true");
  $("scene").after(canvas);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x120a06, 1);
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
  const outside = new T.Texture(assets.outside);
  outside.flipY = false;
  outside.colorSpace = T.SRGBColorSpace;
  outside.needsUpdate = true;
  const shell = attic(assets.seated, assets.above, outside, seen.depthTexture!);
  for (const m of assets.room) {
    m.material = m.name === "panes" ? shell.glass : shell.walls;
    m.frustumCulled = false;
    scene.add(m);
  }
  const drizzle = pane(
    canvas,
    assets.room.find((m) => m.name === "panes")!,
    assets.outside,
  );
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
        // Additive light, leaving the open window's transparency alone.
        blending: T.CustomBlending,
        blendSrc: T.SrcAlphaFactor,
        blendDst: T.OneFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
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

  function robot(): Model {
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
      tail: two([0.3, 1, 1.06]),
      light([level = 0]) {
        const ma = level * 4,
          k = Math.min(1, ma / 4),
          hot = T.MathUtils.clamp((ma - 4) / 9, 0, 1);
        mat.emissive.setRGB(1, 0.17 + hot * 0.2, 0.02 + hot * 0.05);
        mat.emissiveIntensity = k * 1.5;
        core.material.opacity = k * 0.75;
        spark.material.opacity = k * (0.42 + hot * 0.3);
      },
    };
  }
  function radio(): Model {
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
      tail: two([0.42, 0.1, 0.3]),
      light([level = 0]) {
        const k = Math.min(1, level);
        mat.emissiveIntensity = k * 2;
        spark.material.opacity = k * 0.8;
        dial.material.opacity = k * 0.42;
      },
    };
  }
  function indicator(
    [body, glow, edge, middle] = [0x8c1009, 0xff2408, 0xff3414, 0xffc0a0],
  ): Model {
    const g = new T.Group(),
      mat = lens(body, glow);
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
    const spark = halo(edge, 2.6);
    spark.position.set(0, 1.35, -0.08);
    const core = halo(middle, 0.7);
    core.position.set(0, 1.3, -0.08);
    g.add(prop("holder"), dome, core, spark);
    return {
      g,
      wide: 2.2,
      deep: 0.3,
      mid: 0,
      shelf: 0,
      tail: two([0.45, 0.17, 0.86]),
      light([level = 0]) {
        const ma = level * 4,
          k = Math.min(1, ma / 9);
        mat.emissiveIntensity = ma ? 0.5 + k * 1.2 : 0;
        core.material.opacity = ma ? 0.4 + k * 0.5 : 0;
        spark.material.opacity = ma ? 0.3 + k * 0.6 : 0;
      },
    };
  }
  /** Two indicators side by side, for the lesson on branches. */
  function pair(): Model {
    const g = new T.Group(),
      amber = indicator([0x8a4a05, 0xff9a1c, 0xffa030, 0xffe2a8]),
      blue = indicator([0x0b2f7a, 0x2f8dff, 0x3f97ff, 0xc4e6ff]);
    amber.g.position.x = -1.25;
    blue.g.position.x = 1.25;
    g.add(amber.g, blue.g);
    return {
      ...amber,
      g,
      wide: 4.7,
      tail: {
        ...two([0.45, 0.17, 0.86], -1.25, "amberA", "amberK"),
        ...two([0.45, 0.17, 0.86], 1.25, "blueA", "blueK"),
      },
      light([a = 0, z = 0]) {
        amber.light([a]);
        blue.light([z]);
      },
    };
  }
  /** A gadget with its own artwork, described in cast.json. */
  function crafted(name: Kind, spec: Entry, art: Piece): Model {
    const g = new T.Group();
    g.add(art.mesh(name)!);
    const glass = art.mesh(
      "glass",
      new T.MeshPhysicalMaterial({
        color: 0xfff4e0,
        transparent: true,
        opacity: 0.2,
        roughness: 0.06,
        clearcoat: 1,
        depthWrite: false,
      }),
    );
    const lights = spec.lights.map(({ at, size, color, lens: dark }, i) => {
      const glow = new T.Color(color),
        mat = lens(new T.Color(dark).getHex(), glow.getHex()),
        cover = art.mesh("lens" + i, mat),
        spark = halo(glow.getHex(), size),
        core = halo(
          glow.clone().lerp(new T.Color(0xffffff), 0.55).getHex(),
          size * 0.36,
        );
      spark.position.set(...at);
      core.position.set(at[0], at[1], at[2] + 0.02);
      if (cover) g.add(cover);
      g.add(core, spark);
      return (level: number) => {
        const k = Math.min(1, level),
          hot = T.MathUtils.clamp((level - 1.2) / 2, 0, 1);
        mat.emissiveIntensity = k * (1.5 + hot);
        core.material.opacity = k * 0.55;
        spark.material.opacity = k * (0.5 + hot * 0.3);
      };
    });
    if (glass) g.add(glass);
    const movers = (spec.moving ?? []).map(({ at, way, tilt = 0 }, i) => {
      // Tip the axis upright, move the piece, and tip it back.
      const tipped = new T.Group(),
        axis = new T.Group(),
        level = new T.Group(),
        body = art.mesh("move" + i)!;
      tipped.position.set(...at);
      tipped.rotation.x = tilt;
      level.rotation.x = -tilt;
      body.position.sub(new T.Vector3(...at));
      g.add(tipped.add(axis.add(level.add(body))));
      return (turn: number) => {
        if (way === "turn") axis.rotation.y = turn * 2 * Math.PI;
        else axis.scale.x = 1 - 0.76 * turn;
      };
    });
    return {
      ...spec,
      g,
      move: (turn) => movers.forEach((go) => go(turn)),
      light: (levels) => lights.forEach((show, i) => show(levels[i] ?? 0)),
    };
  }
  const gadgets = new Map<Kind, Model>();
  const enlist = (name: Kind, model: Model) => {
    gadgets.set(name, model);
    scene.add(model.g);
  };
  enlist("robot", robot());
  enlist("radio", radio());
  enlist("practice", indicator());
  enlist("pair", pair());
  const flatOn = (name: Kind) => name === "practice" || name === "pair";
  const arriving = new Set<Kind>(),
    arrived: Piece[] = [];
  let retry = 0;
  /** Fetches a gadget's artwork the first time it's wanted. */
  function want(name: Kind) {
    const entry = made[name];
    if (gadgets.has(name) || arriving.has(name) || !entry) return;
    if (performance.now() < retry) return;
    arriving.add(name);
    onPiece(0);
    let failed = false;
    piece(name, (share) => !disposed && onPiece(share))
      .then((art) => {
        if (disposed) return art.dispose();
        arrived.push(art);
        enlist(name, crafted(name, entry, art));
      })
      .catch(() => {
        failed = true;
        retry = performance.now() + 4000;
      })
      .finally(() => {
        arriving.delete(name);
        if (disposed) return;
        if (!arriving.size || failed) onPiece(undefined, failed);
        if (view) {
          sync();
          wake();
        }
      });
  }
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
  board.add(pieces);
  const slabs = new Map<boolean, T.Group>(),
    seated = new T.Group(),
    posts = new T.Group();
  board.add(seated, posts);
  let dressed: Kind | "" = "";
  /** Fits the board out for one gadget: its rails, its chips and its terminals. */
  function dress(k: Kind) {
    if (k === dressed) return;
    dressed = k;
    const rails = railed(k);
    if (!slabs.has(rails)) {
      const slab = breadboard(rails);
      slabs.set(rails, slab);
      board.add(slab);
    }
    slabs.forEach((slab, key) => (slab.visible = key === rails));
    for (const g of [...seated.children]) release(g);
    for (const f of fixtures[k] ?? []) {
      const legs = f.kind === "chip" ? f.pins : 3;
      seated.add(
        fixture(
          f,
          Array.from({ length: legs }, (_, i) => points[pinOf(f, i + 1)]),
        ),
      );
    }
    posts.clear();
    for (const id of ["+", ...leadsOf[k], "-"]) {
      const t = prop("terminal");
      t.rotation.x = Math.PI / 2;
      t.scale.setScalar(leadsOf[k].length > 2 ? 5.6 : 6.3);
      t.position.set(points[id].x, -points[id].y, -2.2);
      t.userData.id = id;
      posts.add(t);
    }
    // Wires to the terminals follow them to their new places.
    for (const { g } of live.values()) release(g);
    live.clear();
  }
  const leads = new T.Group(),
    cords = new T.Group();
  const bins = new Map<string, T.Group>();
  type Probe = "red" | "black";
  type Pixel = { x: number; y: number };
  const moveProbe = new Map<Probe, (tip: Pixel) => void>();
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
  const lampModel = lampKit(prop("battery"), halo);
  const lesson = lampModel.kit;
  const current = sparks(canvas, lampModel.sparks);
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
    leaning = false,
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
  const lean = new T.Vector2();
  const active = () => view!.kind;
  const bench = { p: new T.Vector3(), q: new T.Quaternion(), s: 1 },
    perch = { p: new T.Vector3(), q: new T.Quaternion(), s: 1 };

  let wired = "",
    lampSize = 0;
  const live = new Map<string, { key: string; g: T.Group }>();
  function sync() {
    const { board: b, course, kind } = view!;
    want(artOf(kind));
    if (view!.shelf) for (const g of view!.shown) want(g.kind);
    dress(kind);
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
    knob.rotation.y = { V: -0.72, C: 0.72, A: 0 }[b.mode];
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
    const css = (id: string) => {
      const el = document.querySelector(`[data-contact="${CSS.escape(id)}"]`);
      return !!el && getComputedStyle(el).display !== "none";
    };
    for (const o of posts.children) o.visible = css(o.userData.id);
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
    const g = gadgets.get(artOf(kind));
    const r = rects.gadget;
    if (g) {
      const a = (r.w * unit()) / g.wide,
        s = a / (1 + (a * g.deep) / eye);
      const probe = new T.Object3D();
      at(probe, r.x + r.w / 2, r.y + r.h / 2, desk + g.deep * s);
      bench.p.copy(probe.position);
      if (flatOn(kind)) bench.p.y = desk;
      else bench.p.z += g.mid * s;
      bench.q.setFromAxisAngle(new T.Vector3(1, 0, 0), flatOn(kind) ? 0 : flat);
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
      rects.supply,
      buttons.get("red"),
      buttons.get("black"),
      b.red,
      b.black,
      b.parts,
      w,
      kind,
      !!g,
      h,
    ]);
    if (key !== wired) {
      wired = key;
      moveProbe.clear();
      for (const c of [...leads.children, ...cords.children]) release(c);
      const local = (id: string, z: number) => {
        const q = landing(id);
        return new T.Vector3(q.x * scale, z * scale, q.y * scale).add(
          board.position,
        );
      };
      if (g && r.w && rects.board.w)
        for (const id of leadsOf[kind]) {
          const start = new T.Vector3(...g.tail[id])
            .multiplyScalar(bench.s)
            .applyQuaternion(bench.q)
            .add(bench.p);
          const end = local(id, -1.15);
          end.z -= 4.4 * scale;
          const bend = new T.Vector3(
            0,
            0,
            Math.max(scale, (end.z - start.z) * 0.56),
          );
          // Bridge over the robot's boots before descending to the terminals.
          const overBoot = end.clone().sub(bend);
          if (!flatOn(kind) && kind !== "radio")
            overBoot.y = start.y + 0.25 * bench.s;
          const c = cable(
            new T.CubicBezierCurve3(
              start,
              start.clone().add(bend),
              overBoot,
              end,
            ),
            0.6 * scale,
            id === "anode"
              ? 0xe03a22
              : id === "cathode"
                ? 0x1c1b1d
                : leadColor(id),
          );
          leads.add(c);
        }
      // Out from the supply on red, and back on black.
      if (rects.board.w && css("+")) {
        const end = (id: string) => {
          const q = landing(id),
            r = rects.board;
          return {
            x: r.x + r.w / 2 + (q.x / 45) * r.w,
            y: r.y + r.h / 2 + ((q.y - 4.4) / 45) * r.w,
          };
        };
        for (const { id, points } of feeds(
          rects.supply,
          { "+": end("+"), "-": end("-") },
          rects.gadget,
          rects.space,
        )) {
          const spot = new T.Object3D(),
            p = points.map(({ x, y }) => {
              at(spot, x, y, desk + 0.09);
              return spot.position.clone();
            });
          p[9] = local(id, -1.15);
          p[9].z -= 4.4 * scale;
          p[8].y = p[9].y;
          const path = new T.CurvePath<T.Vector3>();
          for (let i = 0; i < 9; i += 3)
            path.add(
              new T.CubicBezierCurve3(p[i], p[i + 1], p[i + 2], p[i + 3]),
            );
          cords.add(cable(path, 0.072, id === "+" ? 0xd12a18 : 0x1c1b1d, 90));
        }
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
        const q = spot ? landing(spot) : undefined;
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
        const s = meter.scale.x;
        const lane = meter.position.x - 1.75 * s - (id === "red" ? 0.29 : 0.1);
        if (reach) {
          const occupied = b.parts.find(
            (part) => part.a === spot || part.b === spot,
          );
          const terminal = !isHole(spot);
          const plugged = occupied?.kind === "wire";
          // Touch the exposed part of the screw, pin collar or resistor leg.
          const z = terminal ? 0.43 : plugged ? 2.5 : occupied ? 1.15 : -0.12;
          p.position.copy(local(spot, z));
          const other = b[id === "red" ? "black" : "red"];
          const delta = other ? landing(other).y - q!.y : 0;
          let side = delta !== 0 ? -Math.sign(delta) : id === "red" ? 1 : -1;
          const border = (y: number) =>
            (y - h / 2) * unit() * (1 - (p.position.y + 1) / eye);
          const top = border(area.y),
            bottom = border(area.y + area.h);
          if (p.position.z - top < 1.4) side = 1;
          if (bottom - p.position.z < 1.4) side = -1;
          const length = Math.min(210, h * 0.23) * unit();
          // Fold the handles towards the free side of the board near the
          // meter. Keep a little room for the strain relief past the handle.
          const dx = Math.min(
            length * 0.7,
            Math.max(-0.3 * length, lane - p.position.x - 0.6),
          );
          const dz =
            side *
            Math.min(
              Math.sqrt((length * 0.93) ** 2 - dx * dx),
              Math.max(
                0.25,
                (side > 0 ? bottom - p.position.z : p.position.z - top) - 0.46,
              ),
            );
          const dir = new T.Vector3(
            dx,
            Math.sqrt(length * length - dx * dx - dz * dz),
            dz,
          );
          p.scale.setScalar(dir.length() / long);
          dir.normalize();
          if (occupied) {
            const offset = terminal ? 1.02 : plugged ? 0.66 : 0.2;
            p.position.addScaledVector(
              new T.Vector3(dir.x, 0, dir.z).normalize(),
              offset * scale,
            );
          }
          p.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir);
          tail = p.position.clone().addScaledVector(dir, long * p.scale.x);
          lead = dir.clone().multiplyScalar(0.32);
          ring.visible = true;
          ring.position.set(q!.x, -q!.y, Math.max(0.25, z + 0.12));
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
        const jack = new T.Vector3(
          (id === "red" ? 0.76 : -0.76) * s,
          1.25 * s,
          3.12 * s,
        ).add(meter.position);
        const low = meter.position.z + 3.36 * s;
        const drop = Math.min(
          tall / 2 - 0.3,
          low + (id === "red" ? 0.47 : 0.73),
        );
        const rest = reach
          ? Math.max(height.board, height.rack) + 0.14
          : desk + 0.12;
        const path = meterCord(
          jack,
          tail,
          lead,
          drop,
          rest,
          reach ? lane : undefined,
        );
        const color = id === "red" ? 0xd12a18 : 0x1c1b1d;
        let cord = cable(path, 0.072, color, 90);
        cords.add(cord);
        // Only rebuild the moving lead. The board and the other probe stay still.
        moveProbe.set(id, (tip) => {
          shadowOf(id).visible = ring.visible = false;
          const lift = Math.max(height.board, height.rack, height.meter) + 0.45;
          at(p, tip.x, tip.y - top, lift);
          const dir = new T.Vector3(
            0.62,
            0.42,
            id === "red" ? 0.66 : -0.66,
          ).normalize();
          p.scale.setScalar((Math.min(210, h * 0.23) * unit()) / long);
          p.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir);
          const end = p.position.clone().addScaledVector(dir, long * p.scale.x);
          release(cord);
          cord = cable(
            meterCord(
              jack,
              end,
              dir.multiplyScalar(0.32),
              drop,
              Math.max(height.board, height.rack) + 0.14,
              lane,
            ),
            0.072,
            color,
            60,
          );
          cords.add(cord);
          dirty = true;
          wake();
        });
      }
    }

    // first lesson
    const lampRect = rects.lamp;
    lesson.visible = !!course && lampRect.w > 0;
    if (lesson.visible) {
      lampSize = seat(
        lesson,
        { ...lampRect, h: (lampRect.w * 464) / 700 },
        700,
        postHeight,
      );
      lampModel.update(course!);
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
  /** Where a page's gadgets stand along the shelf, clear of the sign. */
  const spots = (n: number) =>
    n < 3
      ? [spec.shelf.robot, spec.shelf.radio]
      : Array.from({ length: n }, (_, i) =>
          T.MathUtils.lerp(-0.7, 6.9, i / (n - 1)),
        );
  // Leave the tickets clear of the top of the bulb in the seated view.
  function lampPose() {
    if (!lesson.visible) return;
    const size = lampSize * (1 - 0.32 * t);
    lesson.scale.setScalar(size);
    lampModel.source.getWorldPosition(bulb.position);
    bulb.intensity = lampModel.lit() ? 85000 * size * size : 0;
    for (const [key, z, width, depth] of [
      ["socket", 0, 316, 130],
      ["cell", 179, 328, 124],
    ] as const) {
      const shadow = shadowOf(key);
      shadow.visible = true;
      shadow.position.copy(lesson.position);
      shadow.position.y += 0.004;
      shadow.position.z += z * size;
      shadow.scale.set(width * size * 1.16, 1, depth * size * 1.16);
    }
  }
  function gadgetPoses() {
    const { levels, shown, turn } = view!;
    const now = artOf(active()),
      where = spots(shown.length);
    for (const [name, g] of gadgets) {
      const shadow = shadowOf("shelf-" + name),
        index = shown.findIndex((v) => v.kind === name),
        working = now === name && rects.gadget.w > 0;
      if (flatOn(name) || index < 0) {
        // A lesson's own holders stay on the mat, and so does a repair from another chapter.
        g.g.visible = working && (flatOn(name) || t < 0.5);
        g.g.position.copy(bench.p);
        g.g.quaternion.copy(bench.q);
        g.g.scale.setScalar(bench.s);
        if (g.g.visible) {
          g.light(levels);
          g.move?.(turn);
        }
        shadow.visible = false;
        continue;
      }
      perch.p.set(where[index], shelfY, shelfZ - 0.25);
      perch.q.setFromAxisAngle(
        new T.Vector3(0, 1, 0),
        name === "robot" ? 0.06 : 0.02 - where[index] * 0.03,
      );
      perch.s = g.shelf;
      // The piece being repaired travels between the shelf and the mat with the camera.
      const k = working ? ease(T.MathUtils.clamp((t - 0.12) / 0.8, 0, 1)) : 1;
      g.g.visible = working || t > 0;
      g.g.position.lerpVectors(bench.p, perch.p, k);
      g.g.position.y += Math.sin(k * Math.PI) * 2.4;
      g.g.quaternion.slerpQuaternions(bench.q, perch.q, k);
      g.g.scale.setScalar(T.MathUtils.lerp(bench.s, perch.s, k));
      const rested = shown[index].levels,
        busy = k < 0.5 || (working && !rested.length);
      g.light(busy ? levels : rested);
      g.move?.(busy ? turn : shown[index].turn);
      shadow.visible = k > 0.96;
      shadow.position.set(perch.p.x, shelfY + 0.01, perch.p.z);
      shadow.scale.set(g.wide * g.shelf * 0.95, 1, 2.6);
    }
    const onMat = t < 0.1 && !!gadgets.get(now)?.g.visible;
    shadowOf("gadget").visible = onMat;
    leads.visible = flatOn(now) || t <= 0.12;
  }
  /** Trade sharpness, then moving rain, for a steady response on slower devices. */
  function keepPace(gap: number) {
    if (!rolling) return;
    slow = gap > 58 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 5) return;
    slow = 0;
    if (density > 0.8) {
      density = Math.max(0.75, density * 0.75);
      renderer.setPixelRatio(density);
      dirty = true;
    } else calm = true;
  }
  /** At rest the scene is a still picture. Only the rain behind it, or the current over it, moves. */
  function rest() {
    if (view!.still) return;
    if (t === 1 && drizzle) {
      drizzle.frame(cam, w, h, top);
      drizzle.draw(clock + 40);
      rolling = !calm;
    } else if (t === 0 && lesson.visible && lampModel.lit()) {
      if (current.running) return;
      const size = 32 * lesson.scale.x;
      let across = 0;
      const trails = lampModel.trails(48).map((trail) =>
        trail.map((p) => {
          const k = unit() * (1 - p.y / eye);
          across = size / k;
          return { x: p.x / k + w / 2, y: p.z / k + h / 2 };
        }),
      );
      current.show(trails, across, top, clock);
    }
  }
  function tick(now: number) {
    frame = 0;
    if (disposed || !view) return;
    const settled = t === goal && !dirty && !leaning;
    // Rain needs no more than 30 frames a second; the camera glide gets every frame.
    if (rolling && settled && now - last < 30) return wake();
    keepPace(now - last);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!view.still) clock += dt;
    if (rolling && settled && !dirty) {
      drizzle!.draw(clock + 40);
      if (calm) rolling = false;
      else wake();
      return;
    }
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
    const still = view.still,
      home = t === goal;
    // Any change to the bench may move the wires, so the sparks are laid out again.
    if (dirty) clock = current.hide() ?? clock;
    lampModel.flow(clock);
    if (home && t === 0 && !still) lampModel.hideSparks();
    pose(cam, t, ratio);
    if (t > 0 && !still) {
      // Leaning changes the parallax between the shelf, the lamp and the rain.
      const x = lean.x * 0.8 * t * t;
      cam.position.x += x;
      cam.position.y += lean.y * 0.35 * t * t;
      cam.rotation.y = x * 0.028;
      cam.updateMatrixWorld();
    }
    shell.blend.value = T.MathUtils.smoothstep(t, 0.12, 0.8);
    shell.time.value = clock + 40;
    const open = home && t === 1 && !still && !!drizzle;
    shell.hole.value = open ? 1 : 0;
    if (!open) drizzle?.hide();
    for (const l of ledge) l.visible = t > 0;
    if (dirty) {
      lampPose();
      gadgetPoses();
      renderer.shadowMap.needsUpdate = true;
    }
    dirty = leaning = false;
    pin();
    paint();
    rolling = !home;
    if (home) rest();
    if (rolling) wake();
  }
  function paint() {
    const zoomed = t === 0 && view!.board.zoom > 1.001;
    const inside = [
      board,
      leads,
      ...[gadgets.get(artOf(active()))?.g ?? []].flat(),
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
      if (t > 0 && view && !view.still) {
        leaning = true;
        wake();
      }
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
    sound,
    probeTail(id: Probe) {
      if (!moveProbe.has(id)) return;
      const end = probes[id].g.localToWorld(new T.Vector3(4.86, 0, 0));
      const k = unit() * (1 - end.y / eye);
      return { x: end.x / k + w / 2, y: top + end.z / k + h / 2 };
    },
    dragProbe(id: Probe, tip?: Pixel) {
      if (tip) return moveProbe.get(id)?.(tip);
      wired = "";
      sync();
      wake();
    },
    draw(next: View) {
      view = next;
      sync();
      if (t > 0) {
        pose(cam, t, ratio);
        pin();
      }
      wake();
    },
    /** Moves the gadget on the bench, when nothing else has changed. */
    turn(to: number) {
      if (!view) return;
      view.turn = to;
      dirty = true;
      wake();
    },
    measure,
    /** Where each tag on a page of the shelf hangs. */
    hooks(items: Kind[]): Record<string, { x: number; y: number }> {
      const where = spots(items.length);
      return Object.fromEntries([
        ["sign", hook(items.length < 3 ? spec.shelf.sign : -4.5)],
        ...items.map((k, i) => [k, hook(where[i])]),
      ]);
    },
    /** A gadget's place on the bench, in board units, at the scale of the approved renders. */
    size(k: Kind): [number, number] {
      const entry = made[artOf(k)];
      if (k === "robot") return [18, 19.3];
      if (k === "radio") return [20, 15];
      if (k === "pair") return [27.8, 8.6];
      if (!entry) return [13, 8.6];
      const scale = Math.min(3.75, (railed(k) ? 12 : 15.5) / entry.high);
      return [entry.wide * scale, entry.high * scale];
    },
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
      sound.stop();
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
      drizzle?.dispose();
      current.dispose();
      outside.dispose();
      assets.dispose();
      for (const art of arrived) art.dispose();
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
