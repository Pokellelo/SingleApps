// The yellow chicks. Somebody sells them at the market, and on the farm they stay
// around the area that is seen, run to the pests that are eating and peck them.

const CHICK_PRICE = 35;
const MOST_CHICKS = 5;
const CHICK_SPEED = 4.5; // when it goes for a pest, else it walks
const CHICK_REACH = 0.5;
const PECK_SECONDS = 0.7; // each one is a hit
const CHICK_TALL = 0.8; // units
// The bridge: where they get on it and off, at both sides of the stream
const BRIDGE = { y: -5.5, left: 14.6, right: 22.4, middle: 18.5 };

// home: "" outside, "run" to the coop, "up" the ramp, "in", "down" again. See coop.js
let chicks = []; // { x, y, z, to, wait, phase, side, peck, prey, home, climb, caught }

/* ---------- Pictures ---------- */

const CHICK_COLORS = { o: INK, y: [252, 212, 66], l: [255, 240, 150], d: [222, 158, 40], b: [240, 128, 44], f: [214, 108, 40], e: [46, 26, 44] };
const CHICK_BODY = [
  "......oooo......",
  ".....ollyyo.....",
  "....ollyyyyo....",
  "....olyyyeyoo...",
  "....oyyyyeybbo..",
  "....odyyyyybo...",
  ".oo.odyyyyyo....",
  "oydooyyyyyyyo...",
  "oyyyyyddyyyyyo..",
  ".oyyyddddyyyyo..",
  ".odyyyddyyyyyo..",
  "..oddyyyyyyyo...",
  "...ooddddooo....",
];
const CHICK_FRAMES = {
  stand: [...CHICK_BODY, ".....f...f......", ".....ff..ff....."],
  step: [...CHICK_BODY, "......f..f......", ".....ff........."],
  peck: [
    ...Array(6).fill("................"),
    "..oo...ooooo....",
    ".oydoooyyyyyoo..",
    ".oyyyyyddyylyyo.",
    "..oyyyddddyyyyyo",
    "..odyyyddyyyyeyo",
    "...oddyyyyyyyyyo",
    "....ooddddooybbo",
    "......f..f..obo.",
    "......ff.ff..o..",
  ],
};

const CHICK_W = 16, CHICK_H = 15;
// A picture of each frame, where a letter is a px of that color
const letterPictures = (frames, colors) => Object.fromEntries(Object.entries(frames).map(([name, rows]) => {
  const image = document.createElement("canvas");
  image.width = rows[0].length;
  image.height = rows.length;
  const c = image.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === ".") return;
    c.fillStyle = css(colors[letter]);
    c.fillRect(x, y, 1, 1);
  }));
  return [name, image];
}));
const chickPictures = letterPictures(CHICK_FRAMES, CHICK_COLORS);

const chickFrame = (chick) => {
  if (chick.peck > 0) return chick.peck % 0.35 > 0.15 ? "peck" : "stand";
  return (chick.to || chick.home || chick.caught) && Math.sin(chick.phase) > 0 ? "step" : "stand";
};

/* ---------- On the farm ---------- */

const newChick = () => ({ x: -4 + Math.random() * 6, y: -6.4 + Math.random(), z: 0, to: null, wait: Math.random(), phase: Math.random() * 6, side: 1, peck: 0, prey: null, home: "", climb: 0, caught: false });
// After loading, for the ones that were in the coop
const sleepingChick = () => ({ ...newChick(), x: COOP.door, y: COOP.front, z: COOP.floor, home: "in", climb: 1 });

// Not over the water: first to the bridge
const chickWay = (chick, x) => {
  const { y, left, right, middle } = BRIDGE;
  const end = x < middle ? left : right;
  const isOn = chick.x > left + 0.1 && chick.x < right - 0.1 && Math.abs(chick.y - y) < 0.6;
  if (isOn) return [end, y];
  if (chick.x < middle === x < middle) return null;
  const near = chick.x < middle ? left : right;
  return Math.hypot(chick.x - near, chick.y - y) < 0.3 ? [end, y] : [near, y];
};

