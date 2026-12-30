// The farm around the plants: a clearing in the forest of the mountains, with
// the wooden house, the stream, the paths and the stone walls. The flat things
// are shapes on the ground, and what stands on it is sorted by depth together
// with the plants. Trees, rocks and bushes are pictures made once per season.

const HOUSE = { x0: -3, x1: 6.4, y0: -16.8, y1: -10.6, z0: 0.7, z1: 5, top: 7.2 };
const SPRITE_PX = 44; // for one unit

/* ---------- Camera ---------- */

// Half of the width and the depth of an area on the screen, turned
const halfOf = (rx, ry) => {
  const { turnSin, turnCos } = camera;
  return [Math.abs(rx * turnCos) + Math.abs(ry * turnSin), Math.abs(rx * turnSin) + Math.abs(ry * turnCos)];
};

// Near: every plant of the area with its full height between the two panels.
// Far: the whole farm. spot.zoom goes from one to the other
const updateCamera = (plants, ease) => {
  camera.sin = Math.sin(orbit.pitch);
  camera.cos = Math.cos(orbit.pitch);
  camera.turnSin = Math.sin(orbit.yaw);
  camera.turnCos = Math.cos(orbit.yaw);
  const plot = PLOTS[spot.plot];
  const here = plants.filter((p) => p.plot === spot.plot);
  // on a phone held sideways the panels are in the corners
  const [top, bottom] = viewH <= 500 ? [24, 16] : [118, 104];
  const high = Math.max(120, viewH - top - bottom);

  let near = { x: plot.x, y: plot.y };
  let tall = 4.5 * camera.cos;
  if (here.length && isOpen(spot.plot)) {
    const xs = here.map((p) => p.x), ys = here.map((p) => p.y);
    near = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    const reach = Math.max(...here.map((p) => Math.hypot(p.x - near.x, p.y - near.y)));
    near.scale = Math.min(80, viewW / (reach * 2 + 5.4), high / ((reach * 2 + 4) * camera.sin + tall));
  } else {
    const [w, d] = halfOf(plot.rx, plot.ry);
    near.scale = Math.min(112, viewW / (w * 2 + 2), high / ((d * 2 + 2) * camera.sin + tall));
  }

  const [w, d] = halfOf(FARM.rx, FARM.ry);
  const farScale = Math.max(Math.min(viewW / (w * 2 + 3), high / (d * 2 * camera.sin + 4)), Math.min(12, high / (d * 2 * camera.sin)));
  // on a narrow screen the farm does not fit: stay near the area
  const hidden = Math.max(0, w - viewW / farScale / 2);
  const side = clamp((plot.x - FARM.x) * camera.turnCos - (plot.y - FARM.y) * camera.turnSin, -hidden, hidden);
  const far = { x: FARM.x + side * camera.turnCos, y: FARM.y - side * camera.turnSin };

  near.scale = Math.max(near.scale, farScale * 1.2);
  const wanted = farScale * (near.scale / farScale) ** spot.zoom;
  camera.scale = lerp(camera.scale || wanted, wanted, ease);
  // the point under the middle of the area does not move while it zooms
  const k = clamp((1 / camera.scale - 1 / near.scale) / (1 / farScale - 1 / near.scale));
  camera.x = lerp(camera.x, lerp(near.x, far.x, k), ease);
  camera.y = lerp(camera.y, lerp(near.y, far.y, k), ease);
  tall *= 1 - k;
  originY = lerp(originY || viewH / 2, top + high / 2 + (tall / 2) * camera.scale, ease);
};

const toGround = (sx, sy) => {
  const right = (sx - viewW / 2) / camera.scale, front = (sy - originY) / (camera.scale * camera.sin);
  return [camera.x + right * camera.turnCos + front * camera.turnSin, camera.y - right * camera.turnSin + front * camera.turnCos];
};

/* ---------- Shapes on the ground ---------- */

// A line that gets wide: [x, y, half of the width][], with round corners
const ribbon = (points) => {
  const left = [], right = [];
  const at = (i) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++)
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const curve = (q) => {
        const [a, b, c, d] = [at(i - 1)[q], at(i)[q], at(i + 1)[q], at(i + 2)[q]];
        return [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3),
          0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * t + 3 * (3 * b - a - 3 * c + d) * t * t)];
      };
      const [x, dx] = curve(0), [y, dy] = curve(1), [w] = curve(2);
      const l = Math.hypot(dx, dy) || 1, wave = w * (1 + 0.09 * Math.sin(i * 8 + k + x));
      left.push([x - (dy / l) * wave, y + (dx / l) * wave]);
      right.push([x + (dy / l) * wave, y - (dx / l) * wave]);
    }
  return left.concat(right.reverse());
};
const around = (x, y, rx, ry, waves = 0.06, n = 60) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, out = 1 + waves * (Math.sin(a * 3 + x) + 0.6 * Math.sin(a * 7 + y));
    return [x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out];
  });

const STREAM = [[34, -150, 1.6], [26, -100, 1.6], [30, -62, 1.6], [25, -36, 1.6], [21, -26, 1.5], [18.5, -19, 1.7], [19.8, -12, 1.4], [18.2, -5.4, 1.6], [18.6, 1, 2.4], [18.4, 7, 3.4], [17.4, 13, 2.2], [15.4, 18.5, 1.4], [16.5, 26, 1.6], [19, 38, 1.8], [16, 64, 1.8], [20, 100, 1.8], [15, 150, 1.8]];
const POOL = [18.6, 6.2, 5, 4.6];
const PATHS = [
  [[4.4, -9.8, 0.9], [1, -8.2, 0.85], [-5, -7.2, 0.8], [-8.2, -5, 0.8], [-8.1, 1, 0.75], [-7.9, 5.6, 0.85], [-6.6, 9, 0.75], [-6.3, 14, 0.75], [-6.6, 19.5, 0.9], [-7.5, 34, 1], [-6, 62, 1], [-7.5, 100, 1], [-6, 150, 1]],
  [[-7.9, 5.6, 0.7], [-2, 6.6, 0.75], [5, 6.7, 0.7], [11.6, 5.4, 0.8]],
  [[4, -9, 0.8], [9.5, -8, 0.7], [15, -6.4, 0.7], [22, -5.4, 0.7], [24.4, -4.6, 0.6]],
  [[-5, -7.4, 0.7], [-9, -9.6, 0.7], [-12.5, -11, 0.9]],
  [[7, -9.6, 0.6], [10.4, -10.6, 0.7]],
].map(ribbon);
const YARD = around(1.2, -10.8, 10.5, 4.2, 0.05);
const CLEARING = around(FARM.x, FARM.y - 0.5, FARM.rx + 1, FARM.ry + 0.5, 0.012, 90);
// The stream and the pool overlap: both must turn the same way, or the shared
// part would be a hole
const sameWay = (points) => {
  let area = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    area += x * ny - nx * y;
  });
  return area < 0 ? points.reverse() : points;
};
const BANK = [ribbon(STREAM.map(([x, y, w]) => [x, y, w + 0.75])), around(POOL[0], POOL[1], POOL[2] + 0.8, POOL[3] + 0.8, 0.05)];
const WATER = [ribbon(STREAM), around(...POOL, 0.05)].map(sameWay);

