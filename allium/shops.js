// The money, what it buys, and the street with the three shops. Each thing for
// the house is drawn by house.js, here are only its name, price and use.

const FIRST_MEALS = 3; // each one is eaten when the player wants, see needs.js
// To buy all of it takes from 2 hours, playing fast, to almost 3 without hurry.
// The tools that save time are cheap, so that slow players get them early too
const ITEMS = [
  { id: "hoe", shop: "tools", name: "Hoe", price: 30, words: "Clears the weeds of a new area" },
  { id: "axe", shop: "tools", name: "Axe", price: 200, words: "Cuts the logs and stumps of a new area" },
  { id: "can", shop: "tools", name: "Big watering can", price: 50, words: "Each time you water counts double" },
  { id: "scissors", shop: "tools", name: "Sharp scissors", price: 40, words: "Cut the roots from farther away" },
  { id: "gloves", shop: "tools", name: "Rubber gloves", price: 80, words: "The peel comes off with half of the pull" },
  { id: "bigbasket", shop: "tools", name: "Big basket", price: 140, words: `Carries ${BASKETS.big.room} clean bulbs, the small one only ${BASKETS.small.room}` },
  { id: "pickaxe", shop: "tools", name: "Pickaxe", price: 330, words: "Breaks the rocks of a new area" },
  { id: "umbrella", shop: "tools", name: "Red umbrella", price: 80, words: "More people stop at your place in the market" },
  { id: "cutter", shop: "tools", name: "Root cutter", price: 130, words: "One click cuts all the roots of a bulb" },
  { id: "tub", shop: "tools", name: "Water basket", price: 180, words: "Dirty bulbs float in it and wash themselves" },
  { id: "steel", shop: "tools", name: "Steel tools", price: 450, words: "New areas need half of the work" },
  { id: "rice", shop: "food", name: "Bowl of rice", price: 4, meals: 1, words: "1 meal" },
  { id: "basket", shop: "food", name: "Rice and vegetables", price: 11, meals: 3, words: "3 meals" },
  { id: "sack", shop: "food", name: "Sack of rice", price: 32, meals: 10, words: "10 meals" },
  { id: "lamp", shop: "home", name: "Lamp", price: 60, words: "A warm light for the night" },
  { id: "rug", shop: "home", name: "Rug", price: 160, words: "The floor is cold without it" },
  { id: "table", shop: "home", name: "Table and stools", price: 350, words: "A good place to eat" },
  { id: "bed", shop: "home", name: "Bed", price: 750, words: "Sleep well: the night does not make you hungry" },
  { id: "stove", shop: "home", name: "Stove", price: 1100, words: "Hot meals fill you up completely, and the house is warm" },
  { id: "shelf", shop: "home", name: "Shelf", price: 850, words: "With a vase for an allium" },
  { id: "fan", shop: "home", name: "Fan", price: 1250, words: "The house is fresh in summer" },
  { id: "boiler", shop: "home", name: "Boiler", price: 1800, words: "Hot showers: you get completely clean" },
  { id: "tv", shop: "home", name: "TV", price: 2500, words: "The news say which bulbs they will want tomorrow" },
];
const CLOTHES = [
  { id: "jacket", price: 90, name: "Farmer's jacket", words: "For spring and autumn" },
  { id: "raincoat", price: 260, name: "Raincoat", words: "You stay dry in the rain, but it is stuffy" },
  { id: "summer", price: 130, name: "Summer clothes", words: "Light, with a hat for the sun" },
  { id: "coat", price: 400, name: "Winter coat", words: "Warm, also when it is freezing" },
].map((item) => ({ ...item, shop: "clothes" }));
ITEMS.push(...CLOTHES);
const HOME_ITEMS = ITEMS.filter((item) => item.shop === "home");

const moneyD = document.getElementById("money");
const shopD = document.getElementById("shop");
const shopNameD = document.getElementById("shopName");
const shopMoneyD = document.getElementById("shopMoney");
const shopItemsD = document.getElementById("shopItems");

let money = 0;
let meals = FIRST_MEALS;
let soloBulbs = []; // sizes of the clean solo garlics, they are also in bulbBox
const owned = new Set();

const owns = (id) => id === "shovel" || owned.has(id);

// The clean bulbs that are not a solo garlic, of each size
const plainBox = () => {
  const box = cleanBox();
  for (const size of soloBulbs) box[size]--;
  return box;
};

/* ---------- The wallet ---------- */

