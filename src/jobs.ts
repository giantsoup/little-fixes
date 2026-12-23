import type { Device, Part, Rig } from "./circuit";
import { type Kind } from "./cast";

/** The repairs in the order they arrive, with the lesson each one asks for first. */
export const projects = [
  "robot",
  "radio",
  "owl",
  "lantern",
  "music",
  "torch",
  "badge",
  "moth",
  "clock",
  "alarm",
  "lighthouse",
  "jar",
  "doorbell",
  "jukebox",
  "watch",
  "dancer",
  "train",
  "curtain",
] as const;
export type Project = (typeof projects)[number];
export const isProject = (k: string): k is Project =>
  (projects as readonly string[]).includes(k);
export const names: Record<Project, string> = {
  robot: "the robot",
  radio: "the radio",
  owl: "the owl",
  lantern: "the lantern",
  music: "the music box",
  torch: "the torch",
  badge: "the badges",
  moth: "the moth",
  clock: "the clock",
  alarm: "the alarm clock",
  lighthouse: "the lighthouse",
  jar: "the cookie jar",
  doorbell: "the doorbell",
  jukebox: "the jukebox",
  watch: "the night watch",
  dancer: "the dancer",
  train: "the train",
  curtain: "the curtain",
};
/** The lesson that unlocks a project. The robot and radio are open from the start. */
export const lessonFor = (k: Project) =>
  projects.indexOf(k) > 1 ? projects.indexOf(k) + 6 : 0;
export const projectAfter = (lesson: number) =>
  lesson > 7 ? projects[lesson - 6] : undefined;

export const chapters: { name: string; items: Project[] }[] = [
  { name: "First repairs", items: ["robot", "radio"] },
  { name: "Measure everything", items: ["owl", "lantern", "music"] },
  { name: "Expect the worst", items: ["torch", "badge", "moth", "clock"] },
  { name: "Time and logic", items: ["alarm", "lighthouse", "jar", "doorbell"] },
  { name: "On your own", items: ["jukebox", "watch"] },
  { name: "Things that move", items: ["dancer", "train", "curtain"] },
];
export const chapterOf = (k: string) =>
  Math.max(
    0,
    chapters.findIndex((c) => (c.items as string[]).includes(k)),
  );

/** What each bin holds: a jumper, a resistor by its ohms, a diode, or a capacitor by its µF. */
export const bins: Record<Kind, string[]> = {
  practice: ["wire", "330", "680", "1000"],
  pair: ["wire", "330", "470", "680", "1000"],
  robot: ["wire", "330", "680", "1000"],
  radio: ["wire", "330", "680", "1000"],
  owl: ["wire", "330", "470", "680", "1000"],
  lantern: ["wire", "330", "680", "1000"],
  music: ["wire", "330", "680", "1000", "2200", "3300", "6800"],
  torch: ["wire", "330", "470", "680", "diode"],
  badge: ["wire", "680", "820", "1000"],
  moth: ["wire", "1000", "10000", "100000"],
  clock: ["wire", "680", "1000", "2200", "10000"],
  alarm: ["wire", "10000", "47000", "100000", "c10", "c100", "c470"],
  lighthouse: ["wire", "680", "10000", "68000", "c1", "c10"],
  jar: ["wire", "680", "10000"],
  doorbell: ["wire", "680", "10000"],
  jukebox: ["wire", "680", "10000", "68000", "c10"],
  watch: ["wire", "1000", "10000", "22000", "100000"],
  dancer: ["wire", "1000", "10000", "diode"],
  train: ["wire", "1000", "10000", "22000", "68000", "c1", "c10", "diode"],
  curtain: ["wire", "1000", "2200", "10000"],
  winch: ["wire"],
};
/** Turns a bin's name into the part it holds. */
export const fromBin = (tool: string) =>
  tool === "diode"
    ? ({ kind: "diode" } as const)
    : tool[0] === "c"
      ? ({ kind: "cap", uf: Number(tool.slice(1)) } as const)
      : Number(tool)
        ? ({ kind: "resistor", ohms: Number(tool) } as const)
        : ({ kind: "wire" } as const);
