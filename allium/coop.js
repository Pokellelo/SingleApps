// The chicken coop, and the foxes. When it gets dark each chick has to be sent
// into the coop with a tap, because at night the foxes take the ones outside. A
// fox runs away when it is tapped, and then it drops what it has in its mouth.

const COOP_RUN = 8; // how fast a chick goes to bed, more than a fox
const CLIMB = 1.4; // on the ramp, seconds from the ground to the door
const FOX_SPEED = 5;
const FOX_LOADED = 3.4; // with a chick in its mouth
const FOX_SCARED = 9;
const FOX_REACH = 0.6;
const FOX_WAIT = [12, 20]; // seconds between a fox and the next one
const FOX_HOURS = [DAY_PART + 0.05, 0.95]; // of the clock

let foxes = []; // { x, y, den, side, phase, food, leaving, scared }
let nextFox = FOX_WAIT[0];
let eaten = 0; // chicks, in the last night
let wasEvening = null;

const isInside = (chick) => chick.home === "in";
const isSafe = (chick) => isInside(chick) || chick.home === "up";
const isOutside = (chick) => !isSafe(chick) && chick.home !== "run";
const chicksInside = () => chicks.filter((chick) => chick.home === "in" || chick.home === "up" || chick.home === "run").length;
// The ones that still need a tap
const chicksToLock = () => (isEvening() ? chicks.filter(isOutside).length : 0);
const isCoopShut = () => isEvening() && chicks.length > 0 && chicks.every(isInside);
const chickWords = (n) => (n === 1 ? "1 chick" : `${n} chicks`);

const clearFoxes = () => {
  foxes = [];
  nextFox = FOX_WAIT[0];
  eaten = 0;
  wasEvening = null;
};

/* ---------- Pictures ---------- */

const FOX_COLORS = { o: INK, r: [226, 116, 48], d: [182, 80, 38], w: [250, 238, 220], k: [66, 40, 46], e: [40, 22, 34], b: [40, 22, 34] };
const FOX_BODY = [
  "....................oo.oo.....",
  "....................orooro....",
  "....................orrrrroo..",
  "..oooo.............orrrrerrroo",
  ".owwrroo.....ooooooorrrrrrwwwb",
  "owwrrrrroooooorrrrrrrrrrwwwwo.",
  "owwrrrrrrrrrrrrrrrrrrrrrwwooo.",
  ".owrrrrrrrrrrrrrrrrrrrrrwwo...",
  "..oorrrroorrrrrrrrrrrrrwwo....",
  "....oooo.orrrrddddrrrrrwo.....",
  ".........orrroooooorrroo......",
];
const FOX_FRAMES = {
  far: [...FOX_BODY, "........ooro......orro........", ".......okko........okko.......", "......okko..........okko......"],
  near: [...FOX_BODY, "..........oroo..ooro..........", "...........okkookko...........", "............oo..oo............"],
};
const FOX_W = 30, FOX_H = 14, FOX_TALL = 1.25; // units
const foxPictures = letterPictures(FOX_FRAMES, FOX_COLORS);
const foxFrame = (fox) => (Math.sin(fox.phase) > 0 ? "far" : "near");

/* ---------- Going to bed ---------- */

const sendToCoop = (chick) => {
  chick.home = "run";
  chick.prey = chick.to = null;
  chick.peck = 0;
  floatAt(chick, "🌙 To bed!");
  playSound("peep");
};

const updateBedtime = (chick, dt) => {
  const { door, front, foot, floor } = COOP;
  if (chick.home === "run") {
    walkChick(chick, [door, foot], COOP_RUN, dt);
    if (Math.hypot(door - chick.x, foot - chick.y) < 0.1) chick.home = "up";
  } else if (chick.home === "up" || chick.home === "down") {
    const way = chick.home === "up" ? 1 : -1;
    chick.climb = clamp(chick.climb + (way * dt) / CLIMB);
    chick.x = door;
    chick.y = lerp(foot, front, chick.climb);
    chick.z = floor * chick.climb;
    chick.phase += dt * 14;
    if (way > 0 && chick.climb === 1) {
      chick.home = "in";
      const n = chicks.filter(isInside).length;
      floatAt({ x: door, y: front }, n === chicks.length ? "🔒 All inside!" : `${n} of ${chicks.length} inside`);
      if (n === chicks.length) playSound("done");
      save();
    } else if (way < 0 && chick.climb === 0) {
      chick.home = "";
      chick.to = null;
      chick.wait = 0.2;
    }
  } else if (chick.home === "in" && !isEvening()) {
    // good morning: one after the other
    chick.wait -= dt;
    if (chick.wait > 0) return;
    chick.home = "down";
    chick.climb = 1;
  }
};

/* ---------- Foxes ---------- */

// From between the trees, and not from the water
const newFox = () => {
  let den = [FARM.x - FARM.rx * 1.1, FARM.y];
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * TAU, x = FARM.x + Math.cos(a) * FARM.rx * 1.12, y = FARM.y + Math.sin(a) * (FARM.ry + 3) * 1.1;
    if (nearWater(x, y, 3)) continue;
    den = [x, y];
    break;
  }
  return { x: den[0], y: den[1], den, side: 1, phase: 0, food: null, leaving: false, scared: false };
};

