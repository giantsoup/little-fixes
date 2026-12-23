import type { Kind } from "./cast";
import type { Board, State } from "./game";
import type { Result } from "./circuit";
import {
  charted,
  filled,
  owlDrops,
  proven,
  sheets,
  spec,
  works,
} from "./bench";
import { diagram, hasDiagram, pinout } from "./diagrams";
import { fixtures, jukeFaults, projects, type Project } from "./jobs";
import { btn, escape, feedback, ib, knobs, predictionFeedback } from "./ui";

type Prediction = {
  ask: string;
  options: string[];
  answer: string;
  known: (b: Board) => boolean;
  /** Said once the bench has shown the answer. */
  why: string;
};
type Page = {
  title: string;
  quote: string;
  brief: string;
  predict?: Prediction;
  /** How the test sheet gets filled in. */
  how?: string;
  hints: [string, string, string];
};
const seen = (key: string) => (b: Board) => b.sheet[key] !== undefined;

export const pages: Partial<Record<Kind, Page>> = {
  owl: {
    title: "The owl with one eye",
    quote: "She used to watch me with both eyes. Now she’s winking.",
    brief:
      "Give each eye 4–5 mA. Each one should stay lit when you unplug the other. Amber uses 2 V and blue uses 3 V.",
    predict: {
      ask: "On the original board, what happens to blue when you unplug amber?",
      options: ["Light up", "Stay dark"],
      answer: "Light up",
      known: seen("blueAlone"),
      why: "On the original board, both eyes shared one resistor. Amber held that shared point at 2 V, and blue needs 3 V.",
    },
    hints: [
      "Trace both eyes back to +5 V. How many resistors do they pass?",
      "Each eye needs a resistor of its own. For blue, 5 V − 3 V leaves 2 V. Divide by 0.0045 A.",
      "Take out the jumper from C6 to C11 and the 330 Ω resistor. Fit 680 Ω from D2 to D6, and 470 Ω from B2 to B11.",
    ],
  },
  lantern: {
    title: "The thirsty lantern",
    quote: "It works perfectly. It just eats batteries.",
    brief:
      "The lamp should take 4–5 mA, and so should the whole lantern. Lift a lead and bridge the gap with the meter on mA.",
    predict: {
      ask: "The lamp looks normal. How much will the supply be giving?",
      options: ["About 4 mA", "A lot more"],
      answer: "A lot more",
      known: seen("total"),
      why: "The supply feeds every path, including one that does nothing useful.",
    },
    how: "Break the loop, bridge the gap with the probes on mA, and the sheet notes the reading.",
    hints: [
      "Measure the total first. Lift the red lead out of A2, then put red on +5 V and black on A2’s strip.",
      "The lamp takes 4.41 mA. Subtract that from the total. Which other parts touch the same strip as the 680 Ω resistor?",
      "The 330 Ω resistor from I2 to I8 runs straight from the supply to 0 V. Take it out and close the loop again.",
    ],
  },
  music: {
    title: "The fussy music box",
    quote: "It only plays if you give it 3.3 volts. It sulks at anything else.",
    brief:
      "Make 3.2–3.4 V from the 5 V supply, with the box connected. The box behaves like a 10 kΩ resistor.",
    predict: {
      ask: "Will connecting the box change your voltage?",
      options: ["It drops", "It stays put", "It rises"],
      answer: "It drops",
      known: (b) => seen("alone")(b) && seen("loaded")(b),
      why: "The box gives current a second path beside the lower resistor, so the lower share shrinks.",
    },
    how: "Keep the probes on Box + and 0 V, with the box unplugged and then connected.",
    hints: [
      "You need a divider. The upper resistor goes from +5 V to Box +, and the lower one from Box + to 0 V.",
      "The lower one should be about twice the upper one. If the voltage sags with the box connected, use smaller values.",
      "Try 1 kΩ from B2 to B7 and 2.2 kΩ from C7 to C13. Measure from A7’s strip to 0 V.",
    ],
  },
  torch: {
    title: "The traveling torch",
    quote: "I put the batteries in backwards again. This is my third torch.",
    brief:
      "Let backwards batteries do no harm. Forwards, the lamp still needs 4–5 mA.",
    predict: {
      ask: "Add a diode and keep 680 Ω. What will the lamp’s current do?",
      options: ["Rise", "Fall", "Stay the same"],
      answer: "Fall",
      known: (b) =>
        seen("forward")(b) && b.parts.some((p) => p.kind === "diode"),
      why: "The diode keeps 0.7 V, so the resistor gets 2.3 V rather than 3 V.",
    },
    how: "Put the probes on either side of the resistor. The sheet works out the current. Then turn the batteries around and back.",
    hints: [
      "A diode in the loop blocks backwards current. The stripe faces 0 V.",
      "Now the resistor gets 5 − 2 − 0.7 = 2.3 V. Divide that by 0.0045 A and pick the nearest part.",
      "Swap the jumper from E11 to E16 for a diode, stripe at column 16. Swap 680 Ω for 470 Ω.",
    ],
  },
  badge: {
    title: "The batch of twenty",
    quote: "I need twenty badges. All of them have to work, not just yours.",
    brief:
      "Every badge needs 3–5 mA. Supplies run from 4.75 to 5.25 V, and resistors can be 5% off either way.",
    predict: {
      ask: "Yours reads 4.41 mA. Will 680 Ω do for all twenty?",
      options: ["Yes", "No"],
      answer: "No",
      known: (b) => (b.sheet.most ?? 0) > 5 || b.sheet.batch === 20,
      why: "At 5.25 V with a low resistor it reaches 5.03 mA.",
    },
    how: "Set the supply and the resistor to the worst pair at each end. Then build twenty.",
    hints: [
      "Find the brightest badge first. Set the supply and the resistor to whatever pushes the most current.",
      "680 Ω goes just over 5 mA and 1 kΩ falls under 3 mA. The answer is between them.",
      "Swap 680 Ω for 820 Ω. It gives 3.19 to 4.17 mA everywhere. Then build twenty.",
    ],
  },
  moth: {
    title: "The moth night-light",
    quote: "It should glow at bedtime. Not at lunchtime.",
    brief:
      "The moth sleeps below 2 V and glows above 3 V. Pick the resistor that partners its light sensor.",
    predict: {
      ask: "Why isn’t 2.5 V good enough at bedtime?",
      options: ["It’s between the limits", "It’s too high"],
      answer: "It’s between the limits",
      known: () => true,
      why: "Between 2 and 3 V the moth might do either. Aim well past the limit.",
    },
    how: "Keep the probes on Moth in and 0 V while you move the blind.",
    hints: [
      "Measure from Moth in to 0 V with the blind open, half shut and shut. Which reading is wrong?",
      "The sensor is 1 kΩ in bright light, 5 kΩ in the evening and 100 kΩ in the dark. Its partner should sit between 5 and 100 kΩ.",
      "Swap the 1 kΩ from D2 to D7 for 10 kΩ. Then measure all three light levels again.",
    ],
  },
  clock: {
    title: "The clock with a heavy lamp",
    quote:
      "The chime signal is there. It just isn’t strong enough for the lamp.",
    brief:
      "The lamp takes 40 mA. The chime signal can give 5 mA at most. Let the transistor carry the lamp’s current.",
    how: "With the chime on, measure across the base resistor, then Lamp + to Lamp −, then collector to emitter. Turn the chime off last.",
    hints: [
      "The lamp goes between +5 V and the transistor’s collector. The emitter goes to 0 V.",
      "The chime feeds the base through a resistor. (5 − 0.7) ÷ R should be over 0.8 mA with room to spare, and under 5 mA.",
      "Lamp + to B2, Lamp − to A9, 1 kΩ from D5 to D10, and a jumper from D11 to D16. Then turn the chime on.",
    ],
  },
  alarm: {
    title: "The sleepy alarm clock",
    quote: "Five more minutes. All right, five seconds.",
    brief:
      "Start sends 5 V. The clock should wake about five seconds later, when Wake reaches 3.2 V. Prove it three times in a row.",
    predict: {
      ask: "Press Start again without emptying the capacitor. The next nap will be…",
      options: ["Shorter", "The same", "Longer"],
      answer: "Shorter",
      known: (b) => b.measured,
      why: "It started part full, so it had less filling to do.",
    },
    how: "Each press of Start fills in one run.",
    hints: [
      "Start goes through a resistor to Wake. A capacitor goes from Wake to 0 V.",
      "Reaching 3.2 V takes about R × C. You want close to 5 seconds. 100 µF is 0.0001 F.",
      "Fit 47 kΩ from C4 to C9, and 100 µF from D9 to D16. Empty the capacitor before every run.",
    ],
  },
  lighthouse: {
    title: "The lighthouse",
    quote:
      "First it was dark. Then it wouldn’t stop flickering. The ships are complaining.",
    brief:
      "One flash a second, within a tenth. Check the chip’s power before anything else.",
    predict: {
      ask: "Fit a larger timing resistor. How will it flash?",
      options: ["Faster", "Slower"],
      answer: "Slower",
      known: (b) => (b.sheet.period ?? 0) > 0.5,
      why: "The capacitor fills and empties through it, so each beat takes longer.",
    },
    how: "Put the probes on pins 8 and 1. Then hold the chart, drag A and B to the start of two flashes, and record.",
    hints: [
      "Measure from pin 8 to pin 1. If the chip has no power, look closely at the jumper to pin 8.",
      "Pin 8 is E6. Once it runs, one beat takes 0.693 × (10,000 + 2 × R) × 0.00001 seconds. What should R be?",
      "Move the plug in A5 to A6. Swap the 6.8 kΩ from A7 to A12 for 68 kΩ.",
    ],
  },
  jar: {
    title: "The two-key cookie jar",
    quote:
      "It should take both of us. Sometimes it opens when the cat walks past.",
    brief:
      "Only both keys together should open it. Check every pair twice, since one lucky pass proves nothing.",
    how: "Set the keys, then check the pair. Come back to each pair for its second check.",
    hints: [
      "Hold key A and leave key B alone. Watch the lock for a few seconds.",
      "One input has a resistor holding it at 0 V when its key is released. The other has nothing.",
      "Fit 10 kΩ from J6 to the bottom rail. Q9 is free.",
    ],
  },
  doorbell: {
    title: "The doorbell that remembers",
    quote: "I was in the garden. Did anyone call?",
    brief:
      "One press turns the light on, and it stays on until you clear it. Go through the steps in order.",
    predict: {
      ask: "Press both at once. What will the light do?",
      options: ["On", "Off"],
      answer: "Off",
      known: seen("both"),
      why: "Clear forces the light’s own gate to say no, whatever the bell does. Whichever button you let go last decides what’s remembered.",
    },
    how: "Press Clear once, then follow the lines from the top.",
    hints: [
      "The light flickers because each gate has one input connected to nothing.",
      "Each NOR gate’s output should go to the other gate’s free input.",
      "Add two jumpers. G5 to G10, and I8 to I7.",
    ],
  },
  jukebox: {
    title: "The haunted jukebox",
    quote: "Three people have fixed it. That’s rather the problem.",
    brief:
      "It should flash once a second with a coin in, and rest without one. Two things are wrong. Find both, name them, then fix them.",
    how: "Name both faults, fix them, put a coin in, then test.",
    hints: [
      "Split it in half. Is pin 3 of the 555 ticking once a second? That tells you which side to search.",
      "Check that each chip has 5 V between its power legs. Then check each input, the LED’s direction, and every plug against its strip.",
      "",
    ],
  },
  watch: {
    title: "The night watch",
    quote:
      "When it’s dark and the watch is set, flash the harbor lamp. Otherwise, let it sleep.",
    brief:
      "No drawing this time. The 555 is already ticking on pin 3. The lamp takes 40 mA and its other side is already at +5 V. The sensor’s other side is at 0 V.",
    hints: [
      "Work in blocks. A sensor divider makes “dark”. One gate joins it with Set. The second gate joins that with the 555. A transistor drives the lamp.",
      "The gates need under 1.5 V for no and over 3.5 V for yes. In the evening the sensor is 5 kΩ, so 10 kΩ gives 1.67 V. Go larger. Set needs a pull-down.",
      "22 kΩ P5 to A8, Sensor to B8, C8 to G1, Set to G2, 10 kΩ J2 to Q5, G3 to G4, H11 to H5, 1 kΩ I6 to I13, H13 to D15, D16 to Q14, Lamp − to A14.",
    ],
  },
  dancer: {
    title: "The music-box dancer",
    quote:
      "She spun once, beautifully. Then her transistor died. So did the next two.",
    brief:
      "The Turn signal starts and stops her. Keep the kick at the transistor’s collector under 10 V, and prove it with three starts and stops.",
    predict: {
      ask: "Turn goes off. What will the current in the motor’s coil try to do?",
      options: ["Stop at once", "Keep going"],
      answer: "Keep going",
      known: (b) => seen("died")(b) || seen("kick")(b),
      why: "A coil pushes back against any sudden change. With nowhere to go, its push climbs past 40 V.",
    },
    how: "Turn her on and put the probes on Motor + and Motor −. Then turn her off. The sheet catches the highest voltage by itself.",
    hints: [
      "It only goes wrong as she stops. Where can the motor’s current go once the transistor has let go?",
      "Give it a loop of its own. A diode across the motor does that, and stays out of the way while she spins. Which end should face +5 V?",
      "Fit a diode from E9 to E2, with its stripe at E2. Then turn her on and off three times.",
    ],
  },
  train: {
    title: "The train with one speed",
    quote: "It’s either parked or it’s in the soup. Can’t it just… trundle?",
    brief:
      "Run at 55–63% of full speed, with at least 20 pulses a second so it doesn’t lurch. The 555 is already ticking.",
    predict: {
      ask: "Fit a capacitor a tenth the size. What happens to the average speed?",
      options: ["It rises", "It falls", "It stays the same"],
      answer: "It stays the same",
      known: (b) => (b.sheet.pulses ?? 0) > 5,
      why: "Each pulse gets shorter, and so does each gap. The share of time spent on hasn’t changed.",
    },
    how: "Switch on, watch the chart, then run a lap to fill in the sheet.",
    hints: [
      "Follow the transistor’s base back through its resistor and the blue jumper. What is it listening to?",
      "One beat takes 0.693 × (R1 + 2 × R2) × C, and the motor is on for (R1 + R2) ÷ (R1 + 2 × R2) of it. R1 is 10 kΩ. Work out the share for each R2 in the bins.",
      "Move the jumper’s end from P10 to H6, which is pin 3. Swap 68 kΩ from A5 to A9 for 22 kΩ. Swap 10 µF for 1 µF. That’s about 59%, 27 times a second.",
    ],
  },
  curtain: {
    title: "The curtain that only opens",
    quote:
      "Lovely for the first act. After that we have to send someone up a ladder.",
    brief:
      "Open already works. Make Close send the current through the motor the other way, with 4–5 V across it both times. Never hold both.",
    predict: {
      ask: "What would happen if you held Open and Close together?",
      options: ["The curtain stays still", "The supply trips"],
      answer: "The supply trips",
      known: seen("both"),
      why: "All four transistors switch on, and each side becomes a path straight from +5 V to 0 V.",
    },
    how: "Put red on Motor 1 and black on Motor 2, and leave them there. Hold Open, let go, then hold Close.",
    hints: [
      "The board is nearly a mirror image. Compare the half that works with the half that doesn’t, one connection at a time.",
      "Three things on the right have no twin on the left: the resistor from Open to its transistor, that transistor’s path to 0 V, and the long resistor that wakes the top transistor on the other side.",
      "Fit 1 kΩ from G8 to G4, a jumper from J3 to Q3, and 1 kΩ from D5 to D14.",
    ],
  },
};
export const titleOf = (k: Project) =>
  k === "robot"
    ? "The dark eye"
    : k === "radio"
      ? "Pocket radio"
      : pages[k]!.title;

