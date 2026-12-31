// The parts that can be added or changed: bumpers, hoods, lips, skirts, wings,
// exhausts, mirrors, lamps... Everything takes its place from the skin of the car,
// so any part fits in any car.

/* ---------- Bumpers: air intakes by [s, y] ---------- */

const lowTop = (c) => c.lowTop ?? 0.4;
const KITS_F = {
  sport: {
    low: (c) => [
      { p: [[-0.42, 0.2], [0.42, 0.2], [0.34, lowTop(c) - 0.03], [-0.34, lowTop(c) - 0.03]], r: 0.03 },
      { p: [[0.52, 0.22], [0.76, 0.24], [0.74, lowTop(c) - 0.06], [0.55, lowTop(c) - 0.04]], r: 0.025 },
    ],
  },
  aero: {
    low: (c) => [
      { p: [[-0.5, 0.18], [0.5, 0.18], [0.44, lowTop(c)], [-0.44, lowTop(c)]], r: 0.035, m: "cooler", depth: 0.09 },
      { p: [[0.58, 0.2], [0.78, 0.22], [0.76, lowTop(c) - 0.03], [0.62, lowTop(c) - 0.01]], r: 0.02, depth: 0.06 },
    ],
  },
  drift: {
    low: (c) => [
      { p: [[-0.3, 0.17], [0.3, 0.17], [0.4, lowTop(c)], [-0.4, lowTop(c)]], r: 0.02, m: "cooler", depth: 0.09 },
      { p: [[0.4, 0.18], [0.72, 0.2], [0.8, 0.3], [0.74, lowTop(c) - 0.01], [0.52, lowTop(c) - 0.01]], r: 0.02, depth: 0.07 },
    ],
  },
  race: {
    low: (c) => [
      { b: [-0.62, 0.62, 0.17, lowTop(c) - 0.01], r: 0.04, m: "comb", depth: 0.08 },
      { c: [0.74, lowTop(c) - 0.09, 0.05], depth: 0.09, m: "black" },
    ],
  },
};
const KITS_R = {
  sport: { low: () => [{ p: [[-0.42, 0.24], [0.42, 0.24], [0.36, 0.36], [-0.36, 0.36]], r: 0.02 }] },
  aero: {
    low: () => [
      { p: [[-0.36, 0.22], [0.36, 0.22], [0.3, 0.37], [-0.3, 0.37]], r: 0.02 },
      { p: [[0.62, 0.3], [0.8, 0.3], [0.8, 0.46], [0.66, 0.42]], r: 0.015, m: "mesh" },
    ],
  },
  race: { low: () => [{ b: [-0.58, 0.58, 0.22, 0.4], r: 0.04, m: "comb" }, { b: [0.68, 0.76, 0.28, 0.5], r: 0.03, m: "mesh" }] },
};

/* ---------- Hoods ---------- */

// Outline of the intakes that are screwed on the hood, by [d, z]: h.d0 and h.d1 are
// the ends of the hood, h.wide its half width in them
const hoodHalf = (h, k) => mix(h.wide[0], h.wide[1], k);
// one in the middle, wide in the front
const slatPanel = (h) => {
  const l = h.d1 - h.d0;
  const [a, b] = [mix(h.d0, h.d1, 0.86) - Math.min(0.46, l * 0.5), mix(h.d0, h.d1, 0.86)];
  const w = Math.min(0.3, hoodHalf(h, 0.4) - 0.08);
  return { a, b, w0: w, w1: w * 0.74, shape: [[a, -w], [a, w], [b, w * 0.74], [b, -w * 0.74]] };
};
// one at each side, near the windshield
const sideVent = (h) => {
  const l = h.d1 - h.d0;
  const [a, b] = [mix(h.d0, h.d1, 0.88) - Math.min(0.34, l * 0.36), mix(h.d0, h.d1, 0.88)];
  const z = Math.min(0.47, hoodHalf(h, 0.7) - 0.07);
  return { a, b, shape: [[a, z - 0.18], [a + 0.035, z - 0.015], [b, z], [b - 0.035, z - 0.235]] };
};
// the same shape, smaller
const inset = (points, m) => {
  const c = [0, 1].map((o) => points.reduce((s, q) => s + q[o], 0) / points.length);
  const half = [0, 1].map((o) => Math.max(...points.map((q) => Math.abs(q[o] - c[o]))));
  return points.map((q) => [0, 1].map((o) => c[o] + (q[o] - c[o]) * (1 - m / half[o])));
};

// cuts: holes by [d, z]. h: measures of the hood of the car. build: what goes on top
const HOODS = {
  stock: null,
  flat: { cuts: () => [] },
  vents: {
    cuts: (h) => [0, 1].map((i) => {
      const d = mix(h.d0, h.d1, 0.42 + i * 0.15);
      return { p: [[d, 0.14], [d + 0.03, 0.4], [d + 0.09, 0.4], [d + 0.06, 0.14]], r: 0.012, m: "mesh", depth: 0.025 };
    }),
  },
  naca: { cuts: (h) => [{ p: [[mix(h.d0, h.d1, 0.35), 0.2], [mix(h.d0, h.d1, 0.62), 0.12], [mix(h.d0, h.d1, 0.65), 0.12], [mix(h.d0, h.d1, 0.65), 0.3], [mix(h.d0, h.d1, 0.62), 0.3]], r: 0.01, depth: 0.035 }] },
  louvers: { cuts: (h) => [0, 1, 2, 3, 4].map((i) => ({ b: [mix(h.d0, h.d1, 0.38 + i * 0.08), mix(h.d0, h.d1, 0.38 + i * 0.08) + 0.026, 0.16, 0.38], r: 0.008, depth: 0.02 })) },
  slats: {
    cuts: (h) => { const s = slatPanel(h); return [{ p: inset([[s.a + 0.1, -s.w0 * 0.94], [s.a + 0.1, s.w0 * 0.94], [s.b, s.w1], [s.b, -s.w1]], 0.05), r: 0.02, depth: 0.035 }]; },
    build: (a, h) => a.slats(slatPanel(h)),
  },
  sidevents: {
    cuts: (h) => [{ p: inset(sideVent(h).shape, 0.03), r: 0.02, depth: 0.022 }],
    build: (a, h) => a.sideVent(sideVent(h)),
  },
  ram: { cuts: () => [], build: (a, h) => a.ram(h) },
  scoop: { cuts: () => [], build: (a) => a.scoop(0.62, 0, 0.5, 0.42, 0.075) },
  twin: { cuts: () => [], build: (a) => { a.scoop(0.55, 0.24, 0.22, 0.4, 0.055); a.scoop(0.55, -0.24, 0.22, 0.4, 0.055); } },
  cowl: { cuts: () => [], build: (a) => a.scoop(0.72, 0, 0.6, 0.62, 0.085, true) },
  shaker: { cuts: (h) => [{ b: [mix(h.d0, h.d1, 0.4), mix(h.d0, h.d1, 0.78), -0.24, 0.24], r: 0.05, depth: 0.05 }], build: (a) => a.shaker(0.59) },
  blower: { cuts: (h) => [{ b: [mix(h.d0, h.d1, 0.34), mix(h.d0, h.d1, 0.8), -0.2, 0.2], r: 0.04, depth: 0.05 }], build: (a) => a.blower(0.57) },
};

/* ---------- Mirrors ---------- */