const walkChick = (chick, [tx, ty], speed, dt) => {
  const [x, y] = chickWay(chick, tx) || [tx, ty];
  const dx = x - chick.x, dy = y - chick.y, d = Math.hypot(dx, dy), step = Math.min(d, speed * dt);
  const right = dx * camera.turnCos - dy * camera.turnSin; // on the screen
  if (Math.abs(right) > 0.05) chick.side = Math.sign(right);
  chick.phase += dt * speed * 5;
  if (d > 0) {
    chick.x += (dx / d) * step;
    chick.y += (dy / d) * step;
  }
};

const isPrey = (a) => a.hits > 0 && a.eating && !a.leaving;
// The nearest one, and one that no other chick wants if there are more
const findPrey = (chick) => {
  const free = pests.filter(isPrey).map((a) => {
    const [x, y] = pestPlace(a);
    return { a, d: Math.hypot(x - chick.x, y - chick.y) + (chicks.some((o) => o !== chick && o.prey === a) ? 100 : 0) };
  });
  return free.length ? free.reduce((m, o) => (o.d < m.d ? o : m)).a : null;
};

const eatPest = (chick) => {
  const a = chick.prey;
  if (!hitPest(a)) return;
  a.dead = 0.8; // there is not much left of it
  chick.prey = null;
  if (view !== "aerial" || player) return;
  floatAt(chick, "🐤 Yum!");
  playSound("peep");
};

const updateChick = (chick, i, dt) => {
  if (chick.home || chick.caught) return;
  // two for the same one only when there is nothing else
  const isShared = chicks.some((o, k) => k < i && o.prey && o.prey === chick.prey);
  if (!chick.prey || isShared || !pests.includes(chick.prey) || !isPrey(chick.prey)) {
    chick.prey = findPrey(chick);
    if (!chick.prey && chick.peck > 0) chick.peck = 0;
  }
  if (chick.prey) {
    // each one from its own side
    const [px, py] = pestPlace(chick.prey), a = (i / MOST_CHICKS) * TAU, x = px + Math.cos(a) * 0.55, y = py + Math.sin(a) * 0.55;
    if (Math.hypot(x - chick.x, y - chick.y) > CHICK_REACH * (chick.peck ? 1 : 0.3)) {
      chick.to = [x, y];
      chick.peck = 0;
      walkChick(chick, chick.to, CHICK_SPEED, dt);
      return;
    }
    chick.to = null;
    const right = (px - chick.x) * camera.turnCos - (py - chick.y) * camera.turnSin;
    if (Math.abs(right) > 0.05) chick.side = Math.sign(right);
    chick.peck += dt;
    if (chick.peck < PECK_SECONDS) return;
    chick.peck = 0.001;
    eatPest(chick);
    return;
  }
  if (chick.to) {
    walkChick(chick, chick.to, CHICK_SPEED * 0.4, dt);
    if (Math.hypot(chick.to[0] - chick.x, chick.to[1] - chick.y) > 0.1) return;
    chick.to = null;
    chick.wait = 0.8 + Math.random() * 3;
    return;
  }
  // it looks for something in the soil, and then goes to another place
  chick.wait -= dt;
  chick.peck = chick.wait > 0.6 && Math.sin(chick.wait * 3) > 0.2 ? chick.wait : 0;
  if (chick.wait > 0) return;
  chick.peck = 0;
  const plot = PLOTS[spot.plot];
  chick.to = edgeOf(plot, Math.random() * TAU, isOpen(spot.plot) ? 0.3 + Math.random() * 0.85 : 1.16);
};

const updateChicks = (dt) => {
  chicks.forEach((chick, i) => updateChick(chick, i, dt));
};

/* ---------- At the market ---------- */

const chickStall = () => {
  const { street, back, person } = marketLayout(), depth = 0.2;
  const size = person * lerp(0.5, 1, depth);
  return { x: viewW * 0.5, y: lerp(street + viewH * 0.02, back, depth), size, depth, w: size * 0.72 };
};
const isOnStall = ([x, y]) => {
  const s = chickStall();
  return Math.abs(x - s.x) < s.w * 0.75 && y > s.y - s.size * 0.62 && y < s.y + s.size * 0.2;
};

