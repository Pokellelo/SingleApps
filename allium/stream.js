// Where the bulbs are cleaned: a flat stone at the edge of the stream of the
// farm, between two baskets that stand on the bank. The bank is painted once for
// each size of the screen and season, with a hole where the water is: what moves
// is drawn first and the bank goes over it, so nothing has to be cut out in each
// frame. The mud and the peel that fall in the water go away with it. cleaning.js
// is the work.

const FLOW = 58; // px in a second, in the middle of the stream
const LOW_VIEW = 0.76; // how round things on the ground are, like in the farm

const river = {
  key: "",
  bank: document.createElement("canvas"),
  bed: document.createElement("canvas"), // the water, only as high as it has to be
  bedTop: 0, // px of the screen
  bedHeight: 0,
  hull: null, // the edge of the flat stone at the water: [x, y][]
  stones: [], // the ones in the water: { x, y, w }
  floats: [], // { x, lane, age, life, item }, item is what was taken off or null for mud
  time: 0,
};

/* ---------- Where the water is ---------- */

// The two sides of the stream at a place of the screen. The near one goes down
// around the flat stone
const farSide = ({ far }, x) => far + 5 * Math.sin(x / 83) + 3 * Math.sin(x / 31 + 2);
const nearSide = ({ slab, shore, cove, coveEnds }, x) =>
  lerp(cove, shore, ramp(Math.abs(x - slab.x), ...coveEnds)) + 6 * Math.sin(x / 71 + 1) + 3 * Math.sin(x / 27);
// lane goes from 0, the far side, to 1
const laneAt = (place, x, lane) => lerp(farSide(place, x), nearSide(place, x), lane);

const isInWater = (place, x, y) => {
  const { slab } = place;
  return y > farSide(place, x) && y < nearSide(place, x) && Math.hypot((x - slab.x) / slab.rx, (y - slab.y) / slab.ry) > 1;
};

/* ---------- The picture of the bank ---------- */

const groundFill = (c, tile, wash) => {
  const pattern = c.createPattern(tile, "repeat"), k = 0.72;
  pattern.setTransform(new DOMMatrix([k, 0, 0, k * LOW_VIEW, viewW / 2, 0]));
  return () => {
    c.fillStyle = pattern;
    c.fill();
    c.globalAlpha = wash;
    c.fillStyle = css(calendar.tint);
    c.fill();
    c.globalAlpha = 1;
  };
};

// Between two lines that go from the left to the right of the screen
const tracePart = (c, top, bottom) => {
  const edge = (side) => Array.from({ length: Math.ceil(viewW / 12) + 5 }, (_, i) => [i * 12 - 24, side(i * 12 - 24)]);
  tracePoints(c, edge(top).concat(edge(bottom).reverse()));
};

const paintWaterBed = (c, place) => {
  const { far, shore, cove, u } = place;
  const low = Math.max(shore, cove);
  const water = c.createLinearGradient(0, far, 0, low);
  // the colors of the stream in the farm
  water.addColorStop(0, css(mix([84, 108, 84], [150, 184, 202], calendar.snow * 0.7)));
  water.addColorStop(0.45, css(mix([98, 126, 110], [164, 196, 212], calendar.snow * 0.7)));
  water.addColorStop(1, css(mix([122, 142, 116], [176, 204, 218], calendar.snow * 0.7)));
  c.fillStyle = water;
  c.fillRect(0, 0, viewW, viewH);
  // the stones of the bottom can be seen where it is not deep
  for (let i = 0; i < viewW / 3; i++) {
    const x = rand(301, i) * viewW, deep = rand(302, i) ** 1.7;
    const y = nearSide(place, x) - deep * u * 1.7, r = u * (0.05 + 0.1 * rand(303, i));
    c.globalAlpha = 0.34 * (1 - deep);
    blob(c, x + r * 0.2, y + r * 0.25, r, r * LOW_VIEW * 0.8, [52, 52, 38]);
    blob(c, x, y, r, r * LOW_VIEW * 0.8, mix([142, 134, 106], [96, 98, 84], rand(304, i)));
  }
  // long lights and shadows
  for (let i = 0; i < viewW / 16; i++) {
    const x = rand(305, i) * viewW, lane = rand(306, i), l = u * (0.6 + 1.6 * rand(307, i));
    c.globalAlpha = 0.09;
    blob(c, x, laneAt(place, x, lane), l, u * 0.05, i % 2 ? [220, 236, 222] : [30, 48, 40]);
  }
  c.globalAlpha = 1;
  // the shadow of each side
  for (const [side, color, width] of [[farSide, "rgba(24, 34, 22, 0.3)", 0.5], [nearSide, "rgba(150, 118, 80, 0.32)", 0.34]]) {
    for (const k of [1, 0.5]) {
      c.beginPath();
      for (let x = -20; x < viewW + 32; x += 12) c.lineTo(x, side(place, x));
      c.strokeStyle = color;
      c.lineWidth = u * width * 2 * k;
      c.stroke();
    }
  }
};

