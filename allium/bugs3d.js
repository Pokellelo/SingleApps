// The insects of bugs.js in 3D, for the POV view, made of balls, tubes and flat
// wings. In a model x is forward, y is the side and z is up, with the same units
// as the drawings. b.open: 0 wings closed, 1 flying.

/* ---------- Geometry ---------- */

// A growing list of triangles. Each vertex: position, normal, color with
// alpha, how much the wind moves it, and how much light goes through it.
const VERTEX_FLOATS = 12;
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; // x, y, z axes and origin

const createGeo = () => ({ data: new Float32Array(6000), size: 0, matrix: IDENTITY, glow: 0, sway: null });

const inside = (geo, matrix, draw) => {
  const old = geo.matrix;
  geo.matrix = joinMatrix(old, matrix);
  draw();
  geo.matrix = old;
};

const turnBy = (m, [x, y, z]) => [
  m[0] * x + m[3] * y + m[6] * z,
  m[1] * x + m[4] * y + m[7] * z,
  m[2] * x + m[5] * y + m[8] * z,
];
const joinMatrix = (a, b) => {
  const origin = turnBy(a, b.slice(9));
  return [
    ...turnBy(a, b.slice(0, 3)), ...turnBy(a, b.slice(3, 6)), ...turnBy(a, b.slice(6, 9)),
    origin[0] + a[9], origin[1] + a[10], origin[2] + a[11],
  ];
};
// Turned `yaw` to the side and `pitch` up (of what is behind), at a place
const placeAt = (x, y, z, size = 1, yaw = 0, pitch = 0) => {
  const cy = Math.cos(yaw) * size, sy = Math.sin(yaw) * size;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [cy * cp, sy * cp, -sp * size, -sy, cy, 0, cy * sp, sy * sp, cp * size, x, y, z];
};

// Everything here runs for each insect in each frame, so the functions that add
// vertices write numbers directly, without making small arrays.
const makeRoom = (geo, vertices) => {
  let length = geo.data.length;
  while (geo.size + vertices * VERTEX_FLOATS > length) length *= 2;
  if (length === geo.data.length) return;
  const bigger = new Float32Array(length);
  bigger.set(geo.data);
  geo.data = bigger;
};

const addVertex = (geo, x, y, z, nx, ny, nz, color, alpha) => {
  makeRoom(geo, 1);
  const m = geo.matrix;
  const d = geo.data;
  let i = geo.size;
  const wz = m[2] * x + m[5] * y + m[8] * z + m[11];
  d[i++] = m[0] * x + m[3] * y + m[6] * z + m[9];
  d[i++] = m[1] * x + m[4] * y + m[7] * z + m[10];
  d[i++] = wz;
  d[i++] = m[0] * nx + m[3] * ny + m[6] * nz;
  d[i++] = m[1] * nx + m[4] * ny + m[7] * nz;
  d[i++] = m[2] * nx + m[5] * ny + m[8] * nz;
  d[i++] = color[0] / 255;
  d[i++] = color[1] / 255;
  d[i++] = color[2] / 255;
  d[i++] = alpha;
  d[i++] = geo.sway ? geo.sway(wz) : 0;
  d[i++] = geo.glow;
  geo.size = i;
};

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

const addTriangle = (geo, a, b, c, color, alpha = 1) => {
  const n = unit(cross(minus(b, a), minus(c, a)));
  addVertex(geo, a[0], a[1], a[2], n[0], n[1], n[2], color, alpha);
  addVertex(geo, b[0], b[1], b[2], n[0], n[1], n[2], color, alpha);
  addVertex(geo, c[0], c[1], c[2], n[0], n[1], n[2], color, alpha);
};
const addQuad = (geo, a, b, c, d, color, alpha = 1) => {
  addTriangle(geo, a, b, c, color, alpha);
  addTriangle(geo, a, c, d, color, alpha);
};

// The triangles of a ball of radius 1, made once for each detail
const balls = new Map();
const ballOf = (detail, part) => {
  const key = detail * 3 + part;
  let ball = balls.get(key);
  if (ball) return ball;
  const rows = part ? 4 : Math.max(4, Math.round(detail * 0.6));
  const out = [];
  const put = (i, j) => {
    const up = part ? (i / rows) * (Math.PI / 2) : (i / rows) * Math.PI;
    const round = part ? (j / detail) * Math.PI * part : (j / detail) * TAU;
    const s = Math.sin(up);
    out.push(s * Math.cos(round), s * Math.sin(round), Math.cos(up));
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < detail; j++) {
      put(i, j);
      put(i + 1, j);
      if (i) {
        put(i, j + 1);
        put(i + 1, j);
      }
      put(i + 1, j + 1);
      if (i) put(i, j + 1);
    }
  ball = new Float32Array(out);
  balls.set(key, ball);
  return ball;
};