const buyChick = () => {
  const { x, y, size } = chickStall();
  const words = chicks.length >= MOST_CHICKS ? "You have enough chicks" : money < CHICK_PRICE ? `A chick is ${CHICK_PRICE} coins` : "";
  floatText(x, y - size * 0.4, words || "🐤 A new chick for the farm!");
  if (words) return;
  money -= CHICK_PRICE;
  chicks.push(newChick());
  playSound("coins");
  playSound("peep");
  save();
};

const CHICK_SELLER = personOf(0.62);
const drawChickStall = (time) => {
  const { x, y, size, w } = chickStall(), deep = w * 0.2;
  oval(ctx, x, y + deep * 0.5, w * 0.62, deep * 1.1, "rgba(30, 18, 12, 0.3)");
  drawPerson(ctx, x - w * 0.62, y, size * 0.98, SQUATTING, CHICK_SELLER, { side: 1 });
  // a low basket, with its far side behind them
  oval(ctx, x, y - deep * 0.2, w * 0.5, deep, css(shade(CANE, 0.5)));
  const tall = size * 0.2, wide = (tall * CHICK_W) / CHICK_H;
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 6; i++) {
    const beat = time * 1.3 + i * 2.4, hop = calm.matches ? 0 : Math.max(0, Math.sin(beat * 3)) * (Math.sin(beat * 0.7) > 0.4 ? size * 0.03 : 0);
    const px = x + ((i % 3) - 1) * w * 0.27 + (i > 2 ? w * 0.09 : -w * 0.06), py = y + (i > 2 ? deep * 0.5 : -deep * 0.2) - hop;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale((i * 5) % 3 ? 1 : -1, 1);
    ctx.drawImage(chickPictures[Math.sin(beat * 0.9) > 0.75 ? "peck" : "stand"], -wide / 2, -tall, wide, tall);
    ctx.restore();
  }
  ctx.imageSmoothingEnabled = true;
  // the near side is over their feet
  const side = w * 0.5, low = y - deep * 0.2;
  ctx.beginPath();
  ctx.ellipse(x, low, side, deep, 0, 0, Math.PI);
  ctx.lineTo(x - side * 0.86, low + deep * 0.5);
  ctx.ellipse(x, low + deep * 0.8, side * 0.86, deep, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = css(shade(CANE, 0.86));
  ctx.fill();
  ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.strokeStyle = css(shade(CANE, 1.12));
  ctx.beginPath();
  ctx.ellipse(x, low, side, deep, 0, 0, Math.PI);
  ctx.stroke();
  // what they cost
  const tag = String(CHICK_PRICE), tx = x + w * 0.62, ty = y - size * 0.1;
  limb(ctx, [[tx, y + deep * 0.4], [tx, ty]], Math.max(2, w * 0.03), [112, 82, 54]);
  ctx.fillStyle = "#f3e6c4";
  ctx.beginPath();
  ctx.roundRect(tx - 24, ty - 20, 48, 22, 5);
  ctx.fill();
  oval(ctx, tx - 12, ty - 9, 6.5, 6.5, "#c98a16");
  oval(ctx, tx - 12, ty - 9, 4.6, 4.6, "#ffd447");
  ctx.fillStyle = "#3f2816";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(tag, tx - 2, ty - 8);
};

const chickB = document.createElement("button");
chickB.className = "chick";
chickB.addEventListener("click", buyChick);
dealD.append(chickB);
const updateChickButton = () => {
  setHidden(chickB, !!buyerNow() || chicks.length >= MOST_CHICKS);
  setText(chickB, `🐤 Buy a chick · ${CHICK_PRICE}`);
  if (chickB.disabled !== money < CHICK_PRICE) chickB.disabled = money < CHICK_PRICE;
  const title = `They eat the bugs of the farm. You have ${chicks.length} of ${MOST_CHICKS}`;
  if (chickB.title !== title) chickB.title = title;
};
