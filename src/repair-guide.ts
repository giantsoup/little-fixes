import { inRange } from "./resistance";
import { nameOf, type Board } from "./game";
import type { Result } from "./circuit";
import { currentSpans, owlDrops, sheets, works, spec } from "./bench";
import type { Kind } from "./cast";

export type Guide = {
  step: number;
  total: number;
  title: string;
  text: string;
  targets: string[];
  row?: string;
};

/** Follow the player's wiring and completed tests, in either test order. */
function owlGuide(b: Board, r: Result): Guide {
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
    total: titles.length,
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

/** Read the same checks as the stamp. No separate progress to save or reset. */
export function repairGuide(
  k: Kind,
  b: Board,
  r: Result,
  held = false,
): Guide | undefined {
  if (k === "radio") {
    const build = (text: string): Guide => ({
      step: 1,
      total: 3,
      title: "Light the indicator",
      text,
      targets: [],
    });
    if (!b.power)
      return build(
        "Wire the LED and resistor in a loop. Turn on the supply to check for 4–5 mA.",
      );
    if (!inRange(r.ledMA))
      return build(
        "Turn off the supply and check the loop, LED direction and resistance. Aim for 4–5 mA.",
      );
    if (b.measured)
      return {
        step: 3,
        total: 3,
        title: "It works!",
        text: "Tap Stamp ticket to finish.",
        targets: [],
      };
    const part = b.parts.find(
      (p) => p.ohms && Math.abs(r.mA[p.id] ?? 0) > 0.01,
    );
    const targets = part
      ? (r.voltage(part.a, part.b) ?? 0) > 0
        ? [part.a, part.b]
        : [part.b, part.a]
      : [];
    return {
      step: 2,
      total: 3,
      title: "Measure the resistor",
      text: targets.length
        ? `Select V. Drag red to ${targets[0]} and black to ${targets[1]} to record the voltage across your resistor.`
        : "Select V and measure across the resistor.",
      targets,
    };
  }
  const rows = sheets[k];
  if (!rows) return;
  if (k === "owl") return owlGuide(b, r);
  const { sheet: s, knob: n } = b;
  const pending = rows.findIndex(
    ({ key, ok }) => s[key] === undefined || !ok(s[key]),
  );
  const current = rows[pending];
  const failed = current && s[current.key] !== undefined;
  const count =
    k === "jar" ? 9 : k === "watch" ? 8 : k === "train" ? 2 : rows.length + 1;
  const step = (
    title: string,
    text: string,
    targets: string[] = [],
    index = pending < 0 ? count - 1 : pending,
    total = count,
  ): Guide => ({
    title,
    text,
    targets,
    row: current?.key,
    step: index + 1,
    total,
  });
  const finish = (text: string) => step("Finish the repair", text);
  const power = "Turn on the 5 V supply.";
  const off = "Turn off the power before rewiring.";
  const check = (title: string, text: string) =>
    step(title, b.power ? text : power + " " + text);
  const probe = (title: string, red: string, black: string, text: string) => {
    if (b.mode !== "V")
      return step(title, "Select V on the meter before measuring. " + text);
    const placed = (a: string, z: string) =>
      a && (a === z || r.continuity(a, z));
    const targets: string[] = [];
    const moves: string[] = [];
    if (!placed(b.red, red)) {
      targets.push(red);
      moves.push("red to " + nameOf(red));
    }
    if (!placed(b.black, black)) {
      targets.push(black);
      moves.push("black to " + nameOf(black));
    }
    const action = moves.length
      ? "Drag " + moves.join(" and ") + ". "
      : "Leave the probes in place. ";
    return step(title, (b.power ? "" : power + " ") + action + text, targets);
  };
  if (b.trip)
    return step(
      "Reset the supply",
      b.trip +
        (k === "torch" && n.reverse ? " Set Batteries to Right way." : "") +
        " Check the wiring, then tap Reset on the supply.",
    );
  if (pending < 0) {
    if (b.out)
      return finish(
        "Tap Plug in the music box. Leave both probes in place to check the loaded voltage.",
      );
    if (n.reverse) return finish("Set Batteries to Right way again.");
    if (k === "lantern" && works(k, b) && !r.continuity("+", "A2"))
      return finish(
        "With power off, return the probes and put the red supply lead back on its original strip (normally A2). Switch on. The lamp must work without the meter.",
      );
    if (!b.power) return finish(power + " The circuit must work on its own.");
    return finish(works(k, b) || "All checks passed. Tap Stamp ticket.");
  }

  switch (k) {
    case "lantern": {
      const connected = r.continuity("+", "A2");
      if (failed && s[current.key] > 5)
        return step(
          "Find the extra current",
          "The supply is feeding more than the lamp. Switch off and trace the extra path. Remove it and repeat the mA test.",
        );
      if (connected)
        return step(
          "Make a gap",
          "Switch off. Move the red supply lead from A2 to an unused strip such as A4. Leave the resistor in place.",
        );
      if (b.mode !== "A" || !b.red || !b.black || !b.power)
        return step(
          "Measure in series",
          "With the supply lead lifted, select mA. Drag red to +5 V and black to B2, then switch on. One reading can fill both rows.",
          ["+", "B2"],
          1,
        );
      return step(
        "Check the meter path",
        "Switch off. Bridge the gap with the meter on mA. The lamp and the whole lantern should each draw 4–5 mA.",
        [],
        1,
      );
    }
    case "music":
      if (current.key === "loaded" && b.out)
        return check(
          "Reconnect the box",
          "Tap Plug in the music box. Measure Box + to 0 V. Expect 3.2–3.4 V.",
        );
      if (failed)
        return step(
          "Adjust the divider",
          "The box needs 3.2–3.4 V while connected. " +
            off +
            " Then repeat both readings.",
        );
      return probe(
        current.label,
        "boxA",
        "-",
        pending === 0
          ? b.out
            ? "Record the unloaded voltage."
            : "Tap Unplug the music box and keep the probes there."
          : "Expect 3.2–3.4 V with the box connected.",
      );
    case "torch": {
      if (failed)
        return step(
          "Check the torch",
          (current.miss?.(s[current.key]) ??
            "The lamp must stay off with reversed batteries.") +
            " " +
            off,
        );
      if (pending === 1)
        return check(
          "Test backwards",
          "Set Batteries to Backwards. The lamp should go dark and the sheet should record 0 mA.",
        );
      if (n.reverse || pending === 2)
        return check(
          "Restore the batteries",
          "Tap Right way. The lamp should draw 4–5 mA again.",
        );
      const part = currentSpans(b, r, "led")[0]?.[0];
      if (b.power && !r.ledMA)
        return step(
          "Check the lamp",
          "Switch off and check the loop, including the direction of the diode. Switch on with Batteries set to Right way.",
        );
      if (!part)
        return check(
          "Measure forward current",
          "With the batteries the right way, select V and probe both ends of the lit lamp’s resistor.",
        );
      const [a, z] =
        (r.voltage(part.a, part.b) ?? 0) >= 0
          ? [part.a, part.b]
          : [part.b, part.a];
      return probe(
        "Measure forward current",
        a,
        z,
        "The sheet converts the resistor voltage to mA. Aim for 4–5 mA.",
      );
    }
    case "badge":
      if (failed)
        return step(
          "Adjust the resistance",
          current.miss!(s[current.key]) +
            " " +
            off +
            " Test both extremes again.",
        );
      return check(
        [
          "Test the brightest badge",
          "Test the dimmest badge",
          "Check the batch",
        ][pending],
        [
          "Set Supply to 5.25 V and Resistor to −5%. Check for 5 mA or less.",
          "Set Supply to 4.75 V and Resistor to +5%. Check for at least 3 mA.",
          "Tap Build twenty. All 20 must stay within 3–5 mA.",
        ][pending],
      );
    case "moth":
      if (failed)
        return step(
          "Adjust the divider",
          current.miss!(s[current.key]) +
            " " +
            off +
            " Repeat all three light levels.",
        );
      return probe(
        "Test " + ["daylight", "evening", "darkness"][pending],
        "moth",
        "-",
        `Set Blind to ${["Open", "Half", "Shut"][pending]}. Look for ${current.goal} V. Keep the probes there.`,
      );
    case "clock":
      if (failed)
        return step(
          "Check the clock",
          (current.miss?.(s[current.key]) ||
            "The lamp must go dark when the chime is off.") +
            " " +
            off,
        );
      if (pending === 3)
        return check(
          "Silence the chime",
          "Set Chime to Off. The sheet checks that lamp current falls to 0 mA.",
        );
      if (!n.signal || !b.power)
        return check(
          "Sound the chime",
          "Set Chime to On. Leave it on for all three measurements.",
        );
      if (!pending) {
        const part = currentSpans(b, r, "signal")[0]?.[0];
        if (!part)
          return step(
            "Check the base path",
            "Connect Chime to the base through a resistor with power off. Turn the supply and chime on again.",
          );
        const [a, z] =
          (r.voltage(part.a, part.b) ?? 0) >= 0
            ? [part.a, part.b]
            : [part.b, part.a];
        return probe(
          "Measure the base current",
          a,
          z,
          "Measure across the base resistor. The chime can supply up to 5 mA.",
        );
      }
      if (pending === 1)
        return probe(
          "Measure the lamp",
          "lampA",
          "lampK",
          "The sheet converts the lamp voltage to current. Expect 38–42 mA.",
        );
      return probe(
        "Check the transistor",
        "E9",
        "E11",
        "Measure collector to emitter. Expect less than 0.3 V with the lamp lit.",
      );
    case "alarm":
      if (n.start)
        return step(
          "Timing run " + (pending + 1),
          "Wait for Wake to reach 3.2 V. The sheet records the time automatically.",
        );
      if (failed)
        return step(
          "Restart the three runs",
          current.miss!(s[current.key]) +
            " Empty the capacitor. Start begins again at run 1.",
          [],
          0,
        );
      return check(
        "Time run " + (pending + 1),
        "Tap Empty the capacitor, then Start. Wait for a reading of 3.5–6.5 s. You need three in a row.",
      );
    case "lighthouse":
      if (!pending)
        return probe(
          "Check chip power",
          "B6",
          "H6",
          failed
            ? "Pin 8 needs 5 V. Check its supply jumper with power off."
            : "These strips reach pins 8 and 1. Expect about 5 V.",
        );
      return check(
        "Time one flash",
        (failed ? "Check the timing resistor and try again. " : "") +
          (held
            ? "Drag A and B to consecutive rising edges. Tap Record A to B. Aim for 0.9–1.1 s. Tap Run the chart to try again."
            : "When two flashes appear, tap Hold the chart or drag a marker to pause. Mark consecutive rising edges and tap Record A to B."),
      );
    case "jar": {
      const pairs = rows
        .map((row, i) => ({ row, i, count: s[row.key] ?? 0 }))
        .sort((a, b) => a.count - b.count);
      const next = pairs.find(({ i, count }) => i + 1 !== s.last && count < 2);
      const { row, i, count } =
        next ?? pairs.find(({ i }) => i + 1 !== s.last)!;
      const done = pairs.reduce((sum, p) => sum + p.count, 0);
      const action = next
        ? "Tap Check this pair."
        : "Check this different pair once before returning to the last one.";
      return {
        ...step(
          next ? `Check ${count + 1} of 2 · ${row.label}` : "Change pairs",
          (b.power ? "" : power + " ") +
            `Key A → ${i & 1 ? "Hold" : "Let go"}. Key B → ${i & 2 ? "Hold" : "Let go"}. ${action}`,
          [],
          done,
          9,
        ),
        row: row.key,
      };
    }
    case "doorbell":
      if (
        Object.keys(s).some((key) => key.startsWith("step") && s[key] === 0) &&
        !pending
      )
        return step(
          "Restart the memory test",
          "Check both cross links with power off. Switch on, release Bell, hold Clear and let go. Then hold Bell to start again.",
        );
      return check(
        "Test the memory",
        [
          "Release both buttons. Hold Clear, then let go. Hold Bell to turn on the light.",
          "Let go of Bell. The light must stay on.",
          "Hold Bell again. The light should still be on.",
          n.bell
            ? "Let go of Bell before holding Clear."
            : "Hold Clear. The light must turn off.",
          "Let go of Clear. The light must stay off.",
        ][pending],
      );
    case "jukebox":
      if (!s.named)
        return step(
          "Identify both faults",
          "Choose two faults below, then tap Name the faults. Both must be right before you can stamp.",
        );
      return check(
        "Test both coin states",
        "After fixing both faults, tap Test the jukebox. It checks for one flash per second with a coin and no flashes without one.",
      );
    case "watch": {
      const missing = spec.findIndex((c) => !s[`e${c.light}${c.set}`]);
      if (missing >= 0)
        return {
          ...step(
            "Predict the lamp",
            `${rows[missing].label}. Tap Lamp ? in that row to choose Flash. Tap again for Dark. Fill all six rows.`,
            [],
            missing,
            8,
          ),
          row: rows[missing].key,
        };
      return step(
        "Test all six cases",
        (b.power ? "" : power + " ") +
          (failed ? "Check the marked rows and the wiring. " : "") +
          "Tap Run my tests. The bench sets the blind and watch for you.",
        [],
        6,
        8,
      );
    }
    case "dancer":
      if (failed && pending !== 2)
        return step(
          "Check the motor",
          current.miss!(s[current.key]) + " " + off,
        );
      if (!n.turn || !b.power)
        return check(
          "Start the dancer",
          `Set Turn to On. Wait for her to spin. ${s.turns ?? 0} of 3 stops recorded.`,
        );
      if (!pending)
        return probe(
          "Measure the motor",
          "motorA",
          "motorK",
          "Leave Turn on. Expect 4.5–5 V across the spinning motor.",
        );
      return check(
        "Catch the kick",
        `When she spins, set Turn to Off. The sheet records the peak automatically. Keep it under 10 V. Stop ${(s.turns ?? 0) + 1} of 3.`,
      );
    case "train":
      return step(
        "Test speed and pulses",
        (b.power ? "" : power + " ") +
          (failed ? current.miss!(s[current.key]) + " " : "") +
          "Tap Run a lap to record both readings. Aim for 55–63% speed and at least 20 pulses per second.",
        [],
        0,
      );
    case "curtain":
      if (failed)
        return step(
          "Check the motor wiring",
          "Let go of both controls. Switch off and check the two paths through the motor. Repeat both directions.",
        );
      if (pending === 2)
        return check(
          "Stop the motor",
          "Tap Let go for both Open and Close. The sheet checks for 0 mA.",
        );
      if ((pending === 1 && n.open) || (!pending && n.close))
        return step(
          "Release first",
          `Tap Let go under ${n.open ? "Open" : "Close"} before reversing. Never hold both.`,
        );
      return probe(
        pending === 0 ? "Open the curtain" : "Close the curtain",
        "motorL",
        "motorR",
        `Hold ${pending === 0 ? "Open" : "Close"}. Expect ${pending === 0 ? "4 to 5" : "−4 to −5"} V. Keep red on Motor 1.`,
      );
  }
}
