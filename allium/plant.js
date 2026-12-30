// Drawing of the garden: camera, ground and every part of an allium.
//
// Everything lives in a small 3D world (x right, y towards the viewer, z up,
// 1 unit = diameter of a grown bulb) and is flattened by project(). The camera
// pitch is the only thing that changes between the aerial and the top view.

const TAU = Math.PI * 2;
const canvas = document.getElementById("garden");
const ctx = canvas.getContext("2d");

/* ---------- Helpers ---------- */

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
// 0 before a, 1 after b, smooth in between
const ramp = (v, a, b) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// always the same "random" number for a plant seed and an index
const rand = (seed, i) => {
  const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const mix = (a, b, t) => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const css = (c) =>
  `rgb(${clamp(c[0], 0, 255) | 0},${clamp(c[1], 0, 255) | 0},${clamp(c[2], 0, 255) | 0})`;

/* ---------- Colors ---------- */

// petals: [dark, light, shape]. Offsets are clones, so they keep their mother's
// one (see MUTATION_CHANCE for the exceptions). The saves keep the position in
// this list: add new ones at the end.
const PETALS = [
  [[92, 44, 128], [198, 142, 226]], // classic purple
  [[116, 60, 142], [222, 176, 238]], // lilac
  [[66, 32, 122], [160, 112, 222]], // violet
  [[178, 72, 128], [255, 178, 214]], // pink
  [[146, 158, 122], [255, 255, 250]], // white
  [[42, 74, 164], [136, 176, 248]], // blue
  [[78, 128, 190], [198, 226, 255]], // pale blue
  [[176, 28, 96], [255, 116, 176]], // hot pink
  [[122, 14, 46], [222, 58, 100], "drumstick"], // crimson, an egg of closed buds
];
const randomColor = () => Math.floor(Math.random() * PETALS.length);
const GREEN_LIGHT = [136, 180, 92];
const GREEN_DARK = [66, 118, 58];
const YELLOW = [214, 190, 88];
const STRAW = [170, 138, 86];
const SKIN = [182, 124, 72];

/* ---------- Camera ---------- */

const AERIAL_PITCH = 0.87; // ~50 degrees above the ground
const PITCH_LIMITS = [0.4, 1.5]; // from almost the ground to straight above

const camera = { x: 0, y: 0, scale: 0, sin: 0, cos: 0, turnSin: 0, turnCos: 1 };
// how the player turned the aerial view
const orbit = { yaw: 0, pitch: AERIAL_PITCH };
let viewW = 0;
let viewH = 0;
let dpr = 1;
let originY = 0;

const resizeCanvas = () => {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
};

const project = (x, y, z) => {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const right = dx * camera.turnCos - dy * camera.turnSin;
  const front = dx * camera.turnSin + dy * camera.turnCos;
  return [
    viewW / 2 + right * camera.scale,
    originY + (front * camera.sin - z * camera.cos) * camera.scale,
  ];
};
// bigger = closer to the camera
const depthOf = (x, y, z) =>
  (x * camera.turnSin + y * camera.turnCos) * camera.cos + z * camera.sin;

// The soil follows the plants, in every view. ease = 1 jumps to the target.
const updateBed = (plants, ease) => {
  const xs = plants.map((p) => p.x);
  const ys = plants.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  bed.x = lerp(bed.x, (x0 + x1) / 2, ease);
  bed.y = lerp(bed.y, (y0 + y1) / 2, ease);
  bed.rx = lerp(bed.rx, (x1 - x0) / 2 + 2.3, ease);
  bed.ry = lerp(bed.ry, (y1 - y0) / 2 + 2.1, ease);
};

// Fit every plant (and its full height) between the two panels, from any side
const updateCamera = (plants, ease) => {
  camera.sin = Math.sin(orbit.pitch);
  camera.cos = Math.cos(orbit.pitch);
  camera.turnSin = Math.sin(orbit.yaw);
  camera.turnCos = Math.cos(orbit.yaw);
  camera.x = bed.x;
  camera.y = bed.y;

  const reach = Math.max(...plants.map((p) => Math.hypot(p.x - bed.x, p.y - bed.y)));
  const top = 112;
  const bottom = 100;
  const tall = 4.5 * camera.cos;
  const scale = Math.min(
    150,
    viewW / (reach * 2 + 5.4),
    Math.max(120, viewH - top - bottom) / ((reach * 2 + 4) * camera.sin + tall),
  );
  camera.scale = lerp(camera.scale, scale, ease);
  originY = top + (viewH - top - bottom) / 2 + (tall / 2) * camera.scale;
};

/* ---------- Ground ---------- */

const bed = { x: 0, y: 0, rx: 2.3, ry: 2.1 };
const TILE = 1024; // px of a ground texture...
const TILE_UNITS = 8; // ...and the world units it covers

const makeTile = (base, paint) => {
  const tile = document.createElement("canvas");
  tile.width = tile.height = TILE;
  const c = tile.getContext("2d");
  c.fillStyle = base;
  c.fillRect(0, 0, TILE, TILE);
  // whatever crosses an edge is repeated on the other side: no visible seams
  const stamp = (x, y, reach, draw) => {
    for (const ox of [-TILE, 0, TILE])
      for (const oy of [-TILE, 0, TILE]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -reach || py < -reach || px > TILE + reach || py > TILE + reach) continue;
        c.save();
        c.translate(px, py);
        draw(c);
        c.restore();
      }
  };
  paint(stamp);
  return ctx.createPattern(tile, "repeat");
};