// Small leaves of grass that grow over the edge of the dirt
const paintEdgeGrass = (c, side, up) => {
  const dark = inSeason([58, 98, 42]), light = inSeason([116, 156, 70]);
  c.lineCap = "round";
  for (let i = 0; i < viewW / 5; i++) {
    const x = i * 5 + rand(311, i) * 6, y = side(x) + (rand(312, i) - 0.5) * 6;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x, y - up * 5, x + (rand(313, i) - 0.5) * 12, y - up * (6 + 8 * rand(314, i)));
    c.strokeStyle = css(mix(dark, light, rand(315, i)));
    c.lineWidth = 2;
    c.stroke();
  }
};

// The flat stone: its side goes down to the water, and its top is wet
const slabEdge = ({ slab: { x, y, rx, ry } }) =>
  Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * TAU, cos = Math.cos(a), sin = Math.sin(a);
    const out = (0.95 + 0.1 * rand(321, i)) / (Math.abs(cos) ** 2.8 + Math.abs(sin) ** 2.8) ** (1 / 2.8);
    return [x + cos * rx * out * 0.94, y + sin * ry * out * 0.94];
  });
const paintSlab = (c, place) => {
  const { slab: { x, y, rx, ry, tall }, u } = place;
  const edge = slabEdge(place);
  const base = mix([146, 142, 132], [226, 234, 242], calendar.snow * 0.3);
  c.save();
  // its shadow
  c.beginPath();
  tracePoints(c, edge.map(([px, py]) => [px + u * 0.16, py + tall + u * 0.12]));
  c.fillStyle = "rgba(22, 24, 14, 0.36)";
  c.fill();
  for (let d = tall; d > 0; d -= 1.5) {
    c.beginPath();
    tracePoints(c, edge.map(([px, py]) => [px, py + d]));
    c.fillStyle = css(shade(base, lerp(0.58, 0.4, d / tall)));
    c.fill();
  }
  c.beginPath();
  tracePoints(c, edge);
  const top = c.createLinearGradient(x - rx, y - ry, x + rx * 0.6, y + ry);
  top.addColorStop(0, css(shade(base, 1.16)));
  top.addColorStop(1, css(shade(base, 0.9)));
  c.fillStyle = top;
  c.fill();
  c.save();
  c.clip();
  // flat pieces that are a bit higher or lower
  for (let i = 0; i < 7; i++) {
    const px = x + (rand(322, i) - 0.5) * rx * 2, py = y + (rand(323, i) - 0.5) * ry * 2, r = rx * (0.3 + 0.4 * rand(324, i));
    c.beginPath();
    tracePoints(c, Array.from({ length: 7 }, (_, k) => {
      const a = (k / 7) * TAU, out = r * (0.7 + 0.5 * rand(325 + i, k));
      return [px + Math.cos(a) * out, py + Math.sin(a) * out * LOW_VIEW];
    }));
    c.fillStyle = i % 2 ? "rgba(255, 252, 240, 0.07)" : "rgba(40, 38, 34, 0.07)";
    c.fill();
  }
  // grain, and moss near the edge
  for (let i = 0; i < 420; i++) {
    const a = rand(331, i) * TAU, out = Math.sqrt(rand(332, i)), r = u * (0.012 + 0.03 * rand(333, i));
    const mossy = out > 0.86 && rand(334, i) < 0.75;
    c.globalAlpha = mossy ? 0.6 : 0.3;
    blob(c, x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out, r * (mossy ? 2.4 : 1), r * (mossy ? 1.6 : 0.8), mossy ? inSeason([96, 122, 58]) : shade(base, i % 2 ? 0.62 : 1.25));
  }
  c.globalAlpha = 1;
  // cracks
  c.lineWidth = Math.max(1, u * 0.025);
  c.strokeStyle = "rgba(40, 36, 32, 0.4)";
  c.beginPath();
  for (const [x0, y0, dx, dy] of [[-0.95, -0.35, 0.42, 0.16], [0.98, 0.2, -0.4, 0.2], [0.35, -0.98, -0.1, 0.3], [-0.6, 0.98, 0.14, -0.26]]) {
    c.moveTo(x + x0 * rx, y + y0 * ry);
    c.lineTo(x + (x0 + dx * 0.4) * rx, y + (y0 + dy * 0.7) * ry);
    c.lineTo(x + (x0 + dx) * rx, y + (y0 + dy) * ry);
  }
  c.stroke();
  // wet where the work is
  c.save();
  c.translate(x, y + ry * 0.04);
  c.scale(rx * 0.95, ry * 0.95);
  const wet = c.createRadialGradient(0, 0, 0.5, 0, 0, 1);
  wet.addColorStop(0, "rgba(44, 50, 48, 0.28)");
  wet.addColorStop(1, "rgba(44, 50, 48, 0)");
  c.fillStyle = wet;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  oval(c, x - rx * 0.5, y - ry * 0.42, rx * 0.2, ry * 0.05, "rgba(236, 246, 246, 0.2)", -0.3);
  oval(c, x + rx * 0.58, y + ry * 0.4, rx * 0.16, ry * 0.05, "rgba(236, 246, 246, 0.16)", -0.3);
  c.restore();
  // light on the edge
  c.beginPath();
  tracePoints(c, edge);
  c.strokeStyle = "rgba(255, 252, 236, 0.28)";
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();
};