const oval = (w, h) => Array.from({ length: 32 }, (_, i) => [Math.cos((i / 32) * Math.PI * 2) * w, Math.sin((i / 32) * Math.PI * 2) * h]);
// The right one, seen from behind. shape: outline of the glass side by [to the
// outside, up]. deep: how much it goes to the front. full: 2 is round, more is a box.
// at: its middle, from the door [x, y, z]
const MIRRORS = {
  modern: { shape: roundLoop([[-0.1, -0.052], [0.05, -0.06], [0.118, -0.022], [0.075, 0.04], [-0.02, 0.064], [-0.092, 0.056]], 0.035), deep: 0.085, full: 2.4, at: [0, 0.085, 0.145], arm: "wedge" },
  square: { shape: roundLoop([[-0.085, -0.05], [0.088, -0.047], [0.094, 0.042], [-0.078, 0.055]], 0.026), deep: 0.075, full: 3, at: [0, 0.076, 0.118], arm: "wedge" },
  oval: { shape: oval(0.098, 0.056), deep: 0.088, full: 2, at: [0, 0.075, 0.125], arm: "wedge" },
  twin: { shape: oval(0.102, 0.062), deep: 0.125, full: 2, at: [-0.01, 0.085, 0.165], arm: "twin" },
  racing: { shape: roundLoop([[-0.122, 0.002], [-0.076, -0.045], [0.088, -0.048], [0.1, -0.036], [0.1, 0.044], [-0.076, 0.046]], 0.012), deep: 0.04, full: 5, at: [-0.01, 0.115, 0.175], arm: "rod", blue: true },
  truck: { shape: roundLoop([[-0.076, -0.052], [0.066, -0.066], [0.084, 0.058], [-0.084, 0.066]], 0.03), deep: 0.03, full: 3.5, at: [0, 0.15, 0.14], arm: "chrome", shell: "chrome" },
  sport: { shape: oval(0.085, 0.045), deep: 0.07, full: 2, at: [0, 0.1, 0.15], arm: "rods", blue: true },
  fender: { shape: oval(0.062, 0.05), deep: 0.06, full: 2, at: [0, 0.135, 0], arm: "stem" },
};
const makeMirror = (style, put, b) => {
  const m = MIRRORS[style];
  let area = 0;
  m.shape.forEach((p, i) => { const q = m.shape[(i + 1) % m.shape.length]; area += p[0] * q[1] - q[0] * p[1]; });
  const shape = area > 0 ? [...m.shape].reverse() : m.shape;
  const place = put3(...m.at, 0, 0.12);
  const add = (material, geo) => put(material, geo.applyMatrix4(place));
  const row = (x, k, less = 0) => shape.map(([z, y]) => { const l = Math.hypot(z, y); return [x, y * k * (1 - less / l), z * k * (1 - less / l)]; });
  // the shell, from the glass to the front
  const rows = [];
  for (let i = 0; i <= 14; i++) {
    const t = Math.sin((i / 14) * Math.PI / 2);
    rows.push(row(t * m.deep, Math.max(0.001, (1 - t ** m.full) ** (1 / m.full)) * (1 + 0.03 * Math.sin(t * 3))));
  }
  const shell = m.shell ?? "mirror";
  add(shell, sheet(rows, { closed: true }));
  add(m.shell ? "chrome" : "black", sheet([row(0, 1), row(-0.003, 1, 0.004), row(0.004, 1, 0.01)], { smooth: false, closed: true }));
  // the glass is a bit round, like the real ones
  const glass = [0, 0.25, 0.5, 0.75, 1].map((k) => row(0.004 - 0.009 * (1 - k * k), Math.max(k, 0.001), 0.01));
  add(m.blue || b.mirrorTint === "blue" ? "mirrorBlue" : "mirrorGlass", sheet(glass, { closed: true }));
  if (b.mirrorVisor) {
    // against the rain: over the upper edge, to the back
    const high = Math.max(...shape.map((p) => p[1]));
    const top = shape.filter((p) => p[1] > high * 0.42).sort((p, q) => p[0] - q[0]);
    const [a, z] = [top[0][0], top[top.length - 1][0]];
    const line = (x, down, wide) => top.map(([zz, y]) => [x * (1 - 0.65 * Math.abs(((zz - a) / (z - a)) * 2 - 1) ** 3), y + down, zz * wide]);
    add("carbon", sheet([line(0.03, 0.005, 1), line(-0.03, 0.004, 1), line(-0.034, 0.001, 1), line(0.0, -0.002, 0.99)], { smooth: false }));
  }

  // what holds it, from the door
  const [mx, my, mz] = m.at;
  const inner = Math.min(...shape.map((p) => p[0]));
  const foot = (l, h) => put("black", plate([[l * 0.75, -0.012], [-l * 0.55, -0.012], [-l * 0.45, h * 0.55], [-l * 0.1, h]], 0.012, 0.0, 0.003));
  const limb = (y0, y1, l0, l1, h0, h1) => {
    // from the door [y0] to under the shell [y1]
    const list = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      const [y, l, h] = [mix(y0, y1, ease(0, 1, k)), mix(l0, l1, k), mix(h0, h1, k)];
      const z = mix(-0.03, mz + inner + 0.05, k);
      list.push(Array.from({ length: 12 }, (_, j) => { const a = (j / 12) * Math.PI * 2; return [mx + 0.03 + Math.cos(a) * l, y + Math.sin(a) * h, z]; }));
    }
    return loft(list, { smooth: true });
  };
  if (m.arm === "wedge") put("mirror", limb(0.012, my - 0.03, 0.05, 0.03, 0.02, 0.016));
  if (m.arm === "twin") {
    foot(0.13, 0.12);
    put("mirror", limb(0.018, my - 0.034, 0.05, 0.035, 0.014, 0.011));
    put("mirror", limb(0.072, my + 0.02, 0.026, 0.03, 0.012, 0.011));
  }
  if (m.arm === "rod") {
    foot(0.12, 0.1);
    put("black", cyl(0.012, 0.022, 0.03, 20).rotateX(Math.PI / 2).translate(0, 0.03, 0.018));
    put("black", pipe([[0, 0.03, 0.02], [0, 0.034, mz * 0.55], [0.002, my * 0.6, mz * 0.8], [mx + 0.02, my - 0.03, mz * 0.86]], 0.0065, 10, 24));
  }
  if (m.arm === "chrome") {
    put("chrome", roundBox(0.1, 0.05, 0.02, 0.008).translate(0, 0.012, 0.002));
    put("chrome", pipe([[0, 0.02, 0], [0, 0.026, mz * 0.45], [0, my * 0.42, mz * 0.68], [mx + 0.012, my - 0.03, mz * 0.72]], 0.009, 12, 24));
  }
  if (m.arm === "rods") for (const x of [0.025, -0.03]) put("darkSteel", bar([x, 0, -0.02], [mx + 0.015, my - 0.012, mz - 0.03], 0.006));
  if (m.arm === "stem") put("chrome", pipe([[-0.03, -0.01, 0], [-0.024, my * 0.4, 0], [0.004, my * 0.62, 0], [0.018, my - 0.03, 0]], 0.0065, 10, 16));
};

/* ---------- Everything that is added to the car ---------- */

