export type PartKind = "wire" | "resistor" | "diode" | "cap";
export type Part = {
  id: string;
  kind: PartKind;
  a: string;
  b: string;
  ohms?: number;
  /** Capacitance in microfarads. */
  uf?: number;
  bend?: number;
};

/** Things a job brings along. Players wire them up but can't move them. */
export type Device =
  | {
      kind: "led";
      id: string;
      a: string;
      b: string;
      volts: number;
      back?: number;
    }
  | { kind: "load"; id: string; a: string; b: string; ohms: number }
  /** Holds a point at a voltage above the supply's 0 V. Above `max` mA it gives up. */
  | { kind: "source"; id: string; a: string; volts: number; max: number }
  | { kind: "npn" | "pnp"; id: string; c: string; b: string; e: string }
  /** A motor's winding. It has resistance, and it resists any change in its current. */
  | {
      kind: "coil";
      id: string;
      a: string;
      b: string;
      ohms: number;
      henries: number;
    }
  | {
      kind: "gate";
      id: string;
      op: "and" | "nor";
      in: [string, string];
      out: string;
      vcc: string;
      gnd: string;
    }
  | {
      kind: "timer";
      id: string;
      gnd: string;
      trigger: string;
      out: string;
      reset: string;
      discharge: string;
      threshold: string;
      vcc: string;
    };
export type Rig = {
  devices: Device[];
  volts?: number;
  /** Batteries in backwards. */
  reverse?: boolean;
  /** Where the probes sit when the meter counts current. */
  meter?: { red: string; black: string };
};
/** What a circuit remembers from one moment to the next. */
export type Live = {
  caps: Record<string, number>;
  chips: Record<string, boolean>;
  /** The guess an undecided input makes, rerolled by the caller. */
  noise: Record<string, boolean>;
  /** Current through each coil, in mA. */
  coils: Record<string, number>;
  /** How fast a motor turns, where 1 is flat out and below 0 is backwards. */
  speed: number;
  /** How far whatever it drives has got. */
  at: number;
};
export const live = (): Live => ({
  caps: {},
  chips: {},
  noise: {},
  coils: {},
  speed: 0,
  at: 0,
});

export type Result = {
  ledMA: number;
  /** Current through each device and part, from its first lead to its second. */
  mA: Record<string, number>;
  /** Everything the supply delivers. */
  supplyMA: number;
  meterMA: number;
  trip: string | null;
  fuse: boolean;
  /** Chip inputs that are neither a clear yes nor a clear no. */
  undecided: string[];
  /** Transistors that are only half on. */
  partly: string[];
  /** The most volts any transistor had to hold back as a coil's path was cut. */
  kick: number;
  continuity: (a: string, b: string) => boolean;
  voltage: (red: string, black: string) => number | null;
  node: (id: string) => string;
};

const oneLed: Rig = {
  devices: [{ kind: "led", id: "led", a: "anode", b: "cathode", volts: 2 }],
};
export const drop = 0.7,
  gain = 50,
  settled = 0.2,
  /** A small transistor gives up when it has to hold back more than this. */
  breakdown = 40;
/** Logic levels: below is no, above is yes, between is anyone's guess. */
export const low = 1.5,
  high = 3.5;
const leak = 1e-10,
  /** Less than a leak between two blocked parts can pass, in mA. */
  trickle = 1e-12,
  /** Seconds. Short enough that a coil's current hasn't begun to change. */
  blink = 1e-7;

function strip(id: string): string {
  const hole = /^([A-JPQ])([1-9]|1[0-7])$/.exec(id);
  if (!hole) return id;
  if (hole[1] >= "P") return "rail" + hole[1];
  return (hole[1] <= "E" ? "A" : "F") + hole[2];
}

function wireNodes(parts: Part[]) {
  const parent = new Map<string, string>();
  function node(id: string): string {
    const start = strip(id);
    let root = start;
    while (parent.has(root)) root = parent.get(root)!;
    if (start !== root) parent.set(start, root);
    return root;
  }
  for (const part of parts) {
    if (part.kind !== "wire") continue;
    const a = node(part.a);
    const b = node(part.b);
    if (a !== b) parent.set(a, b);
  }
  return node;
}

