// The life of a farmer who only has allium bulbs to sell. Here are the plants,
// the panels, the saves and the loop. Every bulb goes through STAGES over and
// over, and each time it finishes it leaves a smaller bulb at its side.
//
// The farm: plant.js and pictures.js draw the plants, farm.js what is around
// them, and farmview.js puts it all on the screen with PixiJS. land.js has the
// areas and the farmer, shovel.js digs up the bulbs.
// Other places: cleaning.js at the stream.js, market.js, shops.js and house.js.
// What the farmer needs, like food and to be clean, is in needs.js, and the temperature
// and what to wear in clothes.js.
// The world: weather.js, daytime.js, calendar.js, sound.js, ambience.js, and
// the insects in bugs.js, pests.js, bugs3d.js, scene3d.js and pov.js.

const SAVE_KEY = "allium-save";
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
const areasD = document.getElementById("areas");
const mapB = document.getElementById("btn-map");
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
let view = "aerial"; // aerial, clean, house, market, shops or pov, which is not finished: open allium.html?pov to see its button
let watered = false; // the hints go away once they are followed
let squashed = false;
let turned = false;

/* ---------- Plants ---------- */

const leavesFor = (size) => 2 + Math.round(size * 4) + Math.floor(Math.random() * 3);

const createPlant = (data) => {
  const p = {
    x: 0,
    y: 0,
    plot: 0, // its area, see land.js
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
    rowX: null, // place in the row, see layoutRow()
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
  if (hasRoom(p.plot) || moreRoom) {
    const mutates = Math.random() < MUTATION_CHANCE;
    // next to its mother, the row follows this order
    plants.splice(
      plants.indexOf(p) + 1,
      0,
      createPlant({
        x,
        y,
        rowX,
        plot: p.plot,
        size: OFFSET_SIZE,
        color: mutates ? randomColor() : p.color,
      }),
    );
    if (!moreRoom) floatAt({ x, y }, "🌱 New bulb");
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
    plants.push(createPlant({ x: p.x + side, y: p.y, plot: p.plot, size: 0.7, color: randomColor() }));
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
  let helped = 0; // seconds given by watering
  if (p.water > 0) {
    const used = Math.min(p.water, dt * WATER_SPEED);
    p.water -= used;
    helped += used * calendar.water;
  }
  p.wet = Math.max(0.7 * rain.amount, p.wet - dt / 6);
  p.health = Math.min(1, p.health + dt / HEAL_SECONDS);
  // the snow is not rain, it does not help
  seconds *= calendar.growth * (1 + RAIN_GROWTH * rain.amount * (1 - calendar.snow));
  seconds = (seconds + helped) * (0.4 + 0.6 * p.health);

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
    // it also counts when the area is full, or nothing would ever die there.
    // The last one always has room, because its mother goes away
    p.splits++;
    const last = p.splits >= p.maxSplits;
    releaseOffset(p, last && !hasRoom(p.plot));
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
  plants.forEach(keepInPlot);
};

/* ---------- Watering ---------- */

const waterPlant = (p) => {
  selected = p;
  if (mustWait(p, () => plants.includes(p) && !p.dying && waterPlant(p))) return;
  p.water = Math.min(MAX_WATER, p.water + WATER_SECONDS * wateringPower());
  p.wet = 1;
  watered = true;
  sendFarmer(p, "water");
  getDirty("water");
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
    const shape = plantShape(p);
    const base = project(p.x, p.y, 0.2);
    const tip = project(...stemPoint(p, shape, 0, 1));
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

// What a tap does on the farm
const tapFarm = (x, y) => {
  const ground = toGround(x, y);
  const plot = plotAt(...ground);
  const near = (at, by) => Math.hypot(x - at[0], y - at[1]) < by * camera.scale;
  const isHouse = near(project((HOUSE.x0 + HOUSE.x1) / 2, HOUSE.y1, 2.8), 4.4);
  const isSign = near(project(...SIGN, 2.4), 2);
  if (tapCoop(x, y)) return;
  if (isFarmSeen()) {
    if (plot >= 0) selectPlot(plot);
    else if (isHouse) goTo("house");
    else if (isSign) goTo("market");
    return;
  }
  const pest = pestAt(x, y);
  if (pest) {
    if (hitPest(pest)) {
      squashed = true;
      floatText(x, y - 16, "Squashed!");
    }
    return;
  }
  if (plantingOn && plot >= 0) {
    plantBulb(...ground, plot);
    return;
  }
  const p = plantAt(x, y);
  if (p) {
    if (p.plot !== spot.plot) selectPlot(p.plot);
    usePlant(p);
    return;
  }
  const cover = covers.reduce((best, c) => {
    const d = Math.hypot(c.x - ground[0], c.y - 0.5 - ground[1]);
    return d < best[1] ? [c, d] : best;
  }, [null, 1.6])[0];
  if (cover) {
    spot.plot = cover.plot;
    workOn(cover);
  } else if (isHouse) goTo("house");
  else if (isSign) goTo("market");
  else if (plot >= 0 && plot !== spot.plot) selectPlot(plot);
};

const selectPlot = (plot) => {
  spot.plot = plot;
  spot.zoom = 1;
  if (selected.plot !== plot) selected = plantsIn(plot)[0] || selected;
};
const isSelectedSeen = () => !isFarmSeen() && selected.plot === spot.plot;

const fingers = new Map(); // on the screen, id: [x, y]. Two of them zoom
const spread = () => {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
};
const zoomBy = (by, x, y) => {
  if (by > 0 && isFarmSeen()) {
    // to the area under the pointer
    const [gx, gy] = toGround(x, y);
    const far = (i) => Math.hypot(PLOTS[i].x - gx, PLOTS[i].y - gy);
    spot.plot = PLOTS.map((_, i) => i).reduce((a, b) => (far(b) < far(a) ? b : a));
    if (selected.plot !== spot.plot) selected = plantsIn(spot.plot)[0] || selected;
  }
  spot.zoom = clamp(spot.zoom + by, 0, 1.3);
};
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (view === "aerial") zoomBy(-clamp(e.deltaY, -120, 120) * 0.0016, e.clientX, e.clientY);
}, { passive: false });
mapB.addEventListener("click", () => {
  spot.zoom = isFarmSeen() ? 1 : 0;
});

let drag = null; // turns the garden
canvas.addEventListener("pointerdown", (e) => {
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (SCENES[view]) {
    SCENES[view].down?.([e.clientX, e.clientY]);
    return;
  }
  if (fingers.size === 2 && view === "aerial") {
    drag = { moved: true, spread: spread() };
    return;
  }
  if (player) {
    povPointer = [e.clientX, e.clientY];
    return;
  }
  if (view === "clean") {
    table.byKeys = false;
    tableDown([e.clientX, e.clientY]);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, ...orbit, moved: false };
});
window.addEventListener("pointerup", (e) => {
  fingers.delete(e.pointerId);
  SCENES[view]?.up?.([e.clientX, e.clientY]);
  povPointer = null;
  tableUp(e.pointerType !== "mouse");
  if (drag && !drag.moved) drag = null; // a moved one is cleared by its click
});
window.addEventListener("pointercancel", (e) => {
  fingers.delete(e.pointerId);
  SCENES[view]?.up?.(null);
  povPointer = null;
  tableUp(true);
  drag = null;
});
canvas.addEventListener("pointermove", (e) => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (SCENES[view]) {
    canvas.style.cursor = SCENES[view].move?.([e.clientX, e.clientY]) || "default";
    return;
  }
  if (drag && drag.spread) {
    if (fingers.size < 2) return;
    const now = spread();
    const [a, b] = [...fingers.values()];
    zoomBy(Math.log2(now / drag.spread) * 0.6, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    drag.spread = now;
    return;
  }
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
    if (drag.moved) {
      turned = true;
      orbit.yaw = drag.yaw - dx * 0.007;
      orbit.pitch = clamp(drag.pitch + dy * 0.004, ...PITCH_LIMITS);
      canvas.style.cursor = "grabbing";
      return;
    }
  }
  const { clientX: x, clientY: y } = e;
  if (shovelOn) canvas.style.cursor = SHOVEL_CURSOR;
  else if (plantingOn) canvas.style.cursor = "copy";
  else if (isFarmSeen()) canvas.style.cursor = plotAt(...toGround(x, y)) >= 0 ? "pointer" : "grab";
  else canvas.style.cursor = pestAt(x, y) || plantAt(x, y) ? "pointer" : "grab";
});