// [name, part of the width, distance to its side of the stream in units, size]
const FAR_BANK = [
  ["bamboo0", 0.13, -0.75, 0.7], ["bamboo1", 0.86, -0.7, 0.7],
  ["bush0", 0.01, -0.5, 1.1], ["bush1", 0.25, -0.55, 1], ["bush2", 0.7, -0.5, 1.1], ["bush0", 0.985, -0.55, 1.2], ["bush2", 0.47, -0.6, 1],
  ["rock1", 0.075, -0.12, 0.95], ["rock4", 0.31, -0.1, 0.7], ["rock2", 0.76, -0.1, 1], ["rock0", 0.93, -0.12, 0.75],
  ["weeds0", 0.17, -0.15, 0.5], ["weeds1", 0.37, -0.12, 0.45], ["weeds2", 0.65, -0.15, 0.5], ["weeds0", 0.83, -0.12, 0.5],
];
const NEAR_BANK = [
  ["rock3", -0.005, 0.75, 1.5], ["rock5", 1.005, 0.7, 1.45], ["rock2", 0.055, 0.95, 0.6], ["rock0", 0.95, 0.95, 0.55],
  ["weeds1", 0.025, 1.25, 0.75], ["weeds2", 0.98, 1.3, 0.75],
];
const IN_WATER = [["rock1", 0.14, 0.5, 0.55], ["rock4", 0.2, 0.62, 0.34], ["rock0", 0.27, 0.3, 0.42], ["rock2", 0.76, 0.36, 0.5], ["rock5", 0.9, 0.55, 0.6], ["rock3", 0.845, 0.68, 0.32]]; // here the third is the lane