/** Partial pivoting also handles the zero diagonals in constraint rows. Null when nothing fits. */
function eliminate(rows: Float64Array[]): number[] | null {
  const n = rows.length;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(rows[j][i]) > Math.abs(rows[pivot][i])) pivot = j;
    }
    const row = rows[pivot];
    if (Math.abs(row[i]) < 1e-14) return null;
    rows[pivot] = rows[i];
    rows[i] = row;
    const scale = row[i];
    for (let k = i; k <= n; k++) row[k] /= scale;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const factor = rows[j][i];
      if (!factor) continue;
      for (let k = i; k <= n; k++) rows[j][k] -= factor * row[k];
    }
  }
  return rows.map((row) => row[n]);
}

/** A device that behaves differently on each side of a threshold. */
type Bend = {
  id: string;
  a: string;
  b: string;
  volts: number;
  back?: number;
  /** A transistor's collector, and which end of the junction its current enters. */
  c?: string;
  pnp?: boolean;
};
/** The two ends a transistor joins. Current enters at the first. */
const path = (d: Bend): [string, string] => (d.pnp ? [d.a, d.c!] : [d.c!, d.b]);
type Link = { id: string; a: string; b: string; mS: number; push: number };

/**
 * Solves the circuit at rest, or `dt` seconds after the moment held in `memory`.
 * Voltages are in V, currents in mA and conductances in mS.
 */
