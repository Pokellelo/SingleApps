// The cleaning of the bulbs at the stream, see stream.js for the place: a basket
// of dirty bulbs, one of clean bulbs, and the bulb that is being cleaned on a flat
// stone in the middle. Water comes first; then the roots and the peel, in any order.

const DIRTY_WORDS = {
  dirt: ["A bit of dirt", "Dirty", "Very muddy"],
  roots: ["few roots", "many roots", "wild roots"],
  peel: ["thin peel", "two layers of peel", "three layers of peel"],
};
const WATER_REACH = 0.4; // compared to the radius of the bulb, like all below
const WATER_POWER = 1.7; // part of a clod that goes away in a second
const CUT_REACH = 0.06;
const PULL_LENGTH = 0.55; // to take off a piece of peel
const TILT = -0.13;
const KEY_SPEED = [1.1, 3.4]; // in a second: at first, to be exact, and after a while
const WORK_SPEED = 1.7; // while space is down

const washStepsD = document.getElementById("washSteps");
const gardenB = document.getElementById("btn-garden");
const dirtyD = document.getElementById("dirty");
const cleanD = document.getElementById("clean");

// { cm, seed, dirt, roots, peel, washed, cut, peeled, find, found }. dirt, roots
// and peel go from 0 to 2, cut and peeled are the numbers of the parts that are
// done, and find is what it hides, see finds.js
let dirtyBulbs = [];

const table = {
  bulb: null, // the one in the middle, it is also the first of dirtyBulbs
  parts: null, // its clods, roots and pieces of peel, see partsOf()
  enter: 1, // 0 in the basket, 1 in the middle
  leaving: null, // { cm, age, solo, twin }, flying to the clean basket. twin is a cm
  loose: [], // roots and peel that were taken off
  drops: [],
  pointer: null, // [x, y] on the screen
  tool: null, // water, scissors or hand, while the pointer is down
  pull: null, // { piece, from } of the peel that is being pulled
  byKeys: false, // the tool is moved with the arrows, not with the mouse
  held: 0, // seconds that the arrows have been down
  down: false, // the button of the mouse, the finger or space
  shake: 0, // the bulb moves a little with each part that comes off
  shine: 0, // 1 to 0, a light that goes over it when a step is done
  bump: 0, // 1 to 0, the clean basket when a bulb falls in it
  snip: 0,
};

const makeDirty = (cm) => {
  // some have more of one thing than others
  const level = () => {
    const roll = Math.random();
    return roll < 0.42 ? 0 : roll < 0.78 ? 1 : 2;
  };
  return { cm, seed: Math.random(), dirt: level(), roots: level(), peel: level(), washed: false, cut: [], peeled: [], find: hideFind(cm), found: false };
};

/* ---------- The parts of a bulb ---------- */

// In the coordinates of the bulb: 1 is its radius, y goes down to the roots
const BULB_BOTTOM = 0.86;
const BULB_TOP = -1.3;

// The profile of the garden with a smooth curve through its corners, because
// here it is seen from very near: [radius, height] from the roots to the tip
const SMOOTH_PROFILE = FULL_BULB_PROFILE.flatMap((b, i, all) => {
  const c = all[i + 1];
  if (!c) return [b];
  const a = all[i - 1] || b, d = all[i + 2] || c;
  const curve = (t, q) =>
    0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
  return [0, 0.25, 0.5, 0.75].map((t) => [curve(t, 0), curve(t, 1)]);
});

const widthAt = (y) => {
  const h = -y;
  const i = SMOOTH_PROFILE.findIndex(([, top]) => top >= h);
  if (i < 1) return SMOOTH_PROFILE[i ? SMOOTH_PROFILE.length - 1 : 0][0];
  const [r0, h0] = SMOOTH_PROFILE[i - 1], [r1, h1] = SMOOTH_PROFILE[i];
  return lerp(r0, r1, (h - h0) / (h1 - h0));
};

const partsOf = (bulb) => {
  const { seed } = bulb;
  const clods = [];
  for (let i = 0; i < 7 + bulb.dirt * 8; i++) {
    const y = lerp(-0.75, 0.8, rand(seed, i + 10));
    const x = Math.sin(lerp(-1.2, 1.2, rand(seed, i + 50))) * widthAt(y);
    clods.push({ x, y, size: 0.13 + 0.17 * rand(seed, i + 90), turn: rand(seed, i + 130) * TAU, left: bulb.washed ? 0 : 1 });
  }
  if (bulb.find === "worm" && !bulb.found) {
    // under a big one, near the front
    const hiding = clods.reduce((a, c) => (c.size - Math.abs(c.x) * 0.1 > a.size - Math.abs(a.x) * 0.1 ? c : a));
    hiding.worm = hiding.turn;
  }

  const roots = [];
  const count = 6 + bulb.roots * 6;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count - 0.5;
    const length = (0.45 + 0.2 * bulb.roots) * (0.7 + 0.6 * rand(seed, i + 170));
    let x = t * 0.75, y = BULB_BOTTOM - 0.06;
    let a = Math.PI / 2 - t * 2.3;
    if (bulb.find === "twin") [x, y, a] = twinRoot(t);
    const points = [[x, y]];
    for (let k = 0; k < 8; k++) {
      a = lerp(a + (rand(seed, i * 9 + k + 200) - 0.5) * 1.1, Math.PI / 2, 0.08);
      x += (Math.cos(a) * length) / 8;
      y += (Math.sin(a) * length) / 8;
      points.push([x, y]);
    }
    roots.push({ points, done: bulb.cut.includes(i) });
  }

  // each layer goes around in three pieces, the outer layers are the last ones
  const peel = [];
  for (let layer = 0; layer <= bulb.peel; layer++) {
    const edges = [-Math.PI / 2, -0.5, 0.5, Math.PI / 2].map((a, i) =>
      i % 3 ? a + (rand(seed, layer * 4 + i + 400) - 0.5) * 0.7 : a);
    for (let i = 0; i < 3; i++)
      peel.push({ layer, from: edges[i], to: edges[i + 1], id: layer * 3 + i, done: bulb.peeled.includes(layer * 3 + i) });
  }
  return { clods, roots, peel };
};