const paintBank = (c, place) => {
  const { far, u, slab } = place;
  const near = (x) => nearSide(place, x);
  const farEdge = (x) => farSide(place, x) - u * (0.3 + 0.07 * Math.sin(x / 47));
  const nearEdge = (x) => near(x) + u * (0.62 + 0.12 * Math.sin(x / 59 + 2) + 0.06 * Math.sin(x / 23));
  const paintGrass = groundFill(c, grassTile, calendar.amount), paintDirt = groundFill(c, dirtTile, 0.55 * calendar.snow * calendar.amount);
  const things = [];
  const put = (name, x, y, size) => {
    const { image, w, h } = SEASON_PICTURES[name]();
    things.push({ image, x, y, w: w * u * size, h: h * u * size, flip: name.startsWith("rock") && x > viewW / 2 });
  };

  const water = new Path2D();
  tracePart(water, (x) => farSide(place, x), near);
  c.beginPath();
  c.rect(0, 0, viewW, viewH);
  paintGrass();
  // the far side is already under the trees
  const dark = c.createLinearGradient(0, 0, 0, far);
  dark.addColorStop(0, "rgba(12, 26, 12, 0.6)");
  dark.addColorStop(1, "rgba(12, 26, 12, 0)");
  c.fillStyle = dark;
  c.fillRect(0, 0, viewW, far);

  // the dirt of the bank, with the path that comes from the farm
  const middle = slab.x, wave = (y) => u * 0.12 * Math.sin(y / 37);
  const path = Array.from({ length: 12 }, (_, i) => lerp(slab.y, viewH + 20, i / 11));
  c.beginPath();
  tracePart(c, farEdge, nearEdge);
  tracePoints(c, [...path.map((y) => [middle + u * 1.25 + wave(y), y]), ...path.slice().reverse().map((y) => [middle - u * 1.25 + wave(y + 50), y])]);
  c.strokeStyle = "rgba(48, 30, 16, 0.5)";
  c.lineWidth = u * 0.1;
  c.stroke();
  paintDirt();
  paintEdgeGrass(c, farEdge, -0.7);
  paintEdgeGrass(c, (x) => (Math.abs(x - middle) < u * 1.35 ? viewH + 40 : nearEdge(x)), 1);
  // wet dirt, and the line where the water starts
  for (const [width, alpha] of [[0.4, 0.2], [0.2, 0.28]]) {
    c.lineWidth = u * width;
    c.strokeStyle = `rgba(48, 30, 16, ${alpha})`;
    c.stroke(water);
  }
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "black";
  c.fill(water);
  c.globalCompositeOperation = "source-over";

  // little stones on the bank
  for (let i = 0; i < viewW / 26; i++) {
    const x = rand(341, i) * viewW, y = near(x) + u * (0.1 + 0.5 * rand(342, i)), r = u * (0.04 + 0.08 * rand(343, i));
    if (Math.abs(x - middle) < slab.rx) continue;
    blob(c, x + r * 0.3, y + r * 0.3, r, r * 0.7, [66, 46, 32]);
    blob(c, x, y, r, r * 0.7, mix([150, 144, 132], [112, 104, 94], rand(344, i)));
  }

  for (const [name, x, dy, size] of FAR_BANK) put(name, x * viewW, farSide(place, x * viewW) + dy * u, size);
  for (const [name, x, dy, size] of NEAR_BANK) put(name, x * viewW, near(x * viewW) + dy * u, size);
  if (viewH - place.shore > u * 4)
    for (const [name, x, size] of [["bush1", 0.24, 0.85], ["weeds1", 0.3, 0.6], ["bush2", 0.77, 0.8], ["weeds0", 0.7, 0.6]]) put(name, x * viewW, viewH + u * 0.15, size);
  river.stones = [];
  for (const [name, part, lane, size] of IN_WATER) {
    const x = part * viewW, w = u * size;
    if (Math.abs(x - slab.x) < slab.rx + w * 1.5) continue;
    const y = laneAt(place, x, lane) + w * 0.6;
    put(name, x, y, size);
    river.stones.push({ x, y: y - w * 0.3, w });
  }
  // and two that hold the flat one
  for (const [name, side, dy, size] of [["rock4", -1, 0.12, 0.62], ["rock1", 1, 0.2, 0.7], ["rock0", 1, -0.12, 0.4]]) {
    const x = slab.x + side * (slab.rx + u * (size === 0.4 ? 0.95 : 0.34));
    put(name, x, near(x) + (dy + 0.3) * u, size);
  }
  river.hull = slabEdge(place).map(([x, y]) => [x, y + (y > slab.y ? slab.tall : 0)]);

  things.sort((a, b) => a.y - b.y);
  for (const { x, y, w } of things) oval(c, x + w * 0.06, y - w * 0.04, w * 0.42, w * 0.13, "rgba(14, 22, 10, 0.32)");
  let slabDone = false;
  for (const { image, x, y, w, h, flip } of things) {
    if (!slabDone && y > slab.y) {
      slabDone = true;
      paintSlab(c, place);
    }
    c.save();
    c.translate(x, y);
    if (flip) c.scale(-1, 1);
    c.drawImage(image, -w / 2, -h, w, h);
    c.restore();
  }
};

