// The garden: every bulb goes through STAGES over and over, and each time it
// finishes it leaves a smaller bulb at its side. The drawing is in plant.js, the
// side view in underground.js, the rain in weather.js, the shovel in shovel.js, the
// table to clean the bulbs in cleaning.js, the sounds in sound.js and ambience.js,
// and the insects in bugs.js, pests.js,
// bugs3d.js and pov.js.

const SAVE_KEY = "allium-save";
const MAX_PLANTS = 90; // the garden is full, new bulbs are lost
const OFFSET_SIZE = 0.42; // a new bulb, compared to a grown one
const GROWTH_PER_CYCLE = 0.3;
const SPLITS = [3, 5]; // how many new bulbs one can give before it dies of old age
const MUTATION_CHANCE = 0.3; // an offset with another flower color
const WATER_SECONDS = 3; // growth given by one click...
const MAX_WATER = 9; // ...that can be stored up to here
const WATER_SPEED = 6;
const HEAL_SECONDS = 90; // for a bulb to recover completely
const DEATH_SECONDS = 3.5; // from no health to nothing left

// plantShape() in plant.js depends on this order
const STAGES = [
  { name: "Dormant bulb", seconds: 4 },
  { name: "Rooting", seconds: 5 },
  { name: "Sprout", seconds: 6 },
  { name: "Growing leaves", seconds: 8 },
  { name: "Flower bud", seconds: 8 },
  { name: "In bloom", seconds: 14 },
  { name: "Going to seed", seconds: 8 },
  { name: "Splitting a new bulb", seconds: 8 },
];
const BLOOM_STAGE = 5;
const SPLIT_STAGE = 7;

const field = document.getElementById("field");
const flowersD = document.getElementById("flowers");
const flowersWordD = document.getElementById("flowersWord");
const bulbSizeD = document.getElementById("bulbSize");
const bloomingD = document.getElementById("blooming");
const viewButtons = [...document.querySelectorAll("#views [data-view]")];
const pestsD = document.getElementById("pests");
const rainD = document.getElementById("rain");
const daytimeD = document.getElementById("daytime");
const stageNameD = document.getElementById("stageName");
const stageStepsD = document.getElementById("stageSteps");
const hintD = document.getElementById("hint");
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

let plants = [];
let drops = [];
let flowers = 0; // that have opened, since the beginning
let selected = null; // the plant shown in the bottom panel
let view = "aerial"; // aerial, under, pov or clean
let watered = false; // the hints go away once they are followed
let squashed = false;
let turned = false;

/* ---------- Plants ---------- */

const leavesFor = (size) => 2 + Math.round(size * 4) + Math.floor(Math.random() * 3);

const createPlant = (data) => {
  const p = {
    x: 0,
    y: 0,
    growth: 0, // stage + progress inside of it, 0 to 8
    size: 1,
    seed: Math.random(),
    color: 0,
    splitAngle: 0,
    water: 0,
    wet: 0,
    health: 1,
    dying: 0, // 0 alive, then up to 1 until it is gone
    splits: 0, // new bulbs it gave
    maxSplits: SPLITS[0] + Math.floor(Math.random() * (SPLITS[1] - SPLITS[0] + 1)),
    leafSeed: Math.random(), // other leaves every cycle
    rowX: null, // place in the underground view, see layoutRow()
    ...data,
  };
  p.leaves = p.leaves || leavesFor(p.size);
  return p;
};

// The direction with more free space around a plant
const freeAngle = (p) => {
  const start = Math.random() * TAU;
  let best = start;
  let bestSpace = -1;
  for (let i = 0; i < 12; i++) {
    const a = start + (i / 12) * TAU;
    const x = p.x + Math.cos(a) * 1.2;
    const y = p.y + Math.sin(a) * 1.2;
    let space = 4; // farther than this is all the same
    for (const o of plants)
      if (o !== p) space = Math.min(space, Math.hypot(o.x - x, o.y - y));
    if (space > bestSpace) {
      bestSpace = space;
      best = a;
    }
  }
  return best;
};

// moreRoom: when its mother goes away
const releaseOffset = (p, moreRoom = false) => {
  const shape = plantShape(p);
  const { x, y } = offsetShape(p, shape);
  const rowX = p.rowX + offsetShape(p, shape, 0).x - p.x;
  if (plants.length < MAX_PLANTS || moreRoom) {
    const mutates = Math.random() < MUTATION_CHANCE;
    // next to its mother, the underground view follows this order
    plants.splice(
      plants.indexOf(p) + 1,
      0,
      createPlant({
        x,
        y,
        rowX,
        size: OFFSET_SIZE,
        color: mutates ? randomColor() : p.color,
      }),
    );
    if (!moreRoom) floatAt({ x, y, rowX }, "🌱 New bulb");
  }
};

