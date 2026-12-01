// AD game
// Keyboard: WASD or arrow keys (diagonals supported).
// Mouse / touch: hold down and the character moves toward the pointer.
// Fish swim from the bottom to the top. Eat the smaller ones to grow,
// touch a bigger one and the game resets.

const config = {
  startSize: 40, // alligator emoji font size in px
  growPerFish: 1, // px gained for each fish eaten
  maxSpeed: 320, // px per second
  acceleration: 2200, // px per second²
  friction: 1800, // px per second², applied when no input

  fishEmojis: ["🐟", "🐠", "🐡"],
  fishMinScale: 0.4, // fish size relative to the alligator
  fishMaxScale: 1.6,
  fishMinSpeed: 60, // px per second
  fishMaxSpeed: 180,
  spawnMin: 0.35, // seconds between fish
  spawnMax: 1.1,
  hitbox: 0.7, // emojis have empty space around them, shrink the hit circle
};

const data = {
  x: window.innerWidth / 2,
  y: window.innerHeight / 2,
  vx: 0,
  vy: 0,
  size: config.startSize,
  facingRight: false, // 🐊 looks left by default
  level: 1,
};

const keyMap = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};

const pressed = new Set();
let pointer = null; // {x, y} while mouse/touch is held

const b = document.body;
const levelD = document.getElementById("levelDisplay");
const sizeD = document.getElementById("sizeDisplay");
const bestD = document.getElementById("bestDisplay");
const BEST_KEY = "adgame-best";
let pj;

let fishes = [];
let spawnTimer = 0;
let best = 1;
try {
  best = parseInt(localStorage.getItem(BEST_KEY)) || 1;
} catch (e) {}

const rand = (min, max) => min + Math.random() * (max - min);

// replay a CSS animation class on an element
const flash = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};

const setLevel = (level, increment = true) => {
  data.level = increment ? parseInt(level) + data.level : level;
  levelD.innerText = data.level;
  if (increment) flash(levelD, "pop");

  if (data.level > best) {
    best = data.level;
    try {
      localStorage.setItem(BEST_KEY, best);
    } catch (e) {}
    flash(bestD, "pop");
  }
  bestD.innerText = best;
};

const setSize = (size) => {
  data.size = size;
  pj.style.fontSize = size + "px";
  sizeD.innerHTML = size + "<small>px</small>";
};

// ---- Input ----
window.addEventListener("keydown", (e) => {
  const dir = keyMap[e.code];
  if (!dir) return;
  pressed.add(dir);
  e.preventDefault(); // stop arrow keys from scrolling
});

window.addEventListener("keyup", (e) => {
  const dir = keyMap[e.code];
  if (dir) pressed.delete(dir);
});

// Losing focus would leave keys "stuck" down
window.addEventListener("blur", () => {
  pressed.clear();
  pointer = null;
});

const setPointer = (e) => {
  pointer = { x: e.clientX, y: e.clientY };
};

b.addEventListener("pointerdown", (e) => {
  if (e.target.closest("a, button")) return; // let the back-home link work
  setPointer(e);
});
window.addEventListener("pointermove", (e) => {
  if (pointer) setPointer(e);
});
window.addEventListener("pointerup", () => (pointer = null));
window.addEventListener("pointercancel", () => (pointer = null));

// Returns the wanted direction as a vector of length 0..1
const inputDirection = () => {
  let dx = 0;
  let dy = 0;

  if (pressed.size) {
    if (pressed.has("left")) dx -= 1;
    if (pressed.has("right")) dx += 1;
    if (pressed.has("up")) dy -= 1;
    if (pressed.has("down")) dy += 1;
  } else if (pointer) {
    dx = pointer.x - data.x;
    dy = pointer.y - data.y;
    // slow down when arriving so it doesn't jitter on the pointer
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return { dx: 0, dy: 0 };
    const strength = Math.min(1, dist / 60);
    return { dx: (dx / dist) * strength, dy: (dy / dist) * strength };
  }

  const len = Math.hypot(dx, dy);
  return len ? { dx: dx / len, dy: dy / len } : { dx: 0, dy: 0 };
};