const grassPattern = makeTile("#4d7a38", (stamp) => {
  for (let i = 0; i < 11000; i++) {
    const len = 10 + Math.random() * 20;
    const a = Math.random() * TAU;
    const l = 24 + Math.random() * 20;
    const color = `hsl(${88 + Math.random() * 24}, 42%, ${l}%)`;
    stamp(Math.random() * TILE, Math.random() * TILE, 30, (c) => {
      c.strokeStyle = color;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(Math.cos(a) * len * 0.6, Math.sin(a) * len * 0.6, Math.cos(a + 0.4) * len, Math.sin(a + 0.4) * len);
      c.stroke();
    });
  }
});

const soilPattern = makeTile("#4b3425", (stamp) => {
  for (let i = 0; i < 5200; i++) {
    const r = Math.random() < 0.06 ? 7 + Math.random() * 8 : 1.5 + Math.random() * 4.5;
    const a = Math.random() * TAU;
    const color = `hsl(${20 + Math.random() * 12}, ${24 + Math.random() * 14}%, ${15 + Math.random() * 17}%)`;
    stamp(Math.random() * TILE, Math.random() * TILE, 20, (c) => {
      c.fillStyle = "rgba(20, 10, 5, 0.35)";
      c.beginPath();
      c.ellipse(r * 0.3, r * 0.35, r, r * 0.75, a, 0, TAU);
      c.fill();
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.7, a, 0, TAU);
      c.fill();
    });
  }
});

const placePattern = (pattern, squash = camera.sin) => {
  const k = (camera.scale * TILE_UNITS) / TILE;
  const [ox, oy] = project(0, 0, 0);
  const { turnSin, turnCos } = camera;
  pattern.setTransform(
    new DOMMatrix([k * turnCos, k * turnSin * squash, -k * turnSin, k * turnCos * squash, ox, oy]),
  );
  return pattern;
};

const bedEdge = (a) => 1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 5 + 4);

