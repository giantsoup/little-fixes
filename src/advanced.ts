import { unlocked, wakeAt } from "./bench";
import type { Kind } from "./cast";
import type { Part, Result } from "./circuit";
import { bridge, diagram } from "./diagrams";
import {
  board,
  edge,
  example,
  nameOf,
  type Board,
  type Course,
  type State,
  type Job,
} from "./game";
import {
  cap,
  diode,
  lessonFor,
  projectAfter,
  projects,
  rigFor,
  throttle,
  ticking,
  type Project,
} from "./jobs";
import type { Card } from "./lessons";
import { btn, knobs, ohm } from "./ui";

/** Which gadget sits above the board in each of the later lessons. */
const stages: Record<number, Kind> = {
  8: "pair",
  13: "moth",
  14: "clock",
  15: "alarm",
  16: "lighthouse",
  17: "jar",
  18: "doorbell",
  20: "moth",
  21: "dancer",
  22: "train",
  23: "winch",
};
export const lessonKind = (lesson: number): Kind =>
  lesson === 4 ? "robot" : (stages[lesson] ?? "practice");

const divider = (top: number, bottom: number) => [
  edge("s", "+", "A2"),
  edge("t", "D2", "D7", top),
  edge("u", "C7", "C13", bottom),
  edge("j", "E13", "E16"),
  edge("g", "-", "A16"),
];
const oneWay = () => [
  edge("s", "+", "A2"),
  diode("d", "D2", "D6"),
  edge("r", "C6", "C11", 1000),
  edge("j", "E11", "E16"),
  edge("g", "-", "A16"),
];
const amber = () => [
  edge("s", "+", "A2"),
  edge("ra", "B2", "B6", 680),
  edge("aa", "amberA", "A6"),
  edge("ak", "amberK", "A8"),
  edge("ka", "E8", "E16"),
  edge("g", "-", "A16"),
];
const blue = () => [
  edge("rb", "D2", "D11", 470),
  edge("ba", "blueA", "A11"),
  edge("bk", "blueK", "A13"),
  edge("kb", "C13", "C16"),
];
const chain = () =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
    const row = n % 2 ? "B" : "C";
    return edge("w" + n, row + (2 * n - 1), row + (n === 6 ? 12 : 2 * n + 1));
  });
/** Lesson 23 uses jumpers for switches, one in each corner. */
const switches: Record<string, () => Part> = {
  tl: () => edge("tl", "P6", "B6"),
  tr: () => edge("tr", "P12", "B12"),
  bl: () => edge("bl", "D6", "Q6"),
  br: () => edge("br", "D12", "Q12"),
};
const winch = (...shut: string[]) => [
  edge("s", "+", "P2"),
  edge("g", "-", "Q16"),
  edge("ml", "motorL", "A6"),
  edge("mr", "motorR", "A12"),
  ...shut.map((id) => switches[id]()),
];
/** The board for each later lesson, ready for its first step. */
const boards: Record<number, (b: Board) => void> = {
  8: (b) => (b.parts = amber()),
  9: (b) => {
    b.parts = example();
    b.power = false;
  },
  10: (b) => (b.parts = divider(1000, 1000)),
  11: (b) => (b.parts = oneWay()),
  12: (b) => (b.parts = example()),
  13: (b) => {
    b.parts = board("moth").parts;
    fit(b, "r", 10000);
  },
  14: (b) => {
    b.parts = [
      edge("s", "+", "A2"),
      edge("la", "lampA", "B2"),
      edge("lk", "lampK", "A9"),
      edge("sg", "signal", "A5"),
      edge("r", "D5", "D10", 10000),
      edge("e", "D11", "D16"),
      edge("g", "-", "A16"),
    ];
  },
  15: (b) => {
    b.parts = [
      edge("st", "start", "A4"),
      edge("r", "C4", "C9", 10000),
      cap("c", "D9", "D13", 100),
      edge("w", "wake", "A9"),
      edge("j", "E13", "E16"),
      edge("g", "-", "A16"),
    ];
  },
  16: (b) => (b.parts = ticking(false)),
  17: (b) => {
    b.parts = [...board("jar").parts, edge("pb", "J6", "Q9", 10000)];
  },
  18: (b) => {
    b.parts = [
      ...board("doorbell").parts,
      edge("x", "G5", "G10"),
      edge("y", "I8", "I7"),
    ];
  },
  19: (b) => (b.parts = [edge("s", "+", "A1"), ...chain()]),
  20: (b) => {
    b.parts = board("moth").parts;
    fit(b, "r", 10000);
    b.knob = { light: 1 };
  },
  21: (b) => (b.parts = board("dancer").parts),
  22: (b) => (b.parts = throttle(22000, 22000, 10)),
  23: (b) => (b.parts = winch("tl", "br")),
};
function fit(b: Board, id: string, ohms: number) {
  const p = b.parts.find((p) => p.id === id);
  if (p) p.ohms = ohms;
}
export function setupBoard(b: Board, lesson: number) {
  b.power = true;
  b.mode = "V";
  boards[lesson]?.(b);
}
/** Some steps need the board put back before they begin. */
export function enterStep(b: Board, lesson: number, step: number) {
  const fresh = (parts: Board["parts"]) => {
    b.parts = parts;
    b.red = b.black = "";
    b.power = true;
  };
  if (lesson === 9 && step === 4) fresh(example().filter((p) => p.id !== "s"));
  if (lesson === 9 && step === 5) fresh(example());
  // A narrower tap, starting from empty.
  if (lesson === 15 && step === 3) {
    fit(b, "r", 47000);
    b.knob.start = 0;
  }
  // A new transistor, and a motor that isn't running yet.
  if (lesson === 21 && step === 4) {
    b.power = true;
    b.trip = "";
    b.knob = {};
  }
  if (lesson === 23 && (step === 1 || step === 4)) fresh(winch());
  if (lesson === 23 && step === 5) {
    fresh(winch("tl", "br"));
    b.trip = "";
  }
  // “Nobody is pressing anything, and the light is on.”
  if (lesson === 18 && step === 4) b.knob = {};
  if (lesson === 16 && step === 6) b.parts.find((p) => p.id === "c1")!.uf = 10;
}
/** Lesson 18 leaves its light on between steps, and a fresh circuit forgets. */
export const remembers = (c: Course, b: Board) =>
  c.lesson === 18 && c.step > 1 && !b.knob.clear && c.hit !== "clear";
/** Things a running circuit does by itself that finish a step. */
export function lessonEvent(
  c: Course,
  b: Board,
  r: Result,
  meterVolts?: number,
) {
  const v = r.voltage("wake", "-") ?? 0;
  const flag = (hit: string) => {
    if (c.hit === hit) return false;
    c.hit = hit;
    return true;
  };
  if (c.lesson === 9 && c.step === 5 && r.fuse && !c.shorted)
    return (c.shorted = true);
  if (c.lesson === 15) {
    if (c.step === 0 && b.knob.start && v > 4) return flag("full");
    if (
      c.step === 3 &&
      b.knob.start &&
      b.parts.some((p) => p.ohms === 47000) &&
      v >= wakeAt
    )
      return flag("slow");
  }
  if (c.lesson === 16 && c.step === 3 && r.ledMA > 1) return flag("tick");
  if (c.lesson === 21) {
    if (c.step === 2 && r.trip) return flag("kick");
    if (c.step === 5 && c.hit !== "calm") {
      if (b.knob.turn && (r.mA.motor ?? 0) > 20) c.hit = "spun";
      else if (!b.knob.turn && c.hit === "spun" && !r.trip && near(r.kick, 5.7))
        return flag("calm");
    }
  }
  if (
    c.lesson === 22 &&
    c.step === 4 &&
    meterVolts !== undefined &&
    Math.abs(meterVolts - 3.25) < 0.15 &&
    b.power &&
    b.mode === "V" &&
    b.black &&
    b.red &&
    r.continuity(b.black, "-") &&
    r.continuity(b.red, "J6")
  )
    return flag("steady");
  if (c.lesson === 23 && c.step === 4 && r.trip && !c.shorted && leftShort(b))
    return (c.shorted = true);
  // Saved with the page, so a reload knows whether the light was on.
  if (c.lesson === 18 && c.step === 2)
    c.hit = (r.voltage("light", "-") ?? 0) > 3.5 ? "" : "clear";
  return false;
}

