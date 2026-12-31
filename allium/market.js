// The market: the farmer lays the clean bulbs on a sheet on the ground, and the
// people who walk by stop, look and make an offer. The street, the stalls and
// the other sellers are one picture, drawn again only when something changes.

// What a bulb of each size is worth on a normal day
const PRICES = { small: 2, medium: 5, large: 9, giant: 16 };
const SOLO_PRICE = 40; // a solo garlic of any size, see finds.js
const WANTED_PRICE = 1.5; // the size that everybody wants that day
const ROWS = 3, COLUMNS = 5; // of bulbs on the sheet
const MOST_BUYERS = 3; // at the same time
const HURRY_SECONDS = 24; // until a buyer who waits for an answer leaves

const dealD = document.getElementById("deal");

const market = {
  goods: Array(ROWS * COLUMNS).fill(null), // { size, solo, seed, drop }, drop: 1 in the hand, 0 on the sheet
  people: [],
  next: 0, // seconds until somebody comes
  flights: [], // bulbs and coins in the air
  hand: 0, // 1 to 0, the farmer moves
  held: -1, // seconds with the finger on the basket
  sold: 0, // money of this visit
};

const sizeNamed = (id) => BULB_SIZES.find((s) => s.id === id);
const wantedOn = (day) => BULB_SIZES[Math.floor(rand(17, day + 3) * BULB_SIZES.length)].id;

const worthOf = ({ size, solo }) =>
  (solo ? SOLO_PRICE : PRICES[size] * (size === wantedOn(calendar.day) ? WANTED_PRICE : 1)) * calendar.price;

/* ---------- The place ---------- */

const marketLayout = () => {
  const wide = Math.min(viewW * 0.56, viewH * 0.66);
  const front = viewH - (viewH < 500 ? 24 : 190);
  const deep = Math.min(wide * 0.34, viewH * 0.19);
  const person = Math.min(viewH * 0.36, viewW * 0.66);
  const x = viewW * (viewH < 500 ? 0.6 : 0.5);
  return { x, wide, front, deep, back: front - deep, person, unit: wide / 12, street: viewH * 0.4 };
};
const slotAt = (i) => {
  const { x, wide, back, deep } = marketLayout();
  const row = Math.floor(i / COLUMNS), t = (row + 0.62) / ROWS;
  const half = lerp(0.41, 0.49, t) * wide;
  return [x + (((i % COLUMNS) + 0.5) / COLUMNS - 0.5) * 2 * half * 0.92, back + deep * t];
};
const basketAt = () => {
  const { x, wide, front, deep } = marketLayout();
  const most = Math.min(wide * 0.3, 150), w = most * basketNow().market;
  // the bottom of the small one is in the same place
  return { x: Math.min(viewW - most * 0.5, x + wide * 0.5 + most * 0.62), y: front - deep * 0.95 + (most - w) * 1.05, w, h: w * 1.05 };
};

/* ---------- The goods ---------- */

// What is still in the basket: { size, solo }[], the best ones first
const inBasketLeft = () => {
  const box = plainBox(), solos = [...soloBulbs];
  for (const g of market.goods) {
    if (!g) continue;
    if (g.solo) solos.splice(solos.indexOf(g.size), 1);
    else box[g.size]--;
  }
  return [
    ...solos.map((size) => ({ size, solo: true })),
    ...[...BULB_SIZES].reverse().flatMap(({ id }) => Array.from({ length: Math.max(0, box[id]) }, () => ({ size: id, solo: false }))),
  ];
};

const layBulb = () => {
  const slot = market.goods.indexOf(null);
  // some of each size, so that there is something for everybody
  const left = inBasketLeft();
  const laid = (size) => market.goods.filter((g) => g && !g.solo && g.size === size).length;
  const next = left.find((b) => b.solo) || left.slice().sort((a, b) => laid(a.size) - laid(b.size))[0];
  if (slot < 0 || !next) return false;
  market.goods[slot] = { ...next, seed: Math.random(), drop: 1 };
  market.hand = 1;
  playSound("basket");
  return true;
};
const layAll = () => {
  while (layBulb());
};

// Bulbs that were planted or sold in another way are not here anymore
const checkGoods = () => {
  const box = plainBox(), solos = [...soloBulbs];
  market.goods = market.goods.map((g) => {
    if (!g) return null;
    if (g.solo) return solos.includes(g.size) && solos.splice(solos.indexOf(g.size), 1) ? g : null;
    return box[g.size]-- > 0 ? g : null;
  });
};

/* ---------- The people ---------- */

const comeBy = () => {
  const seed = Math.random();
  const way = Math.random() < 0.5 ? 1 : -1;
  const depth = 0.15 + Math.random() * 0.6; // 0 at the shops, 1 at the sheet
  market.people.push({
    seed, look: personOf(seed), side: way, x: way > 0 ? -0.12 : 1.12, depth, lane: depth, speed: 0.055 + Math.random() * 0.035,
    phase: Math.random() * 6, state: "walk", age: 0, decided: false, bend: 0, place: 0, offer: null, bag: false, word: "", wordAge: 9,
  });
};

const say = (p, word) => {
  p.word = word;
  p.wordAge = 0;
};

const buyerNow = () => market.people.find((p) => p.state === "ask");