const drawGround = () => {
  ctx.fillStyle = placePattern(grassPattern);
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU;
    const [x, y] = project(
      bed.x + Math.cos(a) * bed.rx * bedEdge(a),
      bed.y + Math.sin(a) * bed.ry * bedEdge(a),
      0,
    );
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = placePattern(soilPattern);
  ctx.fill();
  ctx.strokeStyle = "rgba(25, 14, 8, 0.45)";
  ctx.lineWidth = 0.14 * camera.scale;
  ctx.stroke();

  // grass blades hanging over the edge
  const blades = Math.min(700, Math.round((bed.rx + bed.ry) * 45));
  for (const [part, color] of ["#3f6a2e", "#5f9145", "#76a653"].entries()) {
    ctx.beginPath();
    for (let i = part; i < blades; i += 3) {
      const a = ((i + rand(3, i)) / blades) * TAU;
      const out = bedEdge(a) + (0.12 * rand(4, i)) / bed.rx;
      const len = 0.14 + 0.2 * rand(5, i);
      const bx = bed.x + Math.cos(a) * bed.rx * out;
      const by = bed.y + Math.sin(a) * bed.ry * out;
      const turn = a + (rand(6, i) - 0.5) * 1.8;
      const [x0, y0] = project(bx, by, 0);
      const [x1, y1] = project(bx - Math.cos(turn) * len, by - Math.sin(turn) * len, 0.12);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, 0.028 * camera.scale);
    ctx.stroke();
  }
};

/* ---------- Shapes ---------- */

const tracePoints = (c, points) => {
  c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  c.closePath();
};

// Polygons of one path that overlap must turn the same way, or the shared part
// would become a hole
const traceSameWay = (points) => {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    area += x0 * y1 - x1 * y0;
  }
  tracePoints(ctx, area < 0 ? points.reverse() : points);
};

// A shape turned around a vertical axis (bulbs and buds), split in vertical
// slices like the papery skin of an onion. profile = [radius, height][]
const drawTurned = (x, y, z, size, profile, slices, turn, color, contrast) => {
  const order = [];
  for (let i = 0; i < slices; i++) {
    const a = turn + (i / slices) * TAU;
    const middle = a + Math.PI / slices;
    order.push([a, Math.cos(middle) * camera.turnSin + Math.sin(middle) * camera.turnCos, i]);
  }
  order.sort((a, b) => a[1] - b[1]);

  ctx.lineWidth = 0.8;
  for (const [a, , i] of order) {
    const b = a + TAU / slices;
    const side = (angle) =>
      profile.map(([r, h]) =>
        project(x + Math.cos(angle) * r * size, y + Math.sin(angle) * r * size, z + h * size));
    const from = side(a);
    const to = side(b);
    // sun on the left
    const light = 0.86 - 0.3 * Math.cos((a + b) / 2) + (i % 2 ? contrast : -contrast);
    ctx.fillStyle = ctx.strokeStyle = css(shade(color, light));
    ctx.beginPath();
    for (let j = 1; j < profile.length; j++)
      traceSameWay([from[j - 1], from[j], to[j], to[j - 1]]);
    ctx.fill();
    if (!isFar()) ctx.stroke(); // closes the hairlines between slices
  }
};

const BULB_PROFILE = [
  [0.98, 0], [1.05, 0.2], [1, 0.44], [0.8, 0.7], [0.48, 0.9], [0.24, 1.05], [0.15, 1.3],
];
const BUD_PROFILE = [
  [0.2, -0.9], [0.75, -0.5], [1, 0], [0.8, 0.6], [0.4, 1.2], [0.08, 2],
];