// How much of each step is done, 0 to 1
const progressOf = ({ clods, roots, peel }) => {
  const part = (list) => list.filter((p) => p.done).length / list.length;
  return { dirt: 1 - clods.reduce((sum, c) => sum + c.left, 0) / clods.length, roots: part(roots), peel: part(peel) };
};

/* ---------- Work ---------- */

// In the water basket all of them get washed
const soakBulbs = () => {
  if (!owns("tub")) return;
  let washed = 0;
  for (const bulb of dirtyBulbs) {
    if (!bulb.washed) washed++;
    bulb.washed = true;
  }
  if (!washed) return;
  const { baskets: [[x, y]], basket } = tableLayout();
  floatText(Math.max(x, 90), y - basket, `💧 ${washed} washed`);
  playSound("plop");
  save();
};

// The next one of the basket goes to the middle
const takeBulb = () => {
  table.bulb = dirtyBulbs[0] || null;
  // the worm had nowhere to hide in the water
  if (table.bulb && table.bulb.washed && table.bulb.find === "worm" && !table.bulb.found) freeWorm(table.bulb, tableLayout().baskets[0]);
  table.parts = table.bulb && partsOf(table.bulb);
  table.enter = 0;
  table.tool = table.pull = null;
};

const openTable = () => {
  table.leaving = table.pointer = null;
  table.byKeys = false;
  tableKeys.clear();
  table.loose = [];
  table.drops = [];
  worms = [];
  table.down = false;
  table.shake = table.shine = table.bump = 0;
  stopCombo();
  soakBulbs();
  takeBulb();
};

const isClean = () => {
  const { roots, peel } = table.parts;
  return table.bulb.washed && [...roots, ...peel].every((p) => p.done);
};

// One part of a step came off at a place of the bulb
const reward = (step, at, colors) => {
  const done = progressOf(table.parts)[step];
  const place = fromBulb(at);
  const word = addHit(done);
  addSparks(...place, 7, colors);
  table.shake = 1;
  const { middle, radius } = tableLayout();
  if (word) floatText(middle[0], middle[1] - radius * 1.45, word);
  if (done < 1 || isClean()) return; // a clean bulb has its own sound
  table.shine = 1;
  playSound("done");
};

const finishIfClean = () => {
  if (!isClean()) return;
  const { cm, find } = table.bulb;
  dirtyBulbs.shift();
  table.leaving = { cm, age: 0, solo: find === "solo", twin: find === "twin" ? cm * TWIN_SIZE : 0 };
  if (table.leaving.solo) soloBulbs.push(sizeOfCm(cm).id);
  if (table.leaving.twin) bulbBox[sizeOfCm(table.leaving.twin).id]++;
  const [x, y] = tableLayout().middle;
  const words = { solo: "solo garlic", twin: "twin bulbs, +2" }[find] || `${sizeOfCm(cm).name.toLowerCase()} bulb`;
  floatText(x, y - 60, `✨ Clean ${words}`);
  addSparks(x, y, 26, ["#fff6c8", "#ffffff", "#ffd86b"], true);
  playSound("clean");
  takeBulb();
  save();
};

const pourAt = ([x, y], seconds) => {
  const { clods } = table.parts;
  let left = 0;
  for (const c of clods) {
    if (!c.left) continue;
    const far = Math.hypot(c.x - x, c.y - y) / (WATER_REACH * (1 + 0.3 * comboPace()) + c.size * 0.5);
    if (far < 1) c.left -= seconds * WATER_POWER * comboSpeed() * handSpeed() * (1.2 - 0.6 * far);
    if (c.left < 0.12) {
      c.left = 0;
      playSound("plop");
      reward("dirt", [c.x, c.y], ["#4a2f1c", "#6b4830", "#9fd8f2"]);
      if (c.worm !== undefined) freeWorm(table.bulb, fromBulb([c.x, c.y]));
    }
    left += c.left;
  }
  if (left > 0 || table.bulb.washed) return;
  table.bulb.washed = true;
  const [mx, my] = tableLayout().middle;
  floatText(mx, my - 40, "Washed! 💧");
  save();
};

const cutRoot = (i) => {
  const root = table.parts.roots[i];
  root.done = true;
  table.bulb.cut.push(i);
  table.loose.push({ root, x: 0, y: 0, vx: (Math.random() - 0.5) * 0.5, vy: 0.5, turn: 0, spin: Math.random() - 0.5, age: 0 });
  reward("roots", root.points[1], ["#f6e8c0", "#d9bf8a"]);
};