// Without health it dries and sinks, see plantShape(), then it is removed
const killPlant = (p, reason) => {
  p.health = 0;
  p.dying = 0.001;
  floatAt(p, "💀 " + reason);
};

const removePlant = (p) => {
  const index = plants.indexOf(p);
  plants.splice(index, 1);
  freePlantMeshes(p);
  if (!plants.length) {
    // the garden starts again, somewhere else
    const side = Math.random() < 0.5 ? -1.6 : 1.6;
    plants.push(createPlant({ x: p.x + side, y: p.y, size: 0.7, color: randomColor() }));
    layoutRow(plants, 0);
    floatAt(plants[0], "🌱 A new bulb");
  }
  if (selected === p) selected = plants[Math.min(index, plants.length - 1)];
  drops = drops.filter((d) => d.plant !== p);
  save();
};

const growPlant = (p, dt) => {
  if (p.dying) {
    p.dying += dt / DEATH_SECONDS;
    if (p.dying >= 1) removePlant(p);
    return;
  }

  let seconds = dt * (0.88 + 0.24 * rand(p.seed, 99)); // not all at once
  if (p.water > 0) {
    const used = Math.min(p.water, dt * WATER_SPEED);
    p.water -= used;
    seconds += used;
  }
  p.wet = Math.max(0.7 * rain.amount, p.wet - dt / 6);
  p.health = Math.min(1, p.health + dt / HEAL_SECONDS);
  seconds *= (0.4 + 0.6 * p.health) * (1 + RAIN_GROWTH * rain.amount);

  const stage = Math.floor(p.growth);
  const step = seconds / STAGES[stage].seconds;
  p.growth = Math.min(stage + 1, p.growth + step);
  if (stage >= 3 && stage < 6) p.size = Math.min(1, p.size + (GROWTH_PER_CYCLE / 3) * step);

  if (stage < BLOOM_STAGE && p.growth === BLOOM_STAGE) {
    flowers++;
    playBloom(p);
    floatAt(p, "+1 flower");
  }
  if (p.growth === SPLIT_STAGE) p.splitAngle = freeAngle(p);
  if (p.growth === STAGES.length) {
    // it also counts when the garden is full, or nothing would ever die there.
    // The last one always has room, because its mother goes away
    p.splits++;
    const last = p.splits >= p.maxSplits;
    releaseOffset(p, last && plants.length >= MAX_PLANTS);
    p.growth = 0;
    p.leaves = leavesFor(p.size);
    p.leafSeed = Math.random();
    if (last) killPlant(p, "Old age");
    save();
  }
};

// Bulbs that are too close slowly push each other away
const spacingOf = (p) => 0.2 + 0.6 * p.size;
const spreadPlants = (dt) => {
  const force = Math.min(1, dt * 0.7);
  for (let i = 0; i < plants.length; i++)
    for (let j = i + 1; j < plants.length; j++) {
      const a = plants[i];
      const b = plants[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const push = (spacingOf(a) + spacingOf(b) - d) * 0.5 * force;
      if (push <= 0) continue;
      a.x -= (dx / d) * push;
      a.y -= (dy / d) * push;
      b.x += (dx / d) * push;
      b.y += (dy / d) * push;
    }
};

/* ---------- Watering ---------- */

const waterPlant = (p) => {
  selected = p;
  p.water = Math.min(MAX_WATER, p.water + WATER_SECONDS);
  p.wet = 1;
  watered = true;
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * TAU;
    const r = Math.random() * 0.7;
    drops.push({
      plant: p,
      dx: Math.cos(a) * r,
      dy: Math.sin(a) * r,
      z: 1.6 + Math.random() * 1.6,
      speed: 0,
    });
  }
};

const updateDrops = (dt) => {
  for (const d of drops) {
    // falls, then soaks slowly towards the roots
    d.speed = d.z > 0 ? d.speed + 14 * dt : 1.1;
    d.z -= d.speed * dt;
    if (d.z < 0) d.dx *= 1 - 0.5 * dt;
  }
  drops = drops.filter((d) => d.z > SOAK_DEPTH);
};

const distanceToLine = (x, y, [x0, y0], [x1, y1]) => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
};

