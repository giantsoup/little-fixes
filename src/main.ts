import "./style.css";
import { dictionary, linkTerms, terms } from "./dictionary";
import { lamp } from "./lamp";
import { feeds } from "./feed";
import {
  calculation,
  currentFor,
  inRange,
  indicator,
  targetMA,
} from "./resistance";
import {
  setupLesson,
  courseView,
  courseMenu,
  advanceLesson,
  demonstrate,
  rewindLesson,
  robotStep,
} from "./lessons";
import { get, set, setMany, createStore } from "idb-keyval";
import {
  board,
  checked,
  fresh,
  haunt,
  example,
  edge,
  leadColor,
  points,
  layTerminals,
  boardTall,
  letters,
  dist,
  isHole,
  nameOf,
  midpoint,
  kind,
  values,
  fits,
  type State,
  type Board,
  type XY,
  type Job,
} from "./game";
import { live, solve, type Part, type Result } from "./circuit";
import type { Kind } from "./cast";
import { sizes, exits } from "./gadgets";
import {
  batch,
  bench,
  checkKeys,
  glowOf,
  lively,
  charted,
  lap,
  observe,
  pace,
  proven,
  sheets,
  spec,
  status,
  tick,
  tripped,
  wakeAt,
  watchTest,
  works,
} from "./bench";
import {
  binOf,
  bins,
  chapterOf,
  chapters,
  fixtures,
  fromBin,
  isProject,
  lessonFor,
  pin,
  projects,
  railed,
  type Project,
} from "./jobs";
import { lessonEvent, lessonKind, opened, remembers, upNext } from "./advanced";
import { recorder } from "./chart";
import { repairGuide, type Guide } from "./repair-guide";
import { pages, ticket, titleOf } from "./ticket";
import { titles } from "./lessons";
import { btn, ib, icon, sample, note, escape, ohm, binName, css } from "./ui";
import { scene } from "./scene";
import type { Stage } from "./detailed";
import {
  detailedStatus,
  downloadDetailed,
  removeDetailed,
  initOffline,
  build,
  checkUpdates,
  checkOffline,
  downloadOffline,
  removeOffline,
} from "./offline";

// A one-time entry outside the original worker’s cached launch URLs.
if (location.pathname.endsWith("/latest.html")) {
  history.replaceState(
    null,
    "",
    new URLSearchParams(location.search).has("rain") ? "rain.html" : "./",
  );
}
const previewBuild = location.pathname.endsWith("/rain.html");
const workspace = previewBuild ? "little-fixes-rain" : "little-fixes";
const pendingKey = workspace + ":pending";
const graphicsKey = workspace + ":graphics";
const startDetailed = (() => {
  try {
    const choice = localStorage.getItem(graphicsKey);
    if (choice) return choice === "detailed";
  } catch {}
  return previewBuild;
})();
/** Share of the artwork that has arrived. Empty until its size is known. */
let artShare: number | undefined;
const openDetailed = async () => {
  artShare = undefined;
  const { prepare } = await import("./detailed");
  return prepare((share) => {
    artShare = share;
    if (initialized) artProgress();
  });
};
/** The artwork on its way. It starts downloading while the save is still being read. */
let art: ReturnType<typeof openDetailed> | undefined;
/** Holds back the first Simple drawing while Detailed is about to replace it. */
let expecting = startDetailed;
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const dialog = $<HTMLDialogElement>("dialog"),
  main = document.querySelector("main")!;
let s = fresh(),
  b = s.boards.lesson,
  res: Result = solve(b.parts, false),
  // Started on first use, so Detailed doesn't pay for it.
  render3D: ReturnType<typeof scene> | undefined,
  // Present only while Detailed graphics are on.
  stage: Stage | undefined;
let selected = "",
  tool = "",
  first = "",
  moving = "",
  reveal = "",
  showDiagram = true,
  showLegs = false,
  /** The chapter on the workshop shelf. */
  page = 0,
  /** Every contact on the current bench. */
  contacts = layTerminals("practice"),
  laid: Kind = "practice",
  /** Charge and logic levels carried from one moment to the next. */
  memory = live(),
  /** The last batch of badges. */
  twenty: number[] = [],
  news: string[] = [],
  strip = "",
  undo: Board[] = [];
let saved = "Saved locally",
  offline = "Checking offline files…",
  busy = false,
  ready = false,
  prior: State | undefined;
let audio: AudioContext | undefined,
  store: ReturnType<typeof createStore> | undefined,
  write = Promise.resolve(),
  initialized = false;
let toastTimer = 0,
  anim = 0;
const group = (id: string) =>
  !isHole(id)
    ? ""
    : id[0] > "J"
      ? id[0]
      : (id[0] < "F" ? "T" : "B") + id.slice(1);
const partAt = (id: string) => b.parts.find((p) => p.a === id || p.b === id);
const selectedPart = () => b.parts.find((p) => p.id === selected);
let repairStep: Guide | undefined,
  lessonView: ReturnType<typeof courseView> | undefined,
  backup: State | undefined;
const learning = () => s.job === "lesson";
const at = (l: number, step?: number) =>
  learning() &&
  s.course.lesson === l &&
  (step === undefined || s.course.step === step);
/** The gadget above the board. Lessons borrow one when they need it. */
const cast = (): Kind =>
  learning() ? lessonKind(s.course.lesson) : kind(s.job);
const practice = () => s.job === "practice";
const compare = () => s.job === "compare";
const free = () => s.job.endsWith("Lab");
/** Later repairs carry a test sheet. */
const sheeted = () => !learning() && !!pages[kind(s.job)];
const pass = () =>
  sheeted()
    ? !free() && proven(kind(s.job), b)
    : b.power &&
      res.ledMA > 0.1 &&
      (s.job === "robot" ||
        (s.job === "radio" && inRange(res.ledMA) && b.measured));
