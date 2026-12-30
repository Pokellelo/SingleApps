// The side view: a cut of the garden with the bulbs, the roots and the ponds.
// Here the plants stand in a row (rowX) instead of their aerial place, so that
// no bulb is hidden behind another one.

const BULB_DEPTH = 1.75; // center of a grown bulb
const SOIL_DEPTH = 5.3; // shown in the side view
const DEEP = -4.5; // where the pests of the soil live
const SOAK_DEPTH = -3; // where the watering drops are gone
const UNITS_PER_CM = 0.15;

/* ---------- Row ---------- */

let rowPan = 0;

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

const updateRowCamera = (plants) => {
  const top = 112;
  camera.sin = 0;
  camera.cos = 1;
  camera.turnSin = 0;
  camera.turnCos = 1;
  camera.y = 0;
  camera.scale = clamp((viewH - top - 60) / (4.5 + SOIL_DEPTH), 30, 120);
  originY = top + 4.5 * camera.scale;

  const half = viewW / camera.scale / 2;
  const x0 = plants[0].rowX - 1.6;
  const x1 = plants[plants.length - 1].rowX + 1.6;
  rowPan = x1 - x0 < half * 2 ? (x0 + x1) / 2 : clamp(rowPan, x0 + half, x1 - half);
  camera.x = rowPan;
};

/* ---------- Sky and soil ---------- */

const drawTunnel = (t) => {
  if (t.points.length < 2) return;
  ctx.beginPath();
  t.points.forEach(([x, z], i) => {
    const [px, py] = project(x, 0, z);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  });
  ctx.strokeStyle = `rgba(18, 9, 4, ${0.55 * t.fade})`;
  ctx.lineWidth = 0.3 * camera.scale;
  ctx.lineCap = "round";
  ctx.stroke();
};

const drawSky = (ground, time) => {
  const sky = ctx.createLinearGradient(0, 0, 0, ground);
  // the night ones are lighter than they look, drawDayTint() comes later
  const { night, glow } = daytime;
  sky.addColorStop(0, css(mix(mix([90, 163, 220], [128, 140, 196], glow), [26, 31, 52], night)));
  sky.addColorStop(1, css(mix(mix([216, 236, 246], [255, 196, 140], glow), [78, 94, 116], night)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, ground);
  ctx.fillStyle = `rgba(92, 106, 124, ${0.62 * rain.amount})`;
  ctx.fillRect(0, 0, viewW, ground);
  drawSkyLights(ground, time);

  ctx.fillStyle = `rgba(255, 255, 255, ${lerp(0.5, 0.2, night)})`;
  const span = viewW + 500;
  for (let i = 0; i < 5; i++) {
    const size = 34 + 30 * rand(8, i);
    const x = ((((i * 0.23 + rand(9, i) * 0.1) * span + time * 5 - camera.x * 9) % span) + span) % span - 250;
    const y = ground * (0.12 + 0.55 * rand(10, i));
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const r = size * (0.6 + 0.4 * Math.sin((k / 4) * Math.PI));
      ctx.moveTo(x + k * size * 0.75 + r, y);
      ctx.arc(x + k * size * 0.75, y, r, 0, TAU);
    }
    ctx.fill();
  }
};

const drawSoil = (ground, time) => {
  const s = camera.scale;
  ctx.fillStyle = placePattern(soilPattern, 1);
  ctx.fillRect(0, ground, viewW, viewH - ground);
  const depth = ctx.createLinearGradient(0, ground, 0, ground + SOIL_DEPTH * s);
  depth.addColorStop(0, "rgba(15, 8, 4, 0.5)");
  depth.addColorStop(0.18, "rgba(15, 8, 4, 0.1)");
  depth.addColorStop(1, "rgba(15, 8, 4, 0.45)");
  ctx.fillStyle = depth;
  ctx.fillRect(0, ground, viewW, viewH - ground);

  const from = Math.floor(camera.x - viewW / s / 2) - 1;
  const to = Math.ceil(camera.x + viewW / s / 2) + 1;

  // stones, deeper than the bulbs
  for (let i = from * 2; i <= to * 2; i++) {
    if (rand(11, i) < 0.4) continue;
    const [x, y] = project((i + rand(12, i)) / 2, 0, -2.6 - 2.6 * rand(13, i));
    const r = (0.08 + 0.13 * rand(14, i)) * s;
    ctx.fillStyle = css(shade([142, 130, 116], 0.6 + 0.35 * rand(15, i)));
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.35, r, rand(16, i) - 0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.13)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.7, r * 0.35, rand(16, i) - 0.5, 0, TAU);
    ctx.fill();
  }

};