const near = ([x, y], [x0, y0], [x1, y1]) => distanceToLine(x, y, [x0, y0], [x1, y1]) < CUT_REACH * (owns("scissors") ? 2.2 : 1) * comboSpeed();
const crosses = (a, b, c, d) => {
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};
// All the roots that a move of the scissors goes through. The root cutter only
// needs to be there
const cutAlong = (from, to) => {
  let any = false;
  const all = owns("cutter");
  table.parts.roots.forEach((root, i) => {
    if (root.done) return;
    for (let k = 1; k < root.points.length; k++) {
      const c = root.points[k - 1], d = root.points[k];
      if (!all && !near(to, c, d) && !crosses(from, to, c, d)) continue;
      cutRoot(i);
      any = true;
      return;
    }
  });
  if (any) {
    playSound("snip");
    table.snip = 1;
    finishIfClean();
  }
};

const isOnBulb = ([x, y]) => y > BULB_TOP && y < BULB_BOTTOM + 0.05 && Math.abs(x) < widthAt(y) * 1.12 + 0.04;
// The outer piece that is there
const peelAt = ([x, y]) => {
  const a = Math.asin(clamp(x / widthAt(y), -0.999, 0.999));
  return table.parts.peel.findLast((p) => !p.done && a >= p.from && a <= p.to);
};

const takePeel = (piece, [dx, dy]) => {
  piece.done = true;
  table.bulb.peeled.push(piece.id);
  const l = Math.hypot(dx, dy) || 1;
  table.loose.push({ piece, x: dx, y: dy, vx: (dx / l) * 3.2, vy: (dy / l) * 3.2, turn: dx * 0.5, spin: dx > 0 ? 2 : -2, age: 0 });
  playSound("rip");
  reward("peel", [Math.sin((piece.from + piece.to) / 2) * 0.9, 0], ["#e8bd84", "#b98149", "#fff0cc"]);
  // under the last layer
  const { bulb } = table;
  if (!piece.layer && !bulb.found && (bulb.find === "twin" || bulb.find === "solo")) showFind(bulb);
  finishIfClean();
};

/* ---------- Pointer and keys ---------- */

// From the screen to the bulb
const onBulb = ([x, y]) => {
  const { middle, radius } = tableLayout();
  const dx = (x - middle[0]) / radius, dy = (y - middle[1]) / radius;
  const c = Math.cos(-TILT), s = Math.sin(-TILT);
  return [dx * c - dy * s, dx * s + dy * c];
};

// and back
const fromBulb = ([x, y]) => {
  const { middle, radius } = tableLayout();
  const c = Math.cos(TILT), s = Math.sin(TILT);
  return [middle[0] + (x * c - y * s) * radius, middle[1] + (x * s + y * c) * radius];
};

const toolAt = (at) => {
  if (!table.bulb || table.enter < 1) return null;
  if (!table.bulb.washed) return "water";
  const { roots, peel } = table.parts;
  const hasPeel = peel.some((p) => !p.done), hasRoots = roots.some((r) => !r.done);
  if (hasRoots && owns("cutter")) return "scissors"; // everywhere, the first click is for the roots
  if (isOnBulb(at) && hasPeel && at[1] < BULB_BOTTOM - 0.05) return "hand";
  return hasRoots ? "scissors" : hasPeel ? "hand" : null;
};

const tableDown = (point) => {
  startSound();
  table.down = true;
  table.pointer = point;
  const { baskets, basket } = tableLayout();
  const [x, y] = baskets[0];
  if (Math.hypot(point[0] - x, point[1] - y) < basket && dirtyBulbs.length > 1) {
    dirtyBulbs.push(dirtyBulbs.shift()); // another one, this one waits
    takeBulb();
    return;
  }
  if (table.bulb && isBasketFull()) {
    const [cx, cy] = baskets[1];
    floatText(cx, cy - basket, "🧺 It is full");
    return;
  }
  const at = onBulb(point);
  table.tool = toolAt(at);
  if (table.tool === "scissors") {
    table.snip = 1;
    cutAlong(at, at);
  }
  const piece = table.tool === "hand" && isOnBulb(at) && peelAt(at);
  if (piece) table.pull = { piece, from: at, move: [0, 0], heard: 0 };
};

const tableMove = (point) => {
  const old = table.pointer || point;
  table.pointer = point;
  const at = onBulb(point);
  if (table.tool === "scissors") cutAlong(onBulb(old), at);
  if (table.pull) {
    const { piece, from } = table.pull;
    table.pull.move = minus([...at, 0], [...from, 0]);
    const far = Math.hypot(...table.pull.move) / ((PULL_LENGTH * (owns("gloves") ? 0.5 : 1)) / (comboSpeed() * handSpeed()));
    if (Math.abs(far - table.pull.heard) > 0.12) {
      table.pull.heard = far;
      playSound("crackle", Math.min(1, far));
    }
    if (far > 1) {
      const { move } = table.pull;
      table.pull = null;
      takePeel(piece, move);
    }
  }
};

const tableUp = (isTouch) => {
  table.tool = table.pull = null;
  table.down = false;
  if (isTouch) table.pointer = null;
};

// The keys are a second mouse: the arrows move it and space is its button
const tableKeys = new Set();

const useKeys = () => {
  if (!table.byKeys) canvas.style.cursor = "none"; // the tool is drawn instead
  table.byKeys = true;
  table.pointer ||= tableLayout().middle;
};