const emptyWallet = () => {
  money = 0;
  meals = FIRST_MEALS;
  freshNeeds();
  wearing = "old";
  owned.clear();
  soloBulbs = [];
  chicks = [];
  clearFoxes();
  market.goods.fill(null);
};

const walletData = () => ({ money, meals, needs: needsData(), wearing, chicks: chicks.length, coop: chicksInside(), solo: soloBulbs, owned: [...owned] });

const loadWallet = (data) => {
  money = Math.max(0, Math.floor(data.money) || 0);
  meals = data.meals ?? FIRST_MEALS;
  freshNeeds(data.needs);
  chicks = Array.from({ length: clamp(Math.floor(data.chicks) || 0, 0, MOST_CHICKS) }, (_, i) => (i < data.coop ? sleepingChick() : newChick()));
  for (const id of data.owned || []) if (ITEMS.some((item) => item.id === id)) owned.add(id);
  // before there were clothes to buy, everybody had the jacket
  if (!data.wearing) owned.add("jacket");
  wearing = ownOutfits().includes(data.wearing) ? data.wearing : data.wearing ? "old" : "jacket";
  const box = cleanBox();
  soloBulbs = (data.solo || []).filter((size) => box[size]-- > 0);
};

const updateWallet = () => {
  setText(moneyD, money);
  updateNeedBars();
  updateDeal();
  setHidden(shopD, view !== "shops" || !shopOpen);
  updateHouseButtons();
};

/* ---------- The shop that is open ---------- */

let shopOpen = null;

