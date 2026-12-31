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
  const box = plainBox(); // the solo garlics are to sell
  const size = BULB_SIZES.find(({ id }) => box[id] > 0);
  if (!isOpen(plot)) floatAt(at, "Clear this area first");
  else if (!size) floatAt(at, soloBulbs.length ? "Sell the solo garlic, do not plant it" : "No clean bulbs");
  else if (!hasRoom(plot)) floatAt(at, "This area is full");
  else if (!mustWait(at, () => plantBulb(x, y, plot))) {
    getDirty("plant");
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
  if (mustWait(p, () => plants.includes(p) && !p.dying && digUp(p))) return;
  getDirty("shovel");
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