window.addEventListener("keydown", (e) => {
  if (view !== "clean" || e.ctrlKey || e.altKey || e.metaKey) return;
  const press = e.code === "Space" || e.code === "Enter";
  const way = KEY_WAYS[e.code];
  if (press ? e.target.closest("button, a") : !way || way[2]) return;
  e.preventDefault();
  if (e.repeat) return;
  useKeys();
  if (press) tableDown(table.pointer);
  else {
    tableKeys.add(e.code);
    canvas.focus(); // so that space does not press the last button again
  }
});
window.addEventListener("keyup", (e) => {
  tableKeys.delete(e.code);
  if (table.byKeys && (e.code === "Space" || e.code === "Enter")) tableUp();
});
window.addEventListener("blur", () => {
  tableKeys.clear();
  if (table.byKeys) tableUp();
});

const moveByKeys = (dt) => {
  let dx = 0, dy = 0;
  for (const code of tableKeys) {
    dx += KEY_WAYS[code][1];
    dy -= KEY_WAYS[code][0];
  }
  if (!dx && !dy) {
    table.held = 0;
    return;
  }
  table.held += dt;
  const { cx, cy, width, height, radius } = tableLayout();
  const speed = table.tool ? WORK_SPEED * (1 + 0.5 * comboPace()) : lerp(...KEY_SPEED, ramp(table.held, 0.15, 0.8));
  const step = (speed * radius * dt) / Math.hypot(dx, dy);
  const [x, y] = table.pointer;
  tableMove([
    clamp(x + dx * step, cx - width * 0.48, cx + width * 0.48),
    clamp(y + dy * step, cy - height * 0.5, cy + height * 0.5),
  ]);
};

/* ---------- Time ---------- */

const updateTable = (dt) => {
  const fast = dt * comboSpeed() * handSpeed();
  table.enter = Math.min(1, table.enter + fast / (table.leaving ? 1.1 : 0.5));
  table.snip = Math.max(0, table.snip - dt * 5);
  table.shake = Math.max(0, table.shake - dt * 3.5);
  table.shine = Math.max(0, table.shine - dt * 1.6);
  table.bump = Math.max(0, table.bump - dt * 3);
  if (table.leaving && (table.leaving.age += fast) > 1) {
    table.leaving = null;
    table.bump = 1;
    playSound("basket");
  }
  moveByKeys(dt);
  // still held when the next bulb comes: the water goes on
  if (table.down && !table.tool && table.enter === 1 && table.bulb && !table.bulb.washed && !isBasketFull()) table.tool = "water";
  let working = table.pull !== null || (table.bulb !== null && table.enter < 1);
  let water = "";

  if (table.tool === "water" && table.pointer && table.bulb) {
    const at = onBulb(table.pointer);
    const muddy = table.parts.clods.some((c) => c.left && Math.hypot(c.x - at[0], c.y - at[1]) < WATER_REACH);
    working ||= muddy;
    water = muddy ? "dirt" : "clean";
    pourAt(at, dt);
    const place = tableLayout(), { radius } = place;
    if (muddy && Math.random() < dt * 9) addMud(place);
    for (let i = 0; i < 4 && table.drops.length < 220; i++) {
      const splash = i > 1; // the others are still falling from the can
      table.drops.push({
        x: table.pointer[0] + (Math.random() - 0.5) * radius * 0.5,
        y: table.pointer[1] - (splash ? 0 : 55) + (Math.random() - 0.5) * 20,
        vx: splash ? (Math.random() - 0.5) * 240 : 0,
        vy: splash ? 20 + Math.random() * 160 : 380,
        age: 0,
        life: splash ? 0.45 : 0.14,
        mud: splash && muddy,
      });
    }
  }
  // it comes out of the water basket
  if (owns("tub") && table.bulb && table.enter > 0.02 && table.enter < 1 && table.drops.length < 220) {
    const { baskets: [[bx, by]], middle: [mx, my], radius } = tableLayout(), come = ramp(table.enter, table.leaving ? 0.5 : 0, 1);
    if (come > 0) table.drops.push({ x: lerp(bx, mx, come) + (Math.random() - 0.5) * radius * come, y: lerp(by, my, come) + radius * 0.5 * come, vx: (Math.random() - 0.5) * 30, vy: 170, age: 0, life: 0.35 });
  }
  setWater(water);
  updateCombo(dt, working);
  updateWorms(dt);
  for (const d of table.drops) {
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
  }
  table.drops = table.drops.filter((d) => d.age < d.life);
  for (const l of table.loose) {
    l.age += dt;
    l.x += l.vx * dt;
    l.y += l.vy * dt;
    l.turn += l.spin * dt;
    if (l.piece && l.age > FALL_SECONDS && !l.down) {
      l.down = true;
      l.floats = floatPeel(l);
    }
  }
  table.loose = table.loose.filter((l) => l.age < 0.9 && !l.floats);
  updateStream(dt);
};

// The peel that falls in the stream goes away with the water
const FALL_SECONDS = 0.6;
const floatPeel = ({ piece, x, y, turn }) => {
  const place = tableLayout(), { middle: [mx, my], radius } = place;
  const middle = Math.sin((piece.from + piece.to) / 2) * 0.8, a = TILT + turn; // of the piece
  return letFloat(place, mx + (x + Math.cos(a) * middle) * radius, my + (y + Math.sin(a) * middle) * radius, { item: piece, radius, turn: a, middle });
};

/* ---------- Drawing ---------- */