// The plant whose bulb, stem or flower is under (or near) a point
const plantAt = (x, y) => {
  let best = null;
  let bestDistance = Math.max(24, camera.scale * 0.6);
  for (const p of plants) {
    if (p.dying) continue;
    const under = isSideView();
    const q = under ? inRow(p) : p;
    const shape = under ? rowShape(p) : plantShape(p);
    const base = project(q.x, q.y, under ? -BULB_DEPTH : 0.2);
    const tip = project(...stemPoint(q, shape, 0, 1));
    const headR = HEAD_RADIUS * p.size * shape.head * camera.scale;
    const d = Math.min(
      distanceToLine(x, y, base, tip),
      Math.max(0, Math.hypot(x - tip[0], y - tip[1]) - headR * 0.8),
    );
    // on a tie, the one in front
    if (d < bestDistance || (d === bestDistance && best && p.y > best.y)) {
      bestDistance = d;
      best = p;
    }
  }
  return best;
};

// What a tap on a plant does, with or without the shovel
const usePlant = (p) => (shovelOn ? digUp(p) : waterPlant(p));

let drag = null; // scrolls the underground view, turns the aerial one
canvas.addEventListener("pointerdown", (e) => {
  if (player) {
    povPointer = [e.clientX, e.clientY];
    return;
  }
  if (view === "clean") {
    table.byKeys = false;
    tableDown([e.clientX, e.clientY]);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, pan: rowPan, ...orbit, moved: false };
});
window.addEventListener("pointerup", (e) => {
  povPointer = null;
  tableUp(e.pointerType !== "mouse");
  if (drag && !drag.moved) drag = null; // a moved one is cleared by its click
});
window.addEventListener("pointercancel", () => {
  povPointer = null;
  tableUp(true);
  drag = null;
});
canvas.addEventListener("pointermove", (e) => {
  if (player) {
    if (povPointer) povPointer = [e.clientX, e.clientY];
    canvas.style.cursor = "crosshair";
    return;
  }
  if (view === "clean") {
    // browsers also send this when the mouse is still
    if (table.byKeys && !e.movementX && !e.movementY) return;
    if (table.byKeys) tableUp();
    table.byKeys = false;
    tableMove([e.clientX, e.clientY]);
    const tool = table.tool || toolAt(onBulb(table.pointer));
    canvas.style.cursor = tool === "hand" ? (table.pull ? "grabbing" : "grab") : tool ? "none" : "default";
    return;
  }
  if (drag && e.buttons) {
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 8) drag.moved = true;
    if (drag.moved && view === "aerial") {
      turned = true;
      orbit.yaw = drag.yaw - dx * 0.007;
      orbit.pitch = clamp(drag.pitch + dy * 0.004, ...PITCH_LIMITS);
    } else if (drag.moved) {
      rowPan = drag.pan - dx / camera.scale;
    }
    if (drag.moved) {
      canvas.style.cursor = "grabbing";
      return;
    }
  }
  const { clientX: x, clientY: y } = e;
  if (shovelOn) canvas.style.cursor = SHOVEL_CURSOR;
  else canvas.style.cursor = pestAt(x, y) || plantAt(x, y) ? "pointer" : "grab";
});
canvas.addEventListener("wheel", (e) => {
  rowPan += (e.deltaX + e.deltaY) / camera.scale;
}, { passive: true });

canvas.addEventListener("click", (e) => {
  const moved = drag && drag.moved;
  drag = null;
  if (moved || view === "pov" || view === "clean") return;
  const pest = pestAt(e.clientX, e.clientY);
  if (pest) {
    if (hitPest(pest)) {
      squashed = true;
      floatText(e.clientX, e.clientY - 16, "Squashed!");
    }
    return;
  }
  const p = plantAt(e.clientX, e.clientY);
  if (p) usePlant(p);
});

canvas.addEventListener("keydown", (e) => {
  if (view === "pov") return;
  if (view === "clean") {
    if (e.key === "Escape") setView("aerial"); // the other keys are in cleaning.js
    return;
  }
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    if (!selected.dying) usePlant(selected);
  }
  if (e.key === "Escape") holdShovel(false);
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (step) {
    selected = plants[clamp(plants.indexOf(selected) + step, 0, plants.length - 1)];
    rowPan = selected.rowX;
  }
});

/* ---------- Panels ---------- */

const floatText = (x, y, text) => {
  const t = document.createElement("span");
  t.className = "floating-text";
  t.style.left = x + "px";
  t.style.top = y + "px";
  t.innerText = text;
  field.append(t);
  setTimeout(() => t.remove(), 1200);
};

const stepBars = STAGES.map(() => {
  const step = document.createElement("span");
  const bar = document.createElement("i");
  step.append(bar);
  stageStepsD.append(step);
  return bar;
});