// They want some of what they see. most is a secret: how much they would pay
const makeOffer = (p) => {
  const here = market.goods.map((g, i) => ({ g, i })).filter(({ g }) => g && !market.people.some((o) => o.offer && o.offer.items.includes(g)));
  if (!here.length) return null;
  const wanted = wantedOn(calendar.day);
  const weight = ({ g }) => (g.solo ? 2.5 : g.size === wanted ? 3 : 1);
  let roll = Math.random() * here.reduce((sum, b) => sum + weight(b), 0);
  const first = here.find((b) => (roll -= weight(b)) < 0) || here[0];
  const same = here.filter(({ g }) => !g.solo && g.size === first.g.size);
  const items = first.g.solo ? [first.g] : same.slice(0, 1 + Math.floor(Math.random() ** 1.4 * 4)).map(({ g }) => g);
  const fair = items.reduce((sum, g) => sum + worthOf(g), 0);
  const most = fair * (0.95 + Math.random() * 0.55);
  return { items, most, price: Math.max(1, Math.round(most * (0.62 + Math.random() * 0.26))), last: false };
};

const leaveMarket = (p) => {
  p.state = "leave";
  p.offer = null;
  p.age = 0;
};

const sellTo = (p) => {
  const { items, price } = p.offer;
  for (const g of items) {
    const i = market.goods.indexOf(g);
    if (i < 0) continue;
    market.flights.push({ kind: "bulb", solo: g.solo, from: slotAt(i), to: placeOf(p, 0.5), age: -market.flights.length * 0.03 });
    market.goods[i] = null;
    bulbBox[g.size]--;
    if (g.solo) soloBulbs.splice(soloBulbs.indexOf(g.size), 1);
  }
  const at = document.getElementById("money").getBoundingClientRect();
  for (let i = 0; i < Math.min(8, 1 + price / 4); i++)
    market.flights.push({ kind: "coin", from: placeOf(p, 0.45), to: [at.x + at.width / 2, at.y + at.height / 2], age: -0.15 - i * 0.05 });
  money += price;
  market.sold += price;
  market.hand = 1;
  p.bag = true;
  playSound("coins");
  say(p, pick(["Thank you!", "Very fresh!", "See you!", "😊"]));
  leaveMarket(p);
  save();
};

const askMore = (p) => {
  const { offer } = p;
  const more = Math.max(offer.price + 1, Math.round(offer.price * 1.22));
  if (more <= offer.most) {
    offer.price = more;
    p.age = Math.min(p.age, HURRY_SECONDS * 0.5);
    say(p, pick(["Hmm, all right", "Fine, but no more", "OK…"]));
    playSound("plop");
  } else if (Math.random() < 0.5) {
    offer.last = true;
    say(p, "That is all I have");
  } else {
    say(p, "Too expensive!");
    leaveMarket(p);
  }
};

const refuse = (p) => {
  say(p, "Maybe another day");
  leaveMarket(p);
};

// Where a person is on the screen, and how big. up: 0 feet, 1 head
const sizeAt = (depth) => marketLayout().person * lerp(0.5, 1, depth);
const placeOf = (p, up = 0) => {
  const { street, back } = marketLayout();
  return [p.x * viewW, lerp(street + viewH * 0.02, back - 4, p.depth) - sizeAt(p.depth) * up * lerp(1, 0.7, p.bend)];
};

// How many people go to the market at each hour, 1 is a normal one
const HOURS = [[0, 0.08], [5, 0.12], [7, 0.9], [9, 1.25], [12, 0.9], [15, 0.85], [17, 1.1], [19, 0.55], [21, 0.18], [24, 0.08]];
const hourNow = () => (daytime.clock * 24 + SUNRISE_HOUR) % 24;
const hourCrowd = () => {
  const hour = hourNow(), i = HOURS.findIndex(([h]) => h > hour), [h0, n0] = HOURS[i - 1], [h1, n1] = HOURS[i];
  return lerp(n0, n1, (hour - h0) / (h1 - h0));
};
// What the weather leaves of them. Under the umbrella there is some shelter
const weatherCrowd = () => 1 - rain.amount * lerp(0.6, 0.4, calendar.snow) * (owns("umbrella") ? 0.5 : 1);
const heatCrowd = () => 1 - 0.3 * ramp(airHeat(), 29, 34) - 0.25 * ramp(-airHeat(), 2, 12);
const crowd = () => hourCrowd() * calendar.people * weatherCrowd() * heatCrowd();

const crowdWords = () => {
  const now = crowd();
  if (now > 1.1) return "many people";
  if (now > 0.7) return "";
  const why = [[hourCrowd(), hourNow() < 7 && hourNow() > 4 ? "it is very early" : "it is late"], [weatherCrowd(), calendar.snow > 0.5 ? "it is snowing" : "it is raining"], [heatCrowd() * Math.min(1, calendar.people), airHeat() > 20 ? "it is too hot" : "it is cold"]];
  return `${now > 0.3 ? "few people" : "almost nobody"}, ${why.sort((a, b) => a[0] - b[0])[0][1]}`;
};

const interest = () => {
  const goods = market.goods.filter(Boolean);
  if (!goods.length) return 0;
  const kinds = new Set(goods.map((g) => g.size)).size;
  return Math.min(0.92, 0.3 + 0.09 * kinds + 0.012 * goods.length + (owns("umbrella") ? 0.2 : 0)) * charm() * lerp(0.7, 1.05, clamp(crowd()));
};

// In front of the sheet, or nothing when there are enough people
const freePlace = () => {
  const busy = market.people.filter((o) => ["come", "look", "ask"].includes(o.state));
  return busy.length < MOST_BUYERS ? [0, 1, 2].find((i) => !busy.some((o) => o.place === i)) : undefined;
};