export const binOf = (p: Part) =>
  p.kind === "cap"
    ? "c" + p.uf
    : p.kind === "resistor"
      ? String(p.ohms)
      : p.kind;

/** Resistor colors for each digit. The third band counts the zeros. */
const digits = [
  0x242124, 0x733924, 0xd02514, 0xf47720, 0xf0c52c, 0x2f9447, 0x1257be,
  0x7d4bb0, 0x717989, 0xf4f1e6,
];
export function bands(ohms: number) {
  const zeros = Math.floor(Math.log10(ohms)) - 1,
    two = Math.round(ohms / 10 ** zeros);
  return [Math.floor(two / 10), two % 10, zeros].map((d) => digits[d]);
}
export const edge = (
  id: string,
  a: string,
  b: string,
  ohms?: number,
  bend = 0,
): Part => ({ id, a, b, kind: ohms ? "resistor" : "wire", ohms, bend });
export const cap = (id: string, a: string, b: string, uf: number): Part => ({
  id,
  a,
  b,
  kind: "cap",
  uf,
  bend: 0,
});
export const diode = (id: string, a: string, b: string): Part => ({
  id,
  a,
  b,
  kind: "diode",
  bend: 0,
});

/** Bigger circuits use a board with a power rail along each long edge. */
export const railed = (k: Kind) =>
  [
    "lighthouse",
    "jar",
    "doorbell",
    "jukebox",
    "watch",
    "train",
    "curtain",
    "winch",
  ].includes(k);

/** A chip or transistor already seated in the board. */
export type Fixture =
  | { kind: "chip"; id: string; label: string; at: number; pins: 8 | 14 }
  /** Its holes run collector, base, emitter. A PNP switches the +5 V side. */
  | {
      kind: "transistor";
      id: string;
      holes: [string, string, string];
      pnp?: boolean;
    };
/** Pins run left to right along row F, then right to left along row E. */
export const pin = (f: Fixture, n: number) =>
  f.kind === "chip"
    ? n <= f.pins / 2
      ? "F" + (f.at + n - 1)
      : "E" + (f.at + f.pins - n)
    : f.holes[n - 1];
const chip = (
  id: string,
  label: string,
  at: number,
  pins: 8 | 14,
): Fixture => ({
  kind: "chip",
  id,
  label,
  at,
  pins,
});
export const fixtures: Partial<Record<Kind, Fixture[]>> = {
  clock: [{ kind: "transistor", id: "q", holes: ["C9", "C10", "C11"] }],
  lighthouse: [chip("beat", "555", 6, 8)],
  jar: [chip("and", "AND", 5, 14)],
  doorbell: [chip("nor", "NOR", 5, 14)],
  jukebox: [chip("beat", "555", 4, 8), chip("and", "AND", 11, 14)],
  watch: [
    chip("and", "AND", 1, 14),
    chip("beat", "555", 9, 8),
    { kind: "transistor", id: "q", holes: ["C14", "C15", "C16"] },
  ],
  dancer: [{ kind: "transistor", id: "q", holes: ["C9", "C10", "C11"] }],
  train: [
    chip("beat", "555", 4, 8),
    { kind: "transistor", id: "q", holes: ["C13", "C14", "C15"] },
  ],
  // One transistor in each corner, with the emitters on the outside.
  curtain: [
    { kind: "transistor", id: "tl", holes: ["C5", "C4", "C3"], pnp: true },
    { kind: "transistor", id: "tr", holes: ["C13", "C14", "C15"], pnp: true },
    { kind: "transistor", id: "bl", holes: ["H5", "H4", "H3"] },
    { kind: "transistor", id: "br", holes: ["H13", "H14", "H15"] },
  ],
};
/** Holes the seated parts already fill. */
export const seated = (k: Kind) =>
  (fixtures[k] ?? []).flatMap((f) =>
    f.kind === "chip"
      ? Array.from({ length: f.pins }, (_, i) => pin(f, i + 1))
      : f.holes,
  );