const updateBank = (place) => {
  const key = [viewW, viewH, dpr, calendar.season, Math.round(calendar.amount * 4), Math.round(calendar.snow * 4)].join();
  if (key === river.key) return;
  river.key = key;
  river.bedTop = Math.max(0, Math.floor(place.far - 12));
  river.bedHeight = Math.ceil(Math.max(place.shore, place.cove) + 14) - river.bedTop;
  river.bank.width = river.bed.width = canvas.width;
  river.bank.height = canvas.height;
  river.bed.height = Math.round(river.bedHeight * dpr);
  const water = river.bed.getContext("2d", { alpha: false }), c = river.bank.getContext("2d");
  water.setTransform(dpr, 0, 0, dpr, 0, -river.bedTop * dpr);
  paintWaterBed(water, place);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  inDetail(place.u * dpr, () => paintBank(c, place));
};

/* ---------- What the water takes away ---------- */

const addFloat = (place, x, y, more) => {
  const top = farSide(place, x);
  river.floats.push({ x, lane: clamp((y - top) / (nearSide(place, x) - top), 0.04, 0.96), age: 0, life: 5, item: null, ...more });
};

// The dirty water goes from the stone to the stream
const addMud = (place) => {
  if (calm.matches || river.floats.length > 60) return;
  const { slab } = place, a = lerp(-2.7, 0.15, Math.random());
  addFloat(place, slab.x + Math.cos(a) * slab.rx, slab.y + Math.sin(a) * slab.ry, { life: 2.5 + Math.random() * 2, size: 0.7 + 0.6 * Math.random() });
};

// What was taken off the bulb came down at x, y. False if that is not water
const letFloat = (place, x, y, more) => {
  if (calm.matches || !isInWater(place, x, y)) return false;
  addFloat(place, x, y, { life: 9, ...more });
  return true;
};

const updateStream = (dt) => {
  if (!calm.matches) river.time += dt;
  for (const f of river.floats) {
    f.age += dt;
    f.x += FLOW * dt * lerp(0.6, 1.15, Math.sin(f.lane * Math.PI));
  }
  river.floats = river.floats.filter((f) => f.age < f.life && f.x < viewW + 150);
};

