// Rare things that some dug up bulbs hide: a worm in the dirt, or a twin
// bulb or a solo garlic under the peel. Solo garlic is real: the bulb is one round
// clove, and people pay a lot for it. It is never a big one. The worm shows itself a little before it is found.

const FINDS = [
  { id: "solo", chance: 0.07, under: 5.5, word: "🧄 Solo garlic! Only one clove" }, // under: cm
  { id: "twin", chance: 0.08, word: "Twin bulbs! Two in one" },
  { id: "worm", chance: 0.12, word: "A worm! It feeds your garden" },
];
const TWIN_SIZE = 0.72; // the second bulb, compared to the first
const WORM_SECONDS = 5.5;
const WORM_JUMP = 0.65; // seconds, from the bulb to the stone

const noFinds = () => Object.fromEntries(FINDS.map(({ id }) => [id, 0]));

let finds = noFinds(); // how many of each, since the beginning
let worms = []; // { from, to, turn, age } on the stone, in px

// What a new dirty bulb hides, mostly nothing
const hideFind = (cm) => {
  let roll = Math.random();
  for (const { id, chance, under = 99 } of FINDS) if (cm < under && (roll -= chance) < 0) return id;
  return null;
};

const showFind = (bulb) => {
  const { id, word } = FINDS.find((f) => f.id === bulb.find);
  bulb.found = true;
  finds[id]++;
  const { middle: [x, y], radius } = tableLayout();
  floatText(x, y - radius * 1.15, word);
  playSound(id);
  if (id !== "worm") addSparks(x, y, 18, ["#ffffff", id === "solo" ? "#e3b9dc" : "#ffe9c2"], true);
  save();
};

// It jumps out and goes back to the garden, where it is good for the soil
const freeWorm = (bulb, from) => {
  const { middle: [x, y], radius } = tableLayout();
  const side = from[0] < x ? -1 : 1;
  worms.push({ from, to: [x + side * radius * 1.15, y + radius * 0.95], turn: side > 0 ? 0.4 : Math.PI - 0.4, age: 0 });
  for (const p of plants) if (!p.dying) p.water = Math.min(MAX_WATER, p.water + WATER_SECONDS);
  showFind(bulb);
};

const updateWorms = (dt) => {
  for (const w of worms) w.age += dt;
  worms = worms.filter((w) => w.age < WORM_SECONDS);
};

/* ---------- Drawing ---------- */

// The head is at 0, 0 and looks to the right. bend goes on to make it crawl
const drawWorm = (bend) => {
  const body = Array.from({ length: 10 }, (_, k) => [-k * 5.5, Math.sin(bend - k * 0.75) * 3.6 * Math.min(1, 0.4 + k * 0.2)]);
  const line = (points, color, width) => {
    traceRoot(points);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.lineCap = ctx.lineJoin = "round";
  line(body, "#7d4238", 12);
  line(body, "#e7a091", 9);
  line(body.slice(3, 5), "#f6c5b6", 9);
  for (const side of [-1, 1]) oval(ctx, 1.5, body[0][1] + side * 2.3, 1.3, 1.5, "#2a1512");
};

const drawWorms = () => {
  for (const { from, to, turn, age } of worms) {
    const jump = Math.min(1, age / WORM_JUMP);
    const far = Math.max(0, age - WORM_JUMP) * 48;
    const x = lerp(from[0], to[0], jump) + Math.cos(turn) * far;
    const y = lerp(from[1], to[1], jump) + Math.sin(turn) * far - Math.sin(jump * Math.PI) * 70;
    ctx.save();
    ctx.globalAlpha = 1 - ramp(age, WORM_SECONDS - 0.8, WORM_SECONDS);
    ctx.translate(x, y);
    ctx.rotate(turn);
    if (jump === 1) oval(ctx, -22, 5, 30, 7, "rgba(40, 14, 14, 0.18)");
    drawWorm(age * 9);
    ctx.restore();
  }
};

// Two that grew together, with their tips near each other so that both fit
// under the same peel. The one at the right is behind
const TWINS = [
  { x: 0.37, y: 0.08, turn: -0.24, wide: 0.56, tall: 0.82 },
  { x: -0.37, y: 0.08, turn: 0.24, wide: 0.63, tall: 0.92 },
];

// Each one has half of the roots, at its own base. t goes from -0.5 to 0.5.
// Gives where the root starts and its direction
const twinRoot = (t) => {
  const { x, y, turn, wide, tall } = TWINS[t < 0 ? 1 : 0];
  const across = t < 0 ? t * 2 + 0.5 : t * 2 - 0.5;
  const px = across * 0.5 * wide, py = (BULB_BOTTOM - 0.08) * tall;
  const c = Math.cos(turn), s = Math.sin(turn);
  return [x + px * c - py * s, y + px * s + py * c, Math.PI / 2 + turn - across * 1.7];
};

const drawTwins = () => {
  for (const { x, y, turn, wide, tall } of TWINS) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(wide, tall);
    drawCleanBulb();
    ctx.restore();
  }
};