// Places in px, between the panels
const tableLayout = () => {
  const low = viewH <= 500; // a phone held sideways has the panels at the left
  const left = low ? 262 : 0;
  const top = low ? 8 : 132;
  const bottom = viewH - (low ? 8 : 176);
  const width = viewW - left;
  const height = Math.max(160, bottom - top);
  const cx = left + width / 2;
  const wide = width > height * 1.15;
  const basket = wide ? Math.min(width * 0.13, height * 0.27, 130) : Math.min(width * 0.17, height * 0.15);
  const side = wide ? Math.min(width * 0.35, 520) : width * 0.27;
  const unitSize = wide ? Math.min(height * 0.27, width * 0.12) : Math.min(width * 0.25, height * 0.2);
  const cm = table.bulb ? table.bulb.cm : 6;
  const signSize = wide && !low ? Math.min(1.3, width / 900) : 1;
  const px = Math.min(width * 0.96, 1300) / 2 - 56 * signSize;
  // the corners at the sides of the panel are free
  const py = wide && !low ? viewH - 58 * signSize : top + height - 42;
  const by = wide ? top + height * (low ? 0.52 : 0.62) : py - 34 - basket * 1.3;
  const my = wide ? top + height * 0.46 : top + height * 0.31;
  const slab = { x: cx, y: my + unitSize * 0.14, rx: unitSize * 1.65, ry: unitSize * 1.32, tall: unitSize * 0.2 };
  return {
    signSize,
    signs: [[cx - px, py], [cx + px, py]],
    cx, cy: top + height / 2, width, height, basket,
    baskets: [[cx - side, by], [cx + side, by]],
    middle: [cx, my],
    unitSize,
    radius: unitSize * bulbScale(cm),
    // the stream: its far side, the near one at the baskets and at the flat stone
    u: unitSize * 0.62, // one unit of the farm
    slab,
    far: low ? 26 : wide ? viewH * 0.105 : top - 8,
    shore: by - basket * 0.5,
    cove: slab.y + slab.ry * 0.55,
    coveEnds: [slab.rx * 0.9, Math.max(slab.rx * 0.9 + 40, side - basket * 0.3)],
  };
};
// Small ones are not too small to work on them
const bulbScale = (cm) => lerp(0.68, 1.05, clamp((cm - 2.8) / 4.9));

const traceBulb = (from = -Math.PI / 2, to = Math.PI / 2, grow = 1, rough = null) => {
  const wave = (k, edge) => (rough === null ? 0 : (rand(rough, k + edge * 40) - 0.5) * 0.09);
  const last = SMOOTH_PROFILE.length - 1;
  ctx.beginPath();
  for (let k = 0; k <= last; k++) {
    const [r, h] = SMOOTH_PROFILE[k];
    ctx.lineTo(Math.sin(from + (Math.abs(from) < 1.5 ? wave(k, 0) : 0)) * r * grow, -h * grow);
  }
  for (let k = last; k >= 0; k--) {
    const [r, h] = SMOOTH_PROFILE[k];
    ctx.lineTo(Math.sin(to + (Math.abs(to) < 1.5 ? wave(k, 1) : 0)) * r * grow, -h * grow);
  }
  ctx.closePath();
};

// Round, with the light from the left
const roundColor = (light, dark) => {
  const g = ctx.createLinearGradient(-1.05, -0.3, 1.05, 0.3);
  g.addColorStop(0, css(mix(light, dark, 0.35)));
  g.addColorStop(0.3, css(light));
  g.addColorStop(1, css(dark));
  return g;
};

