// The shovel: digs up a bulb, measures it and adds it to the dirty ones, see
// cleaning.js. It works in the aerial view.

// Width of the bulb in cm. A grown one is large, and only giant for a while
// after flowering, when it is at its fattest.
const BULB_SIZES = [
  { id: "small", name: "Small", letter: "S", from: 0, color: "#e9c46a" },
  { id: "medium", name: "Medium", letter: "M", from: 4, color: "#f4a261" },
  { id: "large", name: "Large", letter: "L", from: 5.5, color: "#e76f51" },
  { id: "giant", name: "Giant", letter: "XL", from: 7, color: "#c77dff" },
];
const DIG_SECONDS = 1.5;
const HOLE_SECONDS = 9; // until the soil is flat again

const shovelB = document.getElementById("btn-shovel");
const bulbBoxD = document.getElementById("bulbBox");

const emptyBox = () => Object.fromEntries(BULB_SIZES.map(({ id }) => [id, 0]));

let bulbBox = emptyBox(); // how many of each size were dug up, dirty and clean
let shovelOn = false;
let digs = []; // { plant, age } of each hole, with the plant that was there

const sizeOfCm = (cm) => BULB_SIZES.findLast(({ from }) => cm >= from);
const bulbCm = (p) => (plantShape(p).bulb * 2) / UNITS_PER_CM;
const bulbSize = (p) => sizeOfCm(bulbCm(p));
const bulbTotal = () => Object.values(bulbBox).reduce((a, b) => a + b, 0);

/* ---------- Digging ---------- */

// The panel shows the collection in place of the plant
const holdShovel = (on) => {
  shovelOn = on;
  shovelB.setAttribute("aria-pressed", on);
  bulbBoxD.hidden = !on;
  stageNameD.hidden = bulbSizeD.hidden = on;
};
shovelB.addEventListener("click", () => {
  holdPlanting(false);
  holdShovel(!shovelOn);
});

/* ---------- Planting ---------- */

const PLANTED_SIZE = { small: 0.45, medium: 0.68, large: 0.88, giant: 1 };
const plantB = document.getElementById("btn-plant");
let plantingOn = false;

const holdPlanting = (on) => {
  plantingOn = on;
  plantB.setAttribute("aria-pressed", on);
};
plantB.addEventListener("click", () => {
  holdShovel(false);
  holdPlanting(!plantingOn);
});

// How many clean bulbs there are of each size, the ones that can be used
const cleanBox = () => {
  const box = { ...bulbBox };
  for (const b of dirtyBulbs) box[sizeOfCm(b.cm).id]--;
  return box;
};
const cleanTotal = () => bulbTotal() - dirtyBulbs.length;

const plantBulb = (x, y, plot) => {
  const at = { x, y };
  const box = plainBox(); // the golden ones are to sell
  const size = BULB_SIZES.find(({ id }) => box[id] > 0);
  if (!isOpen(plot)) floatAt(at, "Clear this area first");
  else if (!size) floatAt(at, "No clean bulbs");
  else if (!hasRoom(plot)) floatAt(at, "This area is full");
  else {
    bulbBox[size.id]--;
    selected = createPlant({ x, y, plot, size: PLANTED_SIZE[size.id], color: randomColor() });
    keepInPlot(selected);
    plants.push(selected);
    spot.plot = plot;
    sendFarmer(at, "plant");
    playSound("plop");
    floatAt(at, "🌱 Planted");
    save();
  }
};

const digUp = (p) => {
  // the new bulb at its side stays in the soil
  const splits = p.growth >= SPLIT_STAGE;
  if (!splits && plants.filter((o) => !o.dying).length < 2) {
    floatAt(p, "Your last bulb! Wait until it splits");
    return;
  }
  if (splits) releaseOffset(p, true);
  const size = bulbSize(p);
  bulbBox[size.id]++;
  dirtyBulbs.push(makeDirty(Math.round(bulbCm(p) * 100) / 100));
  floatAt(p, `+1 ${size.name.toLowerCase()} bulb, ${bulbCm(p).toFixed(1)} cm`);
  digs.push({ plant: p, age: 0 });
  sendFarmer(p, "shovel");
  removePlant(p);
};

const updateDigs = (dt) => {
  for (const d of digs) d.age += dt;
  digs = digs.filter((d) => d.age < HOLE_SECONDS);
};

/* ---------- Drawing ---------- */

// The hole that is left, it fills up little by little
const drawHoles = () => {
  const s = camera.scale;
  for (const { plant: p, age } of digs) {
    const open = ramp(age, 0.3, 0.7) * (1 - ramp(age, HOLE_SECONDS * 0.6, HOLE_SECONDS));
    if (open < 0.01) continue;
    const r = Math.max(0.3, plantShape(p).bulb * 1.25);
    const [x, y] = project(p.x, p.y, 0);
    const flat = Math.max(0.25, camera.sin);
    oval(ctx, x, y, r * 1.45 * s, r * 1.45 * s * flat, `rgba(122, 82, 54, ${0.75 * open})`);
    oval(ctx, x, y, r * open * 1.05 * s, r * open * 1.05 * s * flat, "rgba(16, 8, 4, 0.85)");
  }
};

