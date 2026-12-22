import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { cable } from "./models";

export type LampState = {
  positive: boolean;
  negative: boolean;
  shorted: boolean;
};

// Coordinates in the lesson's 700 × 520 illustration, with the origin on
// the mat under the two binding posts. Both posts and loose lugs are tap targets.
export const postHeight = 47.5;
const postX = 114,
  cellX = 2.6 * 64,
  cellZ = 179;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export function lampKit(
  cell: T.Group,
  halo: (color: number, size: number) => T.Sprite,
) {
  const kit = new T.Group();
  function mesh(
    parent: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function turned(parent: T.Group, mat: T.Material, profile: number[][]) {
    return mesh(
      parent,
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        64,
      ),
      mat,
    );
  }
  const ceramic = new T.MeshPhysicalMaterial({
    color: 0xe9dcc0,
    roughness: 0.32,
    clearcoat: 0.45,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xe2ad58,
    metalness: 0.94,
    roughness: 0.29,
  });
  const dark = new T.MeshStandardMaterial({ color: 0x271c14, roughness: 0.45 });
  const nickel = new T.MeshStandardMaterial({
    color: 0x918173,
    metalness: 0.85,
    roughness: 0.35,
  });
  mesh(kit, new RoundedBoxGeometry(310, 14, 126, 4, 6), dark, 0, 7);
  mesh(kit, new RoundedBoxGeometry(316, 31, 130, 5, 12), ceramic, 0, 20);
  for (const side of [-1, 1]) {
    const x = side * postX;
    const post = turned(kit, brass, [
      [24, 35],
      [24, 37],
      [13, 37],
      [13, 49],
      [16, 50],
      [16, 55],
      [14, 58],
      [0, 59],
    ]);
    post.position.x = x;
    mesh(kit, new T.BoxGeometry(24, 1.6, 3.5), dark, x, 59).rotation.y =
      side * 0.7;
  }
  // The porcelain foot stays horizontal. Everything above the swivel shares
  // one tilted axis, including the light source, thread, glass and filament.
  turned(kit, ceramic, [
    [59, 35],
    [59, 39],
    [56, 43],
    [50, 44],
    [47, 50],
    [40, 60],
    [33, 65],
    [0, 65],
  ]).position.z = -6;
  const axis = new T.Group();
  axis.position.set(0, 47, -4);
  axis.rotation.x = -0.92;
  kit.add(axis);
  turned(axis, dark, [
    [46, 0],
    [48, 24],
    [46, 30],
    [49, 32],
    [49, 38],
    [46, 41],
    [0, 41],
  ]);
  const thread = [[32, 40]];
  for (let i = 0; i < 5; i++)
    thread.push([36, 44 + 9 * i], [36, 47 + 9 * i], [31, 50 + 9 * i]);
  turned(axis, brass, [...thread, [32, 88], [0, 88]]);
  turned(axis, dark, [
    [30, 88],
    [29, 91],
    [0, 91],
  ]);
  const glass = new T.MeshPhysicalMaterial({
    color: 0xc4e6f3,
    metalness: 0,
    roughness: 0.055,
    ior: 1.52,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    specularIntensity: 1,
    emissive: 0xff9329,
  });
  // Increase the visible thickness towards the edge of the curved envelope.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float rim=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.0);
      // The curved glass catches the overhead light and the cool window.
      vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float key = smoothstep(0.955,0.992,dot(ray,normalize(vec3(-1.,0.6,-0.8))));
      float fill = smoothstep(0.983,0.999,dot(ray,normalize(vec3(1.,-0.35,-0.6))));
      diffuseColor.a += 0.65*rim + 0.65*key + 0.35*fill;
      outgoingLight += vec3(2.,1.9,1.6)*key + vec3(0.6,0.75,1.)*fill;
      outgoingLight += vec3(0.32,0.42,0.5)*rim;
      #include <opaque_fragment>
    `,
    );
  };
  const profile = [
    [29, 85],
    [30, 98],
    [32, 109],
    [37, 119],
    [47, 132],
  ];
  for (let i = 0; i <= 30; i++) {
    const a = -0.79 + ((Math.PI / 2 + 0.79) * i) / 30;
    profile.push([75 * Math.cos(a), 192 + 75 * Math.sin(a)]);
  }
  const globe = turned(axis, glass, profile);
  globe.castShadow = globe.receiveShadow = false;
  globe.renderOrder = 3;
  turned(axis, nickel, [
    [13, 90],
    [12, 95],
    [7, 101],
    [6, 135],
    [9, 141],
    [8, 146],
    [0, 148],
  ]);
  function tube(points: T.Vector3[], r: number, mat: T.Material) {
    mesh(
      axis,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        points.length * 2,
        r,
        8,
      ),
      mat,
    );
  }
  for (const side of [-1, 1])
    tube(
      [
        v(side * 6, 95, 1),
        v(side * 9, 144, 1),
        v(side * 23, 180, 2),
        v(side * 29, 204, 2),
      ],
      1.65,
      nickel,
    );
  const tungsten = new T.MeshStandardMaterial({
    color: 0x42261b,
    roughness: 0.48,
    emissive: 0xffbf48,
  });
  tube(
    Array.from({ length: 97 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      return v(
        -29 + (i * 58) / 96,
        204 + 5 * Math.sin(a),
        -3 + 5 * Math.cos(a),
      );
    }),
    1.65,
    tungsten,
  );
  const bloom = halo(0xff9b2d, 460),
    heart = halo(0xffdc7d, 158);
  bloom.position.set(0, 204, 0);
  heart.position.copy(bloom.position);
  axis.add(bloom, heart);
  cell.scale.setScalar(64);
  cell.position.z = cellZ;
  kit.add(cell);

  // A lug meets its crimp tangentially, leaving the screw slot (or the
  // empty hole) visible. The insulated wire ends inside the sleeve.
  const arrow = new T.MeshBasicMaterial({ color: 0xfff6d5, toneMapped: false });
  function lead(side: number, joined: boolean) {
    const g = new T.Group();
    const x = joined ? postX : 206,
      y = joined ? postHeight : 12;
    const ring = mesh(
      g,
      new T.TorusGeometry(20, 5.5, 12, 48),
      brass,
      side * x,
      y,
    );
    ring.rotation.x = Math.PI / 2;
    function sleeve(x: number, y: number, z: number) {
      mesh(
        g,
        new T.CylinderGeometry(11.5, 11.5, 24, 24),
        brass,
        side * x,
        y,
        z,
      ).rotation.z = Math.PI / 2;
      for (const dx of [-6, 6])
        mesh(
          g,
          new T.CylinderGeometry(11.9, 11.9, 2, 24),
          dark,
          side * (x + dx),
          y,
          z,
        ).rotation.z = Math.PI / 2;
    }
    sleeve(x + 30, y, 0);
    sleeve(cellX + 22, 12, cellZ);
    const wire = cable(
      [
        v(side * (cellX + 25), 12, cellZ),
        v(side * 225, 11, cellZ),
        v(side * 277, 11, 149),
        v(side * 296, 11, 94),
        v(side * (joined ? 282 : 291), 11, joined ? 35 : 44),
        v(side * (joined ? 226 : 278), joined ? 24 : 11, joined ? 4 : 12),
        v(side * (x + 51), y, 0),
        v(side * (x + 31), y, 0),
      ],
      9.5,
      side < 0 ? 0xf44b27 : 0x318bff,
      80,
    );
    g.add(wire);
    const curve = wire.geometry.parameters.path;
    const mark = mesh(g, new T.ConeGeometry(10, 20, 3), arrow);
    mark.castShadow = false;
    mark.position.copy(curve.getPointAt(0.49));
    mark.position.y += 10;
    mark.quaternion.setFromUnitVectors(
      v(0, 1, 0),
      curve.getTangentAt(0.49).multiplyScalar(-side),
    );
    kit.add(g);
    return { g, curve, mark };
  }
  const sides = [-1, 1].map((side) => [lead(side, false), lead(side, true)]);
  const bridge = cable(
    [
      v(-cellX, 12, cellZ - 10),
      v(-cellX, 12, 126),
      v(-145, 12, 96),
      v(0, 12, 87),
      v(145, 12, 96),
      v(cellX, 12, 126),
      v(cellX, 12, cellZ - 10),
    ],
    8,
    0xffad1e,
    72,
  );
  const sparks = Array.from({ length: 14 }, () => halo(0xfff0bd, 32));
  kit.add(bridge, ...sparks);
  let on = false;
  return {
    kit,
    source: heart,
    lit: () => on,
    update({ positive, negative, shorted }: LampState) {
      on = positive && negative && !shorted;
      bridge.visible = shorted;
      sides.forEach(([loose, joined], i) => {
        joined.g.visible = i === 0 ? positive : negative;
        loose.g.visible = !joined.g.visible;
        joined.mark.visible = on;
        loose.mark.visible = false;
      });
      glass.emissiveIntensity = on ? 1.3 : 0;
      glass.opacity = on ? 0.24 : 0.12;
      tungsten.emissiveIntensity = on ? 9 : 0;
      bloom.material.opacity = on ? 0.74 : 0;
      heart.material.opacity = on ? 0.95 : 0;
      for (const spark of sparks) spark.visible = on;
    },
    sparks: sparks.length,
    /** Where each side's current runs, in the direction it flows. */
    trails: (steps: number) =>
      sides.map(([, joined], side) =>
        Array.from({ length: steps + 1 }, (_, i) => {
          const p = joined.curve.getPointAt(side ? 1 - i / steps : i / steps);
          p.y += 11;
          return kit.localToWorld(p);
        }),
      ),
    /** The resting bench moves its sparks without redrawing the scene. */
    hideSparks() {
      for (const s of sparks) s.visible = false;
    },
    flow(clock: number) {
      if (!kit.visible || !on) return false;
      for (const s of sparks) s.visible = true;
      sparks.forEach((s, i) => {
        const side = i % 2,
          k = ((i >> 1) / 7 + clock * 0.075) % 1;
        sides[side][1].curve.getPointAt(side ? 1 - k : k, s.position);
        s.position.y += 11;
        s.material.opacity = 0.92;
      });
      return true;
    },
  };
}