// Little pockets of water between the stones, fuller after the rain
const POND_EVERY = 2.7;
const drawPonds = (time) => {
  const s = camera.scale;
  const reach = viewW / s / 2 + 1;
  for (let i = Math.floor((camera.x - reach) / POND_EVERY); i <= (camera.x + reach) / POND_EVERY; i++) {
    if (rand(21, i) < 0.28) continue;
    const [x, y] = project((i + 0.2 + 0.6 * rand(22, i)) * POND_EVERY, 0, -3.55 - 1.2 * rand(23, i));
    const w = (0.5 + 0.5 * rand(24, i)) * s;
    const h = (0.17 + 0.15 * rand(25, i)) * s;
    const hollow = (grow) => {
      ctx.beginPath();
      for (let k = 0; k <= 26; k++) {
        const a = (k / 26) * TAU;
        const bump = grow + 0.09 * Math.sin(a * 3 + i) + 0.06 * Math.sin(a * 5 + i * 2);
        ctx.lineTo(x + Math.cos(a) * w * bump, y + Math.sin(a) * h * bump);
      }
      ctx.closePath();
    };

    // wet soil around, then the hole
    hollow(1.35);
    ctx.fillStyle = "rgba(20, 40, 62, 0.35)";
    ctx.fill();
    hollow(1.06);
    ctx.fillStyle = "#170d08";
    ctx.fill();

    ctx.save();
    hollow(1);
    ctx.clip();
    const level = y + h * lerp(0.05, -0.7, rain.soil);
    const wave = (px) => level + Math.sin(px * 0.09 + time * 1.6 + i) * 0.018 * s;
    ctx.beginPath();
    ctx.moveTo(x - w * 1.3, y + h * 1.4);
    for (let px = -w * 1.3; px <= w * 1.3; px += 6) ctx.lineTo(x + px, wave(px));
    ctx.lineTo(x + w * 1.3, y + h * 1.4);
    ctx.closePath();
    const water = ctx.createLinearGradient(0, level, 0, y + h * 1.1);
    water.addColorStop(0, "#69b7e2");
    water.addColorStop(1, "#1d5a8f");
    ctx.fillStyle = water;
    ctx.fill();
    ctx.beginPath();
    for (let px = -w * 1.3; px <= w * 1.3; px += 6) ctx.lineTo(x + px, wave(px));
    ctx.strokeStyle = "rgba(225, 245, 255, 0.75)";
    ctx.lineWidth = Math.max(1, 0.025 * s);
    ctx.stroke();
    ctx.restore();
  }
};

const drawDepthLines = () => {
  ctx.font = "bold 12px sans-serif";
  ctx.textBaseline = "bottom";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([9, 8]);
  for (const cm of [5, 10, 15, 20]) {
    const [, y] = project(0, 0, -cm * UNITS_PER_CM);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(viewW, y);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fillText(cm + " cm", 10, y - 3);
  }
  ctx.setLineDash([]);
};

const drawGrassLine = (ground) => {
  const s = camera.scale;
  const each = 0.05;
  const from = Math.floor((camera.x - viewW / s / 2) / each) - 2;
  const to = Math.ceil((camera.x + viewW / s / 2) / each) + 2;
  ctx.fillStyle = "#3f6a2e";
  ctx.fillRect(0, ground - 0.03 * s, viewW, 0.1 * s);
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.2, 0.03 * s);
  for (const [part, color] of ["#3f6a2e", "#5f9145", "#7fb35a"].entries()) {
    ctx.beginPath();
    for (let i = from; i <= to; i++) {
      if (((i % 3) + 3) % 3 !== part) continue;
      const [x, y] = project(i * each, 0, -0.05);
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand(17, i) - 0.5) * 0.16 * s, y - (0.12 + 0.2 * rand(18, i)) * s);
    }
    ctx.strokeStyle = color;
    ctx.stroke();
  }
};

/* ---------- Underground parts of a plant ---------- */