export function solve(
  parts: Part[],
  power: boolean,
  rig: Rig = oneLed,
  memory: Live = live(),
  dt = 0,
): Result {
  const node = wireNodes(parts);
  const continuity = (a: string, b: string) => node(a) === node(b);
  const off = (trip: string | null, fuse = false): Result => ({
    node,
    continuity,
    trip,
    fuse,
    ledMA: 0,
    mA: {},
    supplyMA: 0,
    meterMA: 0,
    undecided: [],
    partly: [],
    kick: 0,
    voltage: () => null,
  });
  if (!power) return off(null);
  const supply = rig.volts ?? 5,
    plus = node("+"),
    minus = node("-");
  if (plus === minus) return off("Short circuit between + and −.");
  const fixed = new Map([
    [plus, rig.reverse ? 0 : supply],
    [minus, rig.reverse ? supply : 0],
  ]);
  const sources: { id: string; at: string; max: number }[] = [];
  for (const d of rig.devices)
    if (d.kind === "source") {
      const at = node(d.a);
      if (fixed.has(at)) {
        if (fixed.get(at) !== d.volts)
          return off("Two different voltages are joined together.");
      } else fixed.set(at, d.volts);
      sources.push({ id: d.id, at, max: d.max });
    }
  const probe = rig.meter && {
    red: node(rig.meter.red),
    black: node(rig.meter.black),
  };
  const metered = !!probe && probe.red !== probe.black;
  if (
    metered &&
    fixed.has(probe.red) &&
    fixed.has(probe.black) &&
    fixed.get(probe.red) !== fixed.get(probe.black)
  )
    return off(
      "Fuse blown. In mA mode the meter is almost a plain wire, so it shorted the supply.",
      true,
    );

  const links: Link[] = [],
    bends: Bend[] = [];
  const resist = (id: string, a: string, b: string, ohms: number) => {
    if (node(a) !== node(b))
      links.push({ id, a: node(a), b: node(b), mS: 1000 / ohms, push: 0 });
  };
  for (const p of parts) {
    if (p.kind === "resistor") {
      if (!p.ohms || p.ohms < 0 || !Number.isFinite(p.ohms))
        return off("Check the resistor value.");
      resist(p.id, p.a, p.b, p.ohms);
    } else if (p.kind === "diode")
      bends.push({ id: p.id, a: node(p.a), b: node(p.b), volts: drop });
    else if (p.kind === "cap" && dt && node(p.a) !== node(p.b)) {
      const mS = (p.uf! / dt) * 1e-3;
      links.push({
        id: p.id,
        a: node(p.a),
        b: node(p.b),
        mS,
        push: mS * (memory.caps[p.id] ?? 0),
      });
    }
  }
  for (const d of rig.devices) {
    if (d.kind === "load") resist(d.id, d.a, d.b, d.ohms);
    if (d.kind === "coil" && node(d.a) !== node(d.b)) {
      const push = dt ? d.henries / dt : 0,
        mS = 1000 / (d.ohms + push);
      links.push({
        id: d.id,
        a: node(d.a),
        b: node(d.b),
        mS,
        push: (-mS * push * (memory.coils[d.id] ?? 0)) / 1000,
      });
    }
    if (d.kind === "led")
      bends.push({
        id: d.id,
        a: node(d.a),
        b: node(d.b),
        volts: d.volts,
        back: d.back,
      });
    if (d.kind === "npn")
      bends.push({
        id: d.id,
        a: node(d.b),
        b: node(d.e),
        c: node(d.c),
        volts: drop,
      });
    if (d.kind === "pnp")
      bends.push({
        id: d.id,
        a: node(d.e),
        b: node(d.b),
        c: node(d.c),
        pnp: true,
        volts: drop,
      });
  }
  const active = bends.filter((d) => d.a !== d.b);
  const passive = links.length;

  /**
   * One guess at which devices conduct: 0 is off, 1 is on, 2 is a transistor held fully
   * on, and −1 is an LED forced backwards.
   */
  function attempt(modes: number[], soft = 0) {
    const known = new Map<string, number>();
    const touch = (id: string) => {
      if (!fixed.has(id) && !known.has(id)) known.set(id, known.size);
    };
    const near = new Map<string, string[]>();
    const join = (a: string, b: string) => {
      near.set(a, [...(near.get(a) ?? []), b]);
      near.set(b, [...(near.get(b) ?? []), a]);
    };
    const reach = () => {
      const seen = new Set(fixed.keys());
      for (const id of seen) for (const to of near.get(id) ?? []) seen.add(to);
      return seen;
    };
    for (const l of links) join(l.a, l.b);
    if (metered) join(probe.red, probe.black);
    active.forEach((d, i) => {
      if (!modes[i]) return;
      join(d.a, d.b);
      if (d.c) join(...path(d));
    });
    // Only supply-referenced points have a voltage worth reporting.
    const firm = reach();
    active.forEach((d) => {
      join(d.a, d.b);
      if (d.c) join(...path(d));
    });
    for (const id of reach()) touch(id);
    const here = (id: string) => fixed.has(id) || known.has(id);

    let n = known.size;
    const branch = active.map((d, i) => (modes[i] && here(d.a) ? n++ : -1));
    const collector = active.map((d, i) =>
      modes[i] === 2 && here(d.a) ? n++ : -1,
    );
    const gauge = metered && here(probe.red) ? n++ : -1;
    const rows = Array.from({ length: n }, () => new Float64Array(n + 1));
    const add = (row: number, id: string, k: number) => {
      if (fixed.has(id)) rows[row][n] -= k * fixed.get(id)!;
      else rows[row][known.get(id)!] += k;
    };
    const into = (id: string, column: number, k: number) => {
      if (known.has(id)) rows[known.get(id)!][column] += k;
    };
    const conduct = (a: string, b: string, mS: number, push = 0) => {
      if (!here(a)) return;
      if (known.has(a)) {
        add(known.get(a)!, a, mS);
        add(known.get(a)!, b, -mS);
        rows[known.get(a)!][n] += push;
      }
      if (known.has(b)) {
        add(known.get(b)!, b, mS);
        add(known.get(b)!, a, -mS);
        rows[known.get(b)!][n] -= push;
      }
    };
    for (const l of links) conduct(l.a, l.b, l.mS, l.push);
    active.forEach((d, i) => {
      if (!here(d.a)) return;
      if (!modes[i]) {
        conduct(d.a, d.b, leak);
        if (d.c) conduct(...path(d), leak);
        return;
      }
      const at = branch[i];
      into(d.a, at, 1);
      into(d.b, at, -1);
      add(at, d.a, 1);
      add(at, d.b, -1);
      rows[at][at] -= soft;
      rows[at][n] += modes[i] < 0 ? -d.back! : d.volts;
      if (!d.c) return;
      const [enter, leave] = path(d);
      if (modes[i] === 2) {
        into(enter, collector[i], 1);
        into(leave, collector[i], -1);
        add(collector[i], enter, 1);
        add(collector[i], leave, -1);
        rows[collector[i]][n] += settled;
      } else {
        into(enter, at, gain);
        into(leave, at, -gain);
      }
    });
    if (gauge >= 0) {
      into(probe!.red, gauge, 1);
      into(probe!.black, gauge, -1);
      add(gauge, probe!.red, 1);
      add(gauge, probe!.black, -1);
    }
    const x = n ? eliminate(rows) : [];
    if (!x) return null;
    const volts = new Map(fixed);
    for (const [id, i] of known) volts.set(id, x[i]);
    const flow = active.map((_, i) => (branch[i] < 0 ? 0 : x[branch[i]]));
    const lift = active.map((d, i) =>
      collector[i] >= 0
        ? x[collector[i]]
        : d.c && modes[i]
          ? gain * flow[i]
          : 0,
    );
    // The first device that disagrees with the guess, and what it would rather do.
    let wrong: [number, number] | undefined;
    active.forEach((d, i) => {
      if (wrong || !here(d.a)) return;
      const across = volts.get(d.a)! - volts.get(d.b)!;
      const held = () => {
        const [enter, leave] = path(d);
        return volts.get(enter)! - volts.get(leave)!;
      };
      if (modes[i] === 0) {
        if (across > d.volts + 1e-9) wrong = [i, d.c ? 2 : 1];
        else if (d.back && -across > d.back + 1e-9) wrong = [i, -1];
      } else if (modes[i] < 0) {
        if (flow[i] > -trickle) wrong = [i, 0];
      } else if (flow[i] < trickle) wrong = [i, 0];
      else if (d.c && modes[i] === 2 && lift[i] > gain * flow[i] + 1e-9)
        wrong = [i, 1];
      else if (d.c && modes[i] === 1 && held() < settled - 1e-9) wrong = [i, 2];
    });
    return {
      volts,
      firm,
      flow,
      lift,
      wrong,
      meterMA: gauge < 0 ? 0 : x[gauge],
    };
  }
  function analog(soft = 0) {
    let modes = active.map(() => 0);
    const tried = new Set<string>();
    while (!tried.has(modes.join())) {
      tried.add(modes.join());
      const guess = attempt(modes, soft);
      if (!guess) break;
      if (!guess.wrong) return { modes, ...guess };
      const [at, to] = guess.wrong;
      modes = modes.map((m, i) => (i === at ? to : m));
    }
    const choices = active.map((d) =>
      d.c ? [0, 1, 2] : d.back ? [0, 1, -1] : [0, 1],
    );
    const total = choices.reduce((k, c) => k * c.length, 1);
    for (let k = total - 1; k >= 0; k--) {
      let rest = k;
      modes = choices.map((c) => {
        const pick = c[rest % c.length];
        rest = Math.floor(rest / c.length);
        return pick;
      });
      const guess = attempt(modes, soft);
      if (guess && !guess.wrong) return { modes, ...guess };
    }
    return null;
  }

  /** Nothing limits the current somewhere. A little imaginary resistance shows where. */
  function overload() {
    const rough = analog(1e-3);
    const worst = rough
      ? active
          .map((d, i) => ({ d, i: Math.abs(rough.flow[i]) }))
          .filter(({ i }) => i > 20)
      : [];
    if (worst.some(({ d }) => d.c))
      return "Too much current into the transistor’s base. It needs a series resistor.";
    if (worst.some(({ d }) => d.volts !== drop))
      return "LED overload. Add a series resistor.";
    return worst.length
      ? "Diode overload. Nothing limits its current."
      : "Something here has nothing limiting its current. Add a series resistor.";
  }

  // Chips look at their inputs, set their outputs, and look again until nothing changes.
  const chips = rig.devices.filter(
    (d) => d.kind === "gate" || d.kind === "timer",
  );
  // A gate whose output goes nowhere can float all it likes.
  const used = new Set(parts.flatMap((p) => [node(p.a), node(p.b)]));
  let state: ReturnType<typeof analog> = null,
    undecided: string[] = [];
  for (let round = 0; round < 24; round++) {
    links.length = passive;
    for (const d of chips) {
      const between = (state as any)?.volts,
        vcc = node(d.vcc),
        gnd = node(d.gnd);
      const firmly = (id: string) => fixed.get(id) ?? between?.get(id);
      const span = (firmly(vcc) ?? NaN) - (firmly(gnd) ?? NaN);
      if (!(span > 4)) continue;
      const on = !!memory.chips[d.id];
      resist(d.id, d.out, on ? d.vcc : d.gnd, 20);
      if (d.kind === "timer" && !on)
        resist(d.id + "-empty", d.discharge, d.gnd, 15);
    }
    state = analog();
    if (!state) break;
    const { volts, firm } = state;
    const read = (id: string) =>
      firm.has(node(id)) ? volts.get(node(id))! : null;
    undecided = [];
    let changed = false;
    for (const d of chips) {
      const base = read(d.gnd) ?? 0,
        span = (read(d.vcc) ?? 0) - base;
      if (!(span > 4)) {
        if (memory.chips[d.id]) changed = true;
        memory.chips[d.id] = false;
        continue;
      }
      const logic = (id: string) => {
        const v = read(id);
        if (v !== null && v - base < low) return false;
        if (v !== null && v - base > high) return true;
        if (
          !undecided.includes(id) &&
          (d.kind !== "gate" || used.has(node(d.out)))
        )
          undecided.push(id);
        return !!memory.noise[id];
      };
      const was = !!memory.chips[d.id];
      let now = was;
      if (d.kind === "gate") {
        const [a, b] = d.in.map(logic);
        now = d.op === "and" ? a && b : !(a || b);
      } else {
        const trigger = read(d.trigger),
          threshold = read(d.threshold);
        if (threshold !== null && threshold - base >= (span * 2) / 3)
          now = false;
        if (trigger !== null && trigger - base <= span / 3) now = true;
        const reset = read(d.reset);
        if (reset === null) {
          undecided.push(d.reset);
          if (!memory.noise[d.reset]) now = false;
        } else if (reset - base < drop) now = false;
      }
      if (now !== was) {
        memory.chips[d.id] = now;
        changed = true;
        break;
      }
    }
    if (!changed && round) break;
  }
  if (!state) return off(overload());
  const { volts, firm, modes, flow, lift } = state;
  const mA: Record<string, number> = {};
  const total = new Map<string, number>();
  const spend = (a: string, b: string, i: number) => {
    total.set(a, (total.get(a) ?? 0) + i);
    total.set(b, (total.get(b) ?? 0) - i);
  };
  for (const l of links) {
    const i = volts.has(l.a)
      ? (volts.get(l.a)! - volts.get(l.b)!) * l.mS - l.push
      : 0;
    mA[l.id] = i;
    spend(l.a, l.b, i);
  }
  active.forEach((d, i) => {
    mA[d.id] = Math.abs(flow[i]) < 1e-8 ? 0 : flow[i];
    spend(d.a, d.b, flow[i]);
    if (d.c) {
      mA[d.id + "-c"] = lift[i];
      spend(...path(d), lift[i]);
    }
  });
  if (metered) spend(probe.red, probe.black, state.meterMA);
  for (const d of rig.devices) {
    if (d.kind !== "led") continue;
    const i = mA[d.id] ?? 0;
    if (i < -1e-9)
      return off(
        "The LED was forced backwards and gave up. We fitted a new one.",
      );
    if (i > 20 + 1e-9) return off("LED overload above 20 mA.");
  }
  for (const { id, at, max } of sources) {
    mA[id] = total.get(at) ?? 0;
    if (mA[id] > max + 1e-9)
      return off(
        `That signal can only push a few mA. This asks it for ${mA[id].toFixed(0)} mA.`,
      );
  }
  for (const d of chips)
    if (Math.abs(mA[d.id] ?? 0) > 40)
      return off(
        "Chip output overload. It needs a resistor, or it’s joined to something that fights it.",
      );
  const supplyMA = total.get(rig.reverse ? minus : plus) ?? 0;
  if (supplyMA > 100 + 1e-9) return off("Supply overload above 100 mA.");
  // A coil whose path is cut keeps pushing. Look at the very moment it happens.
  let kick = 0;
  if (dt > blink) {
    const cut = rig.devices.some((d) => {
      const was = d.kind === "coil" ? Math.abs(memory.coils[d.id] ?? 0) : 0;
      return was > 1 && Math.abs(mA[d.id] ?? 0) < was * 0.6;
    });
    if (cut)
      kick = solve(parts, power, rig, structuredClone(memory), blink).kick;
    if (kick > breakdown)
      return off(
        `The motor’s kick went past ${breakdown} V, and the transistor died. We fitted a new one.`,
      );
  } else if (dt)
    active.forEach((d, i) => {
      if (!d.c || modes[i] || !volts.has(d.c)) return;
      const [enter, leave] = path(d);
      kick = Math.max(kick, volts.get(enter)! - volts.get(leave)!);
    });
  for (const d of rig.devices)
    if (d.kind === "coil" && dt) memory.coils[d.id] = mA[d.id] ?? 0;
  for (const p of parts)
    if (p.kind === "cap" && dt) {
      const a = volts.get(node(p.a)),
        b = volts.get(node(p.b));
      if (a !== undefined && b !== undefined) memory.caps[p.id] = a - b;
    }
  const led = rig.devices.find((d) => d.kind === "led");
  return {
    node,
    continuity,
    trip: null,
    fuse: false,
    ledMA: (led && mA[led.id]) ?? 0,
    mA,
    supplyMA,
    meterMA: state.meterMA,
    undecided,
    partly: active
      .filter((d, i) => d.c && modes[i] === 1 && lift[i] > 1e-3)
      .map((d) => d.id),
    kick,
    voltage(red, black) {
      const a = node(red),
        b = node(black);
      return firm.has(a) && firm.has(b) ? volts.get(a)! - volts.get(b)! : null;
    },
  };
}
