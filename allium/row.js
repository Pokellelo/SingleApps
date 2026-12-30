// Every plant also has a place in a row (rowX), where no bulb is behind another
// one. The pests walk along it, see pestPlace(), and the POV view uses its depths.

const BULB_DEPTH = 1.75; // center of a grown bulb
const DEEP = -4.5; // where the pests of the soil live
const SOAK_DEPTH = -3; // where the watering drops are gone
const UNITS_PER_CM = 0.3 * BULB_RADIUS;

const layoutRow = (plants, dt) => {
  let x = 0;
  plants.forEach((p, i) => {
    if (i) x += 0.95 + 0.4 * (p.size + plants[i - 1].size);
    p.rowX = p.rowX === null ? x : lerp(p.rowX, x, Math.min(1, dt * 1.5));
  });
};

// The same plant, standing at its place in the row
const inRow = (p) => ({ __proto__: p, x: p.rowX, y: 0 });
// The green parts start at the ground, the bulb is below
const rowShape = (p) => ({ ...plantShape(p), base: 0 });
const bulbZ = (r) => -BULB_DEPTH - (BULB_RADIUS - r) * 0.5;

const FULL_BULB_PROFILE = [
  [0.12, -0.86], [0.55, -0.76], [0.88, -0.46], ...BULB_PROFILE,
];

const healthColor = (health) => (health > 0.5 ? "#8fd14f" : health > 0.25 ? "#f2b632" : "#ee4b2b");
const drawHealthBar = (health, x, y, width) => {
  if (health > 0.98) return;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(x - width / 2 - 2, y - 2, width + 4, 10);
  ctx.fillStyle = healthColor(health);
  ctx.fillRect(x - width / 2, y, width * clamp(health), 6);
};