const FULL_BULB_PROFILE = [
  [0.12, -0.86], [0.55, -0.76], [0.88, -0.46], ...BULB_PROFILE,
];

// One root as points [x, z], from the bulb to its tip
const rootCurve = (p, r, grow, i) => {
  const t = (i + 0.5) / 11;
  const length = p.size * (0.7 + 0.65 * rand(p.seed, i + 100)) * grow;
  let x = p.rowX + (t - 0.5) * r * 0.8;
  let z = bulbZ(r) - r * 0.76;
  let angle = -Math.PI / 2 + (t - 0.5) * 2.1;
  const points = [[x, z]];
  for (let k = 0; k < 8; k++) {
    angle += (rand(p.seed, i * 9 + k + 200) - 0.5) * 0.9;
    angle = lerp(angle, -Math.PI / 2, 0.14);
    x += (Math.cos(angle) * length) / 8;
    z += (Math.sin(angle) * length) / 8;
    points.push([x, z]);
  }
  return points;
};

const drawRootSystem = (p, r, grow, time) => {
  const roots = [];
  for (let i = 0; i < 11; i++) roots.push(rootCurve(p, r, grow, i));

  ctx.lineCap = "round";
  ctx.strokeStyle = "#e6d6b4";
  ctx.lineWidth = Math.max(1, 0.034 * p.size * camera.scale);
  ctx.beginPath();
  for (const points of roots)
    points.forEach(([x, z], k) => {
      const [px, py] = project(x, 0, z);
      if (k) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
  ctx.stroke();

  // thin side roots
  ctx.lineWidth = Math.max(0.6, 0.014 * camera.scale);
  ctx.beginPath();
  roots.forEach((points, i) => {
    for (let k = 3; k < 8; k++) {
      const side = (k + i) % 2 ? 1 : -1;
      const reach = 0.17 * p.size * grow * (0.5 + rand(p.seed, i * 9 + k + 300));
      ctx.moveTo(...project(points[k][0], 0, points[k][1]));
      ctx.lineTo(...project(points[k][0] + side * reach, 0, points[k][1] - reach * 0.6));
    }
  });
  ctx.stroke();

  // water going up to the bulb
  if (p.wet > 0.05)
    roots.forEach((points, i) => {
      const t = (1 - ((time * 0.6 + rand(p.seed, i + 400)) % 1)) * 8;
      const k = Math.min(7, Math.floor(t));
      const x = lerp(points[k][0], points[k + 1][0], t - k);
      const z = lerp(points[k][1], points[k + 1][1], t - k);
      drawDrop(...project(x, 0, z), clamp(p.wet * 2));
    });
};

const drawBuriedBulb = (x, r, turn) => {
  const s = camera.scale;
  const z = bulbZ(r);
  drawTurned(x, 0, z, r, FULL_BULB_PROFILE, 16, turn, SKIN, 0.07);
  const [hx, hy] = project(x - r * 0.45, 0, z + r * 0.3);
  ctx.fillStyle = "rgba(255, 236, 200, 0.22)";
  ctx.beginPath();
  ctx.ellipse(hx, hy, r * 0.14 * s, r * 0.36 * s, 0.25, 0, TAU);
  ctx.fill();
};

// Holes in a bulb that lost health
const drawBites = (p, r) => {
  const bites = Math.ceil((1 - p.health) * 9 - 0.3);
  for (let i = 0; i < bites; i++) {
    const a = i * 2.39996 + p.seed * TAU;
    const [x, y] = project(p.rowX + Math.cos(a) * r * 0.86, 0, bulbZ(r) + Math.sin(a) * r * 0.7);
    const size = r * (0.2 + 0.12 * rand(p.seed, i + 500)) * camera.scale;
    ctx.fillStyle = "#efe3c2";
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#2c1b11";
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * size * 0.35, y - Math.sin(a) * size * 0.35, size * 0.8, 0, TAU);
    ctx.fill();
  }
};

// The white part between the bulb and the surface
const drawShank = (p, r, shape) => {
  const up = ramp(p.growth, 1.4, 2.05) * (1 - ramp(p.growth, 7.1, 7.8)) * shape.alive;
  if (up < 0.01) return;
  const start = bulbZ(r) + r * 1.1;
  const end = lerp(start, 0.06, up);
  const w = 0.09 * p.size * (0.7 + 0.5 * shape.spread) * shape.alive;
  const [x0, y0] = project(p.rowX - w, 0, start);
  const [x1, y1] = project(p.rowX + w, 0, end);
  const mid = (x0 + x1) / 2;
  const color = ctx.createLinearGradient(0, y0, 0, y1);
  color.addColorStop(0, css(mix([240, 234, 208], STRAW, shape.wilt)));
  color.addColorStop(1, css(mix([160, 194, 116], STRAW, shape.wilt)));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0, y1 + (x1 - x0) * 0.5);
  // still a pointed tip until it comes out
  ctx.quadraticCurveTo(x0, y1, mid, y1 - (x1 - x0) * 0.4);
  ctx.quadraticCurveTo(x1, y1, x1, y1 + (x1 - x0) * 0.5);
  ctx.lineTo(x1, y0);
  ctx.closePath();
  ctx.fill();
};