canvas.addEventListener("click", (e) => {
  const moved = drag && drag.moved;
  drag = null;
  if (!moved && view === "aerial") tapFarm(e.clientX, e.clientY);
});

canvas.addEventListener("keydown", (e) => {
  if (view === "pov") return;
  if (view !== "aerial") {
    if (e.key === "Escape") goTo("aerial"); // the other keys of the table are in cleaning.js
    else SCENES[view]?.key?.(e);
    return;
  }
  if (e.key === "+" || e.key === "-") spot.zoom = clamp(spot.zoom + (e.key === "+" ? 0.25 : -0.25), 0, 1.3);
  if (PLOTS[e.key - 1]) selectPlot(e.key - 1);
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    if (isSelectedSeen()) {
      if (!selected.dying) usePlant(selected);
    } else {
      const cover = covers.find((c) => c.plot === spot.plot);
      if (cover && !isFarmSeen()) workOn(cover);
    }
  }
  if (e.key === "Escape") {
    holdShovel(false);
    holdPlanting(false);
  }
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  const here = plantsIn(spot.plot);
  if (step && here.length) selected = here[clamp(here.indexOf(selected) + step, 0, here.length - 1)];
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

const areaBs = PLOTS.map((_, i) => {
  const b = document.createElement("button");
  b.addEventListener("click", () => selectPlot(i));
  areasD.append(b);
  return b;
});

// The panel when it is not about a plant
const showPlace = (title, words = "") => {
  setText(stageNameD, title);
  setText(bulbSizeD, words);
};

const setText = (element, text) => {
  if (element.textContent !== String(text)) element.textContent = text;
};
// Also to write the same value makes the browser work, and this is for every frame
const setHidden = (element, hidden) => {
  if (element.hidden !== hidden) element.hidden = hidden;
};

// Over a plant, in the view that is shown
const floatAt = ({ x, y }, text) => {
  if (view !== "aerial" && view !== "pov") return; // the garden is not on the screen
  const at = player ? povProject([x, y, player.z < 0 ? -BULB_DEPTH : 1]) : project(x, y, 0.4);
  if (at) floatText(at[0], at[1], text);
};

const updateDisplay = () => {
  setText(flowersD, flowers);
  setText(flowersWordD, flowers === 1 ? "flower" : "flowers");
  updateShovelPanel();
  updateTablePanel();
  updateWallet();
  updateTownButtons();
  updateCard();
  setHidden(rainD, rain.amount < 0.05);
  setText(rainD, calendar.snow > 0.5 ? "🌨️" : "🌧️");
  setText(daytimeD, daytime.night > 0.5 ? "🌙" : "☀️");
  const onFarm = view === "aerial";
  const isFar = onFarm && isFarmSeen();
  setHidden(stageStepsD, player !== null || shovelOn || (view !== "pov" && !(onFarm && isSelectedSeen())));
  setHidden(mapB, !onFarm);
  setHidden(areasD, !isFar);
  if (view === "clean") {
    showPlace(...tableTitle());
    return;
  }
  if (SCENES[view]) {
    showPlace(...SCENES[view].title());
    return;
  }
  if (isFar) {
    const open = PLOTS.filter((_, i) => isOpen(i)).length;
    showPlace("Your farm", `${open} of ${PLOTS.length} areas ready · ${plants.length} ${plants.length === 1 ? "plant" : "plants"}`);
    areaBs.forEach((b, i) => setText(b, isOpen(i) ? `🌱 ${i + 1}` : `🔒 ${i + 1}`));
    return;
  }
  if (onFarm && !isSelectedSeen()) {
    const left = coversLeft(spot.plot);
    showPlace(`Area ${spot.plot + 1}`, left ? `${left} ${left === 1 ? "thing" : "things"} left to clear` : "Ready to plant");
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
    // in small steps, and scaled: a new width would lay out the whole page again
    const full = `scaleX(${Math.round(clamp(selected.growth - i) * 100) / 100})`;
    if (bar.style.transform !== full) bar.style.transform = full;
  });
};

