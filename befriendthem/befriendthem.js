// Befriend them
// Drop food on the meadow; pets walk to the nearest food and eat it.
// Each pet has a favourite food. Fill its heart bar to make it your friend.

const FOODS = ["🍇", "🥝", "🌶️", "🍡"];
const PETS = ["🦖", "🐏", "🐄", "🦎"];
const SPICY_LOVERS = ["🦖", "🦎", "🐉", "🐊"]; // everyone else hates 🌶️
// pool for the 🎲 Random animal button
const RANDOM_ANIMALS = [
  "🦖", "🐏", "🐄", "🦎", "🐶", "🐱", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯",
  "🦁", "🐮", "🐷", "🐸", "🐵", "🐔", "🐧", "🐤", "🦆", "🦉", "🐴", "🦄",
  "🐢", "🐍", "🐙", "🦀", "🐌", "🦋", "🐞", "🦔", "🦦", "🦥", "🐿️", "🦩",
  "🦚", "🦜", "🐘", "🦒", "🦓", "🦘", "🐉", "🐊", "🐑", "🐐", "🦙", "🦫",
];

const config = {
  maxPets: 20,
  maxFood: 30,
  speed: 70, // px per second while wandering
  hungrySpeed: 130, // px per second while going for food
  smellRange: 450, // px, how far a pet notices food
  eatDistance: 18,
  startSize: [24, 34],
  maxSize: 70,
  growPerFood: 2,
  love: { favourite: 25, normal: 10, hated: -15 },
};

const state = {
  selectedFood: "🍡",
  selectedPet: "🐄",
  tab: "foods",
  pets: [],
  foods: [],
};

const canva = document.getElementById("canva");
const friendCountD = document.getElementById("friendCount");
const petCountD = document.getElementById("petCount");
const hint = document.getElementById("hint");

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/* ---- Toolbar ---- */
const buildToolbar = () => {
  const make = (containerId, list, key) => {
    const box = document.getElementById(containerId);
    list.forEach((emoji) => {
      const bt = document.createElement("button");
      bt.className = "item";
      bt.innerText = emoji;
      bt.title = key === "selectedFood" ? "Food" : "Place this pet";
      bt.onclick = () => {
        state[key] = emoji;
        refreshSelection();
      };
      box.appendChild(bt);
    });
  };
  make("foods", FOODS, "selectedFood");
  make("pets", PETS, "selectedPet");
  refreshSelection();
};

const refreshSelection = () => {
  document.querySelectorAll("#foods .item").forEach((b) =>
    b.classList.toggle("selected", b.innerText === state.selectedFood)
  );
  document.querySelectorAll("#pets .item").forEach((b) =>
    b.classList.toggle("selected", b.innerText === state.selectedPet)
  );
};

const changeMenu = (tab) => {
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((t) =>
    t.classList.toggle("active", t.dataset.tab === tab)
  );
  document.getElementById("foods").classList.toggle("hidden", tab !== "foods");
  document.getElementById("pets").classList.toggle("hidden", tab !== "pets");
  hint.innerText =
    tab === "foods" ? "Tap the meadow to drop food 🍽️" : "Tap the meadow to place a pet 🐾";
};

/* ---- Reactions ---- */
const react = (x, y, emoji) => {
  const r = document.createElement("span");
  r.className = "reaction";
  r.innerText = emoji;
  r.style.left = x + "px";
  r.style.top = y + "px";
  canva.appendChild(r);
  setTimeout(() => r.remove(), 1100);
};

/* ---- Food ---- */
const dropFood = (x, y) => {
  if (state.foods.length >= config.maxFood) {
    removeFood(state.foods[0]); // oldest food rots away
  }
  const el = document.createElement("span");
  el.className = "food";
  el.innerText = state.selectedFood;
  el.style.left = x + "px";
  el.style.top = y + "px";
  canva.appendChild(el);
  state.foods.push({ x, y, emoji: state.selectedFood, el, claimedBy: null });
};

const removeFood = (food, eaten = false) => {
  state.foods = state.foods.filter((f) => f !== food);
  state.pets.forEach((p) => {
    if (p.target === food) p.target = null;
  });
  if (eaten) {
    food.el.classList.add("eaten");
    setTimeout(() => food.el.remove(), 250);
  } else {
    food.el.remove();
  }
};

/* ---- Pets ---- */
const createPet = (emoji, x, y) => {
  if (state.pets.length >= config.maxPets) {
    react(x, y, "🚫");
    return;
  }

  const el = document.createElement("div");
  el.className = "pet";
  el.innerHTML =
    '<span class="pet-body"></span><span class="pet-badge">❤️</span>' +
    '<div class="pet-bar"><div></div></div>';
  const body = el.querySelector(".pet-body");
  body.innerText = emoji;
  canva.appendChild(el);

  const pet = {
    emoji,
    el,
    body,
    bar: el.querySelector(".pet-bar > div"),
    x,
    y,
    size: Math.round(rand(...config.startSize)),
    love: 0,
    friend: false,
    favourite: pick(FOODS),
    target: null, // food object
    wander: null, // {x, y}
    pause: rand(0.5, 2), // seconds to stand still
    facingRight: Math.random() < 0.5,
  };
  state.pets.push(pet);
  updatePetLook(pet);
  updateCounters();
  return pet;
};