// part: 1 or -1 for the upper quarter of one side (the shell of a beetle)
const addBall = (geo, x, y, z, rx, ry, rz, color, { alpha = 1, detail = 10, part = 0 } = {}) => {
  const ball = ballOf(detail, part);
  makeRoom(geo, ball.length / 3);
  const { data: d, matrix: m, glow, sway } = geo;
  const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8];
  const cx = m0 * x + m3 * y + m6 * z + m[9];
  const cy = m1 * x + m4 * y + m7 * z + m[10];
  const cz = m2 * x + m5 * y + m8 * z + m[11];
  const red = color[0] / 255, green = color[1] / 255, blue = color[2] / 255;
  let i = geo.size;
  for (let k = 0; k < ball.length; k += 3) {
    const nx = ball[k], ny = ball[k + 1], nz = ball[k + 2];
    const px = nx * rx, py = ny * ry, pz = nz * rz;
    const qx = nx / rx, qy = ny / ry, qz = nz / rz;
    const wz = cz + m2 * px + m5 * py + m8 * pz;
    d[i++] = cx + m0 * px + m3 * py + m6 * pz;
    d[i++] = cy + m1 * px + m4 * py + m7 * pz;
    d[i++] = wz;
    d[i++] = m0 * qx + m3 * qy + m6 * qz;
    d[i++] = m1 * qx + m4 * qy + m7 * qz;
    d[i++] = m2 * qx + m5 * qy + m8 * qz;
    d[i++] = red;
    d[i++] = green;
    d[i++] = blue;
    d[i++] = alpha;
    d[i++] = sway ? sway(wz) : 0;
    d[i++] = glow;
  }
  geo.size = i;
};

// The two rings of a tube that are being joined: normal and position of each corner
let ringA = new Float32Array(6 * 32);
let ringB = new Float32Array(6 * 32);
const addCorner = (geo, ring, k, color) => {
  const i = k * 6;
  addVertex(geo, ring[i + 3], ring[i + 4], ring[i + 5], ring[i], ring[i + 1], ring[i + 2], color, 1);
};

const addTube = (geo, points, radius, color, sides = 5) => {
  const last = points.length - 1;
  let oldColor = null;
  for (let i = 0; i <= last; i++) {
    const p = points[i];
    const along = unit(minus(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)]));
    const u = unit(cross(along, Math.abs(along[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1]));
    const v = cross(along, u);
    const t = i / last;
    const r = typeof radius === "function" ? radius(t) : radius;
    const tone = typeof color === "function" ? color(t) : color;
    const old = ringA;
    ringA = ringB;
    ringB = old;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * TAU;
      const c = Math.cos(a), s = Math.sin(a);
      for (let q = 0; q < 3; q++) {
        const n = u[q] * c + v[q] * s;
        ringB[k * 6 + q] = n;
        ringB[k * 6 + 3 + q] = p[q] + n * r;
      }
    }
    if (i)
      for (let k = 0; k < sides; k++) {
        addCorner(geo, ringA, k, oldColor);
        addCorner(geo, ringA, k + 1, oldColor);
        addCorner(geo, ringB, k + 1, tone);
        addCorner(geo, ringA, k, oldColor);
        addCorner(geo, ringB, k + 1, tone);
        addCorner(geo, ringB, k, tone);
      }
    oldColor = tone;
  }
};

// The 3D version of drawTurned()
const addTurned = (geo, x, y, z, size, profile, slices, turn, color, contrast) => {
  for (let i = 0; i < slices; i++) {
    const tone = shade(color, 1 + (i % 2 ? contrast : -contrast));
    const point = (k, a) => {
      const [r, h] = profile[k];
      const [r0, h0] = profile[Math.max(0, k - 1)];
      const [r1, h1] = profile[Math.min(profile.length - 1, k + 1)];
      const n = unit([(h1 - h0) * Math.cos(a), (h1 - h0) * Math.sin(a), r0 - r1]);
      return [x + Math.cos(a) * r * size, y + Math.sin(a) * r * size, z + h * size, ...n];
    };
    const a = turn + (i / slices) * TAU;
    const b = a + TAU / slices;
    for (let k = 1; k < profile.length; k++)
      for (const v of [point(k - 1, a), point(k - 1, b), point(k, b), point(k - 1, a), point(k, b), point(k, a)])
        addVertex(geo, ...v, tone, 1);
  }
};