const updateHint = () => {
  const alive = alivePests();
  setText(pestsD, alive.length ? `🐛 ${alive.length}` : "");
  let hint = "";
  if (player) hint = povHint();
  else if (isAsking()) hint = "Tap again to go home without the shops. You cannot come back today";
  else if (tripWords()) hint = tripWords();
  else if (view === "aerial" && coopHint()) hint = coopHint();
  else if (view === "clean") hint = tableHint();
  else if (SCENES[view]) hint = SCENES[view].hint();
  else if (plantingOn) hint = cleanTotal() ? "Tap the soil to plant your smallest clean bulb" : "You need clean bulbs to plant";
  else if (view === "aerial" && isFarmSeen()) hint = "Tap an area, the house or the market sign";
  else if (!isOpen(spot.plot)) hint = plotHint(spot.plot);
  else if (view === "aerial" && !plantsIn(spot.plot).length) hint = "Use the 🌱 button to plant clean bulbs here";
  else if (shovelOn) hint = `Tap a plant to dig up its bulb${dirtyBulbs.length ? ` · ${dirtyBulbs.length} to clean` : ""}`;
  else if (alive.length && !squashed) hint = "Tap a pest a few times before it kills the plant";
  else if (needHint()) hint = needHint();
  else if (!watered) hint = "Tap a plant to water it and it grows faster";
  else if (!turned && view === "aerial") hint = "Drag to turn around the garden";
  else if (dirtyBulbs.length && dirtyBulbs.length === bulbTotal()) hint = "Tap the dirty bulbs counter to clean them";
  else if (isBasketFull()) hint = basketHint();
  else if (cleanTotal() >= 3 && money < 5 && !wentToday()) hint = "Take your clean bulbs to the market";
  else if (view === "aerial" && !hasRoom(spot.plot)) hint = "This area is full: dig up some bulbs, or work on another one";
  else if (!bulbTotal() && plants.length > 2) hint = "Take the shovel to dig up some bulbs";
  else if (dayInSeason() === 1) hint = SEASONS[calendar.season].effect;
  setText(hintD, hint);
};

