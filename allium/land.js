// The areas of the farm. The first one is ready to plant. The others are covered
// with weeds, wood (logs and old stumps) and rocks, and each of those needs its
// own tool. Here is also the farmer, who walks to where the work is.

const PLOT_ROOM = 50; // plants in each area
const PLOT_POWER = 3.2; // 2 would be an ellipse, more is closer to a rectangle
const FARM = { x: 6.5, y: 0, rx: 33, ry: 21 };
// what covers each one: weeds, wood, rocks. A new area goes at the end, see OLD_AREAS
const PLOTS = [
  { x: 0, y: 0, rx: 6.5, ry: 4.6, covered: [0, 0, 0] },
  { x: -15.6, y: -1.8, rx: 6, ry: 4.4, covered: [9, 0, 0] },
  { x: -14, y: 10.9, rx: 6.4, ry: 4.2, covered: [5, 6, 0] },
  { x: 1.6, y: 12.6, rx: 6.6, ry: 4.2, covered: [4, 3, 5] },
  { x: 30.4, y: -3, rx: 5.6, ry: 4.6, covered: [3, 3, 7] },
  { x: 29.8, y: 8.6, rx: 5, ry: 3.8, covered: [0, 9, 0] }, // where the trees fell
];
const OLD_AREAS = 5; // that a saved game had before it said how many
const COVERS = [
  { id: "weeds", tool: "hoe", hits: 2, size: 1.5, chips: ["#6f9a45", "#4f7a35"] },
  { id: "wood", tool: "axe", hits: 3, size: 1.2, chips: ["#8a6240", "#5c3d26"] },
  { id: "rock", tool: "pickaxe", hits: 4, size: 1.35, chips: ["#a4a29a", "#76746e"] },
];
const TOOL_ICONS = { hoe: "🌿 hoe", axe: "🪵 axe", pickaxe: "🪨 pickaxe" };

let covers = []; // { id, plot, kind, x, y, seed, left, shake }
let chips = []; // small pieces that jump when something is hit
const spot = { plot: 0, zoom: 1 }; // what the camera looks at. zoom 0 is the whole farm

/* ---------- Areas ---------- */

const coversLeft = (plot) => covers.filter((c) => c.plot === plot).length;
const isOpen = (plot) => !covers.some((c) => c.plot === plot);
const coversOf = (plot) => PLOTS[plot].covered.reduce((a, b) => a + b, 0);
// 0 all covered, 1 ready
const openPart = (plot) => 1 - coversLeft(plot) / (coversOf(plot) || 1);
const plantsIn = (plot) => plants.filter((p) => p.plot === plot);
const hasRoom = (plot) => isOpen(plot) && plantsIn(plot).filter((p) => !p.dying).length < PLOT_ROOM;
const isFarmSeen = () => spot.zoom < 0.5;

const coverPlots = () => {
  covers = PLOTS.flatMap(({ x, y, rx, ry, covered }, plot) => {
    const kinds = covered.flatMap((n, kind) => Array(n).fill(kind)).sort((a, b) => rand(a + 3, plot) - rand(b + 3, plot));
    // the kinds are mixed with each other
    const mixed = kinds.map((kind, i) => [rand(plot + 20, i), kind]).sort((a, b) => a[0] - b[0]);
    return mixed.map(([, kind], i) => {
      const a = i * 2.39996 + plot, r = Math.sqrt((i + 0.5) / mixed.length) * 0.84;
      const id = plot * 100 + i;
      return { id, plot, kind, x: x + Math.cos(a) * rx * r, y: y + Math.sin(a) * ry * r, seed: rand(9, id), left: COVERS[kind].hits, shake: 0 };
    });
  });
};

// 1 on the edge, more outside of it
const outOf = ({ x, y, rx, ry }, px, py, margin = 0) =>
  (Math.abs((px - x) / (rx - margin)) ** PLOT_POWER + Math.abs((py - y) / (ry - margin)) ** PLOT_POWER) ** (1 / PLOT_POWER);
