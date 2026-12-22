import test from "node:test";
import assert from "node:assert/strict";
import { drizzle, droplet, rate, benchLevel } from "../src/detailed/rain.ts";
import { checked, fresh } from "../src/game.ts";
test("drips stay below the drizzle and the loop has no silent edge", () => {
  let seed = 73;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const rms = (s: Float32Array) =>
    Math.sqrt(s.reduce((a, x) => a + x * x, 0) / s.length);
  const bed = new Float32Array(rate * 8);
  drizzle(bed, random);
  const average = rms(bed);
  assert.ok(average > 0.0008 && average < 0.0016);
  // The bed contains its own pane taps. A quiet average can hide loud bursts.
  for (let i = 0; i < bed.length; i += 480)
    assert.ok(rms(bed.subarray(i, i + 480)) < average * 1.3);
  for (const edge of [bed.slice(0, 960), bed.slice(-960)])
    assert.ok(rms(edge) > average / 2);
  assert.ok(benchLevel > 0 && benchLevel < 1);
  const drip = new Float32Array(rate * 0.22);
  for (let i = 0; i < 100; i++) {
    droplet(drip, random);
    // Compare the first 20 ms, before the quiet tail can dilute the impact.
    // The mono drop is spread across two channels by an equal-power panner.
    const attack = rms(drip.subarray(0, 480)) / Math.SQRT2;
    assert.ok(attack > 0 && attack < average);
    assert.ok(rms(drip.slice(-480)) < 0.00001);
    assert.ok(drip.every((x) => Math.abs(x) < 0.005));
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