const setView = (next) => {
  if (SCENES[view]) SCENES[view].close?.();
  view = next;
  if (view !== "clean") stopCombo();
  if (view !== "aerial") holdPlanting(false);
  for (const b of viewButtons) b.classList.toggle("active", b.dataset.view === view);
  stopPov();
  farmCanvas.hidden = view !== "aerial";
  resizeCanvas();
  if (view === "clean") {
    startSound(); // opened with a click or a key, so the browser allows it
    openTable();
    canvas.focus(); // for the arrows and space
  } else if (SCENES[view]) {
    startSound();
    SCENES[view].open?.();
    canvas.focus();
  } else {
    updateCamera(plants, 1);
  }
};

/* ---------- The way to town ---------- */

// Only once a day: first the market, from there the shops, and then home. What
// the player taps goes through goTo(), and setView() only shows a place
const ASK_SECONDS = 4;
// the day of the last one, and "market" or "shops" while it lasts. words: why not, for the panel, since `told`
const trip = { day: -1, place: "", asked: -ASK_SECONDS, words: "", told: -ASK_SECONDS };
const tripWords = () => (performance.now() / 1000 - trip.told < ASK_SECONDS ? trip.words : "");
const isTown = (place) => place === "market" || place === "shops";
const wentToday = () => trip.day === calendar.day;
const isAsking = () => view === "market" && performance.now() / 1000 - trip.asked < ASK_SECONDS;

// Why it is not possible to go there now, or nothing
const closedWay = (next) => {
  if (next === view) return "";
  if (next === "market") {
    if (view === "shops") return "The market is over for you today. Go home from here";
    return wentToday() ? "You already went to the market today. Come back tomorrow" : "";
  }
  if (next === "shops" && view !== "market") return wentToday() ? "You already were in town today. Come back tomorrow" : "Go to the market first. The shops are next to it";
  return "";
};

const goTo = (next) => {
  if (next === view && view === "market") return;
  const closed = closedWay(next);
  if (closed) {
    floatText(viewW / 2, viewH * 0.3, wentToday() ? "Tomorrow!" : "First the market!");
    Object.assign(trip, { words: closed, told: performance.now() / 1000 });
    return;
  }
  // from the market home there is no way back until tomorrow
  if (view === "market" && !isTown(next) && !isAsking()) {
    trip.asked = performance.now() / 1000;
    floatText(viewW / 2, viewH * 0.3, "Go home? Tap again");
    return;
  }
  trip.asked = trip.told = -ASK_SECONDS;
  if (next === "market") trip.day = calendar.day;
  trip.place = isTown(next) ? next : "";
  setView(next);
  save();
};

const updateTownButtons = () => {
  for (const b of viewButtons) {
    const closed = !!closedWay(b.dataset.view);
    if (b.classList.contains("closed") === closed) continue;
    b.classList.toggle("closed", closed);
    b.setAttribute("aria-disabled", closed);
  }
};