const jukeFix = [
  "Move the plug in H10 to H11.",
  "Swap the 6.8 kΩ resistor from A5 to A9 for 68 kΩ.",
  "Swap the LED’s two leads.",
  "Fit a jumper from J17 to the bottom rail.",
  "Fit 10 kΩ from J12 to the bottom rail.",
];

/** Switches and buttons that belong to one job. */
function controls(k: Kind, b: Board, twenty: number[]) {
  const { sheet } = b;
  const hold = (label: string, key: string) =>
    knobs(
      b,
      label,
      [
        [0, "Let go"],
        [1, "Hold"],
      ],
      key,
    );
  const plug = (id: string, label: string) =>
    btn(
      "unplug:" + id,
      (b.out === id ? "Plug in " : "Unplug ") + label,
      b.out === id ? "dark" : "soft",
      "Unplug",
    );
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
  switch (k) {
    case "owl":
      return `<div class="row knobs">${plug("amber", "amber")}${plug("blue", "blue")}</div>`;
    case "music":
      return `<div class="knobs">${plug("box", "the music box")}</div>`;
    case "torch":
      return knobs(
        b,
        "Batteries",
        [
          [0, "Right way"],
          [1, "Backwards"],
        ],
        "reverse",
      );
    case "badge":
      return (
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
            [-1, "−5%"],
            [0, "Exact"],
            [1, "+5%"],
          ],
          "drift",
        ) +
        btn("twenty", "Build twenty", "soft wide") +
        (twenty.length
          ? `<div class="batch" role="img" aria-label="${twenty.filter((v) => v >= 3 && v <= 5).length} of 20 badges work">${twenty
              .map(
                (v) =>
                  `<i class="${v >= 3 && v <= 5 ? "" : "bad"}">${v.toFixed(2)}</i>`,
              )
              .join("")}</div>`
          : "")
      );
    case "moth":
      return blind;
    case "clock":
      return knobs(
        b,
        "Chime",
        [
          [0, "Off"],
          [1, "On"],
        ],
        "signal",
      );
    case "alarm":
      return (
        '<div class="row knobs">' +
        btn(
          "start",
          b.knob.start ? "Running…" : "Start",
          "dark",
          undefined,
          b.knob.start ? "disabled" : "",
        ) +
        btn("empty", "Empty the capacitor", "soft") +
        "</div>"
      );
    case "jar":
      return (
        hold("Key A", "keyA") +
        hold("Key B", "keyB") +
        btn("checkKeys", "Check this pair", "soft wide")
      );
    case "doorbell":
      return hold("Bell", "bell") + hold("Clear", "clear");
    case "jukebox":
      return (
        knobs(
          b,
          "Coin slot",
          [
            [0, "Empty"],
            [1, "Coin in"],
          ],
          "coin",
        ) +
        (sheet.named
          ? ""
          : `<h3 class="small">What’s wrong? Pick two.</h3><div class="blame">${jukeFaults
              .map((f, i) =>
                btn(
                  "blame:" + i,
                  f,
                  b.blame.includes(i) ? "dark" : "soft",
                  undefined,
                  `aria-pressed="${b.blame.includes(i)}"`,
                ),
              )
              .join("")}</div>` +
            btn(
              "name",
              "Name the faults",
              "soft wide",
              undefined,
              b.blame.length === 2 ? "" : "disabled",
            )) +
        (sheet.tries && !sheet.named
          ? feedback(
              "retry",
              "At least one of those isn’t it. Test before you guess again.",
            )
          : "") +
        btn("play", "Test the jukebox", "soft wide")
      );
    case "dancer":
      return knobs(
        b,
        "Turn",
        [
          [0, "Off"],
          [1, "On"],
        ],
        "turn",
      );
    case "train":
      return btn("lap", "Run a lap", "soft wide");
    case "curtain":
      return hold("Open", "open") + hold("Close", "close");
    case "watch":
      return (
        blind +
        knobs(
          b,
          "Watch",
          [
            [0, "Off"],
            [1, "Set"],
          ],
          "set",
        )
      );
  }
  return "";
}