const buildParts = (skin, c, b, info, bins) => {
  const { L } = c;
  const X = skin.toX;
  const { xCowl, xHead, xBackT, xBackB, xLid } = info;
  const isHatch = !!c.trunk.hatch;
  const rearGroup = "trunk";
  const zAt = (x, y) => skin.wallAt(skin.sOf(x), y).at.z;
  const pair = (group, material, geo, m) => {
    bins.soup(group + "R", material).add(geo, m);
    bins.soup(group + "L", material).add(geo, m, true);
  };

  // Follows the outline of a bumper. section(k): [[out, y]...], k from -1 to 1
  const alongEnd = (end, reach, y, section, steps = 56) => {
    const list = [];
    for (let i = 0; i <= steps; i++) {
      const k = mix(-1, 1, i / steps);
      const s = Math.abs(k) * reach;
      const w = skin.wallAt(end === "front" ? s : -Math.max(s, 1e-4), y);
      const n = V(w.n.x, 0, w.n.z).normalize();
      if (s < 0.01) n.set(end === "front" ? 1 : -1, 0, 0);
      const side = k < 0 ? -1 : 1;
      // thinner at its two ends
      const thin = 1 - 0.75 * Math.abs(k) ** 14;
      list.push(section(k).map(([o, yy]) => [o > 0 ? o * thin : o, y + (yy - y) * thin]).map(([o, yy]) => [w.at.x + n.x * o, yy, (w.at.z + n.z * o) * side]));
    }
    return loft(list);
  };

  // A patch that follows the top of the car
  const onTop = (x0, x1, z0, z1, up = 0.004, nx = 12, nz = 20, bow = 0) => {
    const g = new THREE.PlaneGeometry(1, 1, nz, nx);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = mix(z0, z1, p.getX(i) + 0.5);
      const x = mix(x0, x1, p.getY(i) + 0.5) - bow * z * z;
      p.setXYZ(i, x, skin.heightAt(x, z) + up, z);
    }
    g.computeVertexNormals();
    return g;
  };

  /* ---- front ---- */

  const yF = skin.wallAt(0.05, 0).at.y;
  const reachF = 0.98;
  const lips = {
    lip: (k) => [[-0.05, yF + 0.012], [0.012, yF + 0.012], [0.03, yF - 0.004], [0.026, yF - 0.022], [-0.05, yF - 0.018]],
    splitter: (k) => [[-0.12, yF - 0.005], [0.075 - 0.03 * k ** 4, yF - 0.005], [0.075 - 0.03 * k ** 4, yF - 0.018], [-0.12, yF - 0.018]],
    chin: (k) => {
      const e = Math.abs(k);
      return [[-0.05, yF + 0.03], [0.008, yF + 0.03 + 0.03 * e], [0.045 + 0.02 * e, yF - 0.03], [0.035, yF - 0.05], [-0.05, yF - 0.04]];
    },
  };
  if (b.lip === "deppa") {
    // the "buck tooth" of the bosozoku cars: a shelf that comes out of the bumper
    const out = (k) => 0.05 + 0.17 * (1 - Math.abs(k) ** 2.6);
    bins.add("body", "kit", alongEnd("front", reachF * 0.92, yF + 0.05, (k) => [
      [-0.05, yF + 0.12], [0.01, yF + 0.115], [out(k) * 0.8, yF + 0.035], [out(k), yF + 0.015], [out(k) + 0.004, yF - 0.045], [out(k) - 0.02, yF - 0.055], [-0.05, yF - 0.05],
    ]));
    for (const z of [-0.3, 0.3]) {
      const x = skin.wallAt(Math.abs(z), yF + 0.05).at.x;
      bins.add("body", "steel", bar([x + 0.16, yF + 0.03, z], [x - 0.01, yF + 0.22, z], 0.005));
    }
  }
  if (lips[b.lip]) bins.add("body", "kit", alongEnd("front", reachF * 0.92, yF + 0.03, lips[b.lip]));
  if (b.lip === "splitter") for (const z of [-0.42, 0.42]) bins.add("body", "steel", bar([skin.wallAt(0.42, yF).at.x + 0.05, yF - 0.008, z], [skin.wallAt(0.42, yF + 0.13).at.x, yF + 0.13, z], 0.004));
  if (b.canards) {
    for (const [y, l] of [[0.34, 0.2], [0.45, 0.16]]) {
      const list = [];
      for (let i = 0; i <= 8; i++) {
        const w = skin.wallAt(0.74 + (i / 8) * l, y + (i / 8) * 0.06);
        const out = 0.07 * Math.sin(((i / 8) * 0.75 + 0.25) * Math.PI) ** 0.6 + 0.004;
        const n = V(w.n.x, 0, w.n.z).normalize();
        const q = w.at.clone().addScaledVector(n, out);
        list.push([[w.at.x - n.x * 0.01, w.at.y + 0.004, w.at.z - n.z * 0.01], [q.x, q.y + 0.012, q.z], [q.x, q.y + 0.008, q.z], [w.at.x - n.x * 0.01, w.at.y - 0.002, w.at.z - n.z * 0.01]]);
      }
      bins.both("body", "kit", loft(list));
    }
  }
  if (b.tow === "strap" || b.tow === "both") {
    const w = skin.wallAt(0.4, 0.3).at;
    bins.add("body", "red", roundBox(0.004, 0.16, 0.045, 0.002).applyMatrix4(put3(w.x + 0.035, 0.27, w.z, 0, 0, 0.3)));
    bins.add("body", "red", roundBox(0.06, 0.012, 0.045, 0.004).applyMatrix4(put3(w.x + 0.01, 0.35, w.z)));
  }
  if (b.tow === "tsuri" || b.tow === "both") {
    // the ring of a train, hanging from the back bumper
    const w = skin.wallAt(-0.5, 0.36).at;
    const x = w.x - 0.025;
    bins.add("body", "white", new THREE.TorusGeometry(0.045, 0.009, 10, 32).applyMatrix4(put3(x, 0.17, -w.z, 0, Math.PI / 2, 0)));
    bins.add("body", "belts", bar([x + 0.01, 0.34, -w.z], [x, 0.21, -w.z], 0.007));
  }
  if (b.oilcooler) {
    const w = skin.wallAt(0, 0.34).at;
    bins.add("body", "cooler", roundBox(0.03, 0.12, 0.34, 0.004).applyMatrix4(put3(w.x + 0.03, 0.31, 0)));
    for (const z of [-0.18, 0.18]) {
      bins.add("body", "darkSteel", roundBox(0.04, 0.13, 0.02, 0.004).applyMatrix4(put3(w.x + 0.03, 0.31, z)));
      bins.add("body", "blue", pipe([[w.x + 0.03, 0.37, z], [w.x + 0.05, 0.42, z * 1.1], [w.x - 0.02, 0.43, z * 1.2], [w.x - 0.1, 0.4, z * 1.2]], 0.011));
    }
  }

  /* ---- sides ---- */

  const xa = skin.xF - skin.archF - 0.03;
  const xb = skin.xR + skin.archR + 0.03;
  const skirts = {
    street: () => [[-0.03, 0.05], [0.006, 0.05], [0.026, 0.0], [0.022, -0.035], [-0.03, -0.03]],
    blade: () => [[-0.06, 0.004], [0.06, -0.004], [0.06, -0.014], [-0.06, -0.012]],
    aero: (k) => [[-0.03, 0.1], [0.004, 0.1], [0.012 + 0.05 * k, 0.03], [0.03 + 0.05 * k, -0.03], [-0.03, -0.035]],
  };
  if (skirts[b.skirts]) {
    const list = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      const x = mix(xa, xb, k);
      const w = skin.wallAt(skin.sOf(x), 0);
      list.push(skirts[b.skirts](k).map(([o, y]) => [x, w.at.y + y, w.at.z + o + 0.012]));
    }
    bins.both("body", "kit", loft(list));
    if (b.skirts === "aero") {
      const x = xb + 0.12;
      bins.both("body", "kit", plate([[x - 0.12, skin.wallAt(skin.sOf(x), 0).at.y - 0.03], [x + 0.1, skin.wallAt(skin.sOf(x), 0).at.y], [x - 0.06, 0.4], [x - 0.12, 0.42]], 0.008, zAt(x, 0.3) + 0.03));
    }
  }

  if (b.fenders === "bolt") {
    for (const [x0, r0, back] of [[skin.xF, skin.archF, 0], [skin.xR, skin.archR, 1]]) {
      const out = 0.055 + back * 0.012;
      const list = [];
      const wide = 0.085;
      const yc = skin.R;
      const zTop = zAt(x0, yc + r0 + 0.02);
      for (let i = 0; i <= 40; i++) {
        const a = mix(-0.32, Math.PI + 0.32, i / 40);
        const at = (r, o) => {
          const x = x0 + Math.cos(a) * r;
          const y = Math.max(0.15, yc + Math.sin(a) * r);
          return [x, y, o === null ? zAt(x, y) + 0.001 : zTop + o];
        };
        const e = zTop + out;
        const body = at(r0 + wide, null);
        const inner = at(r0 - 0.012, out);
        const mid = at(r0 + 0.03, out - 0.004);
        mid[2] = Math.max(mid[2], e - 0.004);
        list.push([[inner[0], inner[1], zTop - 0.03], inner, mid, [mix(mid[0], body[0], 0.62), mix(mid[1], body[1], 0.62), Math.max(mix(e, body[2], 0.72), body[2] + 0.006)], body, [body[0], body[1], body[2] - 0.01]]);
        if (i % 5 === 2) {
          const p = at(r0 + wide - 0.014, null);
          bins.both("body", "steel", new THREE.SphereGeometry(0.0055, 8, 6).translate(p[0], p[1], p[2] + 0.009));
        }
      }
      bins.both("body", "overfender", loft(list));
    }
  }

  // mirrors
  const d0 = info.doors[0];
  const style = b.mirrors === "stock" ? c.mirror ?? "square" : b.mirrors;
  if (style !== "none") {
    // the round ones are on the fenders, like the old Japanese cars
    const onFender = style === "fender";
    const x = onFender ? skin.xF + 0.12 : d0.xf - (c.mirrorX ?? 0.12);
    const z = skin.halfAt(x) - (onFender ? 0.04 : 0);
    const at = put3(x, onFender ? skin.heightAt(x, z) : skin.beltAt(x), z);
    const put = (material, geo) => (onFender ? bins.both("body", material, geo, at) : pair(d0.id, material, geo, at));
    makeMirror(style, put, b);
  }

  // door handles
  for (const d of info.doors) {
    const { at, n } = d.handle;
    pair(d.id, b.handleSkin === "body" ? "paint" : "handle", roundBox(0.12, 0.026, 0.016, 0.008), put3(at.x, at.y, at.z + 0.006, -Math.asin(clamp(n.y, -1, 1))));
    pair(d.id, "seam", roundBox(0.09, 0.034, 0.004, 0.002), put3(at.x, at.y - 0.004, at.z + 0.0005, -Math.asin(clamp(n.y, -1, 1))));
  }

  if (b.visors && !c.open) {
    for (const d of info.doors) {
      const list = [];
      for (let i = 0; i <= 16; i++) {
        const x = mix(Math.min(d.xf - 0.12, xHead + 0.1), d.xr + 0.05, i / 16);
        const y = skin.railAt(x) - (c.glass.frame ?? 0.05) + 0.012;
        const z = skin.roofAt(x) + (skin.railAt(x) - y) * 0.45 + 0.012;
        list.push([[x, y, z], [x, y - 0.055, z + 0.05], [x, y - 0.058, z + 0.048], [x, y - 0.004, z - 0.002]]);
      }
      pair(d.id, "roofGlass", loft(list));
    }
  }

  /* ---- roof and glass ---- */

  // wipers
  for (const z of [-0.12, 0.42]) {
    const x = xCowl - 0.045 - (c.glass.sweep ?? 0.2) * (z / 0.7) ** 2;
    const at = (xx, zz, up) => [xx, skin.heightAt(xx, zz) + up, zz];
    bins.add("body", "black", bar(at(x + 0.03, z, 0.012), at(x - 0.06, z - 0.42, 0.018), 0.006, 6));
    bins.add("body", "rubber", bar(at(x + 0.0, z - 0.1, 0.008), at(x - 0.075, z - 0.56, 0.009), 0.004, 6));
  }
  if (b.banner) {
    const w = skin.roofAt(xHead + 0.05) - 0.06;
    bins.add("body", "sticker", onTop(xHead + 0.17, xHead + 0.03, w, -w, 0.004, 6, 24, 0.05));
  }
  const roofMid = (xHead + xBackT) / 2;
  if (!c.open) {
    if (b.roofAdd === "scoop") {
      const x = xHead - 0.12;
      const y = skin.heightAt(x, 0);
      const list = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10;
        const xx = x - k * 0.42;
        const h = 0.07 * Math.sin(Math.PI * (0.35 + 0.65 * k)) + 0.004;
        const yy = skin.heightAt(xx, 0);
        const w = mix(0.16, 0.11, k);
        list.push([[xx, yy - 0.01, -w], [xx, yy + h * 0.7, -w * 0.92], [xx, yy + h, -w * 0.7], [xx, yy + h, w * 0.7], [xx, yy + h * 0.7, w * 0.92], [xx, yy - 0.01, w]]);
      }
      bins.add("body", "kit", loft(list, { caps: false }));
      bins.add("body", "black", roundBox(0.01, 0.05, 0.28, 0.004).applyMatrix4(put3(x - 0.03, y + 0.028, 0)));
    }
    if (b.roofAdd === "rack") {
      for (const x of [roofMid + 0.22, roofMid - 0.22]) {
        const w = skin.roofAt(x) - 0.03;
        const y = skin.heightAt(x, 0) + 0.075;
        bins.add("body", "black", roundBox(0.045, 0.025, w * 2 + 0.06, 0.01).applyMatrix4(put3(x, y, 0)));
        bins.both("body", "black", roundBox(0.05, y - skin.heightAt(x, w) + 0.02, 0.03, 0.008).applyMatrix4(put3(x, (y + skin.heightAt(x, w)) / 2, w)));
      }
      const y = skin.heightAt(roofMid, 0) + 0.1;
      for (const z of [-0.32, -0.02, 0.28]) {
        const list = [];
        for (let i = 0; i <= 14; i++) {
          const k = i / 14;
          const x = roofMid + mix(0.72, -0.72, k);
          const h = 0.1 * Math.max(0, Math.abs(k - 0.5) * 2 - 0.75) ** 1.2 * 3;
          const w = 0.13 * (1 - (Math.abs(k - 0.5) * 2) ** 6 * 0.8);
          list.push([[x, y + h, z - w], [x, y + h + 0.012, z - w], [x, y + h + 0.012, z + w], [x, y + h, z + w]]);
        }
        if (z !== -0.02) bins.add("body", z < 0 ? "red" : "blue", loft(list));
      }
    }
  }
  // The wing over the rear window (capirote). It is as wide as the glass, and it follows
  // the points of the skin itself
  if (b.roofWing !== "none" && !c.open) {
    const EDGE = 69; // the row where the side of the roof starts
    const ring = (x) => {
      const { v, rows, columns } = skin;
      const at = (i) => v[(i * rows + rows - 1) * STRIDE];
      let i = 0;
      while (i < columns - 2 && at(i + 1) > x) i++;
      const k = clamp((at(i) - x) / (at(i) - at(i + 1) || 1));
      const half = [];
      for (let r = EDGE; r < rows; r++) {
        const [p, q] = [(i * rows + r) * STRIDE, ((i + 1) * rows + r) * STRIDE];
        half.push([1, 2, 4, 5].map((o) => mix(v[p + o], v[q + o], k)));
      }
      // from one side of the glass to the other
      const w = skin.roofAt(x) - (c.glass.pillarR ?? 0.07) + 0.012;
      const list = [];
      for (let j = 0; j <= 48; j++) {
        const z = w * (1 - j / 24);
        let r = 0;
        while (r < half.length - 2 && half[r + 1][1] > Math.abs(z)) r++;
        const t = clamp((half[r][1] - Math.abs(z)) / (half[r][1] - half[r + 1][1] || 1));
        const [y, , ny, nz] = half[r].map((o, i) => mix(o, half[r + 1][i], t));
        list.push([y, z, ny, z < 0 ? -nz : nz]);
      }
      return list;
    };
    const x0 = xBackT + (isHatch ? 0.025 : 0.07);
    const n = ring(xBackT).length;
    // 0 in the middle of the car, 1 at its sides
    const far = (j) => Math.abs((j / (n - 1)) * 2 - 1);
    const piece = (long, lift, follow, up) => {
      const [front, edge, under] = [ring(x0), ring(xBackT), ring(xBackT - 0.03)];
      const sections = edge.map((e, j) => {
        const q = far(j);
        const l = long * (1 - 0.45 * q ** 5);
        const tip = ring(xBackT - l)[j];
        // the tip goes straight back, or down with the glass
        const f = mix(follow, 1, q ** 5);
        const y = mix(e[0] + lift, tip[0] + tip[2] * up, f);
        const z = mix(e[1], tip[1] + tip[3] * up, f);
        const on = (r, x, o) => [x, r[j][0] + r[j][2] * o, r[j][1] + r[j][3] * o];
        return [on(front, x0, 0.002), on(edge, xBackT, 0.013), [xBackT - l, y + 0.006, z], [xBackT - l - 0.002, y - 0.004, z], on(under, xBackT - 0.03, 0.002)];
      });
      bins.add(isHatch ? "trunk" : "body", "roofwing", loft(sections));
    };
    // It flies over the glass with its tail up, and comes down only at its two ends
    const flying = () => {
      const long = 0.27;
      const [front, edge, before] = [ring(x0), ring(xBackT), ring(xBackT + 0.05)];
      const n1 = 9;
      const skins = Array.from({ length: n1 + 1 }, (_, i) => ring(xBackT - (long * i) / n1));
      bins.add(isHatch ? "trunk" : "body", "roofwing", loft(edge.map((e, j) => {
        const q = far(j);
        const f = q ** 7;
        const go = ((e[0] - before[j][0]) / 0.05) * long;
        const l = 1 - 0.3 * q ** 6;
        const over = [];
        const below = [];
        for (let i = 0; i <= n1; i++) {
          const k = i / n1;
          // the skin right under this point
          const at = Math.min(n1 - 1e-6, i * l);
          const s = skins[Math.floor(at)][j].map((o, m) => mix(o, skins[Math.floor(at) + 1][j][m], at % 1));
          const x = xBackT - long * k * l;
          const y = mix(e[0] + 0.016 + go * k * (1 - 0.75 * k) + 0.055 * k * k, s[0] + s[2] * 0.016, f);
          const z = mix(e[1], s[1] + s[3] * 0.016, f);
          over.push([x, y, z]);
          // thick in the middle and thin in the tail
          below.unshift([x + 0.004, y - 0.006 - 0.02 * Math.sin(Math.PI * Math.min(1, k + 0.12)) * (1 - f), z]);
        }
        // the front edge has its own points, for the light to not go around it
        const r = front[j];
        const at = (x, o) => [x, r[0] + r[2] * o, r[1] + r[3] * o];
        return [at(x0, -0.004), at(x0 - 0.001, 0.003), at(x0 - 0.004, 0.0042), ...over, ...below];
      }), { smooth: true }));
    };
    if (b.roofWing === "flying") flying();
    else if (b.roofWing === "visor") piece(0.27, 0, 0.85, 0.03);
    else piece(b.roofWing === "raised" ? 0.09 : 0.16, 0.012, 0.3, 0.014);
    if (b.roofWing === "raised") {
      // and a second blade over it, with air between them
      const edge = ring(xBackT - 0.02);
      bins.add(isHatch ? "trunk" : "body", "roofwing", loft(edge.slice(3, -3).map((e, j) => {
        const q = far(j + 3);
        const h = 0.062 * (1 - ease(0.66, 0.97, q)) + 0.004;
        const chord = mix(0.16, 0.12, q);
        return FOIL.map(([u, w]) => [xBackT + 0.015 - u * chord, e[0] + e[2] * h + w * chord * 1.1 * e[2] + u * 0.022, e[1] + e[3] * h + w * chord * 1.1 * e[3]]);
      }), { smooth: true }));
    }
  }
  if (b.louvers && !c.open) {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = mix(xBackT - 0.05, xBackB + 0.06, i / (n - 1));
      const w = Math.min(0.62, Math.max(0.3, skin.roofAt(x) - 0.1));
      const list = [];
      for (let k = 0; k <= 12; k++) {
        const z = mix(-w, w, k / 12);
        const y = skin.heightAt(x, z);
        const xx = x + 0.04 * (z / w) ** 2;
        list.push([[xx + 0.06, y + 0.03, z], [xx - 0.075, y + 0.045, z], [xx - 0.078, y + 0.038, z], [xx + 0.058, y + 0.022, z]]);
      }
      bins.add(isHatch ? "trunk" : "body", "kit", loft(list));
    }
    for (const s of [-1, 1]) {
      const at = (k) => { const x = mix(xBackT, xBackB, k); const z = s * Math.min(0.5, skin.roofAt(x) - 0.16); return [x, skin.heightAt(x, z) + 0.02, z]; };
      bins.add(isHatch ? "trunk" : "body", "black", pipe([at(0), at(0.33), at(0.66), at(1)], 0.008, 6));
    }
  }

  /* ---- hood ---- */

  const hd = (k) => X(mix(c.hood.front, c.hood.back ?? c.glass.cowl, k));
  const api = {
    // k: place in the hood, from its front. back: open to the windshield (cowl)
    scoop: (k, z0, w, l, h, back) => {
      const list = [];
      const x0 = hd(k) + l / 2;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const x = x0 - t * l;
        const rise = back ? h * ease(0, 0.75, t) : h * (1 - ease(0.25, 1, t)) * (0.86 + 0.14 * Math.sin(t * 9));
        const half = (w / 2) * (back ? 0.75 + 0.25 * t : 1 - 0.18 * t);
        const at = (z, up) => [x, skin.heightAt(x, z0 + z) + up, z0 + z];
        list.push([at(-half - 0.02, -0.006), at(-half * 0.92, rise * 0.85 + 0.001), at(-half * 0.7, rise + 0.002), at(0, rise + 0.004), at(half * 0.7, rise + 0.002), at(half * 0.92, rise * 0.85 + 0.001), at(half + 0.02, -0.006)]);
      }
      bins.add("hood", "hood", loft(list, { caps: false }));
      const x = back ? x0 - l + 0.012 : x0 - 0.02;
      const y = skin.heightAt(x, z0);
      bins.add("hood", "black", roundBox(0.012, h * 0.9, w * 0.86, 0.004).applyMatrix4(put3(x, y + h * 0.42, z0)));
    },
    // Frame around an intake: it goes up from the hood and down to the hole
    frame: (points, material, height, wide, r, both) => {
      const row = (m, up) => roundLoop(inset(points, m), Math.max(0.01, r - m * 0.5)).map(([d, z]) => {
        const x = X(d);
        return [x, skin.heightAt(x, z) + up(d), z];
      });
      const [low, top] = [() => -0.004, height];
      const g = sheet([row(0, low), row(wide * 0.55, (d) => top(d) * 0.92), row(wide * 0.7, top), row(wide * 0.95, top), row(wide, () => -0.02)], { smooth: false, closed: true });
      if (both) bins.both("hood", material, g);
      else bins.add("hood", material, g);
    },
    // Carbon piece with slats, like the ones for trucks and muscle cars
    slats: ({ a, b, w0, w1, shape }) => {
      const at = (d, z, up) => [X(d), skin.heightAt(X(d), z) + up, z];
      const half = (d) => mix(w0, w1, (d - a) / (b - a)) - 0.035;
      api.frame(shape, "carbon", (d) => mix(0.016, 0.042, ease(a, b, d)), 0.045, 0.07);
      // the flat part in front of the hole
      const flat = [];
      for (let i = 0; i <= 4; i++) {
        const d = mix(a + 0.03, a + 0.16, i / 4);
        flat.push(Array.from({ length: 13 }, (_, j) => at(d, mix(-half(d), half(d), j / 12), mix(0.014, 0.02, i / 4))));
      }
      bins.add("hood", "carbon", sheet(flat));
      const n = 4;
      const first = a + 0.17;
      const step = (b - 0.035 - first) / n;
      for (let i = 0; i < n; i++) {
        const list = [];
        for (let j = 0; j <= 24; j++) {
          const k = mix(-1, 1, j / 24);
          const d0 = first + i * step;
          const w = half(d0 + step * 0.5) + 0.004;
          // straight in the middle, its ends go to the front
          const d = d0 + step * 0.35 - 0.045 * ease(0.52, 0.8, Math.abs(k));
          const up = mix(0.012, 0.024, i / (n - 1));
          list.push([at(d, k * w, up - 0.012), at(d + step * 0.72, k * w, up + 0.006), at(d + step * 0.74, k * w, up), at(d + 0.004, k * w, up - 0.019)]);
        }
        bins.add("hood", "carbon", loft(list));
      }
      for (const s of [-1, 1]) {
        const z = s * w1 * 0.5;
        const rows = [-0.03, 0.03].map((up) => Array.from({ length: 9 }, (_, j) => { const d = mix(first, b - 0.03, j / 8); return at(d, z, up < 0 ? up : mix(0.012, 0.03, j / 8)); }));
        for (const o of [-0.002, 0.002]) bins.add("hood", "carbon", sheet(rows).translate(0, 0, o));
      }
    },
    // Two pieces with slats, one at each side
    sideVent: ({ shape }) => {
      api.frame(shape, "gloss", () => 0.013, 0.034, 0.05, true);
      const [p, q, r, s] = inset(shape, 0.026);
      const n = 5;
      const side = (from, to, k) => [mix(from[0], to[0], k), mix(from[1], to[1], k)];
      for (let i = 0; i < n; i++) {
        const row = (k, up) => Array.from({ length: 9 }, (_, j) => {
          const [d, z] = side(side(p, s, k), side(q, r, k), j / 8);
          return [X(d), skin.heightAt(X(d), z) + up, z];
        });
        const [k0, k1] = [(i + 0.12) / n, (i + 0.98) / n];
        bins.both("hood", "gloss", sheet([row(k0, -0.016), row(k1 - 0.03, 0.006), row(k1, 0.004), row(k1 - 0.01, -0.004)], { smooth: false }));
      }
    },
    // A whole hood with a channel in the middle that ends in a mouth. Two edges grow
    // from the nose, and behind the mouth the hood is higher until the windshield
    ram: (h) => {
      const MOUTH = 0.5;
      const up = Math.min(0.075, (h.d1 - h.d0) * 0.085);
      const fit = Math.min(1, h.wide[0] / 0.5);
      const D = (t) => mix(h.d0 + 0.05, h.d1 - 0.03, t);
      const inner = (t) => mix(0.27, 0.225, Math.min(1, t / MOUTH)) * fit;
      const outer = (t) => Math.min(inner(t) + mix(0.05, 0.2, ease(0, 0.7, t)), hoodHalf(h, t) - 0.035);
      const rise = (t) => up * (t < MOUTH ? ease(-0.02, MOUTH, t) ** 1.2 : 1 - ease(MOUTH + 0.06, 1, t));
      const at = (t, z, y) => { const x = X(D(t)); return [x, skin.heightAt(x, z) + y, z]; };
      // it comes out of the hood little by little
      const over = (t) => 0.0015 - 0.006 * (1 - ease(0, 0.09, t));
      const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
      // the slope to the sides, in one piece from the nose to the windshield
      const slope = line(44, (t) => line(12, (k) => at(t, mix(inner(t), outer(t), k), rise(t) * (0.5 + 0.5 * Math.cos(k * Math.PI)) + over(t) - 0.004 * k ** 8)));
      bins.both("hood", "hood", sheet(slope));
      // the side of the channel
      bins.both("hood", "hood", sheet([line(24, (k) => at(k * MOUTH, inner(k * MOUTH), rise(k * MOUTH) + over(k * MOUTH))), line(24, (k) => at(k * MOUTH, inner(k * MOUTH) - 0.006, -0.006))]));
      // the top behind the mouth, with its lip
      const back = (k) => mix(MOUTH, 1, k);
      const across = (t, y) => line(20, (j) => at(t, mix(-inner(t), inner(t), j), y));
      bins.add("hood", "hood", sheet(line(24, (k) => across(back(k), rise(back(k)) + 0.0015))));
      const y = rise(MOUTH);
      bins.add("hood", "hood", sheet([across(MOUTH, y + 0.0015), across(MOUTH - 0.004, y - 0.004), across(MOUTH, y - 0.011)], { smooth: false }));
      // Dark inside: a closed box, to not see the back of the metal from any side
      const deep = MOUTH + 0.2;
      const tube = line(6, (k) => {
        const t = mix(MOUTH - 0.001, deep, k);
        const w = inner(t) - 0.0065;
        const top = rise(t) - 0.007;
        const row = (list) => list.map(([z, h]) => at(t, z, h));
        return row([...line(12, (q) => [mix(-w, w, q), 0.004]), ...line(12, (q) => [mix(w + 0.005, -w - 0.005, q), top])]);
      });
      bins.add("hood", "dark", sheet(tube, { smooth: false, closed: true }));
      // its end
      const w = inner(deep) - 0.001;
      bins.add("hood", "dark", sheet([line(12, (q) => at(deep, mix(-w, w, q), 0.004)), line(12, (q) => at(deep, mix(-w, w, q), rise(deep) - 0.004))]));
    },
    shaker: (k) => {
      const x = hd(k);
      const y = skin.heightAt(x, 0);
      const list = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const xx = x + 0.2 - t * 0.42;
        const h = 0.085 * (1 - 0.75 * ease(0.45, 1, t)) + 0.012;
        const w = 0.19 * (1 - 0.15 * t);
        list.push([[xx, y - 0.05, -w], [xx, y + h * 0.7, -w], [xx, y + h, -w * 0.8], [xx, y + h, w * 0.8], [xx, y + h * 0.7, w], [xx, y - 0.05, w]]);
      }
      bins.add("body", "kit", loft(list, { caps: true }));
      for (const z of [-0.085, 0.085]) bins.add("body", "black", roundBox(0.012, 0.05, 0.14, 0.01).applyMatrix4(put3(x + 0.2, y + 0.052, z)));
    },
    blower: (k) => {
      const x = hd(k);
      const y = skin.heightAt(x, 0);
      bins.add("body", "alloy", roundBox(0.34, 0.14, 0.24, 0.03).applyMatrix4(put3(x, y + 0.03, 0)));
      for (let i = 0; i < 6; i++) bins.add("body", "steel", roundBox(0.32, 0.008, 0.25, 0.003).applyMatrix4(put3(x, y - 0.03 + i * 0.022, 0)));
      bins.add("body", "steel", cyl(0.07, 0.07, 0.05, 32).applyMatrix4(put3(x + 0.2, y + 0.03, 0, 0, 0, Math.PI / 2)));
      bins.add("body", "rubber", cyl(0.074, 0.074, 0.03, 32).applyMatrix4(put3(x + 0.21, y + 0.03, 0, 0, 0, Math.PI / 2)));
      bins.add("body", "kit", loft([[0.16, 0.1], [0.17, 0.2], [0.13, 0.235]].map(([l, h]) => [[x + l, y + h, -l * 0.72], [x + l, y + h, l * 0.72], [x - l, y + h, l * 0.72], [x - l, y + h, -l * 0.72]])));
      for (const z of [-0.07, 0, 0.07]) bins.add("body", "red", cyl(0.028, 0.028, 0.012, 20).applyMatrix4(put3(x + 0.152, y + 0.16, z, 0, 0, Math.PI / 2)));
    },
  };
  HOODS[b.hood]?.build?.(api, { d0: c.hood.front, d1: c.hood.back ?? c.glass.cowl, wide: c.hood.wide });
  if (b.pins) {
    const x = X(c.hood.front + 0.1);
    const z = c.hood.wide[0] - 0.1;
    const y = skin.heightAt(x, z);
    bins.both("hood", "steel", cyl(0.026, 0.026, 0.005, 24).applyMatrix4(put3(x, y + 0.003, z, 0, 0, 0.1)));
    bins.both("hood", "darkSteel", cyl(0.006, 0.006, 0.03, 10).applyMatrix4(put3(x, y + 0.012, z)));
    bins.both("hood", "steel", pipe([[x, y + 0.016, z - 0.02], [x, y + 0.016, z + 0.03], [x - 0.012, y + 0.016, z + 0.04], [x - 0.012, y + 0.014, z - 0.01]], 0.0022, 6));
  }

  /* ---- wings: each one from the edge of the trunk ---- */

  // edge of the trunk at each z
  const tail = skin.stations.filter((s) => s.x < skin.xR);
  const edgeAt = (z) => {
    const a = Math.abs(z);
    for (let i = tail.length - 1; i > 0; i--) if (tail[i - 1].half >= a) {
      const k = clamp((a - tail[i].half) / (tail[i - 1].half - tail[i].half || 1));
      return [mix(tail[i].x, tail[i - 1].x, k), mix(tail[i].belt, tail[i - 1].belt, k)];
    }
    return [tail[0].x, tail[0].belt];
  };
  const [xe, ye] = edgeAt(0);
  const wide = Math.min(c.trunk.w, skin.halfAt(xe + 0.12) - 0.04);
  const across = (w, section, steps = 32) => {
    const list = [];
    for (let i = 0; i <= steps; i++) {
      const z = mix(-w, w, i / steps);
      const [x, y] = edgeAt(z);
      list.push(section(x, y, z / w, z));
    }
    return loft(list, { smooth: false });
  };
  const deck = (x, z) => skin.heightAt(x, z);
  const W = rearGroup;
  const legs = (zs, x, yTop, l, swan) => {
    for (const z of zs) {
      const y = deck(x, z);
      if (swan) bins.add(W, "alloy", plate([[x + 0.1, y - 0.01], [x + 0.02, y - 0.01], [x + 0.03, yTop - 0.02], [x - 0.08, yTop + 0.05], [x - 0.2, yTop + 0.055], [x - 0.2, yTop + 0.02], [x - 0.1, yTop + 0.005], [x - 0.05, yTop + 0.09], [x + 0.08, yTop + 0.03]].slice(0, 9), 0.008, z));
      else bins.add(W, "alloy", plate([[x + l * 0.7, y - 0.01], [x - l * 0.2, y - 0.01], [x - l * 0.75, yTop], [x - l * 0.05, yTop]], 0.008, z));
    }
  };
  const ends = (z, x, y, chord, h, group = W) => {
    for (const s of [-1, 1]) bins.add(group, "wing", plate([[x + 0.03, y - h * 0.45], [x + 0.03, y + h * 0.4], [x - chord - 0.02, y + h * 0.65], [x - chord - 0.02, y - h * 0.35]], 0.007, s * z, 0.002));
  };
  // The tail goes to the front at the corners. grip: how far to the side a wing can
  // stand on the trunk. backAt: where the car ends there
  let grip = wide - 0.03;
  while (grip > 0.38 && edgeAt(grip)[0] - xe > 0.1) grip -= 0.01;
  const backAt = (z) => edgeAt(Math.min(Math.abs(z), grip))[0];
  // A leg from the trunk to a wing: its foot is all over the car and follows it
  const leg = (z, l, xTop, yTop, lTop) => {
    const xFoot = edgeAt(Math.abs(z) + 0.02)[0] + 0.03 + l;
    const list = [];
    for (let i = 0; i <= 6; i++) {
      const k = i / 6;
      const long = mix(l, lTop, k);
      const x = mix(xFoot, xTop, k);
      const t = mix(0.024, 0.018, k);
      list.push(Array.from({ length: 12 }, (_, j) => {
        const a = (j / 12) * Math.PI * 2;
        const u = (1 - Math.cos(a)) / 2;
        const xx = x - u * long;
        const zz = z + Math.sin(a) * t * (1 - u * 0.5);
        return [xx, mix(deck(xx, zz) - 0.012, yTop, k), zz];
      }));
    }
    bins.add(W, "wing", loft(list, { smooth: true }));
  };
  const wings = {
    lip: () => bins.add(W, "wing", across(wide * 0.97, (x, y, k) => {
      const h = 0.032 * (1 - k ** 8);
      return [[x + 0.1, deck(x + 0.1, k * wide) + 0.002, k * wide], [x - 0.012, y + h, k * wide], [x - 0.016, y + h - 0.008, k * wide], [x - 0.002, y - 0.01, k * wide]];
    })),
    duck: () => bins.add(W, "wing", across(wide, (x, y, k) => {
      const h = 0.095 * (1 - 0.75 * Math.abs(k) ** 5);
      const z = k * wide;
      return [[x + 0.3, deck(x + 0.3, z) + 0.001, z], [x + 0.13, deck(x + 0.13, z) + h * 0.26, z], [x + 0.0, y + h * 0.8, z], [x - 0.035, y + h, z], [x - 0.04, y + h - 0.012, z], [x - 0.004, y + h * 0.2, z], [x, y - 0.02, z]];
    })),
    whale: () => {
      const w = wide + 0.05;
      const list = [];
      for (let i = 0; i <= 36; i++) {
        const k = mix(-1, 1, i / 36);
        const z = k * w;
        const e = Math.abs(k) ** 5;
        const [x, y] = edgeAt(Math.min(Math.abs(z), wide) * 0.9);
        const back = xe - 0.13 + 0.2 * e;
        const h = 0.1 - 0.03 * e;
        list.push([[x + 0.3 - 0.12 * e, deck(x + 0.3, Math.min(Math.abs(z), wide - 0.02)) - 0.004, z * 0.94], [mix(x + 0.3, back, 0.55), ye + h * 0.72, z], [back + 0.04, ye + h, z], [back, ye + h + 0.022, z], [back - 0.012, ye + h + 0.004, z], [back + 0.03, ye + h - 0.03, z], [x + 0.02, ye + 0.004, z * 0.9]]);
      }
      bins.add(W, "wing", loft(list));
      bins.add(W, "mesh", onTop(xe + 0.42, xe + 0.3, -0.28, 0.28, 0.01));
    },
    pedestal: () => {
      const y = ye + 0.19;
      const w = grip + 0.05;
      // it follows the curve of the tail
      const front = (z) => backAt(z) * 0.75 + xe * 0.25 + 0.19;
      bins.add(W, "wing", wingAcross(w * 2, (z) => [front(z), y - 0.012 * (z / w) ** 2], 0.2, 0.1, 26, 1.25));
      for (const s of [-1, 1]) leg(s * grip, 0.22, front(grip) - 0.01, y + 0.008, 0.165);
    },
    hoop: () => {
      // the tall one of the Supra: one piece that turns down at the sides
      const w = grip + 0.012;
      const foot = backAt(grip) + 0.03 + 0.24;
      const base = deck(foot - 0.12, grip) - 0.012;
      const list = [];
      const path = [];
      for (let i = 0; i <= 44; i++) {
        const a = mix(-1, 1, i / 44);
        const e = Math.abs(a);
        const z = Math.sign(a) * w * (e < 0.72 ? (e / 0.72) * 0.94 : 0.94 + 0.06 * Math.sin(((e - 0.72) / 0.28) * 2.2));
        const y = e < 0.72 ? ye + 0.215 - 0.02 * (e / 0.72) ** 2 : mix(ye + 0.195, base, ease(0, 1, (e - 0.72) / 0.28) * 0.5 + ((e - 0.72) / 0.28) * 0.5);
        path.push([z, y, e]);
      }
      path.forEach(([z, y, e], i) => {
        const p = path[Math.max(0, i - 1)];
        const q = path[Math.min(path.length - 1, i + 1)];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const [nz, ny] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
        const chord = mix(0.17, 0.24, ease(0.72, 1, e));
        const x = mix(backAt(z) * 0.6 + xe * 0.4 + 0.15, foot, ease(0.7, 1, e));
        // the end of the leg has the shape of the car under it
        const land = ease(0.8, 1, e);
        list.push(FOIL.map(([u, v]) => {
          const xx = x - u * chord;
          const zz = z + v * chord * 1.2 * nz;
          return [xx, y + v * chord * 1.2 * ny + u * 0.02 * (1 - ease(0.7, 0.9, e)) + (deck(xx, zz) - 0.012 - base) * land, zz];
        }));
      });
      bins.add(W, "wing", loft(list, { smooth: true }));
    },
    gowing: () => {
      const y = ye + 0.13;
      const w = grip + 0.08;
      const front = (z) => backAt(z) * 0.6 + xe * 0.4 + 0.2;
      bins.add(W, "wing", wingAcross(w * 2, (z) => [front(z), y + 0.045 * Math.abs(z / w) ** 6 * -1], 0.24, 0.16, 26, 0.9));
      for (const s of [-1, 1]) leg(s * (grip - 0.07), 0.19, front(grip - 0.07) - 0.03, y + 0.012, 0.16);
    },
    gt: () => {
      const y = ye + 0.3;
      const w = 0.74;
      bins.add(W, "wing", wingAcross(w * 2, () => [xe + 0.14, y], 0.25, 0.13, 20));
      ends(w, xe + 0.14, y, 0.25, 0.14);
      legs([-0.34, 0.34], xe + 0.17, y + 0.012, 0.13);
    },
    swan: () => {
      const y = ye + 0.3;
      const w = 0.76;
      bins.add(W, "wing", wingAcross(w * 2, (z) => [xe + 0.1, y - 0.035 * ease(0.35, 0.62, Math.abs(z))], 0.27, (z) => 0.2 - 0.1 * ease(0.3, 0.6, Math.abs(z)), 32));
      ends(w, xe + 0.1, y - 0.02, 0.27, 0.16);
      for (const z of [-0.33, 0.33]) {
        const y0 = deck(xe + 0.2, z) - 0.01;
        const at = [[xe + 0.3, y0], [xe + 0.2, y + 0.04], [xe + 0.13, y + 0.085], [xe + 0.02, y + 0.07], [xe - 0.02, y + 0.03], [xe + 0.04, y + 0.03], [xe + 0.1, y + 0.05], [xe + 0.15, y - 0.02], [xe + 0.19, y0]];
        const s = new THREE.Shape(at.map((p) => new THREE.Vector2(...p)));
        bins.add(W, "alloy", new THREE.ExtrudeGeometry(s, { depth: 0.009, bevelEnabled: false }).translate(0, 0, z));
      }
    },
    biplane: () => {
      const y = ye + 0.24;
      const w = 0.7;
      bins.add(W, "wing", wingAcross(w * 2, () => [xe + 0.17, y], 0.2, 0.08, 16));
      bins.add(W, "wing", wingAcross(w * 2, () => [xe + 0.09, y + 0.12], 0.2, 0.22, 16));
      ends(w, xe + 0.17, y + 0.07, 0.3, 0.3);
      legs([-0.4, 0.4], xe + 0.17, y + 0.01, 0.12);
      legs([-0.12, 0.12], xe + 0.17, y + 0.01, 0.1);
    },
    active: () => {
      // it goes up by itself with the lights, see carmod.js
      const G = "active";
      const w = wide - 0.03;
      bins.add(G, "wing", wingAcross(w * 2, (z) => [xe + 0.16 - 0.03 * (z / w) ** 2 * -1, deck(xe + 0.12, z * 0.95) + 0.006], 0.17, 0.05, 24, 0.9));
      for (const z of [-0.3, 0.3]) bins.add(G, "darkSteel", roundBox(0.035, 0.16, 0.02, 0.004).applyMatrix4(put3(xe + 0.08, ye - 0.07, z)));
      bins.add(W, "black", onTop(xe + 0.17, xe + 0.02, -w * 0.96, w * 0.96, 0.0025));
      info.hinges.active = { at: [xe + 0.1, ye, 0], move: [-0.02, 0.13, 0], axis: [0, 0, 1], open: -0.12, group: W };
    },
    drag: () => {
      const w = wide - 0.02;
      const y0 = (z) => edgeAt(z * 0.95)[1];
      bins.add(W, "wing", across(w, (x, y, k, z) => [[xe + 0.22, deck(xe + 0.22, z) - 0.002, z], [xe - 0.2, y + 0.13, z], [xe - 0.2, y + 0.121, z], [xe + 0.2, deck(xe + 0.2, z) - 0.01, z]]));
      for (const s of [-1, 1]) {
        const z = s * w;
        bins.add(W, "wing", plate([[xe + 0.24, deck(xe + 0.2, z) - 0.03], [xe - 0.22, y0(w) + 0.155], [xe - 0.22, y0(w) + 0.05], [xe - 0.0, y0(w) - 0.03]], 0.006, z));
        bins.add(W, "steel", bar([xe - 0.17, y0(w) + 0.12, s * 0.25], [xe + 0.0, ye - 0.05, s * 0.25], 0.006));
      }
    },
  };
  wings[b.wing]?.();

  /* ---- back bumper ---- */

  const yR = skin.wallAt(-0.05, 0).at.y;
  if (b.diffuser === "fins" || b.diffuser === "race") {
    const race = b.diffuser === "race";
    const out = race ? 0.07 : 0.01;
    bins.add("body", "kit", alongEnd("rear", 0.55, yR + 0.03, () => [[-0.28, yR - 0.06], [out, yR + 0.045], [out + 0.004, yR + 0.036], [-0.27, yR - 0.07]], 24));
    for (const z of race ? [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4] : [-0.24, -0.08, 0.08, 0.24]) {
      const x = skin.wallAt(-Math.max(0.01, Math.abs(z)), yR + 0.03).at.x;
      bins.add("body", "kit", plate([[x + 0.26, yR - 0.055], [x - out - 0.01, yR + 0.05], [x - out - 0.015, yR - 0.045], [x + 0.2, yR - 0.09]], 0.007, z));
    }
  }
  if (b.diffuser === "lip") bins.add("body", "kit", alongEnd("rear", 0.95, yR + 0.03, (k) => [[-0.03, yR + 0.03], [0.008, yR + 0.03], [0.026, yR - 0.02 - 0.02 * Math.abs(k)], [-0.03, yR - 0.025 - 0.02 * Math.abs(k)]]));

  /* ---- exhaust ---- */

  buildExhaust(skin, c, b, bins);

  /* ---- plates ---- */

  const pw = c.group === "jdm" ? [0.33, 0.165] : c.group === "euro" ? [0.52, 0.11] : [0.305, 0.152];
  if (c.plateF && !b.oilcooler && b.front === "stock") {
    const w = skin.wallAt(0, c.plateF).at;
    bins.add("body", "plate", new THREE.PlaneGeometry(...pw).applyMatrix4(put3(w.x + 0.016, c.plateF, 0, 0, Math.PI / 2)));
    bins.add("body", "black", roundBox(0.012, pw[1] + 0.012, pw[0] + 0.012, 0.004).applyMatrix4(put3(w.x + 0.008, c.plateF, 0)));
  }
  if (c.plateR) {
    const w = skin.wallAt(-1e-4, c.plateR).at;
    const G = c.plateR > c.trunk.y + 0.05 ? "trunk" : "body";
    bins.add(G, "plate", new THREE.PlaneGeometry(...pw).applyMatrix4(put3(w.x - 0.014, c.plateR, 0, 0, -Math.PI / 2)));
    bins.add(G, "black", roundBox(0.012, pw[1] + 0.012, pw[0] + 0.012, 0.004).applyMatrix4(put3(w.x - 0.007, c.plateR, 0)));
  }

  /* ---- the green and yellow leaf of the new drivers of Japan ---- */
  if (b.wakaba) {
    const x = X(c.hood.front + 0.22);
    bins.add("hood", "leaf", onTop(x - 0.075, x + 0.075, c.hood.wide[0] - 0.26, c.hood.wide[0] - 0.16, 0.0045, 4, 4));
    const [bx, by] = edgeAt(0.3);
    bins.add("body", "leaf", new THREE.PlaneGeometry(0.1, 0.15).applyMatrix4(put3(skin.wallAt(-0.42, c.bumperR ?? 0.55).at.x - 0.006, (c.bumperR ?? 0.55) - 0.09, 0.42, 0, -Math.PI / 2 - 0.05)));
  }
};

