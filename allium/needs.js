// What the farmer needs: stamina to work, food, and to be clean. Nothing here
// ends the game, and to rest and to wash with cold water never cost money, so
// there is always a way to go on. The house has the bed and the shower.

// Of 1, for each time: how much it tires, and how dirty it leaves the farmer
const WORK = {
  water: [0.004, 0.003], plant: [0.012, 0.02], shovel: [0.018, 0.035], hoe: [0.013, 0.018], pickaxe: [0.018, 0.016],
  bulb: [0.01, 0], // to clean one at the stream
};
const DAY_FOOD = 0.5; // how much hunger a day gives
const MEAL = 0.5; // how much a meal takes away, all of it when there is a stove
const DAY_DUST = 0.12; // what gets dirty without any work
const IDLE_REST = 0.0012; // stamina that comes back in a second without sleeping
const LOW = 0.25; // from here the bar is red
const SLEEP = { bed: { speed: 1 / 22, most: 1 }, mat: { speed: 1 / 35, most: 0.7 } };
const WASH = { hot: { seconds: 3, most: 1 }, cold: { seconds: 3.4, most: 0.6 } };

const needsD = document.getElementById("needs");

const needs = { stamina: 1, food: 0.8, clean: 1 };
const freshNeeds = (saved = [1, 0.8, 1]) => {
  [needs.stamina, needs.food, needs.clean] = saved.map((v, i) => (v >= 0 && v <= 1 ? v : [1, 0.8, 1][i]));
};
const needsData = () => [needs.stamina, needs.food, needs.clean].map((v) => Math.round(v * 1000) / 1000);

const NEED_WORDS = {
  stamina: ["⚡ You are getting tired", "😮‍💨 No energy left. Rest at home"],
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

// at: a place of the farm, for the words
const canWork = (at) => {
  if (needs.stamina > 0) return true;
  floatAt(at, "😮‍💨 Too tired! Rest at home");
  return false;
};
const tire = (work) => {
  const [effort, dust] = WORK[work];
  changeNeed("stamina", -effort * (needs.food > 0 ? 1 : 1.6));
  if (dust) changeNeed("clean", -dust);
};
const wateringPower = () => (owns("can") ? 2 : 1) * (needs.food > 0 ? 1 : 0.5);

// Few people of the market stop at somebody who is dirty
const charm = () => lerp(0.45, 1, ramp(needs.clean, 0.05, 0.5));

/* ---------- Food, rest and water ---------- */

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

const sleepPlace = () => SLEEP[owns("bed") ? "bed" : "mat"];
const washKind = () => WASH[owns("boiler") ? "hot" : "cold"];

// seconds of the garden, they are more than the real ones in bed
const updateNeeds = (dt) => {
  const day = DAY_SECONDS + NIGHT_SECONDS;
  changeNeed("food", (-DAY_FOOD * dt * (sleeping ? 0.5 : 1)) / day);
  if (!washing) changeNeed("clean", (-DAY_DUST * dt) / day);
  const { speed, most } = sleepPlace();
  if (!sleeping) {
    if (needs.food > 0) changeNeed("stamina", IDLE_REST * dt);
  } else if (needs.stamina < most) changeNeed("stamina", Math.min(most - needs.stamina, speed * dt * (needs.food > 0 ? 1 : 0.6)));
};

/* ---------- The bars ---------- */

const needBars = [["stamina", "⚡", "Stamina: rest at home"], ["food", "🍚", "Food: eat a meal"], ["clean", "🛁", "Cleanliness: wash at home"]].map(([id, icon, title]) => {
  const b = document.createElement("button");
  b.title = title;
  b.innerHTML = `${icon}${id === "food" ? '<b id="meals">0</b>' : ""}<span><i></i></span>`;
  b.classList.add(id);
  b.addEventListener("click", () => (id === "food" ? eat() : setView("house")));
  needsD.append(b);
  return { id, b, bar: b.querySelector("i"), shown: -1 };
});
const mealsD = document.getElementById("meals");

const updateNeedBars = () => {
  setText(mealsD, meals);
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
  if (needs.stamina < 0.12) return "You are very tired: rest at home";
  if (needs.food < LOW) return meals ? "You are hungry: tap 🍚 to eat" : "You are hungry: buy food at the shops";
  if (needs.clean < LOW) return "You are dirty: wash at home, or few people will stop at the market";
  return "";
};

/* ---------- How the farmer looks ---------- */

const MUDDY = [FARMER, { ...FARMER, id: "farmer1", mud: 1 }, { ...FARMER, id: "farmer2", mud: 2 }];
const farmerLook = () => MUDDY[needs.clean < LOW ? 2 : needs.clean < 0.55 ? 1 : 0];