const drawBulb = (x, y, r, turn, wet) => {
  const s = camera.scale;
  const [cx, cy] = project(x, y, 0);
  // loose soil around it, darker after watering
  ctx.fillStyle = `rgba(22, 12, 6, ${0.4 + 0.35 * wet})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 1.35 * s, r * 1.35 * s * camera.sin, 0, 0, TAU);
  ctx.fill();

  drawTurned(x, y, 0, r, BULB_PROFILE, isFar() ? 8 : 16, turn, SKIN, 0.07);

  // shine
  const [hx, hy] = project(x - r * 0.5, y + r * 0.1, r * 0.62);
  const facing = clamp(depthOf(-0.6, 0.1, 0.5) * 2.4); // it can be on the other side
  ctx.fillStyle = `rgba(255, 236, 200, ${0.2 * facing})`;
  ctx.beginPath();
  ctx.ellipse(hx, hy, r * 0.17 * s, r * 0.3 * s, 0.5, 0, TAU);
  ctx.fill();
};

const drawRoots = (p, r, grow) => {
  ctx.beginPath();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + rand(p.seed, i + 40);
    const len = r * (0.35 + 0.5 * rand(p.seed, i + 60)) * grow;
    const bend = a + (rand(p.seed, i + 80) - 0.5) * 1.4;
    const x0 = p.x + Math.cos(a) * r * 0.95;
    const y0 = p.y + Math.sin(a) * r * 0.95;
    const x1 = x0 + Math.cos(a) * len * 0.6;
    const y1 = y0 + Math.sin(a) * len * 0.6;
    ctx.moveTo(...project(x0, y0, 0.05));
    ctx.quadraticCurveTo(
      ...project(x1, y1, 0.05),
      ...project(x1 + Math.cos(bend) * len * 0.6, y1 + Math.sin(bend) * len * 0.6, 0),
    );
  }
  ctx.strokeStyle = "#dcc7a0";
  ctx.lineWidth = Math.max(0.8, 0.035 * r * 2 * camera.scale);
  ctx.lineCap = "round";
  ctx.stroke();
};

/* ---------- Flower head ---------- */

// A globe of star florets looks the same from any side, so it is drawn flat.
const FLORETS = [0, 1].map((variant) => {
  const list = [];
  const n = 150;
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - z * z);
    const a = i * 2.39996 + variant;
    list.push({
      // turned so that the pole of the spiral does not face the viewer
      x: r * Math.cos(a),
      y: z * 0.8 + r * Math.sin(a) * 0.6,
      z: r * Math.sin(a) * 0.8 - z * 0.6,
      reach: 0.86 + 0.16 * rand(variant + 1, i),
      spin: rand(variant + 2, i) * TAU,
      tone: rand(variant + 3, i) - 0.5,
    });
  }
  return list.filter((f) => f.z > -0.4).sort((a, b) => a.z - b.z);
});

// age: 0 closed, 1 fully open, 2 dry seed head
const drawHead = (c, cx, cy, r, age, color, variant) => {
  const open = clamp(age);
  const dry = clamp(age - 1);
  const [dark, light, kind] = PETALS[color];
  const florets = FLORETS[variant];
  // the drumstick is taller than wide, unless it is seen from above
  const egg = kind === "drumstick";
  const rx = r * (egg ? 0.7 : 1);
  const ry = r * (egg ? lerp(0.7, 1.1, camera.cos) : 1);

  c.globalAlpha = 1 - 0.85 * dry;
  const core = c.createRadialGradient(cx - r * 0.25, cy - r * 0.3, 0, cx, cy, r * 0.88);
  core.addColorStop(0, css(mix(dark, light, 0.3)));
  core.addColorStop(1, css(shade(dark, 0.75)));
  c.fillStyle = core;
  c.beginPath();
  c.ellipse(cx, cy, rx * 0.84, ry * 0.84, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 1;

  // the little stalks, visible when the petals dry
  c.beginPath();
  for (const f of florets) {
    c.moveTo(cx, cy);
    c.lineTo(cx + f.x * rx * f.reach, cy + f.y * ry * f.reach);
  }
  c.strokeStyle = css(mix(shade(dark, 1.1), STRAW, dry));
  c.lineWidth = Math.max(0.4, r * 0.014);
  c.stroke();

  const size = r * 0.225 * (0.5 + 0.5 * open) * (1 - 0.5 * dry);
  for (const f of florets) {
    const x = cx + f.x * rx * f.reach;
    const y = cy + f.y * ry * f.reach;
    const flat = Math.hypot(f.x, f.y) || 1;
    const dx = f.x / flat;
    const dy = f.y / flat;
    const squash = Math.max(0.35, Math.abs(f.z));
    const lit = clamp(0.5 + 0.3 * f.z - 0.32 * f.x - 0.38 * f.y + 0.3 * f.tone);

    if (egg) {
      // closed buds that point up and out, still green at the bottom
      const ripe = mix([176, 186, 128], mix(dark, light, lit), ramp(-f.y, -0.75, 0.1));
      c.fillStyle = css(mix(ripe, shade(STRAW, 0.75 + 0.5 * lit), dry));
      c.beginPath();
      c.ellipse(x, y, size * 0.42, size * 0.72, f.x * 0.8, 0, TAU);
      c.fill();
      continue;
    }

    c.fillStyle = css(mix(mix(dark, light, lit), shade(STRAW, 0.75 + 0.5 * lit), dry));
    c.beginPath();
    for (let j = 0; j < 12; j++) {
      const a = f.spin + (j / 12) * TAU;
      const reach = j % 2 ? size * 0.3 : size;
      const u = Math.cos(a) * reach * squash;
      const v = Math.sin(a) * reach;
      const px = x + dx * u - dy * v;
      const py = y + dy * u + dx * v;
      if (j) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.closePath();
    c.fill();

    if (f.z > 0.1) {
      c.fillStyle = css(mix(mix(dark, [226, 232, 170], 0.45), [104, 88, 48], dry));
      c.beginPath();
      c.arc(x, y, size * lerp(0.19, 0.42, dry), 0, TAU);
      c.fill();
    }
  }
};

// With many plants the heads are drawn once and reused as images
const headCache = new Map();
let headCacheSize = 0;
const HEAD_FRAMES = 12; // per unit of age

const drawCachedHead = (cx, cy, r, age, color, variant) => {
  const size = Math.ceil((camera.scale * HEAD_RADIUS * 2.6 * dpr) / 48) * 48;
  if (size !== headCacheSize) {
    headCache.clear();
    headCacheSize = size;
  }
  const frame = Math.round(age * HEAD_FRAMES);
  const tilt = PETALS[color][2] ? Math.round(camera.cos * 8) : 0;
  const key = `${frame}/${color}/${variant}/${tilt}`;
  let image = headCache.get(key);
  if (!image) {
    image = document.createElement("canvas");
    image.width = image.height = size;
    drawHead(image.getContext("2d"), size / 2, size / 2, size / 2.6, frame / HEAD_FRAMES, color, variant);
    headCache.set(key, image);
  }
  const half = r * 1.3;
  ctx.drawImage(image, cx - half, cy - half, half * 2, half * 2);
};

/* ---------- Plant ---------- */

// Less detail when the garden is big and every plant is small on the screen
const isFar = () => camera.scale < 48;

const BULB_RADIUS = 0.5;
const STEM_HEIGHT = 3.4;
const HEAD_RADIUS = 0.74;

// Everything that changes during the cycle, from p.growth (see STAGES)
const plantShape = (p) => {
  const g = p.growth;
  const splitting = ramp(g, 7, 7.95);
  // without health the whole plant dries
  const sick = ramp(1 - p.health, 0.1, 1);
  const bulb = BULB_RADIUS * p.size * (1 + 0.16 * ramp(g, 6, 7.2) - 0.16 * ramp(g, 7.3, 8));
  const shape = {
    // fattens after flowering, then gives the extra to its offset
    bulb,
    base: bulb * 1.1, // height where the leaves and the stem start
    roots: ramp(g, 1, 2) * (1 - ramp(g, 7, 7.8)),
    leaf: (0.3 * ramp(g, 1.9, 3) + 0.7 * ramp(g, 2.9, 4.2)) * (1 - ramp(g, 7, 7.8)),
    spread: ramp(g, 2.6, 4.2),
    wilt: Math.max(ramp(g, 6, 7.2), sick * 0.9),
    stem: ramp(g, 3.8, 5.1) * (1 - ramp(g, 7.1, 7.8)),
    head: g < 5 ? 0 : (0.3 + 0.7 * ramp(g, 5, 5.5)) * (1 - 0.12 * ramp(g, 6, 7)) * (1 - ramp(g, 7.1, 7.7)),
    age: ramp(g, 4.95, 5.55) + Math.max(ramp(g, 5.95, 7), sick * 0.8),
    bud: ramp(g, 3.9, 4.8) * (1 - ramp(g, 5.05, 5.35)),
    splitting,
    alive: 1,
  };
  if (!p.dying) return shape;

  // it dries at once, then sinks until nothing is left
  const alive = 1 - ramp(p.dying, 0.3, 1);
  for (const part of ["bulb", "base", "roots", "leaf", "stem", "head", "bud"]) shape[part] *= alive;
  shape.wilt = Math.max(shape.wilt, ramp(p.dying, 0, 0.35));
  shape.age = Math.max(shape.age, 2 * ramp(p.dying, 0, 0.35));
  shape.alive = alive;
  return shape;
};

// Where the offset sits while it is still attached to its mother
const offsetShape = (p, shape, angle = p.splitAngle) => {
  const r = BULB_RADIUS * OFFSET_SIZE * lerp(0.35, 1, shape.splitting) * shape.alive;
  const d = lerp(shape.bulb * 0.7, shape.bulb + r * 0.95, shape.splitting);
  return {
    x: p.x + Math.cos(angle) * d,
    y: p.y + Math.sin(angle) * d,
    r,
  };
};

const swayOf = (p, time) =>
  Math.sin(time * 1.1 + p.x * 0.7 + p.y * 0.4) * 0.035 +
  Math.sin(time * 2.3 + p.seed * 9) * 0.012;

const stemHeight = (p, shape) =>
  STEM_HEIGHT * p.size * (0.88 + 0.24 * rand(p.seed, 1)) * shape.stem;
// How much the stem goes to the front or the back at a height over its base
const stemLean = (p, shape, z) => {
  const height = stemHeight(p, shape);
  return height < 0.1 ? 0 : ((rand(p.seed, 3) - 0.5) * 0.14 * Math.min(z, height) ** 2) / height;
};

const stemPoint = (p, shape, sway, t) => {
  const height = stemHeight(p, shape);
  const z = shape.base + height * t;
  const lean = (rand(p.seed, 2) - 0.5) * 0.22 + sway + 0.12 * shape.wilt * (rand(p.seed, 5) - 0.5);
  return [
    p.x + lean * height * t * t,
    p.y + stemLean(p, shape, height * t),
    z,
  ];
};

// Both edges and the middle of a leaf, in world coordinates. Every leaf has its
// own length, width, weight, side bend and waves; leafSeed changes every cycle.
const leafCurve = (p, shape, sway, i) => {
  const dice = (k) => rand(p.leafSeed, i * 11 + k);
  const a = i * 2.39996 + rand(p.leafSeed, 901) * TAU + (dice(1) - 0.5) * 1.2;
  const length = 2.4 * p.size * (0.5 + 0.7 * dice(2)) * shape.leaf;
  const width = 0.2 * p.size * (0.6 + 0.75 * dice(3)) *
    clamp(shape.leaf * 2.2) * (1 - 0.45 * shape.wilt);
  const steps = isFar() ? 6 : 9;
  const floppy = rand(p.leafSeed, 902); // some plants stand up more than others
  const droop = 0.3 + 0.5 * floppy + 0.8 * dice(4) + 0.7 * shape.wilt;
  const start = 1.05 + 0.4 * dice(5);
  const bend = (dice(6) - 0.5) * 1.9;
  const left = [], right = [], middle = [];
  let x = p.x + Math.cos(a) * shape.bulb * 0.1;
  let y = p.y + Math.sin(a) * shape.bulb * 0.1;
  let z = shape.base;

  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const turn = a + bend * t * t * shape.spread;
    const cosT = Math.cos(turn);
    const sinT = Math.sin(turn);
    const wave = 1 + 0.13 * Math.sin(t * 10 + dice(7) * TAU);
    const w = width * Math.min(1, 0.5 + 1.8 * t) * Math.sqrt(Math.max(0, 1 - t * t * t)) * wave;
    const sx = x + sway * z * 0.5;
    const tilt = 0.35 + (dice(8) - 0.5) * 0.9 * t;
    left.push([sx - sinT * w, y + cosT * w, z + w * tilt]);
    right.push([sx + sinT * w, y - cosT * w, z + w * (0.7 - tilt)]);
    middle.push([sx, y, z]);
    const angle = lerp(1.5, start - 1.75 * droop * t, shape.spread);
    x += (cosT * Math.cos(angle) * length) / steps;
    y += (sinT * Math.cos(angle) * length) / steps;
    z = Math.max(0.03, z + (Math.sin(angle) * length) / steps);
  }
  return { left, right, middle, sinA: Math.sin(a) };
};

const leafGreen = (tone) => mix(GREEN_DARK, GREEN_LIGHT, 0.05 + 0.9 * tone);

const drawLeaf = (leaf, wilt, tone) => {
  const mid = leaf.middle.map((q) => project(...q));
  const left = leaf.left.map((q) => project(...q));
  const right = leaf.right.map((q) => project(...q));
  const base = mix(leafGreen(tone), mix(YELLOW, STRAW, wilt), wilt);
  // the whole leaf, then its other half on top: no gap between them
  ctx.fillStyle = css(shade(base, 1 + 0.16 * leaf.sinA));
  ctx.beginPath();
  tracePoints(ctx, left.concat(right.slice().reverse()));
  ctx.fill();
  ctx.fillStyle = css(shade(base, 1 - 0.16 * leaf.sinA));
  ctx.beginPath();
  tracePoints(ctx, right.concat(mid.slice().reverse()));
  ctx.fill();
  if (!isFar()) {
    ctx.beginPath();
    mid.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = "rgba(235, 250, 200, 0.28)";
    ctx.lineWidth = 0.014 * camera.scale;
    ctx.stroke();
  }
};

const drawStem = (points, size, wilt) => {
  const screen = points.map((q) => project(...q));
  const green = mix(mix(GREEN_DARK, GREEN_LIGHT, 0.45), STRAW, wilt);
  const width = Math.max(1.2, 0.13 * size * camera.scale);
  ctx.lineCap = "round";
  for (const [color, w, dx] of [
    [shade(green, 0.78), width, 0],
    [shade(green, 1.18), width * 0.42, -width * 0.16],
  ]) {
    ctx.beginPath();
    screen.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y) : ctx.moveTo(x + dx, y)));
    ctx.strokeStyle = css(color);
    ctx.lineWidth = w;
    ctx.stroke();
  }
};

/* ---------- Shadows ---------- */

// All of them are one single path, so that overlaps do not get darker
const onGround = ([x, y, z]) => project(x + z * daytime.shadow[0], y + z * daytime.shadow[1], 0);

const shadowBall = (center, r) => {
  const [x, y] = onGround(center);
  ctx.moveTo(x + r * camera.scale, y);
  ctx.ellipse(x, y, r * camera.scale, r * camera.scale * camera.sin, 0, 0, TAU);
  ctx.closePath();
};

/* ---------- Scene ---------- */

const drawDrop = (x, y, alpha) => {
  ctx.fillStyle = `rgba(170, 220, 255, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, 0.035 * camera.scale + 0.8, 0.055 * camera.scale + 1, 0, 0, TAU);
  ctx.fill();
};

