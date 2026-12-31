// What the farmer needs: food, to be clean, and not to be cold or hot. Nothing
// here ends the game or stops the work. Washing with cold water never costs
// money, so there is always a way to go on. The house has the bed and the shower.

// How dirty each work leaves the farmer, of 1
const WORK = { water: 0.003, plant: 0.02, shovel: 0.035, hoe: 0.018, axe: 0.012, pickaxe: 0.016 };
const DAY_FOOD = 0.5; // how much hunger a day gives
const MEAL = 0.5; // how much a meal takes away, all of it when there is a stove
const DAY_DUST = 0.12; // what gets dirty without any work
const MARKET_DAY = { food: 0.0012, clean: 0.0014 }; // what goes away in a second at the market, on top of the rest
const COLD_HUNGER = 1.5; // times more food when it is freezing
const HOT_SWEAT = 4; // times more dirt when it is too hot
const HUNGRY_SECONDS = 0.6; // that each work of the farm waits when there is no food left in the body
const HUNGRY_SPEED = 0.7; // of the hands and the feet then
const MOST_JOBS = 4; // that wait
const LOW = 0.25; // from here the bar is red
const WASH = { hot: { seconds: 3, most: 1 }, cold: { seconds: 3.4, most: 0.6 } };

const needsD = document.getElementById("needs");

const needs = { food: 0.8, clean: 1, heat: 0 }; // heat: -1 freezing, 1 too hot, see clothes.js
const freshNeeds = (saved = {}) => {
  // older saves had a list that started with the stamina
  const { food, clean, heat } = Array.isArray(saved) ? { food: saved[1], clean: saved[2], heat: saved[3] } : saved;
  needs.food = food >= 0 && food <= 1 ? food : 0.8;
  needs.clean = clean >= 0 && clean <= 1 ? clean : 1;
  needs.heat = clamp(heat || 0, -1, 1);
};
const needsData = () => Object.fromEntries(Object.entries(needs).map(([id, v]) => [id, Math.round(v * 1000) / 1000]));

const NEED_WORDS = {
  food: ["🍚 You are getting hungry", "🍚 You are very hungry"],
  clean: ["🛁 You are getting dirty", "🛁 You really need to wash"],
};
const changeNeed = (id, by) => {
  const before = needs[id];
  const now = (needs[id] = clamp(before + by));
  const word = now === 0 && before > 0 ? 1 : now < LOW && before >= LOW ? 0 : -1;
  if (word >= 0) floatText(viewW / 2, viewH * 0.36, NEED_WORDS[id][word]);
};

/* ---------- Work ---------- */

const getDirty = (work) => changeNeed("clean", -WORK[work]);
const wateringPower = () => (owns("can") ? 2 : 1) * (needs.food > 0 ? 1 : 0.5);

// Few people of the market stop at somebody who is dirty
const charm = () => lerp(0.45, 1, ramp(needs.clean, 0.05, 0.5));

/* ---------- Without food, everything takes longer ---------- */

const isStarving = () => needs.food <= 0;
const handSpeed = () => (isStarving() ? HUNGRY_SPEED : 1);

let jobs = []; // { at, run, left }, one after the other
let doingJob = false;
// True when the work has to wait. Then `run` does it again after a moment
const mustWait = (at, run) => {
  if (!isStarving() || doingJob) return false;
  if (jobs.length < MOST_JOBS) jobs.push({ at, run, left: HUNGRY_SECONDS });
  return true;
};
const updateJobs = (dt) => {
  const [job] = jobs;
  if (!job) return;
  if (job.left === HUNGRY_SECONDS) sendFarmer(job.at, null); // the walk comes first
  job.left -= dt;
  if (job.left > 0 && isStarving()) return;
  jobs.shift();
  doingJob = true;
  job.run();
  doingJob = false;
};

/* ---------- Food and water ---------- */

const eat = () => {
  if (sleeping) return;
  let word = "";
  if (!meals) word = "No food left. Buy some at the shops";
  else if (needs.food > 0.9) word = "You are not hungry";
  floatText(viewW / 2, viewH * 0.36, word || (owns("stove") ? "🍲 A hot meal!" : "🍚 Yum!"));
  if (word) return;
  meals--;
  changeNeed("food", owns("stove") ? 1 : MEAL);
  playSound("plop");
  playSound("done");
  save();
};

const washKind = () => WASH[owns("boiler") ? "hot" : "cold"];

// seconds of the garden, they are more than the real ones in bed
const updateNeeds = (dt) => {
  const day = DAY_SECONDS + NIGHT_SECONDS, bad = discomfort();
  const cold = needs.heat < 0 ? bad : 0, hot = needs.heat > 0 ? bad : 0;
  // in a good bed the night gives no hunger
  const hunger = sleeping ? (owns("bed") ? 0 : 0.5) : 1 + COLD_HUNGER * cold;
  changeNeed("food", (-DAY_FOOD * hunger * dt) / day);
  if (!washing) changeNeed("clean", (-DAY_DUST * (1 + HOT_SWEAT * hot) * dt) / day);
  updateHeat(dt);
  if (view !== "market") return;
  changeNeed("food", -MARKET_DAY.food * dt);
  changeNeed("clean", -MARKET_DAY.clean * dt);
};

/* ---------- The bars ---------- */

const needBars = [["food", "🍚", "Food: eat a meal"], ["clean", "🛁", "Cleanliness: wash at home"]].map(([id, icon, title]) => {
  const b = document.createElement("button");
  b.title = title;
  b.innerHTML = `${icon}${id === "food" ? '<b id="meals">0</b>' : ""}<span><i></i></span>`;
  b.classList.add(id);
  b.addEventListener("click", () => (id === "food" ? eat() : goTo("house")));
  needsD.append(b);
  return { id, b, bar: b.querySelector("i"), shown: -1 };
});
const heatB = document.createElement("button");
heatB.className = "heat";
heatB.addEventListener("click", () => goTo("house"));
needsD.append(heatB);
const mealsD = document.getElementById("meals");

const updateNeedBars = () => {
  setText(mealsD, meals);
  const { heat } = needs, how = heat < -0.35 ? "cold" : heat > 0.35 ? "hot" : "";
  setText(heatB, `${{ cold: "🥶", hot: "🥵" }[how] || "🌡️"} ${Math.round(isHome() ? homeHeat() : airHeat())}°`);
  if (heatB.dataset.how !== how) {
    heatB.dataset.how = how;
    heatB.title = how ? `You are too ${how}: change your clothes at home` : "Temperature: change your clothes at home";
  }
  for (const need of needBars) {
    const now = Math.ceil(needs[need.id] * 50) / 50;
    if (now === need.shown) continue;
    need.shown = now;
    need.bar.style.transform = `scaleX(${now})`;
    need.b.classList.toggle("low", needs[need.id] < LOW);
    need.b.setAttribute("aria-label", `${need.b.title}, ${Math.round(now * 100)}%`);
  }
};

// The most urgent one, or nothing
const needHint = () => {
  if (heatHint()) return heatHint();
  if (isStarving()) return meals ? "Without food everything takes longer: tap 🍚 to eat" : "Without food everything takes longer: buy some at the shops";
  if (needs.food < LOW) return meals ? "You are hungry: tap 🍚 to eat" : "You are hungry: buy food at the shops";
  if (needs.clean < LOW) return "You are dirty: wash at home, or few people will stop at the market";
  return "";
};