const tick = (ok: boolean) =>
  `<i class="mark ${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</i>`;
function sheet(k: Kind, b: Board, news: string[], active?: string) {
  if (k === "watch") return watchSheet(b);
  let comment = "";
  const rows = sheets[k]!.map(({ key, label, goal, unit, ok, miss }) => {
    const v = b.sheet[key],
      known = v !== undefined;
    if (known && !ok(v) && miss) comment ||= miss(v);
    const [, times] = /^of (\d+)$/.exec(unit) ?? [];
    const withUnit = (v = "") => v + (unit === "%" ? "" : " ") + unit;
    const digits =
      key === "period"
        ? 2
        : unit === "s" || unit === "a second"
          ? 1
          : times || unit === "%"
            ? 0
            : 2;
    const value = !unit ? "" : withUnit(v?.toFixed(digits).replace("-", "−"));
    const wants =
      goal && (times ? goal : goal === "measure it" ? goal : withUnit(goal));
    return `<tr${active === key ? ' aria-current="step"' : ""} class="${news.includes(key) ? "fresh" : ""}"><td>${label}${wants ? `<small>${wants}</small>` : ""}</td><td>${known ? value : "—"}</td><td>${!known ? "" : v && Number(times) < 4 && v < Number(times) ? '<i class="mark half" title="More to go">✓</i>' : tick(ok(v))}</td></tr>`;
  }).join("");
  const { total, lamp, other } = b.sheet;
  if (k === "lantern" && total > 5 && lamp)
    comment = `${total.toFixed(2)} − ${lamp.toFixed(2)} leaves ${(total - lamp).toFixed(2)} mA going somewhere else.${other ? " And you’ve found it." : ""}`;
  return `<table class="sheet"><caption>Test sheet</caption>${rows}</table>${comment ? `<p class="small miss">${comment}</p>` : ""}`;
}
/** The last job's sheet starts blank. The player writes what each case should do. */
function watchSheet(b: Board) {
  const rows = spec.map(({ light, set }) => {
    const key = `${light}${set}`,
      want = b.sheet["e" + key],
      got = b.sheet["r" + key];
    return `<tr><td>${["Bright", "Evening", "Dark"][light]}<small>watch ${set ? "set" : "off"}</small></td><td>${btn("expect:" + key, want ? ["", "Dark", "Flash"][want] : "Lamp ?", want === 2 ? "dark" : "soft")}</td><td>${got === undefined ? "" : tick(got === 1)}</td></tr>`;
  });
  const ready = spec.every(({ light, set }) => b.sheet[`e${light}${set}`]);
  return `<table class="sheet"><caption>Your tests</caption>${rows.join("")}</table>${btn("runTests", "Run my tests", "soft wide", undefined, ready ? "" : "disabled")}${ready ? "" : '<p class="small">Tap each line to say what the lamp should do.</p>'}`;
}