/** The electrical side of a seated part. */
function wake(f: Fixture): Device[] {
  const p = (n: number) => pin(f, n);
  if (f.kind === "transistor")
    return [
      { kind: f.pnp ? "pnp" : "npn", id: f.id, c: p(1), b: p(2), e: p(3) },
    ];
  if (f.label === "555")
    return [
      {
        kind: "timer",
        id: f.id,
        gnd: p(1),
        trigger: p(2),
        out: p(3),
        reset: p(4),
        threshold: p(6),
        discharge: p(7),
        vcc: p(8),
      },
    ];
  const power = { vcc: p(14), gnd: p(7) };
  const gate = (
    n: string,
    op: "and" | "nor",
    a: number,
    b: number,
    out: number,
  ): Device => ({
    kind: "gate",
    op,
    id: f.id + n,
    in: [p(a), p(b)],
    out: p(out),
    ...power,
  });
  return f.label === "AND"
    ? [gate("", "and", 1, 2, 3), gate("2", "and", 4, 5, 6)]
    : // The second gate settles first, so two gates in a ring wake up unlit.
      [gate("2", "nor", 5, 6, 4), gate("", "nor", 2, 3, 1)];
}

/** The light sensor's resistance with the blind open, half shut and shut. */
export const lightOhms = [1000, 5000, 100000];
export const lampOhms = 120;
/** Every motor in the shop has the same winding. */
export const motorOhms = 100;
export type Knobs = Record<string, number>;
type Setup = { out: string; knob: Knobs };

/** Everything the gadget and the test bench add to the player's own wiring. */
export function rigFor(k: Kind, { out, knob }: Setup): Rig {
  const led = (
    id: string,
    a: string,
    b: string,
    volts: number,
    back?: number,
  ): Device => ({
    kind: "led",
    id,
    a,
    b,
    volts,
    back,
  });
  const load = (id: string, a: string, b: string, ohms: number): Device => ({
    kind: "load",
    id,
    a,
    b,
    ohms,
  });
  const press = (id: string): Device[] =>
    knob[id] ? [load("press-" + id, "+", id, 1)] : [];
  const signal = (id: string, on: number): Device => ({
    kind: "source",
    id,
    a: id,
    volts: on ? 5 : 0,
    max: 20,
  });
  const motor: Device = {
    kind: "coil",
    id: "motor",
    a: "motorA",
    b: "motorK",
    ohms: motorOhms,
    henries: 0.1,
  };
  // This one carries its own diodes, so it never kicks.
  const winch = load("motor", "motorL", "motorR", motorOhms);
  const plain = [led("led", "anode", "cathode", 2)];
  const own: Device[] = {
    practice: () => plain,
    robot: () => plain,
    radio: () => plain,
    lantern: () => plain,
    badge: () => plain,
    lighthouse: () => plain,
    pair: () => eyes(),
    owl: () => eyes(),
    music: () => [load("box", "boxA", "boxK", 10000)],
    torch: () => [led("led", "anode", "cathode", 2, 4)],
    moth: () => [
      load("sensor", "sensorA", "sensorK", lightOhms[knob.light ?? 0]),
    ],
    clock: () => [
      signal("signal", knob.signal),
      load("lamp", "lampA", "lampK", lampOhms),
    ],
    alarm: () => (knob.start ? [signal("start", 1)] : []),
    jar: () => [
      ...press("keyA"),
      ...press("keyB"),
      load("latch", "latch", "-", 1000),
    ],
    doorbell: () => [
      ...press("bell"),
      ...press("clear"),
      load("light", "light", "-", 1000),
    ],
    jukebox: () => [...plain, ...press("coin")],
    watch: () => [
      load("sensor", "sensor", "-", lightOhms[knob.light ?? 0]),
      ...press("set"),
      load("lamp", "+", "lampK", lampOhms),
    ],
    dancer: () => [signal("turn", knob.turn), motor],
    train: () => [motor],
    curtain: () => [...press("close"), ...press("open"), winch],
    winch: () => [winch],
  }[k]();
  function eyes() {
    return [
      led("amber", "amberA", "amberK", 2),
      led("blue", "blueA", "blueK", 3),
    ];
  }
  return {
    devices: [
      ...own.filter((d) => d.id !== out),
      ...(fixtures[k] ?? []).flatMap(wake),
    ],
    volts: 5 + 0.25 * (knob.supply ?? 0),
    reverse: !!knob.reverse,
  };
}
/** Real resistors sit a little above or below their marked value. */
export const drifted = (parts: Part[], drift = 0) =>
  drift
    ? parts.map((p) =>
        p.ohms ? { ...p, ohms: p.ohms * (1 + drift * 0.05) } : p,
      )
    : parts;