// Leaves, stem and flower. With shadows, the current path collects them.
const addGreens = (p, shape, sway, add, liveHeads, shadows) => {
  if (shape.leaf > 0.01) {
    for (let i = 0; i < p.leaves; i++) {
      const leaf = leafCurve(p, shape, sway, i);
      const middle = leaf.middle[leaf.middle.length >> 1];
      if (shadows) traceSameWay(leaf.left.map(onGround).concat(leaf.right.map(onGround).reverse()));
      add(depthOf(...middle), () => drawLeaf(leaf, shape.wilt, rand(p.seed, i + 70)));
    }
  }

  if (shape.stem > 0.01) {
    const points = [];
    for (let k = 0; k <= 8; k++) points.push(stemPoint(p, shape, sway, k / 8));
    const w = 0.06 * p.size;
    if (shadows)
      traceSameWay(
        points.map(([x, y, z]) => onGround([x, y - w, z]))
          .concat(points.map(([x, y, z]) => onGround([x, y + w, z])).reverse()),
      );
    // two halves: the leaves of the plants around can hide the lower one
    add(depthOf(...points[2]), () => drawStem(points.slice(0, 5), p.size, shape.wilt));
    add(depthOf(...points[6]), () => drawStem(points.slice(4), p.size, shape.wilt));

    const tip = points[8];
    const r = HEAD_RADIUS * p.size * shape.head;
    const budR = 0.21 * p.size * shape.bud;
    if (shadows) shadowBall(tip, Math.max(r * (1 - 0.35 * shape.wilt), budR));
    add(depthOf(...tip) + 0.4, () => {
      if (budR > 0.005) {
        const color = mix([164, 192, 118], PETALS[p.color][1], ramp(p.growth, 4.4, 5));
        drawTurned(tip[0], tip[1], tip[2] + budR * 0.6, budR, BUD_PROFILE, 8, p.seed * TAU, color, 0.03);
      }
      if (r > 0.01) {
        const [x, y] = project(...tip);
        const variant = p.seed < 0.5 ? 0 : 1;
        if (liveHeads) drawHead(ctx, x, y, r * camera.scale, shape.age, p.color, variant);
        else drawCachedHead(x, y, r * camera.scale, shape.age, p.color, variant);
      }
    });
  }
};