/** The parts a bin or a moving part would add, as far as fitting goes. */
const body = (bin: string, p?: Part) => (bin ? fromBin(bin).kind : p?.kind);
function toast(text: string) {
  const t = $("toast");
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 3400);
}
function unlockAudio() {
  if (!s.mute && window.AudioContext) {
    try {
      audio ??= new AudioContext();
      if (audio.state !== "running") void audio.resume().catch(() => {});
    } catch {
      audio = undefined;
    }
  }
}
function roomSound() {
  const audible = !document.hidden && $("welcome").hidden;
  stage?.sound.update(audible ? audio : undefined, s, toast);
}
document.addEventListener("visibilitychange", roomSound);
function beep(hz = 420, duration = 0.09) {
  if (!audio || s.mute) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(now + duration);
}
function save() {
  if (!store || !initialized) return;
  const snapshot = structuredClone(s);
  // A reload can interrupt an asynchronous IndexedDB write even after a successful drop.
  const record = JSON.stringify(snapshot);
  try {
    localStorage.setItem(pendingKey, record);
  } catch {}
  write = write
    .then(() => set("workshop", snapshot, store))
    .then(() => {
      try {
        if (localStorage.getItem(pendingKey) === record)
          localStorage.removeItem(pendingKey);
      } catch {}
      saved = "Saved locally";
    })
    .catch(() => {
      saved = "Save failed";
      toast("Progress is only in this tab. Export a backup from Settings.");
      header();
    });
}
function clearTools() {
  tool = first = selected = moving = strip = reveal = "";
  $("glass").hidden = true;
  $("floating").innerHTML = "";
}
function snapshot() {
  undo.push(structuredClone(b));
  if (undo.length > 60) undo.shift();
}
/** Presses Lesson 18's bell again when the page expects its light to be on. */
function relight() {
  if (!learning() || !remembers(s.course, b)) return;
  const { bell = 0 } = b.knob;
  b.knob.bell = 1;
  bench(cast(), b, memory);
  b.knob.bell = bell;
}
function changeJob(j: Job) {
  if (practice() && j !== "practice" && s.step < 4) s.step = 4;
  const was = s.shelf;
  if (isProject(j) && !s.done.includes(j)) s.returnJob = j;
  s.job = j;
  b = s.boards[j];
  // Between the steps of a lesson, whatever was moving keeps moving.
  if (cast() !== laid || !learning() || !s.course.step) memory = live();
  rest();
  twenty = [];
  showLegs = false;
  s.shelf = s.collapsed = false;
  undo = [];
  clearTools();
  // The test sheet comes first on later tickets.
  showDiagram = !sheeted();
  update();
  if (was) zoomScene();
}
/** Lets go of every button and empties the capacitors. */
function rest() {
  const { speed, at } = memory;
  memory = { ...live(), speed, at };
  slow = undefined;
  trail.key = "";
  clock = 0;
  if (b.knob.start) b.knob.start = 0;
  if (b.sheet.ring) b.sheet.ring = 0;
  if (cast() === "alarm")
    chart.reset({
      span: 8,
      roll: false,
      line: { volts: wakeAt, label: "3.2 V" },
    });
  if (cast() === "lighthouse") chart.reset({ span: 3, roll: true });
  if (cast() === "train") chart.reset({ span: 1, roll: true, steady: true });
  relight();
}
function zoomScene() {
  if (stage) return stage.glide(s.shelf);
  const bench = $("bench");
  bench.getAnimations().forEach((a) => a.cancel());
  if (s.reduced) return;
  const tilted = "scale(.54) perspective(2500px) rotateX(8deg)";
  const a = bench.animate(
    [
      { transform: s.shelf ? "scale(1)" : tilted },
      { transform: s.shelf ? tilted : "scale(1)" },
    ],
    { duration: 325, easing: "ease-out" },
  );
  const frame = () => {
    draw();
    if (a.playState === "running" || a.pending) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function workshop() {
  if (practice() && s.step < 4)
    return toast("Finish or skip practice to unlock the workshop.");
  s.shelf = !s.shelf;
  if (s.shelf) page = chapterOf(currentProject());
  finale = false;
  clearTools();
  update();
  zoomScene();
}
/** The repair in hand, or the next one waiting. */
const currentProject = (): Project => {
  const k = kind(learning() ? s.course.back : s.job);
  return isProject(k) ? k : (upNext(s) ?? projects.at(-1)!);
};
function header() {
  $("nav").innerHTML =
    btn("lessons", "Lessons", learning() && !s.shelf ? "on" : "", "BookOpen") +
    btn("bench", "Bench", !s.shelf && !learning() ? "on" : "", "Wrench") +
    btn("shop", "Workshop", s.shelf ? "on" : "", "Store") +
    btn(
      "dictionary",
      "Dictionary",
      "dictionaryNav",
      "BookA",
      'aria-haspopup="dialog"',
    );
  $("actions").innerHTML =
    '<span class="saved">' +
    icon("Check") +
    saved +
    "</span>" +
    (!s.shelf && !learning()
      ? ib("undo", "Undo", "Undo2") + '<span class="separator"></span>'
      : "") +
    ib("help", "How to play", "BookOpen") +
    ib("sound", s.mute ? "Unmute" : "Mute", s.mute ? "VolumeX" : "Volume2") +
    ib("settings", "Settings", "Settings");
}
function hints() {
  const n = res.continuity;
  const loose = b.parts.find((p) => p.id === "j");
  const explain =
    "Match both ends to the same numbered strips as the leads. The center gap splits each column.";
  const check =
    "With power off, check continuity from the LED − lead to 0 V. Separate columns read open.";
  let fix =
    "Try a jumper from E11 to E16 with the other parts in their original positions.";
  if (loose && n("cathode", loose.a) && !n("-", loose.b)) {
    const g = b.parts.find((p) => p.a === "-" || p.b === "-");
    if (g) {
      const hole = g.a === "-" ? g.b : g.a;
      fix =
        "Move " +
        nameOf(loose.b) +
        " into a free hole in the same strip as " +
        hole +
        ".";
    }
  }
  if (s.job === "robot" && n("cathode", "-"))
    return [
      "The return path is connected. Can current reach LED +?",
      "Check that +5 V connects to the resistor and the opposite end reaches LED +.",
      "Try +5 V to A2, a 680 Ω resistor from D2 to D7, and LED + to A7. Then switch on.",
    ];
  return s.job === "robot"
    ? ["Trace the path from LED − back to 0 V. Where does it stop?", check, fix]
    : [
        explain,
        "Use a 680 Ω resistor. Connect +5 V to one side and LED + to the other. Return LED − to 0 V.",
        "Example layout · +5 V → A2, 680 Ω D2 → D7, LED + → A7, LED − → A11, jumper E11 → E16, 0 V → A16. Switch on and measure D2 to D7.",
      ];
}
function describe() {
  const p = selectedPart();
  if (b.trip && !tool && !moving && !selected)
    return escape(b.trip) + " Fix the wiring, then retry.";
  if (tool === "red" || tool === "black")
    return (
      "Touch a test point for the " +
      tool +
      " probe." +
      (b[tool] ? btn(tool, "Put away") : "")
    );
  if (tool === "reveal") return "Tap a hole to see its connected strip.";
  if (moving)
    return (
      "Move " +
      nameOf(moving) +
      " to a free contact. " +
      (p?.kind === "diode" ? btn("flip", "Turn around") : "") +
      btn("remove", "Return to bin") +
      btn("cancel", "Cancel")
    );
  if (p)
    return (
      binName(binOf(p)) +
      " · " +
      nameOf(p.a) +
      " → " +
      nameOf(p.b) +
      " " +
      (p.kind === "diode" ? btn("flip", "Turn around") : "") +
      btn("remove", "Return to bin") +
      btn("cancel", "Done")
    );
  if (first)
    return (
      nameOf(first) +
      (tool === "diode"
        ? " → choose where the striped end goes."
        : " → choose the second contact.")
    );
  if (tool)
    return (
      "Pick the first " +
      (tool === "wire"
        ? "contact."
        : tool === "diode"
          ? "hole. Current will flow from here to the stripe."
          : "hole for the " +
            binName(tool) +
            (fromBin(tool).kind === "cap" ? " capacitor." : " resistor."))
    );
  if (practice())
    return [
      "Tap E11 to reveal the strip",
      "Connect E11 to E16",
      "Black on D11 • Red on D16",
      "Switch on the 5 V supply",
      "The light is on!",
    ][s.step];
  if (pass()) return "It works! Inspect your circuit or stamp the ticket.";
  if (sheeted())
    return b.power
      ? doing()
      : free()
        ? "Experiment on a copy · power off"
        : "Tap a lead to move it, or choose a part below.";
  if (b.power && s.job === "radio" && inRange(res.ledMA))
    return "Set the meter to V. Probe both ends of your resistor.";
  if (b.power)
    return res.ledMA > 0.1
      ? "LED current · " + res.ledMA.toFixed(2) + " mA"
      : "The light is dark. Check the loop and polarity.";
  if (compare()) return "Use the notebook controls to change the circuit.";
  return free()
    ? "Experiment on a copy · power off"
    : s.job === "robot"
      ? "Tap a lead to move it, or test with the probes."
      : "Choose a part below, then tap two contacts.";
}
function instruction() {
  $("message").innerHTML =
    "<span>" +
    (lessonView
      ? moving
        ? "Choose the new hole for the blue plug."
        : tool
          ? "Touch a contact with the " + tool + " probe."
          : lessonView.message
      : describe()) +
    "</span>" +
    ((tool || first || moving) && !selectedPart()
      ? btn("cancel", "Cancel")
      : "");
  const p = selectedPart(),
    stock = bins[cast()];
  $("rack").style.setProperty("--bins", String(stock.length + 1));
  $("rack").innerHTML =
    stock
      .map((k) =>
        btn(
          "part:" + k,
          sample(k) + binName(k),
          (tool === k ? "active " : "") + (p && binOf(p) === k ? "home" : ""),
          undefined,
          'data-bin="' + k + '"',
        ),
      )
      .join("") +
    btn(
      "reveal",
      "Strips",
      tool === "reveal" || strip ? "active" : "",
      "Eye",
      s.job === "radio"
        ? 'disabled title="Try the rebuild without strip hints"'
        : "",
    );
}
function reading() {
  const probes = b.red && b.black && !(drag?.drag && drag.probe);
  if (b.mode === "A") {
    const ma = slow?.ma ?? res.meterMA;
    return b.trip.startsWith("Fuse")
      ? ["FUSE", "NEW ONE FITTED"]
      : !probes
        ? ["— —", "MILLIAMPS"]
        : !b.power
          ? ["0.00", "POWER OFF"]
          : [
              ma.toFixed(Math.abs(ma) < 100 ? 2 : 0).replace(/^-(0.00)$/, "$1"),
              "mA DC",
            ];
  }
  if (b.mode === "C")
    return b.power
      ? ["OFF?", "TURN POWER OFF"]
      : !probes
        ? ["— —", "CONTINUITY"]
        : res.continuity(b.red, b.black)
          ? ["0 Ω", "CONNECTED"]
          : ["OL", "OPEN"];
  const v = probes ? (slow?.volts ?? res.voltage(b.red, b.black)) : null;
  return !probes
    ? ["— —", "DC VOLTS"]
    : !b.power
      ? ["0.00", "POWER OFF"]
      : v == null
        ? ["— —", "FLOATING"]
        : [v.toFixed(2).replace(/^-(0.00)$/, "$1"), "V DC"];
}
/** The meter can count current once Lesson 9 has introduced it. */
const amps = () =>
  learning()
    ? s.course.lesson >= 9
    : s.course.completed.includes(9) ||
      (projects as readonly string[]).indexOf(kind(s.job)) > 2;
function tools() {
  $("supply").innerHTML = btn(
    "power",
    '5 V <span class="switch"><i></i></span> ' +
      (b.power ? "ON" : b.trip ? "RESET" : "OFF") +
      '<i class="port">+</i><i class="port back">−</i>',
    b.power ? "live" : "",
    "Power",
    'aria-label="Toggle power"',
  );
  const [v, message] = reading();
  $("meter").classList.toggle("amps", amps());
  $("meter").innerHTML =
    '<div class="brand">FLUFF 17</div><div id="screen" role="status">' +
    v +
    "<b>" +
    message +
    "</b></div>" +
    btn(
      "C",
      "Ω )))",
      "mode C " + (b.mode === "C" ? "active" : ""),
      undefined,
      'aria-label="Continuity"',
    ) +
    btn(
      "V",
      "V ⎓",
      "mode V " + (b.mode === "V" ? "active" : ""),
      undefined,
      'aria-label="DC voltage"',
    ) +
    (amps()
      ? btn(
          "A",
          "mA",
          "mode A " + (b.mode === "A" ? "active" : ""),
          undefined,
          'aria-label="Milliamps"',
        )
      : "") +
    ib("dial", "Turn dial", "RotateCcw").replace(
      'class=""',
      'class="dial" style="color:transparent"',
    ) +
    '<span class="jack" style="left:4%">COM</span><span class="jack" style="right:4%">V Ω' +
    (amps() ? " mA" : "") +
    "</span>";
  $("returns").hidden = s.shelf || !(b.black || b.red);
  for (const id of ["black", "red", "both"] as const) {
    const placed = id === "both" ? b.black && b.red : b[id];
    $("returns").querySelector<HTMLButtonElement>(
      `[data-act="return:${id}"]`,
    )!.disabled = !placed;
  }
  $("probes").innerHTML = (["black", "red"] as const)
    .map((t) =>
      btn(
        t,
        `<svg viewBox="0 0 100 20"><path d="M1 10H28" stroke="#c2caca" stroke-width="3"/><path d="M16 10L40 4H95V16H40Z" fill="${t === "red" ? "#fa563d" : "#131c20"}"/><path d="M44 1v18" stroke="${t === "red" ? "#e34129" : "#1a2125"}" stroke-width="5"/></svg>` +
          (b[t] ? nameOf(b[t]) : t === "red" ? "Red" : "Black"),
        (tool === t ? "active" : "") +
          (b[t] && nameOf(b[t]).length > 6 ? " long" : ""),
        undefined,
        'aria-label="' + t + ' probe" data-probe="' + t + '"',
      ),
    )
    .join("");
}
function shelf() {
  if (!s.shelf) return void ($("shelf").innerHTML = "");
  const { name, items } = chapters[page],
    finished = items.filter((k) => s.done.includes(k)).length,
    next = upNext(s),
    ahead = next && chapterOf(next) !== page ? chapterOf(next) : -1;
  $("shelf").dataset.count = String(items.length);
  $("shelf").classList.toggle("chapter", page > 0);
  const card = (k: Project) => {
    const done = s.done.includes(k),
      open = opened(s, k),
      before = projects[projects.indexOf(k) - 1],
      lesson = lessonFor(k),
      ready = !before || s.done.includes(before);
    const button = done
      ? btn("job:" + k + "Lab", "Experiment", "soft")
      : open
        ? btn("job:" + k, "Take job", "orange")
        : ready
          ? btn("lesson:" + lesson, "Learn: " + titles[lesson - 1], "orange")
          : `<small>${before === "robot" ? "Repair the robot first" : "Lesson " + lesson + " · " + titles[lesson - 1]}</small>`;
    return `<article data-hook="${k}"><div id="s-${k}" class="stand" style="--wide:${Math.min(1.25, sizes[k].units / 78).toFixed(2)}">${done ? "" : icon(open ? "Wrench" : "LockKeyhole")}</div><b>${titleOf(k)}${s.boards[k].sheet.earned && done ? ' <i class="gold">Gold stamp</i>' : ""}</b><div class="row">${button}${k === "radio" && done ? btn("job:compare", "Compare", "orange") : ""}</div></article>`;
  };
  const turn = (to: number, label: string, sign: string) =>
    btn(
      "page:" + to,
      sign,
      to === ahead || (ahead > page && to === page + 1) ? "orange" : "soft",
      undefined,
      `aria-label="${label}"` + (chapters[to] ? "" : " disabled"),
    );
  $("shelf").innerHTML =
    `<article data-hook="sign"><div class="eyebrow">${page ? "Chapter " + page : "Repair shop"}</div><h2>${page ? name : "Little Fixes"}</h2><p>${finished} of ${items.length} restored</p>${btn("lessons", "Lessons", "soft", "BookOpen")}<div class="row pager">${turn(page - 1, "Previous chapter", "‹")}<span>${page + 1} / ${chapters.length}</span>${turn(page + 1, "Next chapter", "›")}</div>${s.done.includes("watch") ? btn("finale", finale ? "Lights up" : "Run everything", "orange") : ""}</article>` +
    items.map(card).join("") +
    btn("bench", "<span>Resume bench</span>", "resume");
}
function update(persist = true) {
  if (!drag) $("glass").hidden = true;
  const k = cast();
  if (k !== laid) {
    contacts = layTerminals(k);
    laid = k;
  }
  const moment = () => bench(k, b, memory, lively(k) ? tick : 0);
  res = moment();
  if (learning()) lessonEvent(s.course, b, res);
  if (res.trip) {
    b.trip = res.trip;
    b.power = false;
    // Whatever was in the coil has gone, and the transistor with it.
    memory.coils = {};
    if (!learning()) tripped(k, b);
    res = moment();
    beep(100, 0.4);
  }
  news = sheeted() && !free() ? observe(k, b, res) : [];
  if (news.length) beep(700, 0.12);
  if (
    s.job === "radio" &&
    b.power &&
    inRange(res.ledMA) &&
    b.mode === "V" &&
    b.red &&
    b.black &&
    b.parts.some(
      (p) =>
        p.ohms &&
        ((res.continuity(b.red, p.a) && res.continuity(b.black, p.b)) ||
          (res.continuity(b.red, p.b) && res.continuity(b.black, p.a))) &&
        Math.abs(res.voltage(p.a, p.b) ?? 0) > 0.01,
    )
  ) {
    b.measured = true;
    b.measuredV = Math.abs(res.voltage(b.red, b.black) ?? 0);
  }
  if (practice()) {
    if (s.step === 1 && res.continuity("E11", "E16")) s.step = 2;
    if (
      s.step === 2 &&
      !b.power &&
      b.mode === "C" &&
      ((group(b.red) === "T11" && group(b.black) === "T16") ||
        (group(b.black) === "T11" && group(b.red) === "T16")) &&
      res.continuity(b.red, b.black)
    )
      s.step = 3;
    if (s.step === 3 && res.ledMA > 0.1) s.step = 4;
  }
  repairStep =
    (sheeted() || s.job === "radio") && !free()
      ? repairGuide(k, b, res, chart.held)
      : undefined;
  lessonView = learning() ? courseView(s, b, res, memory) : undefined;
  main.className =
    (s.shelf ? "shop " : "") +
    (learning()
      ? "course lesson" + s.course.lesson
      : s.collapsed
        ? "closed"
        : "");
  document.body.classList.toggle("inWorkshop", s.shelf);
  document.body.classList.toggle("still", s.reduced);
  document.body.classList.toggle("finale", s.shelf && finale);
  roomSound();
  const c = s.course;
  $("lamp").innerHTML = at(1)
    ? lamp(c.positive, c.negative, c.shorted, s.reduced)
    : "";
  if (lessonView) strip = group(lessonView.card.strip || "");
  $("bench").inert = s.shelf;
  header();
  shelf();
  tools();
  instruction();
  if (lessonView) {
    const { highlight, done } = lessonView.card;
    if (!done && highlight)
      $("tools")
        .querySelector('[data-act="' + highlight + '"]')
        ?.classList.add("cue");
  }
  const notebook = $("note");
  notebook.style.setProperty(
    "--drawing",
    `var(--${k === "winch" ? "curtain" : k}-ink)`,
  );
  notebook.classList.toggle("sheeted", sheeted());
  notebook.dataset.job =
    learning() && s.course.lesson < 8 && !at(4) ? "lesson" : k;
  const oldGuide = notebook.querySelector(".repairGuide")?.textContent;
  const hadStamp = !!notebook.querySelector('[data-act="stamp"]');
  const previous = notebook.querySelector(".feedback")?.textContent;
  notebook.innerHTML =
    lessonView?.html ??
    (sheeted() && !s.collapsed
      ? ticket(s, b, {
          guide: repairStep,
          schem: showDiagram,
          legs: showLegs,
          twenty,
          gap: chart.gap().toFixed(2) + " s",
          held: chart.held,
          news,
          line: doing(),
        })
      : note(
          s,
          b,
          pass(),
          res.ledMA,
          hints(),
          reveal,
          showDiagram,
          repairStep,
        ));
  if (lessonView) linkTerms(notebook, s.course.lesson);
  $("chart")?.append(chart.el);
  chart.paint();
  tune(k);
  const response = notebook.querySelector<HTMLElement>(".feedback");
  if (response && response.textContent !== previous && !s.shelf) {
    const bottom =
      notebook.querySelector<HTMLElement>(
        '[data-act="advance"],[data-act="stamp"]',
      ) ?? response;
    const bounds = notebook.getBoundingClientRect();
    const offset = response.getBoundingClientRect().top - bounds.top - 10;
    const overflow = bottom.getBoundingClientRect().bottom - bounds.bottom + 10;
    if (offset < 0 || overflow > 0)
      notebook.scrollTop += Math.min(offset, overflow > 0 ? overflow : 0);
    if (!s.reduced)
      response
        .querySelector("svg")
        ?.animate(
          [
            { transform: "scale(.72)" },
            { transform: "scale(1.12)" },
            { transform: "scale(1)" },
          ],
          { duration: 230, easing: "ease-out" },
        );
  }
  const guideChanged =
    notebook.querySelector(".repairGuide")?.textContent !== oldGuide;
  const stamp = notebook.querySelector('[data-act="stamp"]');
  if (!s.shelf && stamp && !hadStamp)
    stamp.scrollIntoView({ block: "nearest" });
  else if (
    !s.shelf &&
    guideChanged &&
    !stamp &&
    oldGuide &&
    s.job === "watch" &&
    repairStep &&
    !b.trip
  ) {
    // Let the learner work down the table without jumping back to the controls.
    notebook
      .querySelector(
        repairStep.step === 7
          ? '[data-act="runTests"]'
          : 'tr[aria-current="step"]',
      )
      ?.scrollIntoView({ block: "nearest" });
  } else if (!s.shelf && guideChanged && !stamp) {
    const group = notebook.querySelector(".repairTest");
    const target =
      group && group.clientHeight <= notebook.clientHeight
        ? group
        : notebook.querySelector(".repairGuide");
    target?.scrollIntoView({ block: "nearest" });
  }
  layout();
  if (persist) save();
  run();
}

// ---- circuits that move by themselves ----
const chart = recorder(() => {
  const button = $("note").querySelector('[data-act="useMarks"]');
  if (button)
    button.textContent = "Record A to B · " + chart.gap().toFixed(2) + " s";
  const hold = $("note").querySelector('[data-act="holdChart"]');
  if (hold) {
    hold.textContent = "Run the chart";
    hold.className = "dark";
  }
});
let clock = 0,
  flips = 0,
  loop = 0,
  before = 0,
  shown = 0,
  short = false,
  finale = false,
  /** Where the moving part stood when it was last drawn. */
  drawn = 0;
/** What a needle or an eye makes of pulses that are too quick to follow. */
let slow:
  | { key: string; volts?: number; ma: number; speed: number; read: number }
  | undefined;
/** Follows the train's average, and lets the numbers rest long enough to read. */
let trail = { key: "", volts: 0, ma: 0, speed: 0 };
function settle(dt: number) {
  const key = [b.mode, b.red, b.black, b.power].join(),
    volts = b.red && b.black ? res.voltage(b.red, b.black) : null,
    now = { volts: volts ?? 0, ma: res.meterMA, speed: memory.speed };
  if (trail.key !== key) trail = { key, ...now };
  else
    for (const id of ["volts", "ma", "speed"] as const)
      trail[id] += (now[id] - trail[id]) * (1 - Math.exp(-dt / 0.6));
  if (slow?.key === key && clock - slow.read < 0.35) return;
  slow = {
    ...trail,
    volts: volts === null ? undefined : trail.volts,
    read: clock,
  };
}
const easy = () => (slow ? { ...memory, speed: slow.speed } : memory);
const doing = () => status(cast(), b, res, easy());
const still = () =>
  s.reduced || matchMedia("(prefers-reduced-motion: reduce)").matches;
/** How far round or along to draw the moving part. */
function turned() {
  const slides = cast() === "curtain" || cast() === "winch";
  if (!still()) return memory.at;
  // Without motion, a curtain is either open or closed.
  const i = res.mA.motor ?? 0;
  return !slides ? 0 : i > 1 ? 1 : i < -1 ? 0 : Math.round(memory.at);
}
/** A capacitor keeps the circuit moving, and so does an input nobody is holding. */
const animated = () =>
  !s.shelf &&
  !document.hidden &&
  lively(cast()) &&
  (memory.speed !== 0 ||
    Math.abs(res.mA.motor ?? 0) > 1 ||
    (b.power &&
      (!!b.knob.start ||
        res.undecided.length > 0 ||
        b.parts.some((p) => p.kind === "cap"))));
function run() {
  if (loop || !(animated() || (finale && s.shelf && !document.hidden))) return;
  before = performance.now();
  loop = requestAnimationFrame(step);
}
document.addEventListener("visibilitychange", run);
function step(now: number) {
  loop = 0;
  // A frame can carry a time from just before it was asked for.
  const gone = Math.max(0.001, Math.min(0.1, (now - before) / 1000));
  before = now;
  clock += gone;
  if (finale && s.shelf) {
    if (now - shown > (chapters[page].items.includes("train") ? 30 : 60)) {
      shown = now;
      draw();
    }
    return void (loop = requestAnimationFrame(step));
  }
  if (!animated()) return;
  const k = cast(),
    was = glowOf(k, b, res, memory),
    level = () =>
      k === "alarm"
        ? res.voltage("wake", "-")
        : res.voltage(pin(fixtures[k]![0], 3), "-");
  if (clock > flips) {
    // An undecided input changes its mind at no particular moment.
    flips = clock + 0.15 + Math.random() * 0.5;
    for (const id of res.undecided) memory.noise[id] = Math.random() < 0.5;
  }
  const busy = b.parts.some((p) => p.kind === "cap");
  const steps = busy ? Math.max(1, Math.round(gone / pace(k))) : 1;
  for (let i = 0; i < steps; i++) {
    res = bench(k, b, memory, gone / steps);
    if (res.trip) return update();
    if (k === "train") settle(gone / steps);
    const t = clock - gone + (gone * (i + 1)) / steps;
    if ($("chart") && b.power && (k !== "alarm" || b.knob.start))
      chart.add(t, level() ?? 0);
    if (k === "alarm" && !learning() && b.knob.start && woke(t)) return;
  }
  if ($("chart") && !chart.held && now - shown > (k === "train" ? 400 : 30)) {
    shown = now;
    chart.paint();
  }
  if (
    learning() &&
    lessonEvent(
      s.course,
      b,
      res,
      drag?.probe && drag.drag ? undefined : slow?.volts,
    )
  )
    return update();
  const levels = glowOf(k, b, res, memory);
  if (levels.some((v, i) => Math.abs(v - was[i]) > 0.02)) draw();
  else if (Math.abs(turned() - drawn) > 1e-3) draw(true);
  const line = $("message").querySelector("span");
  if (line && !tool && !selected && !moving && !first) {
    const text = learning() ? lessonLine() : describe();
    if (line.innerHTML !== text) line.innerHTML = text;
  }
  const note = $("doing");
  if (note && note.textContent !== doing()) note.textContent = doing();
  refreshMeter();
  loop = requestAnimationFrame(step);
}
function refreshMeter() {
  const [v, unit] = reading(),
    screen = $("screen");
  if (screen && screen.dataset.v !== v + unit) {
    screen.dataset.v = v + unit;
    screen.innerHTML = v + "<b>" + unit + "</b>";
  }
}
const lessonLine = () => courseView(s, b, res, easy()).message;
/** Starts a timed run from the press of the alarm's button. */
function begin() {
  const { sheet } = b;
  if (b.knob.start) return;
  short = Math.abs(res.voltage("wake", "-") ?? 0) > 0.3;
  if (!learning() && sheets.alarm!.every(({ key }) => sheet[key] !== undefined))
    clearRuns();
  if (
    sheets.alarm!.some(
      ({ key, ok }) => sheet[key] !== undefined && !ok(sheet[key]),
    )
  )
    clearRuns();
  b.knob.start = 1;
  sheet.ring = 0;
  clock = 0;
  chart.reset({
    span: 8,
    roll: false,
    line: { volts: wakeAt, label: "3.2 V" },
  });
  beep(620);
}
function clearRuns() {
  for (const { key } of sheets.alarm!) delete b.sheet[key];
}
function woke(t: number) {
  const up = (res.voltage("wake", "-") ?? 0) >= wakeAt;
  // Without a capacitor there’s nothing to wait for.
  if (!up && t < 14 && b.parts.some((p) => p.kind === "cap")) return false;
  b.knob.start = 0;
  if (!up) {
    toast("It never reached 3.2 V. Check the path from Start to Wake.");
    update();
    return true;
  }
  const row = sheets.alarm!.find(({ key }) => b.sheet[key] === undefined);
  if (!free() && row) b.sheet[row.key] = t;
  if (short) b.measured = true;
  b.sheet.ring = 1;
  const mine = b;
  for (let i = 0; i < 6; i++)
    setTimeout(
      () => b === mine && b.sheet.ring && beep(i % 2 ? 1250 : 1050, 0.12),
      i * 190,
    );
  setTimeout(() => {
    mine.sheet.ring = 0;
    if (b === mine) update();
  }, 1500);
  update();
  return true;
}
let playing = false;
/** The music box plays a few notes each time it gets the voltage it likes. */
function tune(k: Kind) {
  const on = k === "music" && glowOf(k, b, res)[0] === 1;
  if (on && !playing)
    [659, 784, 988, 784, 880, 659, 587, 659].forEach((hz, i) =>
      setTimeout(() => playing && beep(hz, 0.45), 200 + i * 210),
    );
  playing = on;
}
function layout() {
  const el = $("space"),
    w = el.clientWidth,
    h = el.clientHeight;
  const bare = at(2) || at(3),
    k = cast(),
    tall = boardTall(k),
    extra = (tall - 35) / 2,
    loose = [5, 10, 11, 19].some((l) => at(l));
  $("board").style.setProperty("--tall", String(tall));
  $("board").toggleAttribute(
    "data-long",
    contacts.some((id) => !isHole(id) && nameOf(id).length > 6),
  );
  $("board").dataset.leads = String(
    contacts.filter((id) => !isHole(id)).length,
  );
  // Gadget size in board units. Detailed models are drawn at the scale of the approved renders.
  const [gw, gh] = stage ? stage.size(k) : simpleSize(k);
  const clearance = (stage && k !== "robot" ? 27.4 : 24.4) + extra,
    rise = clearance + gh,
    span = stage && !loose ? rise + 19 + extra : extra ? 60.6 : 55;
  const scale = Math.min(w / 50, h / (bare ? 41 : span));
  const size = scale * 45;
  const x = w / 2,
    middle = bare
      ? 0
      : stage
        ? loose
          ? 2
          : rise - span / 2 + 0.5
        : extra
          ? 6.4
          : 6.8,
    y = h / 2 + middle * scale;
  Object.assign($("board").style, {
    width: size + "px",
    top: y + "px",
    left: x + "px",
    fontSize: Math.max(10, scale * 1.16) + "px",
  });
  Object.assign($("gadget").style, {
    width: gw * scale + "px",
    height: gh * scale + "px",
    left: x + "px",
    top:
      y -
      (stage ? clearance + gh / 2 : extra ? 26.4 + gh / 2 : 28.6) * scale +
      "px",
  });
  let labels = "";
  for (let i = 1; i <= 17; i++)
    for (const top of [-16.65, 16.64])
      labels +=
        '<span class="label" style="' +
        spotAt(points["A" + i].x, top) +
        '">' +
        i +
        "</span>";
  for (const l of letters)
    for (const dx of [-21.8, 21.8])
      labels +=
        '<span class="label" style="' +
        spotAt(dx, points[l + 1].y) +
        '">' +
        l +
        "</span>";
  for (const f of fixtures[k] ?? []) {
    const mark = (at: XY, text: string) =>
      (labels += `<span class="chipName" style="${spotAt(at.x, at.y)}">${text}</span>`);
    if (f.kind === "chip") {
      const a = points[pin(f, 1)],
        z = points[pin(f, f.pins / 2)];
      mark({ x: (a.x + z.x) / 2, y: 0 }, f.label);
    } else f.holes.forEach((hole, i) => mark(points[hole], "CBE"[i]));
  }
  $("markers").innerHTML = labels;
  markers();
  if (stage) {
    stage.measure();
    hang();
  }
  draw();
}
// Shelf tags hang from the lip beneath the object they belong to.
function hang() {
  if (!stage || !s.shelf) return;
  const hooks = stage.hooks(chapters[page].items),
    tags = [...$("shelf").querySelectorAll<HTMLElement>("[data-hook]")].map(
      (el) => ({ el, ...(hooks[el.dataset.hook!] ?? hooks.sign), was: 0 }),
    );
  // Tags wider than the gap between two gadgets nudge each other along.
  tags.forEach((tag, i) => {
    tag.was = tag.x;
    const last = tags[i - 1];
    if (last)
      tag.x = Math.max(
        tag.x,
        last.x + (last.el.offsetWidth + tag.el.offsetWidth) / 2 + 7,
      );
  });
  const drift = tags.reduce((sum, t) => sum + t.x - t.was, 0) / tags.length;
  for (const { el, x, y } of tags) {
    el.style.left = x - drift + "px";
    el.style.top = y + "px";
  }
}
function simpleSize(k: Kind) {
  const { units, tall } = sizes[k];
  // The first three keep the size they've always had. A taller board leaves a little less room.
  const scale = Math.min(0.148, (railed(k) ? 9.4 : 11.2) / tall);
  return [units * scale, tall * scale];
}
const spotAt = (x: number, y: number) =>
  `left:${50 + (x / 45) * 100}%;top:${50 + (y / boardTall(cast())) * 100}%`;
function markers() {
  let targets: string[] = lessonView?.card.targets ?? repairStep?.targets ?? [];
  if (practice())
    targets = [
      ["E11"],
      ["E11", "E16"],
      [b.black ? "" : "D11", b.red ? "" : "D16"],
      [],
      [],
    ][s.step];
  if (s.job === "robot" && b.hint === 3) targets = ["E15", "E16"];
  $("contacts").innerHTML = contacts
    .map((id) => {
      const p = points[id];
      const is = isHole(id);
      const look =
        (is ? "spot" : "terminal") +
        (strip && group(id) === strip ? " strip" : "") +
        (targets.includes(id) ? " target" : "") +
        (first === id ? " start" : "") +
        (partAt(id)?.id === selected ? " sel" : "");
      return (
        '<span class="' +
        look +
        '" data-contact="' +
        id +
        '" style="' +
        spotAt(p.x, p.y) +
        ";--col:" +
        css(leadColor(id)) +
        '" aria-label="' +
        nameOf(id) +
        '">' +
        (is ? "" : nameOf(id)) +
        "</span>"
      );
    })
    .join("");
}
const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
function screen(p: XY) {
  const r = $("board").getBoundingClientRect();
  return {
    x: r.x + r.width / 2 + (p.x * r.width) / 45,
    y: r.y + r.height / 2 + (p.y * r.width) / 45,
  };
}
function local(p: XY) {
  const r = $("board").getBoundingClientRect();
  return {
    x: ((p.x - r.x - r.width / 2) * 45) / r.width,
    y: ((p.y - r.y - r.height / 2) * 45) / r.width,
  };
}
/** What stands on the shelf, and how brightly each piece glows. */
const display = () =>
  chapters[page].items.map((k) => ({
    kind: k as Kind,
    done: s.done.includes(k),
    levels: s.done.includes(k) ? party(k) : [],
    turn: s.done.includes(k) ? dance(k) : 0,
  }));
/** The same for whatever moves. A mended curtain stands open the rest of the time. */
function dance(k: Kind) {
  const going = finale && !still();
  if (k === "curtain") return going ? 0.5 + 0.5 * Math.cos(clock * 0.9) : 1;
  return !going
    ? 0
    : k === "dancer"
      ? (clock * 0.5) % 1
      : k === "train"
        ? (clock * 0.18) % 1
        : 0;
}
/** With everything repaired, the whole shop can run at once. */
function party(k: Kind) {
  if (!finale || s.reduced) return [1, 1];
  const wave = (rate: number, share: number) =>
    (clock * rate) % 1 < share ? 1 : 0;
  const moves: Partial<Record<Kind, () => number[]>> = {
    lighthouse: () => [wave(1, 0.55)],
    watch: () => [wave(1, 0.5)],
    jukebox: () => [wave(1.5, 0.6)],
    alarm: () => [wave(2.5, 0.5) * wave(0.4, 0.5)],
    owl: () => [wave(0.23, 0.9), wave(0.19, 0.9)],
    moth: () => [0.75 + 0.25 * Math.sin(clock * 3)],
    doorbell: () => [wave(0.35, 0.7)],
    jar: () => [wave(0.3, 0.5)],
  };
  return moves[k]?.() ?? [1, 1];
}
/** Simple draws these beneath the scene, so they pass behind the gadget. */
function supplyCables() {
  const area = (id: string) => {
      const { x, y, width: w, height: h } = $(id).getBoundingClientRect();
      return { x, y, w, h };
    },
    end = (id: string) => {
      const p = screen(points[id]);
      return { x: p.x, y: p.y - $("board").clientWidth / 30 };
    },
    space = area("space");
  if (!document.querySelector('.terminal[data-contact="+"]')?.clientWidth)
    return "";
  return feeds(
    area("supply"),
    { "+": end("+"), "-": end("-") },
    area("gadget"),
    space,
  )
    .map(({ id, points: p }) => {
      const at = (i: number) => p[i].x.toFixed(1) + " " + p[i].y.toFixed(1),
        d = `M${at(0)}C${p
          .slice(1)
          .map((_, i) => at(i + 1))
          .join(" ")}`,
        [edge, paint, shine] =
          id === "+"
            ? ["#8f2a1c", "#ec4d36", "#ff9c86"]
            : ["#0b1416", "#25343a", "#64777d"];
      return `<path d="${d}" stroke="#0c2928" stroke-opacity=".35" stroke-width="9" transform="translate(0 4)"/><path d="${d}" stroke="${edge}" stroke-width="9"/><path d="${d}" stroke="${paint}" stroke-width="6.5"/><path d="${d}" stroke="${shine}" stroke-width="1.5" transform="translate(0 -1.5)"/>`;
    })
    .join("");
}
type Probe = "red" | "black";
function simpleLead(id: Probe, tip: XY) {
  const color = id === "red" ? "#ec4d36" : "#172126";
  const r = $("meter").getBoundingClientRect();
  const x = r.left + r.width * (id === "red" ? 0.73 : 0.27);
  return (
    `<path d="M${x} ${r.top + r.height * 0.88} C${x} ${r.bottom + 96} ${tip.x + 136} ${tip.y + 148} ${tip.x + 59} ${tip.y + 65}" fill="none" stroke="${color}" stroke-width="5"/>` +
    probeShape(tip, color)
  );
}
function probeShape(z: XY, color: string) {
  return `<g transform="translate(${z.x},${z.y}) rotate(48)"><circle r="8" fill="none" stroke="#fff" stroke-width="5"/><circle r="8" fill="none" stroke="${color}" stroke-width="3"/><path d="M0 0H23" stroke="#a3b5b5" stroke-width="4"/><path d="M14 0L36 -6H88V6H36Z" fill="${color}"/><rect x="38" y="-10" width="5" height="20" rx="1" fill="${color}"/></g>`;
}
function draw(onlyTurned = false) {
  const levels = glowOf(cast(), b, res, memory),
    turn = (drawn = turned());
  if (stage && onlyTurned) return stage.turn(turn);
  if (stage) {
    stage.draw({
      board: b,
      kind: cast(),
      levels,
      turn,
      shelf: s.shelf,
      shown: display(),
      still: still(),
      course: at(1) ? s.course : undefined,
    });
    $("leads").innerHTML = "";
    for (const t of ["red", "black"] as const)
      document
        .querySelector('[data-probe="' + t + '"]')
        ?.classList.toggle("latched", !!b[t]);
    return;
  }
  if (expecting) return;
  render3D ??= scene($<HTMLCanvasElement>("scene"));
  render3D(
    b,
    cast(),
    levels,
    turn,
    s.shelf ? display().filter((g) => g.done) : [],
  );
  if (onlyTurned) return;
  $("feeds").innerHTML = s.shelf ? "" : supplyCables();
  let svg = "";
  const cord = (a: XY, z: XY, color: string) =>
    `<path d="M${a.x} ${a.y} Q${z.x} ${a.y} ${z.x} ${z.y}" fill="none" stroke="${color}" stroke-width="4"/>`;
  if (!s.shelf) {
    const clip = $("space").getBoundingClientRect();
    svg +=
      '<defs><clipPath id="matclip"><rect x="' +
      clip.x +
      '" y="' +
      clip.y +
      '" width="' +
      clip.width +
      '" height="' +
      clip.height +
      '"/></clipPath></defs><g clip-path="url(#matclip)">';
    if ($("gadget").clientWidth)
      contacts
        .filter((id) => !isHole(id) && id !== "+" && id !== "-")
        .forEach((id, i) => {
          const p = screen(points[id]),
            r = $("gadget").getBoundingClientRect();
          svg += cord(
            { x: r.x + r.width * exits[cast()][i], y: r.bottom - 2 },
            { x: p.x, y: p.y - $("board").clientWidth / 30 },
            css(leadColor(id)),
          );
        });
    svg += "</g>";
    if ($("meter").clientWidth)
      for (const t of ["red", "black"] as const) {
        const el = document.querySelector('[data-probe="' + t + '"]')!;
        const a = center(el),
          color = t === "red" ? "#ec4d36" : "#172126",
          rect = $("meter").getBoundingClientRect();
        const z = b[t] ? screen(points[b[t]]) : undefined;
        const placed =
          z &&
          z.x >= clip.left &&
          z.x <= clip.right &&
          z.y >= clip.top &&
          z.y <= clip.bottom;
        el.classList.toggle("latched", !!placed);
        const lead = placed
          ? simpleLead(t, z)
          : cord(
              {
                x: rect.x + rect.width * (t === "red" ? 0.73 : 0.27),
                y: rect.y + 0.88 * rect.height,
              },
              { x: a.x, y: a.y - 30 },
              color,
            );
        svg += `<g data-lead="${t}">${lead}</g>`;
      }
  }
  $("leads").innerHTML = svg;
}
function showDialog(markup: string, isSettings = false) {
  dialog.classList.toggle("settings", isSettings);
  dialog.innerHTML = markup;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function modalShow(title: string, content: string) {
  showDialog(
    `<div class="topline"><h2>${title}</h2>${ib("close", "Close", "X")}</div>${content}`,
  );
}

let detailed = false,
  loadingArt = false,
  packBusy = false,
  artError = "",
  packMessage = "",
  packBytes = 0,
  packReady = false;
let graphicsRequest = 0,
  packCheck = 0;
/** Share of one gadget's artwork, while it's on its way. */
let pieceShare: number | undefined;
/** One loading bar, shown wherever a player might be waiting. */
const artBar = () =>
  '<div class="artBar" hidden><progress max="100" aria-label="Loading Detailed graphics"></progress><b aria-hidden="true"></b></div>';
function artProgress() {
  const share = loadingArt ? artShare : pieceShare,
    percent = share === undefined ? undefined : Math.floor(share * 100);
  for (const bar of document.querySelectorAll<HTMLElement>(".artBar")) {
    bar.hidden = !loadingArt;
    const progress = bar.querySelector("progress")!;
    if (percent === undefined) progress.removeAttribute("value");
    else progress.value = percent;
    bar.querySelector("b")!.textContent =
      percent === undefined ? "" : percent + "%";
  }
  $("artLoading").hidden = !loadingArt && pieceShare === undefined;
  if (!loadingArt && pieceShare !== undefined)
    $("artLoading").querySelector<HTMLElement>(".artBar")!.hidden = false;
}
function graphicsStatus() {
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-act^='graphics:']",
  )) {
    const choice = button.dataset.act === "graphics:detailed";
    button.setAttribute("aria-pressed", String(choice === detailed));
    button.disabled = loadingArt && choice;
  }
  const status = loadingArt
    ? "Loading Detailed. You can play in Simple."
    : artError ||
      (detailed ? "Rain on the Glass" : "Simple graphics") +
        (packBytes
          ? " · Detailed download " + (packBytes / 1000000).toFixed(1) + " MB"
          : "");
  for (const el of document.querySelectorAll("[data-graphics-status]"))
    el.textContent = status;
  artProgress();
  if ($("roomMusic")) $("roomMusic").hidden = !detailed;
  for (const button of dialog.querySelectorAll<HTMLButtonElement>(
    "[data-act^='music:']",
  ))
    button.setAttribute(
      "aria-pressed",
      String(button.dataset.act === "music:" + s.music),
    );
  const extra = $("extraStatus");
  if (!extra) return;
  extra.textContent =
    packMessage ||
    (packReady
      ? "Detailed graphics ready offline."
      : ready
        ? "Save the artwork to use Detailed offline."
        : "Download the game first to save the artwork.");
  for (const el of dialog.querySelectorAll<HTMLButtonElement>(
    '[data-act="saveArt"],[data-act="removeArt"]',
  )) {
    el.hidden = el.dataset.act === "saveArt" ? packReady : !packReady;
    el.disabled = packBusy || busy || !ready;
  }
  for (const el of dialog.querySelectorAll<HTMLButtonElement>(
    '[data-act="updates"],[data-act="reloadBuild"],[data-act="download"],[data-act="evict"],[data-act="verify"]',
  ))
    el.disabled = busy || packBusy;
}
async function refreshPack() {
  const token = ++packCheck;
  try {
    const result = await detailedStatus();
    if (token !== packCheck) return;
    packBytes = result.bytes;
    packReady = result.ready;
  } catch {
    if (token !== packCheck) return;
    packReady = false;
  }
  graphicsStatus();
}
async function packAction(save: boolean) {
  if (packBusy || busy) return;
  packBusy = true;
  packMessage = save ? "Saving artwork…" : "Removing artwork…";
  graphicsStatus();
  try {
    if (save)
      await downloadDetailed((m) => {
        packMessage = m;
        graphicsStatus();
      });
    else await removeDetailed();
    packMessage = "";
  } catch (e) {
    packMessage = (e as Error).message;
  } finally {
    packBusy = false;
    await refreshPack();
  }
}
function rememberGraphics(on: boolean) {
  try {
    localStorage.setItem(graphicsKey, on ? "detailed" : "simple");
  } catch {}
}
async function graphics(on: boolean, remember = true) {
  const token = ++graphicsRequest;
  loadingArt = on && !detailed;
  artError = "";
  graphicsStatus();
  try {
    if (on !== detailed) {
      // Changing your mind and back again joins the download already under way.
      const opening = on ? (art ??= openDetailed()) : undefined;
      const open = await opening?.finally(() => {
        if (art === opening) art = undefined;
      });
      if (token !== graphicsRequest) return;
      // Keep the same board, undo stack and active tool through the change.
      while (fingers.size && token === graphicsRequest)
        await new Promise(requestAnimationFrame);
      if (token !== graphicsRequest) return;
      detailed = on;
      expecting = false;
      document.documentElement.classList.toggle("detailed", on);
      stage?.dispose();
      stage = open?.(
        () => {
          document.body.classList.toggle("settled", s.shelf);
        },
        (share, failed) => {
          pieceShare = share;
          artProgress();
          if (failed)
            toast("Part of the artwork didn’t arrive. It will try again.");
        },
      );
      roomSound();
      tools();
      layout();
      stage?.glide(s.shelf, true);
    }
    if (remember) rememberGraphics(on);
  } catch (err) {
    if (token !== graphicsRequest) return;
    document.documentElement.classList.remove("detailed");
    detailed = expecting = false;
    stage?.dispose();
    stage = undefined;
    roomSound();
    layout();
    artError =
      "Simple is active. " +
      ((err as Error).message.includes("texture")
        ? (err as Error).message
        : "Detailed graphics couldn’t load. Reconnect and reload to retry.");
    if (!dialog.open && $("welcome").hidden) toast(artError);
  } finally {
    if (token === graphicsRequest) {
      loadingArt = false;
      graphicsStatus();
    }
  }
}
/** Play on in Simple while the artwork keeps loading. */
function simpleMeanwhile() {
  if (!expecting) return;
  expecting = false;
  layout();
}
const graphicsSwitch = () =>
  '<div class="row graphics" role="group" aria-label="Graphics">' +
  btn("graphics:simple", "Simple") +
  btn("graphics:detailed", "Detailed") +
  '</div><p class="small" data-graphics-status role="status"></p>' +
  artBar();