mats.leaf = standard(0xffffff, 0.45, 0, {
  transparent: true, polygonOffset: true, polygonOffsetFactor: -4,
  map: drawn(128, 192, (g) => {
    for (const [side, color] of [[-1, "#ffd400"], [1, "#0a9a4b"]]) {
      g.beginPath();
      g.moveTo(64, 50);
      g.lineTo(64 + side * 56, 6);
      g.lineTo(64 + side * 56, 130);
      g.lineTo(64, 186);
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.lineWidth = 7;
      g.strokeStyle = "#fff";
      g.stroke();
    }
  }),
});

/* ---------- Exhausts ---------- */

// A tip: it comes from x = 0 and ends at x = -l. Sections by [radius y, radius z]
const TIPS = {
  round: (t) => t.round(0.045),
  oval: (t) => t.tube(0.036, 0.058, 2),
  double: (t) => { t.round(0.036, -0.042); t.round(0.036, 0.042); },
  square: (t) => t.tube(0.034, 0.062, 7),
  slant: (t) => t.round(0.052, 0, { cut: 0.045, rolled: 1 }),
  blackout: (t) => t.round(0.048, 0, { m: "black" }),
  titanium: (t) => t.round(0.054, 0, { m: "titanium", cut: 0.02 }),
  carbon: (t) => t.round(0.054, 0, { m: "carbon", rolled: 1 }),
  slash: (t) => t.tube(0.036, 0.055, 2, 0, { cut: 0.09 }),
  split: (t) => {
    for (const s of [-1, 1]) {
      t.pipe([[0.12, 0, 0], [0.05, 0, s * 0.01], [0, 0, s * 0.055], [-0.05, 0, s * 0.062]], 0.03);
      t.round(0.034, s * 0.062);
    }
  },
  twinsquare: (t) => { t.tube(0.034, 0.042, 7, -0.05); t.tube(0.034, 0.042, 7, 0.05); },
  spiral: (t) => { t.round(0.052, 0, { rolled: 1 }); t.spiral(0.042); },
  cannon: (t) => {
    // the big can of the Japanese drag and drift cars
    t.round(0.075, 0, { l: 0.24, rolled: 1, inner: 0.05 });
  },
};