const drawVeins = (from, to, count, color, grow = 1) => {
  ctx.beginPath();
  for (let i = 1; i < count; i++) {
    const a = lerp(from, to, i / count);
    SMOOTH_PROFILE.forEach(([r, h], k) => {
      const x = Math.sin(a) * r * grow, y = -h * grow;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.013;
  ctx.stroke();
};

const PEEL_COLORS = [[[214, 164, 104], [142, 92, 50]], [[180, 128, 78], [112, 70, 40]], [[146, 104, 68], [84, 54, 34]]];
const drawPeelPiece = ({ layer, from, to, id }, seed) => {
  const grow = 1.025 + layer * 0.03;
  traceBulb(from, to, grow, seed + id * 0.37);
  ctx.fillStyle = roundColor(...PEEL_COLORS[layer]);
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 34, 16, 0.55)";
  ctx.lineWidth = 0.018;
  ctx.stroke();
  drawVeins(from, to, 5, "rgba(70, 40, 20, 0.35)", grow);
  // old stains that do not go away with water
  for (let i = 0; i < 4; i++) {
    const y = lerp(-0.7, 0.6, rand(seed, id * 9 + i + 500));
    const a = lerp(from, to, 0.2 + 0.6 * rand(seed, id * 9 + i + 700));
    oval(ctx, Math.sin(a) * widthAt(y), y, 0.09 * Math.cos(a) + 0.02, 0.07 + 0.08 * rand(seed, id + i + 800), "rgba(48, 32, 20, 0.28)", a);
  }
};

const traceRoot = (points) => {
  ctx.beginPath();
  points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};
const drawRoot = (points, dirty) => {
  ctx.lineCap = ctx.lineJoin = "round";
  traceRoot(points);
  ctx.strokeStyle = "rgba(70, 44, 22, 0.8)";
  ctx.lineWidth = 0.05;
  ctx.stroke();
  ctx.strokeStyle = css(mix([238, 222, 184], [130, 92, 58], dirty));
  ctx.lineWidth = 0.03;
  ctx.stroke();
};

// [x, y, radius, color]: the shadow, the lump and its light
const CLOD_SHAPE = [
  [0.04, 0.05, 1, "#24150b"], [0, 0, 0.95, "#4a2f1c"], [0.45, 0.3, 0.6, "#4a2f1c"], [-0.5, 0.25, 0.55, "#543622"], [-0.15, -0.2, 0.45, "#6b4830"],
];
// With edge it is only a bigger shape in that color, to go under
const drawClod = ({ x, y, size, turn, left }, edge = null) => {
  if (!left) return;
  const s = size * (0.55 + 0.45 * left);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.globalAlpha = Math.min(1, 0.35 + left);
  const more = edge ? 0.022 : 0;
  for (const [dx, dy, r, color] of CLOD_SHAPE) oval(ctx, dx * s, dy * s, r * s + more, r * s * 0.8 + more, edge || color);
  ctx.restore();
};

// The skin that is under the dirty peel
const drawCleanBulb = () => {
  traceBulb();
  ctx.fillStyle = roundColor([255, 246, 222], [204, 164, 116]);
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 84, 48, 0.6)";
  ctx.lineWidth = 0.02;
  ctx.stroke();
  drawVeins(-Math.PI / 2, Math.PI / 2, 9, "rgba(160, 112, 70, 0.32)");
  oval(ctx, -0.42, -0.18, 0.1, 0.3, "rgba(255, 255, 255, 0.6)", 0.2);
  // where the roots were
  oval(ctx, 0, BULB_BOTTOM - 0.04, 0.32, 0.07, "#b98d5c");
};

// A light edge around what can be done now
const drawEdges = ({ peel }, { washed }, light) => {
  if (!washed || table.enter < 1) return;
  // only the piece that the hand would take, or all of them without a pointer
  const at = table.pointer && onBulb(table.pointer);
  const over = at && !table.tool && isOnBulb(at) && toolAt(at) === "hand" && peelAt(at);
  if (over) traceBulb(over.from, over.to, 1.035 + over.layer * 0.03, table.bulb.seed + over.id * 0.37);
  else {
    const left = peel.filter((p) => !p.done);
    if (!left.length) return;
    traceBulb(Math.min(...left.map((p) => p.from)), Math.max(...left.map((p) => p.to)), 1.035 + left.at(-1).layer * 0.03);
  }
  ctx.strokeStyle = light;
  ctx.lineWidth = over ? 0.035 : 0.022;
  ctx.stroke();
};

// Under the parts, so that only the edge can be seen
const drawEdgesUnder = ({ clods, roots }, { washed }, light) => {
  if (table.enter < 1) return;
  if (washed) {
    ctx.beginPath();
    for (const { points, done } of roots)
      if (!done) points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = light;
    ctx.lineWidth = 0.085;
    ctx.stroke();
  } else {
    for (const clod of clods) drawClod(clod, light);
  }
};

const drawShine = () => {
  if (!table.shine) return;
  ctx.save();
  traceBulb(-Math.PI / 2, Math.PI / 2, 1.05);
  ctx.clip();
  ctx.transform(1, 0, -0.35, 1, lerp(1.7, -1.7, table.shine), 0);
  const light = ctx.createLinearGradient(-0.4, 0, 0.4, 0);
  light.addColorStop(0, "rgba(255, 255, 255, 0)");
  light.addColorStop(0.5, "rgba(255, 255, 240, 0.75)");
  light.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(-0.4, -2, 0.8, 4);
  ctx.restore();
};

const drawWorkBulb = ({ middle: [x, y], radius, baskets }, time) => {
  const { bulb, parts, pull } = table;
  if (!bulb) return;
  const come = ramp(table.enter, table.leaving ? 0.5 : 0, 1);
  if (come <= 0) return;
  const { dirt } = progressOf(parts);
  ctx.save();
  ctx.translate(lerp(baskets[0][0], x, come), lerp(baskets[0][1], y, come));
  const size = radius * lerp(0.25, 1, come);
  const shake = calm.matches ? 0 : table.shake ** 2 * Math.sin(table.shake * 16) * 0.035;
  ctx.scale(size * (1 + shake), size * (1 - shake));
  ctx.rotate(TILT);
  oval(ctx, 0.12, 0.12, 1.12, 1, "rgba(24, 24, 18, 0.32)");
  if (dirt > 0) oval(ctx, 0.05, 0.2, 1.45 * dirt, 1.25 * dirt, `rgba(38, 48, 50, ${0.2 * dirt})`); // wet stone

  // the dirt over a worm shakes now and then
  const hiding = calm.matches ? null : parts.clods.find((c) => c.worm !== undefined);
  if (hiding) hiding.turn = hiding.worm + (Math.sin(time * 1.8) > 0.4 ? 0.16 * Math.sin(time * 24) : 0);

  const light = `rgba(255, 250, 214, ${0.62 + 0.2 * Math.sin(time * 4)})`;
  if (bulb.washed) drawEdgesUnder(parts, bulb, light);
  for (const root of parts.roots) drawRoot(root.done ? root.points.slice(0, 2) : root.points, 1 - dirt);
  drawInside(bulb);
  for (const piece of parts.peel) if (!piece.done && (!pull || pull.piece !== piece)) drawPeelPiece(piece, bulb.seed);
  if (!bulb.washed) drawEdgesUnder(parts, bulb, light);
  for (const clod of parts.clods) drawClod(clod);
  drawEdges(parts, bulb, light);
  if (dirt > 0.3 && !parts.peel.every((p) => p.done)) {
    // small drops that stay on the wet peel
    for (let i = 0; i < 12; i++) {
      const dy = lerp(-0.6, 0.6, rand(bulb.seed, i + 900));
      oval(ctx, (rand(bulb.seed, i + 930) - 0.5) * 1.6 * widthAt(dy), dy, 0.018, 0.026, `rgba(225, 244, 255, ${0.8 * dirt})`);
    }
  }
  if (pull) {
    ctx.save();
    const [dx, dy] = pull.move;
    ctx.translate(dx * 0.8, dy * 0.8);
    ctx.rotate(dx * 0.35);
    drawPeelPiece(pull.piece, bulb.seed);
    ctx.restore();
  }
  drawShine();
  ctx.restore();
};

const drawLoose = ({ middle: [x, y], radius }) => {
  for (const l of table.loose) {
    ctx.save();
    ctx.translate(x + l.x * radius, y + l.y * radius);
    ctx.scale(radius, radius);
    ctx.rotate(TILT + l.turn);
    ctx.globalAlpha = 1 - ramp(l.age, FALL_SECONDS, 0.9);
    if (l.root) drawRoot(l.root.points.slice(1), 0);
    else drawPeelPiece(l.piece, 0.5);
    ctx.restore();
  }
};

const drawMiniBulb = (x, y, size, turn, bulb, solo) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(turn);
  if (solo) drawSolo();
  else if (!bulb) drawCleanBulb();
  else {
    for (let i = 0; i < 4 + bulb.roots * 2; i++) {
      const t = (i + 0.5) / (4 + bulb.roots * 2) - 0.5;
      drawRoot([[t * 0.5, 0.8], [t * 1.1, 1.1], [t * 1.3 + 0.08, 1.35 + bulb.roots * 0.12]], 1);
    }
    traceBulb();
    ctx.fillStyle = roundColor(...PEEL_COLORS[bulb.peel]);
    ctx.fill();
    ctx.strokeStyle = "rgba(40, 22, 10, 0.7)";
    ctx.lineWidth = 0.04;
    ctx.stroke();
    if (!bulb.washed)
      for (let i = 0; i < 4 + bulb.dirt * 3; i++) {
        const dy = lerp(-0.6, 0.6, rand(bulb.seed, i + 10));
        oval(ctx, (rand(bulb.seed, i + 50) - 0.5) * 1.6 * widthAt(dy), dy, 0.2, 0.16, "#3f2817");
      }
  }
  ctx.restore();
};