let releaseMessage = "Checking for updates…",
  nextBuild: string | undefined;
let untouched = true;
for (const event of ["pointerdown", "keydown"]) {
  window.addEventListener(
    event,
    () => {
      untouched = false;
    },
    { once: true, capture: true },
  );
}
function reloadBuild(id: string) {
  const url = new URL(location.href);
  url.searchParams.set("build", id);
  location.replace(url);
}
function onUpdate(message: string, target?: string) {
  releaseMessage = message;
  nextBuild = target;
  if (nextBuild) {
    const requested = new URL(location.href).searchParams.get("build");
    // Never interrupt a repair or loop during an incomplete publish.
    if (
      untouched &&
      !dialog.open &&
      !document.hidden &&
      requested !== nextBuild
    )
      return reloadBuild(nextBuild);
    if (!dialog.open) toast("Update ready · Open Settings to reload");
  }
  offlineStatus();
}
function settingsSwitches() {
  for (const button of dialog.querySelectorAll<HTMLButtonElement>(
    '[role="switch"]',
  )) {
    const on = button.dataset.act === "sound" ? !s.mute : s.reduced;
    button.setAttribute("aria-checked", String(on));
    button.querySelector("span")!.textContent = on ? "On" : "Off";
  }
}
function settings() {
  showDialog(
    `<div class="topline">
      <div><h2>Workshop settings</h2>
        <p class="small">${saved}${previewBuild ? " · Separate playtest save" : ""}</p>
      </div>
      <div class="row releaseRow">
        <span class="small" id="release" role="status"></span>
        ${btn("updates", "Check for updates")}${btn("reloadBuild", "Reload now", "dark")}
      </div>
      ${btn("close", "", "", "X", 'aria-label="Close" autofocus')}
    </div>
    <div class="settingsBody">
      <div class="settingsColumns">
        <div>
          <section>
            <h3>Graphics</h3>
            ${graphicsSwitch()}
          </section>
          <section>
            <h3>Sound &amp; motion</h3>
            <div class="settingsSwitches">
              <button data-act="sound" role="switch">Sound<span aria-hidden="true"></span></button>
              <button data-act="motion" role="switch">Reduce motion<span aria-hidden="true"></span></button>
            </div>
            <div id="roomMusic">
              <div class="row graphics" role="group" aria-label="Music volume">
                <strong>Music</strong>${btn("music:off", "Off")}${btn("music:soft", "Soft")}${btn("music:full", "Full")}
              </div>
              <p class="small">Ease into Night · HoliznaCC0 · CC0</p>
            </div>
          </section>
        </div>
        <div>
          <section>
            <h3>Offline play</h3>
            <p class="small">In Safari, tap Share → Add to Home Screen. Turn on Open as Web App, then open the app and download the game.</p>
            <div class="settingsGroup">
              <p id="status" role="status"></p>
              <div class="row">
                ${btn("download", '<span id="downloadLabel"></span>', "dark", "Download")}
                ${btn("verify", "Check files")}${btn("evict", "Remove download", "warn")}
              </div>
            </div>
            <div class="row settingsArtwork">
              <p class="small" id="extraStatus" role="status"></p>
              ${btn("saveArt", "Save Detailed offline")}${btn("removeArt", "Remove artwork")}
            </div>
          </section>
          <section>
            <h3>Transfer your progress</h3>
            <p class="small">Safari and the Home Screen app have separate saves. Export from one and import into the other.</p>
            <div class="row">${btn("export", "Export save", "", "Download")}${btn("import", "Import save", "", "Upload")}</div>
          </section>
        </div>
      </div>
      <div class="row settingsFooter">
        ${btn("replay", "Quick practice", "", "RotateCcw")}${btn("help", "How to play", "", "BookOpen")}
        ${backup ? btn("restore", "Restore previous workshop") : ""}
        ${btn("fresh", "Start fresh", "warn")}
      </div>
    </div>`,
    true,
  );
  settingsSwitches();
  offlineStatus();
  graphicsStatus();
  void refreshPack();
}
function offlineStatus() {
  if (!$("status")) return;
  $("status").textContent = offline;
  $("downloadLabel").textContent = ready
    ? "Refresh"
    : "Download for offline play";
  $("release").textContent = build
    ? `Build ${build} · ${releaseMessage}`
    : "Local development";
  const check = dialog.querySelector<HTMLButtonElement>(
    '[data-act="updates"]',
  )!;
  const reload = dialog.querySelector<HTMLButtonElement>(
    '[data-act="reloadBuild"]',
  )!;
  check.hidden = !build || !!nextBuild;
  reload.hidden = !nextBuild;
  check.disabled = reload.disabled = busy || packBusy;
  dialog
    .querySelectorAll<HTMLButtonElement>(
      "[data-act=download],[data-act=verify],[data-act=evict]",
    )
    .forEach((el) => {
      el.disabled = busy;
      if (el.dataset.act === "evict") el.hidden = !ready;
    });
}
function calc() {
  const k = cast(),
    [least, most] = k === "badge" ? [3, 5] : [indicator.minMA, indicator.maxMA],
    middle = (least + most) / 2,
    lost = indicator.ledDrop + (k === "torch" ? 0.7 : 0);
  modalShow(
    "Pick a resistor",
    `
    <p>For one lit LED and a resistor in a single loop, the same current passes through both. Aim for <b>${least}–${most} mA through ${at(6) ? "this LED" : sheeted() ? "each LED" : "the radio’s indicator LED"}</b>. Start in the middle at ${middle} mA.${k === "badge" ? " Then try 4.75 V and 5.25 V, with the resistor 5% either way." : k === "torch" ? " The diode keeps 0.7 V as well." : ""}</p>
    <h3>1 · Find the resistor voltage</h3>
    <div class="row"><label>Supply <input id="supplyV" type="number" inputmode="decimal" step="any" min="0" value="${indicator.supply}"> V</label>
    <label>${k === "torch" ? "LED + diode" : "LED drop"} <input id="dropV" type="number" inputmode="decimal" step="any" min="0" value="${lost}"> V</label></div>
    <p id="dropResult"></p>
    <h3>2 · Divide volts by target amps</h3>
    <label>Target <input id="targetMA" type="number" inputmode="decimal" min="0" step="any" value="${middle}"> mA</label>
    <div class="ohmWork" id="required" aria-live="polite"></div>
    <h3>3 · Check an available part</h3>
    <div class="row"><label>Test <input id="ohms" type="number" inputmode="decimal" step="any" value="680" min="0"> Ω</label>
    ${(sheeted() ? bins[cast()].map(Number).filter(Boolean) : values).map((v) => btn("calc:" + v, ohm(v))).join("")}</div>
    <p id="result" aria-live="polite"></p>
    <small>Changing these examples leaves the board alone. Reopen to reset the example.</small>`,
  );
  const field = (id: string) => $<HTMLInputElement>(id);
  const render = () => {
    const supply = field("supplyV").valueAsNumber,
      drop = field("dropV").valueAsNumber,
      ma = field("targetMA").valueAsNumber,
      resistance = field("ohms").valueAsNumber;
    const volts = Number((supply - drop).toFixed(6));
    const valid = drop >= 0 && volts > 0;
    $("dropResult").textContent = valid
      ? `${supply} V − ${drop} V = ${volts} V across the resistor.`
      : "Enter a nonnegative LED drop and a supply above it.";
    $("required").textContent = !valid
      ? "Check the voltages above."
      : ma > 0
        ? `${ma} ÷ 1,000 = ${ma / 1000} A\n${calculation(volts, ma)}`
        : "Enter a target current above zero.";
    const result = $("result");
    if (!valid || !(resistance > 0)) {
      result.textContent = valid ? "Enter a positive resistance." : "";
      return;
    }
    const actual = currentFor(volts, resistance);
    const useRange = ma === middle;
    const amps = Number((actual / 1000).toPrecision(4));
    result.textContent = `${volts} V ÷ ${resistance} Ω ≈ ${amps} A, or ${actual.toFixed(2)} mA. `;
    if (useRange) {
      result.textContent +=
        actual >= least && actual <= most
          ? `Within the ${least}–${most} mA target.`
          : actual > most
            ? `Above ${most} mA. Try more resistance.`
            : `Below ${least} mA. Try less resistance.`;
    } else if (ma > 0) {
      result.textContent +=
        Math.abs(actual - ma) < 1e-8
          ? "Matches the target."
          : actual > ma
            ? "Above your target. Try more resistance."
            : "Below your target. Try less resistance.";
    }
  };
  for (const input of dialog.querySelectorAll("input")) input.oninput = render;
  render();
}
function dividerCalc() {
  const load = cast() === "music" ? 10000 : 0;
  modalShow(
    "Share a voltage",
    `<p>Two resistors in a row share the supply. The point between them gets the lower one’s share.</p>
    <div class="row"><label>Supply <input id="divV" type="number" inputmode="decimal" step="any" min="0" value="5"> V</label>
    <label>Upper <input id="divA" type="number" inputmode="decimal" step="any" min="0" value="3300"> Ω</label>
    <label>Lower <input id="divB" type="number" inputmode="decimal" step="any" min="0" value="6800"> Ω</label>
    ${load ? '<label>Gadget <input id="divL" type="number" inputmode="decimal" step="any" min="0" value="10000"> Ω</label>' : ""}</div>
    <div class="ohmWork" id="divOut" aria-live="polite"></div>
    <small>${load ? "The gadget sits beside the lower resistor. Together they act like one smaller resistor." : "The light sensor is about 1 kΩ in bright light, 5 kΩ in the evening and 100 kΩ in the dark."}</small>`,
  );
  const value = (id: string) => $<HTMLInputElement>(id)?.valueAsNumber;
  const render = () => {
    const [v, a, z, l] = ["divV", "divA", "divB", "divL"].map(value);
    if (!(v > 0 && a > 0 && z > 0) || (load && !(l > 0)))
      return void ($("divOut").textContent = "Enter values above zero.");
    const share = (low: number) => ((v * low) / (a + low)).toFixed(2),
      both = load ? (z * l) / (z + l) : 0;
    $("divOut").textContent =
      `${v} V × ${z} ÷ (${a} + ${z}) = ${share(z)} V` +
      (load
        ? `\nLower and gadget together = ${Math.round(both)} Ω\nWith the gadget = ${share(both)} V`
        : "");
  };
  for (const input of dialog.querySelectorAll("input")) input.oninput = render;
  render();
}
function replay() {
  if (!learning() && !practice() && !free() && !compare()) s.returnJob = s.job;
  s.step = 0;
  s.boards.practice = board("practice");
  changeJob("practice");
}
function finishPractice() {
  s.step = 4;
  if (s.done.includes("radio")) {
    changeJob("radioLab");
    workshop();
  } else changeJob(s.returnJob);
}
function skip() {
  clearTools();
  if (s.step === 0) {
    strip = "T11";
    tool = "wire";
  }
  if (s.step === 1) {
    s.boards.practice = b = board("practice");
    b.parts.push(edge("j", "E11", "E16"));
  }
  if (s.step === 2) {
    b.mode = "C";
    b.power = false;
    b.black = "D11";
    b.red = "D16";
    beep(800);
  }
  if (s.step === 3) {
    b.power = true;
    beep();
  }
  s.step++;
  update();
}
function togglePower() {
  clearTools();
  b.power = !b.power;
  b.trip = "";
  rest();
  beep(b.power ? 550 : 220);
  update();
  if (res.ledMA > 0 && !lively(cast())) {
    setTimeout(() => beep(760, 0.2), 100);
    setTimeout(() => beep(cast() === "robot" ? 1100 : 940, 0.13), 215);
  }
}
function attach(t: "red" | "black", id: string) {
  if (cast() === "train") slow = undefined;
  b[t] = id;
  if (learning()) s.course.hit = t;
  clearTools();
  if (!learning() && (!b.red || !b.black)) tool = t === "red" ? "black" : "red";
  update();
  if (
    b.mode === "C" &&
    !b.power &&
    b.red &&
    b.black &&
    res.continuity(b.red, b.black)
  )
    beep(940, 0.28);
}
function allowEdit() {
  if (learning()) return at(4, robotStep.fix) && !lessonView?.card.done;
  if (b.power) {
    toast("Switch the 5 V supply off before rewiring.");
    return false;
  }
  if (compare()) {
    toast("Use the order and branch buttons for this experiment.");
    return false;
  }
  return true;
}
/** What outlasts a change of wiring: plans, names and stamps rather than readings. */
const kept = /^(e\d\d|named|gold|earned|tries)$/;
/** A changed circuit needs measuring again. Lifting a jumper to fit the meter doesn't count. */
function stale(was: Part[]) {
  const stock = (parts: Part[]) =>
    parts
      .filter((p) => p.kind !== "wire")
      .map(binOf)
      .sort()
      .join();
  if (!lively(cast()) && stock(was) === stock(b.parts)) return;
  twenty = [];
  for (const key of Object.keys(b.sheet))
    if (!kept.test(key)) delete b.sheet[key];
}
function commit() {
  clearTools();
  b.trip = "";
  if (!sheeted()) b.measured = false;
  rest();
  if (
    practice() &&
    s.step >= 2 &&
    !solve(b.parts, false).continuity("E11", "E16")
  )
    s.step = 1;
  beep(350, 0.06);
  update();
}
function place(a: string, z: string) {
  if (!allowEdit()) return;
  const p = moving ? selectedPart() : undefined;
  if (learning() && (p?.id !== "j" || moving !== "E13" || group(z) !== "T12")) {
    clearTools();
    update();
    return toast(
      "Follow LED − to its strip. Move the loose end of the blue jumper there.",
    );
  }
  const rest = p ? b.parts.filter((q) => q !== p) : b.parts;
  const type = p ?? fromBin(tool);
  const why = fits(rest, a, z, type.kind, cast());
  if (why) return toast(why);
  if (
    practice() &&
    (!["E11", "E16"].includes(a) ||
      !["E11", "E16"].includes(z) ||
      type.kind !== "wire" ||
      s.step !== 1)
  ) {
    clearTools();
    update();
    return toast(
      "Follow the marked points in practice. Free play unlocks after a repair.",
    );
  }
  snapshot();
  const was = structuredClone(b.parts);
  if (p) {
    if (p.a === moving) p.a = z;
    else p.b = z;
    p.bend = 0;
  } else
    b.parts.push({
      id: crypto.randomUUID(),
      a,
      b: z,
      bend: 0,
      ...fromBin(tool),
    });
  stale(was);
  commit();
  if (at(4, robotStep.fix) && res.continuity("cathode", "-")) beep(940, 0.28);
}
function contact(id: string) {
  if (learning()) {
    if (lessonView?.card.done) return;
    if (lessonView?.card.tap) {
      lessonView.card.tap(id);
      return update();
    }
    if (at(2) || (at(6) && !lessonView?.card.measure) || at(7)) {
      s.course.hit = id;
      return update();
    }
    if (at(3, 2) && tool === "red")
      return toast(
        "Place black first so you can keep it still for the next two readings.",
      );
    if (
      !at(4, robotStep.fix) &&
      (!probeStep() || !["red", "black"].includes(tool))
    )
      return toast(
        probeStep()
          ? "Choose a probe by the meter first."
          : "Follow the step in the notebook.",
      );
    if (
      at(4, robotStep.fix) &&
      !moving &&
      tool !== "black" &&
      tool !== "red" &&
      id !== "E13"
    )
      return toast(
        "Find the blue plug that doesn’t share a strip with a black lead.",
      );
  }
  if (tool === "red" || tool === "black") return attach(tool, id);
  if (practice() && s.step === 0 && group(id) !== "T11")
    return toast("Find E11, the orange ring on the fifth row.");
  if (tool === "reveal" || (practice() && s.step === 0)) {
    if (!isHole(id)) return toast("Touch a numbered breadboard hole.");
    strip = group(id);
    if (practice() && s.step === 0 && strip === "T11") {
      s.step = 1;
      tool = "wire";
    }
    update();
    return;
  }
  if (moving && first) {
    if (id === moving) {
      clearTools();
      return update();
    }
    return place(first, id);
  }
  if (first) {
    if (first === id) {
      clearTools();
      return update();
    }
    return place(first, id);
  }
  const p = partAt(id);
  if (p) {
    if (tool)
      return toast("That contact is occupied. Pick a free hole on the strip.");
    if (practice()) return toast("Use the marked hole or a meter probe.");
    if (!allowEdit()) return;
    selected = p.id;
    moving = id;
    first = p.a === id ? p.b : p.a;
    update();
    return;
  }
  if (!allowEdit()) return;
  if (practice() && s.step !== 1)
    return toast("Follow the current practice step.");
  if (selectedPart()) clearTools();
  if (!tool) tool = "wire";
  first = id;
  strip = "";
  update();
}
function selectTool(k: string) {
  if (!allowEdit()) return;
  if (practice() && k !== "wire")
    return toast(
      "Use a jumper in practice. Choose resistors in the radio job.",
    );
  clearTools();
  tool = k;
  update();
}
function remove() {
  if (practice() || !selectedPart() || !allowEdit()) return;
  snapshot();
  const was = b.parts;
  b.parts = b.parts.filter((p) => p.id !== selected);
  stale(was);
  commit();
}
function probeStep() {
  return (
    !lessonView?.card.done &&
    (at(3, 2) ||
      at(3, 3) ||
      at(3, 4) ||
      at(3, 6) ||
      at(4, robotStep.test) ||
      at(4, robotStep.fix) ||
      at(5, 1) ||
      at(5, 3) ||
      at(5, 4) ||
      !!lessonView?.card.measure)
  );
}
async function restartWorkshop() {
  if (!store)
    return toast(
      "Storage is unavailable. Export your workshop before starting over.",
    );
  try {
    await write;
    const next = fresh();
    next.mute = s.mute;
    next.music = s.music;
    next.reduced = s.reduced;
    await setMany(
      [
        ["previousWorkshop", s],
        ["startedCourse02", true],
        ["workshop", next],
      ],
      store,
    );
    backup = s;
    s = next;
    dialog.close();
    changeJob("lesson");
  } catch {
    toast("Couldn’t back up this workshop. No progress was reset.");
  }
}
function action(act: string) {
  const [k, v] = act.split(":");
  const c = s.course,
    card = lessonView?.card;
  if (learning()) {
    if (["red", "black"].includes(k) && !probeStep())
      return toast("Follow the current lesson step.");
    if (
      ["C", "V", "A", "dial"].includes(k) &&
      ((!at(3, 1) && !at(5, 0) && !card?.meter) || card?.done)
    )
      return toast("The meter is set for this exercise.");
    if (
      k === "power" &&
      ((!at(4, robotStep.power) && !at(5, 0) && !card?.power && !b.trip) ||
        card?.done ||
        b.mode === "C")
    )
      return toast(
        at(5, 0)
          ? "Select V ⎓ before switching on."
          : "Power is set for this exercise.",
      );
  }
  switch (k) {
    case "graphics":
      return void graphics(v === "detailed");
    case "enter":
      expecting = false;
      $("welcome").hidden = true;
      roomSound();
      main.inert = false;
      document.querySelector("header")!.inert = false;
      layout();
      return;
    case "saveArt":
      return void packAction(true);
    case "removeArt":
      return void packAction(false);
    case "fresh":
      return modalShow(
        "Start from Lesson 1?",
        "<p>Your shelf and workbench will start empty. This workshop will replace the previous backup. You can restore it in Settings.</p>" +
          btn("close", "Cancel") +
          btn("confirmFresh", "Start fresh", "orange"),
      );
    case "confirmFresh":
      return void restartWorkshop();
    case "restore":
      if (!backup) return;
      prior = checked(structuredClone(backup));
      return modalShow(
        "Restore previous workshop?",
        "<p>Replace current progress with your backup of " +
          prior.done.length +
          " restored gadgets. Export first to keep both.</p>" +
          btn("export", "Export save") +
          btn("close", "Cancel") +
          btn("replace", "Restore", "orange"),
      );
    case "learnResistance":
      dialog.close();
      setupLesson(s, 6);
      s.course.step = 5;
      return changeJob("lesson");
    case "try":
      card?.act?.(v);
      if (v === "empty") {
        memory = live();
        beep(300);
      } else beep(460);
      rewired();
      break;
    case "knob": {
      const [name, to] = v.split("=");
      if (
        learning() &&
        (!card?.controls?.includes(act) || (card.done && !card.keepControls))
      )
        return;
      if (name === "start") {
        if (!b.power) return toast("Switch on the 5 V supply first.");
        begin();
      } else {
        b.knob[name] = Number(to);
        beep(Number(to) ? 520 : 380, 0.06);
      }
      break;
    }
    case "unplug":
      b.out = b.out === v ? "" : v;
      beep(b.out ? 320 : 480);
      break;
    case "start":
      if (!b.power) return toast("Switch on the 5 V supply first.");
      begin();
      break;
    case "empty":
      rest();
      beep(300);
      toast("The capacitor is empty.");
      break;
    case "holdChart":
      chart.hold(!chart.held);
      break;
    case "useMarks": {
      if (!b.power) return toast("Switch on, then hold the chart.");
      if (!chart.held)
        return toast(
          "Hold the chart, then drag A and B to the start of two flashes.",
        );
      const gap = chart.gap();
      const stray = chart.stray();
      if (stray) return toast(stray);
      b.sheet.period = gap;
      beep(700, 0.12);
      break;
    }
    case "twenty":
      if (!b.power) return toast("Switch on the 5 V supply first.");
      twenty = batch(b);
      b.sheet.batch = twenty.filter((ma) => ma >= 3 && ma <= 5).length;
      beep(b.sheet.batch === 20 ? 880 : 180, 0.25);
      break;
    case "checkKeys": {
      if (!b.power) return toast("Switch on the 5 V supply first.");
      const result = checkKeys(b, res);
      if (result === "repeat")
        return toast("Try another pair, then come back to this one.");
      beep(result === "right" ? 760 : 150, 0.2);
      break;
    }
    case "blame": {
      const n = Number(v);
      b.blame = b.blame.includes(n)
        ? b.blame.filter((x) => x !== n)
        : [...b.blame, n].slice(-2);
      break;
    }
    case "name": {
      const right = b.faults.every((f) => b.blame.includes(f));
      b.sheet.tries = (b.sheet.tries ?? 0) + 1;
      if (right) {
        b.sheet.named = 1;
        if (b.sheet.tries === 1) b.sheet.gold = 1;
      } else b.blame = [];
      beep(right ? 880 : 150, 0.25);
      break;
    }
    case "play": {
      if (!b.power) return toast("Switch on the 5 V supply first.");
      const why = works("jukebox", b);
      b.sheet.plays = why ? 0 : 1;
      beep(why ? 150 : 880, 0.25);
      if (why) toast(why);
      else $("toast").hidden = true;
      break;
    }
    case "lap": {
      if (!b.power) return toast("Switch on the 5 V supply first.");
      const { trip, pulses, speed } = lap(b);
      if (trip) {
        beep(150, 0.2);
        return toast(trip);
      }
      Object.assign(b.sheet, { pulses, speed });
      beep(proven("train", b) ? 880 : 420, 0.2);
      break;
    }
    case "again":
      haunted();
      return changeJob("jukebox");
    case "expect":
      b.sheet["e" + v] = b.sheet["e" + v] === 2 ? 1 : 2;
      delete b.sheet["r" + v];
      break;
    case "runTests":
      runTests();
      break;
    case "legs":
      showLegs = !showLegs;
      break;
    case "divide":
      return dividerCalc();
    case "flip": {
      const p = selectedPart();
      if (!p || !allowEdit()) return;
      snapshot();
      [p.a, p.b] = [p.b, p.a];
      twenty = [];
      b.sheet = {};
      commit();
      return;
    }
    case "page":
      if (chapters[Number(v)]) page = Number(v);
      break;
    case "finale":
      finale = !finale;
      if (finale)
        [523, 659, 784, 1047].forEach((hz, i) =>
          setTimeout(() => beep(hz, 0.4), i * 160),
        );
      break;
    case "lessons":
      return modalShow("Lessons", courseMenu(s));
    case "exitLesson":
      dialog.close();
      return changeJob(learning() ? c.back : s.job);
    case "restartLesson":
    case "resumeLesson":
    case "lesson":
      dialog.close();
      if (k !== "resumeLesson")
        setupLesson(s, k === "lesson" ? Number(v) : c.lesson);
      else if (!learning()) c.back = s.job;
      return changeJob("lesson");
    case "lead":
      if (!card?.plugs) return toast("Use the notebook to continue.");
      if (v === "positive") c.positive = !c.positive;
      else c.negative = !c.negative;
      beep(c.positive && c.negative ? 630 : 310);
      break;
    case "simulateShort":
      c.shorted = true;
      beep(95, 0.3);
      break;
    case "guessLesson":
      c.guess = v;
      card?.selectOption?.(v);
      break;
    case "lessonHint":
      b.hint = (b.hint + 1) % 4;
      break;
    case "resistance": {
      card?.selectOhms?.(Number(v));
      rewired();
      beep();
      break;
    }
    case "showLesson":
      if (!card) return;
      clearTools();
      if (at(15) && card.chart) begin();
      demonstrate(s, card, memory);
      rewired();
      c.shown = !card.controls?.includes("showLesson");
      beep();
      break;
    case "advance":
      if (!lessonView?.card.done) return;
      $("note").scrollTop = 0;
      return changeJob(advanceLesson(s, lessonView.last));
    case "rewind":
      rewindLesson(s);
      $("note").scrollTop = 0;
      return changeJob("lesson");
    case "shop":
      if (!s.shelf) workshop();
      return;
    case "bench":
      if (s.shelf) workshop();
      else if (learning()) return changeJob(c.back);
      return;
    case "collapse":
      s.collapsed = !s.collapsed;
      break;
    case "settings":
      return settings();
    case "close":
      dialog.close();
      return;
    case "dictionary":
    case "define":
      return dictionary(
        dialog,
        s.course,
        titles,
        k === "define" ? terms[Number(v)] : undefined,
      );
    case "help":
      return modalShow(
        "Bench guide",
        "<p>With power off, tap a part and two holes, or drag between holes. Start or end a jumper on the terminals above the board to connect power or the LED.</p><p>Tap a plug to move its end, or tap the wire center to select it. Return a part to its bin or undo. As you drag, the magnifier shows the hole under your finger.</p><p>Drag a probe to a contact, or tap the probe and then the contact. Drag its grip to move it. Under Return probes, tap Black, Red or Both to put the leads away. Use continuity with power off. For voltage, switch on and put one probe at each end of a part. The meter reads red minus black.</p><p>For current, lift one end of a lead and bridge the gap with the probes on mA.</p>",
      );
    case "music":
      if (v === "off" || v === "soft" || v === "full") {
        s.music = v;
        roomSound();
        graphicsStatus();
        save();
      }
      return;
    case "sound":
      s.mute = !s.mute;
      if (!s.mute) {
        unlockAudio();
        beep();
      }
      if (dialog.open) settingsSwitches();
      break;
    case "motion":
      s.reduced = !s.reduced;
      if (s.reduced)
        $("bench")
          .getAnimations()
          .forEach((a) => a.cancel());
      settingsSwitches();
      break;
    case "updates":
      void checkUpdates();
      return;
    case "reloadBuild":
      void write.then(() => {
        if (saved !== "Saved locally") {
          $("release").textContent =
            "Export your progress before reloading. This session couldn’t be saved.";
        } else if (nextBuild) reloadBuild(nextBuild);
      });
      return;
    case "download":
      void downloadOffline();
      return;
    case "verify":
      void checkOffline();
      return;
    case "evict":
      if (confirm("Remove offline files? Your saved workshop stays here."))
        void removeOffline();
      return;
    case "import":
      $("file").click();
      return;
    case "export": {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([JSON.stringify(s)], { type: "application/json" }),
      );
      link.download = "little-fixes.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      return;
    }
    case "replace":
      if (prior) {
        s = prior;
        prior = undefined;
        b = s.boards[s.job];
        page = chapterOf(currentProject());
        finale = false;
        memory = live();
        rest();
        undo = [];
        clearTools();
        dialog.close();
        toast("Workshop restored.");
        update();
        stage?.glide(s.shelf, true);
        return;
      }
      break;
    case "hint":
      b.hint = (b.hint + 1) % 4;
      break;
    case "diagram":
      showDiagram = !showDiagram;
      break;
    case "guess":
      b.guess = v;
      break;
    case "calc":
      if (!v) return calc();
      else {
        const el = $<HTMLInputElement>("ohms");
        el.value = v;
        el.dispatchEvent(new Event("input"));
        return;
      }
    case "undo":
      if (b.power) return toast("Switch off before undoing wiring.");
      if (!undo.length) return toast("No wiring changes to undo.");
      twenty = [];
      const { blame, sheet, guess, hint } = b;
      b = s.boards[s.job] = undo.pop()!;
      // Undo takes back wiring, not guesses about the haunting or planned tests.
      Object.assign(b, { blame, guess, hint });
      for (const key of new Set([
        ...Object.keys(b.sheet),
        ...Object.keys(sheet),
      ])) {
        if (!kept.test(key) || b.sheet[key] === sheet[key]) continue;
        if (key in sheet) b.sheet[key] = sheet[key];
        else delete b.sheet[key];
        // A new expectation needs a new test.
        delete b.sheet[key.replace(/^e/, "r")];
      }
      commit();
      return;
    case "skip":
      return skip();
    case "finishPractice":
      return finishPractice();
    case "replay":
      dialog.close();
      return replay();
    case "reset":
      if (confirm("Reset this circuit? Other work will stay saved.")) {
        s.boards[s.job] = free()
          ? structuredClone(s.boards[kind(s.job) as Project])
          : s.job === "jukebox"
            ? haunted()
            : board(s.job);
        changeJob(s.job);
      }
      return;
    case "job":
      return changeJob(v as Job);
    case "back":
      if (s.done.includes("radio")) return workshop();
      return changeJob(s.done.includes("robot") ? "radio" : "robot");
    case "stamp": {
      if (!pass() || !isProject(s.job)) return;
      const j = s.job;
      if (b.sheet.gold) b.sheet.earned = 1;
      if (!s.done.includes(j)) s.done.push(j);
      s.boards[(j + "Lab") as Job] = structuredClone(b);
      beep(640);
      changeJob(j === "robot" ? "radio" : `${j}Lab`);
      workshop();
      if (j === "watch" || j === projects.at(-1)) {
        page = chapterOf(j);
        action("finale");
      }
      return;
    }
    case "power":
      return togglePower();
    case "part":
      return selectTool(v);
    case "C":
    case "V":
    case "A":
    case "dial":
      if (b.trip.startsWith("Fuse")) b.trip = "";
      b.mode =
        k !== "dial"
          ? k
          : b.mode === "C"
            ? "V"
            : b.mode === "V" && amps()
              ? "A"
              : "C";
      beep();
      break;
    case "return": {
      if (drag) return;
      if (v === "black" || v === "both") b.black = "";
      if (v === "red" || v === "both") b.red = "";
      if (
        learning() &&
        (c.hit === "red" || c.hit === "black" || c.hit === "steady")
      )
        c.hit = "";
      slow = undefined;
      clearTools();
      break;
    }
    case "red":
    case "black": {
      const was = tool;
      clearTools();
      if (was === k && b[k]) b[k] = "";
      else tool = k;
      break;
    }
    case "remove":
      return remove();
    case "cancel":
      clearTools();
      break;
    case "reveal": {
      const on = strip || tool === "reveal";
      clearTools();
      if (!on) tool = "reveal";
      break;
    }
    case "branch":
    case "swap": {
      if (b.power) return toast("Switch off before changing the circuit.");
      if (k === "branch") b.branch = !b.branch;
      else b.reverse = !b.reverse;
      b.parts = example(b.reverse, b.branch);
      b.red = b.black = "";
      clearTools();
      break;
    }
    case "log":
      if (b.power) {
        const mid = res.voltage(b.reverse ? "D11" : "D7", "-");
        b.readings[Number(b.reverse) + 2 * Number(b.branch)] =
          (mid ?? 0).toFixed(2) + " V / " + res.ledMA.toFixed(2) + " mA";
      }
      break;
    default:
      return;
  }
  update();
}