const tipMaker = (bins, place, group = "body") => {
  const add = (m, g) => bins.add(group, m, g, place);
  const ring = (ry, rz, power, x, z0, cut = 0, n = 40) => {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const y = Math.sign(s) * Math.abs(s) ** (2 / power) * ry;
      const z = Math.sign(c) * Math.abs(c) ** (2 / power) * rz;
      list.push([x - cut * (y / ry), y, z + z0]);
    }
    return list;
  };
  const t = {
    tube: (ry, rz, power, z = 0, { cut = 0, m = "tip", l = 0.13, rolled = 0, inner } = {}) => {
      const w = rolled ? 0.009 : 0.003;
      const iy = inner ?? ry - w;
      const iz = inner ?? rz - w;
      add(m, loft([ring(ry * 0.72, rz * 0.72, power, 0.05, z), ring(ry * 0.9, rz * 0.9, power, 0.03, z), ring(ry, rz, power, 0.0, z), ring(ry, rz, power, -l + 0.004, z, cut)], { smooth: true, caps: false }));
      if (rolled) add(m === "carbon" ? "tip" : m, loft([ring(ry, rz, power, -l + 0.004, z, cut), ring(ry * 0.99, rz * 0.99, power, -l - 0.004, z, cut), ring(iy, iz, power, -l + 0.002, z, cut)], { smooth: true, caps: false }));
      else add("tip", loft([ring(ry, rz, power, -l + 0.004, z, cut), ring(iy, iz, power, -l + 0.003, z, cut)], { smooth: true, caps: false }));
      add(m === "black" ? "black" : "darkSteel", loft([ring(iy, iz, power, -l + 0.004, z, cut), ring(iy, iz, power, -l + 0.09, z, cut * 0.2)], { smooth: true, caps: false }));
      add("under", loft([ring(iy, iz, power, -l + 0.09, z, cut * 0.2), ring(iy * 0.01, iz * 0.01, power, -l + 0.091, z)], { smooth: true, caps: false }));
    },
    round: (r, z = 0, more) => t.tube(r, r, 2, z, more),
    pipe: (points, r) => add("tip", pipe(points, r, 20)),
    spiral: (r) => {
      for (let k = 0; k < 3; k++) {
        const points = [];
        for (let i = 0; i <= 14; i++) {
          const a = (i / 14) * 2.6 + (k * Math.PI * 2) / 3;
          points.push([-0.125 + i * 0.006, Math.sin(a) * r * (1 - i / 22), Math.cos(a) * r * (1 - i / 22)]);
        }
        add("tip", pipe(points, 0.004, 6));
      }
      add("tip", cyl(0.012, 0.004, 0.05, 16).rotateZ(Math.PI / 2).translate(-0.09, 0, 0));
    },
    can: (l, r, x, z = 0) => add("steel", cyl(r, r, l, 32).scale(1, 1, 1).rotateZ(Math.PI / 2).translate(x, 0, z)),
  };
  return t;
};

