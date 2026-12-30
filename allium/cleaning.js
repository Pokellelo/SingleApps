// The cleaning table: a picnic blanket on the grass, seen from above, with a
// basket of dirty bulbs, one of clean bulbs, and the bulb that is being cleaned
// in the middle. Water comes first; then the roots and the peel, in any order.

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
  leaving: null, // { cm, age, gold, twin }, flying to the clean basket. twin is a cm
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
  return { cm, seed: Math.random(), dirt: level(), roots: level(), peel: level(), washed: false, cut: [], peeled: [], find: hideFind(), found: false };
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

// The next one of the basket goes to the middle
const takeBulb = () => {
  table.bulb = dirtyBulbs[0] || null;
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
  table.leaving = { cm, age: 0, gold: find === "gold", twin: find === "twin" ? cm * TWIN_SIZE : 0 };
  if (table.leaving.gold) goldBulbs.push(sizeOfCm(cm).id);
  if (table.leaving.twin) bulbBox[sizeOfCm(table.leaving.twin).id]++;
  const [x, y] = tableLayout().middle;
  const words = { gold: "golden bulb", twin: "twin bulbs, +2" }[find] || `${sizeOfCm(cm).name.toLowerCase()} bulb`;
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
    if (far < 1) c.left -= seconds * WATER_POWER * (owns("boiler") ? 2 : 1) * comboSpeed() * (1.2 - 0.6 * far);
    if (c.left < 0.12) {
      c.left = 0;
      playSound("plop");
      reward("dirt", [c.x, c.y], ["#4a2f1c", "#6b4830", "#9fd8f2"]);
      if (c.worm !== undefined) freeWorm(table.bulb, [c.x, c.y]);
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
// All the roots that a move of the scissors goes through
const cutAlong = (from, to) => {
  let any = false;
  table.parts.roots.forEach((root, i) => {
    if (root.done) return;
    for (let k = 1; k < root.points.length; k++) {
      const c = root.points[k - 1], d = root.points[k];
      if (!near(to, c, d) && !crosses(from, to, c, d)) continue;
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
  table.loose.push({ piece, x: dx, y: dy, vx: (dx / l) * 2.4, vy: (dy / l) * 2.4, turn: dx * 0.5, spin: dx > 0 ? 2 : -2, age: 0 });
  playSound("rip");
  reward("peel", [Math.sin((piece.from + piece.to) / 2) * 0.9, 0], ["#e8bd84", "#b98149", "#fff0cc"]);
  // under the last layer
  const { bulb } = table;
  if (!piece.layer && !bulb.found && (bulb.find === "gold" || bulb.find === "twin")) showFind(bulb);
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
  const hasPeel = peel.some((p) => !p.done);
  if (isOnBulb(at) && hasPeel && at[1] < BULB_BOTTOM - 0.05) return "hand";
  return roots.some((r) => !r.done) ? "scissors" : hasPeel ? "hand" : null;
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
    const far = Math.hypot(...table.pull.move) / (PULL_LENGTH / comboSpeed());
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
  const fast = dt * comboSpeed();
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
  if (table.down && !table.tool && table.enter === 1 && table.bulb && !table.bulb.washed) table.tool = "water";
  let working = table.pull !== null || (table.bulb !== null && table.enter < 1);
  let water = "";

  if (table.tool === "water" && table.pointer && table.bulb) {
    const at = onBulb(table.pointer);
    const muddy = table.parts.clods.some((c) => c.left && Math.hypot(c.x - at[0], c.y - at[1]) < WATER_REACH);
    working ||= muddy;
    water = muddy ? "dirt" : "clean";
    pourAt(at, dt);
    const { radius } = tableLayout();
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
  }
  table.loose = table.loose.filter((l) => l.age < 0.9);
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
  const side = wide ? Math.min(width * 0.33, 400) : width * 0.27;
  const by = wide ? top + height * 0.5 : top + basket * 1.25;
  const unitSize = wide ? Math.min(height * 0.27, width * 0.12) : Math.min(width * 0.25, height * 0.2);
  const cm = table.bulb ? table.bulb.cm : 6;
  const patchSize = wide && !low ? Math.min(1.3, width / 900) : 1;
  const px = Math.min(width * 0.96, 1120) / 2 - 56 * patchSize, py = top + height - 36 * patchSize;
  return {
    patchSize,
    patches: [[cx - px, py], [cx + px, py]],
    cx, cy: top + height / 2, width, height, basket,
    baskets: [[cx - side, by], [cx + side, by]],
    middle: [cx, wide ? top + height * 0.46 : top + height * 0.62],
    unitSize,
    radius: unitSize * bulbScale(cm),
  };
};
// Small ones are not too small to work on them
const bulbScale = (cm) => lerp(0.68, 1.05, clamp((cm - 2.8) / 4.9));

const drawBlanket = ({ cx, cy, width, height }) => {
  const w = Math.min(width * 0.96, 1120), h = height * 1.02;
  const cell = Math.max(26, Math.min(w, h) / 13);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.018);
  ctx.fillStyle = "rgba(14, 24, 8, 0.35)";
  ctx.fillRect(-w / 2 + 7, -h / 2 + 9, w, h);
  // fringes
  ctx.beginPath();
  for (let x = -w / 2 + 4; x < w / 2; x += 9) {
    ctx.moveTo(x, -h / 2 - 8);
    ctx.lineTo(x, h / 2 + 8);
  }
  ctx.strokeStyle = "#f4ead8";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#fbf5e9";
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  // two half transparent bands make the darker squares where they cross
  ctx.fillStyle = "rgba(196, 40, 44, 0.46)";
  for (let x = -Math.ceil(w / cell / 4) * 2 * cell - cell / 2; x < w / 2; x += cell * 2) ctx.fillRect(x, -h / 2, cell, h);
  for (let y = -Math.ceil(h / cell / 4) * 2 * cell - cell / 2; y < h / 2; y += cell * 2) ctx.fillRect(-w / 2, y, w, cell);
  // soft folds
  for (const [x, a] of [[-0.22, 0.09], [0.17, -0.07]]) {
    const fold = ctx.createLinearGradient(x * w - 30, 0, x * w + 30, 0);
    fold.addColorStop(0, "rgba(60, 20, 20, 0)");
    fold.addColorStop(0.5, "rgba(60, 20, 20, 0.14)");
    fold.addColorStop(0.56, "rgba(255, 255, 255, 0.2)");
    fold.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.save();
    ctx.transform(1, 0, a, 1, 0, 0);
    ctx.fillStyle = fold;
    ctx.fillRect(x * w - 30, -h / 2, 60, h);
    ctx.restore();
  }
  ctx.restore();
};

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
const drawCleanBulb = (gold = false) => {
  traceBulb();
  ctx.fillStyle = gold ? roundColor([255, 226, 104], [206, 128, 16]) : roundColor([255, 246, 222], [204, 164, 116]);
  ctx.fill();
  ctx.strokeStyle = gold ? "rgba(130, 76, 8, 0.7)" : "rgba(120, 84, 48, 0.6)";
  ctx.lineWidth = 0.02;
  ctx.stroke();
  drawVeins(-Math.PI / 2, Math.PI / 2, 9, gold ? "rgba(150, 84, 6, 0.4)" : "rgba(160, 112, 70, 0.32)");
  oval(ctx, -0.42, -0.18, 0.1, 0.3, "rgba(255, 255, 255, 0.6)", 0.2);
  // where the roots were
  oval(ctx, 0, BULB_BOTTOM - 0.04, 0.32, 0.07, gold ? "#a8680f" : "#b98d5c");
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
  oval(ctx, 0.12, 0.12, 1.12, 1, "rgba(40, 14, 14, 0.28)");
  if (dirt > 0) oval(ctx, 0.05, 0.2, 1.45 * dirt, 1.25 * dirt, `rgba(80, 120, 150, ${0.16 * dirt})`); // wet cloth

  // the dirt over a worm shakes now and then
  const hiding = calm.matches ? null : parts.clods.find((c) => c.worm !== undefined);
  if (hiding) hiding.turn = hiding.worm + (Math.sin(time * 1.8) > 0.4 ? 0.16 * Math.sin(time * 24) : 0);

  const light = `rgba(255, 250, 214, ${0.62 + 0.2 * Math.sin(time * 4)})`;
  if (bulb.washed) drawEdgesUnder(parts, bulb, light);
  for (const root of parts.roots) drawRoot(root.done ? root.points.slice(0, 2) : root.points, 1 - dirt);
  drawInside(bulb, time);
  for (const piece of parts.peel) if (!piece.done && (!pull || pull.piece !== piece)) drawPeelPiece(piece, bulb.seed);
  if (!bulb.washed) drawEdgesUnder(parts, bulb, light);
  for (const clod of parts.clods) drawClod(clod);
  drawEdges(parts, bulb, light);
  drawGleam(parts, bulb, time);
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
    ctx.globalAlpha = 1 - ramp(l.age, 0.35, 0.9);
    if (l.root) drawRoot(l.root.points.slice(1), 0);
    else drawPeelPiece(l.piece, 0.5);
    ctx.restore();
  }
};

const drawMiniBulb = (x, y, size, turn, bulb, gold) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(turn);
  if (!bulb) drawCleanBulb(gold);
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

const drawBasket = ([x, y], r, bulbs, label) => {
  oval(ctx, x + r * 0.1, y + r * 0.14, r * 1.06, r * 1.02, "rgba(40, 14, 14, 0.3)");
  oval(ctx, x, y, r, r * 0.95, "#8a5a2c");
  // the woven rim
  ctx.lineCap = "round";
  for (const [part, color] of ["#d9a566", "#b9823f"].entries()) {
    ctx.beginPath();
    for (let i = part; i < 44; i += 2) {
      const a = (i / 44) * TAU;
      ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.76);
      ctx.lineTo(x + Math.cos(a + 0.16) * r * 0.97, y + Math.sin(a + 0.16) * r * 0.92);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.1;
    ctx.stroke();
  }
  oval(ctx, x, y, r * 0.78, r * 0.74, "#5a3818");
  oval(ctx, x + r * 0.03, y + r * 0.05, r * 0.72, r * 0.67, "#6f4822");
  bulbs.forEach(({ cm, bulb, gold }, i) => {
    const a = i * 2.39996 + 0.6;
    const far = 0.44 * Math.sqrt((i + 0.3) / Math.max(4, bulbs.length)) * r;
    drawMiniBulb(x + Math.cos(a) * far, y + Math.sin(a) * far, r * 0.26 * bulbScale(cm), a * 1.7, bulb, gold);
  });
  // the handle goes over
  ctx.beginPath();
  ctx.moveTo(x - r * 0.86, y - r * 0.12);
  ctx.quadraticCurveTo(x, y - r * 0.5, x + r * 0.86, y - r * 0.12);
  ctx.strokeStyle = "rgba(50, 26, 8, 0.35)";
  ctx.lineWidth = r * 0.13;
  ctx.stroke();
  ctx.strokeStyle = "#c08a48";
  ctx.lineWidth = r * 0.09;
  ctx.stroke();

  ctx.save();
  ctx.font = `bold ${Math.max(13, Math.min(18, r * 0.2))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = "rgba(20, 28, 16, 0.85)";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y + r * 0.86, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.fillText(label, x, y + r * 0.86 + 13.5);
  ctx.restore();
};

const IN_BASKET = 11; // the ones that are drawn
const cleanInBasket = () => {
  const left = { ...bulbBox };
  for (const { cm } of dirtyBulbs) left[sizeOfCm(cm).id]--;
  // still in the air
  const { cm: flying, twin, gold } = table.leaving || {};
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
  // the golden ones are over the others
  const golden = goldBulbs.length - (gold ? 1 : 0);
  return list.slice(0, IN_BASKET).reverse().map((bulb, i, all) => ({ ...bulb, gold: i >= all.length - golden }));
};

// The mouse has its own hand, this one is for the keys
const drawHand = (x, y, closed) => {
  const long = closed ? 8 : 17;
  const lines = [[-9, -2, -11, -long + 3], [-3, -4, -3, -long - 3], [3, -4, 4, -long - 2], [9, -2, 11, -long + 3], [-9, 8, closed ? -13 : -19, closed ? 2 : -1]];
  ctx.save();
  ctx.translate(x, y + 8);
  ctx.lineCap = "round";
  // the wider dark one is the edge of the other
  for (const [grow, color] of [[3, "#4a2f1c"], [0, "#ffe2c0"]]) {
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
      ctx.strokeStyle = "#d8432f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(24, side * 5, 12, 8, 0, 0, TAU);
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
  camera.sin = camera.turnCos = 1; // straight from above
  camera.cos = camera.turnSin = camera.x = camera.y = 0;
  camera.scale = 110;
  originY = viewH / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const place = tableLayout();
  drawLawn();
  drawBlanket(place);
  drawPatches(place);
  const waiting = dirtyBulbs.slice(1); // the first one is in the middle
  drawBasket(place.baskets[0], place.basket, waiting.slice(0, IN_BASKET).map((bulb) => ({ cm: bulb.cm, bulb })), `Dirty ${dirtyBulbs.length}`);
  const bump = calm.matches ? 0 : Math.sin(table.bump * Math.PI) * 0.07;
  drawBasket(place.baskets[1], place.basket * (1 + bump), cleanInBasket(), `Clean ${bulbTotal() - dirtyBulbs.length}`);
  drawDayTint(viewH, 0.4); // there is enough light to work at night

  drawWorkBulb(place, time);
  drawLoose(place);
  if (table.leaving) {
    const { cm, age, gold, twin } = table.leaving;
    const [x, y] = place.middle, [bx, by] = place.baskets[1];
    const fly = (cm, t, side) => {
      const size = place.unitSize * bulbScale(cm) * (side ? 0.75 : 1);
      const px = x + side * size * 0.8;
      if (side <= 0) drawHalo(x, y, size * 2, "255, 246, 190", 0.8 * (1 - t));
      drawMiniBulb(lerp(px, bx, t), lerp(y, by, t) - Math.sin(t * Math.PI) * 60, lerp(size, place.basket * 0.26, t), TILT + t * 2, null, gold);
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
  const { cm, dirt, roots, peel, find, found } = table.bulb;
  const special = found ? { gold: "Golden ", twin: "Twin " }[find] || "" : "";
  return [
    `${special}${special ? sizeOfCm(cm).name.toLowerCase() : sizeOfCm(cm).name} bulb · ${cm.toFixed(1)} cm`,
    [DIRTY_WORDS.dirt[dirt], DIRTY_WORDS.roots[roots], DIRTY_WORDS.peel[peel]].join(" · "),
  ];
};

const tableHint = () => {
  if (!table.bulb) return "Dig up more bulbs with the shovel";
  const { byKeys } = table;
  if (combo.count >= 5 && combo.count <= 10) return "Keep the rhythm, it makes you faster!";
  if (!table.bulb.washed) {
    if (byKeys) return "Hold Space and move the water with the arrows";
    return coarsePointer.matches ? "Hold and move the water over the dirt" : "Hold and move the water, or use arrows and Space";
  }
  const { roots, peel } = progressOf(table.parts);
  if (roots < 1 && peel < 1) return "Now cut the roots and pull off the peel";
  if (roots < 1) return byKeys ? "Hold Space and go over the roots" : "Swipe over the roots to cut them";
  return byKeys ? "Hold Space on the peel and move away" : "Drag the peel away from the bulb";
};