// With the tip of the blade at 0, 0
const drawShovel = (x, y, turn, size) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size, size);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = "#9c6b3c";
  ctx.lineWidth = 0.13;
  ctx.beginPath();
  ctx.moveTo(0, -0.8);
  ctx.lineTo(0, -2.3);
  ctx.moveTo(-0.26, -2.3);
  ctx.lineTo(0.26, -2.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.33, -0.95);
  ctx.lineTo(0.33, -0.95);
  ctx.lineTo(0.31, -0.42);
  ctx.quadraticCurveTo(0.24, -0.12, 0, 0);
  ctx.quadraticCurveTo(-0.24, -0.12, -0.31, -0.42);
  ctx.closePath();
  ctx.fillStyle = "#aeb9c2";
  ctx.fill();
  ctx.strokeStyle = "#6d7881";
  ctx.lineWidth = 0.05;
  ctx.stroke();
  ctx.restore();
};

// The plant comes out with the shovel, and then flies to the counter
const drawDigs = (time) => {
  const s = camera.scale;
  for (const { plant: p, age } of digs) {
    if (age > DIG_SECONDS) continue;
    const shape = plantShape(p);
    const r = shape.bulb;
    const [x, y] = project(p.x, p.y, r * 0.6);
    const lift = ramp(age, 0.35, 0.85) * 0.9 * s;
    const fly = ramp(age, 0.85, DIG_SECONDS);
    const box = dirtyD.getBoundingClientRect();
    const size = lerp(1, 0.15, fly);

    ctx.save();
    ctx.translate(lerp(x, box.left + box.width / 2, fly), lerp(y - lift, box.top + box.height / 2, fly));
    ctx.scale(size, size);
    ctx.rotate(age < 0.35 ? Math.sin(age * 45) * 0.04 : 0);
    ctx.translate(-x, -y);
    if (shape.roots > 0.01) drawRoots(p, r, shape.roots);
    drawTurned(p.x, p.y, 0, r, BULB_PROFILE, 16, p.seed * TAU, SKIN, 0.07);
    const parts = [];
    addGreens(p, shape, swayOf(p, time), (depth, draw) => parts.push([depth, draw]), true, false);
    parts.sort((a, b) => a[0] - b[0]);
    for (const part of parts) part[1]();
    ctx.restore();

    // it goes in at the side of the bulb and pulls
    const out = ramp(age, 0.85, 1.15);
    if (out < 1) {
      const push = 1 - ramp(age, 0, 0.3);
      const pull = ramp(age, 0.35, 0.85);
      ctx.globalAlpha = 1 - out;
      drawShovel(x + r * 0.55 * s, y + r * s * 0.8 - lift - push * 1.4 * s, lerp(0.3, 0.62, pull), Math.max(26, s * 0.75));
      ctx.globalAlpha = 1;
    }
  }
};

// While the shovel is in the hand each bulb has the letter of its size
const drawSizeTags = (plants) => {
  if (!shovelOn) return;
  ctx.save();
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const p of plants) {
    if (p.dying) continue;
    const { letter, color } = bulbSize(p);
    const [x, y] = project(p.x, p.y, 0.25 * p.size);
    oval(ctx, x, y, 11, 11, "rgba(20, 14, 10, 0.8)");
    oval(ctx, x, y, 9.5, 9.5, color);
    ctx.fillStyle = "#20140c";
    ctx.fillText(letter, x, y + 0.5);
  }
  ctx.restore();
};

/* ---------- Panel ---------- */

const BULB_ICON = document.querySelector("#levelDisplay .bulb.clean").outerHTML; // the same drawing as in the counter

const sizeCounts = BULB_SIZES.map(({ name, color }, i) => {
  const box = document.createElement("span");
  box.innerHTML = `<span class="size">${BULB_ICON}</span><b>0</b><small>${name}</small>`;
  box.querySelector(".size").style.setProperty("--bulb", 14 + i * 5 + "px");
  box.style.borderColor = color;
  bulbBoxD.append(box);
  return box.querySelector("b");
});

const updateShovelPanel = () => {
  shovelB.hidden = plantB.hidden = view !== "aerial";
  if (shovelOn && shovelB.hidden) holdShovel(false);
  if (shovelOn) BULB_SIZES.forEach(({ id }, i) => setText(sizeCounts[i], bulbBox[id]));
};

const SHOVEL_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><g transform="rotate(38 4 28)"><path d="M4 18V-4M0-4h8" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M4 18V-4M0-4h8" stroke="#9c6b3c" stroke-width="3" stroke-linecap="round"/><path d="M-1 14h10v8q-1 4-5 6-4-2-5-6z" fill="#aeb9c2" stroke="#3c444b"/></g></svg>',
)}") 4 28, crosshair`;