// ends: gets the place of each tip, for the flames
const buildExhaust = (skin, c, b, bins, ends = []) => {
  const tip = TIPS[b.tip] ?? TIPS.round;
  const yb = skin.wallAt(-0.4, 0).at.y;
  const y = yb - 0.012;
  const at = (z) => skin.wallAt(-Math.max(1e-4, Math.abs(z)), yb + 0.04).at.x;
  const both = [];
  const layout = b.exits === "stock" ? c.exhaust ?? "right" : b.exits;
  const long = b.tip === "cannon" ? 0.24 : 0.13;
  if (layout === "right") both.push(0.48);
  if (layout === "left") both.push(-0.48);
  if (layout === "dual") both.push(0.5, -0.5);
  if (layout === "center") both.push(0);
  if (layout === "quad") both.push(0.56, 0.4, -0.4, -0.56);
  for (const z of both) {
    const x = at(z) + 0.075;
    tip(tipMaker(bins, put3(x, y, z)));
    ends.push(put3(x - long, y, z));
    if (layout !== "quad" || Math.abs(z) > 0.5) {
      const zz = layout === "quad" ? Math.sign(z) * 0.48 : z;
      bins.add("body", "steel", cyl(0.075, 0.075, 0.36, 32).applyMatrix4(put3(x + 0.3, y + 0.01, zz, 0, 0, Math.PI / 2, 1, 1, 1.5)));
      bins.add("body", "steel", pipe([[x + 0.48, y + 0.01, zz], [x + 0.7, y + 0.03, zz * 0.6], [x + 1.1, y + 0.02, zz * 0.2], [0, y + 0.02, 0]], 0.028));
    }
    bins.add("body", "steel", cyl(0.026, 0.026, 0.14, 16).applyMatrix4(put3(x + 0.1, y, z, 0, 0, Math.PI / 2)));
  }
  if (layout === "side") {
    // under the doors, like the muscle cars
    const x1 = skin.xR + skin.archR + 0.22;
    const x0 = skin.xF - skin.archF - 0.06;
    const w = skin.wallAt(skin.sOf(x1), 0).at;
    for (const s of [-1, 1]) {
      const z = s * (w.z + 0.035);
      const yy = w.y - 0.015;
      bins.add("body", "tip", bar([x0, yy, z], [x1, yy, z], 0.036, 24));
      bins.add("body", "darkSteel", bar([x0 - 0.12, yy, z], [x1 + 0.15, yy, z], 0.044, 24));
      bins.add("body", "tip", pipe([[x0, yy, z], [x0 + 0.06, yy + 0.02, z * 0.97], [x0 + 0.1, yy + 0.05, z * 0.85]], 0.034, 16));
      const place = put3(x1, yy, z, 0, s * 0.75, 0);
      tip(tipMaker(bins, place));
      ends.push(place.clone().multiply(put3(-long, 0, 0)));
    }
  }
  if (layout === "bamboo") {
    // takeyari: the "bamboo spears" of the bosozoku cars
    for (const [z, h, a] of [[0.42, 1.05, 0.95], [0.52, 0.85, 0.85], [-0.42, 1.05, 0.95], [-0.52, 0.85, 0.85]]) {
      const x = at(z);
      const end = [x - 0.16 - h * Math.cos(a), y + h * Math.sin(a), z * 1.12];
      const start = [x - 0.13, y, z];
      bins.add("body", "tip", pipe([[x + 0.3, y, z], [x, y, z], [x - 0.1, y - 0.002, z], start, [mix(start[0], end[0], 0.12), mix(start[1], end[1], 0.12), mix(start[2], end[2], 0.12)], end], 0.026, 18, 60));
      const g = tipMaker(bins, put3(end[0], end[1], end[2], 0, 0, -a));
      ends.push(put3(end[0], end[1], end[2], 0, 0, -a).multiply(put3(-0.1, 0, 0)));
      g.round(0.03, 0, { l: 0.1, cut: 0.05 });
    }
  }
};