type Helpers = {
  quiz: (
    title: string,
    why: string,
    task: string,
    options: string[],
    answer: number,
    success: string,
    hint?: string,
  ) => Card;
  prediction: (
    title: string,
    why: string,
    task: string,
    options: string[],
    answer: number,
    success: string,
  ) => Card;
  pair: (black: string, red: string) => () => void;
  volts: number | null;
};
const work = (...lines: string[]) =>
  '<div class="ohmWork"><b>' +
  lines[0] +
  "</b>" +
  lines
    .slice(1)
    .map((l) => "<span>" + l + "</span>")
    .join("") +
  "</div>";
const leftShort = (b: Board) =>
  ["tl", "bl"].every((id) => b.parts.some((p) => p.id === id)) &&
  !b.parts.some((p) => p.id === "tr" || p.id === "br");
const near = (v: number | null, want: number) =>
  v !== null && Math.abs(v - want) < 0.006;

export function laterPages(
  l: number,
  c: Course,
  b: Board,
  r: Result,
  h: Helpers,
): Card[] {
  const { quiz, prediction, pair, volts } = h;
  const has = (id: string) => b.parts.some((p) => p.id === id);
  const part = (id: string) => b.parts.find((p) => p.id === id);
  const ma = (id: string) => r.mA[id] ?? 0;
  const amps = Math.abs(r.meterMA);
  const on = (id: string) => !!b.knob[id];
  const drop = (...ids: string[]) =>
    (b.parts = b.parts.filter((p) => !ids.includes(p.id)));
  const set = (knob: Record<string, number>) => () => {
    Object.assign(b.knob, knob);
  };
  const swap = (id: string, options: number[]) => ({
    controls:
      '<div class="row ohmChoices">' +
      options
        .map((n) =>
          btn(
            "resistance:" + n,
            ohm(n),
            part(id)?.ohms === n ? "dark" : "soft",
          ),
        )
        .join("") +
      "</div>",
    selectOhms: (n: number) => fit(b, id, n),
    keepControls: true,
  });
  const reading = (black: string, red: string) =>
    !!b.red &&
    !!b.black &&
    r.continuity(b.black, black) &&
    r.continuity(b.red, red);
  /** The meter stands in Lesson 9's gap, either way round. */
  const bridged = reading("D16", "D11") || reading("D11", "D16");
  const probe = (black: string, red: string) => ({
    measure: true,
    targets: [black, red],
    highlight:
      b.trip && (reading(black, red) || reading(red, black))
        ? "power"
        : b.black && r.continuity(b.black, black)
          ? "red"
          : "black",
    fail: b.trip
      ? reading(black, red) || reading(red, black)
        ? "The tips are right now. Tap 5 V to switch back on."
        : "That was too much, so the supply switched off. Put one tip on each marked point, then tap 5 V."
      : // Tips left over from the last step aren't a mistake yet.
        c.hit && b.red && b.black && !reading(black, red)
        ? reading(red, black)
          ? "The probes are swapped. Put black on the lower-voltage side."
          : "Put one tip on each marked point."
        : "",
  });
  /** A change made with the probes left in place, so the meter shows the figure we quote. */
  const watching = (
    black: string,
    red: string,
    expected: number,
    changed: boolean,
  ) => ({
    measure: true,
    done: changed && reading(black, red) && near(volts, expected),
    fail:
      changed && !reading(black, red)
        ? `Put the probes back to see it. Black on ${nameOf(black)}, red on ${nameOf(red)}.`
        : "",
  });

  switch (l) {
    case 8: {
      const plugs = knobs(b, "", [
        ["try:amber", has("ra") ? "Unplug amber" : "Plug amber in"],
        ["try:blue", has("rb") ? "Unplug blue" : "Plug blue in"],
      ]);
      const act = (v: string) => {
        if (v === "amber") has("ra") ? drop("ra") : b.parts.push(amber()[1]);
        else if (has("rb")) drop("rb");
        else b.parts.push(...blue().filter((p) => !has(p.id)));
      };
      return [
        {
          title: "Add a second path",
          why: "One LED is lit. Its current leaves +5 V, passes a resistor and the LED, and returns to 0 V. The blue LED could have a path of its own.",
          task: "Add the blue branch between the same two points.",
          controls: btn("try:blue", "Add the blue branch", "dark wide"),
          act,
          done: ma("blue") > 0 && ma("amber") > 0,
          success:
            "Both light. Amber still gets 4.41 mA, exactly as before. Two paths side by side are called <b>parallel</b> branches.",
          demo: () => act("blue"),
        },
        prediction(
          "Pull one out",
          "Each LED has its own resistor and its own way back.",
          "What will the blue LED do if you unplug amber?",
          ["Go dark", "Stay the same", "Get brighter"],
          1,
          "Now find out.",
        ),
        {
          title: "Unplug amber",
          why: "Watch the current readings under the board as you go.",
          task: "Unplug the amber branch.",
          controls: plugs,
          act,
          done: !has("ra") && ma("blue") > 0,
          success:
            "Blue hasn’t changed at all. It still has a complete loop, so it doesn’t matter what happens next door.",
          demo: () => drop("ra"),
        },
        {
          title: "Now the other way",
          why: "If the branches really are independent, it should work the other way round too.",
          task: "Plug amber back in, then unplug blue.",
          controls: plugs,
          act,
          done: ma("amber") > 0 && !has("rb"),
          success:
            "Amber is back at 4.41 mA. This is how the lights in a house work. Switching one off leaves the rest alone.",
          demo: () => {
            if (!has("ra")) act("amber");
            drop("rb");
          },
        },
        quiz(
          "What the supply gives",
          "With both plugged in, amber takes 4.41 mA and blue takes 4.26 mA. All of it comes from the same supply.",
          "How much does the supply deliver?",
          ["4.41 mA", "4.34 mA", "8.67 mA"],
          2,
          "4.41 + 4.26 = 8.67 mA. Current splits where the branches part, and joins up again where they meet.",
          "The supply has to feed both branches at the same time.",
        ),
        {
          ...quiz(
            "Colors need different voltages",
            "The amber LED uses 2 V. Blue light takes more energy, so this blue LED uses <b>3 V</b>. The rest of the 5 V lands on its resistor.",
            "How much voltage does the blue LED’s resistor get?",
            ["2 V", "3 V", "5 V"],
            0,
            "5 V − 3 V = 2 V. For 4.5 mA that calls for 2 V ÷ 0.0045 A ≈ 444 Ω. The nearest part is 470 Ω, which gives 4.26 mA.",
            "Take the LED’s 3 V away from the supply’s 5 V.",
          ),
        },
      ];
    }
    case 9:
      return [
        {
          title: "A new setting",
          why: "Voltage compares two points. <b>Current</b> is the flow through one place, so the flow has to pass through the meter to be counted.",
          task: "On the meter, tap mA.",
          highlight: "A",
          meter: true,
          meterSetup: true,
          done: b.mode === "A",
          success:
            "No reading yet. In mA mode the meter works as an ammeter. Connect it in series so current flows through it. First, make a gap with the power off.",
          demo: () => {
            b.mode = "A";
          },
        },
        {
          title: "Make a gap",
          why: "The power is off. To put the meter into the loop, first open the loop.",
          task: "Tap an end of the blue jumper to lift it out.",
          targets: ["E11", "E16"],
          tap: (id) => {
            if (["E11", "E16"].includes(id)) drop("j");
          },
          done: !has("j"),
          success:
            "The loop is open. Nothing can flow until something bridges columns 11 and 16.",
          demo: () => drop("j"),
        },
        {
          ...probe("D16", "D11"),
          title: "Bridge it with the meter",
          why: "The meter will take the jumper’s place. Red goes on the side the current comes from.",
          task: "Put red on D11 and black on D16. Then switch on.",
          highlight: b.red && b.black ? "power" : b.black ? "red" : "black",
          power: true,
          fail: b.trip
            ? "That was straight across the supply, so the fuse blew. " +
              (bridged
                ? "The tips are right now. Switch on again."
                : "The tips have to bridge columns 11 and 16.")
            : c.hit && b.red && b.black && !bridged
              ? "The tips have to bridge the gap, one on column 11 and one on column 16."
              : "",
          done: b.power && b.mode === "A" && near(amps, 4.41) && bridged,
          success:
            "4.41 mA, and the LED is lit. The current is running through the meter. A minus sign would only mean the probes are the other way round.",
          demo: () => {
            pair("D16", "D11")();
            b.power = true;
          },
        },
        prediction(
          "Before or after?",
          "You counted the current after it left the LED. Some people expect the LED to use some of it up.",
          "What would the meter read before the resistor?",
          ["More", "The same", "Less"],
          1,
          "Let’s move the gap.",
        ),
        {
          ...probe("D2", "+"),
          title: "Move the gap",
          why: "The jumper is back, and now the red supply wire is missing. That gap is at the very start of the loop.",
          task: "Put red on +5 V and black on D2.",
          done:
            b.power &&
            b.mode === "A" &&
            near(amps, 4.41) &&
            !has("s") &&
            (reading("D2", "+") || reading("+", "D2")),
          success:
            (r.meterMA < 0
              ? "−4.41 mA. The probes are the other way round, but it’s the same current. "
              : "4.41 mA again. ") +
            "One path has one current, everywhere along it. The LED uses energy, not current.",
          demo: pair("D2", "+"),
        },
        {
          ...probe("-", "+"),
          title: "The famous mistake",
          why: "Nearly everyone does this once. In mA mode the meter is almost a plain wire. Across a supply, that’s a short circuit. Real meters have a <b>fuse</b> for this moment, and ours costs nothing to replace.",
          task: "Do it on purpose. Put red on +5 V and black on 0 V.",
          done:
            c.shorted &&
            b.mode === "A" &&
            (reading("-", "+") || reading("+", "-")),
          success:
            "The fuse blew and stopped the current. Use voltage mode <b>across</b> two points, and mA mode <b>in</b> a gap. Go back to V when you’ve finished counting.",
          demo: () => {
            pair("-", "+")();
            b.power = true;
          },
        },
        quiz(
          "Make it add up",
          "A supply delivers 12 mA to two branches. You measure 4 mA in the first.",
          "How much is in the other branch?",
          ["4 mA", "8 mA", "16 mA"],
          1,
          "12 − 4 = 8 mA. If your branches don’t add up to the total, there’s a path you haven’t found.",
          "The two branches together have to make 12 mA.",
        ),
        quiz(
          "Where does it go?",
          "You want to know how much current a lamp takes.",
          "Where do you put the meter?",
          [
            "Across the lamp, with the loop closed",
            "In a gap, so the lamp’s current passes through it",
          ],
          1,
          "That’s it. You’ll need this for a lantern that eats batteries.",
          "Across the lamp, the current would take the easy way round it.",
        ),
      ];
    case 10: {
      const load = () => {
        if (!has("l")) b.parts.push(edge("l", "B7", "B13", 1000));
      };
      return [
        prediction(
          "Two in a row",
          "Two equal resistors sit between +5 V and 0 V. The same current passes through both, so they share the voltage between them.",
          "What’s the voltage in the middle, compared with 0 V?",
          ["5 V", "2.5 V", "0 V"],
          1,
          "Measure it to find out.",
        ),
        {
          ...probe("-", "E7"),
          title: "Measure the middle",
          why: "The two resistors meet at column 7.",
          task: "Put black on 0 V and red on E7.",
          done: near(volts, 2.5) && reading("-", "E7"),
          success:
            "2.50 V. Equal resistors split the supply in half. This is a <b>voltage divider</b>.",
          demo: pair("-", "E7"),
        },
        {
          title: "A bigger share",
          why: "The middle point gets the lower resistor’s share. Leave the probes where they are.",
          task: "Swap the lower resistor for 2.2 kΩ.",
          diagram: work("Middle = 5 V × lower ÷ (upper + lower)"),
          ...swap("u", [1000, 2200]),
          ...watching("-", "E7", 3.44, part("u")?.ohms === 2200),
          success:
            "5 × 2.2 ÷ (1 + 2.2) = 3.44 V. The larger resistor takes the larger share.",
          demo: () => {
            fit(b, "u", 2200);
            pair("-", "E7")();
          },
        },
        quiz(
          "Work one out",
          "The upper resistor is 3.3 kΩ and the lower is 6.8 kΩ, on a 5 V supply.",
          "What’s in the middle?",
          ["1.63 V", "3.37 V", "2.5 V"],
          1,
          "5 × 6.8 ÷ 10.1 = 3.37 V. On paper, at least.",
          "The middle gets the lower resistor’s share, and here that’s the larger one.",
        ),
        prediction(
          "Now use it",
          "The middle is at 3.44 V. A gadget connected there gives the current another path down to 0 V, beside the lower resistor.",
          "What happens to the voltage?",
          ["It stays at 3.44 V", "It drops", "It rises"],
          1,
          "Connect something and see.",
        ),
        {
          title: "Watch it sag",
          why: "This gadget behaves like a 1 kΩ resistor.",
          task: "Connect it between column 7 and column 13.",
          controls: btn("try:load", "Connect the gadget", "dark wide"),
          act: load,
          ...watching("-", "E7", 2.04, has("l")),
          success:
            "2.04 V. Side by side, 2.2 kΩ and 1 kΩ act like a single 688 Ω, so the lower share shrinks. This is called <b>loading</b>.",
          demo: () => {
            load();
            pair("-", "E7")();
          },
        },
        {
          title: "Hold it steady",
          why: "Smaller resistors let more current run through the divider, so the gadget’s share matters less. The price is a hungrier circuit.",
          task: "Swap both for a smaller pair with nearly the same split.",
          controls: btn("try:stiff", "Fit 330 Ω and 680 Ω", "dark wide"),
          act: () => {
            fit(b, "t", 330);
            fit(b, "u", 680);
          },
          ...watching("-", "E7", 2.75, part("t")?.ohms === 330),
          success:
            "2.75 V. Without the gadget this pair gives 3.37 V, so it sagged by 0.6 V. The last pair sagged by 1.4 V.",
          demo: () => {
            fit(b, "t", 330);
            fit(b, "u", 680);
            pair("-", "E7")();
          },
        },
        quiz(
          "When to measure",
          "You’ve built a divider to feed a gadget.",
          "Which reading tells you it works?",
          [
            "The one before the gadget is connected",
            "The one with the gadget connected",
          ],
          1,
          "Always test with the load on. A music box is about to make that point.",
          "The gadget changes the voltage. Which reading includes that?",
        ),
      ];
    }
    case 11: {
      const turn = () => {
        const d = part("d")!;
        [d.a, d.b] = [d.b, d.a];
      };
      const backwards = part("d")?.a === "D6";
      return [
        {
          ...probe("E6", "E2"),
          title: "The toll",
          why: "A <b>diode</b> lets current through one way only, toward the end with the stripe. It keeps a small toll for itself.",
          task: "Measure across it. Put red on E2 and black on E6.",
          done: reading("E6", "E2") && near(volts, 0.7),
          success:
            "0.70 V. The diode keeps about 0.7 V whenever current passes through it, so the rest of the circuit gets 4.3 V.",
          demo: pair("E6", "E2"),
        },
        prediction(
          "Turn it around",
          "The stripe is on the 0 V side now. Turn the diode around and the stripe faces +5 V.",
          "What will the current do?",
          ["Flow the other way", "Stop", "Carry on as before"],
          1,
          "Turn it and look.",
        ),
        {
          title: "Wrong way",
          why: "The probes can stay where they are.",
          task: "Turn the diode around.",
          controls: btn("try:turn", "Turn the diode around", "dark wide"),
          act: turn,
          ...watching("E6", "E2", 5, backwards && ma("d") === 0),
          success:
            "The current stopped. All 5 V now sits across the diode, which is holding it back.",
          demo: () => {
            if (!backwards) turn();
            pair("E6", "E2")();
          },
        },
        quiz(
          "Pay the toll",
          "An LED that needs 2 V sits behind a diode, on a 5 V supply. The diode takes 0.7 V.",
          "How much is left for the resistor?",
          ["3 V", "2.3 V", "4.3 V"],
          1,
          "5 − 0.7 − 2 = 2.3 V. For 4.5 mA that’s about 511 Ω, so the old 680 Ω is now too much.",
          "Take away both the LED’s 2 V and the diode’s 0.7 V.",
        ),
        quiz(
          "A guard on the door",
          "A child can put batteries in either way round. You want a torch to survive that.",
          "Where should the diode go?",
          [
            "In the loop, letting the normal current through",
            "Straight across the supply",
          ],
          0,
          "Batteries the right way round, the current pays its toll and passes. Backwards, nothing flows at all.",
          "Straight across the supply it would make a short circuit one way round.",
        ),
      ];
    }
    case 12: {
      const bothKnobs =
        knobs(
          b,
          "Supply",
          [
            [-1, "4.75 V"],
            [0, "5 V"],
            [1, "5.25 V"],
          ],
          "supply",
        ) +
        knobs(
          b,
          "Resistor",
          [
            [-1, "646 Ω"],
            [0, "680 Ω"],
            [1, "714 Ω"],
          ],
          "drift",
        );
      const is = (supply: number, drift: number) =>
        (b.knob.supply ?? 0) === supply && (b.knob.drift ?? 0) === drift;
      return [
        {
          title: "Nothing is exact",
          why: "The gold band on this resistor marks its <b>tolerance</b>. Its resistance must be within 5% of the marked value. One marked 680 Ω can really be anything from 646 to 714 Ω. Supplies wander as well.",
          task: "Try the lowest resistor the box could give you.",
          controls: knobs(
            b,
            "Resistor",
            [
              [-1, "646 Ω"],
              [0, "680 Ω"],
              [1, "714 Ω"],
            ],
            "drift",
          ),
          keepControls: true,
          done: is(0, -1) && near(r.ledMA, 4.64),
          success:
            "4.64 mA rather than 4.41. Both resistors would be sold as 680 Ω.",
          demo: set({ supply: 0, drift: -1 }),
        },
        prediction(
          "The worst pair",
          "The supply can be anywhere from 4.75 to 5.25 V. The resistor can be anywhere from 646 to 714 Ω.",
          "Which pair pushes the most current through the LED?",
          [
            "High supply, low resistor",
            "High supply, high resistor",
            "Low supply, low resistor",
          ],
          0,
          "Set it up and see.",
        ),
        {
          title: "As bright as it gets",
          why: "More push and less resistance both raise the current.",
          task: "Find the brightest combination.",
          controls: bothKnobs,
          keepControls: true,
          done: is(1, -1) && near(r.ledMA, 5.03),
          success:
            "(5.25 − 2) ÷ 646 Ω = 5.03 mA. That’s the <b>worst case</b> on the bright side.",
          demo: set({ supply: 1, drift: -1 }),
        },
        {
          title: "As dim as it gets",
          why: "The other extreme is just as real.",
          task: "Find the dimmest combination.",
          controls: bothKnobs,
          keepControls: true,
          done: is(-1, 1) && near(r.ledMA, 3.85),
          success:
            "(4.75 − 2) ÷ 714 Ω = 3.85 mA. Every circuit you build from these parts lands somewhere between 3.85 and 5.03 mA.",
          demo: set({ supply: -1, drift: 1 }),
        },
        quiz(
          "Good enough?",
          "A customer wants every badge between 3 and 5 mA. Yours measures 4.41 mA on the bench.",
          "Can you promise 680 Ω will do?",
          ["Yes, 4.41 mA is well inside", "No, some would reach 5.03 mA"],
          1,
          "One good sample proves one badge. Checking the two worst cases proves them all.",
          "Look at the extremes rather than the one on your bench.",
        ),
      ];
    }
    case 13: {
      const blind = knobs(
        b,
        "Blind",
        [
          [0, "Open"],
          [1, "Half"],
          [2, "Shut"],
        ],
        "light",
      );
      return [
        {
          ...probe("-", "D7"),
          title: "It notices light",
          why: "The round part on the moth’s head is a <b>light sensor</b>. Its resistance falls as light rises. In this bright room it’s 1 kΩ, below a 10 kΩ partner.",
          task: "Measure the point between them. Black on 0 V, red on D7.",
          done: reading("-", "D7") && near(volts, 0.4545),
          success:
            "0.45 V. It’s a divider, and a bright sensor has the small share. Light has become a voltage.",
          demo: pair("-", "D7"),
        },
        prediction(
          "Shut the blind",
          "In the dark the sensor rises to about 100 kΩ.",
          "What will the voltage do?",
          ["Rise", "Fall", "Stay put"],
          0,
          "Try it with the probes in place.",
        ),
        {
          title: "Lights out",
          why: "The buttons work the window blind.",
          task: "Shut the blind.",
          controls: blind,
          keepControls: true,
          ...watching("-", "D7", 4.55, b.knob.light === 2),
          success:
            "4.55 V. Dark means high here. Swap the two parts around and dark would mean low.",
          demo: () => {
            set({ light: 2 })();
            pair("-", "D7")();
          },
        },
        quiz(
          "An ordinary evening",
          "With the blind half shut the sensor is about 5 kΩ. Its partner is still 10 kΩ.",
          "What’s the voltage between them?",
          ["1.67 V", "2.5 V", "3.33 V"],
          0,
          "5 V × 5 ÷ 15 = 1.67 V. The partner decides where evening lands.",
          "Use the sensor’s share: 5 V × 5 ÷ (10 + 5).",
        ),
        quiz(
          "The middle ground",
          "The moth sleeps below 2 V and glows above 3 V. In between, its maker promises nothing.",
          "What will it do at 2.5 V?",
          ["Glow", "Sleep", "Nobody can say"],
          2,
          "It might glow today and sleep tomorrow. Good designs keep well away from the middle.",
          "2.5 V is above one limit and below the other.",
        ),
      ];
    }
    case 14: {
      const chime = knobs(
        b,
        "Chime signal",
        [
          [0, "Off"],
          [1, "On"],
        ],
        "signal",
      );
      return [
        {
          title: "A switch with no fingers",
          why: "A <b>transistor</b> has three legs. A small current into the <b>base</b> lets a larger one flow from the <b>collector</b> to the <b>emitter</b>. The chime signal passes through a 10 kΩ base resistor.",
          task: "Turn the chime signal on.",
          controls: chime,
          keepControls: true,
          done: on("signal") && near(ma("lamp"), 21.5),
          success: "The lamp glows, but only at 21.5 mA. It wants 40 mA.",
          demo: set({ signal: 1 }),
        },
        quiz(
          "Push harder",
          "The base gets (5 − 0.7) ÷ 10 kΩ = 0.43 mA. The transistor’s current gain is 50, so it lets through 50 times that, about 21.5 mA.",
          "How do you let the full 40 mA through?",
          ["Give the base more current", "Give the base less current"],
          0,
          "40 ÷ 50 = 0.8 mA is the least it needs. Give it a few times more and it’s sure to be fully on.",
          "The lamp gets 50 times whatever the base gets.",
        ),
        {
          title: "All the way on",
          why: "Less resistance pushes more current into the base.",
          task: "Swap the 10 kΩ for 2.2 kΩ.",
          ...swap("r", [10000, 2200]),
          done:
            part("r")?.ohms === 2200 &&
            !r.partly.length &&
            near(ma("lamp"), 40),
          success:
            "40 mA. The base takes 1.95 mA, so a small signal is steering a current 20 times larger.",
          demo: () => {
            fit(b, "r", 2200);
            set({ signal: 1 })();
          },
        },
        prediction(
          "Take the push away",
          "The lamp still has +5 V on one side, whatever the signal does.",
          "What happens to the lamp when the signal stops?",
          ["It stays on", "It goes off", "It dims to half"],
          1,
          "Switch the signal off.",
        ),
        {
          title: "Let go",
          why: "With no current into the base there’s nothing to multiply.",
          task: "Turn the chime signal off.",
          controls: chime,
          keepControls: true,
          done: b.power && !on("signal") && near(ma("lamp"), 0),
          success:
            "Off completely. The transistor opened the loop on the 0 V side.",
          demo: set({ signal: 0 }),
        },
        quiz(
          "Half on is hot",
          "Half on, the transistor kept 2.4 V for itself and turned it into heat. Fully on, it keeps about 0.2 V.",
          "What shows that it’s fully on?",
          ["Less than 0.3 V from collector to emitter", "5 V on the base"],
          0,
          "That small collector-to-emitter voltage tells you the transistor is fully on. The clock will need it.",
          "Look at how much voltage the transistor keeps for itself.",
        ),
      ];
    }
    case 15: {
      const start = knobs(b, "", [
        ["knob:start=1", "Start"],
        ["try:empty", "Empty the capacitor"],
      ]);
      const empty = () => {
        b.knob.start = 0;
        c.hit = "empty";
      };
      return [
        {
          title: "Fill it up",
          why: "A <b>capacitor</b> stores charge, like a jar filling from a tap. The resistor controls how fast it fills, a process called charging. The chart draws its voltage. Ours works either way round. On a polarized capacitor like the alarm’s, the negative stripe goes toward 0 V.",
          task: "Press Start and watch.",
          controls: start,
          act: empty,
          chart: true,
          done: c.hit === "full",
          success:
            "It rose quickly, then slower and slower. The fuller it gets, the less push is left to fill it.",
          demo: () => {
            b.knob.start = 1;
          },
        },
        quiz(
          "How long?",
          "Resistance times capacitance gives a time called the time constant. After that long, the capacitor is about 63% full.",
          "What’s 10 kΩ × 100 µF?",
          ["0.1 seconds", "1 second", "10 seconds"],
          1,
          "100 µF is 0.0001 farads. So 10,000 × 0.0001 = 1 second. Getting to 3.2 V from a 5 V supply takes almost exactly that long.",
          "10,000 ohms times 0.0001 farads.",
        ),
        prediction(
          "A narrower tap",
          "We’ll swap the 10 kΩ for 47 kΩ and keep the same capacitor.",
          "How will it fill?",
          ["Slower", "Faster", "The same"],
          0,
          "Time it.",
        ),
        {
          title: "Time it",
          why: "The dashed line is 3.2 V. An alarm clock would wake there.",
          task: "Press Start and wait for the line.",
          controls: start,
          act: empty,
          chart: true,
          done: c.hit === "slow",
          success:
            "About 4.8 seconds. 47 kΩ × 100 µF is 4.7, and it takes a little longer to reach 3.2 V.",
          demo: () => {
            b.knob.start = 1;
          },
        },
        quiz(
          "Straight back in",
          "You press Start again without emptying the capacitor first.",
          "What will the second delay be?",
          ["Shorter", "The same", "Longer"],
          0,
          "It starts part full, so it reaches the line early. A capacitor keeps some charge.",
          "It still holds the charge from last time.",
        ),
      ];
    }
    case 16: {
      const power = () => {
        if (!has("v")) b.parts.push(ticking(true).find((p) => p.id === "v")!);
      };
      const c1 = part("c1");
      return [
        {
          title: "Power along the edges",
          why: "This board has two long <b>rails</b>. The top one is joined all the way along and carries +5 V. The bottom one carries 0 V. Anything can plug in wherever it’s closest.",
          task: "Tap any hole on the top rail.",
          tap: (id) => (c.hit = id),
          done: /^P\d/.test(c.hit),
          fail:
            c.hit && !/^P/.test(c.hit)
              ? "Look for the single row along the top edge."
              : "",
          strip: /^P\d/.test(c.hit) ? c.hit : "",
          success: "All 17 holes are one piece of metal.",
          demo: () => {
            c.hit = "P8";
          },
        },
        {
          title: "Find pin 1",
          why: "A <b>chip</b> straddles the gap, keeping the legs on opposite sides electrically separate. Hold it with the notch to the left. Pin 1 is at the bottom left, and the count runs around it: along the bottom, then back along the top.",
          task: "Tap a free hole on pin 1’s strip.",
          targets: ["G6"],
          tap: (id) => (c.hit = id),
          done: /^[F-J]6$/.test(c.hit),
          fail:
            c.hit && !/^[F-J]6$/.test(c.hit)
              ? "Start from the notch. Pin 1 is just below it."
              : "",
          strip: /^[F-J]6$/.test(c.hit) ? c.hit : "",
          success:
            "That’s pin 1, at column 6. Pin 8 is straight above it, on the other side of the gap.",
          demo: () => {
            c.hit = "G6";
          },
        },
        quiz(
          "Power first",
          "This is a <b>555</b>, a timer that has been ticking since 1972. Its pin 1 goes to 0 V and its pin 8 goes to +5 V. A chip without power does nothing at all.",
          "Nothing works on a new board. What do you check first?",
          ["Pins 1 and 8", "The LED", "The capacitor"],
          0,
          "Always start with the power pins. It takes ten seconds and finds a surprising number of faults.",
          "What does every chip need before it can do anything?",
        ),
        {
          title: "Give it a heartbeat",
          why: "Pin 1 already goes to 0 V. Pin 8 is waiting.",
          task: "Connect pin 8 to the top rail.",
          controls: btn("try:power", "Plug in pin 8", "dark wide"),
          act: power,
          chart: true,
          done: c.hit === "tick",
          success:
            "It ticks! The chip fills the capacitor to 3.33 V, empties it to 1.67 V, and starts again. The LED shows which half it’s in.",
          demo: () => {
            power();
          },
        },
        prediction(
          "A smaller capacitor",
          "The timing capacitor is 10 µF. We’ll fit one of 1 µF.",
          "What will the light do?",
          ["Flash faster", "Flash slower", "Stop"],
          0,
          "Swap it and watch.",
        ),
        {
          title: "Swap the capacitor",
          why: "A smaller jar fills and empties sooner.",
          task: "Fit the 1 µF capacitor.",
          controls: btn("try:small", "Fit 1 µF", "dark wide"),
          act: () => (c1!.uf = 1),
          chart: true,
          done: c1?.uf === 1,
          success:
            "A tenth of the time for each beat, so about ten flashes a second. Past about fifty, your eyes would see a steady glow.",
          demo: () => {
            c1!.uf = 1;
          },
        },
        quiz(
          "Set the pace",
          "One full beat takes 0.693 × (R1 + 2 × R2) × C. R1 is 10 kΩ, R2 is 68 kΩ, and the 10 µF is back.",
          "How long is one beat?",
          ["0.1 seconds", "1 second", "10 seconds"],
          1,
          "0.693 × 146,000 × 0.00001 = 1.01 seconds. The lighthouse will be pleased.",
          "R1 + 2 × R2 is 146,000 Ω, and 10 µF is 0.00001 F.",
        ),
      ];
    }
    case 17: {
      const keys =
        knobs(
          b,
          "Key A",
          [
            [0, "Let go"],
            [1, "Hold"],
          ],
          "keyA",
        ) +
        knobs(
          b,
          "Key B",
          [
            [0, "Let go"],
            [1, "Hold"],
          ],
          "keyB",
        );
      return [
        {
          title: "Both, please",
          why: "This logic chip reads two logic levels. Near 5 V means <b>yes</b> and near 0 V means <b>no</b>. A logic gate combines inputs into one output. This <b>AND gate</b> says yes only if both keys say yes.",
          task: "Get the jar to open.",
          controls: keys,
          done: on("keyA") && on("keyB") && unlocked(r),
          success:
            "Yes and yes makes yes, so the lock opens. Any other pair leaves it shut.",
          demo: set({ keyA: 1, keyB: 1 }),
        },
        quiz(
          "Just one",
          "Key A is held and key B isn’t.",
          "What does the AND gate say?",
          ["Yes", "No"],
          1,
          "It needs both. Four combinations go in, and only one opens the jar.",
          "AND is strict. How many of its inputs are yes?",
        ),
        prediction(
          "What’s no made of?",
          "When you let go of key B, a 10 kΩ <b>pull-down resistor</b> holds that input at 0 V. Suppose it wasn’t there.",
          "With key B released, what would the chip see?",
          ["Yes", "No", "It couldn’t tell"],
          2,
          "Take it out and see.",
        ),
        {
          title: "Loose ends",
          why: "An input that isn’t connected to anything isn’t “no”. It’s <b>floating</b>, and a passing hand or a cat can tip it either way.",
          task: "Hold key A only, and remove the pull-down.",
          controls: keys + btn("try:out", "Remove the pull-down", "dark wide"),
          act: () => drop("pb"),
          done:
            !has("pb") && on("keyA") && !on("keyB") && r.undecided.length > 0,
          success:
            "The lock flickers open and shut. Nothing is broken. The chip is guessing.",
          demo: () => {
            drop("pb");
            set({ keyA: 1, keyB: 0 })();
          },
        },
        {
          title: "Make “no” mean no",
          why: "The pull-down is weak, so the key easily beats it. With the key released, it’s the only thing left to listen to.",
          task: "Put the pull-down back.",
          controls: btn("try:in", "Fit 10 kΩ to 0 V", "dark wide"),
          act: () => b.parts.push(edge("pb", "J6", "Q9", 10000)),
          done: b.power && has("pb") && !r.undecided.length && !unlocked(r),
          success:
            "Locked, and it stays locked. Give every input something to listen to when nobody is pressing.",
          demo: () => {
            b.parts.push(edge("pb", "J6", "Q9", 10000));
          },
        },
      ];
    }
    case 18: {
      const buttons =
        knobs(
          b,
          "Bell",
          [
            [0, "Let go"],
            [1, "Press"],
          ],
          "bell",
        ) +
        knobs(
          b,
          "Clear",
          [
            [0, "Let go"],
            [1, "Press"],
          ],
          "clear",
        );
      const lit = (r.voltage("light", "-") ?? 0) > 3.5;
      return [
        {
          title: "Two gates in a ring",
          why: "A <b>NOR gate</b> says yes only when both inputs say no. Here each gate feeds its answer to the other. Together they form a latch that can hold an answer.",
          task: "Press the bell.",
          controls: buttons,
          done: on("bell") && !on("clear") && lit,
          fail: on("clear")
            ? "Clear is pressed too, and it wins. Let go of clear."
            : "",
          success:
            "The bell made one gate say no, which let the other say yes. The light is on.",
          demo: set({ bell: 1, clear: 0 }),
        },
        prediction(
          "Let go",
          "Nothing is pressing the bell input now, and its pull-down says no.",
          "What will the light do?",
          ["Go out", "Stay on"],
          1,
          "Let go of the bell.",
        ),
        {
          title: "It remembers",
          why: "Watch the light as you let go.",
          task: "Let go of the bell.",
          controls: buttons,
          done: !on("bell") && !on("clear") && c.step === 2 && lit,
          fail:
            !lit && !on("bell")
              ? "Clear made it forget. Let go of clear, press the bell, then let go of that."
              : "",
          success:
            "Still on. The light’s own “yes” is feeding back and holding it there. The circuit <b>remembers</b>.",
          prime: set({ bell: 1, clear: 0 }),
          demo: set({ bell: 0, clear: 0 }),
        },
        {
          title: "And forgets",
          why: "The clear button feeds the other gate.",
          task: "Press clear.",
          controls: buttons,
          done: on("clear") && !on("bell") && !lit,
          fail: on("clear") && on("bell") ? "Let go of the bell as well." : "",
          success:
            "Off, and it will stay off after you let go. Two gates and two buttons make one <b>bit</b> of memory.",
          prime: set({ bell: 1, clear: 0 }),
          demo: set({ bell: 0, clear: 1 }),
        },
        quiz(
          "Same buttons, different light",
          "Nobody is pressing anything, and the light is on.",
          "What does that tell you?",
          [
            "The bell was pressed since the last clear",
            "The bell is being pressed now",
          ],
          0,
          "With memory, you need to know what happened before as well as what’s happening now. So test the order of things.",
          "Nobody is pressing anything now. When could it have come on?",
        ),
      ];
    }
    case 19: {
      const tested = (column: number) =>
        b.black === "-" && new RegExp(`^[A-E]${column}$`).test(b.red);
      const step = (
        column: number,
        text: Pick<Card, "title" | "why" | "task" | "success">,
      ): Card => ({
        ...text,
        measure: true,
        highlight: b.black === "-" ? "red" : "black",
        done:
          tested(column) &&
          b.mode === "V" &&
          b.power &&
          (column === 13 ? volts === null : near(volts, 5)),
        fail:
          c.hit && b.red && b.black && !tested(column)
            ? `Black stays on 0 V. Red goes to column ${column}.`
            : "",
        demo: pair("-", "D" + column),
      });
      return [
        quiz(
          "Eight links, one break",
          "Eight jumpers carry +5 V from column 1 to column 17, two columns at a time. It never arrives. One jumper is wrong.",
          "Where should the first test go?",
          ["At the start", "In the middle", "At the end"],
          1,
          "The middle splits the suspects into two equal halves, whichever way the answer goes.",
          "Which test rules out the most jumpers, whatever it says?",
        ),
        step(9, {
          title: "Halve it",
          why: "Column 9 is after the fourth jumper.",
          task: "Put black on 0 V and red on column 9.",
          success:
            "5.00 V. The first four jumpers are fine. One reading cleared all of them.",
        }),
        quiz(
          "What’s left?",
          "Column 9 has its 5 V. Column 17 doesn’t.",
          "Where’s the break?",
          ["Between columns 1 and 9", "Between columns 9 and 17"],
          1,
          "Four suspects left. Halve them again.",
          "The voltage got as far as column 9.",
        ),
        step(13, {
          title: "Halve it again",
          why: "Column 13 is in the middle of what’s left.",
          task: "Move red to column 13.",
          success:
            "Floating. Nothing is holding this strip at any voltage, so the break comes before it. Two suspects left.",
        }),
        step(11, {
          title: "One more",
          why: "The break is in the fifth or the sixth jumper.",
          task: "Move red to column 11.",
          success:
            "5.00 V. So it’s the sixth jumper. Three readings, where testing in order would have taken six.",
        }),
        {
          title: "Put it right",
          why: "The sixth jumper should run from column 11 to column 13.",
          task: "Look closely, then tap the end that missed.",
          tap: (id) => {
            c.hit = id;
            if (id === part("w6")?.b) part("w6")!.b = "C13";
          },
          done: part("w6")?.b === "C13" && near(r.voltage("D17", "-"), 5),
          fail: c.hit
            ? "Follow the jumper that starts at C11. Which hole does its other end sit in?"
            : "",
          success:
            "It sat one hole short, in column 12. Now +5 V reaches the end.",
          demo: () => {
            part("w6")!.b = "C13";
          },
        },
        quiz(
          "Bigger machines",
          "Each reading halves what’s left. Programmers call this binary search.",
          "About how many readings would 1,000 links take?",
          ["10", "100", "500"],
          0,
          "2 multiplied by itself ten times is 1,024. Halving gets very powerful, very quickly.",
          "Keep halving: 500, 250, 125… how many times until one is left?",
        ),
      ];
    }
    case 20: {
      return [
        quiz(
          "What one gives, the next must accept",
          "Big circuits are small blocks joined together. This sensor block gives 1.67 V on an ordinary evening. The next chip has two input limits. It needs <b>under 1.5 V for no</b> and <b>over 3.5 V for yes</b>.",
          "Will the join work?",
          ["Yes, 1.67 V is low", "No, the chip couldn’t be sure"],
          1,
          "The moth accepted 1.67 V as low. This chip might not. That mismatch is a voltage compatibility problem.",
          "Compare 1.67 V with the chip’s limit for “no”.",
        ),
        {
          ...probe("-", "D7"),
          title: "Change the block",
          why: "A larger partner takes more of the voltage, so evening moves down.",
          task: "Fit 22 kΩ. Then measure with black on 0 V and red on D7.",
          ...swap("r", [10000, 22000]),
          done:
            part("r")?.ohms === 22000 &&
            reading("-", "D7") &&
            near(volts, 0.926),
          success: "0.93 V. That’s a clear no.",
          demo: () => {
            fit(b, "r", 22000);
            pair("-", "D7")();
          },
        },
        {
          title: "Check the other side",
          why: "Moving one end usually moves the other. In the dark the sensor is 100 kΩ.",
          task: "Leave the probes and shut the blind.",
          controls: knobs(
            b,
            "Blind",
            [
              [1, "Half"],
              [2, "Shut"],
            ],
            "light",
          ),
          ...watching("-", "D7", 4.1, b.knob.light === 2),
          success:
            "4.10 V, comfortably above 3.5. This block now works at both ends.",
          demo: () => {
            set({ light: 2 })();
            pair("-", "D7")();
          },
        },
        quiz(
          "Something heavy",
          "The chip’s output can push a few milliamps. The harbor lamp takes 40 mA.",
          "What goes between them?",
          ["A bigger resistor", "A transistor", "A capacitor"],
          1,
          "The chip steers the base through a resistor, and the transistor carries the lamp’s current.",
          "Which part lets a small current control a large one?",
        ),
        quiz(
          "One at a time",
          "You have a sensor, a switch, a timer, two gates and a lamp to join up.",
          "What’s the best order?",
          [
            "Build it all, then switch on",
            "Build a block, test it, then join the next",
          ],
          1,
          "When something goes wrong, you’ll know it’s in the last thing you added. That’s everything. The night watch is yours.",
          "If it all fails at once, where would you look?",
        ),
      ];
    }
    case 21: {
      const turn = knobs(
        b,
        "Turn signal",
        [
          [0, "Off"],
          [1, "On"],
        ],
        "turn",
      );
      const guard = () => {
        if (!has("d")) b.parts.push(diode("d", "E9", "E2"));
      };
      return [
        {
          title: "What’s in a motor",
          why: "Inside is a <b>coil</b>, a long wire wound round and round. Current through it makes a magnet, and the magnet turns the shaft. This coil’s wire adds up to 100 Ω.",
          task: "Turn the signal on.",
          controls: turn,
          done: on("turn") && ma("motor") > 20,
          success:
            "She spins. The transistor keeps 0.2 V of the 5 V, so the motor takes 4.8 V ÷ 100 Ω = 48 mA.",
          demo: set({ turn: 1 }),
        },
        prediction(
          "Now let go",
          "When the signal stops, the transistor opens in an instant. The coil still has 48 mA running through it.",
          "What will that current try to do?",
          ["Stop at once", "Keep going"],
          1,
          "Turn the signal off and see.",
        ),
        {
          title: "The kick",
          why: "This is the moment that keeps going wrong.",
          task: "Turn the signal off.",
          controls: turn,
          done: c.hit === "kick",
          success:
            "The transistor died. A coil pushes back against any sudden change, so the voltage at the collector climbed until something gave way. We’ve fitted a new one.",
          prime: set({ turn: 1 }),
          demo: () => {
            set({ turn: 0 })();
          },
        },
        quiz(
          "How hard does it push?",
          "Multiply the coil’s size, in <b>henries</b>, by the change in current. Then divide by how long the change takes. This coil is 0.1 henries, and it loses 0.048 A in about 0.00001 seconds.",
          "What’s 0.1 × 0.048 ÷ 0.00001?",
          ["4.8 V", "48 V", "480 V"],
          2,
          "480 V, if anything could hold it back. This transistor gives up at 40 V.",
          "Dividing by 0.00001 is the same as multiplying by 100,000.",
        ),
        {
          title: "Somewhere to go",
          why: "The current only needs a way round until it fades. A diode beside the motor gives it one. The stripe faces +5 V, so the diode does nothing while she spins.",
          task: "Fit the diode.",
          diagram: diagram("dancer"),
          controls: btn("try:diode", "Fit the diode", "dark wide"),
          act: guard,
          done: has("d"),
          success:
            "If the collector rises 0.7 V above the supply, the diode opens and leads the current back round to the top of the motor.",
          demo: guard,
        },
        {
          title: "On and off again",
          why: "Everything else is as it was.",
          task: "Turn the signal on, then off.",
          controls: turn,
          done: c.hit === "calm",
          success:
            "She stops and the transistor lives. The collector only reached 5.70 V. That’s the supply plus the diode’s 0.7 V.",
          prime: set({ turn: 1 }),
          demo: () => {
            set({ turn: 0 })();
          },
        },
        quiz(
          "Mind the stripe",
          "Suppose the diode went in the other way round, with its stripe at the transistor.",
          "What would happen when she’s switched on?",
          [
            "She’d spin just the same",
            "Current would run straight past the motor",
          ],
          1,
          "+5 V would pass through the diode and the transistor with nothing in the way, and trip the supply. The stripe belongs on the +5 V side.",
          "A diode lets current through toward its stripe. Where would +5 V go?",
        ),
        quiz(
          "Other coils",
          "The same thing happens wherever a transistor switches a coil.",
          "Which of these needs a diode beside it?",
          [
            "A lamp",
            "A relay, whose magnet pulls a switch shut",
            "A 1 kΩ resistor",
          ],
          1,
          "A magnet made with wire is a coil. Motors, relays and door locks all kick.",
          "Which one has a coil of wire in it?",
        ),
      ];
    }
    case 22: {
      const pulse = () => {
          part("th")!.b = "H6";
        },
        small = () => {
          part("c1")!.uf = 1;
        };
      return [
        {
          title: "Flat out",
          why: "A 555 is ticking on this board, but the transistor isn’t listening. A jumper holds its base resistor at +5 V, so the motor is always on.",
          task: "Move that jumper to pin 3, the 555’s output.",
          controls: btn("try:pulse", "Move it to pin 3", "dark wide"),
          act: pulse,
          chart: true,
          done: part("th")?.b === "H6",
          success:
            "Now she lurches. Each pulse keeps the motor on for 0.3 seconds. That’s the pulse width. Then it’s off for 0.15 seconds.",
          demo: pulse,
        },
        prediction(
          "Ten times as often",
          "A capacitor a tenth the size makes every pulse ten times shorter. The gaps shrink just as much.",
          "How will the train run?",
          ["Smoothly, at one speed", "Flat out", "Not at all"],
          0,
          "Swap it and see.",
        ),
        {
          title: "Too quick to follow",
          why: "A train is heavy. It can’t stop and start 22 times a second.",
          task: "Fit the 1 µF capacitor.",
          controls: btn("try:small", "Fit 1 µF", "dark wide"),
          act: small,
          chart: true,
          done: part("c1")?.uf === 1,
          success:
            "Smooth, at about two thirds of full speed. The motor switches between on and off, and the train feels the average.",
          demo: small,
        },
        quiz(
          "Work out the share",
          "The capacitor fills through R1 and R2, and the motor is on. It empties through R2 alone, and the motor is off. So the share spent on is (R1 + R2) ÷ (R1 + 2 × R2).",
          "Both are 22 kΩ. What’s the share?",
          ["50%", "67%", "100%"],
          1,
          "44 ÷ 66 is 67%. The capacitor cancels out. It sets how often, and the resistors set how much.",
          "R1 + R2 is 44. R1 + 2 × R2 is 66.",
        ),
        {
          ...probe("-", "J6"),
          title: "What a meter sees",
          why: "Pin 3 jumps between 0 V and 4.9 V. A meter is as slow as a train.",
          task: "Measure pin 3. Black on 0 V, red on J6. Wait for the reading to settle.",
          done: reading("-", "J6") && volts !== null && c.hit === "steady",
          success:
            "It settles near 3.2 V, about 67% of 4.9 V. A steady reading can hide a very busy wire, which is why the chart is useful.",
          demo: pair("-", "J6"),
        },
        prediction(
          "Change the share",
          "R1 only helps with filling, while the motor is on.",
          "What will a larger R1 do?",
          ["Speed the train up", "Slow it down", "Nothing"],
          0,
          "Try 68 kΩ.",
        ),
        {
          title: "A longer push",
          why: "R1 is the resistor from the top rail.",
          task: "Swap R1 for 68 kΩ.",
          ...swap("r1", [22000, 68000]),
          chart: true,
          done: part("r1")?.ohms === 68000,
          success:
            "(68 + 22) ÷ (68 + 44) is 80%. Look at the chart. The pulses got longer and the gaps stayed the same.",
          demo: () => fit(b, "r1", 68000),
        },
        quiz(
          "Why not a resistor?",
          "A resistor in the motor’s path would slow it down as well, by keeping some of the voltage for itself.",
          "Where would that share of the energy go?",
          ["Into heat", "Back to the supply"],
          0,
          "Pulsing avoids that. Fully on, the transistor keeps only 0.2 V. Fully off, no current flows. It’s called <b>pulse-width modulation</b>, or PWM, and it dims most of the lights around you.",
          "Remember the half-on transistor that kept 2.4 V for itself.",
        ),
      ];
    }
    case 23: {
      const corners: [string, string][] = [
        ["tl", "Top left"],
        ["tr", "Top right"],
        ["bl", "Bottom left"],
        ["br", "Bottom right"],
      ];
      const shut = corners.map(([id]) => id).filter(has),
        motor = ma("motor");
      const toggles = corners
        .reduce<[string, string][][]>(
          (rows, [id, name], i) => {
            rows[i >> 1].push([
              "try:" + id,
              (has(id) ? "Open " : "Close ") + name.toLowerCase(),
            ]);
            return rows;
          },
          [[], []],
        )
        .map((row) => knobs(b, "", row))
        .join("");
      const flick = (id: string) => {
        if (has(id)) drop(id);
        else b.parts.push(switches[id]());
        b.power = true;
      };
      const only = (...ids: string[]) => {
        drop(...Object.keys(switches));
        b.parts.push(...ids.map((id) => switches[id]()));
        b.power = true;
      };
      const crossed = b.trip
        ? "Those two make a short circuit. Open one of them."
        : "";
      const turnOver = () => {
        const [l, r] = [part("ml")!, part("mr")!];
        [l.b, r.b] = [r.b, l.b];
      };
      return [
        {
          title: "Swap the ends",
          why: "The current goes in at Motor 1 and out at Motor 2, and the curtain opens. A motor turns whichever way its current flows.",
          task: "Swap the motor’s two leads.",
          controls: btn("try:swap", "Swap the leads", "dark wide"),
          act: turnOver,
          done: part("ml")?.b === "A12" && motor < -40,
          success:
            "The curtain closes. This is motor reversal. The same supply sends current through the motor the other way.",
          demo: turnOver,
        },
        {
          title: "Four switches",
          why: "Nobody wants to swap leads during a show. Put a switch in each corner instead. On this board, a jumper is a closed switch.",
          task: "Close two switches so the curtain opens. Current should go from Motor 1 to Motor 2.",
          diagram: bridge(shut),
          controls: toggles,
          act: flick,
          done: motor > 40,
          fail:
            crossed ||
            (motor < -40
              ? "That works, but the curtain is closing. Try the other corners."
              : ""),
          success:
            "Top left and bottom right. The current comes down one side, crosses the motor and leaves by the other. The drawing looks like an H, so this is called an <b>H-bridge</b>.",
          demo: () => only("tl", "br"),
        },
        {
          title: "And back",
          why: "The other two corners are still unused.",
          task: "Make the curtain close.",
          diagram: bridge(shut),
          controls: toggles,
          act: flick,
          done: motor < -40,
          fail: crossed,
          success:
            "Top right and bottom left. No leads were moved, and the current crosses the motor from right to left.",
          demo: () => only("tr", "bl"),
        },
        prediction(
          "One side only",
          "All four switches are open again. Look at the two on the left, one above the other.",
          "What happens if both of those close?",
          ["Nothing", "The curtain opens", "+5 V meets 0 V"],
          2,
          "It’s safe to try here.",
        ),
        {
          title: "The pair to avoid",
          why: "The supply will switch itself off if it has to.",
          task: "Close top left and bottom left.",
          diagram: bridge(shut),
          controls: toggles,
          act: flick,
          done: c.shorted && leftShort(b),
          fail: b.trip
            ? "Open the other switches, then close only top left and bottom left."
            : "",
          success:
            "The supply tripped. The current went straight down one side without passing the motor. This is <b>shoot-through</b>, and in a bigger machine it destroys both switches.",
          demo: () => {
            only("tl", "bl");
          },
        },
        quiz(
          "A transistor up top",
          "Transistors can be the switches. The bottom two are the kind you know, called <b>NPN</b>. The emitter is at 0 V, and pushing current into the base turns it on. The top two are <b>PNP</b>. The emitter is at +5 V, and drawing current out of the base turns it on.",
          "How do you switch on a top one?",
          [
            "Join its base to +5 V through a resistor",
            "Join its base to 0 V through a resistor",
          ],
          1,
          "Current leaves the base toward something lower. The base settles 0.7 V below the emitter, at 4.3 V.",
          "The current has to come out of the base. Which way is downhill?",
        ),
        quiz(
          "One wakes the other",
          "Here’s a neat trick. Each top base has a resistor to the <b>opposite</b> side of the motor. Now the bottom right transistor switches on, and pulls the right side of the motor down to nearly 0 V.",
          "Which top transistor does that switch on?",
          ["Top left", "Top right"],
          0,
          "Top left, the very one that’s needed. So two buttons can work all four transistors.",
          "Look for the base whose resistor goes to the right side.",
        ),
        quiz(
          "Enough push",
          "The motor takes 46 mA and each transistor multiplies by 50, so a base needs at least 0.92 mA. A top base resistor gets 5 − 0.7 − 0.2 = 4.1 V.",
          "Which resistor is small enough?",
          ["1 kΩ", "10 kΩ"],
          0,
          "4.1 V ÷ 1 kΩ is 4.1 mA, more than four times what it needs. 10 kΩ would give 0.41 mA and leave it half on.",
          "Divide 4.1 V by each and compare with 0.92 mA.",
        ),
        quiz(
          "The sign tells you",
          "Red is on Motor 1 and black is on Motor 2. While the curtain opens, the meter reads 4.60 V.",
          "What will it read while the curtain closes?",
          ["4.60 V", "0 V", "−4.60 V"],
          2,
          "The higher side is now Motor 2, so red minus black is negative. That minus sign is how you’ll know the direction changed.",
          "The meter reads red minus black. Which side is higher now?",
        ),
      ];
    }
  }
  return [];
}

/** The next thing to work on: the first unfinished repair, or the lesson it’s waiting for. */
export const upNext = (s: State) => projects.find((p) => !s.done.includes(p));
export function opened(s: State, p: Project) {
  const i = projects.indexOf(p),
    lesson = lessonFor(p);
  return (
    s.done.includes(p) ||
    ((!i || s.done.includes(projects[i - 1])) &&
      (!lesson || s.course.completed.includes(lesson)))
  );
}
/** Where finishing a lesson leads. */
export function afterLesson(s: State, lesson: number): Job | number {
  const own = projectAfter(lesson);
  if (own && !s.done.includes(own) && opened(s, own)) return own;
  const next = upNext(s) ?? own!;
  if (s.done.includes(next)) return `${own ?? next}Lab`;
  return opened(s, next) ? next : lessonFor(next);
}