const updatePerson = (p, dt) => {
  p.age += dt;
  p.wordAge += dt;
  p.phase += dt * 8;
  const { x, wide } = marketLayout();
  if (p.state === "walk") {
    p.x += p.side * p.speed * (p.hurry || 1) * dt * Math.min(1.6, 900 / viewW + 0.3);
    // in front of the sheet they look at the bulbs, only once
    if (!p.decided && (p.x * viewW - x) * p.side > -wide * 0.55) {
      p.decided = true;
      const place = freePlace();
      if (place !== undefined && Math.random() < interest()) {
        p.state = "come";
        p.place = place;
      } else if (needs.clean < LOW && Math.random() < 0.5) say(p, pick(["Phew!", "What a smell!", "🤢"]));
    }
    return;
  }
  if (p.state === "come") {
    const to = (x + [0, -0.33, 0.33][p.place] * wide) / viewW;
    const dx = to - p.x, dy = 0.94 - p.depth;
    if (Math.abs(dx) > 0.004) p.side = Math.sign(dx);
    p.x += clamp(dx, -0.16 * dt, 0.16 * dt);
    p.depth += clamp(dy, -0.5 * dt, 0.5 * dt);
    if (Math.abs(dx) < 0.004 && Math.abs(dy) < 0.01) {
      p.state = "look";
      p.age = 0;
      p.side = p.x * viewW < x ? 1 : -1;
    }
    return;
  }
  if (p.state === "look") {
    p.bend = Math.min(1, p.bend + dt * 2.4);
    if (p.age < 1.5 || buyerNow()) return;
    p.offer = makeOffer(p);
    p.age = 0;
    if (p.offer) {
      p.state = "ask";
      playSound("plop");
    } else leaveMarket(p);
    return;
  }
  if (p.state === "ask") {
    if (p.age > HURRY_SECONDS) {
      say(p, "I have to go");
      leaveMarket(p);
    }
    return;
  }
  // it leaves, back to the lane
  p.bend = Math.max(0, p.bend - dt * 3 * (p.hurry || 1));
  if (p.bend > 0) return;
  p.depth += clamp(p.lane - p.depth, -0.35 * dt, 0.35 * dt);
  p.x += p.side * 0.085 * (p.hurry || 1) * dt * Math.min(1.6, 900 / viewW + 0.3);
};

/* ---------- The picture of the street ---------- */

const marketBack = document.createElement("canvas");
let marketKey = "";

// A pile of vegetables of the other sellers
const drawPile = (c, kind, x, y, w, seed) => {
  const dice = (i) => rand(seed, i);
  const tones = {
    greens: [[62, 122, 44], [150, 196, 82]], tomato: [[196, 48, 34], [236, 92, 58]], carrot: [[222, 112, 34], [244, 152, 62]],
    potato: [[158, 118, 72], [204, 166, 112]], cabbage: [[150, 186, 110], [216, 232, 176]], squash: [[52, 84, 44], [170, 160, 70]],
  }[kind];
  const n = { greens: 70, carrot: 16 }[kind] || 15;
  for (let i = 0; i < n; i++) {
    const t = i / n, px = x + (dice(i) - 0.5) * w * (1 - 0.35 * t), py = y - t * w * 0.34 + dice(i + 50) * w * 0.06;
    const color = mix(tones[0], tones[1], dice(i + 90) * 0.7 + t * 0.3);
    if (kind === "greens") blob(c, px, py, w * 0.12, w * 0.035, color, (dice(i + 130) - 0.5) * 2.2);
    else if (kind === "carrot") blob(c, px, py, w * 0.15, w * 0.035, color, (dice(i + 130) - 0.5) * 0.7);
    else {
      const r = w * { tomato: 0.075, potato: 0.08, cabbage: 0.14, squash: 0.13 }[kind];
      blob(c, px, py, r, r * 0.86, shade(color, 0.72));
      blob(c, px - r * 0.12, py - r * 0.14, r * 0.84, r * 0.7, color);
    }
  }
};

const drawUmbrella = (c, x, y, w, h, color) => {
  limb(c, [[x, y], [x, y - h]], w * 0.022, [96, 98, 104]);
  const n = 6, top = y - h - w * 0.2;
  for (let i = 0; i < n; i++) {
    const a = x + (i / n - 0.5) * w, b = x + ((i + 1) / n - 0.5) * w;
    c.beginPath();
    c.moveTo(x, top);
    c.quadraticCurveTo((x + a) / 2 + (a - x) * 0.2, top + w * 0.03, a, y - h);
    c.lineTo(a, y - h + w * 0.05);
    c.quadraticCurveTo((a + b) / 2, y - h + w * 0.03, b, y - h + w * 0.05);
    c.lineTo(b, y - h);
    c.quadraticCurveTo((x + b) / 2 + (b - x) * 0.2, top + w * 0.03, x, top);
    c.fillStyle = css(shade(color, 1.16 - i * 0.09));
    c.fill();
  }
};

