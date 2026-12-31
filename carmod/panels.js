// Cuts the skin of body.js into the panels of the car: arches, doors, hood, trunk,
// windows, lamps, grilles and air intakes. The groups and the materials go to Bins.

// An intake of the front with a pattern, and not a radiator or a hole
const hasPattern = (i) => ["mesh", "comb", "slats", "bars"].includes(i.m ?? "mesh");

// Where each moving part turns: {at: [x, y, z], axis, open: angle in radians}
const buildPanels = (skin, c, b, bins) => {
  const { L } = c;
  const X = skin.toX;
  const g = c.glass;
  const hinges = {};
  const MOVES = { hood: 1, trunk: 1, body: 1, top: 1 };

  // Panels in the middle have their two sides in the same group; the doors do not
  const put = (group, material, triangles, opts) => {
    if (!triangles.length) return;
    const [r, l] = MOVES[group] ? [group, group] : [group + "R", group + "L"];
    bins.put(r, material, skin.sheet(triangles, { ...opts, mirror: false }));
    bins.put(l, material, skin.sheet(triangles, { ...opts, mirror: true }));
  };
  const rim = (group, material, edge, depth, opts) => {
    const [r, l] = MOVES[group] ? [group, group] : [group + "R", group + "L"];
    bins.put(r, material, skin.border(edge, depth, { ...opts, mirror: false }));
    bins.put(l, material, skin.border(edge, depth, { ...opts, mirror: true }));
  };

  // Each cut has a key: a name, and all what is not always the same in this car

  // Takes a panel out of a list of triangles, with a gap around it
  const GAP = 0.005;
  const takePanel = (from, f, key, thick = 0.03) => {
    const hole = skin.cut(from, f, key);
    const piece = skin.cut(hole.inside, (...a) => f(...a) + GAP, key + " gap");
    put("body", "seam", piece.outside, { depth: 0.014 });
    rim("body", "seam", hole.edge, thick, { hole: true });
    return { rest: hole.outside, panel: piece.inside, edge: piece.edge };
  };

  // A line between two panels that do not open
  const seamLine = (group, from, f, key, w = 0.002) => {
    const a = skin.cut(from, (...p) => f(...p) - w, key);
    const s = skin.cut(a.inside, (...p) => -f(...p) - w, key);
    put(group, "seam", s.inside, { depth: 0.002 });
    return skin.join(a.outside, s.outside);
  };

  let body = skin.all;

  /* ---------- Wheel arches ---------- */

  const floorY = skin.R;
  const arches = skin.cut(body, (x, y, z, row) => {
    if (row > 1.9) return 1;
    const f = Math.hypot(x - skin.xF, y - floorY) - skin.archF;
    const r = Math.hypot(x - skin.xR, y - floorY) - skin.archR;
    const d = Math.min(f, r);
    return z < 0.45 ? Math.max(d, 0.45 - z) : d;
  }, "arches");
  body = arches.outside;
  rim("body", "paint", arches.edge, 0.022, { hole: true });
  rim("body", "black", arches.edge, 0.08, { hole: true, from: 0.022 });
  if (c.archTrim) {
    // a black band around the wheels
    const band = skin.cut(body, (x, y, z, row) => (row > 1.9 || z < 0.45 ? 1 : Math.min(Math.hypot(x - skin.xF, y - floorY) - skin.archF, Math.hypot(x - skin.xR, y - floorY) - skin.archR) - c.archTrim), "band");
    body = band.outside;
    put("body", "black", band.inside, { depth: -0.006 });
    rim("body", "black", band.edge, 0.002, { from: -0.006 });
  }

  /* ---------- Lamps, grilles and intakes: shapes on the wall, by [s, y] ---------- */

  const half = skin.length / 2;
  const frontShape = (shape) => {
    const f = shapeOf(shape);
    return (x, y, z, row, s) => (s > half || row > 3 ? 1 : f(s, y));
  };
  const backShape = (shape) => {
    const f = shapeOf(shape);
    return (x, y, z, row, s) => (s < half || row > 3 ? 1 : f(skin.length - s, y));
  };

  // A hole with something at the bottom
  const recess = (group, from, f, key, { depth = 0.03, material = "mesh", edge = "black", ring = 0, ringMaterial = "chrome" }) => {
    const hole = skin.cut(from, f, key);
    let inside = hole.inside;
    if (ring) {
      const r = skin.cut(inside, (...a) => f(...a) + ring, "ring " + ring);
      put(group, ringMaterial, r.outside, { depth: -0.003 });
      rim(group, ringMaterial, r.edge, 0.012, { hole: true, from: -0.003 });
      inside = r.inside;
    }
    rim(group, edge, hole.edge, depth, { hole: true });
    put(group, material, inside, { depth });
    return hole.outside;
  };

  const lamps = [];
  const lampAt = (kind, s, y, r, more = {}) => {
    const w = skin.wallAt(s, y);
    lamps.push({ kind, r, at: w.at, n: w.n, ...more });
  };

  for (const h of c.head ?? []) {
    const f = frontShape(h);
    const hole = skin.cut(body, f, JSON.stringify(h));
    body = hole.outside;
    const depth = h.depth ?? 0.06;
    rim("body", "seam", hole.edge, 0.006, { hole: true });
    rim("body", "housing", hole.edge, depth, { hole: true, from: 0.006 });
    put("body", "housing", hole.inside, { depth });
    put("body", h.amber ? "lensAmber" : "lens", hole.inside, { depth: 0.002 });
    for (const [s, y, r, kind] of h.bulbs ?? []) lampAt(kind ?? "head", s, y, r, { depth });
    if (h.drl !== false) lamps.push({ kind: "drl", shape: h });
  }

  // changes: the material that takes the pattern that somebody chose
  const intake = (from, i, changes) => recess("body", from, frontShape(i), JSON.stringify(i), {
    depth: i.depth ?? 0.045, material: hasPattern(i) ? changes : i.m, edge: i.edge ?? "black", ring: i.ring ?? 0, ringMaterial: i.ringM,
  });
  for (const i of c.grille ?? []) body = intake(body, i, "grille");

  for (const t of c.tail ?? []) {
    const f = backShape(t);
    const hole = skin.cut(body, f, "tail" + JSON.stringify(t));
    let { inside } = hole;
    body = hole.outside;
    rim("body", "seam", hole.edge, 0.012, { hole: true });
    // a dark frame, to see the lamp also in a red car
    if (!t.ring) {
      const frame = skin.cut(inside, (...a) => f(...a) + 0.009, "frame");
      put("body", "gloss", frame.outside, { depth: 0.002 });
      inside = frame.inside;
    }
    const kind = t.kind ?? "red";
    const lens = { red: "lensRed", amber: "lensAmber", clear: "lensClear", dark: "lensDark" }[kind];
    // round lamps are a ring with a light in the middle
    if (t.ring) {
      const r = skin.cut(inside, (...a) => f(...a) + t.ring, "ring");
      put("body", "lensRed", r.outside, { depth: 0.001 });
      const core = skin.cut(r.inside, (...a) => f(...a) + t.ring * 1.5, "core");
      put("body", "housing", core.outside, { depth: 0.006 });
      put("body", t.core ?? "lensRed", core.inside, { depth: 0.001 });
    } else put("body", lens, inside, { depth: 0.002 });
    if (kind === "red") {
      const m = t.c ? [t.c[0], t.c[1]] : t.b ? [(t.b[0] + t.b[1]) / 2, (t.b[2] + t.b[3]) / 2] : [0, 1].map((k) => t.p.reduce((s, p) => s + p[k], 0) / t.p.length);
      lampAt("tail", -m[0], m[1], 0.05);
    }
  }

  // dark or colored areas around the lamps
  for (const p of c.panelR ?? []) body = recess("body", body, backShape(p), "back" + JSON.stringify(p), { depth: p.depth ?? 0.002, material: p.m ?? "gloss", edge: "black" });

  /* ---------- Glass ---------- */

  const xCowl = X(g.cowl);
  const xHead = X(g.head);
  const xBackT = X(g.backTop);
  const xBackB = X(g.backLow);
  const sweep = g.sweep ?? 0.2;
  const across = (x, z) => (z / Math.max(0.3, skin.halfAt(x))) ** 2;
  const railEdge = (x, y) => {
    const k = (skin.railAt(x + 0.02) - skin.railAt(x - 0.02)) / 0.04;
    return (y - skin.railAt(x)) / Math.hypot(1, k);
  };

  const windshield = (x, y, z) =>
    softMaxAll(0.05, x - (xCowl - sweep * across(x, z)), xHead - 0.05 * across(x, z) - x, z - (skin.roofAt(x) - (g.pillar ?? 0.05)));
  const backGlass = (x, y, z) =>
    softMaxAll(0.06, xBackB + (g.sweepR ?? 0.12) * across(x, z) - x, x - (xBackT - 0.03 * across(x, z)), z - (skin.roofAt(x) - (g.pillarR ?? 0.07)));

  const glaze = (group, from, f, key, material, frame = 0.02) => {
    const hole = skin.cut(from, f, key);
    if (!hole.inside.length) return hole.outside;
    const pane = skin.cut(hole.inside, (...a) => f(...a) + frame, "pane " + frame);
    put(group, "gloss", pane.outside, { depth: 0.001 });
    rim(group, "seam", hole.edge, 0.012, { hole: true });
    put(group, material, pane.inside, { depth: 0.003, uv: "top" });
    return hole.outside;
  };

  body = glaze("body", body, windshield, "windshield", "glass", 0.022);
  const lid = c.trunk;
  const isHatch = !!lid.hatch;

  /* ---------- Open cars: without the roof, or with a soft or a hard one ---------- */

  const roofGone = c.open && b.roof === "stock";
  if (c.open) {
    const cabin = (x, y, z, row) => Math.max(x - (xHead - 0.045), xBackB - 0.02 - x, (2.04 - row) * 0.2);
    const hole = skin.cut(body, cabin, "open");
    body = hole.outside;
    rim("body", "black", hole.edge, 0.05, { hole: true });
    if (!roofGone) {
      const m = b.roof === "hard" ? "paint" : "fabric";
      let roof = glaze("top", hole.inside, backGlass, "back", "glass", 0.02);
      roof = glaze("top", roof, sideGlass(null), "side", "glassSide", 0.016);
      put("top", m, roof);
      put("top", "headliner", roof, { depth: 0.02, flip: true });
    }
  }

  /* ---------- Doors ---------- */

  // Line between two points of the side, by height
  function lineX([low, high], y) {
    const k = (y - 0.35) / 0.5;
    return X(low + (high - low) * k);
  }
  function sideGlass(door) {
    const [r0, r1] = g.rear;
    return (x, y, z, row) => {
      if (row > 4.02) return 1;
      const low = skin.beltAt(x) + (g.sill ?? 0.016) - y;
      const k = clamp((y - skin.beltAt(x)) / 0.32, -0.5, 1.5);
      const rear = X(mix(r0, r1, k)) - x;
      let d = softMaxAll(0.05, low, railEdge(x, y) + (g.frame ?? 0.05), rear);
      if (door) d = softMaxAll(0.04, d, x - lineX(door.front, y) + 0.05, lineX(door.rear, y) + 0.03 - x);
      return d;
    };
  }

  const doors = [];
  c.doors.forEach((door, k) => {
    const shape = (x, y, z, row) => {
      if (row > 4) return 1;
      return softMaxAll(0.08, x - lineX(door.front, y), lineX(door.rear, y) - x, door.y - y, railEdge(x, y) + (g.frame ?? 0.05) - 0.022);
    };
    const { rest, panel, edge } = takePanel(body, shape, "door" + k, 0.05);
    body = rest;
    const id = "door" + k;
    let metal = panel;
    if (!roofGone || !c.open) {
      metal = glaze(id, panel, sideGlass(door), "side", "glassSide", 0.004);
      // the frame of the window is black in the cars without it
      if (!c.framed) {
        const frame = skin.cut(metal, (x, y) => skin.beltAt(x) + 0.006 - y, "frame");
        put(id, "gloss", frame.inside);
        metal = frame.outside;
      }
    } else {
      const cutTop = skin.cut(metal, (x, y) => skin.beltAt(x) - 0.002 - y, "belt");
      metal = cutTop.outside;
    }
    if (c.rub) {
      // side moulding
      const strip = skin.cut(metal, (x, y) => Math.abs(y - c.rub[0]) - c.rub[1], "rub");
      put(id, c.rubM ?? "paint", strip.inside, { depth: -0.008 });
      rim(id, c.rubM ?? "paint", strip.edge, 0.002, { from: -0.008 });
      metal = strip.outside;
    }
    const whole = metal;
    for (const s of c.doorCuts ?? []) {
      const f = shapeOf(s);
      metal = recess(id, metal, (x, y, z, row) => (row > 1.8 ? 1 : f(L / 2 - x, y)), "in" + JSON.stringify(s), { depth: 0.03, material: s.m ?? "black" });
    }
    put(id, "paint", metal);
    rim(id, "seam", edge, 0.045);
    // the panel of the door inside, up to the glass
    const card = skin.cut(whole, (x, y) => y - skin.beltAt(x) + 0.004, "card");
    put(id, "trim", card.inside, { depth: 0.05, flip: true });
    const xh = lineX(door.front, 0.6);
    for (const [side, sign] of [["R", 1], ["L", -1]]) {
      hinges[id + side] = { at: [xh, 0.6, sign * (skin.halfAt(xh) + 0.01)], axis: [0, 1, 0], open: sign * 1.08, delay: k * 0.12,
        // for the other ways to open: where its back edge and its top are
        long: xh - lineX(door.rear, 0.6), top: [skin.railAt((xh + lineX(door.rear, 0.6)) / 2) - 0.6, skin.roofAt((xh + lineX(door.rear, 0.6)) / 2) - skin.halfAt(xh) - 0.01], last: k === c.doors.length - 1 };
    }
    const wall = (x, y) => skin.wallAt(skin.sOf(x), y);
    doors.push({ ...door, id, xf: lineX(door.front, 0.6), xr: lineX(door.rear, 0.6), handle: wall(lineX(door.rear, door.hy ?? 0.72) + 0.13, door.hy ?? skin.beltAt(lineX(door.rear, 0.7)) - 0.075) });
  });

  // windows behind the doors
  if (!c.open) body = glaze("body", body, sideGlass(null), "side", "glassSide", 0.012);

  // air intakes in the side
  for (const s of c.sideCuts ?? []) {
    const f = shapeOf(s);
    body = recess("body", body, (x, y, z, row) => (row > 1.8 || z < 0.5 ? 1 : f(L / 2 - x, y)), "side" + JSON.stringify(s), { depth: s.depth ?? 0.03, material: s.m ?? "black" });
  }

  const cutTop = (list, group, material, shapes) => {
    for (const s of shapes) {
      const f = shapeOf(s);
      list = recess(group, list, (x, y, z, row) => (row < 2 ? 1 : f(L / 2 - x, z)), JSON.stringify(s), { depth: s.depth ?? 0.03, material: s.m ?? "black", edge: material, ring: s.ring, ringMaterial: "black" });
    }
    return list;
  };
  /* ---------- Trunk or hatch ---------- */

  const xLid = isHatch ? xBackT + 0.03 : X(lid.d);
  // the lamps stay in the body: below them, the lid goes only up to the first one
  const beside = (c.tail ?? []).map((t) => {
    const p = t.c ? [[t.c[0] - t.c[2], t.c[1] + t.c[2]]] : t.b ? [[t.b[0], t.b[3]]] : t.p;
    return [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];
  }).filter(([s, y]) => s < lid.w && y > lid.y);
  const lampS = Math.min(...beside.map((t) => t[0])) - 0.014;
  const lampY = Math.max(...beside.map((t) => t[1])) + 0.014;
  const lidShape = (x, y, z, row, s) => {
    if (x > 0) return 1;
    const notch = beside.length ? Math.min(lampY - y, skin.length - s - lampS) : -1;
    let w = z - (isHatch ? Math.min(lid.w, skin.roofAt(x) - 0.028 + ease(xBackB + 0.2, xBackB - 0.05, x) * 0.5) : lid.w);
    return Math.max(notch, softMaxAll(0.05, w, x - (xLid + (isHatch ? 0 : 0.06 * across(x, z))), lid.y - y));
  };
  // The material of the trunk can end before the tail: the rest has the paint of the car.
  // The end is a straight cut, across the line that goes in the middle of the lid from
  // the rear window to the lower edge
  const lidParts = (list, from = Infinity) => {
    const share = { half: 0.5, three: 0.75 }[b.trunkPart];
    if (!share) return [[list, "trunk"]];
    const line = [...new Set(list)].map((i) => skin.point(i)).filter((p) => p[2] < 0.001 && p[0] < from).sort((p, q) => q[0] + q[1] - p[0] - p[1]);
    const far = [0];
    for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const place = (d) => {
      let i = 1;
      while (i < line.length - 1 && far[i] < d) i++;
      const k = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1));
      return [0, 1].map((o) => mix(line[i - 1][o], line[i][o], k));
    };
    const end = far[far.length - 1] * share;
    const [at, p, q] = [place(end), place(end - 0.05), place(end + 0.05)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const cut = skin.cut(list, (x, y) => ((x - at[0]) * (q[0] - p[0]) + (y - at[1]) * (q[1] - p[1])) / l, "part " + share);
    return [[cut.inside, "trunk"], [cut.outside, "paint"]];
  };
  if (isHatch) {
    const t = takePanel(body, lidShape, "lid");
    body = t.rest;
    const rest = glaze("trunk", t.panel, backGlass, "back", "glass", 0.03);
    for (const [list, m] of lidParts(rest, xBackB)) put("trunk", m, list);
    rim("trunk", "seam", t.edge, 0.025);
    put("trunk", "headliner", rest, { depth: 0.022, flip: true });
  } else {
    if (!c.open) body = glaze("body", body, backGlass, "back", "glass", 0.022);
    const t = takePanel(body, lidShape, "lid");
    body = t.rest;
    for (const [part, m] of lidParts(t.panel)) {
      const list = c.trunkCuts ? cutTop(part, "trunk", m, c.trunkCuts) : part;
      put("trunk", m, list);
      put("trunk", "under", list, { depth: 0.02, flip: true });
    }
    rim("trunk", "seam", t.edge, 0.025);
  }
  hinges.trunk = { at: [xLid, skin.top(L / 2 - xLid) - 0.015, 0], axis: [0, 0, 1], open: isHatch ? -1.0 : -1.05 };

  /* ---------- From here on in three pieces ---------- */

  // The hood and the bumpers only touch one of them: the others stay as they are
  const xFront = X(Math.max(c.doors[0].front[0], g.cowl + sweep) + 0.1);
  const xBack = Math.min(skin.xR, xBackT - 0.1);
  let [front, middle, back] = skin.split(body, [xFront, xBack]);

  /* ---------- Hood ---------- */

  const h = c.hood;
  const xHoodF = X(h.front);
  const xHoodB = X(h.back ?? g.cowl - 0.03);
  // The hood of the whole front: up to the fenders and the windshield, and before the doors
  const wholeHood = !!(h.low || h.nose);
  const cornerX = Math.max(xHoodB - sweep * 0.9, lineX(c.doors[0].front, 0.8) + 0.055);
  const backEdge = (x, y, z) => Math.max(xHoodB - sweep * across(x, z), lineX(c.doors[0].front, y) + 0.05) - x;
  // in the fenders, only near the corner of the body: the middle of a hood can be lower
  const onTop = (row) => ease(1.75, 2.2, row) * 0.3;
  // from its front edge, around the covers of the lamps
  const corner = c.popup && box(-1, c.popup.d + c.popup.l / 2 - GAP, c.popup.z - c.popup.w / 2 + GAP, 3, 0.02);
  const noseHood = (x, y, z, row) =>
    Math.max(softMaxAll(0.03, x - (X(h.nose) - h.bow * (z / h.wide[0]) ** 2), (skin.beltAt(x) - 0.03 - y) * 1.3 - onTop(row), backEdge(x, y, z)), -corner(L / 2 - x, z));
  // from the grille and the lamps
  const lowHood = (x, y, z, row, s) => {
    const { low } = h;
    let i = 0;
    while (i < low.length - 2 && low[i + 1][0] < s) i++;
    const nose = mix(low[i][1], low[i + 1][1], clamp((s - low[i][0]) / (low[i + 1][0] - low[i][0])));
    const end = low[low.length - 1][0];
    const edge = mix(nose, skin.beltAt(x) - 0.03, ease(end, end + 0.3, s));
    return softMaxAll(0.03, (edge - y) * 1.3 - onTop(row), backEdge(x, y, z));
  };
  const hoodShape = (x, y, z, row, s) => {
    if (h.low) return row < 0.6 ? 1 : lowHood(x, y, z, row, s);
    if (row < 1) return 1;
    if (h.nose) return noseHood(x, y, z, row);
    const w = mix(h.wide[1], h.wide[0], clamp((x - xHoodB) / (xHoodF - xHoodB)));
    return softMaxAll(0.07, x - (xHoodF - (h.bow ?? 0.1) * (z / h.wide[0]) ** 2), xHoodB - sweep * 0.8 * across(x, z) - x, z - w);
  };
  const hood = takePanel(front, hoodShape, "hood");
  front = hood.rest;
  let bonnet = hood.panel;
  hinges.hood = { at: [xHoodB, skin.top(L / 2 - xHoodB) - 0.02, 0], axis: [0, 0, 1], open: 0.95 };
  if (wholeHood) {
    // its hinges are in the corners, that are behind the middle of the hood
    hinges.hood.at = [cornerX, skin.beltAt(cornerX) - 0.03, 0];
    // the frame around the engine, under the hood
    const bay = skin.cut(bonnet, (x, y, z) => softMaxAll(0.06, x - (X(h.front) - 0.07), z - (Math.min(...h.wide) - 0.02), xHoodB - 0.02 - x), "bay");
    put("body", "part", bay.outside, { depth: 0.036 });
    rim("body", "part", bay.edge, 0.06, { hole: true, from: 0.036 });
    // black plastic between the hood and the windshield
    const cowl = skin.cut(front, (x, y, z, row) => (row < 1.5 ? 1 : Math.max(x - xHoodB + sweep * across(x, z), xCowl - sweep * across(x, z) - 0.03 - x, z - (skin.roofAt(x) - 0.02))), "cowl");
    front = cowl.outside;
    put("body", "black", cowl.inside);
  }

  const vents = HOODS[b.hood];
  const span = { d0: h.front, d1: h.back ?? g.cowl, w: h.wide[0], wide: h.wide };
  bonnet = cutTop(bonnet, "hood", "hood", vents?.cuts ? vents.cuts(span) : c.hoodCuts ?? []);
  put("hood", "hood", bonnet);
  rim("hood", "seam", hood.edge, 0.02);
  put("hood", "under", bonnet, { depth: 0.02, flip: true });

  // lamps that go up: only their cover, the box is in lights.js
  const pops = [];
  if (c.popup) {
    const p = c.popup;
    const f = box(p.d - p.l / 2, p.d + p.l / 2, p.z - p.w / 2, p.z + p.w / 2, 0.02);
    const F = (x, y, z, row) => (row < 1.2 ? 1 : f(L / 2 - x, z));
    const lidP = takePanel(front, F, "popup", 0.06);
    front = lidP.rest;
    put("pop", "paint", lidP.panel);
    rim("pop", "paint", lidP.edge, 0.03);
    pops.push(p);
    const xh = X(p.d + p.l / 2);
    const y = skin.heightAt(xh, p.z) - 0.01;
    for (const [side, sign] of [["R", 1], ["L", -1]]) hinges["pop" + side] = { at: [xh, y, sign * p.z], axis: [0, 0, 1], open: 0.62 };
  }

  // the inside of the cabin
  const lining = (list) => {
    const cabin = skin.cut(list, (x, y, z, row) => Math.max(x - (xCowl - 0.1), xBackB + 0.02 - x, (2 - row) * 0.2), "cabin");
    put("body", "headliner", cabin.inside, { depth: 0.022, flip: true });
  };

  /* ---------- Roof, with the sunroof (quemacocos) ---------- */

  if (!c.open) {
    const a = xHead - 0.02;
    const e = xBackT + 0.03;
    const mid = (a + e) / 2;
    const len = a - e;
    const wide = skin.roofAt(mid);
    const kinds = {
      sunroof: [[box(mid - 0.02, a - 0.1, -1, Math.min(0.4, wide - 0.17), 0.04)], "roofGlass"],
      pano: [[box(e + 0.06, a - 0.06, -1, wide - 0.13, 0.05)], "roofGlass"],
      ttop: [[box(Math.max(e + 0.1, mid - 0.32), a - 0.05, 0.07, wide - 0.045, 0.04)], "roofGlass"],
    };
    const kind = kinds[b.roof];
    if (kind) {
      const f = (x, y, z, row) => (row < 3.2 || len < 0.25 ? 1 : kind[0][0](x, z));
      const hole = skin.cut(middle, f, b.roof);
      middle = hole.outside;
      rim("body", "seam", hole.edge, 0.035, { hole: true });
      const pane = skin.cut(hole.inside, (...p) => f(...p) + 0.012, "pane");
      put("body", "seam", pane.outside, { depth: 0.004 });
      const group = b.roof === "ttop" ? "ttop" : "slide";
      MOVES.slide = 1;
      put(group, kind[1], pane.inside, { depth: 0.002 });
      rim(group, "seam", pane.edge, 0.015);
      const y = skin.top(L / 2 - mid);
      if (group === "slide") hinges.slide = { at: [mid, y, 0], move: b.roof === "pano" ? [-len * 0.42, 0.045, 0] : [-0.3, 0.035, 0], axis: [0, 0, 1], open: 0.03 };
      else for (const [side, sign] of [["R", 1], ["L", -1]]) hinges["ttop" + side] = { at: [mid, y, sign * 0.07], axis: [1, 0, 0], open: -sign * 0.9, move: [0, 0.05, 0] };
    }
    const roof = skin.cut(middle, (x, y, z, row) => (row < 2.9 ? 1 : softMaxAll(0.02, x - (xHead + 0.0), xBackT - x, z - (skin.roofAt(x) - 0.035))), "roof");
    middle = roof.outside;
    put("body", "roof", roof.inside);
    lining(roof.inside);
  }

  /* ---------- What the bumpers change ---------- */

  const kit = KITS_F[b.front];
  for (const i of kit?.low ? kit.low(c) : c.low ?? []) front = intake(front, i, "intake");
  for (const [s, y, r] of c.fog ?? []) {
    if (kit?.low) continue;
    front = recess("body", front, frontShape({ c: [s, y, r] }), "fog" + [s, y, r], { depth: 0.02, material: "housing" });
    lampAt("fog", s, y, r * 0.8, { depth: 0.02 });
  }
  for (const p of c.panelF ?? []) front = recess("body", front, frontShape(p), "panel" + JSON.stringify(p), { depth: p.depth ?? 0.002, material: p.m ?? "gloss", edge: "black" });

  const kitR = KITS_R[b.rear];
  for (const i of kitR?.low ? kitR.low(c) : c.lowR ?? []) {
    back = recess("body", back, backShape(i), "low" + JSON.stringify(i), { depth: i.depth ?? 0.03, material: i.m ?? "black", edge: "black" });
  }

  /* ---------- Lines between the panels that do not open ---------- */

  const bf = c.bumperF ?? 0.5;
  const br = c.bumperR ?? 0.55;
  const archTop = skin.R + skin.archF;
  front = seamLine("body", front, (x, y, z, row) =>
    row > 1.4 || x < skin.xF || y > bf + 0.02 || y > archTop ? 1 : Math.abs(x - (skin.xF + skin.archF * 0.78)) < 0.12 && z > 0.5 ? x - (skin.xF + skin.archF * 0.8 + (y - 0.4) * 0.35) : 1, "bumper");
  back = seamLine("body", back, (x, y, z, row) =>
    row > 1.4 || x > skin.xR || z < 0.5 || y > br + 0.02 ? 1 : Math.abs(x - (skin.xR - skin.archR * 0.8)) < 0.14 ? x - (skin.xR - skin.archR * 0.84 - (y - 0.4) * 0.3) : 1, "bumper");
  if (c.bumperLine !== false) {
    back = seamLine("body", back, (x, y, z, row, s) => (row > 1.6 || x > skin.xR - skin.archR * 0.92 ? 1 : y - br), "line");
  }

  for (const list of [front, middle, back]) {
    put("body", "paint", list);
    // the back of the metal, dark, to not see through the car
    const behind = skin.cut(list, (x, y, z, row) => (row > 2 && x < xCowl && x > xBackB ? 1 : -1), "behind");
    put("body", "under", behind.inside, { depth: 0.02, flip: true });
    if (!c.open) lining(list);
  }

  return { hinges, lamps, doors, pops, xCowl, xHead, xBackT, xBackB, xLid };
};