const drawGarden = (plants, drops, selected, time) => {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineJoin = "round";
  drawGround();
  drawHoles();

  const parts = []; // [depth, draw]
  const add = (depth, draw) => parts.push([depth, draw]);
  const liveHeads = plants.length <= 10;

  ctx.beginPath();
  for (const p of plants) {
    const shape = plantShape(p);
    const sway = swayOf(p, time);
    const turn = p.seed * TAU;

    shadowBall([p.x, p.y, shape.bulb * 0.5], shape.bulb);
    add(depthOf(p.x, p.y, 0) - 0.5, () => {
      if (shape.roots > 0.01) drawRoots(p, shape.bulb, shape.roots);
    });
    add(depthOf(p.x, p.y, shape.bulb * 0.5), () => drawBulb(p.x, p.y, shape.bulb, turn, p.wet));

    if (p.growth >= 7) {
      const o = offsetShape(p, shape);
      shadowBall([o.x, o.y, o.r * 0.5], o.r);
      add(depthOf(o.x, o.y, o.r * 0.5), () => drawBulb(o.x, o.y, o.r, turn + 1, p.wet));
    }

    addGreens(p, shape, sway, add, liveHeads, true);
  }
  ctx.fillStyle = `rgba(18, 12, 30, ${0.34 * daytime.shadowDark})`;
  ctx.fill();

  // ring around the plant shown in the bottom panel
  if (plants.length > 1 && selected) {
    const [x, y] = project(selected.x, selected.y, 0);
    const r = 0.95 * camera.scale;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * camera.sin, 0, 0, TAU);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const d of drops) {
    if (d.z <= 0) continue; // already in the soil
    add(depthOf(d.plant.x + d.dx, d.plant.y + d.dy, d.z), () =>
      drawDrop(...project(d.plant.x + d.dx, d.plant.y + d.dy, d.z), 0.9));
  }

  parts.sort((a, b) => a[0] - b[0]);
  for (const part of parts) part[1]();
  drawDigs(time);
  pests.forEach(drawPest);
  drawDayTint(viewH);
  drawAerialRain(time);
  drawSizeTags(plants);
};