const IN_BASKET = 11; // the ones that are drawn
const cleanInBasket = () => {
  const left = { ...bulbBox };
  for (const { cm } of dirtyBulbs) left[sizeOfCm(cm).id]--;
  // still in the air
  const { cm: flying, twin, solo } = table.leaving || {};
  if (flying) left[sizeOfCm(flying).id]--;
  if (twin) left[sizeOfCm(twin).id]--;
  const list = [];
  // some of each size
  while (list.length < IN_BASKET && Object.values(left).some((n) => n > 0))
    for (const { id, from } of [...BULB_SIZES].reverse())
      if (left[id] > 0) {
        left[id]--;
        list.push({ cm: from + 0.7 });
      }
  // the solo ones are over the others
  const solos = soloBulbs.length - (solo ? 1 : 0);
  return list.slice(0, IN_BASKET).reverse().map((bulb, i, all) => (i >= all.length - solos ? { cm: 4, solo: true } : bulb));
};

// The mouse has its own hand, this one is for the keys
const drawHand = (x, y, closed) => {
  const long = closed ? 8 : 17, skin = owns("gloves") ? "#f2c43e" : "#ffe2c0";
  const lines = [[-9, -2, -11, -long + 3], [-3, -4, -3, -long - 3], [3, -4, 4, -long - 2], [9, -2, 11, -long + 3], [-9, 8, closed ? -13 : -19, closed ? 2 : -1]];
  ctx.save();
  ctx.translate(x, y + 8);
  ctx.lineCap = "round";
  // the wider dark one is the edge of the other
  for (const [grow, color] of [[3, "#4a2f1c"], [0, skin]]) {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 6 + grow;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of lines) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-12 - grow / 2, -6 - grow / 2, 24 + grow, 24 + grow, 9);
    ctx.fill();
  }
  ctx.restore();
};