// ---- Fish ----
const spawnFish = () => {
  const size = Math.round(
    data.size * rand(config.fishMinScale, config.fishMaxScale)
  );
  // never spawn a fish exactly the alligator's size, it must be one or the other
  const fishSize = size === data.size ? size + 1 : size;

  const el = document.createElement("span");
  el.className = "fish";
  el.innerText =
    config.fishEmojis[Math.floor(Math.random() * config.fishEmojis.length)];
  el.style.fontSize = fishSize + "px";
  b.append(el);

  fishes.push({
    el,
    size: fishSize,
    x: rand(fishSize / 2, window.innerWidth - fishSize / 2),
    y: window.innerHeight + fishSize, // start just below the screen
    speed: rand(config.fishMinSpeed, config.fishMaxSpeed),
    wobble: rand(0, Math.PI * 2), // phase for side-to-side swimming
  });
};

const removeFish = (fish) => fish.el.remove();

const clearFishes = () => {
  fishes.forEach(removeFish);
  fishes = [];
};

const touches = (fish) => {
  const dist = Math.hypot(fish.x - data.x, fish.y - data.y);
  return dist < ((fish.size + data.size) / 2) * config.hitbox;
};

const resetGame = () => {
  clearFishes();
  setSize(config.startSize);
  setLevel(1, false);
  data.x = window.innerWidth / 2;
  data.y = window.innerHeight / 2;
  data.vx = 0;
  data.vy = 0;
  spawnTimer = 0;

  flash(b, "hit");
  flash(document.getElementById("hud"), "shake");
};

const updateFishes = (dt) => {
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnFish();
    spawnTimer = rand(config.spawnMin, config.spawnMax);
  }

  const survivors = [];
  for (const fish of fishes) {
    fish.y -= fish.speed * dt;
    fish.wobble += dt * 3;

    // reached the top of the screen
    if (fish.y - fish.size / 2 <= 0) {
      removeFish(fish);
      continue;
    }

    if (touches(fish)) {
      if (fish.size > data.size) {
        resetGame();
        return; // fishes were cleared
      }
      removeFish(fish);
      setSize(data.size + config.growPerFish);
      setLevel(1);
      continue;
    }

    survivors.push(fish);
  }
  fishes = survivors;
};

// ---- Physics ----
const approach = (value, target, step) =>
  value < target ? Math.min(value + step, target) : Math.max(value - step, target);

const update = (dt) => {
  const { dx, dy } = inputDirection();
  const moving = dx !== 0 || dy !== 0;
  const rate = (moving ? config.acceleration : config.friction) * dt;

  data.vx = approach(data.vx, dx * config.maxSpeed, rate);
  data.vy = approach(data.vy, dy * config.maxSpeed, rate);

  data.x += data.vx * dt;
  data.y += data.vy * dt;

  // keep the character inside the screen
  const half = data.size / 2;
  const maxX = window.innerWidth - half;
  const maxY = window.innerHeight - half;
  if (data.x < half || data.x > maxX) {
    data.x = Math.min(Math.max(data.x, half), maxX);
    data.vx = 0;
  }
  if (data.y < half || data.y > maxY) {
    data.y = Math.min(Math.max(data.y, half), maxY);
    data.vy = 0;
  }

  if (Math.abs(data.vx) > 5) data.facingRight = data.vx > 0;

  updateFishes(dt);
};

// ---- Render ----
const render = () => {
  const speed = Math.hypot(data.vx, data.vy) / config.maxSpeed;
  // tilt a bit in the vertical direction of travel
  const tilt = (data.vy / config.maxSpeed) * 25 * (data.facingRight ? 1 : -1);
  // small waddle while walking
  const bob = speed > 0.05 ? Math.sin(performance.now() / 70) * 4 * speed : 0;

  pj.style.transform =
    `translate(${data.x}px, ${data.y}px) translate(-50%, -50%) ` +
    `scaleX(${data.facingRight ? -1 : 1}) rotate(${tilt + bob}deg)`;

  for (const fish of fishes) {
    const sway = Math.sin(fish.wobble) * 12;
    // fish emojis look left, rotate 90° so they swim head-up
    fish.el.style.transform =
      `translate(${fish.x}px, ${fish.y}px) translate(-50%, -50%) ` +
      `rotate(${90 + sway}deg)`;
    // bigger fish are dangerous: glow red. Re-checked every frame since we grow.
    fish.el.classList.toggle("danger", fish.size > data.size);
  }
};

let last = performance.now();
const loop = (now) => {
  const dt = Math.min((now - last) / 1000, 0.05); // cap after tab switches
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
};

function init() {
  pj = document.createElement("span");
  pj.className = "character";
  pj.innerText = "🐊";
  b.append(pj);

  setSize(config.startSize);
  setLevel(data.level, false);
  render();
  requestAnimationFrame(loop);
}

init();