// Cloth that hangs over the front of a shop
const drawTarp = (c, x, y, w, h, color, seed) => {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.lineTo(x + w * 1.03, y + h);
  for (let i = 8; i >= 0; i--) c.lineTo(x - w * 0.03 + (i / 8) * w * 1.06, y + h * (1 + 0.16 * rand(seed, i)));
  c.closePath();
  const cloth = c.createLinearGradient(0, y, 0, y + h * 1.1);
  cloth.addColorStop(0, css(shade(color, 1.12)));
  cloth.addColorStop(0.72, css(shade(color, 0.92)));
  cloth.addColorStop(0.76, css(shade(color, 0.68)));
  cloth.addColorStop(1, css(shade(color, 0.8)));
  c.fillStyle = cloth;
  c.fill();
  c.beginPath();
  for (let i = 1; i < 9; i++) {
    c.moveTo(x + (i / 9) * w, y);
    c.lineTo(x - w * 0.03 + (i / 9) * w * 1.06, y + h);
  }
  c.strokeStyle = "rgba(255, 255, 255, 0.13)";
  c.lineWidth = 1;
  c.stroke();
};

// Things in front of a shop: boxes, bags and baskets of any color
const drawClutter = (c, x, y, w, h, seed) => {
  for (let i = 0; i < 46; i++) {
    const t = i / 46, s = h * (0.12 + 0.13 * rand(seed, i));
    const px = x + rand(seed + 1, i) * (w - s), py = y - h * (1 - t) * 0.85 - s;
    c.fillStyle = css(shade(pick2(seed + i), 0.62 + 0.4 * t));
    c.fillRect(px, py, s * (0.8 + rand(seed + 2, i)), s);
    c.fillStyle = "rgba(255, 255, 255, 0.16)";
    c.fillRect(px, py, s * 0.8, s * 0.22);
  }
};
const pick2 = (i) => pickOf([[190, 48, 44], [214, 156, 60], [70, 112, 160], [196, 190, 178], [92, 130, 84], [156, 96, 62], [208, 92, 70]], rand(29, i));

const drawMotorbike = (c, x, y, s, color) => {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineCap = "round";
  for (const wx of [-0.38, 0.4]) {
    c.beginPath();
    c.arc(wx, -0.16, 0.14, 0, TAU);
    c.strokeStyle = "#1e1e22";
    c.lineWidth = 0.055;
    c.stroke();
    blob(c, wx, -0.16, 0.05, 0.05, [150, 152, 158]);
  }
  limb(c, [[-0.38, -0.16], [-0.05, -0.2], [0.16, -0.24], [0.32, -0.52]], 0.09, shade(color, 0.7));
  limb(c, [[0.4, -0.16], [0.3, -0.56]], 0.05, [120, 122, 128]);
  limb(c, [[-0.42, -0.42], [0.02, -0.44]], 0.11, [34, 34, 40]);
  limb(c, [[-0.4, -0.34], [-0.05, -0.33], [0.1, -0.26]], 0.1, color);
  limb(c, [[0.2, -0.3], [0.3, -0.54]], 0.12, color);
  limb(c, [[0.24, -0.62], [0.36, -0.58]], 0.035, [40, 40, 44]);
  blob(c, 0.37, -0.5, 0.045, 0.05, [250, 240, 200]);
  c.restore();
};

const drawTreeAt = (c, x, y, s, i) => {
  limb(c, [[x, y], [x + s * 0.02, y - s * 0.6]], s * 0.07, [98, 84, 70]);
  const { image } = crownSprite(i);
  c.drawImage(image, x - s * 0.5, y - s * 1.2, s, s);
};

// The shops of the street, in the market and in the view of the shops
const SHOP_FRONTS = [
  { id: "tools", sign: "TOOLS", color: [38, 128, 160], tarp: [44, 104, 176], wall: [196, 190, 172] },
  { id: "food", sign: "FOOD", color: [196, 44, 40], tarp: [226, 110, 44], wall: [172, 204, 184] },
  { id: "clothes", sign: "CLOTHES", color: [138, 66, 140], tarp: [186, 92, 150], wall: [210, 196, 214] },
  { id: "home", sign: "HOME", color: [52, 122, 72], tarp: [58, 128, 92], wall: [222, 206, 170] },
];