const updatePetLook = (pet) => {
  pet.body.style.fontSize = pet.size + "px";
  pet.bar.style.width = pet.love + "%";
  pet.el.classList.toggle("friend", pet.friend);
};

const updateCounters = () => {
  friendCountD.innerText = state.pets.filter((p) => p.friend).length;
  petCountD.innerText = state.pets.length;
};

const feed = (pet, food) => {
  let gain = config.love.normal;
  let emoji = "💗";

  if (food.emoji === "🌶️" && !SPICY_LOVERS.includes(pet.emoji)) {
    gain = config.love.hated;
    emoji = "💢";
  } else if (food.emoji === pet.favourite) {
    gain = config.love.favourite;
    emoji = "💖";
  }

  pet.love = Math.max(0, Math.min(100, pet.love + gain));
  pet.size = Math.min(config.maxSize, pet.size + config.growPerFood);
  react(pet.x, pet.y - pet.size, emoji);

  if (!pet.friend && pet.love >= 100) {
    pet.friend = true;
    setTimeout(() => react(pet.x, pet.y - pet.size, "🎉"), 300);
    updateCounters();
  }
  updatePetLook(pet);
  removeFood(food, true);
};

const nearestFood = (pet) => {
  let best = null;
  let bestDist = config.smellRange;
  for (const f of state.foods) {
    // don't fight over food another pet is already going for
    if (f.claimedBy && f.claimedBy !== pet) continue;
    const d = Math.hypot(f.x - pet.x, f.y - pet.y);
    if (d < bestDist) {
      best = f;
      bestDist = d;
    }
  }
  return best;
};

const updatePet = (pet, dt) => {
  if (!pet.target || !state.foods.includes(pet.target)) {
    pet.target = nearestFood(pet);
    if (pet.target) pet.target.claimedBy = pet;
  }

  let goal = null;
  let speed = config.speed;

  if (pet.target) {
    goal = pet.target;
    speed = config.hungrySpeed;
    pet.pause = 0;
  } else if (pet.pause > 0) {
    pet.pause -= dt;
  } else {
    if (!pet.wander) {
      const r = 160;
      pet.wander = {
        x: Math.min(innerWidth - 40, Math.max(40, pet.x + rand(-r, r))),
        y: Math.min(innerHeight - 110, Math.max(90, pet.y + rand(-r, r))),
      };
    }
    goal = pet.wander;
  }

  if (!goal) return;

  const dx = goal.x - pet.x;
  const dy = goal.y - pet.y;
  const dist = Math.hypot(dx, dy);

  if (dist < (pet.target ? config.eatDistance : 4)) {
    if (pet.target) {
      feed(pet, pet.target);
      pet.pause = rand(0.4, 1);
    } else {
      pet.wander = null;
      pet.pause = rand(1, 3);
    }
    return;
  }

  const step = Math.min(dist, speed * dt);
  pet.x += (dx / dist) * step;
  pet.y += (dy / dist) * step;
  if (Math.abs(dx) > 2) pet.facingRight = dx > 0;
};

const renderPet = (pet) => {
  const moving = pet.pause <= 0;
  const hop = moving ? Math.abs(Math.sin(performance.now() / 120 + pet.x)) * -4 : 0;
  pet.el.style.transform = `translate(${pet.x}px, ${pet.y + hop}px) translate(-50%, -100%)`;
  // most of these emojis look left, flip them when walking right
  pet.body.style.transform = `scaleX(${pet.facingRight ? -1 : 1})`;
  pet.el.style.zIndex = Math.round(pet.y); // lower pets in front
};

const addRandomAnimal = () => {
  const x = rand(60, innerWidth - 60);
  const y = rand(140, innerHeight - 150);
  const pet = createPet(pick(RANDOM_ANIMALS), x, y);
  if (pet) react(x, y - pet.size, "✨");
};

/* ---- Input ---- */
canva.addEventListener("click", (e) => {
  if (state.tab === "foods") dropFood(e.clientX, e.clientY);
  else createPet(state.selectedPet, e.clientX, e.clientY);
});

/* ---- Loop ---- */
let last = performance.now();
const loop = (now) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  state.pets.forEach((p) => {
    updatePet(p, dt);
    renderPet(p);
  });
  requestAnimationFrame(loop);
};

/* ---- Start ---- */
buildToolbar();
["🐄", "🐄", "🦎", "🐏", "🦖"].forEach((emoji) =>
  createPet(emoji, rand(60, innerWidth - 60), rand(120, innerHeight - 140))
);
requestAnimationFrame(loop);