const drawFloat = (place, { x, lane, age, life, item, size, radius, turn, middle }) => {
  const y = laneAt(place, x, lane), left = 1 - age / life;
  if (!item) {
    const r = place.u * size * (0.25 + 0.7 * (1 - left));
    oval(ctx, x, y, r * 1.7, r * 0.6, `rgba(84, 54, 30, ${0.34 * left})`);
    oval(ctx, x - r * 0.2, y, r, r * 0.36, `rgba(84, 54, 30, ${0.38 * left})`);
    return;
  }
  const bob = Math.sin(river.time * 2.2 + lane * 20);
  const far = radius * lerp(0.9, 0.55, ramp(age, 0, 1.2)); // smaller than in the hand
  oval(ctx, x, y + far * 0.06, far * 0.5, far * 0.4, `rgba(24, 38, 30, ${0.2 * ramp(left, 0, 0.25)})`);
  ctx.save();
  ctx.translate(x, y + bob * 2);
  ctx.scale(far, far * LOW_VIEW);
  ctx.rotate(turn + age * 0.25 + bob * 0.05);
  ctx.translate(-middle, 0);
  ctx.globalAlpha = 0.92 * ramp(left, 0, 0.25);
  drawPeelPiece(item, 0.5);
  ctx.restore();
};

/* ---------- Drawing ---------- */