const edgeOf = ({ x, y, rx, ry }, a, grow = 1) => {
  const c = Math.cos(a), s = Math.sin(a), out = grow * (1 + 0.02 * Math.sin(a * 5 + x));
  return [
    x + Math.sign(c) * Math.abs(c) ** (2 / PLOT_POWER) * rx * out,
    y + Math.sign(s) * Math.abs(s) ** (2 / PLOT_POWER) * ry * out,
  ];
};
const plotAt = (x, y) => PLOTS.findIndex((plot) => outOf(plot, x, y) < 1.06);

const keepInPlot = (p) => {
  const plot = PLOTS[p.plot];
  const out = outOf(plot, p.x, p.y, 0.95);
  if (out <= 1) return;
  p.x = plot.x + (p.x - plot.x) / out;
  p.y = plot.y + (p.y - plot.y) / out;
};

/* ---------- Work ---------- */

const addChips = ({ x, y }, colors, count) => {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    chips.push({
      x, y, z: 0.4, vx: Math.cos(a) * (0.6 + Math.random() * 1.6), vy: Math.sin(a) * (0.6 + Math.random() * 1.6), vz: 2.5 + Math.random() * 3,
      size: 0.05 + Math.random() * 0.09, color: colors[i % colors.length], age: 0,
    });
  }
};

const aTool = (tool) => (tool === "axe" ? "an " : "a ") + tool;

const workOn = (c) => {
  const { tool, chips: colors } = COVERS[c.kind];
  if (!owns(tool)) {
    floatAt(c, `You need ${aTool(tool)}. See the shops`);
    return;
  }
  if (mustWait(c, () => covers.includes(c) && workOn(c))) return;
  sendFarmer(c, tool);
  getDirty(tool);
  c.left -= owns("steel") ? 2 : 1;
  c.shake = 1;
  addChips(c, colors, c.left > 0 ? 6 : 16);
  playSound(tool);
  if (c.left > 0) return;
  covers = covers.filter((o) => o !== c);
  if (isOpen(c.plot)) {
    floatAt(PLOTS[c.plot], "🌱 This area is ready to plant!");
    playSound("clean");
  }
  save();
};

const plotHint = (plot) => {
  const tools = [...new Set(covers.filter((c) => c.plot === plot).map((c) => COVERS[c.kind].tool))];
  const missing = tools.filter((tool) => !owns(tool));
  if (missing.length) return `You need ${missing.map(aTool).join(" and ")} for this area. See the shops`;
  return "Tap what covers the soil to clear it";
};

const updateLand = (dt) => {
  for (const c of covers) c.shake = Math.max(0, c.shake - dt * 4);
  for (const c of chips) {
    c.age += dt;
    c.vz -= 14 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.z += c.vz * dt;
    if (c.z < 0) c.z = c.vz = c.vx = c.vy = 0;
  }
  chips = chips.filter((c) => c.age < 1.4);
};

/* ---------- The farmer ---------- */

const FARMER_SPEED = 8.5;
const FARMER_TALL = 3.4;
const ACT_SECONDS = 0.75;
const farmer = { x: -3, y: -8, to: null, act: null, left: 0, phase: 0, side: 1, idle: 0 };

// act: water, plant, the name of a tool, or null to only walk there
const sendFarmer = ({ x, y }, act) => {
  const side = farmer.x < x ? -1 : 1; // on the side where the farmer comes from
  farmer.to = [x + side * camera.turnCos * 0.95 - camera.turnSin * 0.35, y - side * camera.turnSin * 0.95 - camera.turnCos * 0.35];
  farmer.look = [x, y];
  farmer.act = act;
  farmer.left = ACT_SECONDS;
  farmer.idle = 0;
};