for (const b of viewButtons) b.addEventListener("click", () => goTo(b.dataset.view));
if (new URLSearchParams(location.search).has("pov")) viewButtons.find((b) => b.dataset.view === "pov").hidden = false;
document.getElementById("btn-dirty").addEventListener("click", () => goTo("clean"));
gardenB.addEventListener("click", () => goTo("aerial"));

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
    sunrises: daytime.sunrises,
    trip: [trip.day, trip.place],
    land: covers.map((c) => [c.id, c.left]),
    areas: PLOTS.length,
    ...walletData(),
    selected: alive.indexOf(selected),
    plants: alive.map((p) => ({
      x: round(p.x),
      y: round(p.y),
      plot: p.plot,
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
  coverPlots();
  emptyWallet();
};

// Before the farm there was one garden without limits. What is near its middle
// goes to the first area, and the rest is already dug up
const moveToFarm = () => {
  const x = plants.reduce((sum, p) => sum + p.x, 0) / plants.length;
  const y = plants.reduce((sum, p) => sum + p.y, 0) / plants.length;
  for (const p of plants) {
    p.x -= x;
    p.y -= y;
  }
  const near = plants.slice().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  for (const p of near.slice(PLOT_ROOM)) {
    bulbBox[bulbSize(p).id]++;
    dirtyBulbs.push(makeDirty(Math.round(bulbCm(p) * 100) / 100));
  }
  plants = plants.filter((p) => near.indexOf(p) < PLOT_ROOM);
  plants.forEach(keepInPlot);
};

// Saves from the emoji version were only the number of alliums
const gardenFromCount = (total) => {
  flowers = total;
  plants = [];
  for (let i = 0; i < Math.min(total, 90); i++) {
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
      moveToFarm();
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
      dirtyBulbs = dirty.map((b) => (b.find === undefined ? { ...b, find: hideFind(b.cm), found: false } : b));
      // something that is not hidden anymore
      for (const b of dirtyBulbs) if (b.find && !FINDS.some(({ id }) => id === b.find)) Object.assign(b, { find: null, found: false });
      combo.best = data.best || 0;
      for (const { id } of FINDS) finds[id] = (data.finds && data.finds[id]) || 0;
      if (data.clock >= 0 && data.clock <= 1) daytime.clock = data.clock;
      daytime.sunrises = Math.floor(data.sunrises) || 0;
      if (data.trip) [trip.day, trip.place] = data.trip;
      selected = plants[data.selected];
      loadWallet(data);
      if (data.land) {
        const left = new Map(data.land);
        const known = data.areas || OLD_AREAS; // the ones added later are still covered
        covers = covers.filter((c) => c.plot >= known || left.has(c.id));
        for (const c of covers) c.left = left.get(c.id) || c.left;
      } else {
        updateCalendar(); // the size of the bulbs depends on the season
        moveToFarm();
        if (!plants.includes(selected)) selected = plants[0];
      }
    }
  } catch (e) {}
  selected = selected || plants[0];
  spot.plot = selected.plot;
};

const resetGame = () => {
  newGarden();
  selected = plants[0];
  drops = [];
  digs = [];
  jobs = [];
  Object.assign(spot, { plot: 0, zoom: 1 });
  holdShovel(false);
  holdPlanting(false);
  clearPests();
  stopRain();
  daytime.clock = MORNING;
  daytime.sunrises = 0;
  calendar.season = null; // a new year, without a message
  Object.assign(trip, { day: -1, place: "" });
  if (isTown(view)) setView("aerial");
  stopPov();
  watered = squashed = turned = false;
  if (view === "clean") openTable();
  SCENES[view]?.open?.();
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

  // in bed the night goes by faster, and the pests sleep too
  for (let i = sleeping ? SLEEP_SPEED : 1; i > 0; i--) {
    updateRain(dt);
    updateDay(dt);
    updateCalendar();
    updateCoop(dt); // the foxes do not sleep
    for (const p of [...plants]) growPlant(p, dt);
  }
  spreadPlants(dt);
  layoutRow(plants, dt);
  updateBed(plants, Math.min(1, dt * 1.6));
  if (!sleeping) {
    updatePests(dt);
    updateChicks(dt);
  }
  updatePlayer(dt);
  updateDrops(dt);
  updateDigs(dt);
  updateLand(dt);
  updateJobs(dt);
  updateFarmer(dt);
  updateNeeds(dt * (sleeping ? SLEEP_SPEED : 1));
  if (view === "clean") updateTable(dt);
  SCENES[view]?.update(dt);
  updateAmbience(dt);
  if (player) {
    watchSpeed(dt);
    drawPov(dt);
  } else if (view === "clean") {
    drawTable(time);
  } else if (SCENES[view]) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    SCENES[view].draw(time);
  } else {
    updateCamera(plants, Math.min(1, dt * 4));
    drawFarm(plants, time);
  }
  updateDisplay();
  updateHint();
  requestAnimationFrame(frame);
};

function init() {
  load();
  resizeCanvas();
  startFarm();
  updateBed(plants, 1);
  updateCamera(plants, 1);
  updateCalendar();
  if (isTown(trip.place)) setView(trip.place); // the page was closed there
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