const drawTool = () => {
  if (!table.pointer || (!table.bulb && !table.byKeys)) return;
  const [x, y] = table.pointer;
  const tool = table.tool || toolAt(onBulb(table.pointer));
  if (tool === "water") {
    const pour = table.tool === "water" ? 1 : 0;
    ctx.save();
    ctx.translate(x + 34, y - 74);
    ctx.rotate(pour ? -0.5 : -0.12);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = "#2f7f9e";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(-30, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(34, 2, 15, -1.3, 1.5);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = "#4aa8c9";
    ctx.beginPath();
    ctx.roundRect(-4, -16, 40, 38, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(3, -9, 6, 24);
    oval(ctx, -33, -10, 5, 10, "#7cc7e0", -0.95);
    ctx.restore();
  } else if (tool === "scissors") {
    const open = 0.16 + 0.34 * (table.tool ? table.snip : 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.7);
    ctx.lineCap = "round";
    if (owns("cutter")) ctx.scale(1.8, 1.8);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(22, 0);
      ctx.rotate(side * open);
      ctx.fillStyle = side > 0 ? "#dfe6ea" : "#b9c4cb";
      ctx.beginPath();
      ctx.moveTo(6, -4);
      ctx.lineTo(-30, side * -2);
      ctx.lineTo(6, 4);
      ctx.fill();
      ctx.strokeStyle = owns("cutter") ? "#46824e" : "#d8432f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (owns("cutter")) ctx.moveTo(6, 0), ctx.lineTo(40, side * 6);
      else ctx.ellipse(24, side * 5, 12, 8, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    oval(ctx, 22, 0, 2.5, 2.5, "#59636a");
    ctx.restore();
  } else if (table.byKeys) drawHand(x, y, table.tool === "hand");
};

const drawHalo = (x, y, r, color, alpha) => {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
  halo.addColorStop(0, `rgba(${color}, ${alpha})`);
  halo.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};

const drawTable = (time) => {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const place = tableLayout();
  drawStream(place);
  drawSigns(place);
  const waiting = dirtyBulbs.slice(1); // the first one is in the middle
  const inWater = owns("tub");
  drawBasket(place.baskets[0], place.basket, waiting.slice(0, IN_BASKET).map((bulb) => ({ cm: bulb.cm, bulb })), `${inWater ? "Washed" : "Dirty"} ${dirtyBulbs.length}`, inWater);
  const bump = calm.matches ? 0 : Math.sin(table.bump * Math.PI) * 0.07;
  drawBasket(place.baskets[1], place.basket * (1 + bump), cleanInBasket(), `Clean ${cleanTotal()} / ${basketNow().room}`);
  drawSeasonFall(viewH, time);
  if (rain.amount > 0.01) drawRainLines(viewH, time);
  drawDayTint(viewH, 0.45); // there is enough light to work at night

  drawWorkBulb(place, time);
  drawLoose(place);
  if (table.leaving) {
    const { cm, age, solo, twin } = table.leaving;
    const [x, y] = place.middle, [bx, by] = place.baskets[1];
    const fly = (cm, t, side) => {
      const size = place.unitSize * bulbScale(cm) * (side ? 0.75 : 1);
      const px = x + side * size * 0.8;
      if (side <= 0) drawHalo(x, y, size * 2, "255, 246, 190", 0.8 * (1 - t));
      drawMiniBulb(lerp(px, bx, t), lerp(y, by, t) - Math.sin(t * Math.PI) * 60, lerp(size, place.basket * 0.26, t), TILT + t * 2, null, solo);
    };
    fly(cm, ramp(age, 0.35, 1), twin ? -1 : 0);
    if (twin) fly(twin, ramp(age, 0.2, 0.85), 1);
  }
  drawWorms();
  for (const d of table.drops)
    oval(ctx, d.x, d.y, 3, d.vx ? 3 : 8, d.mud ? "rgba(96, 62, 36, 0.8)" : "rgba(130, 205, 245, 0.85)");
  drawSparks();
  drawCombo(place.middle[0] + place.radius * 1.2, place.middle[1] - place.radius * 1.05);
  drawTool();
};

/* ---------- Panel ---------- */

const washSteps = [["dirt", "💧 Water"], ["roots", "✂️ Roots"], ["peel", "🤏 Peel"]].map(([id, name]) => {
  const box = document.createElement("span");
  box.innerHTML = `<small>${name}</small><span><i></i></span>`;
  washStepsD.append(box);
  return { id, box, bar: box.querySelector("i") };
});

const updateTablePanel = () => {
  const open = view === "clean";
  setText(dirtyD, dirtyBulbs.length);
  setText(cleanD, bulbTotal() - dirtyBulbs.length);
  setHidden(gardenB, !open);
  setHidden(washStepsD, !open || !table.bulb);
  if (!open || !table.bulb) return;
  const progress = progressOf(table.parts);
  for (const { id, box, bar } of washSteps) {
    bar.style.width = progress[id] * 100 + "%";
    box.classList.toggle("done", progress[id] === 1);
    box.classList.toggle("locked", id !== "dirt" && !table.bulb.washed);
  }
};

const tableTitle = () => {
  if (!table.bulb) return ["All the bulbs are clean!", ""];
  const { cm, dirt, roots, washed, find, found } = table.bulb;
  const outer = table.parts.peel.findLast((p) => !p.done); // the layer that is seen
  const name = sizeOfCm(cm).name;
  return [
    `${found && find === "solo" ? "Solo garlic" : found && find === "twin" ? `Twin ${name.toLowerCase()} bulb` : `${name} bulb`} · ${cm.toFixed(1)} cm`,
    [washed ? "Washed" : DIRTY_WORDS.dirt[dirt], DIRTY_WORDS.roots[roots], outer ? DIRTY_WORDS.peel[outer.layer] : "no peel"].join(" · "),
  ];
};

const tableHint = () => {
  if (!table.bulb) return "Dig up more bulbs with the shovel";
  if (isBasketFull()) return basketHint();
  const { byKeys } = table;
  if (combo.count >= 5 && combo.count <= 10) return "Keep the rhythm, it makes you faster!";
  if (!table.bulb.washed) {
    if (byKeys) return "Hold Space and move the water with the arrows";
    return coarsePointer.matches ? "Hold and move the water over the dirt" : "Hold and move the water, or use arrows and Space";
  }
  const { roots, peel } = progressOf(table.parts);
  if (roots < 1 && owns("cutter")) return byKeys ? "Press Space to cut all the roots" : "Tap once to cut all the roots";
  if (roots < 1 && peel < 1) return "Now cut the roots and pull off the peel";
  if (roots < 1) return byKeys ? "Hold Space and go over the roots" : "Swipe over the roots to cut them";
  return byKeys ? "Hold Space on the peel and move away" : "Drag the peel away from the bulb";
};