const setText = (element, text) => {
  if (element.textContent !== String(text)) element.textContent = text;
};

// Over a plant, in the view that is shown
const floatAt = ({ x, y, rowX }, text) => {
  if (view === "clean") return; // the garden is not on the screen
  let at;
  if (player) at = povProject([x, y, player.z < 0 ? -BULB_DEPTH : 1]);
  else at = isSideView() ? project(rowX, 0, -BULB_DEPTH) : project(x, y, 0.4);
  if (at) floatText(at[0], at[1], text);
};

const updateDisplay = () => {
  setText(flowersD, flowers);
  setText(flowersWordD, flowers === 1 ? "flower" : "flowers");
  updateShovelPanel();
  updateTablePanel();
  rainD.hidden = rain.amount < 0.05;
  setText(daytimeD, daytime.night > 0.5 ? "🌙" : "☀️");
  stageStepsD.hidden = player !== null || shovelOn || view === "clean";
  setText(bloomingD, plants.filter((p) => Math.floor(p.growth) === BLOOM_STAGE).length);
  if (view === "clean") {
    const [title, words] = tableTitle();
    setText(stageNameD, title);
    setText(bulbSizeD, words);
    return;
  }
  const splitsLeft = selected.maxSplits - selected.splits;
  setText(bulbSizeD, player || selected.dying ? "" : [
    `${bulbSize(selected).name} bulb`,
    `${bulbCm(selected).toFixed(1)} cm`,
    splitsLeft === 1 ? "last split" : `${splitsLeft} splits left`,
  ].join(" · "));
  if (player) {
    setText(stageNameD, `${player.kind.name} · ${player.eaten} eaten`);
    return;
  }
  if (selected.dying) {
    setText(stageNameD, "💀 This plant died");
    return;
  }
  const stage = Math.floor(selected.growth);
  const eaten = selected.health < 0.99 ? ` · health ${Math.ceil(selected.health * 100)}%` : "";
  setText(stageNameD, `${stage + 1}. ${STAGES[stage].name}${eaten}`);
  stepBars.forEach((bar, i) => {
    bar.style.width = clamp(selected.growth - i) * 100 + "%";
  });
};

const updateHint = () => {
  const alive = alivePests();
  setText(pestsD, alive.length ? `🐛 ${alive.length}` : "");
  let hint = "";
  if (player) hint = povHint();
  else if (view === "clean") hint = tableHint();
  else if (shovelOn) hint = bulbTotal() ? "Bulbs are fattest after flowering" : "Tap a plant to dig up its bulb";
  else if (alive.length && !squashed)
    hint = view === "under" || alive.some((a) => a.kind.zone === "top")
      ? "Tap a pest a few times before it kills the plant"
      : "Pests are after the bulbs! Look underground";
  else if (!watered) hint = "Tap a plant to water it and it grows faster";
  else if (!turned && view === "aerial") hint = "Drag to turn around the garden";
  else if (dirtyBulbs.length && dirtyBulbs.length === bulbTotal()) hint = "Tap the dirty bulbs counter to clean them";
  else if (!bulbTotal() && plants.length > 2) hint = "Take the shovel to dig up some bulbs";
  setText(hintD, hint);
};

const setView = (next) => {
  view = next;
  if (view !== "clean") stopCombo();
  for (const b of viewButtons) b.classList.toggle("active", b.dataset.view === view);
  stopPov();
  if (isSideView()) {
    // straight to the problem, if there is one
    const eating = alivePests().find((a) => a.eating);
    if (eating) selected = eating.target;
    rowPan = selected.rowX;
  } else if (view === "clean") {
    startSound(); // opened with a click or a key, so the browser allows it
    openTable();
    canvas.focus(); // for the arrows and space
  } else {
    updateCamera(plants, 1);
  }
};
for (const b of viewButtons) b.addEventListener("click", () => setView(b.dataset.view));
document.getElementById("btn-dirty").addEventListener("click", () => setView("clean"));
gardenB.addEventListener("click", () => setView("aerial"));

/* ---------- Save ---------- */

const save = () => {
  const round = (v) => Math.round(v * 1000) / 1000;
  const alive = plants.filter((p) => !p.dying);
  const data = {
    flowers,
    bulbs: bulbBox,
    dirty: dirtyBulbs.map((b) => ({ ...b, seed: Math.round(b.seed * 10000) / 10000 })),
    best: combo.best,
    finds,
    clock: round(daytime.clock),
    selected: alive.indexOf(selected),
    plants: alive.map((p) => ({
      x: round(p.x),
      y: round(p.y),
      growth: round(p.growth),
      size: round(p.size),
      seed: p.seed,
      color: p.color,
      leaves: p.leaves,
      leafSeed: p.leafSeed,
      health: round(p.health),
      splitAngle: round(p.splitAngle),
      splits: p.splits,
      maxSplits: p.maxSplits,
    })),
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) {}
};