const drawStream = (place) => {
  updateBank(place);
  const { slab, u } = place, { time } = river;
  ctx.drawImage(river.bed, 0, river.bedTop, viewW, river.bedHeight);
  for (const f of river.floats) if (!f.item) drawFloat(place, f);

  // lights that go with the water
  ctx.lineCap = ctx.lineJoin = "round";
  const count = Math.min(110, Math.round(viewW / 13)), span = viewW + 200;
  for (const [part, alpha, width] of [[0, 0.16, 3], [1, 0.3, 2], [2, 0.5, 1.4]]) {
    ctx.beginPath();
    for (let i = part; i < count; i += 3) {
      const lane = 0.04 + 0.92 * rand(351, i), speed = FLOW * (0.8 + 0.4 * rand(352, i)) * lerp(0.6, 1.15, Math.sin(lane * Math.PI));
      const x = ((rand(353, i) * span + time * speed) % span) - 100;
      const long = u * (0.25 + 0.6 * rand(354, i)) * (part === 2 ? 0.55 : 1), wave = 2 * Math.sin(time * 1.3 + i);
      ctx.moveTo(x, laneAt(place, x, lane) + wave);
      ctx.quadraticCurveTo(x + long / 2, laneAt(place, x + long / 2, lane) - wave * 0.4, x + long, laneAt(place, x + long, lane) + wave * 0.6);
    }
    ctx.strokeStyle = `rgba(226, 240, 232, ${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // the water opens behind each stone
  ctx.beginPath();
  for (const { x, y, w } of river.stones)
    for (const side of [-1, 1])
      for (const k of [0, 1]) {
        const way = (time * 0.5 + k / 2) % 1, x0 = x + w * (0.5 + way * 1.1), y0 = y + side * w * (0.42 + way * 0.22);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + w * 0.6, y0 + side * w * 0.1);
      }
  ctx.strokeStyle = "rgba(236, 246, 240, 0.4)";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // foam at the edges: around the stones, the flat one and the bank
  for (const { x, y, w } of river.stones) {
    ctx.beginPath();
    ctx.ellipse(x, y, w * (1.08 + 0.03 * Math.sin(time * 2 + x)), w * 0.42, 0, 0, TAU);
    ctx.strokeStyle = "rgba(236, 246, 240, 0.42)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const [grow, alpha, width] of [[0.012, 0.55, 2.5], [0.035 + 0.03 * ((time * 0.35) % 1), 0.3 * (1 - ((time * 0.35) % 1)), 2]]) {
    ctx.beginPath();
    tracePoints(ctx, river.hull.map(([x, y], i) => {
      const k = 1 + grow + 0.008 * Math.sin(time * 1.7 + i * 1.9);
      return [slab.x + (x - slab.x) * k, slab.y + (y - slab.y) * k];
    }));
    ctx.strokeStyle = `rgba(236, 246, 240, ${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.beginPath();
  for (let x = -20; x < viewW + 32; x += 16) ctx.lineTo(x, nearSide(place, x) - 5 - 2.5 * Math.sin(time * 1.1 + x / 40));
  ctx.strokeStyle = "rgba(236, 246, 240, 0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // drops of rain
  const drops = Math.round(rain.amount * (1 - calendar.snow) * (viewW / 22));
  ctx.lineWidth = 1.2;
  for (let i = 0; i < drops; i++) {
    const beat = time * 1.5 + rand(361, i), turn = Math.floor(beat) % 50, way = beat % 1;
    const x = rand(362 + turn, i) * viewW, y = laneAt(place, x, rand(420 + turn, i));
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + way * 13, (2 + way * 13) * 0.6, 0, 0, TAU);
    ctx.strokeStyle = `rgba(226, 240, 248, ${0.55 * (1 - way)})`;
    ctx.stroke();
  }
  for (const f of river.floats) if (f.item) drawFloat(place, f);
  ctx.drawImage(river.bank, 0, 0, viewW, viewH);
};

/* ---------- The baskets ---------- */

// Woven like the one of the market, seen from higher. r is half of its width
const BASKET_MOUTH = 0.7; // how round it is
const basketPictures = { dry: { image: null, r: 0 }, wet: { image: null, r: 0 } };
const paintBasket = (c, r, wet = false) => {
  const at = (t, k) => { // t goes around the front from left to right, k from the mouth to the floor
    const half = lerp(1, 0.8, k) * r, a = Math.PI * (1 - t);
    return [Math.cos(a) * half, r * (0.66 * k - 0.16) + Math.sin(a) * half * lerp(BASKET_MOUTH, 0.58, k)];
  };
  const row = (k, from = 0, to = 1) => Array.from({ length: 17 }, (_, i) => at(lerp(from, to, i / 16), k));
  c.beginPath();
  tracePoints(c, row(0).concat(row(1).reverse()));
  const straw = c.createLinearGradient(-r, 0, r, 0);
  straw.addColorStop(0, "#a87a48");
  straw.addColorStop(0.35, "#b98a55");
  straw.addColorStop(1, "#6f4a2a");
  c.fillStyle = straw;
  c.fill();
  c.lineCap = "round";
  c.beginPath();
  const rows = 8, stitches = 22;
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < stitches; i++) {
      const t = (i + (k % 2) / 2) / stitches;
      c.moveTo(...at(t, (k + 0.6) / rows));
      c.lineTo(...at(Math.min(1, t + 0.55 / stitches), (k + 0.66) / rows));
    }
  c.strokeStyle = "rgba(60, 34, 16, 0.5)";
  c.lineWidth = r * 0.034;
  c.stroke();
  // darker near the ground
  c.beginPath();
  tracePoints(c, row(0.8).concat(row(1).reverse()));
  c.fillStyle = "rgba(40, 22, 10, 0.24)";
  c.fill();
  // the ropes to carry it
  c.strokeStyle = wet ? "#4f93b8" : "#cf6a72";
  c.lineWidth = r * 0.05;
  for (const t of [0.3, 0.7]) {
    c.beginPath();
    c.moveTo(...at(t, 0));
    c.quadraticCurveTo(...at(t + (t - 0.5) * 0.2, 0.5), ...at(t, 0.92));
    c.stroke();
  }
  // the mouth
  oval(c, 0, -r * 0.16, r, r * BASKET_MOUTH, "#8a5f34");
  c.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    c.moveTo(Math.cos(a) * r * 0.9, -r * 0.16 + Math.sin(a) * r * 0.9 * BASKET_MOUTH);
    c.lineTo(Math.cos(a + 0.1) * r * 0.98, -r * 0.16 + Math.sin(a + 0.1) * r * 0.98 * BASKET_MOUTH);
  }
  c.strokeStyle = "#c79a60";
  c.lineWidth = r * 0.055;
  c.stroke();
  oval(c, 0, -r * 0.16, r * 0.87, r * 0.87 * BASKET_MOUTH, "#3a2415");
  if (!wet) {
    oval(c, r * 0.03, -r * 0.08, r * 0.78, r * 0.7 * BASKET_MOUTH, "#4d3119");
    return;
  }
  const water = c.createLinearGradient(0, -r * 0.7, 0, r * 0.5);
  water.addColorStop(0, "#3f6f74");
  water.addColorStop(1, "#7db3b0");
  oval(c, 0, -r * 0.115, r * 0.84, r * 0.82 * BASKET_MOUTH, water);
  oval(c, -r * 0.3, -r * 0.42, r * 0.26, r * 0.05, "rgba(236, 250, 250, 0.35)", -0.2);
};