function payoff(k: Kind, b: Board) {
  if (k === "lantern")
    return "A 2,000 mAh battery used to last about 102 hours. Now it lasts about 453.";
  if (k === "jukebox")
    return b.sheet.gold
      ? "You named both faults at the first attempt. That’s a gold stamp."
      : "Both faults found and fixed.";
  if (k === "watch")
    return "It passed your tests and the hidden ones, with parts 5% off in either direction.";
  if (k === "dancer")
    return "The kick stops at 5.70 V now. That’s the supply, plus the diode’s 0.7 V.";
  if (k === "train")
    return "The transistor is fully on or fully off, so almost nothing is wasted as heat.";
  if (k === "curtain")
    return "Four transistors and two buttons, and nobody needs the ladder.";
  return "Every line on the sheet passes.";
}

/** Follow the player's wiring and completed tests, in either test order. */
export function owlGuide(b: Board, r: Result) {
  const rows = sheets.owl!;
  const pending = rows.findIndex(
    ({ key, ok }) => b.sheet[key] === undefined || !ok(b.sheet[key]),
  );
  const titles = [
    "Light both eyes",
    "Measure amber",
    "Measure blue",
    "Test blue alone",
    "Test amber alone",
    "Finish the repair",
  ];
  const step = works("owl", b) ? 1 : pending < 0 ? 6 : pending + 2;
  const guide = (text: string, targets: string[] = []) => ({
    step,
    title: titles[step - 1],
    text,
    targets,
    row: rows[step - 2]?.key,
  });
  if (b.trip) return guide(b.trip);
  if (step === 1) {
    if (b.out)
      return guide(
        `Tap Plug in ${b.out}. Turn off the power before changing the wiring.`,
      );
    if (b.power)
      return guide(
        "Check the currents below the board. Each eye needs 4–5 mA. Turn off the power to change the wiring.",
      );
    return guide(
      "Give each eye its own resistor and a path back to 0 V. Aim for 4–5 mA each. Need help? Open a hint below.",
    );
  }
  if (b.out)
    return guide(
      `Tap Plug in ${b.out}. ` +
        (step === 6
          ? "Both eyes must be lit to stamp the ticket."
          : step <= 3
            ? "Measure with both eyes connected."
            : "Reconnect both eyes before the next test."),
    );
  if (step <= 3 && b.mode !== "V")
    return guide(
      "Select V on the meter. The sheet divides the voltage across the resistor by its resistance to find the current.",
    );
  if (!b.power)
    return guide("Turn on the 5 V supply with both eyes connected.");
  if (step === 6)
    return guide(
      "It works! All four checks passed. Tap Stamp ticket to finish.",
    );
  if (step <= 3) {
    const eye = step === 2 ? "amber" : "blue";
    const group = owlDrops(b, r, eye)[0];
    if (!group)
      return guide(
        `Measure the voltage across the resistors in the ${eye} path with both eyes plugged in.`,
      );
    const [p] = group;
    // Prefer open holes on the same strips, even when the resistor is reversed.
    const hole = (id: string) =>
      [...(id[0] <= "E" ? "EDCBA" : "FGHIJ")]
        .map((row) => row + id.slice(1))
        .find((h) => !b.parts.some((part) => part.a === h || part.b === h)) ??
      id;
    const [hot, cold] =
      (r.voltage(p.a, p.b) ?? 0) >= 0 ? [p.a, p.b] : [p.b, p.a];
    const red = hole(hot),
      black = hole(cold);
    const part =
      group.length === 1 ? `${p.ohms} Ω resistor` : "parallel resistors";
    const expected = `Expect ${Math.abs(r.voltage(hot, cold)!).toFixed(2)} V across the ${part}. The sheet converts that to ${r.mA[eye].toFixed(2)} mA.`;
    if (b.red && r.continuity(b.red, hot))
      return guide(`Leave red in place. Drag black to ${black}. ${expected}`, [
        black,
      ]);
    if (b.black && r.continuity(b.black, cold))
      return guide(`Leave black in place. Drag red to ${red}. ${expected}`, [
        red,
      ]);
    return guide(`Drag red to ${red} and black to ${black}. ${expected}`, [
      red,
      black,
    ]);
  }
  const [remove, keep] = step === 4 ? ["amber", "blue"] : ["blue", "amber"];
  return guide(
    `Tap Unplug ${remove}. The ${keep} eye should stay lit at 4–5 mA. The sheet records this automatically.`,
  );
}

