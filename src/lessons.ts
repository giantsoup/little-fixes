import {
  board,
  edge,
  example,
  isHole,
  nameOf,
  newCourse,
  values,
  type State,
  type Board,
  type Course,
} from "./game";
import { live, solve, type Live, type Result } from "./circuit";
import { btn, feedback, predictionFeedback, schematic } from "./ui";
import {
  afterLesson,
  enterStep,
  laterPages,
  lessonKind,
  lessonEvent,
  setupBoard,
} from "./advanced";
import { bench, lively, status, tick, pace } from "./bench";
import {
  chapters,
  lessonFor,
  names as gadgetNames,
  projectAfter,
  type Project,
} from "./jobs";
import { onward } from "./onward";
import { calculation, inRange, resistorVolts, targetMA } from "./resistance";

export const titles = [
  "Make a light turn on",
  "Inside a breadboard",
  "Meet your multimeter",
  "Repair the robot",
  "Measuring voltage",
  "LEDs and resistors",
  "Reading schematics",
  "Two paths",
  "Counting current",
  "Sharing voltage",
  "One-way street",
  "Good enough, on paper",
  "A resistor that notices",
  "A small push",
  "Filling up",
  "Chips and a heartbeat",
  "Yes, no and maybe",
  "Remembering",
  "Split the search",
  "Blocks and joins",
  "Coils kick back",
  "Speed in pulses",
  "Both ways round",
];
export const subtitles = [
  "Follow the path back to a battery",
  "Find the hidden metal strips",
  "Test a connection with two probes",
  "Find a break, then prove the repair",
  "Compare two points and swap the probes",
  "Choose resistance for a target current",
  "Match a drawing to a real circuit",
  "Give two lights a branch each",
  "Put the meter into the loop",
  "Divide a supply, then load it",
  "Let current pass in one direction",
  "Find the worst case before it finds you",
  "Turn light into a voltage",
  "Steer a large current with a small one",
  "Make a delay with a capacitor",
  "Power rails, pin 1 and a 555 timer",
  "Logic, and inputs left floating",
  "Two gates that hold on to a yes",
  "Find one fault in three readings",
  "Match what one part gives to what the next needs",
  "Stop a motor without losing a transistor",
  "Switch a motor so fast it only feels the average",
  "Reverse a motor with four switches",
];
/** Each step of the current lesson as it was left, for going back and forth. */
const trails = new WeakMap<State, { course: Course; board: Board }[]>();
export function setupLesson(s: State, lesson: number) {
  trails.delete(s);
  const c = s.course;
  if (s.job !== "lesson") c.back = s.job;
  s.course = { ...newCourse(), lesson, completed: c.completed, back: c.back };
  const b = (s.boards.lesson = board("lesson"));
  if (lesson === 3) b.mode = "V";
  if (lesson === 4) b.parts = robotFault();
  if (lesson === 5) b.parts = [edge("s", "+", "A3"), edge("g", "-", "A15")];
  if (lesson > 7) setupBoard(b, lesson);
  else if (lesson >= 6) {
    b.parts = example();
    b.power = true;
    b.mode = "V";
  }
}
function robotFault() {
  return [
    edge("s", "+", "A3"),
    edge("r", "D3", "D8", 680),
    edge("a", "anode", "A8"),
    edge("c", "cathode", "A12"),
    edge("j", "E13", "E16"),
    edge("g", "-", "A16"),
  ];
}
function flip(b: Board) {
  const a = b.parts.find((p) => p.id === "a"),
    k = b.parts.find((p) => p.id === "c");
  if (!a || !k) return;
  [a.b, k.b] = [k.b, a.b];
}
function rearrange(b: Board) {
  b.parts = [
    edge("s", "+", "J1"),
    edge("r", "G1", "G6", 680),
    edge("a", "anode", "J6"),
    edge("c", "cathode", "J10"),
    edge("j", "H10", "H15"),
    edge("g", "-", "J15"),
  ];
}
export function courseMenu(s: State) {
  const link = (t: string, i: number) => {
    const active = i + 1 === s.course.lesson;
    return btn(
      active ? "resumeLesson" : "lesson:" + (i + 1),
      "<b>" +
        (i + 1) +
        "</b><span>" +
        t +
        "<small>" +
        subtitles[i] +
        "</small></span>",
      "courseLink " + (active ? "current" : ""),
      s.course.completed.includes(i + 1) ? "Check" : undefined,
    );
  };
  const links = titles.map(link);
  return (
    "<p>Choose a lesson to start or replay. Your repair tickets stay saved.</p>" +
    links.slice(0, 7).join("") +
    chapters
      .slice(1)
      .map(
        ({ name, items }, i) =>
          `<h3>Chapter ${i + 1} · ${name}</h3>` +
          items.map((p) => links[lessonFor(p) - 1]).join(""),
      )
      .join("") +
    btn("restartLesson", "Restart current lesson", "under wide", "RotateCcw") +
    btn("exitLesson", "Go to workbench", "soft wide", "Wrench")
  );
}