// The tools and the food, in units, standing on 0, 0
const SMALL_THINGS = {
  hoe: (c) => {
    limb(c, [[-0.5, 0], [0.35, -1.6]], 0.08, [156, 108, 60]);
    limb(c, [[0.35, -1.6], [0.72, -1.42]], 0.13, [150, 160, 168]);
  },
  axe: (c) => {
    limb(c, [[-0.4, 0], [0.22, -1.7]], 0.1, [156, 108, 60]);
    c.beginPath();
    c.moveTo(-0.02, -1.52);
    c.quadraticCurveTo(0.4, -1.42, 0.62, -0.98);
    c.quadraticCurveTo(0.92, -1.28, 0.9, -1.72);
    c.quadraticCurveTo(0.5, -1.62, 0.14, -1.8);
    c.closePath();
    c.fillStyle = "#98a3ac";
    c.fill();
    limb(c, [[0.66, -1.04], [0.86, -1.32], [0.87, -1.66]], 0.06, [214, 224, 232]);
  },
  can: (c) => {
    c.fillStyle = "#4f86a8";
    c.fillRect(-0.45, -0.85, 0.8, 0.85);
    limb(c, [[0.3, -0.3], [0.85, -0.95]], 0.11, [79, 134, 168]);
    limb(c, [[0.75, -1.05], [0.97, -0.85]], 0.12, [120, 170, 198]);
    c.beginPath();
    c.arc(-0.05, -0.85, 0.34, Math.PI, 0);
    c.strokeStyle = "#3a6480";
    c.lineWidth = 0.08;
    c.stroke();
  },
  scissors: (c) => {
    for (const side of [-1, 1]) {
      limb(c, [[side * 0.25, -0.35], [-side * 0.3, -1.6]], 0.11, [176, 186, 194]);
      c.beginPath();
      c.arc(side * 0.33, -0.22, 0.2, 0, TAU);
      c.strokeStyle = "#c8443a";
      c.lineWidth = 0.1;
      c.stroke();
    }
  },
  bigbasket: (c) => {
    c.save();
    c.translate(0, -1.4);
    drawBasketTall(c, 1.4, 1.36, 9);
    c.restore();
  },
  cutter: (c) => {
    for (const side of [-1, 1]) {
      limb(c, [[side * 0.42, 0], [side * 0.34, -0.42], [0, -0.85]], 0.13, [70, 130, 78]);
      c.beginPath();
      c.moveTo(side * -0.02, -0.72);
      c.quadraticCurveTo(-side * 0.46, -1.2, -side * 0.3, -1.85);
      c.quadraticCurveTo(-side * 0.08, -1.35, side * 0.1, -0.9);
      c.closePath();
      c.fillStyle = side > 0 ? "#c9d4dc" : "#98a3ac";
      c.fill();
    }
    blob(c, 0, -0.84, 0.09, 0.09, [70, 78, 86]);
  },
  gloves: (c) => {
    for (const [side, color] of [[1, [214, 160, 40]], [-1, [242, 196, 62]]]) {
      const x = side * 0.36;
      for (let i = 0; i < 4; i++) limb(c, [[x - 0.2 + i * 0.135, -0.8], [x - 0.27 + i * 0.18, -1.42 - (i % 3 ? 0.12 : 0)]], 0.13, color);
      limb(c, [[x + side * 0.2, -0.62], [x + side * 0.46, -1.02]], 0.14, color);
      c.fillStyle = css(color);
      c.beginPath();
      c.roundRect(x - 0.27, -0.95, 0.54, 0.92, 0.12);
      c.fill();
      c.fillStyle = css(shade(color, 0.8));
      c.fillRect(x - 0.3, -0.16, 0.6, 0.13);
    }
  },
  tub: (c) => {
    c.save();
    c.translate(0, -0.95);
    paintBasket(c, 0.95, true);
    for (const [x, y] of [[-0.3, -0.2], [0.28, -0.08]]) {
      blob(c, x, y, 0.2, 0.17, [226, 184, 126]);
      limb(c, [[x, y - 0.12], [x + 0.04, y - 0.3]], 0.07, [196, 148, 92]);
    }
    c.restore();
  },
  pickaxe: (c) => {
    limb(c, [[0, 0], [0, -1.55]], 0.1, [156, 108, 60]);
    c.beginPath();
    c.moveTo(-0.85, -1.15);
    c.quadraticCurveTo(0, -1.95, 0.85, -1.15);
    c.quadraticCurveTo(0, -1.6, -0.85, -1.15);
    c.fillStyle = "#98a3ac";
    c.fill();
  },
  umbrella: (c) => drawUmbrella(c, 0, 0, 1.9, 1.35, [196, 64, 58]),
  steel: (c) => {
    limb(c, [[-0.6, 0], [0.3, -1.6]], 0.08, [156, 108, 60]);
    limb(c, [[0.3, -1.6], [0.65, -1.45]], 0.13, [206, 218, 228]);
    limb(c, [[0.6, 0], [-0.3, -1.5]], 0.08, [156, 108, 60]);
    blob(c, -0.36, -1.6, 0.17, 0.27, [206, 218, 228], -0.5);
  },
  rice: (c) => {
    blob(c, 0, -0.62, 0.55, 0.3, [250, 248, 240]);
    c.beginPath();
    c.arc(0, -0.6, 0.62, 0, Math.PI);
    c.fillStyle = "#4a7fb5";
    c.fill();
    limb(c, [[0.2, -0.75], [0.85, -1.4]], 0.05, [150, 90, 50]);
    limb(c, [[0.32, -0.7], [0.95, -1.28]], 0.05, [150, 90, 50]);
  },
  basket: (c) => {
    drawPile(c, "greens", -0.25, -0.6, 1.1, 3);
    drawPile(c, "tomato", 0.4, -0.62, 0.8, 5);
    c.beginPath();
    c.moveTo(-0.8, -0.65);
    c.lineTo(-0.6, 0);
    c.lineTo(0.6, 0);
    c.lineTo(0.8, -0.65);
    c.closePath();
    c.fillStyle = "#b98a55";
    c.fill();
    limb(c, [[-0.8, -0.65], [0.8, -0.65]], 0.09, [150, 104, 58]);
  },
  sack: (c) => {
    c.beginPath();
    c.moveTo(-0.6, 0);
    c.quadraticCurveTo(-0.8, -0.8, -0.42, -1.4);
    c.lineTo(0.42, -1.4);
    c.quadraticCurveTo(0.8, -0.8, 0.6, 0);
    c.closePath();
    c.fillStyle = "#e6ddc6";
    c.fill();
    limb(c, [[-0.36, -1.32], [0.36, -1.32]], 0.09, [196, 60, 50]);
    c.fillStyle = "#b8433a";
    c.font = "bold 0.4px sans-serif";
    c.textAlign = "center";
    c.fillText("RICE", 0, -0.55);
  },
};

for (const { id } of CLOTHES) SMALL_THINGS[id] = (c) => drawPerson(c, 0, 0, 1.9, STANDING, OUTFITS[id].look);

