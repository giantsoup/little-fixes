export type Part = {
  id: string;
  kind: "wire" | "resistor";
  a: string;
  b: string;
  ohms?: number;
  bend?: number;
};

export type Result = {
  ledMA: number;
  trip: string | null;
  continuity: (a: string, b: string) => boolean;
  voltage: (red: string, black: string) => number | null;
  node: (id: string) => string;
};

function strip(id: string): string {
  const hole = /^([A-J])([1-9]|1[0-7])$/.exec(id);
  return hole ? (hole[1] <= "E" ? "A" : "F") + hole[2] : id;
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

// Partial pivoting also handles the zero diagonal in the LED constraint row.
function eliminate(rows: Float64Array[]): number[] {
  const n = rows.length;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(rows[j][i]) > Math.abs(rows[pivot][i])) pivot = j;
    }
    const row = rows[pivot];
    rows[pivot] = rows[i];
    rows[i] = row;
    const scale = row[i];
    for (let k = i; k <= n; k++) row[k] /= scale;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const factor = rows[j][i];
      for (let k = i; k <= n; k++) rows[j][k] -= factor * row[k];
    }
  }
  return rows.map((row) => row[n]);
}

export function solve(parts: Part[], power: boolean): Result {
  const node = wireNodes(parts);
  const continuity = (a: string, b: string) => node(a) === node(b);
  const off = (trip: string | null): Result => ({
    node,
    continuity,
    trip,
    ledMA: 0,
    voltage: () => null,
  });
  if (!power) return off(null);
  const plus = node("+");
  const minus = node("-");
  if (plus === minus) return off("Short circuit between + and −.");
  const anode = node("anode");
  const cathode = node("cathode");
  const fixed = new Map([
    [plus, 5],
    [minus, 0],
  ]);
  const neighbors = new Map<string, { to: string; mS: number }[]>();
  function connect(from: string, to: string, mS: number) {
    if (!neighbors.has(from)) neighbors.set(from, []);
    neighbors.get(from)!.push({ to, mS });
  }
  for (const part of parts) {
    if (part.kind !== "resistor") continue;
    const a = node(part.a);
    const b = node(part.b);
    if (a === b) continue;
    if (!part.ohms || part.ohms < 0 || !Number.isFinite(part.ohms)) {
      return off("Check the resistor value.");
    }
    connect(a, b, 1000 / part.ohms);
    connect(b, a, 1000 / part.ohms);
  }

  // Only supply-referenced nodes have a determinate voltage with the LED open.
  const reachable = new Set(fixed.keys());
  for (const from of reachable) {
    for (const { to } of neighbors.get(from) ?? []) reachable.add(to);
  }
  const index = new Map<string, number>();
  for (const id of reachable) if (!fixed.has(id)) index.set(id, index.size);

  function network(conducting: boolean) {
    const led = index.size;
    const n = led + Number(conducting);
    const rows = Array.from({ length: n }, () => new Float64Array(n + 1));
    function add(row: Float64Array, id: string, coefficient: number) {
      if (fixed.has(id)) row[n] -= coefficient * fixed.get(id)!;
      else row[index.get(id)!] += coefficient;
    }
    // Each row balances outgoing currents in mA.
    for (const [id, i] of index) {
      for (const { to, mS } of neighbors.get(id) ?? []) {
        rows[i][i] += mS;
        add(rows[i], to, -mS);
      }
      if (conducting)
        rows[i][led] = Number(id === anode) - Number(id === cathode);
    }
    if (conducting) {
      rows[led][n] = 2;
      add(rows[led], anode, 1);
      add(rows[led], cathode, -1);
    }
    const solution = eliminate(rows);
    const volts = new Map(fixed);
    for (const [id, i] of index) volts.set(id, solution[i]);
    return { volts, ledMA: solution[led] ?? 0 };
  }

  let state = network(false);
  const va = state.volts.get(anode);
  const vc = state.volts.get(cathode);
  if (va !== undefined && vc !== undefined && va - vc > 2 + 1e-10) {
    if (anode === plus && cathode === minus)
      return off("LED overload. Add a series resistor.");
    state = network(true);
  }
  const { volts, ledMA } = state;
  if (ledMA > 20 + 1e-9) return off("LED overload above 20 mA.");
  let supplyMA = anode === plus ? ledMA : 0;
  for (const { to, mS } of neighbors.get(plus) ?? [])
    supplyMA += (5 - volts.get(to)!) * mS;
  if (supplyMA > 100 + 1e-9) return off("Supply overload above 100 mA.");

  return {
    node,
    continuity,
    ledMA,
    trip: null,
    voltage(red, black) {
      const a = volts.get(node(red));
      const b = volts.get(node(black));
      return a === undefined || b === undefined ? null : a - b;
    },
  };
}