const traceGround = (points) => {
  points.forEach(([x, y], i) => {
    const at = project(x, y, 0);
    if (i) ctx.lineTo(...at);
    else ctx.moveTo(...at);
  });
  ctx.closePath();
};
const fillGround = (shapes, fill, edge) => {
  ctx.fillStyle = fill;
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.22 * camera.scale;
  }
  // all in one path: snow is not painted twice where two paths meet
  ctx.beginPath();
  for (const points of shapes) traceSameWay(points.map(([x, y]) => project(x, y, 0)));
  if (edge) ctx.stroke();
  ctx.fill();
};

const dirtPattern = makeTile("#7d5b40", (stamp) => {
  for (let i = 0; i < 2600; i++) {
    const r = Math.random() < 0.05 ? 5 + Math.random() * 7 : 1 + Math.random() * 4;
    const color = `hsl(${18 + Math.random() * 14}, ${20 + Math.random() * 16}%, ${26 + Math.random() * 20}%)`;
    const a = Math.random() * TAU;
    stamp(Math.random() * TILE, Math.random() * TILE, 16, (c) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.6, a, 0, TAU);
      c.fill();
    });
  }
  // fallen leaves
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * TAU, color = ["#a5743a", "#8c8a3c", "#6d4526", "#b98d4b"][i % 4];
    stamp(Math.random() * TILE, Math.random() * TILE, 16, (c) => {
      c.rotate(a);
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, 0, 9, 3.4, 0, 0, TAU);
      c.fill();
    });
  }
});
const forestPattern = makeTile("#1f3a22", (stamp) => {
  for (let i = 0; i < 4200; i++) {
    const a = Math.random() * TAU, r = 5 + Math.random() * 13;
    const color = `hsl(${100 + Math.random() * 34}, ${26 + Math.random() * 16}%, ${11 + Math.random() * 15}%)`;
    stamp(Math.random() * TILE, Math.random() * TILE, 20, (c) => {
      c.rotate(a);
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.36, 0, 0, TAU);
      c.fill();
    });
  }
});