/** A freshly haunted jukebox. A gold stamp, once earned, stays earned. */
function haunted() {
  const { faults, sheet } = s.boards.jukebox,
    next = board("jukebox", haunt(faults));
  if (sheet.earned) next.sheet.earned = 1;
  return (s.boards.jukebox = next);
}
/** A lesson changed the board itself. */
function rewired() {
  memory.noise = {};
  b.trip = "";
}
function runTests() {
  if (!b.power) return toast("Switch on the 5 V supply first.");
  let wrong = "";
  for (const c of spec) {
    const key = `${c.light}${c.set}`,
      want = b.sheet["e" + key] === 2,
      saw = watchTest(b, c),
      right = saw === (want ? "flash" : "dark");
    b.sheet["r" + key] = right && want === c.flash ? 1 : 0;
    const when = `${["Bright", "Evening", "Dark"][c.light]}, watch ${c.set ? "set" : "off"}`;
    if (want !== c.flash)
      wrong ||= `Read the ticket again. ${when} asks for the wrong thing.`;
    else if (!right)
      wrong ||= `${when}: ${{ undecided: "an input is undecided or half on.", dark: "the lamp stayed dark.", flash: "the lamp flashed.", wrong: "the lamp didn’t rest or flash as asked." }[saw] ?? saw}`;
  }
  beep(wrong ? 150 : 880, 0.25);
  if (wrong) toast(wrong);
  else $("toast").hidden = true;
}
function nearest(q: XY) {
  const p = local(q);
  let best = "",
    d = Infinity;
  const hidden = [5, 10, 11, 19].some((l) => at(l));
  for (const id of contacts) {
    const v = points[id];
    if (
      !isHole(id) &&
      (at(2) || at(3) || (hidden && ["anode", "cathode"].includes(id)))
    )
      continue;
    const len = dist(v, p);
    if (len < d && len < (isHole(id) ? 1.82 : 3.1)) {
      d = len;
      best = id;
    }
  }
  return best;
}
function magnify(q: XY, id: string, bad: boolean) {
  const el = $("glass");
  if (!id) {
    el.hidden = true;
    return;
  }
  const p = points[id];
  el.hidden = false;
  el.className = bad ? "bad" : "";
  const margin = detailed ? 78 : 62;
  el.style.left = Math.min(innerWidth - margin, Math.max(q.x, margin)) + "px";
  el.style.top = (q.y > 180 ? q.y - (detailed ? 172 : 145) : q.y + 35) + "px";
  let body = '<rect width="96" height="72" fill="#fff9e7" rx="5"/>';
  for (const h of contacts) {
    const a = points[h];
    if (dist(p, a) < 6) {
      const x = 48 + (a.x - p.x) * 10,
        y = 36 + (a.y - p.y) * 10;
      body +=
        '<rect x="' +
        (x - 6) +
        '" y="' +
        (y - 6) +
        '" width="12" height="12" rx="2" fill="' +
        (partAt(h) ? "#dd7730" : "#25413a") +
        '"/>';
    }
  }
  el.innerHTML =
    '<svg viewBox="0 0 96 72">' +
    body +
    (bad
      ? '<path d="M35 23L61 49M61 23L35 49" stroke="#ed4519" stroke-width="6"/>'
      : '<circle cx="48" cy="36" r="12" fill="none" stroke="#0d916e" stroke-width="4"/>') +
    "</svg>" +
    nameOf(id) +
    (bad ? " ×" : "");
}
// Leave taps and the metal tip available for selecting contacts underneath.
function gripAt(q: XY): Probe | undefined {
  if (learning() && !probeStep()) return;
  let best = 19,
    found: Probe | undefined;
  for (const id of ["black", "red"] as const) {
    if (!b[id]) continue;
    const a = screen(points[b[id]]);
    const tail = stage ? stage.probeTail(id) : { x: a.x + 59, y: a.y + 65 };
    if (!tail) continue;
    const dx = tail.x - a.x,
      dy = tail.y - a.y;
    const t = Math.max(
      0.36,
      Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy)),
    );
    const gap = dist(q, { x: a.x + t * dx, y: a.y + t * dy });
    if (gap < best) {
      found = id;
      best = gap;
    }
  }
  return found;
}
function carryProbe(id: Probe, tip: XY, snapped: boolean) {
  let shape = "";
  if (stage) stage.dragProbe(id, tip);
  else {
    document.querySelector(`[data-probe="${id}"]`)?.classList.add("latched");
    $("leads")
      .querySelectorAll<SVGGElement>(`[data-lead="${id}"]`)
      .forEach((g) => (g.style.visibility = "hidden"));
    shape = simpleLead(id, tip);
  }
  $("floating").innerHTML =
    `<svg width="100%" height="100%">${shape}<circle cx="${tip.x}" cy="${tip.y}" r="${snapped ? 13 : 7}" stroke="${snapped ? "#39edc0" : "white"}" fill="none" stroke-width="3"/></svg>`;
}
type Drag = {
  start: XY;
  origin: string;
  bin: string;
  probe?: Probe;
  grip?: Probe;
  part?: Part;
  bend?: number;
  drag: boolean;
};
let drag: Drag | undefined;
const fingers = new Set<number>();
const xy = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
function resetDrag(cancel = true) {
  if (cancel && drag?.part && drag.drag && drag.bend != null) {
    drag.part.bend = drag.bend;
    draw();
  }
  if (drag?.probe && drag.drag) {
    if (stage) stage.dragProbe(drag.probe);
    else draw();
  }
  const lifted = drag?.probe && drag.drag;
  drag = undefined;
  if (lifted) refreshMeter();
  $("glass").hidden = true;
  $("floating").innerHTML = "";
}
function matchMid(q: XY) {
  return b.parts.find((p) => dist(midpoint(p), local(q)) < 1.25);
}
document.addEventListener("pointerdown", (e) => {
  unlockAudio();
  roomSound();
  const el = e.target as HTMLElement;
  if (
    s.shelf ||
    dialog.open ||
    e.button !== 0 ||
    !el.closest("#space,[data-bin],[data-probe]")
  )
    return;
  const q = xy(e);
  fingers.add(e.pointerId);
  // Cancel a multi-touch drag without moving the board or placing a part.
  if (fingers.size > 1) return resetDrag();
  const btn = el.closest<HTMLElement>("[data-bin],[data-probe]");
  if (btn?.dataset.probe) {
    if (learning() && !probeStep()) {
      fingers.delete(e.pointerId);
      return;
    }
    btn.setPointerCapture(e.pointerId);
  }
  const part =
    !btn && !tool && !learning() && !practice() && !compare()
      ? matchMid(q)
      : undefined;
  drag = {
    start: q,
    origin:
      btn || part
        ? ""
        : (at(6, 2) || at(7, 1)) && matchMid(q)?.ohms
          ? "D2"
          : nearest(q),
    bin: btn?.dataset.bin || "",
    probe: btn?.dataset.probe as Probe | undefined,
    grip: btn ? undefined : gripAt(q),
    part,
    bend: part?.bend || 0,
    drag: false,
  };
  if (!btn) {
    e.preventDefault();
    $("space").setPointerCapture(e.pointerId);
    if (drag.origin && !drag.part && e.pointerType === "touch")
      magnify(q, drag.origin, false);
  }
});
function preview(q: XY, id: string) {
  if (!drag) return;
  const d = drag;
  if (d.probe) {
    magnify(q, id, false);
    carryProbe(d.probe, id ? screen(points[id]) : q, !!id);
    return;
  }
  if (d.part?.kind === "wire" && !b.power) {
    const a = points[d.part.a],
      z = points[d.part.b],
      v = local(q);
    d.part.bend = Math.max(
      -12,
      Math.min(
        12,
        ((a.y - z.y) * (v.x - a.x) + (z.x - a.x) * (v.y - a.y)) / dist(a, z),
      ),
    );
    draw();
    return;
  }
  const p = partAt(d.origin),
    test =
      d.probe ||
      tool === "black" ||
      tool === "red" ||
      tool === "reveal" ||
      (practice() && s.step === 0);
  const other =
    !tool && p && !first ? (p.a === d.origin ? p.b : p.a) : first || d.origin;
  const ignore = p && !tool ? p : selectedPart();
  const invalid =
    !test &&
    !!id &&
    (b.power ||
      (other
        ? !!fits(
            b.parts.filter((t) => t !== ignore),
            other,
            id,
            body(d.bin || tool, ignore),
            cast(),
          )
        : !!partAt(id)));
  magnify(q, id, invalid);
  const a = other && !test && points[other] ? screen(points[other]) : d.start,
    z = id ? screen(points[id]) : q;
  $("floating").innerHTML =
    `<svg width="100%" height="100%"><path d="M${a.x},${a.y} Q${(a.x + z.x) / 2},${(a.y + z.y) / 2 - 18} ${z.x},${z.y}" stroke="${invalid ? "#fa7037" : "#39cded"}" stroke-width="6" fill="none" stroke-dasharray="8 4"/><circle cx="${z.x}" cy="${z.y}" r="10" stroke="white" fill="none" stroke-width="3"/></svg>`;
}
document.addEventListener("pointermove", (e) => {
  if (!fingers.has(e.pointerId)) {
    if (
      e.pointerType === "mouse" &&
      !drag &&
      !dialog.open &&
      !s.shelf &&
      detailed
    ) {
      const over = (e.target as Element).closest("#space");
      const id = over ? nearest(xy(e)) : "";
      const selected = tool === "red" || tool === "black" || tool === "reveal";
      if (id && (tool || first || moving)) {
        const blocked =
          !selected &&
          (b.power ||
            (first
              ? !!fits(
                  b.parts.filter((p) => p !== selectedPart()),
                  first,
                  id,
                  body(tool, selectedPart()),
                  cast(),
                )
              : !!partAt(id)));
        magnify(xy(e), id, blocked);
      } else $("glass").hidden = true;
    }
    return;
  }
  const q = xy(e);
  if (!drag || (!drag.drag && dist(drag.start, q) < 6)) return;
  if (drag.grip) {
    drag.probe = drag.grip;
    drag.part = undefined;
    drag.origin = "";
  }
  const lifted = drag.probe && !drag.drag;
  drag.drag = true;
  if (lifted) refreshMeter();
  preview(q, nearest(q));
});
let suppressClick = false;
document.addEventListener("pointerup", (e) => {
  if (!fingers.delete(e.pointerId) || !drag) return;
  const d = drag,
    q = xy(e),
    id = nearest(q);
  resetDrag(false);
  if (!d.drag) {
    if (d.probe || d.bin) return;
    if (d.part && allowEdit()) {
      clearTools();
      selected = d.part.id;
      return update();
    }
    if (d.origin) contact(d.origin);
    else {
      clearTools();
      update();
    }
    return;
  }
  suppressClick = true;
  setTimeout(() => (suppressClick = false), 0);
  const p = partAt(d.origin);
  if (
    (d.part || p) &&
    !tool &&
    !practice() &&
    !compare() &&
    document.elementFromPoint(q.x, q.y)?.closest("#rack")
  ) {
    selected = (d.part || p)!.id;
    return remove();
  }
  if (d.part) {
    if (d.bend !== d.part.bend && d.part.kind === "wire" && !b.power) {
      const temp = d.part.bend;
      d.part.bend = d.bend;
      snapshot();
      d.part.bend = temp;
      update();
    }
    return;
  }
  if (!id) {
    return;
  }
  if (d.bin && !allowEdit()) return;
  if (d.probe && learning() && !probeStep()) return;
  if (d.probe || d.bin) {
    clearTools();
    tool = d.probe || d.bin;
    contact(id);
    return;
  }
  if (
    tool === "black" ||
    tool === "red" ||
    tool === "reveal" ||
    (practice() && s.step === 0) ||
    first
  ) {
    contact(id);
    return;
  }
  if (learning() && !at(4, robotStep.fix)) return contact(id);
  if (!d.origin) return;
  if (p && !tool && !practice() && allowEdit()) {
    selected = p.id;
    moving = d.origin;
    first = p.a === moving ? p.b : p.a;
    place(first, id);
    if (moving) update();
    return;
  }
  place(d.origin, id);
});
document.addEventListener("pointercancel", (e) => {
  if (fingers.delete(e.pointerId)) resetDrag();
});
document.addEventListener("click", (e) => {
  if (suppressClick) return;
  const el = (e.target as Element).closest<HTMLElement>("[data-act]");
  if (el) {
    unlockAudio();
    action(el.dataset.act!);
    roomSound();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dialog.open) {
    clearTools();
    update();
  }
});
$<HTMLInputElement>("file").onchange = async (e) => {
  const input = e.target as HTMLInputElement,
    file = input.files?.[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 1500000)
      throw Error("This file is too large for a workshop.");
    prior = checked(JSON.parse(await file.text()));
    const summary = (v: State) =>
      v.done.length +
      " restored · " +
      v.job +
      " · " +
      v.boards[v.job].parts.length +
      " parts";
    modalShow(
      "Replace this workshop?",
      `<p>Current · ${summary(s)}</p><p>Incoming · ${summary(prior)}</p><p>This replaces all progress and settings on this device.</p><div class="row">${btn("export", "Back up current")}${btn("close", "Cancel")}${btn("replace", "Replace workshop", "orange")}</div>`,
    );
  } catch (err) {
    prior = undefined;
    modalShow(
      "Couldn’t import",
      "<p>" +
        escape((err as Error).message) +
        "</p>" +
        btn("settings", "Back to settings", "soft"),
    );
  }
};
async function start() {
  if (startDetailed) {
    art = openDetailed();
    art.catch(() => {});
  }
  $("artLoading").innerHTML = "<span>Detailed</span>" + artBar();
  let returning = false;
  if (previewBuild) s.job = "robot";
  $("loading").textContent = "Reading your workshop…";
  try {
    store = createStore(workspace, "states");
    let recovery: string | null = null;
    try {
      recovery = localStorage.getItem(pendingKey);
    } catch {}
    const prior = recovery
      ? JSON.parse(recovery)
      : await get("workshop", store);
    if (prior) {
      s = checked(prior);
      returning = true;
    } else s.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    backup = await get("previousWorkshop", store);
    if (location.pathname.endsWith("/start.html")) {
      if (!(await get("startedCourse02", store))) {
        if (prior) backup = s;
        const next = fresh();
        next.reduced = s.reduced;
        next.mute = s.mute;
        next.music = s.music;
        await setMany(
          [
            ["previousWorkshop", backup],
            ["startedCourse02", true],
            ["workshop", next],
          ],
          store,
        );
        s = next;
        try {
          localStorage.removeItem(pendingKey);
        } catch {}
      }
      // Keep this launch path on reload even if an older offline worker still owns the root.
    }
  } catch {
    saved = "Session only";
    store = undefined;
    toast("Could not read the workshop. Export changes before closing.");
  }
  b = s.boards[s.job];
  rest();
  showDiagram = !sheeted();
  page = chapterOf(currentProject());
  $("loading").textContent = "Preparing the 3D bench…";
  const canvas = $<HTMLCanvasElement>("scene");
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    modalShow(
      "Graphics paused",
      "<p>The browser lost its 3D context. Reload your saved bench to continue.</p>" +
        btn("export", "Export save") +
        '<button onclick="location.reload()">Reload</button>',
    );
  });
  await document.fonts.ready;
  initialized = true;
  update(false);
  if (previewBuild) {
    const welcome = $("welcome");
    welcome.innerHTML =
      ib("settings", "Settings", "Settings") +
      '<div class="startCard"><svg viewBox="0 0 146 28" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width="3"><circle cx="7" cy="14" r="5"/><circle cx="139" cy="14" r="5"/><path d="M12 14H44l6 -10 12 20 12 -20 12 20 11 -20 6 10H134"/></g></svg><h1>Little Fixes</h1>' +
      btn("enter", returning ? "Continue" : "Start robot repair") +
      graphicsSwitch() +
      "<small>Playtest · Saved separately from your workshop</small></div>";
    welcome.hidden = false;
    main.inert = true;
    document.querySelector("header")!.inert = true;
    void refreshPack();
  }
  if (startDetailed) {
    const opening = graphics(true, false);
    if (!previewBuild) {
      $("loading").textContent = "Loading Detailed graphics…";
      const wait = $("wait");
      wait.innerHTML = artBar() + btn("startSimple", "Start in Simple");
      wait.hidden = false;
      artProgress();
      const play = new Promise<void>((done) => {
        wait.querySelector("button")!.onclick = () => done();
      });
      await Promise.race([opening, play]);
      simpleMeanwhile();
      wait.remove();
    }
  }
  $("boot").hidden = true;
  graphicsStatus();
  if (location.hash === "#calculate") {
    history.replaceState(null, "", location.pathname + location.search);
    if (!at(6, 5) || s.shelf)
      modalShow(
        "Choose a resistor",
        "<p>Jump to Lesson 6, step 6 to calculate a resistance from a target current. This replaces the current lesson step. Your repairs and completed lessons stay saved.</p>" +
          btn("learnResistance", "Start the calculation", "orange wide") +
          btn("close", "Keep my place", "under wide"),
      );
  }
  initOffline((m, r, loading) => {
    offline = m;
    ready = r;
    busy = loading;
    offlineStatus();
    graphicsStatus();
    if (!busy && dialog.open && dialog.classList.contains("settings")) {
      if (!packBusy) packMessage = "";
      void refreshPack();
    }
  }, onUpdate);
  window.addEventListener("resize", () => {
    cancelAnimationFrame(anim);
    anim = requestAnimationFrame(layout);
  });
}
start().catch((e) => {
  console.error(e);
  $("loading").textContent =
    "Could not start the 3D bench. " +
    e.message +
    " Try reopening in Safari with WebGL enabled.";
  $("retry").hidden = false;
});