/* ---------- Parts of an insect ---------- */

const hexColors = new Map();
const hex = (color) => {
  let rgb = hexColors.get(color);
  if (!rgb) hexColors.set(color, (rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))));
  return rgb;
};

const addLegs = (geo, b, color, { from = 0.35, reach = 0.95, wide = 1, drop = 0.75, width = 0.05 } = {}) => {
  for (const side of [-1, 1])
    for (let row = -1; row <= 1; row++) {
      const phase = b.steps + row * 2.1 + (side > 0 ? Math.PI : 0);
      const swing = b.dead ? 0 : Math.sin(phase) * 0.18;
      const lift = b.dead ? 0 : Math.max(0, Math.cos(phase)) * 0.12;
      // folded back in the air
      const foot = [
        lerp(row * reach + swing, row * from - 0.55, b.open),
        side * lerp(wide, wide * 0.45, b.open),
        lerp(-drop + lift, -drop * 0.7, b.open),
      ];
      const hip = [row * from, side * 0.2, -0.05];
      const knee = [
        lerp((hip[0] + foot[0]) / 2, hip[0] - 0.2, b.open),
        side * wide * lerp(0.7, 0.5, b.open),
        lerp(0.15, -0.3, b.open),
      ];
      addTube(geo, [hip, knee, foot], (t) => width * (1.2 - 0.6 * t), color, 4);
    }
};

const addAntennae = (geo, x, z, length, color, width = 0.03) => {
  for (const side of [-1, 1])
    addTube(geo, [
      [x, side * 0.1, z],
      [x + length * 0.55, side * (0.1 + length * 0.35), z + length * 0.45],
      [x + length, side * (0.1 + length * 0.6), z + length * 0.35],
    ], width, color, 3);
};

const addEyes = (geo, x, y, z, r, color) => {
  for (const side of [-1, 1]) {
    addBall(geo, x, side * y, z, r, r, r * 1.15, color, { detail: 8 });
    addBall(geo, x + r * 0.5, side * (y + r * 0.35), z + r * 0.7, r * 0.25, r * 0.25, r * 0.25, [255, 255, 255], { detail: 5 });
  }
};

// A pair of wings: along the back when closed, to the sides and beating in the
// air. rest: angle when closed, open: angle when flying (0 is forward)
const addWings = (geo, b, { x = 0.3, z = 0.2, length = 1.8, width = 0.4, rest = 2.85, open = 1.5, beat = 0, color, alpha = 0.5, veins }) => {
  const flap = b.dead ? 0 : Math.sin(b.flap + beat) * 0.7;
  const turn = lerp(rest, open, b.open);
  const lift = lerp(0.1, 0.15 + flap, b.open);
  for (const side of [-1, 1]) {
    const along = [Math.cos(turn) * Math.cos(lift), side * Math.sin(turn) * Math.cos(lift), Math.sin(lift)];
    const across = [-Math.sin(turn), side * Math.cos(turn), 0];
    const point = (t, w) => [
      x + along[0] * t * length + across[0] * w,
      side * 0.12 + along[1] * t * length + across[1] * w,
      z + along[2] * t * length,
    ];
    const edge = (t) => width * Math.sqrt(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)));
    for (let k = 0; k < 7; k++) {
      const t0 = k / 7, t1 = (k + 1) / 7;
      addQuad(geo, point(t0, -edge(t0) * 0.6), point(t1, -edge(t1) * 0.6), point(t1, edge(t1)), point(t0, edge(t0)), color, alpha);
    }
    if (veins)
      for (const [w0, w1] of [[-0.05, -0.5], [0, 0], [0.03, 0.55]]) {
        const a = point(0.02, w0 * width), c = point(0.9, w1 * width);
        const thin = 0.018;
        const up = 0.012;
        addQuad(geo, [a[0], a[1], a[2] + up], [a[0] + thin, a[1] + thin, a[2] + up], [c[0] + thin, c[1] + thin, c[2] + up], [c[0], c[1], c[2] + up], veins, 0.8);
      }
  }
};