/* ---------- Lamps ---------- */

const buildLamps = (skin, c, b, info, bins) => {
  const ahead = V(1, 0, 0);
  for (const l of info.lamps) {
    if (l.kind === "tail") continue;
    if (l.kind === "drl") {
      if (b.drl === "none") continue;
      const f = shapeOf(l.shape);
      const pts = l.shape.p ?? (l.shape.b ? [[l.shape.b[0], l.shape.b[2]], [l.shape.b[1], l.shape.b[3]]] : [[l.shape.c[0] - l.shape.c[2], l.shape.c[1]], [l.shape.c[0] + l.shape.c[2], l.shape.c[1]]]);
      const ss = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const [s0, s1, y0, y1] = [Math.max(0.02, Math.min(...ss)), Math.max(...ss), Math.min(...ys), Math.max(...ys)];
      const path = [];
      const up = b.drl === "brow";
      for (let i = 0; i <= 30; i++) {
        const s = mix(s0, s1, i / 30);
        for (let k = 0; k <= 60; k++) {
          const y = up ? mix(y1, y0, k / 60) : mix(y0, y1, k / 60);
          if (f(s, y) < -0.01) { path.push([s, y]); break; }
        }
      }
      if (path.length < 4) continue;
      const at = ([s, y]) => { const w = skin.wallAt(s, y); return w.at.addScaledVector(w.n, -0.006); };
      if (b.drl === "dots") {
        for (let i = 1; i < path.length; i += 3) { const q = at(path[i]); bins.both("body", "strip", new THREE.SphereGeometry(0.0065, 10, 8).translate(q.x, q.y, q.z)); }
      } else bins.both("body", "strip", pipe(path.filter((_, i) => i % 2 === 0).map((p) => at(p).toArray()), 0.0045, 8));
      continue;
    }
    const dir = l.n.clone().lerp(ahead, l.kind === "blink" ? 0.2 : 0.6).normalize();
    const place = new THREE.Matrix4().compose(l.at.clone().addScaledVector(l.n, -(l.depth ?? 0.06) * 0.45 - 0.004), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir), V(1, 1, 1));
    const add = (m, g) => bins.both("body", m, g, place);
    lampUnit(add, l.kind, l.r, b);
  }

  // the boxes that go up
  for (const p of info.pops) {
    const { x, xb, yT, h, w, face } = popPlace(skin, p);
    const both = (m, g) => { bins.soup("popR", m).add(g); bins.soup("popL", m).add(g, null, true); };
    both("gloss", roundBox(0.02, h, w, 0.012).applyMatrix4(face.clone().multiply(put3(-0.012, -h / 2, 0))));
    both("paint", loft([0, 1].map((i) => {
      const xx = i ? xb + 0.03 : x - 0.012;
      const yy = i ? skin.heightAt(xb + 0.03, p.z) - 0.024 : yT - 0.004;
      const low = i ? 0.012 : h * 0.8;
      const xl = i ? xx : xx - h * 0.56;
      return [[xx, yy, p.z - w / 2], [xx, yy, p.z + w / 2], [xl, yy - low, p.z + w / 2], [xl, yy - low, p.z - w / 2]];
    })));
    const add = (m, g) => both(m, g.applyMatrix4(face.clone().multiply(put3(0.0, -h / 2, 0, 0, Math.PI / 2))));
    if (p.round) lampUnit(add, "head", h * 0.42, b);
    else {
      const wide = w * 0.84;
      add("housing", roundBox(wide, h * 0.74, 0.008, 0.004));
      add("bulb", new THREE.SphereGeometry(h * 0.2, 20, 12).scale(1, 1, 0.4).translate(0, 0, 0.004));
      add("lens", roundBox(wide, h * 0.74, 0.012, 0.005).translate(0, 0, 0.008));
      if (b.headType === "angel") add("halo", new THREE.TorusGeometry(h * 0.3, 0.0045, 8, 40).translate(0, 0, 0.008));
    }
  }
};
// The box of a lamp that goes up. face: its front, under the hood when it is closed,
// looking ahead when the lid is up
const popPlace = (skin, p) => {
  const x = skin.toX(p.d - p.l / 2) - 0.016;
  const yT = skin.heightAt(x, p.z) - 0.022;
  const face = new THREE.Matrix4().makeTranslation(x, yT, p.z).multiply(new THREE.Matrix4().makeRotationZ(-0.62));
  return { x, xb: skin.toX(p.d + p.l / 2), yT, h: p.h ?? 0.13, w: p.w * 0.9, face };
};