const updateFarmer = (dt) => {
  const f = farmer;
  // how far to the right of the screen something is from the farmer
  const toRight = ([x, y]) => (x - f.x) * camera.turnCos - (y - f.y) * camera.turnSin;
  if (f.to) {
    const dx = f.to[0] - f.x, dy = f.to[1] - f.y;
    const d = Math.hypot(dx, dy), step = FARMER_SPEED * handSpeed() * dt;
    if (Math.abs(toRight(f.to)) > 0.05) f.side = Math.sign(toRight(f.to));
    f.phase += dt * 11 * handSpeed();
    if (d <= step) {
      [f.x, f.y] = f.to;
      f.to = null;
      if (f.act) f.side = Math.sign(toRight(f.look)) || 1;
    } else {
      f.x += (dx / d) * step;
      f.y += (dy / d) * step;
    }
    return;
  }
  if (f.act) {
    f.left -= dt;
    if (f.left <= 0) f.act = null;
    return;
  }
  // out of the plants after a while, to the path
  f.idle += dt;
  const plot = PLOTS[Math.max(0, plotAt(f.x, f.y))];
  if (f.idle > 4 && outOf(plot, f.x, f.y) < 1.02) f.to = [plot.x + (f.x < plot.x ? -1 : 1) * (plot.rx + 0.9), f.y];
};

const farmerPose = () => {
  const { to, act, left, phase } = farmer;
  if (to) return walkingPose(phase);
  if (!act) return mixPose(STANDING, REACHING, inSteps(0.06 + 0.06 * Math.sin(time * 1.6), 25));
  const t = inSteps(1 - left / ACT_SECONDS, 10);
  if (act === "water") return mixPose(STANDING, REACHING, Math.sin(clamp(t) * Math.PI) ** 0.5);
  if (act === "plant") return mixPose(STANDING, BENDING, Math.sin(clamp(t) * Math.PI) ** 0.6);
  return t < 0.4 ? mixPose(STANDING, LIFTING, ramp(t, 0, 0.35)) : mixPose(LIFTING, STRIKING, ramp(t, 0.42, 0.62));
};

// The tools in the hands, in the units of drawPerson()
const toolHolds = {};
// Always the same function for the same tool, see drawPerson()
const holdTool = (act) => (toolHolds[act] ??= (c, body) => drawToolHeld(c, body, act));
const drawToolHeld = (c, body, act) => {
  const hand = body[8], other = body[10];
  c.save();
  c.lineCap = "round";
  if (act === "water") {
    c.translate(hand[0] + 0.05, hand[1] + 0.05);
    c.rotate(0.45);
    c.fillStyle = "#4f86a8";
    c.fillRect(-0.06, -0.05, 0.12, 0.11);
    limb(c, [[0.06, 0.03], [0.16, -0.05]], 0.02, [79, 134, 168]);
    limb(c, [[0.15, -0.075], [0.175, -0.03]], 0.024, [120, 170, 198]);
    limb(c, [[-0.05, -0.05], [0, -0.1], [0.05, -0.05]], 0.012, [58, 100, 128]);
  } else if (act !== "plant") {
    // the handle goes through both hands
    const dx = hand[0] - body[1][0], dy = hand[1] - body[1][1];
    const a = Math.atan2(dy, dx) + 0.25;
    c.translate((hand[0] + other[0]) / 2, (hand[1] + other[1]) / 2);
    c.rotate(a);
    limb(c, [[-0.16, 0], [0.42, 0]], 0.02, [150, 104, 58]);
    const metal = [168, 178, 186];
    if (act === "hoe") limb(c, [[0.42, 0], [0.41, 0.09]], 0.03, metal);
    if (act === "shovel") blob(c, 0.47, 0, 0.075, 0.045, metal);
    if (act === "axe") {
      // the blade is wider at its edge
      c.beginPath();
      c.moveTo(0.34, 0);
      c.quadraticCurveTo(0.35, 0.07, 0.3, 0.13);
      c.quadraticCurveTo(0.39, 0.17, 0.48, 0.13);
      c.quadraticCurveTo(0.43, 0.07, 0.44, 0);
      c.closePath();
      c.fillStyle = css(metal);
      c.fill();
      limb(c, [[0.35, -0.03], [0.43, -0.03]], 0.04, shade(metal, 0.7));
    }
    if (act === "pickaxe") limb(c, [[0.36, -0.13], [0.43, 0], [0.36, 0.13]], 0.028, metal);
  }
  c.restore();
};