const newGarden = () => {
  plants = [createPlant({ size: 0.85, color: randomColor() })];
  flowers = 0;
  bulbBox = emptyBox();
  dirtyBulbs = [];
  finds = noFinds();
  combo.best = 0;
};

// Saves from the emoji version were only the number of alliums
const gardenFromCount = (total) => {
  flowers = total;
  plants = [];
  for (let i = 0; i < Math.min(total, MAX_PLANTS); i++) {
    const a = i * 2.39996;
    const r = 0.95 * Math.sqrt(i);
    plants.push(
      createPlant({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        size: 0.6 + Math.random() * 0.4,
        growth: Math.random() * SPLIT_STAGE,
        color: Math.random() < 0.3 ? 0 : randomColor(),
      }),
    );
  }
};

const load = () => {
  newGarden();
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (typeof data === "number" && data >= 1) {
      gardenFromCount(Math.floor(data));
    } else if (data && data.plants && data.plants.length) {
      plants = data.plants.map((p) =>
        // a finished cycle can only come from rounding
        createPlant({ ...p, growth: clamp(p.growth, 0, STAGES.length - 0.001) }),
      );
      // older saves counted the plants: each one after the first came from a
      // flower, and the ones that have bloomed since then
      flowers = data.flowers ?? Math.max(0, (data.count || 1) - 1) + plants.filter((p) => p.growth >= BLOOM_STAGE).length;
      for (const { id } of BULB_SIZES) bulbBox[id] = (data.bulbs && data.bulbs[id]) || 0;
      // the bulbs from before they had to be cleaned are all dirty
      const dirty = data.dirty || BULB_SIZES.flatMap(({ id, from }) =>
        Array.from({ length: bulbBox[id] }, () => makeDirty(Math.max(2.8, from + 0.4))));
      // the ones from before the rare finds get their chance too
      dirtyBulbs = dirty.map((b) => (b.find === undefined ? { ...b, find: hideFind(), found: false } : b));
      combo.best = data.best || 0;
      for (const { id } of FINDS) finds[id] = (data.finds && data.finds[id]) || 0;
      if (data.clock >= 0 && data.clock <= 1) daytime.clock = data.clock;
      selected = plants[data.selected];
    }
  } catch (e) {}
  selected = selected || plants[0];
};

const resetGame = () => {
  newGarden();
  selected = plants[0];
  drops = [];
  digs = [];
  holdShovel(false);
  clearPests();
  stopRain();
  daytime.clock = MORNING;
  stopPov();
  watered = squashed = turned = false;
  if (view === "clean") openTable();
  save();
};

/* ---------- Loop ---------- */

let lastTime = 0;
let time = 0;

const frame = (now) => {
  // the first frame can be older than init(): never go back in time
  const dt = clamp((now - lastTime) / 1000, 0, 0.1);
  lastTime = now;
  if (!calm.matches) time += dt;

  updateRain(dt);
  updateDay(dt);
  for (const p of [...plants]) growPlant(p, dt);
  spreadPlants(dt);
  layoutRow(plants, dt);
  updateBed(plants, Math.min(1, dt * 1.6));
  updatePests(dt);
  updatePlayer(dt);
  updateDrops(dt);
  updateDigs(dt);
  if (view === "clean") updateTable(dt);
  updateAmbience(dt);
  if (player) {
    watchSpeed(dt);
    drawPov(dt);
  } else if (view === "clean") {
    drawTable(time);
  } else if (isSideView()) {
    updateRowCamera(plants);
    drawUnderground(plants, drops, selected, time);
  } else {
    updateCamera(plants, Math.min(1, dt * 1.6));
    drawGarden(plants, drops, selected, time);
  }
  updateDisplay();
  updateHint();
  requestAnimationFrame(frame);
};

function init() {
  load();
  resizeCanvas();
  updateBed(plants, 1);
  updateCamera(plants, 1);
  window.addEventListener("resize", () => {
    resizeCanvas();
    if (view === "aerial") updateCamera(plants, 1);
  });
  window.addEventListener("pagehide", save);
  setInterval(save, 5000);
  lastTime = performance.now();
  requestAnimationFrame(frame);
}

init();