const drawShopFront = (c, { sign, color, tarp, wall }, x, y, w, h, seed) => {
  c.fillStyle = css(wall);
  c.fillRect(x, y - h * 1.32, w, h * 1.32);
  c.fillStyle = "rgba(70, 60, 50, 0.14)"; // rain marks on the wall
  for (let i = 0; i < 7; i++) c.fillRect(x + rand(seed, i) * w * 0.94, y - h * 1.32, w * 0.04, h * (0.1 + 0.3 * rand(seed + 1, i)));
  c.fillStyle = "#241c1c"; // inside
  c.fillRect(x + w * 0.04, y - h * 0.72, w * 0.92, h * 0.72);
  const glow = c.createLinearGradient(0, y - h * 0.72, 0, y);
  glow.addColorStop(0, "rgba(255, 206, 130, 0.32)");
  glow.addColorStop(1, "rgba(255, 206, 130, 0)");
  c.fillStyle = glow;
  c.fillRect(x + w * 0.04, y - h * 0.72, w * 0.92, h * 0.72);
  drawClutter(c, x + w * 0.05, y, w * 0.9, h * 0.5, seed);
  for (const k of [0.2, 0.5, 0.8]) { // red lanterns
    blob(c, x + w * k, y - h * 0.5, h * 0.035, h * 0.042, [226, 56, 40]);
    blob(c, x + w * k, y - h * 0.505, h * 0.016, h * 0.03, [255, 150, 90]);
  }
  drawTarp(c, x, y - h * 0.86, w, h * 0.2, tarp, seed);
  c.fillStyle = css(color);
  c.fillRect(x + w * 0.05, y - h * 1.17, w * 0.9, h * 0.29);
  c.strokeStyle = "rgba(255, 255, 255, 0.75)";
  c.lineWidth = Math.max(1, h * 0.012);
  c.strokeRect(x + w * 0.07, y - h * 1.15, w * 0.86, h * 0.25);
  c.fillStyle = "#fff6d8";
  c.font = `bold ${h * 0.17}px sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(sign, x + w / 2, y - h * 1.02, w * 0.8);
};

const drawFarBack = (c, base) => {
  const sky = c.createLinearGradient(0, 0, 0, base);
  sky.addColorStop(0, "#b9ccd6");
  sky.addColorStop(1, "#e4e8e2");
  c.fillStyle = sky;
  c.fillRect(0, 0, viewW, viewH);
  for (const [k, color] of [[0.44, "#9fb5b4"], [0.3, "#7f9c90"]].entries()) {
    c.beginPath();
    c.moveTo(0, base);
    for (let x = 0; x <= viewW + 20; x += 20) {
      const wave = 0.5 + 0.3 * Math.sin(x / 190 + k * 2.4) + 0.2 * Math.sin(x / 67 + k);
      c.lineTo(x, base * (1 - color[0] * 1.5 * (0.5 + 0.5 * wave)));
    }
    c.lineTo(viewW, base);
    c.fillStyle = color[1];
    c.fill();
  }
};

const drawWetGround = (c, from) => {
  const ground = c.createLinearGradient(0, from, 0, viewH);
  ground.addColorStop(0, "#9a8a78");
  ground.addColorStop(0.3, "#82694f");
  ground.addColorStop(1, "#6a4f39");
  c.fillStyle = ground;
  c.fillRect(0, from, viewW, viewH - from);
  const deep = viewH - from;
  for (let i = 0; i < 9; i++) { // puddles
    const t = 0.08 + 0.9 * rand(31, i), w = viewW * 0.11 * (0.4 + t);
    c.fillStyle = "rgba(196, 210, 214, 0.2)";
    c.beginPath();
    c.ellipse(rand(32, i) * viewW, from + t * deep, w, w * 0.13, 0, 0, TAU);
    c.fill();
  }
  for (let i = 0; i < 520; i++) {
    const t = rand(33, i), s = (0.5 + t) * Math.min(5, viewW * 0.004);
    const leaf = i % 9 === 0;
    blob(c, rand(34, i) * viewW, from + t * t * deep, s * (leaf ? 2.2 : 1), s * (leaf ? 0.8 : 0.5),
      leaf ? pickOf([[150, 108, 56], [122, 132, 60], [96, 66, 42]], rand(35, i)) : mix([70, 50, 36], [170, 148, 122], rand(36, i)), rand(37, i) * 3);
  }
  if (calendar.snow > 0.05) {
    c.fillStyle = `rgba(238, 243, 248, ${0.45 * calendar.snow})`;
    c.fillRect(0, from, viewW, deep);
  }
};

const paintMarket = (c) => {
  const { street, person, back, front, wide, x } = marketLayout();
  drawFarBack(c, street);
  const high = viewH * 0.2, w = Math.max(high * 1.15, viewW / 7);
  for (let i = 0; i < 14; i++) drawTreeAt(c, (i / 13) * viewW, street - high * 0.4, viewH * (0.24 + 0.1 * rand(38, i)), i % 4);
  const count = Math.ceil(viewW / w);
  for (let i = 0; i < count; i++) {
    const shop = SHOP_FRONTS[(i + 1) % SHOP_FRONTS.length];
    drawShopFront(c, { ...shop, tarp: pickOf([[44, 104, 176], [226, 110, 44], [58, 128, 92], [60, 120, 190]], rand(39, i)) }, viewW / 2 - (count * w) / 2 + i * w, street, w * 0.985, high, i + 41);
  }
  drawWetGround(c, street);

  // the sellers at both sides of the lane, bigger when they are nearer
  const stalls = [[0.05, 0.12, 0], [0.93, 0.16, 1], [0.2, 0.05, 2], [0.8, 0.06, 3], [-0.01, 0.62, 4], [1.0, 0.56, 5]];
  for (const [sx, depth, i] of stalls.sort((a, b) => a[1] - b[1])) {
    const y = lerp(street + viewH * 0.02, back, depth), s = person * lerp(0.5, 1, depth), px = sx * viewW;
    const side = sx < 0.5 ? 1 : -1;
    if (i !== 3) drawUmbrella(c, px - side * s * 0.16, y, s * 1.55, s * 1.12, i % 2 ? [70, 74, 96] : [54, 58, 72]);
    drawPerson(c, px - side * s * 0.12, y, s * 0.98, SQUATTING, personOf(i * 0.37 + 0.11), { side });
    c.fillStyle = i % 2 ? "#e9e5da" : "#c25b48";
    c.beginPath();
    tracePoints(c, [[px + side * s * 0.12, y - s * 0.02], [px + side * s * 1.02, y - s * 0.02], [px + side * s * 1.12, y + s * 0.2], [px + side * s * 0.02, y + s * 0.2]]);
    c.fill();
    const kinds = ["greens", "tomato", "cabbage", "carrot", "potato", "squash", "greens"];
    for (let k = 0; k < 3; k++) drawPile(c, kinds[(i * 2 + k) % 7], px + side * s * (0.28 + k * 0.3), y + s * 0.12, s * 0.3, i * 7 + k);
  }
  if (viewW > 760) {
    drawMotorbike(c, viewW * 0.31, street + viewH * 0.045, person * 0.62, [196, 44, 44]);
    drawMotorbike(c, viewW * 0.69, street + viewH * 0.05, person * 0.62, [214, 220, 226]);
  }

  // the sheet, woven
  const half = wide / 2;
  c.save();
  c.fillStyle = "rgba(30, 18, 10, 0.28)";
  c.beginPath();
  tracePoints(c, [[x - half * 0.85, back + 5], [x + half * 0.87, back + 5], [x + half * 1.03, front + 8], [x - half * 1.01, front + 8]]);
  c.fill();
  c.beginPath();
  tracePoints(c, [[x - half * 0.86, back], [x - half * 0.2, back - 3], [x + half * 0.85, back + 1], [x + half * 0.94, lerp(back, front, 0.5)], [x + half * 1.01, front], [x + half * 0.3, front + 4], [x - half, front + 1]]);
  const cloth = c.createLinearGradient(x - half, back, x + half, front);
  cloth.addColorStop(0, "#f2f0e8");
  cloth.addColorStop(1, "#d8d5ca");
  c.fillStyle = cloth;
  c.fill();
  c.clip();
  c.beginPath();
  for (let i = 0; i <= 60; i++) {
    c.moveTo(x + (i / 60 - 0.5) * wide * 0.86, back - 4);
    c.lineTo(x + (i / 60 - 0.5) * wide * 1.02, front + 5);
  }
  for (let i = 0; i <= 22; i++) {
    c.moveTo(x - half * 1.1, lerp(back, front, i / 22));
    c.lineTo(x + half * 1.1, lerp(back, front, i / 22));
  }
  c.strokeStyle = "rgba(120, 116, 104, 0.16)";
  c.lineWidth = 1;
  c.stroke();
  for (const [a, b] of [[-0.35, -0.2], [0.24, 0.32]]) { // where it was folded
    limb(c, [[x + a * wide, back], [x + b * wide, front]], 5, [206, 203, 192]);
  }
  c.restore();
  if (owns("umbrella")) drawUmbrella(c, x - half * 1.02, back - 6, wide * 0.72, person * 1.02, [196, 64, 58]);
};

const drawMarketBack = () => {
  const key = [viewW, viewH, dpr, calendar.season, Math.round(calendar.snow * 6), owns("umbrella")].join();
  if (key !== marketKey) {
    marketKey = key;
    marketBack.width = canvas.width;
    marketBack.height = canvas.height;
    const c = marketBack.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineJoin = c.lineCap = "round";
    paintMarket(c);
  }
  ctx.drawImage(marketBack, 0, 0, viewW, viewH);
};

/* ---------- The moving parts ---------- */

const holdBag = (c, body) => {
  const [hx, hy] = body[8];
  c.beginPath();
  c.moveTo(hx - 0.02, hy);
  c.quadraticCurveTo(hx - 0.09, hy + 0.1, hx - 0.05, hy + 0.16);
  c.quadraticCurveTo(hx + 0.01, hy + 0.19, hx + 0.07, hy + 0.15);
  c.quadraticCurveTo(hx + 0.1, hy + 0.08, hx + 0.02, hy);
  c.closePath();
  c.fillStyle = "rgba(70, 150, 214, 0.88)";
  c.fill();
};

const drawBubble = (x, y, draw, w, h, from = 8) => {
  const left = clamp(x - w / 2, from, viewW - w - 8);
  ctx.fillStyle = "#fffdf6";
  ctx.beginPath();
  ctx.roundRect(left, y - h, w, h, 12);
  ctx.moveTo(x - 7, y - 1);
  ctx.lineTo(x, y + 11);
  ctx.lineTo(x + 7, y - 1);
  ctx.fill();
  draw(left, y - h / 2);
};

const drawPersonAt = (p) => {
  const [x, y] = placeOf(p);
  const size = sizeAt(p.depth) * p.look.size;
  oval(ctx, x, y, size * 0.17, size * 0.035, "rgba(30, 18, 12, 0.28)");
  const walking = p.state === "walk" || p.state === "come" || (p.state === "leave" && !p.bend);
  const down = p.seed < 0.45 ? SQUATTING : BENDING;
  drawPerson(ctx, x, y, size, walking ? walkingPose(p.phase) : mixPose(STANDING, down, inSteps(ramp(p.bend, 0, 1), 6)), p.look, { side: p.side, hold: p.bag ? holdBag : null });
};

const drawTalk = (p) => {
  const [x, top] = placeOf(p, 1.08);
  const y = Math.max(top, viewH < 500 ? 40 : 170);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  if (p.wordAge < 1.7 && p.word) {
    ctx.font = "bold 14px sans-serif";
    const w = ctx.measureText(p.word).width + 22;
    drawBubble(x, y, (left, middle) => {
      ctx.fillStyle = "#26301f";
      ctx.fillText(p.word, left + 11, middle + 1);
    }, w, 30);
  } else if (p.offer) {
    const { items, price } = p.offer;
    const w = items.length * 22 + 74;
    drawBubble(x, y, (left, middle) => {
      const scale = { small: 6.5, medium: 8, large: 9.5, giant: 11 }[items[0].size];
      items.forEach((g, i) => drawMiniBulb(left + 19 + i * 22, middle + 3, scale, TILT, null, g.solo));
      ctx.fillStyle = "#c98a16";
      ctx.beginPath();
      ctx.arc(left + w - 45, middle, 8, 0, TAU);
      ctx.fill();
      oval(ctx, left + w - 45, middle, 6, 6, "#ffd447");
      ctx.fillStyle = "#26301f";
      ctx.font = "bold 17px sans-serif";
      ctx.fillText(price, left + w - 33, middle + 1);
      // the time that is left
      ctx.fillStyle = "rgba(60, 50, 30, 0.16)";
      ctx.fillRect(left + 12, middle + 17, w - 24, 3);
      ctx.fillStyle = p.age > HURRY_SECONDS * 0.7 ? "#d9502c" : "#5da84e";
      ctx.fillRect(left + 12, middle + 17, (w - 24) * (1 - p.age / HURRY_SECONDS), 3);
    }, w, 42);
  }
};

const drawMarket = (time) => {
  const { x, wide, front, deep, person, unit } = marketLayout();
  drawMarketBack();
  const people = market.people.slice().sort((a, b) => a.depth - b.depth);
  // the chicks are in the lane, somebody can walk behind them
  const { depth } = chickStall();
  people.filter((p) => p.depth < depth).forEach(drawPersonAt);
  drawChickStall(time);
  people.filter((p) => p.depth >= depth).forEach(drawPersonAt);

  // the bulbs on the sheet; the ones that somebody wants move a bit
  const asked = buyerNow();
  market.goods.forEach((g, i) => {
    if (!g) return;
    const [sx, sy] = slotAt(i);
    const size = unit * { small: 0.42, medium: 0.54, large: 0.67, giant: 0.8 }[g.size];
    const wantedNow = asked && asked.offer.items.includes(g);
    const up = g.drop * 46 + (wantedNow && !calm.matches ? Math.abs(Math.sin(time * 5)) * 5 : 0);
    oval(ctx, sx + size * 0.12, sy + size * 0.12, size * 1.05, size * 0.42, "rgba(50, 36, 22, 0.25)");
    ctx.globalAlpha = 1 - g.drop * 0.6;
    drawMiniBulb(sx, sy - size * 0.55 - up, size, (g.seed - 0.5) * 0.9, null, g.solo);
    ctx.globalAlpha = 1;
  });

  const b = basketAt();
  const left = inBasketLeft();
  oval(ctx, b.x, b.y + b.h, b.w * 0.44, b.w * 0.1, "rgba(30, 18, 10, 0.32)");
  ctx.save();
  ctx.translate(b.x, b.y);
  drawBasketTall(ctx, b.w, b.h, left.length);
  for (const side of [-1, 1]) { // the ropes to carry it
    ctx.beginPath();
    ctx.moveTo(side * b.w * 0.2, b.w * 0.13);
    ctx.quadraticCurveTo(side * b.w * 0.3, b.h * 0.7, side * b.w * 0.18, b.h * 0.86);
    ctx.strokeStyle = "#cf6a72";
    ctx.lineWidth = Math.max(3, b.w * 0.035);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(30, 20, 12, 0.75)";
  ctx.beginPath();
  ctx.roundRect(-17, b.h * 0.42, 34, 22, 8);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(left.length, 0, b.h * 0.42 + 12);
  ctx.restore();

  // the farmer, down behind a corner of the sheet
  const fx = Math.max(person * 0.2, x - wide * 0.5 - person * 0.2), fy = front - deep * 0.12;
  const breath = 0.04 + 0.04 * Math.sin(time * 1.4);
  const giving = SQUATTING.map((q) => [...q]);
  giving[8] = [0.36, -0.36];
  giving[7] = [0.18, -0.38];
  giving[10] = [0.33, -0.3];
  giving[9] = [0.14, -0.32];
  // with a hand up while the farmer calls
  const calling = SQUATTING.map((q) => [...q]);
  calling[8] = [0.27, -0.8];
  calling[7] = [0.2, -0.58];
  const wave = calm.matches ? 1 : 0.85 + 0.15 * Math.sin(time * 14);
  const farmerNow = calls.age < 1.1
    ? mixPose(SQUATTING, calling, inSteps(ramp(calls.age, 0, 0.15) * (1 - ramp(calls.age, 0.85, 1.1)) * wave, 12))
    : mixPose(SQUATTING, giving, inSteps(Math.max(breath, market.hand), 16));
  oval(ctx, fx, fy, person * 0.2, person * 0.05, "rgba(30, 18, 12, 0.3)");
  drawPerson(ctx, fx, fy, person * 1.02, farmerNow, farmerLook());

  for (const f of market.flights) {
    if (f.age < 0) continue;
    const t = ramp(f.age, 0, 0.7);
    const px = lerp(f.from[0], f.to[0], t), py = lerp(f.from[1], f.to[1], t) - Math.sin(t * Math.PI) * 50;
    if (f.kind === "bulb") drawMiniBulb(px, py, unit * 0.5 * (1 - 0.5 * t), t * 4, null, f.solo);
    else {
      oval(ctx, px, py, 8, 8, "#c98a16");
      oval(ctx, px, py, 5.6, 5.6, "#ffd447");
    }
  }
  drawSeasonFall(viewH, time);
  drawDayTint(viewH, 0.75);
  if (daytime.night > 0.2) {
    ctx.globalCompositeOperation = "lighter";
    for (const k of [0.12, 0.38, 0.62, 0.88]) drawHalo(viewW * k, viewH * 0.33, viewH * 0.16, "255, 170, 80", 0.4 * daytime.night);
    drawHalo(x, front - deep, wide * 0.5, "255, 180, 100", 0.3 * daytime.night);
    ctx.globalCompositeOperation = "source-over";
  }
  if (rain.amount > 0.02) {
    ctx.fillStyle = `rgba(22, 34, 58, ${0.2 * rain.amount})`;
    ctx.fillRect(0, 0, viewW, viewH);
    drawRainLines(viewH, time);
  }
  people.forEach(drawTalk);
  drawCall(fx, fy - person * 0.82);
};

/* ---------- Buttons ---------- */

const dealBs = ["yes", "more", "no"].map((id) => {
  const b = document.createElement("button");
  b.className = id;
  b.addEventListener("click", () => dealWith(id));
  dealD.append(b);
  return b;
});
const dealWith = (id) => {
  const p = buyerNow();
  if (!p) {
    if (id === "yes") layAll();
  } else if (id === "yes") sellTo(p);
  else if (id === "no") refuse(p);
  else if (!p.offer.last) askMore(p);
};

const updateDeal = () => {
  setHidden(dealD, view !== "market");
  updateCallButtons();
  if (dealD.hidden) return;
  const p = buyerNow();
  const canLay = market.goods.includes(null) && inBasketLeft().length > 0;
  setText(dealBs[0], p ? `Sell for ${p.offer.price}` : "Lay out the bulbs");
  setText(dealBs[1], "Ask for more");
  setText(dealBs[2], "No, thanks");
  setHidden(dealBs[0], !p && !canLay);
  setHidden(dealBs[1], !p || !!p.offer.last);
  setHidden(dealBs[2], !p);
  updateChickButton();
};

const itemsText = (items) => {
  if (items[0].solo) return "a solo garlic";
  const name = `${sizeNamed(items[0].size).name.toLowerCase()} bulb`;
  return items.length === 1 ? `a ${name}` : `${items.length} ${name}s`;
};

const marketScene = {
  open: () => {
    checkGoods();
    market.people = [];
    market.flights = [];
    market.next = 0;
    market.sold = 0;
    quietCalls();
    // some are already on the way
    for (let i = 0; i < Math.round(3 * Math.min(1.4, crowd())); i++) {
      comeBy();
      market.people[i].x = 0.1 + Math.random() * 0.8;
      market.people[i].decided = true;
    }
  },
  close: () => {
    market.held = -1;
  },
  update: (dt) => {
    updateCalls(dt);
    market.next -= dt * calmPart();
    if (market.next <= 0 && market.people.length < 9) {
      comeBy();
      market.next = (1.1 + Math.random() * 2) / Math.max(0.07, crowd());
    }
    market.hand = Math.max(0, market.hand - dt * 2.5);
    for (const g of market.goods) if (g) g.drop = Math.max(0, g.drop - dt * 5);
    for (const f of market.flights) f.age += dt;
    market.flights = market.flights.filter((f) => f.age < 0.72);
    for (const p of [...market.people]) updatePerson(p, dt);
    market.people = market.people.filter((p) => p.x > -0.2 && p.x < 1.2);
    // the finger stays on the basket: one after another
    if (market.held >= 0) {
      market.held += dt;
      if (market.held > 0.45) {
        market.held -= 0.13 / handSpeed();
        layBulb();
      }
    }
  },
  draw: drawMarket,
  down: ([x, y]) => {
    if (isOnStall([x, y])) {
      buyChick();
      return;
    }
    const b = basketAt();
    if (Math.abs(x - b.x) < b.w * 0.6 && y > b.y - b.w * 0.25 && y < b.y + b.h * 1.05) {
      market.held = 0;
      if (!layBulb()) floatText(b.x, b.y, inBasketLeft().length ? "The sheet is full" : "The basket is empty");
      return;
    }
    // back to the basket, unless somebody is asking for it
    const { unit } = marketLayout();
    const i = market.goods.findIndex((g, k) => g && Math.hypot(x - slotAt(k)[0], y - slotAt(k)[1] + unit * 0.3) < unit * 0.75);
    if (i >= 0 && !market.people.some((p) => p.offer && p.offer.items.includes(market.goods[i]))) {
      market.goods[i] = null;
      playSound("plop");
    }
  },
  up: () => {
    market.held = -1;
  },
  move: ([x, y]) => {
    const b = basketAt();
    return isOnStall([x, y]) || (Math.abs(x - b.x) < b.w * 0.6 && y > b.y - b.w * 0.25 && y < b.y + b.h) ? "pointer" : "default";
  },
  key: (e) => {
    const call = Object.keys(CALLS)[e.key - 1];
    if (call && !e.repeat) callOut(call);
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    const p = buyerNow();
    if (p) sellTo(p);
    else layBulb();
  },
  title: () => {
    const p = buyerNow();
    if (p) return [`“I want ${itemsText(p.offer.items)}”`, `Offers ${p.offer.price}${p.offer.last ? " · last price" : ""}`];
    return ["The market", `They want ${sizeNamed(wantedOn(calendar.day)).name.toLowerCase()} bulbs${crowdWords() && " · " + crowdWords()}`];
  },
  hint: () => {
    if (callHint()) return callHint();
    if (buyerNow()) return "";
    const laid = market.goods.some(Boolean);
    if (!laid && !inBasketLeft().length) return cleanTotal() ? "" : market.sold ? "All sold! The shops are open to you now" : "You have no clean bulbs to sell. You can still go to the shops";
    if (!laid) return "Place your bulbs on the sheet: tap the basket";
    if (crowd() < 0.3) return hourNow() > 18 || hourNow() < 5 ? "Few come at night. The best hours are in the morning" : "Wait for better weather to sell more";
    return needs.clean < LOW ? "You are dirty and few people stop. Wash at home" : "Call the people, but do not overdo it";
  },
};