const canCatch = (chick) => !isSafe(chick) && chick.home !== "down" && !chick.caught;
const nearestTo = (fox, list) =>
  list.reduce((best, c) => (!best || Math.hypot(c.x - fox.x, c.y - fox.y) < Math.hypot(best.x - fox.x, best.y - fox.y) ? c : best), null);

const eatChick = (fox) => {
  chicks = chicks.filter((chick) => chick !== fox.food);
  eaten++;
  floatText(viewW / 2, viewH * 0.3, "🦊 A fox took a chick!");
  save();
};

const updateFox = (fox, dt) => {
  if (!fox.leaving) {
    const chick = isEvening() ? nearestTo(fox, chicks.filter(canCatch)) : null;
    if (!chick) fox.leaving = true;
    else {
      walkChick(fox, [chick.x, chick.y], FOX_SPEED, dt);
      if (Math.hypot(chick.x - fox.x, chick.y - fox.y) > FOX_REACH) return;
      Object.assign(chick, { caught: true, home: "", to: null, prey: null, peck: 0 });
      Object.assign(fox, { food: chick, leaving: true });
      playSound("peep");
      if (!sleeping) floatAt(fox, "🦊 It has a chick!");
    }
    return;
  }
  walkChick(fox, fox.den, fox.food ? FOX_LOADED : fox.scared ? FOX_SCARED : FOX_SPEED, dt);
  if (fox.food) Object.assign(fox.food, { x: fox.x, y: fox.y });
  if (Math.hypot(fox.den[0] - fox.x, fox.den[1] - fox.y) > 0.2) return;
  fox.gone = true;
  if (fox.food) eatChick(fox);
};

const scareFox = (fox) => {
  if (fox.scared || !canWork(fox)) return;
  const { food } = fox;
  if (food) Object.assign(food, { caught: false, wait: 1.5, z: 0 });
  Object.assign(fox, { food: null, leaving: true, scared: true });
  floatAt(fox, food ? "🐤 Saved!" : "🦊 Shoo!");
  playSound("yip");
};

// Also when nobody is on the farm, and in bed
const updateCoop = (dt) => {
  const evening = isEvening();
  if (evening !== wasEvening) {
    if (evening) eaten = 0;
    if (evening && wasEvening === false && chicks.length) floatText(viewW / 2, viewH * 0.3, "🌙 Put the chicks in the coop!");
    chicks.filter(isInside).forEach((chick, i) => (chick.wait = 0.3 + i * 0.8));
    wasEvening = evening;
  }
  for (const chick of chicks) if (chick.home) updateBedtime(chick, dt);

  for (const fox of foxes) updateFox(fox, dt);
  if (foxes.some((fox) => fox.gone)) foxes = foxes.filter((fox) => !fox.gone);
  const [from, to] = FOX_HOURS;
  if (daytime.clock < from || daytime.clock > to) {
    nextFox = 2 + Math.random() * 5;
    return;
  }
  if (foxes.length || !chicks.some(canCatch)) return;
  nextFox -= dt;
  if (nextFox > 0) return;
  nextFox = lerp(...FOX_WAIT, Math.random());
  foxes.push(newFox());
  playSound("yip");
  if (!sleeping) floatText(viewW / 2, viewH * 0.3, "🦊 A fox is coming!");
};

/* ---------- Taps and words ---------- */

// The one that is nearest to the finger, or nothing
const nearTap = (list, x, y, high, size) => {
  let best = null, least = Math.max(size * camera.scale, 24);
  for (const it of list) {
    const [px, py] = project(it.x, it.y, high), d = Math.hypot(x - px, y - py);
    if (d < least) [best, least] = [it, d];
  }
  return best;
};

// True when the tap was for something of here
const tapCoop = (x, y) => {
  const fox = nearTap(foxes, x, y, 0.6, 1.4);
  if (fox) {
    scareFox(fox);
    return true;
  }
  const chick = isEvening() && nearTap(chicks.filter((c) => isOutside(c) && !c.caught), x, y, 0.4, 0.8);
  if (chick) {
    sendToCoop(chick);
    return true;
  }
  const { door, front } = COOP, [cx, cy] = project(door, front - 1, 1.6);
  if (Math.hypot(x - cx, y - cy) > 1.7 * camera.scale) return false;
  const n = chicksInside();
  floatText(x, y - 16, !chicks.length ? "Buy chicks at the market" : isEvening() ? `${n} of ${chicks.length} inside` : "🐤 They sleep here at night");
  return true;
};

const coopHint = () => {
  if (foxes.some((fox) => fox.food)) return "🦊 A fox has a chick! Tap the fox";
  if (foxes.some((fox) => !fox.leaving)) return "🦊 A fox! Tap it to scare it away";
  const out = chicksToLock();
  if (out) return `🌙 Tap the chicks to put them in the coop: ${out} outside`;
  if (eaten && !isEvening() && daytime.clock < 0.15) return `🦊 A fox took ${chickWords(eaten)} last night. Lock them in before dark`;
  return "";
};
// The same, from another place
const coopWarning = () => {
  const out = chicksToLock();
  return out ? `🦊 ${chickWords(out)} still outside. Lock them in at the farm` : "";
};