export type Card = {
  title: string;
  why: string;
  task: string;
  success: string;
  done: boolean;
  demo: () => void;
  /** What has to happen before the demonstration makes sense. */
  prime?: () => void;
  targets?: string[];
  strip?: string;
  highlight?: string;
  options?: string[];
  prediction?: { answer: number; after: number };
  choice?: string;
  keepControls?: boolean;
  measure?: boolean;
  meterSetup?: boolean;
  selectOption?: (v: string) => void;
  selectOhms?: (n: number) => void;
  controls?: string;
  diagram?: string;
  fail?: string;
  /** What a “try:” button does. */
  act?: (v: string) => void;
  /** Takes a tapped contact, on steps that ask for one. */
  tap?: (id: string) => void;
  /** Steps where the meter’s setting or the power switch may change. */
  meter?: boolean;
  power?: boolean;
  chart?: boolean;
  /** The battery’s two wires can be plugged and unplugged. */
  plugs?: boolean;
};
/** Where the robot’s lesson stops explaining and hands over the tools. */
export const robotStep = { test: 4, fix: 5, power: 6 };
export function courseView(s: State, b: Board, r: Result, memory?: Live) {
  const c = s.course,
    l = c.lesson;
  const take = (id: string) => () => {
    c.hit = id;
  };
  const hit = (id: string) => c.hit === id;
  const quiz = (
    title: string,
    why: string,
    task: string,
    options: string[],
    answer: number,
    success: string,
    hint?: string,
  ): Card => ({
    title,
    why,
    task,
    options,
    success,
    done: c.guess === String(answer),
    fail: c.guess !== "" && c.guess !== String(answer) ? hint : undefined,
    demo: () => {
      c.guess = String(answer);
    },
  });
  const prediction = (
    title: string,
    why: string,
    task: string,
    options: string[],
    answer: number,
    success: string,
  ): Card => ({
    ...quiz(title, why, task, options, answer, success),
    prediction: { answer, after: 1 },
    done: c.guess !== "",
  });
  const pair = (a: string, z: string) => () => {
    b.black = a;
    b.red = z;
  };
  const connected = (a: string, z: string) =>
    !!b.red &&
    !!b.black &&
    b.mode === "C" &&
    !b.power &&
    ((r.continuity(a, b.red) && r.continuity(z, b.black)) ||
      (r.continuity(z, b.red) && r.continuity(a, b.black)));
  const empty = solve([], false);
  const same = (id: string) =>
    c.hit !== id && isHole(c.hit) && empty.continuity(c.hit, id);
  const misplaced = (red: string, black: string, reversible = false) => {
    if (c.hit !== "red" && c.hit !== "black") return false;
    const tip = b[c.hit];
    return (
      !!tip &&
      tip !== (c.hit === "red" ? red : black) &&
      !(reversible && (tip === red || tip === black))
    );
  };
  const lampOn = c.positive && c.negative && !c.shorted;
  const volts =
    b.power && b.mode === "V" && b.red && b.black
      ? r.voltage(b.red, b.black)
      : null;
  const current = r.ledMA.toFixed(2) + " mA";
  let pages: Card[] = [];
  if (l === 1) {
    pages = [
      {
        title: "Make it glow",
        plugs: true,
        why: "A battery has a positive terminal (+) and a negative terminal (−). A bulb lights when electric charge has a complete path through it and back to the battery. That flow is called <b>current</b>.",
        task: "Tap the loose blue plug to close the loop.",
        done: lampOn,
        success:
          "The bulb lights. Trace the arrows from + through the bulb and back to −. This complete path is a circuit.",
        demo: () => {
          c.positive = c.negative = true;
        },
      },
      quiz(
        "There and back",
        "Follow the loop with your finger. Current leaves the battery at +, goes through the bulb and comes home to −. The blue wire that brings it home is the <b>return path</b>. The battery works like a pump, pushing charge round and round.",
        "How much of the current comes back to the battery?",
        ["All of it", "Only what the bulb didn’t use"],
        0,
        "The bulb takes <b>energy</b> from the current and turns it into light. The current itself goes the whole way round. That’s why every circuit needs a way out and a way back.",
        "Current isn’t used up on the way. Think of water pumped round a loop of pipe.",
      ),
      prediction(
        "One wire loose",
        "The orange wire carries current out. Inside the bulb, a thin wire called the filament heats up and glows. The blue wire is the way back.",
        "What if you unplug only the orange wire?",
        ["It stays lit", "It goes dark"],
        1,
        "Keep your prediction in mind. Now test it.",
      ),
      {
        title: "Break the loop",
        plugs: true,
        why: "The battery still has voltage, an electrical push between its ends. Current needs a complete path.",
        task: "Tap the orange plug to disconnect it. Leave blue attached.",
        done: !c.positive && c.negative,
        success:
          "The bulb went dark. A gap anywhere stops the current. We call this an <b>open circuit</b>.",
        demo: () => {
          c.positive = false;
          c.negative = true;
        },
      },
      {
        title: "Try both sides",
        plugs: true,
        why: "You can break the path at either end. Try the blue plug as well and watch the bulb.",
        task: "Reconnect both plugs to light the bulb again.",
        done: lampOn,
        success:
          "Both ends matter. Electricity needs a path back, even if the battery still has voltage.",
        demo: () => {
          c.negative = c.positive = true;
        },
      },
      {
        title: "A shortcut",
        why: "A direct path between battery terminals can let far too much current flow. This is a <b>short circuit</b>. Our simulation has a protective switch.",
        task: "Run the simulated short and watch the switch.",
        controls: btn("simulateShort", "Simulate a short", "dark wide"),
        done: c.shorted,
        success:
          "The switch tripped and stopped the current. An open circuit has a gap. A short has an unwanted, very easy path.",
        demo: () => {
          c.shorted = true;
        },
      },
      quiz(
        "What happened?",
        "Two different faults can leave the same bulb dark.",
        "A wire falls out and leaves a gap. What would you call this?",
        ["An open circuit", "A short circuit"],
        0,
        "A gap breaks the loop. Next you’ll find connections hidden inside a board.",
        "A short adds a shortcut. Here, the wire falling out broke the only path.",
      ),
    ];
  } else if (l === 2) {
    pages = [
      {
        title: "What’s under a hole?",
        why: "A <b>breadboard</b> holds circuit parts, called components, and connects their metal legs. Find a hole by its row letter and column number, just like a spreadsheet.",
        task: "Tap C4, where row C meets column 4.",
        targets: ["C4"],
        done: hit("C4"),
        fail: c.hit
          ? "Find the letter C on the side, then follow that row to column 4."
          : "",
        strip: hit("C4") ? "C4" : "",
        success:
          "The five green holes share one metal strip underneath. Plugging into any of them reaches the same point.",
        demo: take("C4"),
      },
      {
        title: "Find a neighbor",
        why: "A4 through E4 share a strip. A hole right beside C4 can be on a different strip.",
        task: "Tap another hole connected to C4.",
        targets: ["C4"],
        done: same("C4"),
        strip: same("C4") ? "C4" : "",
        fail: c.hit
          ? "Try another letter in the same column, above the gap."
          : "",
        success:
          "Those two holes are already joined. No wire is needed between them.",
        demo: take("A4"),
      },
      prediction(
        "Across the valley",
        "Look at the channel running across the center. E10 and F10 are in the same column on opposite sides.",
        "Do E10 and F10 share a strip?",
        ["Yes", "No"],
        1,
        "Test your prediction by looking underneath.",
      ),
      {
        title: "Reveal the gap",
        why: "Two holes can sit close together with no electrical connection. No metal joins them.",
        task: "Tap F10 to reveal its strip. Look at E10 above the gap.",
        targets: ["E10", "F10"],
        strip: hit("F10") ? "F10" : "",
        done: hit("F10"),
        fail: c.hit ? "Look directly below the center gap in column 10." : "",
        success:
          "F10 through J10 are joined. The gap separates them from A10 through E10. A short wire called a <b>jumper</b> can bridge separate strips.",
        demo: take("F10"),
      },
      {
        title: "Your turn",
        why: "Each number has two separate groups of five holes. The metal is hidden again.",
        task: "Find a different hole connected to H13.",
        done: same("H13"),
        strip: same("H13") ? "H13" : "",
        fail: c.hit
          ? "Check the number and which side of the gap you’re on."
          : "",
        success:
          "That’s the same lower strip. Now let’s find a way to check it without seeing inside.",
        demo: take("J13"),
      },
    ];
  } else if (l === 3) {
    pages = [
      {
        title: "Can you see a wire?",
        prediction: { answer: 0, after: 3 },
        why: "Is there a metal path between B6 and D6? You can’t see inside a real board. A <b>multimeter</b> is a tool for asking questions like this.",
        task: "Make a prediction before testing the two holes.",
        options: ["They connect", "They’re separate"],
        done: c.guess !== "",
        targets: ["B6", "D6"],
        success: "Let’s use the meter to find out.",
        demo: () => {
          c.guess = "0";
        },
      },
      {
        title: "Choose continuity",
        why: "Our meter has two modes. <b>Continuity</b> asks whether two points have a direct path between them. The meter sends its own tiny test current, so we leave the board’s power off.",
        task: "On the yellow meter, tap Ω ))) to select continuity.",
        highlight: "C",
        meterSetup: true,
        done: b.mode === "C" && !b.power,
        success:
          "No reading yet. Place both probes to test a path. A beep and CONNECTED mean a direct path. OL and OPEN mean there isn’t one.",
        demo: () => {
          b.mode = "C";
        },
      },
      {
        title: "Place a probe",
        why: "The black lead plugs into COM and the red into V Ω. Their pointed ends are <b>probes</b>. Touch one to each place you want to compare. They stay where you put them.",
        task: "Drag the black probe to B6. Or tap Black, then B6.",
        targets: ["B6"],
        highlight: "black",
        done: b.black === "B6",
        fail: misplaced("", "B6")
          ? "Find row B, then move the black tip to column 6."
          : "",
        success:
          "The black tip stays on B6. With only one tip down there’s no pair of points to test yet.",
        demo: () => {
          b.black = "B6";
        },
      },
      {
        title: "Listen for the path",
        why: "The red probe is the other end of the test. Leave black at B6.",
        task: "Drag the red probe to D6. Watch the meter.",
        targets: ["D6"],
        highlight: "red",
        fail: misplaced("D6", "B6")
          ? "Keep black on B6 and put red two rows below it."
          : "",
        done:
          b.black === "B6" &&
          b.red === "D6" &&
          connected("B6", "D6") &&
          r.continuity(b.red, b.black),
        strip: b.red === "D6" ? "D6" : "",
        success:
          "CONNECTED! In this model 0 Ω means almost no resistance. The beep confirms a metal path through the strip.",
        demo: pair("B6", "D6"),
      },
      {
        title: "Find a break",
        why: "Keep one tip still while checking different spots. This lets you change just one thing at a time.",
        task: "Leave black on B6. Drag the red grip to G6, across the gap.",
        targets: ["G6"],
        highlight: "red",
        fail: misplaced("G6", "B6")
          ? "Leave black at B6 and move red across the center gap to G6."
          : "",
        done:
          b.black === "B6" &&
          b.red === "G6" &&
          connected("B6", "G6") &&
          !r.continuity(b.red, b.black),
        success:
          "OL means open here. No continuous metal path crosses that gap. Silence and OPEN are useful information too.",
        demo: pair("B6", "G6"),
      },
      prediction(
        "A blind test",
        "Try a pair without highlights. Think about the groups of five holes.",
        "Will F14 and J14 give a beep?",
        ["Beep", "No beep"],
        0,
        "Try the two probes and compare the reading with your prediction.",
      ),
      {
        title: "Check your prediction",
        why: "Touch both ends of the path you want to check. The order of the colors doesn’t matter for continuity.",
        task: "Test F14 and J14 with the two probes.",
        fail:
          misplaced("F14", "J14", true) || (c.hit && b.red === b.black)
            ? "Put one tip at each end of the lower strip in column 14."
            : "",
        done:
          [b.red, b.black].includes("F14") &&
          [b.red, b.black].includes("J14") &&
          connected("F14", "J14") &&
          r.continuity(b.red, b.black),
        success:
          "The meter beeps. Both holes touch one strip. This tells you about the path between those two tips only.",
        demo: pair("F14", "J14"),
      },
      quiz(
        "What did you prove?",
        "A beep is evidence you can use to narrow down a fault.",
        "What can a continuity beep tell you?",
        ["The entire gadget works", "These points are joined"],
        1,
        "You have a way to check one piece of a circuit at a time.",
        "The meter can only test the path between its two tips.",
      ),
    ];
  } else if (l === 4) {
    const link = r.continuity("cathode", "-");
    const tested =
      [b.red, b.black].includes("cathode") &&
      [b.red, b.black].includes("-") &&
      connected("cathode", "-");
    const hints = [
      "Follow the path from LED − toward 0 V. Where should the blue jumper meet it?",
      "LED − reaches column 12. Check the number of the blue jumper’s left plug.",
      "Tap the blue plug at E13, then tap E12. Or drag from E13 to E12.",
    ];
    const trace = (
      title: string,
      why: string,
      task: string,
      id: string,
      success: string,
      fail: string,
    ): Card => ({
      title,
      why,
      task,
      success,
      done: hit(id),
      fail: c.hit && !hit(id) ? fail : "",
      tap: (at) => {
        c.hit = at;
      },
      demo: take(id),
    });
    pages = [
      trace(
        "Where’s the battery?",
        "On the bench, a <b>5 V supply</b> does the battery’s job, and it has two ends as well. The red cable carries current <b>out</b> to the +5 V terminal, like the battery’s +. The black cable brings it <b>back</b> from the 0 V terminal, like the −.",
        "Tap the terminal where current arrives from the supply.",
        "+",
        "Current sets off from <b>+5 V</b>. The 5 V is how hard the supply pushes.",
        "Follow the red cable from the supply to the board.",
      ),
      trace(
        "The way out",
        "From +5 V, a lead takes the current down to the board. Hidden strips carry it through the striped part, which keeps the current small, and on to the next lead up. The robot’s eye is a small electric light called an <b>LED</b>.",
        "Tap the terminal where current goes into the robot’s eye.",
        "anode",
        "<b>LED +</b> is the way in. The current lights the eye as it passes through.",
        "Start at +5 V. Go down the lead, along through the striped part, then up the lead at the other end.",
      ),
      trace(
        "The way back",
        "The trip isn’t over at the light. Current comes out of the eye at <b>LED −</b> and has to get home to the supply. A dark lead, the blue jumper and one more dark lead make its <b>return path</b>, like the blue wire on the battery.",
        "Tap the terminal where the current gets home.",
        "-",
        "<b>0 V</b> is home. Out from +5 V, through the light and back to 0 V is one loop. A gap anywhere stops all of it, just as it did with the bulb.",
        "Look for the terminal with the black cable back to the supply.",
      ),
      prediction(
        "The robot is back",
        "The eye is dark, so there must be a gap somewhere in that loop. Let’s start with the return path, from <b>LED −</b> to <b>0 V</b>. The blue jumper should join them.",
        "What do you expect when testing the return path?",
        ["A beep", "An open reading"],
        1,
        "An open reading would locate a gap. A beep would tell us to investigate elsewhere.",
      ),
      {
        title: "Test the return",
        why: "Test from one end of the suspected path to the other. The meter is set to continuity and the supply is off.",
        task: "Drag black to 0 V above the board and red to LED −.",
        done: tested && !link,
        fail:
          misplaced("cathode", "-", true) || (c.hit && b.red === b.black)
            ? "Test the two dark terminals above the board, one tip on each."
            : "",
        success:
          "OPEN. You’ve located a break between LED − and 0 V. The wire may look close enough, but only the right strip will connect it.",
        demo: () => {
          b.parts = robotFault();
          b.power = false;
          pair("-", "cathode")();
        },
      },
      {
        title: "Close the gap",
        why: "Each blue plug needs to share a strip with a black lead. The probes can stay in place while you move a plug. Listen for the beep.",
        task: "Move one end of the blue jumper to restore the return path.",
        controls:
          btn(
            "lessonHint",
            b.hint === 3 ? "Hide hint" : b.hint ? "Another hint" : "Get a hint",
            "soft wide",
          ) + (b.hint ? '<p class="small">' + hints[b.hint - 1] + "</p>" : ""),
        targets: b.hint === 3 ? ["E13", "E12"] : [],
        done: link && tested,
        fail: link && !tested ? "Test LED − and 0 V again." : "",
        success:
          "CONNECTED. Your change restored the return path. The next test is whether the eye actually lights.",
        demo: () => {
          b.parts = robotFault();
          b.parts[4].a = "E12";
          pair("-", "cathode")();
        },
      },
      {
        title: "Test the repair",
        why: "Remove the probes before switching on. We’ll put them away for you. Now the battery can drive current through the whole loop.",
        task: "Switch on the 5 V supply above the meter.",
        highlight: "power",
        done: b.power && r.ledMA > 0,
        success:
          "The robot can see again! You used a reading to find a break, fixed the path and tested the outcome.",
        demo: () => {
          b.power = true;
        },
      },
      quiz(
        "Why did it work?",
        "Before the repair you saw OPEN. After moving one plug, you saw CONNECTED.",
        "What made the eye light up?",
        ["The plug shared the return strip", "The probe powered the light"],
        0,
        "The supply drives the light. The meter helped you check its path.",
        "The eye lit after you put the probes away. Think about what changed on the board.",
      ),
    ];
  } else if (l === 5) {
    const v = (n: number) => volts != null && Math.abs(volts - n) < 0.001;
    pages = [
      {
        title: "A different question",
        why: "<b>Voltage</b> measures the electrical push between two points. The supply marks one end 0 V as our reference. The other is 5 volts higher. No current needs to flow through a lamp for that difference to exist.",
        task: "Select V ⎓ on the meter, then turn the 5 V supply on.",
        highlight: b.mode === "C" ? "V" : "power",
        meterSetup: true,
        done: b.mode === "V" && b.power,
        success:
          "No reading yet. The meter is set up as a voltmeter. The dashes mean the probes aren’t connected. Next, touch one to each supply terminal.",
        demo: () => {
          b.mode = "V";
          b.power = true;
        },
      },
      {
        title: "Set a reference",
        why: "The black probe gives you a starting point, like zero on a ruler. The red probe marks the point you want to compare with it.",
        task: "Set black on 0 V and red on +5 V.",
        targets: ["-", "+"],
        highlight: b.black === "-" ? "red" : "black",
        fail: misplaced("+", "-")
          ? "Start with black at the 0 V reference. Red goes on the higher voltage."
          : "",
        done: v(5) && b.black === "-" && b.red === "+",
        success:
          "5.00 V. The meter subtracts black from red. Here that’s 5 V − 0 V.",
        demo: pair("-", "+"),
      },
      prediction(
        "Reverse the probes",
        "The battery stays the same. Only your point of view changes.",
        "What will you see with red on 0 V and black on +5 V?",
        ["+5 V", "0 V", "−5 V"],
        2,
        "Try it. Watch for a minus sign.",
      ),
      {
        title: "A negative reading",
        why: "A negative number can be a perfectly good measurement. Drag each probe by its grip to move the tip.",
        task: "Move red to 0 V and black to +5 V.",
        fail: misplaced("-", "+")
          ? "To reverse the reading, put black at +5 V and red at 0 V."
          : "",
        done: v(-5) && b.black === "+" && b.red === "-",
        success:
          "−5.00 V means red is 5 volts lower than black. The supply hasn’t changed direction. You swapped the reference.",
        demo: pair("+", "-"),
      },
      {
        title: "Follow the wire",
        why: "The +5 V wire lands on A3. Every point on that strip has the same voltage in our model.",
        task: "Keep black on +5 V. Pick a different point on the board that will give 0 V with red.",
        fail:
          c.hit && b.red && b.black
            ? "Keep black on +5 V. Follow the orange supply wire to find a hole at the same voltage."
            : "",
        done: v(0) && b.black === "+" && isHole(b.red),
        success:
          "Both points are at +5 V relative to the supply’s 0 V terminal. Their difference is zero even though the supply is on.",
        demo: pair("+", "E3"),
      },
      quiz(
        "Read the sign",
        "The display always compares the two probe tips.",
        "What does −5 V tell you?",
        ["The battery is empty", "Red is lower than black"],
        1,
        "The red tip is 5 volts lower than the black tip.",
        "The meter reads red minus black. Which tip has the lower voltage?",
      ),
    ];
  } else if (l === 6) {
    const resistor = b.parts.find((p) => p.id === "r");
    const swap = btn("showLesson", "Reverse LED leads", "dark wide");
    const install = (n: number) => {
      if (resistor) resistor.ohms = n;
      c.hit = String(n);
    };
    const tried = !!resistor && hit(String(resistor.ohms));
    const choose = values
      .map((n) =>
        btn(
          "resistance:" + n,
          n + " Ω",
          tried && resistor.ohms === n
            ? "answerWrong"
            : resistor?.ohms === n
              ? "dark"
              : "soft",
          tried && resistor.ohms === n ? "X" : undefined,
        ),
      )
      .join("");
    const choices = '<div class="row ohmChoices">' + choose + "</div>";
    const probeReady = (probe: string, end: string) =>
      !!probe && r.continuity(probe, end);
    const redOnLeft = probeReady(b.red, "D2"),
      blackOnRight = probeReady(b.black, "D7");
    const selectedMA = [4, targetMA, 5][Number(c.guess)];
    pages = [
      {
        title: "A one-way light",
        why: "The first bulb heated a thin wire and worked in either direction. This light is an <b>LED</b>, a light-emitting diode. Current leaves the supply at +5 V, goes in at LED +, comes out at LED − and returns to 0 V.",
        task: "Reverse the two LED leads. The bench switches off for each change and back on to test.",
        controls: swap,
        done:
          b.power &&
          r.ledMA === 0 &&
          r.continuity("anode", "-") &&
          r.continuity("cathode", "D7") &&
          r.continuity("D2", "+") &&
          b.parts.some((p) => p.id === "r" && p.a === "D2" && p.b === "D7"),
        success:
          "Dark, even with a complete loop. In our model, current can’t pass through the LED in this direction.",
        demo: () => flip(b),
      },
      {
        title: "Turn it around",
        why: "Which way a part connects is called its <b>polarity</b>. Right now LED + leads toward 0 V. Watch where it goes when you swap the leads.",
        task: "Reverse the LED again to restore the light.",
        controls: swap,
        done: r.ledMA > 0,
        success:
          "Current flows again. The striped part in the path keeps that current small enough for the LED.",
        demo: () => flip(b),
      },
      {
        title: "Meet the resistor",
        why: "A <b>resistor</b> limits current. Its stripes tell you how much resistance it has, in ohms (Ω). A kiloohm (kΩ) is 1,000 ohms. More resistance means less current here.",
        task: "Tap the striped resistor or one of its ends.",
        targets: ["D2", "D7"],
        done: hit("D2") || hit("D7"),
        fail: c.hit
          ? "Look for the striped body between the two marked holes."
          : "",
        success:
          "This one is 680 Ω. Here it allows " +
          current +
          ". A milliamp (mA) is one thousandth of an amp, a unit of current.",
        demo: take("D2"),
      },
      prediction(
        "Which is brighter?",
        "More current makes this LED brighter. Keep the same 5 V supply and LED.",
        "Which resistor do you expect to give more light?",
        ["330 Ω", "680 Ω"],
        0,
        "Let’s compare the light and the current.",
      ),
      {
        title: "Try another value",
        why: "We started with 680 Ω and 4.41 mA. The readout below the board shows simulated LED current. Each swap includes a power cycle.",
        task: "Try 330 Ω, then compare any of the three values.",
        controls: choices,
        keepControls: true,
        selectOhms: (n) => {
          if (resistor) resistor.ohms = n;
          if (n === 330) c.hit = "tried";
        },
        done: hit("tried"),
        success:
          "330 Ω allows 9.09 mA. Less resistance lets more current through. Try 1000 Ω for a dimmer light.",
        demo: () => {
          if (resistor) resistor.ohms = 330;
          c.hit = "tried";
        },
      },
      {
        title: "Which voltage counts?",
        why: "Let’s aim for <b>4–5 mA through this LED</b>. The supply is 5 V. In this game, the voltage across the lit LED is 2 V. That’s its <b>forward voltage</b>. The rest is across the resistor.",
        task: "Check with the meter in V mode. Place black on D7 and red on D2, at opposite ends of the resistor.",
        targets: ["D2", "D7"],
        highlight: blackOnRight ? "red" : "black",
        measure: true,
        done:
          redOnLeft &&
          blackOnRight &&
          volts !== null &&
          Math.abs(volts - resistorVolts) < 1e-6,
        success:
          "5 V − 2 V = 3 V. Use the voltage across the resistor. For a different LED, check its forward voltage first.",
        fail:
          b.black && b.red
            ? volts !== null && volts < 0
              ? "Swap the probes to read the drop from the higher voltage to the lower one."
              : "Check that one tip touches each end of the striped part."
            : "",
        demo: pair("D7", "D2"),
      },
      {
        ...quiz(
          "Pick a target",
          "This loop has one path, so the resistor and LED carry the same current. Aim halfway between 4 and 5 mA. That gives us <b>4.5 mA</b> and some room on either side.",
          "Ohm’s law uses amps. Divide milliamps by 1,000. What is 4.5 mA in amps?",
          ["0.045 A", "0.0045 A", "4.5 A"],
          1,
          "4.5 ÷ 1,000 = 0.0045 A. It’s the same current in a different unit.",
        ),
        fail: c.guess ? "Move the decimal point three places to the left." : "",
      },
      {
        title: "Work back to ohms",
        why: "<b>Ohm’s law</b> says volts = amps × ohms. We know the voltage and the current we want, so divide to find the missing value.",
        diagram:
          '<div class="ohmWork"><b>Ohms = volts ÷ amps</b><span>Use the voltage across the resistor.</span></div>',
        task: "Tap the 4.5 mA target to calculate the resistance. Try the two limits too.",
        controls:
          '<div class="row ohmChoices">' +
          [4, targetMA, 5]
            .map((ma, i) =>
              btn(
                "guessLesson:" + i,
                ma + " mA",
                String(i) === c.guess ? "dark" : "soft",
              ),
            )
            .join("") +
          "</div>" +
          (c.guess
            ? '<div class="ohmWork"><span>' +
              selectedMA +
              " ÷ 1,000 = " +
              selectedMA / 1000 +
              " A</span><b>" +
              calculation(resistorVolts, selectedMA) +
              "</b></div>"
            : ""),
        keepControls: true,
        selectOption: (v) => {
          if (v === "1") c.hit = "target";
        },
        done: hit("target") || c.guess === "1",
        success:
          "The midpoint calls for about 667 Ω. At 5 mA we need 600 Ω, and at 4 mA we need 750 Ω. Any value from 600 to 750 Ω works here.",
        demo: () => {
          c.guess = "1";
        },
      },
      {
        title: "Try a dimmer light",
        why: "Try a different brightness with this same LED. Aim for <b>3 mA</b>. You still have 3 V across the resistor.",
        task: "3 mA is 0.003 A. Which part gives you 3 V ÷ 0.003 A? Tap a resistor to fit it and check the current.",
        controls: choices,
        selectOhms: install,
        choice: tried ? resistor.ohms + " Ω" : undefined,
        done: tried && Math.abs(r.ledMA - 3) < 1e-6,
        fail:
          tried && r.ledMA > 3
            ? current +
              " is too high. More resistance will bring the current down."
            : "",
        success:
          "3 V ÷ 0.003 A = 1000 Ω. The board confirms " +
          current +
          ". A lower target current needs more resistance at the same voltage.",
        demo: () => install(1000),
      },
      {
        title: "Choose the LED resistor",
        why: "Return to the original goal of <b>4–5 mA through this LED</b>. We calculated about 667 Ω for 4.5 mA. The parts bin doesn’t have that exact value.",
        diagram:
          '<div class="ohmWork"><b>600–750 Ω will work</b><span>3 V ÷ 0.005 A = 600 Ω</span><span>3 V ÷ 0.004 A = 750 Ω</span></div>' +
          btn("calc", "Try your own numbers", "under wide", "Calculator"),
        task: "Tap a resistor in that range. Check the LED current below the board.",
        controls: choices,
        selectOhms: install,
        choice: tried ? resistor.ohms + " Ω" : undefined,
        done: tried && inRange(r.ledMA),
        fail:
          tried && !inRange(r.ledMA)
            ? current +
              (r.ledMA > 5
                ? " is too high. Try more resistance."
                : " is too low. Try less resistance.")
            : "",
        success:
          "680 Ω is in range. Check by dividing volts by ohms to get amps. 3 V ÷ 680 Ω ≈ 0.00441 A. Multiply by 1,000 to get " +
          current +
          ", inside 4–5 mA.",
        demo: () => install(680),
      },
    ];
  } else if (l > 7) {
    pages = laterPages(l, c, b, r, { quiz, prediction, pair, volts });
  } else {
    const diagram = schematic(b, false);
    const match = (
      title: string,
      why: string,
      task: string,
      ids: string[],
      success: string,
    ): Card => ({
      title,
      why,
      task,
      targets: ids,
      done: ids.includes(c.hit),
      success,
      demo: take(ids[0]),
      fail: c.hit ? "Look for the marked connections on the board." : "",
    });
    pages = [
      match(
        "A map of connections",
        "A <b>schematic</b> uses symbols to show how parts connect. It leaves out their physical positions. The two unequal lines at the left represent the supply. The longer one is positive.",
        "Tap the +5 V terminal that matches the + on the drawing.",
        ["+"],
        "Start there and follow the line up and to the right.",
      ),
      match(
        "The zigzag",
        "The zigzag labeled 680 Ω stands for the resistor. A connection line can stand for metal hidden in the board.",
        "Find that resistor on the real board. Tap its body or an end.",
        ["D2", "D7"],
        "A2 and D2 share a strip. That’s why the line runs straight from the supply to the zigzag.",
      ),
      match(
        "The light symbol",
        "The LED symbol has a triangle pointing at a bar. Two little arrows show light shining out. The bar marks LED −, the cathode.",
        "Tap the terminal that matches the bar.",
        ["cathode"],
        "LED − connects back to 0 V. Follow the black lead down to A11.",
      ),
      match(
        "Trace the return",
        "The long bottom line finishes the loop. Here it includes two leads, two strips and a blue jumper.",
        "Tap an end of the blue jumper.",
        ["E11", "E16"],
        "One line can stand for several pieces of metal if they all connect directly.",
      ),
      {
        title: "Same drawing, new layout",
        why: "The diagram doesn’t specify holes. We can rebuild the loop on the lower half of the board.",
        task: "Move the layout. Compare the light and the current with the first build.",
        controls: btn("showLesson", "Move to the other side", "dark wide"),
        done:
          b.parts.some((p) => p.b === "J1") && Math.abs(r.ledMA - 4.41) < 0.005,
        success:
          "Still 4.41 mA. The same parts connect in the same order, so the diagram stays the same.",
        demo: () => rearrange(b),
      },
      {
        title: "Trace it yourself",
        why: "Now follow the line from the resistor to LED + on the new layout. The strip is hidden.",
        task: "Tap a free hole that connects directly to both of those parts.",
        done:
          same("J6") &&
          isHole(c.hit) &&
          !b.parts.some((p) => p.a === c.hit || p.b === c.hit),
        strip: same("J6") ? "J6" : "",
        fail: c.hit
          ? "Find the strip where the resistor meets the orange LED lead. Try a free hole on that strip."
          : "",
        success:
          "The resistor ends at G6 and LED + at J6. A free hole on that strip reaches the same point.",
        demo: take("H6"),
      },
      quiz(
        "Ready for the radio",
        "The pocket radio’s power indicator is an LED like this one. Your job will be to rebuild just that light on an empty board using a schematic.",
        "What must match the drawing?",
        ["Every part’s position", "The electrical connections"],
        1,
        "Follow the loop one connection at a time. Use the hints and calculator if you need them.",
        "Remember how the LED stayed lit when all the parts moved to different holes.",
      ),
    ];
    pages.forEach((p) => (p.diagram = diagram));
  }
  if (!pages[c.step]) c.step = 0;
  const card = pages[c.step],
    last = c.step === pages.length - 1;
  const next = !last
    ? onward[l][c.step]
    : l === 4
      ? "Stamp ticket & continue"
      : l === 7
        ? s.done.includes("robot")
          ? "Go to radio"
          : "Go to robot"
        : l > 7
          ? ending(s, l)
          : "Lesson " + (l + 1) + " · " + titles[l];
  const options =
    card.options
      ?.map((v, i) =>
        btn(
          "guessLesson:" + i,
          v,
          "wide " + (c.guess === String(i) ? "answerWrong" : "soft"),
          c.guess === String(i) ? "X" : undefined,
          `aria-pressed="${c.guess === String(i)}"`,
        ),
      )
      .join("") ?? "";
  const source = pages.find(
    (p, index) => p.prediction && index + p.prediction.after === c.step,
  );
  const guess =
    c.prediction !== "" ? source?.options?.[Number(c.prediction)] : undefined;
  const recall =
    guess && !card.done ? "<small>Your prediction · " + guess + "</small>" : "";
  const choice =
    card.choice ||
    (c.guess !== "" ? card.options?.[Number(c.guess)] : undefined);
  let result = "",
    forward = "";
  if (card.done) {
    if (guess && source?.prediction)
      result = predictionFeedback(
        guess,
        (c.shown ? "Demonstration · " : "") + card.success,
        Number(c.prediction) === source.prediction.answer,
      );
    else if (c.shown) result = feedback("demo", card.success, choice);
    else if (card.prediction && choice)
      result = predictionFeedback(choice, card.success);
    else
      result = feedback(
        card.meterSetup
          ? "ready"
          : choice || isHole(c.hit) || card.targets?.includes(c.hit)
            ? "correct"
            : "complete",
        card.success,
        choice,
      );
    forward = btn("advance", next, "orange wide", "ArrowRight");
  } else {
    if (card.fail || choice)
      result = feedback(
        "retry",
        card.fail || "Check the explanation and choose another answer.",
        choice,
      );
    if (!card.controls?.includes("showLesson"))
      forward = btn("showLesson", "Show me", "under wide");
  }
  const back = c.step ? btn("rewind", "Back", "soft", "ArrowLeft") : "";
  if (back || forward)
    result += '<div class="row turns">' + back + forward + "</div>";
  const html =
    '<div class="eyebrow">Lesson ' +
    l +
    " of " +
    titles.length +
    " · Step " +
    (c.step + 1) +
    " of " +
    pages.length +
    '</div><div class="step">' +
    pages
      .map((_, i) => '<i class="' + (i <= c.step ? "on" : "") + '"></i>')
      .join("") +
    "</div><h2>" +
    card.title +
    "</h2><p>" +
    card.why +
    "</p>" +
    (l === 1 && !c.step && !card.done
      ? '<small class="wordHint">Tap a purple word for its meaning and an example.</small>'
      : "") +
    (card.diagram || "") +
    (card.chart ? '<div id="chart"></div>' : "") +
    recall +
    '<p class="learnTask">' +
    card.task +
    "</p>" +
    (!card.done || card.keepControls ? (card.controls || "") + options : "") +
    result;
  const message =
    l === 1
      ? c.shorted
        ? "Protection tripped · No current"
        : lampOn
          ? "Closed loop · Bulb on"
          : "Open loop · Bulb off"
      : l > 7 && ![9, 10, 11, 13, 19, 20].includes(l)
        ? status(lessonKind(l), b, r, memory)
        : l === 6 || l === 7
          ? (l === 6 ? b.parts.find((p) => p.id === "r")?.ohms + " Ω · " : "") +
            "LED current · " +
            current
          : l === 4 && c.step === robotStep.fix
            ? r.continuity("cathode", "-")
              ? "Connected · Return path restored"
              : "Open · Check the return path"
            : l === 2 && c.hit
              ? "You tapped " + nameOf(c.hit)
              : l === 3 || l === 4 || l === 5 || l > 7
                ? "Black · " +
                  (nameOf(b.black) || "—") +
                  "　 Red · " +
                  (nameOf(b.red) || "—")
                : titles[l - 1];
  return { card, last, html, message };
}
/** Remembers the step on the page. */
function keep(s: State) {
  const trail = trails.get(s) ?? [];
  trail[s.course.step] = structuredClone({
    course: s.course,
    board: s.boards.lesson,
  });
  trails.set(s, trail);
}
/** Turns to a step as it was left. */
function reopen(s: State, step: number) {
  const left = trails.get(s)?.[step];
  if (!left) return false;
  const { completed, back } = s.course,
    { course, board } = structuredClone(left);
  s.course = { ...course, completed, back };
  s.boards.lesson = board;
  return true;
}
/** Prime the actual circuit before demonstrating a transition. */
export function demonstrate(s: State, card: Card, memory: Live) {
  const b = s.boards.lesson;
  if (b.trip) b.power = true;
  b.trip = "";
  if (card.prime) {
    card.prime();
    lessonEvent(
      s.course,
      b,
      bench(lessonKind(s.course.lesson), b, memory, tick),
    );
  }
  card.demo();
}

