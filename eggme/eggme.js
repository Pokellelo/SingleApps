// Egg me
// Tap the giant egg. After a random number of taps it breaks and something
// random comes out, which goes into your collection.

const SAVE_KEY = "eggme-save";
const MIN_CLICKS = 8;
const MAX_CLICKS = 35;

const RARITIES = {
  common: { label: "Common", weight: 60, color: "var(--common)" },
  rare: { label: "Rare", weight: 27, color: "var(--rare)" },
  epic: { label: "Epic", weight: 10, color: "var(--epic)" },
  legendary: { label: "Legendary", weight: 3, color: "var(--legendary)" },
};

const ITEMS = [
  // common
  { emoji: "🐣", name: "Chick", rarity: "common" },
  { emoji: "🐤", name: "Baby chick", rarity: "common" },
  { emoji: "🐔", name: "Hen", rarity: "common" },
  { emoji: "🐸", name: "Frog", rarity: "common" },
  { emoji: "🐢", name: "Turtle", rarity: "common" },
  { emoji: "🐍", name: "Snake", rarity: "common" },
  { emoji: "🦆", name: "Duck", rarity: "common" },
  { emoji: "🐌", name: "Snail", rarity: "common" },
  { emoji: "🐛", name: "Bug", rarity: "common" },
  { emoji: "🍳", name: "Fried egg", rarity: "common" },
  { emoji: "🧀", name: "Cheese", rarity: "common" },
  { emoji: "🍬", name: "Candy", rarity: "common" },
  { emoji: "🧦", name: "Sock", rarity: "common" },
  { emoji: "🪨", name: "Rock", rarity: "common" },
  // rare
  { emoji: "🦎", name: "Lizard", rarity: "rare" },
  { emoji: "🐧", name: "Penguin", rarity: "rare" },
  { emoji: "🦜", name: "Parrot", rarity: "rare" },
  { emoji: "🦉", name: "Owl", rarity: "rare" },
  { emoji: "🐊", name: "Crocodile", rarity: "rare" },
  { emoji: "🦩", name: "Flamingo", rarity: "rare" },
  { emoji: "🐙", name: "Octopus", rarity: "rare" },
  { emoji: "🍩", name: "Donut", rarity: "rare" },
  { emoji: "🎈", name: "Balloon", rarity: "rare" },
  { emoji: "🧸", name: "Teddy bear", rarity: "rare" },
  // epic
  { emoji: "🦖", name: "T-Rex", rarity: "epic" },
  { emoji: "🦕", name: "Sauropod", rarity: "epic" },
  { emoji: "🦚", name: "Peacock", rarity: "epic" },
  { emoji: "👾", name: "Space bug", rarity: "epic" },
  { emoji: "🤖", name: "Robot", rarity: "epic" },
  { emoji: "💎", name: "Gem", rarity: "epic" },
  { emoji: "🔮", name: "Crystal ball", rarity: "epic" },
  // legendary
  { emoji: "🐉", name: "Dragon", rarity: "legendary" },
  { emoji: "🦄", name: "Unicorn", rarity: "legendary" },
  { emoji: "👽", name: "Alien", rarity: "legendary" },
  { emoji: "👑", name: "Crown", rarity: "legendary" },
  { emoji: "🌈", name: "Rainbow", rarity: "legendary" },
];

// shell colour + spot colour for each new egg
const EGG_STYLES = [
  { egg: "#fff8ec", shade: "#f1d9b5", spot: "transparent" },
  { egg: "#e8f6ff", shade: "#b9dcf2", spot: "#7fb8de" },
  { egg: "#fff0f5", shade: "#f3c4d6", spot: "#e98fb2" },
  { egg: "#f2ffe8", shade: "#c6e6ae", spot: "#86c060" },
  { egg: "#f6eeff", shade: "#d6c2f2", spot: "#a780e0" },
  { egg: "#fff9d9", shade: "#f0dd8a", spot: "#d9b43a" },
];

const egg = document.getElementById("egg");
const eggWrap = document.getElementById("egg-wrap");
const cracks = [...document.querySelectorAll(".crack")];
const reward = document.getElementById("reward");
const hint = document.getElementById("hint");
const collectionBtn = document.getElementById("btn-collection");

const state = { clicks: 0, needed: 0, broken: false };
let save = loadSave();

const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const restartAnimation = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};

/* ---- Save ---- */
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.items) return s;
  } catch (e) {}
  return { opened: 0, items: {} };
}

const writeSave = () => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (e) {}
};

const resetSave = () => {
  if (!confirm("Delete your whole collection?")) return;
  save = { opened: 0, items: {} };
  writeSave();
  renderStats();
  renderCollection();
};

/* ---- Egg ---- */
function newEgg() {
  state.clicks = 0;
  state.needed = randInt(MIN_CLICKS, MAX_CLICKS);
  state.broken = false;

  const style = pick(EGG_STYLES);
  eggWrap.style.setProperty("--egg", style.egg);
  eggWrap.style.setProperty("--egg-shade", style.shade);
  eggWrap.style.setProperty("--spot", style.spot);

  cracks.forEach((c) => c.classList.remove("show"));
  eggWrap.querySelectorAll(".half").forEach((h) => h.remove());
  reward.classList.add("hidden");
  hint.classList.remove("hidden");

  // showing it again (it was display:none) replays the drop-in animation
  egg.classList.remove("hidden", "hit");
}