const drawWetSoil = (p) => {
  if (p.wet < 0.02) return;
  const [x, y] = project(p.rowX, 0, -BULB_DEPTH - 0.4);
  const r = 1.35 * camera.scale;
  const wet = ctx.createRadialGradient(x, y, 0, x, y, r);
  wet.addColorStop(0, `rgba(36, 92, 140, ${0.55 * p.wet})`);
  wet.addColorStop(1, "rgba(36, 92, 140, 0)");
  ctx.fillStyle = wet;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};

const drawHealthBar = (health, x, y, width) => {
  if (health > 0.98) return;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(x - width / 2 - 2, y - 2, width + 4, 10);
  ctx.fillStyle = health > 0.5 ? "#8fd14f" : health > 0.25 ? "#f2b632" : "#ee4b2b";
  ctx.fillRect(x - width / 2, y, width * clamp(health), 6);
};

/* ---------- Scene ---------- */

const drawUnderground = (plants, drops, selected, time) => {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineJoin = "round";
  const [, ground] = project(0, 0, 0);
  const reach = viewW / camera.scale / 2 + 2.6;
  const visible = plants.filter((p) => Math.abs(p.rowX - camera.x) < reach);

  drawSky(ground, time);
  drawSoil(ground, time);
  visible.forEach(drawWetSoil);
  tunnels.forEach(drawTunnel);
  drawHoles();
  drawPonds(time);
  drawDepthLines();

  const parts = [];
  for (const p of visible) {
    const shape = rowShape(p);
    const r = shape.bulb;
    const turn = p.seed * TAU;
    if (shape.roots > 0.01) drawRootSystem(p, r, shape.roots, time);
    drawShank(p, r, shape);
    if (p.growth >= 7) {
      const o = offsetShape(inRow(p), shape, 0);
      drawBuriedBulb(o.x, o.r, turn + 1);
    }
    drawBuriedBulb(p.rowX, r, turn);
    drawBites(p, r);
    addGreens(inRow(p), shape, swayOf(p, time), (depth, draw) => parts.push([depth, draw]), visible.length <= 10, false);
  }
  parts.sort((a, b) => a[0] - b[0]);
  for (const part of parts) part[1]();
  drawGrassLine(ground);

  for (const d of drops) {
    const alpha = d.z > 0 ? 0.9 : 0.9 * clamp((d.z - SOAK_DEPTH) / 0.8);
    drawDrop(...project(d.plant.rowX + d.dx, 0, d.z), alpha);
  }
  drawDigs(time);
  pests.forEach(drawPest);
  drawDayTint(ground + 0.07 * camera.scale);
  drawMoonLight(ground);
  visible.forEach((p) => {
    if (!p.dying) drawHealthBar(p.health, ...project(p.rowX, 0, -0.24), 0.7 * camera.scale);
  });
  drawRainLines(ground, time);
  drawSizeTags(visible);

  // mark of the plant shown in the bottom panel
  if (plants.length > 1) {
    const [x, y] = project(selected.rowX, 0, -0.27);
    ctx.fillStyle = "white";
    ctx.beginPath();
    const gap = 0.42 * camera.scale;
    ctx.moveTo(x - gap - 11, y - 6);
    ctx.lineTo(x - gap, y);
    ctx.lineTo(x - gap - 11, y + 6);
    ctx.fill();
  }
};