// One smooth round clove with a short tip and purple stripes
const drawSolo = () => {
  const side = (way) => {
    ctx.bezierCurveTo(way * 0.16, -0.86, way * 0.92, -0.72, way * 0.92, 0.06);
    ctx.bezierCurveTo(way * 0.92, 0.62, way * 0.5, BULB_BOTTOM, 0, BULB_BOTTOM);
  };
  ctx.beginPath();
  for (const way of [1, -1]) {
    ctx.moveTo(0, -1.12);
    side(way);
  }
  ctx.fillStyle = roundColor([255, 249, 238], [214, 176, 172]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineCap = "round";
  for (const [across, from, to] of [[-0.78, 0.5, -0.5], [-0.46, 0.72, -0.2], [-0.14, 0.76, -0.66], [0.2, 0.74, -0.3], [0.5, 0.68, -0.72], [0.8, 0.46, -0.36]]) {
    ctx.beginPath();
    ctx.moveTo(across * 0.72, from);
    ctx.quadraticCurveTo(across * 1.24, 0, across * Math.min(1, 0.25 + 0.7 * (1 + to)), to);
    ctx.strokeStyle = "rgba(158, 84, 142, 0.42)";
    ctx.lineWidth = 0.055;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  for (const way of [1, -1]) {
    ctx.moveTo(0, -1.12);
    side(way);
  }
  ctx.strokeStyle = "rgba(112, 66, 84, 0.65)";
  ctx.lineWidth = 0.025;
  ctx.stroke();
  oval(ctx, -0.42, -0.2, 0.11, 0.28, "rgba(255, 255, 255, 0.8)", 0.3);
  oval(ctx, 0, BULB_BOTTOM - 0.04, 0.24, 0.06, "#b98d5c");
};

// What is under the peel of the bulb in the middle
const drawInside = (bulb) => {
  if (bulb.find === "twin" && bulb.found) drawTwins();
  else if (bulb.find === "solo" && bulb.found) drawSolo();
  else drawCleanBulb();
};

// A wooden board on a stick, like the sign of the market
const drawBoard = ([x, y], size, turn, title, draw) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(turn);
  for (const side of [-1, 1]) {
    oval(ctx, side * 30 + 5, 45, 11, 3, "rgba(20, 16, 8, 0.35)");
    ctx.fillStyle = side < 0 ? "#7d5c3c" : "#66482e";
    ctx.fillRect(side * 30 - 4, 10, 8, 35);
  }
  ctx.fillStyle = "rgba(30, 18, 8, 0.3)";
  ctx.fillRect(-46, -25, 98, 57);
  // three planks
  ["#cfa570", "#c79c66", "#bd915b"].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(-49 + (i % 2) * 2, -28 + i * 19, 97, 19);
    ctx.fillStyle = "rgba(90, 58, 30, 0.45)";
    ctx.fillRect(-49 + (i % 2) * 2, -28 + i * 19 + 18, 97, 1.2);
  });
  for (const side of [-1, 1]) for (const ny of [-22, 23]) oval(ctx, side * 43, ny, 1.6, 1.6, "#5b4a3c"); // nails
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#3f2816";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText(title, 0, -16);
  draw();
  ctx.restore();
};

const FIND_ICONS = {
  solo: () => {
    ctx.scale(8, 8);
    drawSolo();
  },
  twin: () => {
    ctx.scale(8.5, 8.5);
    drawTwins();
  },
  worm: () => {
    ctx.scale(0.38, 0.38);
    ctx.translate(25, 0);
    drawWorm(1);
  },
};

// The best combo at one corner of the bank, the finds at the other
const drawSigns = ({ signs: [left, right], signSize }) => {
  const pop = calm.matches || !combo.record ? 0 : combo.pop * 0.12;
  drawBoard(left, signSize * (1 + pop), -0.03, "Best combo", () => {
    ctx.fillStyle = combo.record ? "#b03a12" : "#3f2a1a";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(combo.best ? `×${combo.best}` : "–", 0, 7);
  });
  drawBoard(right, signSize, 0.025, "Rare finds", () => {
    FINDS.forEach(({ id }, i) => {
      ctx.save();
      ctx.translate((i - (FINDS.length - 1) / 2) * 28, 2);
      ctx.save();
      ctx.globalAlpha = finds[id] ? 1 : 0.22; // still to be found
      FIND_ICONS[id]();
      ctx.restore();
      ctx.fillStyle = "#3f2a1a";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText(finds[id] || "?", 0, 15);
      ctx.restore();
    });
  });
};