// The two hard covers of a beetle, they swing open to let the wings out
const addShell = (geo, b, color, { x = 0.55, z = 0.05, rx = 0.95, ry = 0.8, rz = 0.72, detail }) => {
  for (const side of [-1, 1])
    inside(geo, placeAt(x, 0, z, 1, -side * 1.05 * b.open, 0.6 * b.open), () => {
      addBall(geo, -rx, 0, 0, rx, ry, rz, color, { part: side, detail: 12 });
      if (detail)
        detail((u, v, r, spot) => {
          // a spot on the surface: u from back to front, v from the middle to the side
          const s = Math.sin(v);
          const n = [Math.cos(u) * s, Math.sin(u) * s * side, Math.cos(v)];
          addBall(geo, -rx + n[0] * rx, n[1] * ry, n[2] * rz, r, r, r * 0.6, spot, { detail: 7 });
        }, side);
    });
};

// Its back goes up and down in waves
const wormModel = ({ color, dark, head, parts = 9, thick = 0.4, detail, horn }) => ({
  body(geo) {
    if (horn) horn(geo);
    addBall(geo, 1.28, 0, -0.28, 0.28, thick * 0.85, thick * 0.85, head, { detail: 9 });
    addEyes(geo, 1.42, thick * 0.5, -0.15, 0.08, [20, 20, 20]);
  },
  moving(geo, b) {
    for (let i = 0; i < parts; i++) {
      const x = -1.35 + (i * 2.4) / (parts - 1);
      const z = -0.3 + (b.dead ? 0 : Math.max(0, Math.sin(b.steps * 0.5 - i * 0.8)) * 0.2);
      const r = thick * (i ? 1 : 0.8);
      addBall(geo, x, 0, z, 0.24, r, r, i % 2 ? color : mix(color, dark, 0.22), { detail: 9 });
      for (const side of [-1, 1]) addBall(geo, x, side * r * 0.6, z - r * 0.85, 0.08, 0.08, 0.16, dark, { detail: 5 });
      detail(geo, x, z, r);
    }
  },
});

const swarm = (geo, spots, draw) => {
  for (const [x, y, size, yaw] of spots) inside(geo, placeAt(x, y, -0.45, size, yaw), draw);
};

/* ---------- The models ---------- */

// body: what never changes its shape, built only once for each kind.
// moving: legs, wings and the like, built again in each frame.

const BLACK = hex("#1a1a1a");
const APHIDS = [[-0.9, 0.4, 0.42, 0.3], [-0.3, -0.5, 0.36, -0.5], [0.1, 0.3, 0.48, 0.1], [0.6, -0.35, 0.38, 0.7], [1, 0.4, 0.4, -0.2]];
const MITES = [[-0.8, 0.2, 0.4, 0.4], [0, -0.45, 0.34, -0.3], [0.7, 0.25, 0.44, 0.2], [0.05, 0.5, 0.32, 1]];
const WHITEFLIES = [[-0.7, 0.35, 0.5, 0.3], [0.1, -0.45, 0.45, -0.4], [0.7, 0.3, 0.55, 0.1]];