const loop = (ohms = 680) => [
  edge("s", "+", "A2"),
  edge("a", "anode", "A7"),
  edge("r", "D2", "D7", ohms),
  edge("c", "cathode", "A11"),
  edge("j", "E11", "E16"),
  edge("g", "-", "A16"),
];
export const jukeFaults = [
  "A jumper sits one hole off",
  "A timing resistor is ten times too small",
  "The LED is in backwards",
  "The AND chip has no path to 0 V",
  "The coin input has nothing holding it low",
];
/** The working jukebox, with any of its faults put in. */
export function jukebox(faults: number[]) {
  const has = (n: number) => faults.includes(n);
  return [
    edge("s", "+", "P1"),
    edge("g", "-", "Q16"),
    edge("v1", "P4", "A4"),
    edge("g1", "J4", "Q4"),
    edge("re", "G7", "D4"),
    edge("r1", "P2", "B5", 10000),
    edge("r2", "A5", "A9", has(1) ? 6800 : 68000),
    edge("t1", "B9", "B6"),
    edge("t2", "G5", "C6"),
    cap("c1", "I5", "Q6", 10),
    edge("o", "H6", has(0) ? "H10" : "H11"),
    edge("k", "coin", "G12"),
    ...(has(4) ? [] : [edge("pd", "J12", "Q9", 10000)]),
    edge("v2", "P11", "A11"),
    ...(has(3) ? [] : [edge("g2", "J17", "Q17")]),
    edge("r3", "I13", "I9", 680),
    edge("a", "anode", has(2) ? "Q13" : "G9"),
    edge("c", "cathode", has(2) ? "G9" : "Q13"),
  ];
}
const pulse = (r2: number, powered = true) => [
  edge("v", "P5", powered ? "A6" : "A5"),
  edge("g1", "J6", "Q6"),
  edge("re", "G9", "D6"),
  edge("w1", "P3", "A3"),
  edge("r1", "B3", "B7", 10000),
  edge("r2", "A7", "A12", r2),
  edge("t1", "B12", "B8"),
  edge("t2", "G7", "C8"),
  cap("c1", "I7", "Q8", 10),
  edge("r3", "H8", "H12", 680),
  edge("o", "G12", "E13"),
  edge("a", "anode", "A13"),
  edge("c", "cathode", "Q13"),
];
/** How each gadget's board looks when it arrives. */
export const arrives: Partial<Record<Kind, (faults: number[]) => Part[]>> = {
  owl: () => [
    edge("s", "+", "A2"),
    edge("r", "D2", "D6", 330),
    edge("aa", "amberA", "A6"),
    edge("ak", "amberK", "A8"),
    edge("j", "C6", "C11"),
    edge("ba", "blueA", "A11"),
    edge("bk", "blueK", "A13"),
    edge("k1", "E8", "E16"),
    edge("k2", "D13", "D16"),
    edge("g", "-", "A16"),
  ],
  lantern: () => [
    ...loop(),
    edge("x1", "E2", "F2"),
    edge("x", "I2", "I8", 330),
    edge("x2", "G8", "C16"),
  ],
  music: () => [
    edge("s", "+", "A2"),
    edge("ba", "boxA", "A7"),
    edge("bk", "boxK", "A13"),
    edge("j", "E13", "E16"),
    edge("g", "-", "A16"),
  ],
  torch: () => loop(),
  badge: () => loop(),
  moth: () => [
    edge("s", "+", "A2"),
    edge("r", "D2", "D7", 1000),
    edge("sa", "sensorA", "A7"),
    edge("m", "moth", "B7"),
    edge("sk", "sensorK", "A13"),
    edge("j", "E13", "E16"),
    edge("g", "-", "A16"),
  ],
  clock: () => [
    edge("s", "+", "A2"),
    edge("sg", "signal", "A5"),
    edge("la", "lampA", "B5"),
    edge("lk", "lampK", "A14"),
    edge("j", "E14", "E16"),
    edge("g", "-", "A16"),
  ],
  alarm: () => [
    edge("st", "start", "A4"),
    edge("w", "wake", "A9"),
    edge("g", "-", "A16"),
  ],
  lighthouse: () => [
    edge("s", "+", "P2"),
    edge("g", "-", "Q16"),
    ...pulse(6800, false),
  ],
  jar: () => [
    edge("s", "+", "P2"),
    edge("g", "-", "Q16"),
    edge("v", "P5", "A5"),
    edge("g1", "J11", "Q12"),
    edge("ka", "keyA", "H5"),
    edge("kb", "keyB", "H6"),
    edge("pa", "J5", "Q2", 10000),
    edge("l", "latch", "H7"),
  ],
  doorbell: () => [
    edge("s", "+", "P2"),
    edge("g", "-", "Q16"),
    edge("v", "P5", "A5"),
    edge("g1", "J11", "Q14"),
    edge("b", "bell", "H9"),
    edge("pb", "J9", "Q12", 10000),
    edge("c", "clear", "H6"),
    edge("pc", "J6", "Q3", 10000),
    edge("l", "light", "H5"),
  ],
  jukebox,
  watch: () => [
    edge("s", "+", "P2"),
    edge("g", "-", "Q17"),
    edge("v1", "P1", "A1"),
    edge("g1", "J7", "Q7"),
    edge("v2", "P9", "A9"),
    edge("g2", "J9", "Q9"),
    edge("re", "G12", "D9"),
    edge("r1", "P7", "B10", 10000),
    edge("r2", "A10", "A13", 68000),
    edge("t1", "B13", "B11"),
    edge("t2", "G10", "C11"),
    cap("c1", "I10", "Q11", 10),
  ],
  dancer: () => [
    edge("s", "+", "A2"),
    edge("t", "turn", "A5"),
    edge("ma", "motorA", "B2"),
    edge("mk", "motorK", "A9"),
    edge("r", "D5", "D10", 1000),
    edge("e", "D11", "D16"),
    edge("g", "-", "A16"),
  ],
  train: () => throttle(10000, 68000, 10),
  curtain: () => [
    edge("s", "+", "P2"),
    edge("g", "-", "Q17"),
    edge("vl", "P3", "A3"),
    edge("vr", "P15", "A15"),
    edge("ml", "motorL", "A5"),
    edge("mr", "motorR", "A13"),
    edge("jl", "E5", "F5"),
    edge("jr", "E13", "F13"),
    edge("o", "open", "F10"),
    edge("ro", "G10", "G14", 1000),
    edge("xl", "B4", "B13", 1000),
    edge("gr", "J15", "Q15"),
    edge("c", "close", "F8"),
  ],
};
/** The train's 555 and its transistor, whose base is held at +5 V until somebody moves it. */
export const throttle = (r1: number, r2: number, uf: number) => [
  edge("s", "+", "P1"),
  edge("g", "-", "Q16"),
  edge("v", "P4", "A4"),
  edge("g1", "J4", "Q4"),
  edge("re", "G7", "D4"),
  edge("r1", "P2", "B5", r1),
  edge("r2", "A5", "A9", r2),
  edge("t1", "B9", "B6"),
  edge("t2", "G5", "C6"),
  cap("c1", "I5", "Q6", uf),
  edge("th", "A10", "P10"),
  edge("rb", "D10", "D14", 1000),
  edge("ma", "motorA", "P12"),
  edge("mk", "motorK", "A13"),
  diode("d", "B13", "P16"),
  edge("e", "E15", "Q15"),
];
/** The lighthouse's timing block, in good order, for the lesson before it. */
export const ticking = (powered: boolean) => [
  edge("s", "+", "P2"),
  edge("g", "-", "Q16"),
  ...pulse(68000).filter((p) => powered || p.id !== "v"),
];