const drawItemCard = (item) => {
  const image = document.createElement("canvas");
  image.width = 176;
  image.height = 132;
  const c = image.getContext("2d");
  c.lineCap = c.lineJoin = "round";
  const home = HOME_THINGS[item.id];
  const size = home ? 112 / Math.max(home.high, home.wide * 0.72) : 62;
  c.translate(88, 124);
  c.scale(size, size);
  (home ? home.draw : SMALL_THINGS[item.id])(c, 1, true);
  return image;
};

const itemCards = ITEMS.map((item) => {
  const card = document.createElement("button");
  card.className = "item";
  const name = document.createElement("b");
  name.textContent = item.name;
  const words = document.createElement("small");
  words.textContent = item.words;
  const price = document.createElement("span");
  price.className = "price";
  card.append(name, words, price);
  card.addEventListener("click", () => buy(item));
  return { item, card, price };
});

const showShop = () => {
  if (!shopOpen) return;
  const { sign } = SHOP_FRONTS.find((s) => s.id === shopOpen);
  shopNameD.textContent = { TOOLS: "Tools", FOOD: "Food", HOME: "For the house", CLOTHES: "Clothes" }[sign];
  shopMoneyD.textContent = money;
  shopItemsD.replaceChildren(...itemCards.filter(({ item }) => item.shop === shopOpen).map(({ item, card, price }) => {
    if (!card.querySelector("canvas")) card.prepend(drawItemCard(item));
    const has = owns(item.id), clothes = has && item.shop === "clothes";
    card.disabled = clothes ? wearing === item.id : has || money < item.price;
    card.classList.toggle("has", has);
    price.innerHTML = clothes ? (wearing === item.id ? "✓ You wear it" : "Put it on") : has ? "✓ Yours" : `<i class="coin"></i> ${item.price}`;
    return card;
  }));
};

const buy = (item) => {
  if (item.shop === "clothes" && owns(item.id)) {
    wear(item.id);
    showShop();
    return;
  }
  if (money < item.price || owns(item.id)) return;
  money -= item.price;
  if (item.meals) meals += item.meals;
  else owned.add(item.id);
  if (item.shop === "clothes") wearing = item.id;
  playSound("coins");
  playSound("done");
  floatText(viewW / 2, viewH * 0.4, item.meals ? `🍚 +${item.meals}` : `${item.name} bought!`);
  showShop();
  save();
};

const openShop = (id) => {
  shopOpen = id;
  showShop();
  shopD.hidden = !id;
  if (id) shopD.scrollTop = 0;
};
document.getElementById("shopClose").addEventListener("click", () => {
  openShop(null);
  canvas.focus();
});

/* ---------- The street ---------- */

const streetBack = document.createElement("canvas");
let streetKey = "";

const streetLayout = () => {
  const base = viewH * 0.68, n = SHOP_FRONTS.length, w = Math.min(viewW / (n + 0.06), viewH * 0.62), h = Math.min(viewH * 0.36, w * 1.3);
  return { base, w, h, x0: viewW / 2 - (w * n) / 2 };
};
const shopAt = ([x, y]) => {
  const { base, w, h, x0 } = streetLayout();
  const i = Math.floor((x - x0) / w);
  return SHOP_FRONTS[i] && y > base - h * 1.35 && y < base + h * 0.35 ? i : -1;
};

const paintStreet = (c) => {
  const { base, w, h, x0 } = streetLayout();
  drawFarBack(c, base * 0.8);
  for (let i = 0; i < 12; i++) drawTreeAt(c, (i / 11) * viewW, base - h * 0.75, viewH * (0.36 + 0.12 * rand(48, i)), (i + 1) % 4);
  // the houses at both sides of the shops
  for (const [x, wide, color, seed] of [[x0 - w * 0.95, w * 0.95, [206, 186, 160], 61], [x0 + w * SHOP_FRONTS.length, w * 0.95, [178, 190, 196], 62]]) {
    c.fillStyle = css(color);
    c.fillRect(x, base - h * 1.2, wide, h * 1.2);
    c.fillStyle = "#7d4a3c";
    c.fillRect(x - w * 0.03, base - h * 1.27, wide * 1.06, h * 0.09);
    for (const k of [0.16, 0.58]) {
      c.fillStyle = "#4b5a60";
      c.fillRect(x + wide * k, base - h * 0.95, wide * 0.26, h * 0.3);
      c.strokeStyle = "#e8e2d2";
      c.lineWidth = 2;
      c.strokeRect(x + wide * k, base - h * 0.95, wide * 0.26, h * 0.3);
    }
    drawTarp(c, x + wide * 0.05, base - h * 0.55, wide * 0.9, h * 0.13, pickOf([[44, 104, 176], [226, 110, 44]], rand(seed, 1)), seed);
  }
  drawWetGround(c, base);
  SHOP_FRONTS.forEach((shop, i) => {
    const x = x0 + i * w;
    drawShopFront(c, shop, x, base, w * 0.985, h, i + 51);
    // some of what it sells, in front
    const things = ITEMS.filter((item) => item.shop === shop.id).slice(0, 3);
    things.forEach((item, k) => {
      const home = HOME_THINGS[item.id];
      const size = home ? (h * 0.42) / Math.max(home.high, home.wide * 0.9) : h * 0.2;
      c.save();
      c.translate(x + w * (0.2 + 0.3 * k), base + h * 0.06);
      oval(c, 0, 0, w * 0.1, h * 0.02, "rgba(30, 18, 12, 0.3)");
      c.scale(size, size);
      (home ? home.draw : SMALL_THINGS[item.id])(c, 1, true);
      c.restore();
    });
  });
};