const MODELS = {
  ladybug: {
    body(g) {
      addAntennae(g, 1, 0.1, 0.45, BLACK);
      addBall(g, -0.35, 0, -0.08, 0.95, 0.72, 0.36, BLACK, { detail: 12 });
      addBall(g, 0.6, 0, 0.02, 0.36, 0.55, 0.36, BLACK);
      addBall(g, 0.95, 0, -0.05, 0.25, 0.34, 0.25, BLACK);
      for (const side of [-1, 1]) addBall(g, 0.72, side * 0.38, 0.17, 0.14, 0.12, 0.12, [250, 250, 245], { detail: 6 });
    },
    moving(g, b) {
      addLegs(g, b, BLACK);
      if (b.open > 0.15)
        addWings(g, b, { x: 0.35, z: 0.25, length: 2.1, width: 0.5, rest: 2.9, open: 1.75, color: [214, 206, 196], alpha: 0.5, veins: [92, 72, 60] });
      addShell(g, b, hex("#d8261c"), {
        detail(spot) {
          for (const [u, v, r] of [[0.5, 0.75, 0.15], [1.5, 0.95, 0.19], [2.5, 0.8, 0.16], [1.9, 0.38, 0.14]]) spot(u, v, r, BLACK);
        },
      });
    },
  },
  mantis: {
    body(g) {
      const green = hex("#8fbf3f");
      addTube(g, [[-1.7, 0, -0.05], [-0.8, 0, -0.02], [0.05, 0, 0.05]], (t) => 0.13 + 0.17 * Math.sin(Math.PI * t), green, 8);
      addTube(g, [[0, 0, 0.05], [0.5, 0, 0.42], [0.95, 0, 0.85]], (t) => 0.16 - 0.05 * t, green, 7);
      addBall(g, 1.02, 0, 1, 0.14, 0.24, 0.17, hex("#a4cf55"));
      addEyes(g, 1.06, 0.22, 1.07, 0.12, hex("#4d6b1e"));
      addAntennae(g, 1.1, 1.12, 0.6, hex("#6f9a2e"), 0.02);
    },
    moving(g, b) {
      const dark = hex("#6f9a2e");
      for (const side of [-1, 1]) {
        const swing = b.dead ? 0 : Math.sin(b.steps + side) * 0.12;
        for (const [x, reach] of [[-0.15, -0.95], [0.1, 0.1]])
          addTube(g, [
            [x, side * 0.12, 0],
            [x + reach * 0.5, side * lerp(0.6, 0.35, b.open), lerp(0.3, -0.25, b.open)],
            [x + lerp(reach, -0.9, b.open) + swing, side * lerp(0.95, 0.35, b.open), lerp(-0.75, -0.5, b.open)],
          ], 0.04, dark, 4);
        // the hunting arms
        const grab = b.eating ? Math.sin(b.steps * 5) * 0.2 : 0;
        addTube(g, [
          [0.85, side * 0.1, 0.72], [1.15, side * 0.3, 0.25], [1.5 + grab, side * 0.24, 0.72], [1.7 + grab, side * 0.18, 0.35],
        ], (t) => 0.09 - 0.05 * t, dark, 5);
      }
      // hind wings like a fan, under the two narrow green covers
      if (b.open > 0.1)
        addWings(g, b, { x: -0.05, z: 0.2, length: 1.9, width: 0.75, rest: 3, open: 1.9, color: [214, 232, 170], alpha: 0.5, veins: [110, 150, 60] });
      addWings(g, { ...b, flap: b.flap + 0.5 }, { x: 0.05, z: 0.26, length: 1.75, width: 0.24, rest: 3.05, open: 1.35, color: hex("#a9d25c"), alpha: 0.95, veins: dark });
    },
  },
  lacewing: {
    body(g) {
      addTube(g, [[-1.3, 0, -0.05], [-0.5, 0, 0], [0.3, 0, 0]], (t) => 0.09 + 0.07 * t, hex("#a9d873"), 7);
      addBall(g, 0.45, 0, 0.02, 0.35, 0.2, 0.2, hex("#8cc152"));
      addBall(g, 0.9, 0, 0, 0.17, 0.2, 0.17, hex("#b5e07f"));
      addEyes(g, 0.95, 0.17, 0.05, 0.1, hex("#d9a520"));
      addAntennae(g, 1, 0.1, 0.95, hex("#9dc96a"), 0.018);
    },
    moving(g, b) {
      addLegs(g, b, hex("#9dc96a"), { width: 0.03, drop: 0.7 });
      const veins = [110, 170, 90];
      addWings(g, b, { x: 0.25, length: 1.9, width: 0.42, rest: 2.75, open: 1.95, beat: 0.9, color: [214, 245, 205], alpha: 0.42, veins });
      addWings(g, b, { x: 0.5, length: 2.1, width: 0.46, rest: 2.8, open: 1.3, color: [226, 250, 218], alpha: 0.42, veins });
    },
  },
  hoverfly: {
    body(g) {
      for (let i = 0; i < 6; i++)
        addBall(g, -0.15 - i * 0.24, 0, -0.04 * i, 0.2, 0.36 - i * 0.035, 0.27 - i * 0.025, i % 2 ? hex("#2b2115") : hex("#f0b429"));
      addBall(g, 0.35, 0, 0.05, 0.45, 0.4, 0.38, hex("#8a6728"));
      addBall(g, 0.85, 0, 0.02, 0.2, 0.3, 0.26, hex("#e0b040"));
      addEyes(g, 0.88, 0.2, 0.08, 0.21, hex("#8d2815"));
    },
    moving(g, b) {
      addLegs(g, b, hex("#7a5a1c"), { width: 0.035, drop: 0.65 });
      addWings(g, b, { x: 0.35, z: 0.32, length: 1.7, width: 0.36, rest: 2.6, open: 1.6, color: [236, 244, 252], alpha: 0.42, veins: [90, 80, 60] });
    },
  },
  wasp: {
    body(g) {
      const black = hex("#26201c");
      addTube(g, [[0, 0, 0], [-0.4, 0, 0.06], [-0.75, 0, 0]], 0.05, black, 5);
      addBall(g, -1.1, 0, -0.03, 0.5, 0.25, 0.25, hex("#e0701f"));
      addBall(g, -1.48, 0, -0.06, 0.25, 0.17, 0.17, black);
      addBall(g, 0.35, 0, 0.03, 0.45, 0.28, 0.3, black);
      addBall(g, 0.95, 0, 0.02, 0.2, 0.29, 0.26, black);
      addEyes(g, 1, 0.22, 0.05, 0.12, hex("#8a7a66"));
      addAntennae(g, 1.1, 0.1, 0.75, black, 0.03);
    },
    moving(g, b) {
      addLegs(g, b, hex("#26201c"), { width: 0.04, wide: 1.15, drop: 0.85 });
      addWings(g, b, { x: 0.35, z: 0.3, length: 1.7, width: 0.28, rest: 2.85, open: 1.5, color: [222, 160, 80], alpha: 0.55, veins: [90, 50, 20] });
    },
  },
  beetle: {
    body(g) {
      const dark = hex("#3a2219");
      addBall(g, -0.4, 0, -0.05, 1, 0.58, 0.34, dark, { detail: 12 });
      addShell(g, { open: 0 }, hex("#4a2c20"), { x: 0.5, z: 0.02, rx: 0.98, ry: 0.62, rz: 0.46 });
      // the long ridges of the shell
      for (const y of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const top = (x) => 0.04 + 0.46 * Math.sqrt(Math.max(0, 1 - ((x + 0.48) / 0.98) ** 2 - (y / 0.62) ** 2));
        addTube(g, [-1.15, -0.8, -0.4, 0, 0.25].map((x) => [x, y, top(x)]), 0.022, hex("#8a5a42"), 4);
      }
      addBall(g, 0.68, 0, 0, 0.32, 0.46, 0.3, hex("#54321f"));
      addBall(g, 1.1, 0, -0.03, 0.25, 0.3, 0.22, dark);
      addEyes(g, 1.18, 0.23, 0.05, 0.07, hex("#e8c08a"));
      addAntennae(g, 1.2, 0.05, 0.75, hex("#6b4330"), 0.028);
    },
    moving(g, b) {
      addLegs(g, b, hex("#2a1a13"), { width: 0.06, wide: 1.1, reach: 1.05 });
      const chew = b.eating ? Math.sin(b.steps * 5) * 0.08 : 0;
      for (const side of [-1, 1])
        addTube(g, [[1.28, side * 0.14, -0.08], [1.48, side * (0.18 + chew), -0.08], [1.62, side * (0.05 + chew), -0.08]], 0.045, hex("#8a5a42"), 4);
    },
  },
  tachinid: {
    body(g) {
      const black = hex("#221a16");
      addBall(g, -0.6, 0, 0, 0.72, 0.52, 0.42, hex("#c96a1e"), { detail: 12 });
      addBall(g, -0.62, 0, 0.1, 0.7, 0.26, 0.38, black);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        const n = [-0.35 - 0.5 * rand(51, i), Math.cos(a) * 0.6, Math.abs(Math.sin(a)) * 0.6];
        addTube(g, [[-0.6 + n[0] * 0.8, n[1] * 0.75, n[2] * 0.6], [-0.7 + n[0] * 1.3, n[1] * 1.1, n[2] * 1.1]], 0.015, black, 3);
      }
      addBall(g, 0.3, 0, 0.05, 0.45, 0.42, 0.4, hex("#4a4541"));
      addBall(g, 0.82, 0, 0, 0.2, 0.32, 0.28, hex("#c9bfae"));
      addEyes(g, 0.85, 0.2, 0.06, 0.2, hex("#8e1f16"));
    },
    moving(g, b) {
      addLegs(g, b, hex("#221a16"), { width: 0.045 });
      addWings(g, b, { x: 0.25, z: 0.35, length: 1.6, width: 0.42, rest: 2.55, open: 1.65, color: [205, 210, 215], alpha: 0.45, veins: [50, 45, 40] });
    },
  },
  dragonfly: {
    body(g) {
      addTube(g, [[0.2, 0, 0], [-0.6, 0, 0.03], [-1.9, 0, -0.03]], (t) => 0.13 - 0.05 * t, (t) => (Math.sin(t * 30) > 0.4 ? hex("#4a1d10") : hex("#a8492a")), 7);
      addBall(g, 0.5, 0, 0.03, 0.42, 0.27, 0.3, hex("#7d3820"));
      addBall(g, 1, 0, 0, 0.16, 0.22, 0.2, hex("#7fa650"));
      addEyes(g, 1.02, 0.15, 0.08, 0.2, hex("#a63c22"));
    },
    moving(g, b) {
      addLegs(g, b, hex("#3a1d12"), { width: 0.03, from: 0.15, reach: 0.5, wide: 0.6, drop: 0.6 });
      const wings = { z: 0.25, width: 0.24, color: [226, 240, 250], alpha: 0.42, veins: [80, 60, 50] };
      // they never fold back
      addWings(g, b, { ...wings, x: 0.35, length: 1.9, rest: 1.85, open: 1.85, beat: 1.6 });
      addWings(g, b, { ...wings, x: 0.65, length: 2, rest: 1.4, open: 1.4 });
    },
  },

  ant: {
    body(g) {
      const legs = hex("#7c2a14");
      addBall(g, -0.85, 0, 0.02, 0.6, 0.42, 0.42, hex("#a83c1e"));
      addBall(g, 0, 0, 0, 0.38, 0.22, 0.24, hex("#c04c28"));
      addBall(g, 0.72, 0, 0.05, 0.36, 0.36, 0.3, hex("#cf5a32"));
      addEyes(g, 0.85, 0.27, 0.14, 0.08, [28, 10, 5]);
      addAntennae(g, 0.95, 0.18, 0.75, legs, 0.035);
      for (const side of [-1, 1]) addTube(g, [[1, side * 0.15, -0.05], [1.25, side * 0.14, -0.08], [1.32, side * 0.02, -0.08]], 0.045, legs, 4);
    },
    moving: (g, b) => addLegs(g, b, hex("#7c2a14"), { width: 0.055, from: 0.2, wide: 1.05, reach: 1.05 }),
  },
  cutworm: wormModel({
    color: hex("#a39a8c"), dark: hex("#5e554b"), head: hex("#7a4a26"),
    detail: (g, x, z, r) => addBall(g, x, 0, z + r * 0.85, 0.15, 0.12, 0.08, hex("#d3cabb"), { detail: 6 }),
  }),
  aphids: {
    body: (g) =>
      swarm(g, APHIDS, () => {
        addBall(g, -0.2, 0, 0, 0.8, 0.55, 0.5, hex("#c3da3c"), { detail: 8 });
        addBall(g, 0.6, 0, 0, 0.3, 0.32, 0.28, hex("#d6e65c"), { detail: 7 });
        addEyes(g, 0.75, 0.22, 0.08, 0.09, [30, 30, 30]);
        addAntennae(g, 0.75, 0.15, 0.6, hex("#7d9420"));
      }),
    moving: (g, b) => swarm(g, APHIDS, () => addLegs(g, b, hex("#7d9420"), { width: 0.05 })),
  },
  squashbug: {
    body(g) {
      const dark = hex("#4b3420");
      addBall(g, -0.35, 0, 0, 1.05, 0.62, 0.24, hex("#6e5033"), { detail: 8 });
      addBall(g, -0.45, 0, 0.12, 0.85, 0.42, 0.2, hex("#54391f"), { detail: 8 });
      for (const side of [-1, 1]) addTube(g, [[-1.2, side * 0.28, 0.02], [-0.4, side * 0.62, 0.02], [0.3, side * 0.5, 0.02]], 0.05, hex("#c58a45"), 4);
      addBall(g, 0.65, 0, 0.02, 0.3, 0.42, 0.22, hex("#6e5033"), { detail: 7 });
      addBall(g, 1, 0, 0, 0.22, 0.17, 0.15, dark);
      addAntennae(g, 1.1, 0.05, 0.85, dark, 0.04);
    },
    moving: (g, b) => addLegs(g, b, hex("#4b3420"), { width: 0.055, wide: 1.2, reach: 1.15 }),
  },
  hornworm: wormModel({
    color: hex("#8cc63f"), dark: hex("#5a8f27"), head: hex("#a6d65c"), thick: 0.48,
    horn: (g) => addTube(g, [[-1.4, 0, 0], [-1.6, 0, 0.35], [-1.85, 0, 0.55]], (t) => 0.09 - 0.07 * t, hex("#a83a4a"), 5),
    detail(g, x, z, r) {
      for (const side of [-1, 1])
        addTube(g, [[x - 0.12, side * r * 0.97, z - 0.12], [x + 0.1, side * r * 0.86, z + 0.26]], 0.035, hex("#f2f7dc"), 4);
    },
  }),
  japanese: {
    body(g) {
      addBall(g, -0.35, 0, -0.05, 0.9, 0.62, 0.4, hex("#2c5a34"), { detail: 11 });
      for (const side of [-1, 1])
        for (const x of [-0.95, -0.6, -0.25]) addBall(g, x, side * 0.6, -0.08, 0.1, 0.08, 0.1, [250, 250, 250], { detail: 6 });
      addBall(g, 0.62, 0, 0.05, 0.38, 0.5, 0.38, hex("#1f7a3e"));
      addBall(g, 1.02, 0, 0, 0.24, 0.3, 0.22, hex("#2f9a54"));
      addEyes(g, 1.1, 0.22, 0.06, 0.08, [20, 20, 20]);
    },
    moving(g, b) {
      addLegs(g, b, hex("#1f3d22"), { width: 0.06 });
      if (b.open > 0.15) addWings(g, b, { x: 0.3, z: 0.3, length: 1.9, width: 0.42, open: 1.75, color: [210, 200, 185], alpha: 0.5 });
      addShell(g, b, hex("#b05a2a"), { x: 0.45, rx: 0.9, ry: 0.66, rz: 0.55 });
    },
  },
  mites: {
    body: (g) =>
      swarm(g, MITES, () => {
        addBall(g, 0, 0, 0.05, 0.78, 0.62, 0.52, hex("#c2372a"), { detail: 8 });
        addEyes(g, 0.62, 0.2, 0.2, 0.08, [30, 0, 0]);
      }),
    moving: (g, b) =>
      swarm(g, MITES, () => {
        addLegs(g, b, hex("#7a1d14"), { width: 0.05, wide: 1.1 });
        addLegs(g, { ...b, steps: b.steps + 1 }, hex("#7a1d14"), { width: 0.05, reach: 1.25, wide: 0.9 });
      }),
  },
  whiteflies: {
    body: (g) =>
      swarm(g, WHITEFLIES, () => {
        addBall(g, 0, 0, 0, 0.75, 0.22, 0.22, hex("#f0d774"), { detail: 7 });
        addEyes(g, 0.7, 0.14, 0.05, 0.1, hex("#a02a1a"));
      }),
    moving: (g, b) =>
      swarm(g, WHITEFLIES, () => {
        addLegs(g, b, hex("#c9a94c"), { width: 0.035 });
        addWings(g, b, { x: 0.35, length: 1.4, width: 0.5, rest: 2.75, open: 1.9, beat: 0.8, color: [232, 242, 246], alpha: 0.95 });
        addWings(g, b, { x: 0.5, z: 0.25, length: 1.5, width: 0.5, rest: 2.8, open: 1.4, color: [250, 254, 255], alpha: 0.95 });
      }),
  },
  cabbageworm: wormModel({
    color: hex("#ead95a"), dark: hex("#8d8a34"), head: hex("#2c2c22"), thick: 0.36,
    detail(g, x, z, r) {
      for (const side of [-1, 1]) {
        addBall(g, x, side * r * 0.5, z + r * 0.82, 0.08, 0.08, 0.06, [35, 35, 28], { detail: 6 });
        addBall(g, x + 0.05, side * r * 0.95, z, 0.07, 0.05, 0.08, [35, 35, 28], { detail: 6 });
        addTube(g, [[x, side * r * 0.4, z + r * 0.8], [x - 0.05, side * r * 0.9, z + r * 1.7]], 0.012, [85, 85, 47], 3);
      }
    },
  }),
};
for (const [id, model] of Object.entries(MODELS)) (GOOD_BUGS[id] || PESTS[id]).model = model;