// Grass blades that hang over the edge of an open area
const drawEdgeGrass = (plot) => {
  const blades = Math.min(420, Math.round((plot.rx + plot.ry) * 30));
  for (const [part, color] of [[63, 106, 46], [95, 145, 69], [118, 166, 83]].entries()) {
    ctx.beginPath();
    for (let i = part; i < blades; i += 3) {
      const a = ((i + rand(3, i)) / blades) * TAU;
      const len = 0.14 + 0.2 * rand(5, i);
      const [bx, by] = edgeOf(plot, a, 1.01 + 0.02 * rand(4, i));
      const turn = a + (rand(6, i) - 0.5) * 1.8;
      const [x0, y0] = project(bx, by, 0);
      const [x1, y1] = project(bx - Math.cos(turn) * len, by - Math.sin(turn) * len, 0.12);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.strokeStyle = inSeason(color);
    ctx.lineWidth = Math.max(1, 0.028 * camera.scale);
    ctx.stroke();
  }
};

const drawPlotSoil = (plot, i) => {
  const [x, y] = project(plot.x, plot.y, 0);
  const reach = (plot.rx + 2) * camera.scale;
  if (x < -reach || x > viewW + reach || y < -reach || y > viewH + reach) return;
  const outline = Array.from({ length: 72 }, (_, k) => edgeOf(plot, (k / 72) * TAU));
  const ready = openPart(i);
  ctx.beginPath();
  traceGround(outline);
  ctx.fillStyle = "rgba(40, 52, 22, 0.4)"; // wild grass
  ctx.fill();
  if (ready > 0) {
    ctx.globalAlpha = ready < 1 ? 0.15 + 0.5 * ready : 1;
    ctx.fillStyle = placePattern(soilPattern);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (calendar.snow) {
    washSeason(0.3 * calendar.snow);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = "rgba(25, 14, 8, 0.4)";
  ctx.lineWidth = 0.12 * camera.scale;
  ctx.stroke();
  if (ready === 1) drawEdgeGrass(plot);
};

const drawStream = (time) => {
  fillGround(BANK, placePattern(dirtPattern));
  if (calendar.snow) {
    washSeason(0.5 * calendar.snow);
    fillGround(BANK, ctx.fillStyle);
    ctx.globalAlpha = 1;
  }
  fillGround(WATER, "#31402f", "rgba(48, 30, 16, 0.6)");
  ctx.save();
  ctx.beginPath();
  for (const shape of WATER) traceGround(shape);
  const [, y0] = project(FARM.x, FARM.y - 20, 0), [, y1] = project(FARM.x, FARM.y + 20, 0);
  const water = ctx.createLinearGradient(0, Math.min(y0, y1), 0, Math.max(y0, y1));
  water.addColorStop(0, css(mix([112, 140, 128], [176, 204, 218], calendar.snow * 0.7)));
  water.addColorStop(1, css(mix([84, 108, 84], [150, 184, 202], calendar.snow * 0.7)));
  ctx.fillStyle = water;
  ctx.fill();
  ctx.clip();

  // light that goes with the water, faster where it is narrow
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(226, 240, 232, 0.32)";
  ctx.lineWidth = Math.max(0.8, 0.055 * camera.scale);
  ctx.setLineDash([0.7 * camera.scale, 1.5 * camera.scale]);
  for (const [i, by] of [-0.6, -0.15, 0.3, 0.7].entries()) {
    ctx.beginPath();
    ctx.lineDashOffset = -(time * (1.1 + 0.3 * rand(71, i)) + i * 0.9) * camera.scale;
    STREAM.forEach(([x, y, w], k) => {
      const at = project(x + by * w + 0.18 * Math.sin(time * 0.8 + k + i), y, 0);
      if (k) ctx.lineTo(...at);
      else ctx.moveTo(...at);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // slow rings in the pool
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const beat = time * 0.22 + rand(72, i), turn = Math.floor(beat);
    const x = POOL[0] + (rand(73 + (turn % 9), i) - 0.5) * 7, y = POOL[1] + (rand(84 + (turn % 9), i) - 0.5) * 6;
    const [px, py] = project(x, y, 0), r = (beat - turn) * 0.9 * camera.scale;
    ctx.moveTo(px + r, py);
    ctx.ellipse(px, py, r, r * camera.sin, 0, 0, TAU);
  }
  ctx.strokeStyle = "rgba(230, 244, 240, 0.2)";
  ctx.stroke();
  ctx.restore();
  drawFalls(time);
};
// White water where the stream comes down from the mountain and over the dam
const drawFalls = (time) => {
  const s = camera.scale;
  for (const [x, y, w, high] of [[19.2, -17.4, 1.5, 1.5], [16.6, 15, 1.7, 0.5]]) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const dx = ((i + 0.5) / 16 - 0.5) * 2 * w;
      const way = (time * 1.5 + rand(75, i)) % 1;
      const a = project(x + dx, y + way * 1.3, high * (1 - way) + 0.05), b = project(x + dx, y + way * 1.3 + 0.5, high * (1 - way) * 0.6);
      ctx.moveTo(...a);
      ctx.lineTo(...b);
    }
    ctx.strokeStyle = "rgba(240, 248, 250, 0.62)";
    ctx.lineWidth = Math.max(1, 0.12 * s);
    ctx.lineCap = "round";
    ctx.stroke();
  }
};

const drawFarmGround = (time) => {
  ctx.fillStyle = placePattern(forestPattern);
  ctx.fillRect(0, 0, viewW, viewH);
  if (calendar.snow) {
    washSeason(0.5 * calendar.snow);
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  traceGround(CLEARING);
  ctx.strokeStyle = "rgba(38, 66, 30, 0.6)";
  ctx.lineWidth = 1.2 * camera.scale;
  ctx.stroke();
  ctx.fillStyle = placePattern(grassPattern);
  ctx.fill();
  washSeason();
  ctx.fill();
  ctx.globalAlpha = 1;

  const dirt = [YARD, ...PATHS];
  fillGround(dirt, "rgba(96, 70, 44, 0.55)", "rgba(96, 76, 44, 0.45)");
  fillGround(dirt, placePattern(dirtPattern));
  if (calendar.snow) {
    washSeason(0.55 * calendar.snow);
    fillGround(dirt, ctx.fillStyle);
    ctx.globalAlpha = 1;
  }
  drawStream(time);
  PLOTS.forEach(drawPlotSoil);
};

/* ---------- Pictures of what stands ---------- */

const sprites = new Map();
let spritesOf = ""; // the season they were made in

// draw(c) works in units, with 0, 0 at the middle of the bottom
const spriteOf = (name, w, h, draw) => {
  let sprite = sprites.get(name);
  if (!sprite) {
    const image = document.createElement("canvas");
    image.width = Math.ceil(w * SPRITE_PX);
    image.height = Math.ceil(h * SPRITE_PX);
    const c = image.getContext("2d");
    c.setTransform(SPRITE_PX, 0, 0, SPRITE_PX, image.width / 2, image.height);
    c.lineCap = c.lineJoin = "round";
    draw(c);
    sprite = { image, w, h };
    sprites.set(name, sprite);
  }
  return sprite;
};
// The forest is always green, so the season only shows a little on it
const leafTint = (color, k = 0.55) => mix(color, calendar.tint, calendar.amount * k);

const putSprite = ({ image, w, h }, [x, y], size = 1, tall = 1, flip = false) => {
  const s = camera.scale * size;
  if (x + w * s < 0 || x - w * s > viewW || y < -10 || y - h * s > viewH) return;
  if (!flip) {
    ctx.drawImage(image, x - (w * s) / 2, y - h * s * tall, w * s, h * s * tall);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-1, 1);
  ctx.drawImage(image, (-w * s) / 2, -h * s * tall, w * s, h * s * tall);
  ctx.restore();
};

// The top of a tree: big dark balls, then a lot of leaves with light from the left
const CROWNS = [[[30, 66, 36], [92, 142, 62]], [[34, 76, 44], [84, 146, 78]], [[44, 80, 34], [128, 164, 66]], [[26, 58, 40], [70, 122, 74]]];
const crownSprite = (i) =>
  spriteOf("crown" + i, 8, 8, (c) => {
    const [dark, light] = CROWNS[i].map((v) => leafTint(v));
    const balls = Array.from({ length: 15 }, (_, k) => {
      const a = k * 2.39996, r = Math.sqrt(k / 15) * 2.35;
      return [Math.cos(a) * r, -4 + Math.sin(a) * r * 0.95, 1.05 + 0.5 * rand(i + 30, k)];
    });
    for (const [x, y, r] of balls) blob(c, x, y + 0.2, r, r, shade(dark, 0.62));
    balls.sort((a, b) => a[1] - b[1]);
    for (const [k, [x, y, r]] of balls.entries()) {
      blob(c, x, y, r * 0.97, r * 0.93, shade(dark, 0.85));
      for (let j = 0; j < 95; j++) {
        const a = rand(k + 40, j + i) * TAU, q = Math.sqrt(rand(k + 60, j)) * r * 1.06;
        const lx = Math.cos(a) * q, ly = Math.sin(a) * q;
        const lit = clamp(0.42 - (lx * 0.3 + ly * 0.42) / r + (rand(k + 80, j) - 0.5) * 0.5);
        blob(c, x + lx, y + ly, 0.17, 0.075, mix(dark, light, lit), rand(k + 90, j) * TAU);
      }
    }
  });

const bushSprite = (i) =>
  spriteOf("bush" + i, 3, 2.2, (c) => {
    const [dark, light] = CROWNS[(i + 1) % 4].map((v) => leafTint(v, 0.8));
    blob(c, 0, -0.75, 1.15, 0.75, shade(dark, 0.7));
    for (let j = 0; j < 190; j++) {
      const a = rand(i + 100, j) * TAU, q = Math.sqrt(rand(i + 101, j));
      const x = Math.cos(a) * q * 1.3, y = -0.85 + Math.sin(a) * q * 0.85;
      blob(c, x, Math.min(-0.08, y), 0.2, 0.085, mix(dark, light, clamp(0.45 - x * 0.2 - (y + 0.85) * 0.45 + (rand(i + 102, j) - 0.5) * 0.4)), a);
    }
  });

// Long thin stems that bend, with a lot of narrow leaves
const bambooSprite = (i) =>
  spriteOf("bamboo" + i, 8, 9, (c) => {
    const dark = leafTint([62, 98, 40]), light = leafTint([168, 194, 84]);
    for (let k = 0; k < 13; k++) {
      const lean = (k / 12 - 0.5) * 2 + (rand(i + 110, k) - 0.5) * 0.5, tall = 6 + 2.4 * rand(i + 111, k);
      const at = (t) => [lean * 0.35 + lean * 2.9 * t * t, -tall * (t - 0.22 * Math.abs(lean) * t * t)];
      limb(c, Array.from({ length: 9 }, (_, q) => at(q / 8)), 0.09, mix([116, 134, 62], [160, 160, 84], rand(i + 112, k)));
      for (let j = 0; j < 62; j++) {
        const t = 0.25 + 0.75 * rand(k + 113, j), [x, y] = at(t);
        const a = lean * 0.5 + (rand(k + 114, j) - 0.5) * 2.6 + Math.PI / 2;
        const px = x + (rand(k + 115, j) - 0.5) * 1.3, py = y + (rand(k + 116, j) - 0.4) * 0.9;
        blob(c, px + Math.cos(a) * 0.2, py + Math.sin(a) * 0.2, 0.3, 0.05, mix(dark, light, clamp(rand(k + 117, j) - lean * 0.12)), a);
      }
    }
  });

// A few big stars of leaves over a thin trunk
const papayaSprite = () =>
  spriteOf("papaya", 5, 7, (c) => {
    limb(c, [[0, 0], [0.08, -2.4], [0, -4.8]], 0.26, [150, 134, 104]);
    limb(c, [[-0.07, 0], [0, -2.4], [-0.07, -4.8]], 0.08, [186, 172, 138]);
    const dark = leafTint([54, 104, 44]), light = leafTint([126, 178, 72]);
    for (let k = 0; k < 6; k++) blob(c, Math.cos(k * 2) * 0.24, -4.3 + k * 0.13, 0.17, 0.25, [98 + k * 8, 134, 58]);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU, x = Math.cos(a) * 1.6, y = -5.2 + Math.sin(a) * 0.95;
      limb(c, [[0, -4.8], [x, y]], 0.05, [132, 152, 82]);
      for (let j = 0; j < 7; j++) {
        const b = a + (j / 6 - 0.5) * 3.6;
        blob(c, x + Math.cos(b) * 0.36, y + Math.sin(b) * 0.27, 0.42, 0.12, mix(dark, light, clamp(0.4 - Math.sin(a) * 0.4 + 0.2 * (j % 2))), b);
      }
    }
  });

// A side with light, one in the shadow, and the flat top
const rockSprite = (i) =>
  spriteOf("rock" + i, 2.6, 2, (c) => {
    const n = 10, dice = (k) => rand(i + 120, k);
    const edge = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * TAU + 0.2, r = 0.86 + 0.22 * dice(k);
      return [Math.cos(a) * 1.08 * r, Math.min(-0.02, -0.72 + Math.sin(a) * (Math.sin(a) > 0 ? 0.74 : 0.86) * r)];
    });
    const base = mix([122, 122, 120], [140, 124, 106], dice(20));
    c.beginPath();
    tracePoints(c, edge);
    c.fillStyle = css(shade(base, 0.62));
    c.fill();
    c.save();
    c.clip();
    // big flat pieces, each one a bit lighter and more to the top left
    const plane = (points, k, white = 0) => {
      c.beginPath();
      tracePoints(c, points);
      c.fillStyle = css(mix(shade(base, k), [236, 242, 248], white));
      c.fill();
    };
    const x0 = 0.18 + 0.35 * dice(21), y0 = -0.74 - 0.12 * dice(22);
    plane([[-1.4, -2], [x0 + 0.25, -2], [x0, y0], [x0 + 0.12, 0.2], [-1.4, 0.2]], 0.86);
    plane([[-1.4, -0.9], [-0.55, y0 + 0.1], [-0.5 + 0.2 * dice(23), 0.2], [-1.4, 0.2]], 0.98);
    plane([[-1.4, -2], [1.4, -2], [0.98, -1.12], [x0, y0], [-0.55, y0 + 0.1], [-1.4, -0.86]], 1.2, calendar.snow * 0.85);
    plane([[0.55, -0.5], [1.4, -0.75], [1.4, 0.2], [0.72, 0.2]], 0.5);
    c.lineWidth = 0.022;
    c.strokeStyle = "rgba(30, 26, 24, 0.4)";
    c.beginPath();
    for (const [x, y, dx, dy] of [[-0.3, -0.62, 0.16, 0.5], [0.42, -0.6, 0.2, 0.34], [-0.75, -0.55, 0.12, 0.3], [-0.2, -1.18, 0.4, 0.12]]) {
      c.moveTo(x, y);
      c.lineTo(x + dx * 0.4 + 0.05, y + dy * 0.5);
      c.lineTo(x + dx, y + dy);
    }
    c.stroke();
    // moss and little marks
    for (let j = 0; j < 34; j++) {
      const x = (rand(i + 124, j) - 0.5) * 2, y = -0.05 - rand(i + 125, j) * 1.4;
      const moss = i % 3 === 0 ? 0.75 : i % 3 === 1 ? 0.3 : 0;
      blob(c, x, y, 0.05 + 0.05 * rand(i + 126, j), 0.035, mix(shade(base, y < y0 ? 1.05 : 0.78), [98, 122, 62], moss), j);
    }
    c.restore();
  });

const weedSprite = (i) =>
  spriteOf("weeds" + i, 2.6, 2.4, (c) => {
    const dark = leafTint([58, 92, 40], 0.9), light = leafTint([150, 176, 80], 0.9);
    for (let k = 0; k < 46; k++) {
      c.save();
      c.translate(0, -0.55 * (1 - k / 45)); // the ones behind start higher
      const x = (rand(i + 130, k) - 0.5) * (1.7 - Math.abs(k - 22) / 30), lean = x * 0.9 + (rand(i + 131, k) - 0.5) * 0.8, tall = 0.6 + 1.05 * rand(i + 132, k);
      c.beginPath();
      c.moveTo(x - 0.05, 0);
      c.quadraticCurveTo(x, -tall * 0.6, x + lean * 0.7, -tall);
      c.quadraticCurveTo(x + 0.09, -tall * 0.55, x + 0.06, 0);
      c.fillStyle = css(mix(dark, light, rand(i + 133, k)));
      c.fill();
      if (k % 9 === 0) blob(c, x + lean * 0.7, -tall, 0.1, 0.1, [[226, 214, 120], [232, 232, 226], [206, 140, 176]][(k / 9 + i) % 3 | 0]);
      c.restore();
    }
  });

const stumpSprite = (i) =>
  spriteOf("stump" + i, 3, 1.7, (c) => {
    const bark = [104, 76, 52];
    for (const [x, y] of [[-1.25, -0.1], [-0.7, 0], [0.85, -0.02], [1.3, -0.16]]) limb(c, [[x * 0.4, -0.35], [x, y - 0.06]], 0.2, shade(bark, 0.8));
    c.beginPath();
    c.moveTo(-0.72, -0.1);
    c.quadraticCurveTo(-0.52, -0.6, -0.55, -1.05);
    c.lineTo(0.55, -1.05);
    c.quadraticCurveTo(0.52, -0.6, 0.72, -0.1);
    c.quadraticCurveTo(0, 0.08, -0.72, -0.1);
    c.fillStyle = css(bark);
    c.fill();
    for (let k = 0; k < 8; k++) limb(c, [[-0.5 + k * 0.14, -1], [-0.6 + k * 0.17, -0.12]], 0.03, shade(bark, k % 2 ? 0.7 : 1.18));
    blob(c, 0, -1.05, 0.56, 0.27, [196, 158, 108]);
    c.strokeStyle = "rgba(120, 80, 44, 0.6)";
    c.lineWidth = 0.025;
    for (const r of [0.42, 0.28, 0.13]) {
      c.beginPath();
      c.ellipse(0.02, -1.05, r, r * 0.48, 0, 0, TAU);
      c.stroke();
    }
    blob(c, -0.42, -0.5, 0.16, 0.1, [98, 128, 62], i);
  });

/* ---------- The buildings ---------- */

const facing = (nx, ny, nz = 0) => (nx * camera.turnSin + ny * camera.turnCos) * camera.cos + nz * camera.sin;

// A flat side with 4 corners: two of the bottom, then two of the top. lines go
// along it, like planks. The light comes from the left
const drawSide = (corners, color, lines = 0, across = false, dark = 0.3) => {
  const [a, b, c, d] = corners.map((q) => project(...q));
  ctx.beginPath();
  tracePoints(ctx, [a, b, c, d]);
  ctx.fillStyle = ctx.strokeStyle = css(color);
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
  if (!lines) return;
  const [p, q, r, t] = across ? [a, d, c, b] : [a, b, c, d];
  ctx.beginPath();
  for (let i = 1; i < lines; i++) {
    const k = i / lines;
    ctx.moveTo(lerp(p[0], t[0], k), lerp(p[1], t[1], k));
    ctx.lineTo(lerp(q[0], r[0], k), lerp(q[1], r[1], k));
  }
  ctx.strokeStyle = `rgba(50, 28, 14, ${dark})`;
  ctx.lineWidth = Math.max(0.6, 0.05 * camera.scale);
  ctx.stroke();
};

// The sides of a box that can be seen. on(side): draws more on that side
const drawBox = ({ x0, x1, y0, y1, z0, z1 }, color, lines, { top = null, on = null } = {}) => {
  const sides = [
    ["front", 0, 1, [x0, y1], [x1, y1], 0.98], ["back", 0, -1, [x1, y0], [x0, y0], 0.84],
    ["left", -1, 0, [x0, y0], [x0, y1], 1.08], ["right", 1, 0, [x1, y1], [x1, y0], 0.78],
  ];
  for (const [name, nx, ny, a, b, light] of sides) {
    if (facing(nx, ny) <= 0.001) continue;
    drawSide([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], shade(color, light), lines);
    if (on) on(name);
  }
  if (top) drawSide([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], top, lines);
};

const PLANKS = [190, 154, 106];
const SHEET = [66, 70, 78];
const RUST = [116, 72, 56];
const snowy = (color) => mix(color, [238, 243, 248], calendar.snow * 0.8);

const LIGHTS = [[-3.1, -10.4, 4.4], [2.2, -10.4, 4.5], [6.5, -10.4, 4.4]]; // the bulbs of the house

const drawHouse = (time) => {
  const { x0, x1, y0, y1, z0, z1, top } = HOUSE;
  const lit = daytime.night > 0.3;
  const front = facing(0, 1) > 0;
  const middle = (y0 + y1) / 2;

  drawBox({ x0: x0 - 0.5, x1: x1 + 0.5, y0: y0 + 0.4, y1: y1 + 1.7, z0: 0.35, z1: z0 }, [122, 88, 60], 2, { top: snowy([134, 102, 74]) });
  // steps to the door
  drawBox({ x0: 3, x1: 5.4, y0: y1 + 1.7, y1: y1 + 2.4, z0: 0, z1: 0.36 }, [118, 86, 58], 0, { top: [142, 110, 80] });

  const wall = (name) => {
    if (name === "front") {
      const y = y1 + 0.02;
      drawSide([[3.2, y, z0], [5.1, y, z0], [5.1, y, 4.2], [3.2, y, 4.2]], [136, 98, 62], 5, true);
      drawSide([[4.72, y, 2.2], [4.9, y, 2.2], [4.9, y, 2.45], [4.72, y, 2.45]], [60, 44, 34]);
      drawSide([[-1.7, y, 2.1], [0.9, y, 2.1], [0.9, y, 3.9], [-1.7, y, 3.9]], [110, 78, 50]);
      const glass = lit ? [255, 214, 128] : [96, 118, 122];
      drawSide([[-1, y, 2.25], [0.2, y, 2.25], [0.2, y, 3.75], [-1, y, 3.75]], glass, 2, true, 0.6);
      drawSide([[-1.65, y, 2.15], [-1.02, y, 2.15], [-1.02, y, 3.85], [-1.65, y, 3.85]], [168, 130, 86], 5);
      drawSide([[0.22, y, 2.15], [0.85, y, 2.15], [0.85, y, 3.85], [0.22, y, 3.85]], [168, 130, 86], 5);
    }
    if (name === "left" || name === "right") {
      const x = name === "left" ? x0 - 0.02 : x1 + 0.02;
      drawSide([[x, -14.4, 2.3], [x, -12.9, 2.3], [x, -12.9, 3.7], [x, -14.4, 3.7]], lit ? [255, 206, 120] : [92, 112, 116], 2, true, 0.6);
    }
  };
  drawBox({ x0, x1, y0, y1, z0, z1 }, PLANKS, 9, { on: wall });

  // the two triangles under the roof, then its slopes, the far one first
  for (const [x, n] of [[x0, -1], [x1, 1]])
    if (facing(n, 0) > 0) drawSide([[x, y0, z1], [x, y1, z1], [x, middle, top], [x, middle, top]], shade(PLANKS, n < 0 ? 0.9 : 0.66), 5, true);
  const over = 0.75, half = (y1 - y0) / 2, drop = ((top - z1) / half) * over;
  const slope = (side) => {
    const y = side > 0 ? y1 + over : y0 - over;
    if (facing(0, side * (top - z1), half) <= 0) return;
    drawSide([[x0 - over, y, z1 - drop], [x1 + over, y, z1 - drop], [x1 + over, middle, top + 0.06], [x0 - over, middle, top + 0.06]],
      snowy(shade(SHEET, side > 0 ? 1.12 : 0.9)), 16, true, 0.35);
  };
  slope(front ? -1 : 1);
  slope(front ? 1 : -1);

  // the pipe of the stove and its smoke
  const [px, py] = project(4.6, middle - 0.6, top - 0.3), [tx, ty] = project(4.6, middle - 0.6, top + 1.1);
  const s = camera.scale;
  ctx.lineCap = "butt";
  limb(ctx, [[px, py], [tx, ty]], 0.42 * s, [58, 104, 86]);
  oval(ctx, tx, ty, 0.42 * s, 0.17 * s, "#24443a");
  for (let i = 0; i < 7; i++) {
    const age = (time * 0.13 + i / 7) % 1;
    oval(ctx, tx + (Math.sin(age * 5 + i) * 0.5 + age * 2.2) * s, ty - age * 5 * s, (0.28 + age * 0.9) * s, (0.25 + age * 0.8) * s,
      `rgba(196, 208, 220, ${0.17 * Math.sin(age * Math.PI)})`);
  }

  if (!front) return;
  // the little roof over the door
  for (const x of [2.7, 5.6]) {
    ctx.lineCap = "round";
    limb(ctx, [project(x, y1 + 1.4, z0), project(x, y1 + 1.4, 3.9)], 0.17 * s, [150, 118, 78]);
  }
  drawSide([[2.3, y1 + 1.9, 3.8], [6, y1 + 1.9, 3.8], [6, y1, 4.7], [2.3, y1, 4.7]], snowy(RUST), 9, true, 0.35);
};

const drawShed = () => {
  const [x0, x1, y0, y1] = [-15.4, -11.6, -14.6, -12.2];
  if (facing(0, 1) > 0) {
    drawBox({ x0, x1, y0, y1, z0: 0, z1: 2.6 }, [98, 72, 48], 5);
    drawSide([[x0 + 0.2, y1 + 0.02, 0.15], [x1 - 0.2, y1 + 0.02, 0.15], [x1 - 0.2, y1 + 0.02, 2.3], [x0 + 0.2, y1 + 0.02, 2.3]], [44, 30, 22]);
    // the ends of the logs
    const s = camera.scale;
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 8 - (r % 2); i++) {
        const [x, y] = project(x0 + 0.5 + i * 0.42 + (r % 2) * 0.2, y1 + 0.05, 0.36 + r * 0.42);
        oval(ctx, x, y, 0.21 * s, 0.21 * s * Math.max(0.5, camera.cos + 0.2), "#6e4a2c");
        oval(ctx, x, y, 0.16 * s, 0.16 * s * Math.max(0.5, camera.cos + 0.2), css(shade([206, 166, 112], 0.85 + 0.25 * rand(r + 8, i))));
      }
  } else drawBox({ x0, x1, y0, y1, z0: 0, z1: 2.6 }, [98, 72, 48], 5);
  drawSide([[x0 - 0.5, y1 + 0.7, 2.7], [x1 + 0.5, y1 + 0.7, 2.7], [x1 + 0.5, y0 - 0.4, 3.5], [x0 - 0.5, y0 - 0.4, 3.5]], snowy([72, 84, 104]), 7, true, 0.25);
};