const walkers = Array.from({ length: 5 }, (_, i) => ({ seed: 0.13 + i * 0.19, look: personOf(0.13 + i * 0.19) }));

const shopsScene = {
  open: () => openShop(null),
  close: () => {
    shopOpen = null;
  },
  update: () => {},
  draw: (time) => {
    const key = [viewW, viewH, dpr, calendar.season, Math.round(calendar.snow * 6)].join();
    if (key !== streetKey) {
      streetKey = key;
      streetBack.width = canvas.width;
      streetBack.height = canvas.height;
      const c = streetBack.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.lineJoin = c.lineCap = "round";
      paintStreet(c);
    }
    ctx.drawImage(streetBack, 0, 0, viewW, viewH);
    const { base, w, h, x0 } = streetLayout();
    // the people of each shop, and the ones who walk by
    SHOP_FRONTS.forEach((shop, i) => {
      const x = x0 + (i + 0.86) * w, size = h * 0.62;
      drawPerson(ctx, x, base + h * 0.03, size, mixPose(STANDING, REACHING, inSteps(0.1 + 0.1 * Math.sin(time * 1.3 + i * 2), 20)), personOf(0.23 + i * 0.31), { side: -1 });
    });
    const size = h * 0.78;
    const list = walkers.map(({ look, seed }, i) => {
      const way = i % 2 ? 1 : -1, span = viewW + size;
      const x = ((((seed * 7.7 * span + way * time * (38 + i * 7)) % span) + span) % span) - size / 2;
      return { look, way, x, y: base + h * (0.24 + 0.055 * i), phase: time * 7 + i };
    });
    for (const { look, way, x, y, phase } of list) {
      oval(ctx, x, y, size * 0.17, size * 0.035, "rgba(30, 18, 12, 0.28)");
      drawPerson(ctx, x, y, size * look.size, walkingPose(phase), look, { side: way });
    }
    const fx = viewW / 2 + w * 0.02, fy = Math.min(viewH - 130, base + h * 0.62);
    oval(ctx, fx, fy, h * 0.17, h * 0.035, "rgba(30, 18, 12, 0.3)");
    drawPerson(ctx, fx, fy, h * 0.92, mixPose(FROM_BEHIND, BEHIND_BREATH, inSteps(0.5 + 0.5 * Math.sin(time * 1.5), 4)), farmerLook(), { back: true, carry: carryBasket() });
    drawSeasonFall(viewH, time);
    drawDayTint(viewH, 0.75);
    if (daytime.night > 0.2) {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < SHOP_FRONTS.length; i++) drawHalo(x0 + (i + 0.5) * w, base - h * 0.35, w * 0.6, "255, 176, 90", 0.5 * daytime.night);
      ctx.globalCompositeOperation = "source-over";
    }
    if (rain.amount > 0.02) drawRainLines(viewH, time);
  },
  down: (at) => {
    const i = shopAt(at);
    if (i >= 0) openShop(SHOP_FRONTS[i].id);
  },
  move: (at) => (shopAt(at) >= 0 ? "pointer" : "default"),
  key: (e) => {
    if (SHOP_FRONTS[e.key - 1]) openShop(SHOP_FRONTS[e.key - 1].id);
  },
  title: () => ["The shops", ""],
  hint: () => (shopOpen ? "" : money ? "Tap a shop to go in. Going home ends the trip of today" : "No money left. Go home and come back tomorrow"),
};