/** Back after a reload reconstructs completed steps without waiting on animation frames. */
export function replayDemo(s: State, card: Card, memory: Live) {
  demonstrate(s, card, memory);
  const c = s.course,
    b = s.boards.lesson,
    k = lessonKind(c.lesson);
  const sample = (dt: number) => bench(k, b, memory, dt);
  let r = sample(tick);
  lessonEvent(c, b, r);
  if (c.lesson === 15 && b.knob.start && !c.hit) {
    for (let i = 0; i < 60; i++) {
      r = sample(0.1);
      if (lessonEvent(c, b, r)) break;
    }
  }
  if (c.lesson === 22 && card.measure) {
    const n = Math.round(0.5 / pace(k));
    let sum = 0;
    for (let i = 0; i < n; i++) {
      r = sample(pace(k));
      sum += r.voltage(b.red, b.black) ?? 0;
    }
    lessonEvent(c, b, r, sum / n);
  }
  if (r.trip) {
    b.trip = r.trip;
    b.power = false;
    memory.coils = {};
  }
}
/** Goes back a step, with its answer and its board as they were. */
export function rewindLesson(s: State) {
  const { lesson, step } = s.course;
  if (!step) return;
  keep(s);
  if (reopen(s, step - 1)) return;
  // The trail isn't saved. After a reload, demonstrate the way here again.
  const trail = trails.get(s)!,
    memory = live();
  setupLesson(s, lesson);
  for (;;) {
    const b = s.boards.lesson,
      k = lessonKind(lesson),
      look = () => bench(k, b, memory, lively(k) ? 0.005 : 0),
      { card } = courseView(s, b, look());
    replayDemo(s, card, memory);
    s.course.shown = true;
    if (s.course.step === step - 1) break;
    advanceLesson(s, false);
  }
  const shown = trails.get(s) ?? [];
  shown[step] = trail[step];
  trails.set(s, shown);
}
export function advanceLesson(s: State, last: boolean) {
  const c = s.course,
    b = s.boards.lesson;
  if (!last) {
    keep(s);
    if (c.guess) c.prediction = c.shown ? "" : c.guess;
    if (reopen(s, c.step + 1)) {
      s.course.prediction = c.prediction;
      return "lesson";
    }
    c.hit = c.guess = "";
    c.shown = false;
    c.step++;
    if (c.lesson === 6 && c.step === 6) b.red = b.black = "";
    if (c.lesson > 7) enterStep(b, c.lesson, c.step);
    // Older saves can arrive here with the gap already closed.
    if (c.lesson === 4 && c.step === robotStep.test) {
      b.parts = robotFault();
      b.power = false;
      b.mode = "C";
    }
    if (c.lesson === 4 && c.step === robotStep.power) {
      b.red = b.black = "";
      b.mode = "V";
      b.hint = 0;
    }
    return "lesson";
  }
  if (!c.completed.includes(c.lesson)) c.completed.push(c.lesson);
  if (c.lesson === 4 && !s.done.includes("robot")) {
    s.done.push("robot");
    s.boards.robot = structuredClone(b);
    s.boards.robotLab = structuredClone(b);
    if (c.back === "robot") c.back = "radio";
  }
  if (c.lesson === 7) return s.done.includes("robot") ? "radio" : "robot";
  if (c.lesson > 7) {
    const next = afterLesson(s, c.lesson);
    if (typeof next === "string") return next;
    setupLesson(s, next);
    return "lesson";
  }
  setupLesson(s, c.lesson + 1);
  return "lesson";
}
function ending(s: State, l: number) {
  const next = afterLesson(
    { ...s, course: { ...s.course, completed: [...s.course.completed, l] } },
    l,
  );
  return typeof next === "string"
    ? (next === projectAfter(l) ? "Go to " : "Back to ") +
        gadgetNames[next.replace("Lab", "") as Project]
    : "Lesson " + next + " · " + titles[next - 1];
}
