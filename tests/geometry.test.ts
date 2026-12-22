import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { lampKit, postHeight } from "../src/detailed/lamp.ts";
import { cable, landing, meterCord } from "../src/detailed/models.ts";
import { points } from "../src/game.ts";

test("the glass clears the mat and loose lugs seat on the binding posts", () => {
  const lamp = lampKit(new T.Group(), () => new T.Sprite());
  lamp.kit.updateMatrixWorld(true);
  for (const positive of [false, true])
    for (const negative of [false, true])
      for (const shorted of [false, true]) {
        lamp.update({ positive, negative, shorted });
        assert.equal(lamp.flow(1), positive && negative && !shorted);
        const lugs: T.Vector3[] = [];
        let glass = false;
        lamp.kit.traverseVisible((o) => {
          if (!(o instanceof T.Mesh)) return;
          const bounds = new T.Box3().setFromObject(o, true);
          assert.ok(
            bounds.min.y >= -1e-5,
            o.geometry.type + " intersects the mat",
          );
          if (o.geometry instanceof T.TorusGeometry)
            lugs.push(o.getWorldPosition(new T.Vector3()));
          if (o.material.transparent) {
            glass = true;
            assert.ok(
              bounds.containsPoint(
                lamp.source.getWorldPosition(new T.Vector3()),
              ),
            );
            assert.ok(bounds.min.y > postHeight);
          }
        });
        assert.ok(glass);
        assert.equal(lugs.length, 2);
        for (const lug of lugs) {
          const joined = lug.x < 0 ? positive : negative;
          assert.equal(Math.abs(lug.x), joined ? 114 : 206);
          assert.equal(lug.z, 0);
          assert.equal(lug.y === postHeight, joined);
        }
      }
});

test("meter cords stay above the desk and enter both strain reliefs along their axes", () => {
  const desk = 0.075;
  for (const scale of [0.5, 0.64, 0.78])
    for (const side of [-1, 1])
      for (const deployed of [false, true]) {
        const jack = new T.Vector3(
          side * 0.76 * scale,
          desk + 1.25 * scale,
          3.12 * scale,
        );
        const tail = deployed
          ? new T.Vector3(-3.8, 1.15, -0.8)
          : new T.Vector3(2.4 + side * 0.25, desk + 0.32, 2.1);
        const lead = deployed
          ? new T.Vector3(0.2, 0.12, side * 0.22)
          : new T.Vector3(0, 0, 0.35);
        const path = meterCord(
          jack,
          tail,
          lead,
          3.36 * scale + 0.55,
          desk + 0.12,
          deployed ? -1.75 * scale - 0.2 : undefined,
        );
        const mesh = cable(path, 0.072, 0, 90);
        assert.ok(new T.Box3().setFromObject(mesh, true).min.y >= desk);
        assert.ok(path.getPoint(0).distanceTo(jack) < 1e-6);
        assert.ok(path.getPoint(1).distanceTo(tail) < 1e-6);
        assert.ok(path.getTangent(0).z > 0.98);
        assert.ok(path.getTangent(1).dot(lead.clone().normalize()) < -0.98);
      }
});
test("terminal probes use the screw offset and holes retain their own centers", () => {
  for (const id of ["+", "anode", "cathode", "-"]) {
    assert.equal(landing(id).x, points[id].x);
    assert.ok(Math.abs(landing(id).y - points[id].y - 0.27 * 6.3) < 1e-6);
  }
  assert.deepEqual(landing("A2"), points.A2);
});