const drawOuthouse = () => {
  const box = { x0: 11, x1: 13.2, y0: -14.2, y1: -12, z0: 0, z1: 4 };
  drawBox(box, [176, 134, 92], 0, {
    on: (name) => {
      if (name === "front") drawSide([[11.4, -11.98, 0.2], [12.8, -11.98, 0.2], [12.8, -11.98, 3.5], [11.4, -11.98, 3.5]], [142, 100, 66], 4, true);
    },
  });
  drawSide([[10.6, -11.4, 3.9], [13.6, -11.4, 3.9], [13.6, -14.7, 4.8], [10.6, -14.7, 4.8]], snowy(RUST), 8, true, 0.35);
};

const drawBridge = () => {
  drawSide([[15.6, -4.9, 0.3], [21.4, -4.4, 0.3], [21.4, -6.2, 0.3], [15.6, -6.7, 0.3]], snowy([148, 112, 76]), 15, true, 0.45);
  for (const by of [-4.8, -6.4]) limb(ctx, [project(15.6, by, 0.3), project(21.4, by + 0.4, 0.3)], 0.14 * camera.scale, [104, 76, 50]);
};

// It says the way to the town
const SIGN = [-9.2, 17.6];
const drawSign = () => {
  const s = camera.scale;
  const [x, y] = project(...SIGN, 0), [, top] = project(...SIGN, 2.6);
  limb(ctx, [[x, y], [x, top]], 0.2 * s, [112, 82, 54]);
  const w = 1.5 * s, h = 0.42 * s;
  ctx.beginPath();
  tracePoints(ctx, [[x - w * 0.8, top - h], [x + w * 0.8, top - h], [x + w * 1.1, top], [x + w * 0.8, top + h], [x - w * 0.8, top + h]]);
  ctx.fillStyle = "#c79c66";
  ctx.fill();
  ctx.strokeStyle = "#6d4a2c";
  ctx.lineWidth = Math.max(1, 0.06 * s);
  ctx.stroke();
  ctx.fillStyle = "#3f2816";
  ctx.font = `bold ${0.62 * s}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Market", x + w * 0.05, top + 0.03 * s);
};

const drawBanana = (x, y, seed, time) => {
  const s = camera.scale;
  limb(ctx, [project(x, y, 0), project(x, y, 3.4)], 0.5 * s, [128, 132, 78]);
  limb(ctx, [project(x - 0.08, y, 0), project(x - 0.08, y, 3.4)], 0.16 * s, [166, 164, 104]);
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const a = i * 2.39996 + seed * 9;
    return [a, depthOf(Math.cos(a), Math.sin(a), 0), i];
  }).sort((a, b) => a[1] - b[1]);
  for (const [a, , i] of leaves) {
    const left = [], right = [], mid = [];
    const long = 3.4 + rand(seed, i), up = 1.5 + 1.3 * rand(seed, i + 9), sway = Math.sin(time * 0.9 + i + seed) * 0.1;
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, w = 0.62 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) ** 0.6;
      const r = long * t * (1 - 0.2 * t), z = 3.4 + up * t * 2 - (2.9 + 0.8 * rand(seed, i + 20)) * t * t + sway * t;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      left.push(project(px - Math.sin(a) * w, py + Math.cos(a) * w, z - 0.12));
      right.push(project(px + Math.sin(a) * w, py - Math.cos(a) * w, z - 0.12));
      mid.push(project(px, py, z));
    }
    const green = leafTint(mix([70, 128, 54], [142, 188, 88], 0.4 - Math.cos(a) * 0.4));
    for (const [side, k] of [[left, 1.06], [right, 0.86]]) {
      ctx.beginPath();
      tracePoints(ctx, side.concat(mid.slice().reverse()));
      ctx.fillStyle = css(shade(green, k));
      ctx.fill();
    }
    ctx.lineCap = "round";
    limb(ctx, mid, 0.07 * s, [190, 208, 130]);
  }
};

/* ---------- Where everything is ---------- */

const nearWater = (x, y, by) => STREAM.some(([sx, sy, w], i) => {
  const [nx, ny] = STREAM[i + 1] || [sx, sy];
  const t = clamp(((x - sx) * (nx - sx) + (y - sy) * (ny - sy)) / ((nx - sx) ** 2 + (ny - sy) ** 2 || 1));
  return Math.hypot(x - lerp(sx, nx, t), y - lerp(sy, ny, t)) < w + by;
});

// { x, y, z, tall, kind, i, size }. tall: how high it is, to hide it when it is
// between the camera and the plants
const scenery = [];
const plantForest = () => {
  // rows of trees around the clearing that go up the mountain
  for (let row = 0; row < 6; row++) {
    const out = 1.09 + row * 0.13, count = Math.round(34 + row * 6);
    for (let i = 0; i < count; i++) {
      const seed = row * 100 + i, a = ((i + (row % 2) / 2 + (rand(140, seed) - 0.5) * 0.5) / count) * TAU;
      const x = FARM.x + Math.cos(a) * FARM.rx * out, y = FARM.y + Math.sin(a) * (FARM.ry + 3) * out;
      if (nearWater(x, y, 2.4) || (y > 10 && Math.abs(x + 7) < 3.6)) continue;
      const z = row * 1.5, high = 4.6 + 3.6 * rand(141, seed);
      scenery.push({ x, y, z, tall: high + 3, kind: "tree", i: Math.floor(rand(142, seed) * 4), size: 0.85 + 0.45 * rand(143, seed), high, trunk: row < 2 });
    }
  }
  // and far ones, to not see the end of the forest when the farm is turned
  for (let row = 0; row < 7; row++) {
    const rx = 62 + row * 6, ry = 47 + row * 6, count = Math.round((rx + ry) * 0.42);
    for (let i = 0; i < count; i++) {
      const seed = 700 + row * 100 + i, a = ((i + (row % 2) / 2 + (rand(140, seed) - 0.5) * 0.5) / count) * TAU;
      const x = FARM.x + Math.cos(a) * rx, y = Math.sin(a) * ry;
      if (nearWater(x, y, 2.4) || (y > 10 && Math.abs(x + 7) < 3.6)) continue;
      const high = 4.6 + 3.6 * rand(141, seed);
      scenery.push({ x, y, z: 8, tall: high + 3, kind: "tree", i: Math.floor(rand(142, seed) * 4), size: 1 + 0.45 * rand(143, seed), high, trunk: false });
    }
  }
  const put = (kind, list) => list.forEach(([x, y, size = 1, tall = 2], i) => scenery.push({ x, y, z: 0, tall: tall * size, kind, i, size }));
  put("bamboo", [[27, 8.5, 1.05, 8], [29.4, 12.4, 1.1, 8], [24.2, 13.6, 0.9, 8], [-24.5, -10, 0.95, 8], [25.8, -14.6, 1, 8]]);
  put("banana", [[-6.6, -13.2, 1, 6], [-20.4, -11.4, 1, 6], [9.2, -16.6, 1, 6], [33.6, 6.6, 1, 6]]);
  put("papaya", [[10.6, 1.2, 1, 6.5], [12.2, 9.6, 0.9, 6.5], [-24.8, 5, 0.95, 6.5], [24.6, -10, 0.9, 6.5], [-3.2, 19.3, 0.85, 6.5]]);
  put("boulder", [[9.6, -4.4, 1.9], [11.4, -3.2, 1.3], [-9.6, -8.4, 1.4], [-22.6, 5, 1.7], [-23.8, 6.8, 1.2], [13.4, 13.8, 1.5], [24, 1.8, 1.7], [25.6, 3.4, 1.1], [23.6, -8.6, 1.3], [9.8, 17.4, 1.5], [-20.8, 16.8, 1.3], [36, -9, 1.6], [15.4, -17.6, 1.7], [22.4, -17.2, 1.9], [8, -4.2, 0.9]]);
  // the dam and the stones in the water
  put("boulder", [[13.2, 11.6, 0.8], [14.2, 13.2, 0.75], [15.2, 14.6, 0.7], [18.4, 14.9, 0.75], [19.8, 13.6, 0.8], [20.9, 12, 0.75], [22.4, 9.4, 0.8], [14, 3.2, 0.7], [16.9, -9.6, 0.6], [20.4, -1.4, 0.65], [17.6, -14.8, 0.8], [21, -15.2, 0.7], [17, 19.6, 0.7]]);
  put("bush", [[-5.8, -9.6], [8.4, -12.6, 1.2], [15, -10.6], [-10.4, -13.4], [-17.6, -13], [13.4, 1.6, 0.9], [23.2, 4.8, 1.2], [23.4, 11.4, 1.3], [12.4, 15.8, 1.1], [-7.8, 21, 1], [-22.4, 11, 1.2], [-10.8, 4.6, 0.7], [9.4, 3, 0.8], [36.4, 2.4, 1.2], [28.6, 4.6, 1.1], [-24.2, 0.6, 1.1], [8.8, 20, 1.1], [32, 9.6, 1.2], [15.4, -4, 0.7], [22, -7.8, 0.8]]);
  // the dry stone walls around the areas
  PLOTS.forEach((plot, n) => {
    const count = Math.round((plot.rx + plot.ry) * 3.4);
    for (let i = 0; i < count; i++) {
      const [x, y] = edgeOf(plot, ((i + 0.3 * rand(n + 150, i)) / count) * TAU, 1.09);
      if (Math.abs(x - plot.x) < 1.1 && y > plot.y) continue; // the way in
      scenery.push({ x, y, z: 0, tall: 0.5, kind: "stone", i: i + n, size: 0.36 + 0.2 * rand(n + 151, i) });
    }
  });
};
plantForest();

/* ---------- Drawing it ---------- */

// 1 is seen, 0 would hide what the camera looks at. Its top covers the ground
// that is a bit behind it, so that ground must be out of the area
const seenPart = ({ x, y, z, tall }) => {
  const back = ((z + tall) * camera.cos) / camera.sin;
  const { x: ax, y: ay, rx, ry } = isFarmSeen() ? FARM : PLOTS[spot.plot];
  let out = 9;
  for (const k of [0.35, 0.7, 1])
    out = Math.min(out, Math.hypot((x - camera.turnSin * back * k - ax) / (rx + 0.6), (y - camera.turnCos * back * k - ay) / (ry + 0.6)));
  return isFarmSeen() && tall < 9 && Math.hypot((x - ax) / rx, (y - ay) / ry) < 1 ? 1 : ramp(out, 0.8, 1.02);
};

const drawThing = (t, time) => {
  const upright = clamp(camera.cos + 0.28, 0, 1); // seen from above it is shorter
  const at = project(t.x, t.y, t.z);
  if (t.kind === "stone") putSprite(rockSprite(t.i % 6), at, t.size, 0.9);
  else if (t.kind === "boulder") putSprite(rockSprite(t.i % 6), at, t.size, 0.95, t.i % 2 === 1);
  else if (t.kind === "bush") putSprite(bushSprite(t.i % 3), at, t.size, 1, t.i % 2 === 1);
  else if (t.kind === "bamboo") putSprite(bambooSprite(t.i % 2), at, t.size, upright);
  else if (t.kind === "papaya") putSprite(papayaSprite(), at, t.size, upright);
  else if (t.kind === "banana") drawBanana(t.x, t.y, t.i + 1, time);
  else {
    const sway = Math.sin(time * 0.7 + t.x) * 0.07;
    const [x, y] = project(t.x + sway, t.y, t.z + t.high);
    const s = camera.scale;
    if (y - 5 * s > viewH || y + 5 * s < 0 || x + 6 * s < 0 || x - 6 * s > viewW) return;
    if (t.trunk) {
      ctx.lineCap = "round";
      limb(ctx, [at, [x, y]], 0.42 * t.size * s, t.i % 2 ? [150, 142, 124] : [104, 86, 68]);
    }
    putSprite(crownSprite(t.i), [x, y + 4 * t.size * s], t.size, 1, t.x % 2 > 1);
  }
};

const drawThings = (add, time) => {
  const season = `${calendar.season},${Math.round(calendar.amount * 8)}`;
  if (season !== spritesOf) {
    sprites.clear();
    spritesOf = season;
  }
  const s = camera.scale;
  for (const t of scenery) {
    const [x, y] = project(t.x, t.y, t.z), room = (t.tall + 6) * s;
    if (x < -8 * s || x > viewW + 8 * s || y < -4 * s || y - room > viewH) {
      t.seen = undefined; // not on the screen
      continue;
    }
    t.seen = lerp(t.seen ?? seenPart(t), seenPart(t), 0.14);
    if (t.seen < 0.02) continue;
    add(depthOf(t.x, t.y, 0), () => {
      ctx.globalAlpha = t.seen > 0.98 ? 1 : t.seen;
      drawThing(t, time);
      ctx.globalAlpha = 1;
    });
  }
  add(depthOf(1.7, -12.8, 0), () => drawHouse(time));
  add(depthOf(-13.5, -13, 0), drawShed);
  add(depthOf(12, -13, 0), drawOuthouse);
  add(depthOf(18.5, -7, 0), drawBridge);
  add(depthOf(...SIGN, 0), drawSign);

  for (const c of covers) {
    const { size, id } = COVERS[c.kind];
    const [x, y] = project(c.x, c.y, 0);
    const shake = calm.matches ? 0 : Math.sin(c.shake * 22) * c.shake * 0.12 * camera.scale;
    const full = 0.6 + 0.4 * (c.left / COVERS[c.kind].hits);
    const sprite = id === "weeds" ? weedSprite(c.id % 3) : id === "stump" ? stumpSprite(c.id % 2) : rockSprite((c.id % 3) * 2);
    add(depthOf(c.x, c.y, 0), () => putSprite(sprite, [x + shake, y + 0.2 * camera.scale], size * full * (0.85 + 0.3 * c.seed), 1, c.seed > 0.5));
  }
  add(depthOf(farmer.x, farmer.y, 0), () => {
    const [x, y] = project(farmer.x, farmer.y, 0);
    const size = FARMER_TALL * camera.scale * clamp(camera.cos + 0.24, 0.5, 1);
    drawPerson(ctx, x, y, size, farmerPose(), FARMER, { side: farmer.side, hold: farmer.act && !farmer.to ? holdTool(farmer.act) : null });
  });
  for (const c of chips)
    add(depthOf(c.x, c.y, c.z), () => {
      const [x, y] = project(c.x, c.y, c.z), r = c.size * camera.scale;
      ctx.globalAlpha = 1 - ramp(c.age, 0.9, 1.4);
      oval(ctx, x, y, r, r * 0.7, c.color);
      ctx.globalAlpha = 1;
    });
};

// All in one path, so that where two meet it is not darker
const drawThingShadows = () => {
  const dark = daytime.shadowDark;
  if (dark < 0.01) return;
  const s = camera.scale;
  ctx.beginPath();
  const ball = (x, y, z, r) => {
    const [px, py] = onGround([x, y, z]);
    if (px + r * s < 0 || px - r * s > viewW || py + r * s < 0 || py - r * s > viewH) return;
    ctx.moveTo(px + r * s, py);
    ctx.ellipse(px, py, r * s, r * s * camera.sin, 0, 0, TAU);
  };
  const SIZES = { papaya: [2.6, 1.3], banana: [2, 2], bamboo: [1.6, 2.4], bush: [0.1, 1.15], boulder: [0.1, 0.95], stone: [0.1, 0.8] };
  for (const t of scenery) {
    const [z, r] = SIZES[t.kind] || [t.high * 0.35, 2.8];
    if (!(t.seen >= 0.5) || (t.kind === "tree" && !t.trunk)) continue;
    if (r < 1.12) ball(t.x, t.y, z * t.size, r * t.size);
    else // leaves are not round
      for (let i = 0; i < 5; i++) ball(t.x + Math.cos(i * 1.26 + t.x) * r * 0.5, t.y + Math.sin(i * 1.26 + t.x) * r * 0.5, z * t.size, r * t.size * (0.5 + 0.2 * rand(170, i + t.i)));
  }
  for (const c of covers) ball(c.x, c.y, 0.3, 0.9);
  ball(farmer.x, farmer.y, 0.1, 0.5);
  ball(farmer.x, farmer.y, 1.6, 0.4);
  for (const { x0, x1, y0, y1, z } of [{ ...HOUSE, z: 5.4 }, { x0: -15.6, x1: -11.4, y0: -14.8, y1: -12, z: 2.8 }, { x0: 10.9, x1: 13.3, y0: -14.4, y1: -11.8, z: 4 }]) {
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    // where it stands, where its top goes, and what is between them
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      traceSameWay([[...a, 0], [...b, 0], [...b, z], [...a, z]].map(onGround));
    }
    traceSameWay(corners.map((q) => onGround([...q, z])));
  }
  ctx.fillStyle = `rgba(14, 14, 30, ${0.3 * dark})`;
  ctx.fill();
};

// After the color of the night
const drawFarmLights = () => {
  const on = ramp(daytime.night, 0.2, 0.8);
  if (on < 0.02) return;
  ctx.globalCompositeOperation = "lighter";
  const s = camera.scale;
  if (facing(0, 1) > 0) {
    for (const q of LIGHTS) drawHalo(...project(...q), 1.9 * s, "255, 190, 96", 0.65 * on);
    drawHalo(...project(-0.4, HOUSE.y1, 3), 2.6 * s, "255, 170, 80", 0.5 * on);
    drawHalo(...project(1.5, -8.4, 0), 6.5 * s, "255, 160, 80", 0.2 * on);
  }
  // fireflies
  for (let i = 0; i < 26; i++) {
    const x = FARM.x + (rand(160, i) - 0.5) * 60 + Math.sin(time * 0.4 + i) * 1.4, y = (rand(161, i) - 0.5) * 38 + Math.cos(time * 0.3 + i * 2) * 1.2;
    const blink = Math.max(0, Math.sin(time * 1.3 + i * 2.1)) ** 2 * on * (1 - calendar.snow) * (1 - rain.amount);
    if (blink > 0.03) drawHalo(...project(x, y, 1 + rand(162, i)), Math.max(5, 0.32 * s), "206, 255, 130", 0.85 * blink);
  }
  ctx.globalCompositeOperation = "source-over";
};

// What each area is, when the whole farm is seen
const drawPlotTags = () => {
  const show = 1 - ramp(spot.zoom, 0.3, 0.6);
  if (show < 0.02) return;
  ctx.globalAlpha = show;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  PLOTS.forEach((plot, i) => {
    const open = isOpen(i);
    const tools = [...new Set(covers.filter((c) => c.plot === i).map((c) => TOOL_ICONS[COVERS[c.kind].tool]))];
    const lines = open ? [`Area ${i + 1}`, `${plantsIn(i).length} / ${PLOT_ROOM} plants`] : [`Area ${i + 1}`, ...tools];
    const [x, y] = project(plot.x, plot.y, 0);
    const w = 96, h = lines.length * 16 + 8;
    ctx.fillStyle = open ? "rgba(24, 60, 28, 0.8)" : "rgba(40, 30, 22, 0.8)";
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 9);
    ctx.fill();
    ctx.fillStyle = "white";
    lines.forEach((text, k) => {
      ctx.font = k ? "12px sans-serif" : "bold 13px sans-serif";
      ctx.fillText(text, x, y - h / 2 + 13 + k * 16);
    });
  });
  ctx.globalAlpha = 1;
};