// They move slowly, and only their upper part is out of the water
const drawFloating = (x, y, r, list) => {
  const { time } = river;
  const ring = (rx, ry, cx, cy, alpha) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = `rgba(232, 248, 248, ${alpha})`;
    ctx.stroke();
  };
  ctx.lineWidth = Math.max(1, r * 0.014);
  for (let i = 0; i < 2; i++) {
    const way = (time * 0.22 + i / 2) % 1;
    ring(r * (0.12 + 0.66 * way), r * (0.12 + 0.66 * way) * BASKET_MOUTH, x, y - r * 0.115, 0.3 * (1 - way));
  }
  list.sort((a, b) => a.y - b.y);
  for (const { x: bx, y: by, size, turn, bulb, gold } of list) {
    const bob = Math.sin(time * 1.6 + turn * 3), cx = bx + Math.sin(time * 0.5 + turn) * r * 0.03, cy = by + bob * r * 0.018;
    oval(ctx, cx, cy + size * 0.5, size * 1.15, size * 0.6, "rgba(16, 44, 48, 0.3)");
    drawMiniBulb(cx, cy, size, Math.sin(turn * 2) * 0.55 + bob * 0.06, bulb, gold);
    oval(ctx, cx, cy + size * 0.82, size * 1.16, size * 0.62, "rgba(104, 158, 158, 0.72)");
    ring(size * (1.2 + 0.05 * bob), size * 0.58, cx, cy + size * 0.72, 0.4);
  }
};

// bulbs: { cm, bulb, gold }[]. wet: it is the one with water
const drawBasket = ([x, y], r, bulbs, label, wet = false) => {
  const basketPicture = basketPictures[wet ? "wet" : "dry"];
  // it is painted again only when the size of the screen changes; when a bulb
  // falls in it, it gets a bit bigger for a moment
  if (!basketPicture.image || Math.abs(basketPicture.r / (r * dpr) - 1) > 0.12) {
    basketPicture.r = r * dpr;
    basketPicture.image = document.createElement("canvas");
    basketPicture.image.width = basketPicture.image.height = Math.ceil(basketPicture.r * 2.2);
    const c = basketPicture.image.getContext("2d");
    c.setTransform(1, 0, 0, 1, basketPicture.r * 1.1, basketPicture.r * 1.1);
    paintBasket(c, basketPicture.r, wet);
  }
  oval(ctx, x + r * 0.16, y + r * 0.62, r * 0.98, r * 0.5, "rgba(20, 16, 8, 0.36)");
  ctx.drawImage(basketPicture.image, x - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2);
  const list = bulbs.map(({ cm, bulb, gold }, i) => {
    const a = i * 2.39996 + 0.6, far = 0.5 * Math.sqrt((i + 0.3) / Math.max(4, bulbs.length)) * r;
    return { x: x + Math.cos(a) * far, y: y - r * 0.12 + Math.sin(a) * far * BASKET_MOUTH, size: r * 0.26 * bulbScale(cm), turn: a * 1.7, bulb, gold };
  });
  if (wet) drawFloating(x, y, r, list);
  else for (const b of list) drawMiniBulb(b.x, b.y, b.size, b.turn, b.bulb, b.gold);

  ctx.save();
  ctx.font = `bold ${Math.max(13, Math.min(18, r * 0.2))}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(label).width + 22, ly = y + r * 0.86;
  ctx.fillStyle = "rgba(20, 28, 16, 0.85)";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, ly, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.fillText(label, x, ly + 13.5);
  ctx.restore();
};
