const SAVE_KEY = "allium-save";
const BASE_CHANCE = 0.25; // 25% on the first click
const CHANCE_DECAY = 0.97; // every new allium makes the next one a bit rarer
const MIN_CHANCE = 0.02;
const MAX_RENDERED = 400; // keep the DOM light, the counter keeps growing

const field = document.getElementById("field");
const countD = document.getElementById("count");
const chanceD = document.getElementById("chance");

let count = 1;

const spawnChance = () =>
  Math.max(MIN_CHANCE, BASE_CHANCE * Math.pow(CHANCE_DECAY, count - 1));

const updateDisplay = () => {
  countD.innerText = count;
  chanceD.innerText = (spawnChance() * 100).toFixed(1);
};

const save = () => {
  try {
    localStorage.setItem(SAVE_KEY, count);
  } catch (e) {}
};

const floatText = (x, y, text) => {
  const t = document.createElement("span");
  t.className = "floating-text";
  t.style.left = x + "px";
  t.style.top = y + "px";
  t.innerText = text;
  field.append(t);
  setTimeout(() => t.remove(), 800);
};

const createAllium = (x, y, size, main = false) => {
  const a = document.createElement("span");
  a.className = "allium" + (main ? " main" : "");
  a.innerText = "🧅";
  a.style.left = x + "px";
  a.style.top = y + "px";
  if (!main) a.style.fontSize = size + "px";
  a.addEventListener("click", clickAllium);
  field.append(a);
  return a;
};

const randomAllium = () => {
  const size = 20 + Math.random() * 30;
  const x = size + Math.random() * (window.innerWidth - size * 2);
  const y = 100 + size + Math.random() * (window.innerHeight - 100 - size * 2);
  if (field.querySelectorAll(".allium:not(.main)").length < MAX_RENDERED) {
    createAllium(x, y, size);
  }
  return { x, y };
};

function clickAllium(e) {
  if (Math.random() < spawnChance()) {
    count++;
    const pos = randomAllium();
    floatText(pos.x, pos.y, "+1 🧅");
    save();
  } else {
    floatText(e.clientX, e.clientY, "…");
  }
  updateDisplay();
}

const resetGame = () => {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
  location.reload();
};

function init() {
  try {
    count = parseInt(localStorage.getItem(SAVE_KEY)) || 1;
  } catch (e) {}

  createAllium(window.innerWidth / 2, window.innerHeight / 2, 90, true);
  for (let i = 1; i < count; i++) randomAllium();
  updateDisplay();
}

init();