export type Extras = {
  owl?: ReturnType<typeof owlGuide>;
  schem: boolean;
  legs: boolean;
  twenty: number[];
  gap: string;
  held: boolean;
  /** Sheet lines that have just been filled in. */
  news: string[];
  /** The bench's status line, which knows what's still moving. */
  line: string;
};
export function ticket(s: State, b: Board, x: Extras) {
  const lab = s.job.endsWith("Lab"),
    k = s.job.replace("Lab", "") as Project,
    page = pages[k]!,
    { predict } = page,
    chart = charted(k),
    number = String(projects.indexOf(k) + 1).padStart(2, "0");
  const repaired = !lab && proven(k, b);
  let html = `<div class="topline"><span class="eyebrow tag">${lab ? "Free play" : "Job " + number}</span>${ib("collapse", "Collapse notebook", "PanelLeftClose")}</div><h2>${page.title}</h2>`;
  html += lab
    ? "<p>Experiment on this copy. Your stamped repair stays safe.</p>"
    : `<p class="quote">“${page.quote}”</p><p>${page.brief}</p>`;
  const guide = x.owl
    ? `<div class="owlGuide small" role="status"><span class="eyebrow">Step ${x.owl.step} of 6</span><b>${x.owl.title}</b>${escape(x.owl.text)}</div>`
    : "";
  if (repaired)
    html +=
      (guide ||
        feedback("complete", payoff(k, b)).replace(
          "Step complete",
          "It works!",
        )) +
      btn(
        "stamp",
        b.sheet.gold ? "Gold stamp" : "Stamp ticket",
        "orange wide",
        "Check",
      );
  const buttons = controls(k, b, x.twenty);
  html +=
    guide && !repaired
      ? `<div class="owlTest">${guide}${buttons}</div>`
      : buttons;
  if (chart)
    html +=
      '<div id="chart"></div>' +
      (k === "lighthouse"
        ? `<div class="row knobs">${btn("holdChart", x.held ? "Run the chart" : "Hold the chart", x.held ? "dark" : "soft")}${btn("useMarks", "Record A to B · " + x.gap, "soft")}</div>`
        : "");
  if (!lab) {
    html += sheet(k, b, x.news, x.owl?.row);
    if (page.how && !filled(k, b)) html += `<p class="small">${page.how}</p>`;
    if (!repaired && b.power && filled(k, b) && !b.out && !b.knob.reverse) {
      const why = works(k, b);
      if (why)
        html += feedback("retry", why).replace("Try again", "Not quite yet");
    }
    if (predict && (k !== "owl" || x.owl?.step === 1)) {
      const known = predict.known(b);
      if (b.guess)
        html += predictionFeedback(
          b.guess,
          known ? predict.why : "Now find out on the bench.",
          known ? b.guess === predict.answer : undefined,
        );
      else if (!known || k === "moth")
        html += `<h3 class="small">${predict.ask}</h3><div class="row">${predict.options.map((o) => btn("guess:" + o, o, "soft small")).join("")}</div>`;
    }
  }
  if (hasDiagram(k))
    html +=
      btn(
        "diagram",
        x.schem ? "Hide schematic" : "Show schematic",
        "soft wide",
        "BookOpen",
      ) + (x.schem ? diagram(k) : "");
  if (fixtures[k])
    html +=
      btn(
        "legs",
        x.legs
          ? "Hide the legs"
          : fixtures[k]!.every((f) => f.kind === "transistor")
            ? "Which leg is which?"
            : "Chip legs",
        "soft wide",
        "BookOpen",
      ) + (x.legs ? pinout(fixtures[k]!) : "");
  if (["owl", "torch", "badge"].includes(k))
    html += btn("calc", "Resistor calculator", "under wide", "Calculator");
  if (k === "music" || k === "moth")
    html += btn("divide", "Divider calculator", "under wide", "Calculator");
  if (lab)
    return (
      html +
      `<p id="doing">${escape(x.line)}</p>` +
      (k === "jukebox" ? btn("again", "Haunt it again", "orange wide") : "") +
      btn("reset", "Reset copy", "soft wide", "RotateCcw") +
      btn("back", "Workshop", "under wide")
    );
  html += '<div class="rule"></div>';
  if (b.hint) {
    const hint =
      k === "jukebox" && b.hint === 3
        ? b.faults.map((f) => jukeFix[f]).join(" ")
        : page.hints[b.hint - 1];
    html += `<p class="small"><b>Hint ${b.hint}</b> · ${hint}</p>`;
  }
  return (
    html +
    btn(
      "hint",
      b.hint === 0 ? "Get a hint" : b.hint === 3 ? "Hide hint" : "Next hint",
      "dark wide",
      "Lightbulb",
    ) +
    btn("reset", "Restart job", "under wide")
  );
}
