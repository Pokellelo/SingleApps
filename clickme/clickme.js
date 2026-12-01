const emojis = ["🐻", "🐸", "🦖", "🐙"];
const SAVE_KEY = "vars";
const MIN_FREQUENCY = 50; // ms, the velocity upgrade can't go below this
const MAX_CREATURES = 250; // creatures kept in the background crowd
const MAX_STARS = 15; // stars stay until clicked, but don't pile up forever

// Display info for each upgrade, by id (kept out of the save on purpose)
const upgradeInfo = {
  1: { icon: "🪙", desc: "+1 coin per tick" },
  2: { icon: "⚡", desc: "Ticks come faster" },
  3: { icon: "⭐", desc: "Stars appear more often" },
  4: { icon: "💎", desc: "Stars are worth +50%" },
  5: { icon: "🧪", desc: "Does nothing… yet" },
};

const defaultVars = () => ({
  frecuency: 500,
  currency: 0,
  incrementCurrency: 1,
  randomPickableMax: 100,
  randomPickableCurrency: 200,
  menu: [
    { id: 1, label: "Currency", increment: 1, cost: 10, costIncrement: 1.5, upgradedTimes: 0, upgradeMax: 30 },
    { id: 2, label: "Velocity", increment: 1, cost: 5, costIncrement: 1.5, upgradedTimes: 0, upgradeMax: 50 },
    { id: 3, label: "Pickable", increment: 1, cost: 30, costIncrement: 1.5, upgradedTimes: 0, upgradeMax: 50 },
    { id: 4, label: "Pickable value", increment: 1, cost: 10, costIncrement: 2.5, upgradedTimes: 0, upgradeMax: 10 },
    { id: 5, label: "Test", increment: 1, cost: 20, costIncrement: 3, upgradedTimes: 0, upgradeMax: 50 },
  ],
});

let vars = getLocalStorage(SAVE_KEY) || defaultVars();
let interval;

const currencyD = document.getElementById("currency");
const rateD = document.getElementById("rate");
const canva = document.getElementById("canva");
const menuBody = document.getElementById("menu-body");

/* ---- Helpers ---- */
const formatNumber = (n) => {
  if (n < 1000) return n % 1 === 0 ? String(n) : n.toFixed(1);
  const units = ["K", "M", "B", "T"];
  let i = -1;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return n.toFixed(n < 10 ? 2 : 1) + units[i];
};

const floatText = (x, y, text) => {
  const t = document.createElement("span");
  t.className = "float-text";
  t.style.left = x + "px";
  t.style.top = y + "px";
  t.innerText = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 900);
};

/* ---- Game loop ---- */
function startInterval() {
  clearInterval(interval);
  interval = setInterval(spawn, vars.frecuency);
}

function spawn() {
  vars.currency += vars.incrementCurrency;

  for (let i = 0; i < vars.incrementCurrency; i++) {
    const c = document.createElement("span");
    c.innerText = emojis[Math.floor(Math.random() * emojis.length)];
    canva.appendChild(c);
  }
  while (canva.children.length > MAX_CREATURES) canva.firstChild.remove();

  if (Math.floor(Math.random() * vars.randomPickableMax) == 1) createPickleable();

  render();
}

function manualClick(e) {
  spawn();
  const x = e.clientX || e.target.getBoundingClientRect().left + 90;
  const y = e.clientY || e.target.getBoundingClientRect().top;
  floatText(x, y - 20, "+" + formatNumber(vars.incrementCurrency));
}

/* ---- Bonus stars ---- */
function createPickleable() {
  if (document.querySelectorAll(".pickable").length >= MAX_STARS) return;

  const s = document.createElement("span");
  s.className = "pickable";
  s.innerText = "⭐";
  s.style.top = 90 + Math.random() * (innerHeight - 140) + "px";
  s.style.left = 20 + Math.random() * (innerWidth - 70) + "px";
  s.onclick = (e) => pickPickeable(s, e);
  document.body.appendChild(s);
}

function pickPickeable(s, e) {
  s.remove();
  vars.currency += vars.randomPickableCurrency;
  floatText(e.clientX, e.clientY, "+" + formatNumber(vars.randomPickableCurrency));
  render();
  save();
}

/* ---- Upgrades ---- */
function upgrade(index) {
  const item = vars.menu[index];
  if (vars.currency < item.cost || item.upgradedTimes >= item.upgradeMax) return;

  vars.currency -= item.cost;
  item.upgradedTimes++;
  item.cost *= item.costIncrement;

  switch (index) {
    case 0:
      vars.incrementCurrency++;
      break;
    case 1:
      vars.frecuency = Math.max(MIN_FREQUENCY, vars.frecuency - 10);
      startInterval();
      break;
    case 2:
      vars.randomPickableMax = Math.max(2, vars.randomPickableMax - 1);
      break;
    case 3:
      vars.randomPickableCurrency += vars.randomPickableCurrency * 0.5;
      break;
  }

  render();
  save();
}

const createOptions = () => {
  vars.menu.forEach((item, index) => {
    const info = upgradeInfo[item.id] || { icon: "❔", desc: "" };
    const bt = document.createElement("button");
    bt.className = "menu-btn";
    bt.id = "option-" + index;
    bt.onclick = () => upgrade(index);
    bt.innerHTML = `
      <span class="upg-icon">${info.icon}</span>
      <span class="upg-info">
        <div class="upg-name">${item.label}</div>
        <div class="upg-desc">${info.desc}</div>
        <div class="upg-bar"><div></div></div>
      </span>
      <span class="upg-side">
        <div class="upg-cost"></div>
        <div class="upg-level"></div>
      </span>`;
    menuBody.appendChild(bt);
  });
};

/* ---- Render ---- */
function render() {
  currencyD.innerText = formatNumber(Math.floor(vars.currency));
  rateD.innerText = formatNumber(vars.incrementCurrency * (1000 / vars.frecuency));

  vars.menu.forEach((item, index) => {
    const bt = document.getElementById("option-" + index);
    const maxed = item.upgradedTimes >= item.upgradeMax;
    const affordable = vars.currency >= item.cost;

    bt.disabled = maxed || !affordable;
    bt.classList.toggle("maxed", maxed);
    bt.classList.toggle("affordable", affordable && !maxed);
    bt.querySelector(".upg-cost").innerText = maxed ? "MAX" : "🪙 " + formatNumber(item.cost);
    bt.querySelector(".upg-level").innerText = `Lv ${item.upgradedTimes} / ${item.upgradeMax}`;
    bt.querySelector(".upg-bar > div").style.width =
      (item.upgradedTimes / item.upgradeMax) * 100 + "%";
  });
}

/* ---- Local Storage ---- */
function getLocalStorage(name) {
  try {
    return JSON.parse(localStorage.getItem(name));
  } catch (e) {
    return null;
  }
}

const setLocalStorage = (name, value) => {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch (e) {}
};

const save = () => setLocalStorage(SAVE_KEY, vars);

const clearLocalStorage = () => {
  if (!confirm("Delete your clicker progress?")) return;
  // only this game's save, other apps share the same storage
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
  location.reload();
};

/* ---- Start ---- */
createOptions();
render();
startInterval();
setInterval(save, 3000); // autosave so passive coins aren't lost on reload
window.addEventListener("beforeunload", save);