// go back to the idle sway after each wobble
egg.addEventListener("animationend", (e) => {
  if (e.animationName === "wobble") egg.classList.remove("hit");
});

const spawnChips = (x, y, amount) => {
  for (let i = 0; i < amount; i++) {
    const c = document.createElement("span");
    c.className = "chip";
    c.style.left = x + "px";
    c.style.top = y + "px";
    c.style.setProperty("--dx", rand(-90, 90) + "px");
    c.style.setProperty("--dy", rand(-110, 30) + "px");
    c.style.setProperty("--rot", rand(-360, 360) + "deg");
    // chips take the colour of the current egg
    c.style.setProperty("--egg", getComputedStyle(eggWrap).getPropertyValue("--egg"));
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 650);
  }
};

egg.addEventListener("click", (e) => {
  if (state.broken) return;
  state.clicks++;

  restartAnimation(egg, "hit");
  spawnChips(e.clientX, e.clientY, randInt(1, 3));

  // show cracks as the egg gets closer to breaking
  const progress = state.clicks / state.needed;
  const visible = Math.floor(progress * (cracks.length + 1));
  cracks.forEach((c, i) => c.classList.toggle("show", i < visible));

  if (state.clicks >= state.needed) hatch();
});

/* ---- Hatching ---- */
const rollItem = () => {
  const total = Object.values(RARITIES).reduce((s, r) => s + r.weight, 0);
  let roll = Math.random() * total;
  let rarity = "common";
  for (const [key, r] of Object.entries(RARITIES)) {
    roll -= r.weight;
    if (roll < 0) {
      rarity = key;
      break;
    }
  }
  return pick(ITEMS.filter((i) => i.rarity === rarity));
};

function hatch() {
  state.broken = true;
  hint.classList.add("hidden");

  // split the egg into two halves
  ["top", "bottom"].forEach((side) => {
    const half = egg.cloneNode(true);
    half.removeAttribute("id");
    half.classList.add("half", side);
    eggWrap.appendChild(half);
  });
  egg.classList.add("hidden");

  const wrap = eggWrap.getBoundingClientRect();
  spawnChips(wrap.left + wrap.width / 2, wrap.top + wrap.height / 2, 14);

  const item = rollItem();
  const isNew = !save.items[item.emoji];
  save.items[item.emoji] = (save.items[item.emoji] || 0) + 1;
  save.opened++;
  writeSave();

  showReward(item, isNew);
  renderStats();
  renderCollection();
  if (isNew) restartAnimation(collectionBtn, "bump");
}

const showReward = (item, isNew) => {
  const rarity = RARITIES[item.rarity];
  reward.style.setProperty("--glow", rarity.color);
  reward.classList.toggle("shiny", item.rarity === "epic" || item.rarity === "legendary");
  document.getElementById("reward-new").classList.toggle("hidden", !isNew);
  document.getElementById("reward-emoji").innerText = item.emoji;
  document.getElementById("reward-name").innerText = item.name;
  document.getElementById("reward-rarity").innerText = rarity.label;

  // re-trigger the pop-in animation
  reward.classList.add("hidden");
  void reward.offsetWidth;
  reward.classList.remove("hidden");
};

/* ---- UI ---- */
const renderStats = () => {
  document.getElementById("openedCount").innerText = save.opened;
  document.getElementById("foundCount").innerText = Object.keys(save.items).length;
  document.getElementById("totalCount").innerText = ITEMS.length;
};

const renderCollection = () => {
  const grid = document.getElementById("collection-grid");
  grid.innerHTML = "";
  ITEMS.forEach((item) => {
    const count = save.items[item.emoji] || 0;
    const card = document.createElement("div");
    card.className = "card" + (count ? "" : " locked");
    card.style.setProperty("--rarity", RARITIES[item.rarity].color);
    card.title = count ? `${item.name} · ${RARITIES[item.rarity].label}` : "???";
    card.innerHTML =
      `<span class="card-emoji">${item.emoji}</span>` +
      `<span class="card-name">${count ? item.name : "???"}</span>` +
      (count > 1 ? `<span class="card-count">×${count}</span>` : "");
    grid.appendChild(card);
  });
};

const toggleCollection = (open) => {
  document.getElementById("collection").classList.toggle("closed", !open);
};

// Space / Enter also crack the egg, Escape closes the collection
window.addEventListener("keydown", (e) => {
  if (e.code === "Escape") toggleCollection(false);
  if (e.code === "Space" || e.code === "Enter") {
    e.preventDefault();
    if (state.broken) newEgg();
    else {
      const r = egg.getBoundingClientRect();
      egg.dispatchEvent(
        new MouseEvent("click", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 3 })
      );
    }
  }
});

/* ---- Start ---- */
renderStats();
renderCollection();
newEgg();
