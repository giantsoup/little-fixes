import test from "node:test";
import assert from "node:assert/strict";
import { drizzle, droplet, rate, benchLevel } from "../src/detailed/rain.ts";
import { checked, fresh } from "../src/game.ts";
test("drizzle stays well below the meter and the loop has no silent edge", () => {
  let seed = 73;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const rms = (s: Float32Array) =>
    Math.sqrt(s.reduce((a, x) => a + x * x, 0) / s.length);
  const bed = new Float32Array(rate * 8);
  drizzle(bed, random);
  const average = rms(bed);
  assert.ok(average > 0.0008 && average < 0.0016);
  for (const edge of [bed.slice(0, 960), bed.slice(-960)])
    assert.ok(rms(edge) > average / 2);
  assert.ok(benchLevel > 0 && benchLevel < 1);
  const drip = new Float32Array(rate * 0.22);
  for (let i = 0; i < 20; i++) {
    droplet(drip, random);
    assert.ok(rms(drip.slice(0, 480)) > average);
    assert.ok(rms(drip.slice(-480)) < 0.00001);
    assert.ok(drip.every((x) => Math.abs(x) < 0.025));
  }
});
test("older saves default to soft music and keep their mute preference", () => {
  const { music, ...old } = fresh();
  old.mute = true;
  const current = checked(old);
  assert.equal(current.music, "soft");
  assert.equal(current.mute, true);
  assert.equal(checked({ ...current, music: "off" }).music, "off");
  assert.throws(() => checked({ ...current, music: "bad" }));
});