const lampUnit = (add, kind, r, b) => {
  if (kind === "blink") {
    add("lensAmber", new THREE.SphereGeometry(r, 16, 10).scale(1, 1, 0.5));
    return;
  }
  if (kind === "fog") {
    add("housing", turned([[0, -r * 0.6], [r * 0.6, -r * 0.45], [r, 0]], 28));
    add("fogbulb", new THREE.SphereGeometry(r * 0.42, 16, 10));
    return;
  }
  const type = b.headType;
  if (type === "projector" || type === "angel") {
    add("gloss", turned([[r * 0.62, -0.012], [r * 0.98, 0.0], [r, -0.02]], 36));
    add("chrome", turned([[r * 0.6, -0.008], [r * 0.66, 0.004], [r * 0.7, -0.006]], 36));
    add("bulb", new THREE.SphereGeometry(r * 0.6, 24, 14).scale(1, 1, 0.55).translate(0, 0, -0.008));
    if (type === "angel") add("halo", new THREE.TorusGeometry(r * 0.86, 0.0045, 8, 48).translate(0, 0, 0.004));
  } else if (type === "led") {
    add("gloss", turned([[0, -0.016], [r, -0.012], [r, 0]], 36));
    for (let i = -1; i <= 1; i++) add("bulb", roundBox(r * 0.42, r * 0.7, 0.012, 0.004).translate(i * r * 0.56, 0, -0.004));
  } else {
    add("chrome", turned([[0, -r * 0.7], [r * 0.45, -r * 0.55], [r * 0.8, -r * 0.25], [r, 0.004], [r * 1.05, 0]], 36));
    add("bulb", new THREE.SphereGeometry(r * 0.32, 16, 12).translate(0, 0, -r * 0.35));
  }
};