/* ---------- Under the car ---------- */

const buildFloor = (skin, c, b, info, bins) => {
  const R = skin.rows;
  const floor = bins.soup("body", "under2");
  let prev = null;
  for (let i = 0; i < skin.columns; i += 4) {
    const q = i * R * STRIDE;
    const x = skin.v[q];
    const near = Math.min(Math.abs(x - skin.xF) - skin.archF, Math.abs(x - skin.xR) - skin.archR);
    const z = Math.min(skin.v[q + 2], near < 0.02 ? 0.52 : 9) - 0.01;
    const y = skin.v[q + 1] + 0.015;
    const now = floor.p.length / 3;
    for (const zz of [z, -z]) {
      floor.p.push(x, y, zz);
      floor.n.push(0, -1, 0);
      floor.u.push(0, 0);
    }
    if (prev !== null) floor.i.push(prev, now, prev + 1, now, now + 1, prev + 1);
    prev = now;
  }
  for (const [x, r] of [[skin.xF, skin.archF], [skin.xR, skin.archR]]) {
    const tub = new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.3, 40, 1, true, -0.3, Math.PI + 0.6);
    const place = new THREE.Matrix4().makeRotationX(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationZ(0));
    const z = skin.halfAt(x) - 0.14;
    const m = new THREE.Matrix4().makeTranslation(x, skin.R, z).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
    bins.both("body", "under2", tub, m);
    const disc = new THREE.CircleGeometry(r + 0.012, 32, -0.3, Math.PI + 0.6);
    bins.both("body", "under2", disc, new THREE.Matrix4().makeTranslation(x, skin.R, z - 0.15));
  }
};
