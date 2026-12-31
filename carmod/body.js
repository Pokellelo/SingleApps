// The body of the car, made from the numbers in cars.js.
//
// The skin is one surface, like the sheet metal of a real car: it goes around the
// car following its outline from above (stations), and in each station from the
// sill up the side, the shoulder, the side glass and the roof to the middle (rows).
// Then the skin is cut with shapes: doors, hood, trunk, windows, lamps, air
// intakes... every piece of the cut is a real panel that can open or change.
//
// Metres. x: to the front, y: up, z: to the right side. Only the side z >= 0 is
// calculated, the other one is its mirror.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/* ---------- Curves ---------- */

// Smooth curve through [x, y] points, as a quick table. soft: how much the
// corners get rounded, in metres.
const curve = (points, soft = 0.035) => {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const n = xs.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = xs.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const raw = (x) => {
    if (x <= xs[0]) return ys[0] + (x - xs[0]) * m[0];
    if (x >= xs[n - 1]) return ys[n - 1] + (x - xs[n - 1]) * m[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const u = 1 - t;
    return ys[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + ys[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
  const from = xs[0] - 0.1;
  const step = (xs[n - 1] - xs[0] + 0.2) / 500;
  const table = new Float32Array(501);
  const kernel = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((k) => [k * soft, Math.exp((-k * k) / 2)]);
  const total = kernel.reduce((sum, k) => sum + k[1], 0);
  for (let i = 0; i <= 500; i++) {
    let y = 0;
    for (const [dx, w] of kernel) y += raw(from + i * step + dx) * w;
    table[i] = y / total;
  }
  return (x) => {
    const k = clamp((x - from) / step, 0, 499.999);
    const i = k | 0;
    return table[i] + (table[i + 1] - table[i]) * (k - i);
  };
};

// Values given for each station, looked up by x (stations go from front to back)
const byX = (list, key) => (x) => {
  let a = 0;
  let b = list.length - 1;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (list[mid].x > x) a = mid;
    else b = mid;
  }
  const p = list[a];
  const q = list[b];
  const k = p.x === q.x ? 0 : clamp((p.x - x) / (p.x - q.x));
  return p[key] + (q[key] - p[key]) * k;
};

/* ---------- Shapes to cut with: negative inside, in metres ---------- */

const softMax = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};
const softMaxAll = (k, ...list) => list.reduce((a, b) => softMax(a, b, k));

// Convex polygon with round corners
const poly = (points, round = 0.02) => {
  let area = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    area += p[0] * q[1] - q[0] * p[1];
  });
  const list = area > 0 ? points : [...points].reverse();
  const edges = list.map((p, i) => {
    const q = list[(i + 1) % list.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, p[0], p[1]];
  });
  const [a0, a1] = [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0]))];
  const [b0, b1] = [Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))];
  return (a, b) => {
    // far from it there is nothing to cut: no need of the exact distance
    const far = Math.max(a0 - a, a - a1, b0 - b, b - b1);
    if (far > 0.15) return far;
    let d = -1e3;
    for (const e of edges) d = softMax(d, (a - e[2]) * e[0] + (b - e[3]) * e[1], round * 2);
    return d;
  };
};
const circle = (a0, b0, r) => (a, b) => Math.hypot(a - a0, b - b0) - r;
const box = (a0, a1, b0, b1, round = 0.02) =>
  poly([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], round);

// The shapes of cars.js: {c: [a, b, r]}, {b: [a0, a1, b0, b1]} or {p: [points]}
const shapeOf = (s) =>
  s.c ? circle(...s.c) : s.b ? box(...s.b, s.r ?? 0.02) : poly(s.p, s.r ?? 0.02);

/* ---------- Triangles of each group and material ---------- */

const IDENTITY = new THREE.Matrix4();
const NORMAL = new THREE.Matrix3();

// Several soups in one geometry: one draw for all of them
const geometryOf = (soups) => {
  const count = (key) => soups.reduce((sum, s) => sum + s[key].length, 0);
  const g = new THREE.BufferGeometry();
  for (const [name, key, size] of [["position", "p", 3], ["normal", "n", 3], ["uv", "u", 2]]) {
    const all = new Float32Array(count(key));
    let at = 0;
    for (const s of soups) { all.set(s[key], at); at += s[key].length; }
    g.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const index = new Uint32Array(count("i"));
  let at = 0;
  let first = 0;
  for (const s of soups) {
    for (let k = 0; k < s.i.length; k++) index[at++] = s.i[k] + first;
    first += s.p.length / 3;
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
};

class Soup {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.i = [];
  }

  // A three.js geometry, moved by a matrix. mirror: to the other side of the car
  add(geo, matrix, mirror = false) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const { position, normal, uv } = geo.attributes;
    const e = (matrix ?? IDENTITY).elements;
    const m = NORMAL.getNormalMatrix(matrix ?? IDENTITY).elements;
    const { p, n, u, i: list } = this;
    const start = p.length / 3;
    const side = mirror ? -1 : 1;
    for (let i = 0; i < position.count; i++) {
      let x = position.getX(i);
      let y = position.getY(i);
      let z = position.getZ(i);
      p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], (e[2] * x + e[6] * y + e[10] * z + e[14]) * side);
      x = normal.getX(i);
      y = normal.getY(i);
      z = normal.getZ(i);
      const a = m[0] * x + m[3] * y + m[6] * z;
      const b = m[1] * x + m[4] * y + m[7] * z;
      const c = m[2] * x + m[5] * y + m[8] * z;
      const l = Math.sqrt(a * a + b * b + c * c) || 1;
      n.push(a / l, b / l, (c / l) * side);
      u.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    const flip = mirror !== (matrix ? matrix.determinant() < 0 : false);
    const index = geo.index ? geo.index.array : null;
    const count = index ? index.length : position.count;
    for (let i = 0; i < count; i += 3) {
      const a = start + (index ? index[i] : i);
      const b = start + (index ? index[i + 1] : i + 1);
      const c = start + (index ? index[i + 2] : i + 2);
      if (flip) list.push(a, c, b);
      else list.push(a, b, c);
    }
  }

  // Finished: in typed arrays, that need much less memory
  pack() {
    this.p = new Float32Array(this.p);
    this.n = new Float32Array(this.n);
    this.u = new Float32Array(this.u);
    this.i = new Uint32Array(this.i);
  }

  geometry() {
    return geometryOf([this]);
  }
}

// Collects the triangles of a car. A group is a part that moves together
// ("body", "hood", "door0R"...), and each one gets one mesh for each material.
class Bins {
  constructor() {
    this.groups = {};
    this.list = []; // [group, material, soup] of the soups that others share
  }

  put(group, material, soup) {
    if (soup.i.length) this.list.push([group, material, soup]);
  }

  soup(group, material) {
    const g = (this.groups[group] ??= {});
    return (g[material] ??= new Soup());
  }

  add(group, material, geo, matrix) {
    this.soup(group, material).add(geo, matrix);
  }

  // On both sides of the car
  both(group, material, geo, matrix) {
    this.soup(group, material).add(geo, matrix);
    this.soup(group, material).add(geo, matrix, true);
  }

  pack() {
    for (const g of Object.values(this.groups)) for (const soup of Object.values(g)) soup.pack();
  }
}

/* ---------- The skin ---------- */

// The cuts that are made before somebody needs them stop when their time ends. What
// they already did is remembered, so the next time they go on from there
const PAUSE = { pause: true };

// For cut(): the value of each point, and in which cut it was calculated
let values = new Float64Array(0);
let stamps = new Int32Array(0);
let stamp = 0;

const STRIDE = 8; // x y z, nx ny nz, row, s (length along the outline from the nose)

class Skin {
  // c: the car. extra: what the chosen parts add to the shape
  constructor(c, extra = {}) {
    this.c = c;
    const { L, W } = c;
    this.toX = (d) => L / 2 - d;
    this.xF = this.toX(c.axle);
    this.xR = this.xF - c.wb;
    this.R = c.tire;
    this.archF = this.R + (c.gap ?? 0.05);
    this.archR = this.R + (c.gapR ?? c.gap ?? 0.05);
    this.v = [];
    this.ids = new Int32Array(0); // for into()
    this.stations = [];
    this.top = curve(c.top, 0.035);
    this.build(extra, L, W / 2);
    this.clean = this.v.length;
    this.deadline = Infinity;
    this.known = new WeakMap();
  }

  // Forgets the points that the cuts added, to cut the same skin again
  reset() {
    this.v.length = this.clean;
    this.known = new WeakMap();
  }

  // What comes out of a list of triangles. The same list with the same key gives the
  // same thing, without calculating it again. key: everything that can change it,
  // apart from the car
  remember(list, key, make) {
    let all = this.known.get(list);
    if (!all) this.known.set(list, (all = new Map()));
    let found = all.get(key);
    if (!found) {
      if (performance.now() > this.deadline) throw PAUSE;
      all.set(key, (found = make()));
    }
    return found;
  }

  // Two lists of triangles together
  join(a, b) {
    return this.remember(a, b, () => a.concat(b));
  }

  // Triangles in groups along the car, by their x: limits from the front to the back
  split(list, limits) {
    return this.remember(list, "split " + limits, () => {
      const out = [[], ...limits.map(() => [])];
      for (let t = 0; t < list.length; t += 3) {
        const x = this.v[list[t] * STRIDE];
        let k = 0;
        while (k < limits.length && x < limits[k]) k++;
        out[k].push(list[t], list[t + 1], list[t + 2]);
      }
      return out;
    });
  }

  // The soups of into() and wall(), ready to paint
  sheet(triangles, opts) {
    return this.remember(triangles, "sheet " + JSON.stringify(opts), () => {
      const soup = new Soup();
      this.into(soup, triangles, opts);
      soup.pack();
      return soup;
    });
  }

  border(edge, depth, opts) {
    return this.remember(edge, "border " + depth + JSON.stringify(opts), () => {
      const soup = new Soup();
      this.wall(soup, edge, depth, opts);
      soup.pack();
      return soup;
    });
  }

  // The car from above, from the middle of the nose to the middle of the tail
  outline(L, half) {
    const { nose, stern, waist = 0.012 } = this.c;
    const list = [];
    const end = (e) => {
      const points = [];
      for (let i = 0; i <= 20; i++) points.push([e.bow * (i / 20) ** 2.2, (e.wide * i) / 20]);
      return points;
    };
    const axleB = L - this.c.axle - this.c.wb;
    for (const p of end(nose)) list.push(p);
    list.push([mix(nose.bow, this.c.axle, 0.55), mix(nose.wide, half, 0.75)]);
    list.push([this.c.axle, half]);
    list.push([this.c.axle + this.c.wb * 0.5, half - waist]);
    list.push([this.c.axle + this.c.wb, half]);
    list.push([L - mix(stern.bow, axleB, 0.55), mix(stern.wide, half, 0.75)]);
    for (const p of end(stern).reverse()) list.push([L - p[0], p[1]]);

    // same steps all along, then round the corners
    const fine = [];
    const STEP = 0.01;
    let rest = 0;
    for (let i = 0; i < list.length - 1; i++) {
      const [a, b] = [list[i], list[i + 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; rest < l; rest += STEP) fine.push([mix(a[0], b[0], rest / l), mix(a[1], b[1], rest / l)]);
      rest -= l;
    }
    fine.push(list[list.length - 1]);
    const at = (i) => {
      const n = fine.length - 1;
      if (i < 0) return [fine[-i][0], -fine[-i][1]];
      if (i > n) return [fine[2 * n - i][0], -fine[2 * n - i][1]];
      return fine[i];
    };
    return fine.map((p, i) => {
      const d = p[0];
      const round = d < L / 2 ? nose.round : stern.round;
      const sigma = Math.max(2, (round * 0.5) / STEP);
      let x = 0;
      let z = 0;
      let sum = 0;
      for (let k = -12; k <= 12; k++) {
        const w = Math.exp((-k * k) / 32);
        const j = i + (k / 5) * sigma;
        const [p0, p1] = [at(Math.floor(j)), at(Math.floor(j) + 1)];
        const q = [mix(p0[0], p1[0], j - Math.floor(j)), mix(p0[1], p1[1], j - Math.floor(j))];
        x += q[0] * w;
        z += q[1] * w;
        sum += w;
      }
      return [this.toX(x / sum), Math.max(0, z / sum)];
    });
  }

  build(extra, L, half) {
    const { c } = this;
    const fine = this.outline(L, half);
    fine[0][1] = 0;
    fine[fine.length - 1][1] = 0;

    const belt = curve(c.belt, 0.05);
    const rail = curve(c.rail, 0.04);
    const bottom = curve(c.bottom ?? [[0, 0.19], [c.axle, 0.2], [L - 0.7, 0.21], [L, 0.27]], 0.06);
    const front = curve(c.front, 0.025);
    const back = curve(c.back, 0.025);
    const side = curve(c.side ?? [[0, -0.045], [0.15, -0.012], [0.5, 0], [0.75, -0.012], [1, -0.05]], 0.05);
    const tumble = c.tumble ?? 0.42;
    const crown = c.crown ?? 2.4;
    const wideF = (c.flareF ?? 0.02) + (extra.wide ?? 0);
    const wideR = (c.flareR ?? 0.025) + (extra.wide ?? 0) * 1.2;
    const sculpt = c.sculpt ?? [];
    const lift = (x, z) => {
      let y = 0;
      for (const [d, z0, ld, lz, h] of sculpt) {
        const a = (x - this.toX(d)) / ld;
        const b = (z - z0) / lz;
        if (Math.abs(a) < 3 && Math.abs(b) < 3) y += h * Math.exp(-a * a - b * b);
      }
      return y;
    };

    // stations: close together in the ends, where the lamps are
    let s = 0;
    let last = -1;
    const n = fine.length;
    const total = fine.reduce((l, p, i) => (i ? l + Math.hypot(p[0] - fine[i - 1][0], p[1] - fine[i - 1][1]) : 0), 0);
    this.length = total;
    const ROWS = { wall: 46, round: 8, glass: 14, rail: 7, roof: 20 };
    this.rows = ROWS.wall + ROWS.round + ROWS.glass + ROWS.rail + ROWS.roof + 1;
    const grid = [];
    // height of the edge of the hood and the trunk in the middle of each end
    let yNose = c.top[0][1];
    let yTail = c.top[c.top.length - 1][1];
    for (let k = 0; k < 6; k++) {
      yNose = this.top((c.shelfF ?? 0.09) - front(yNose)) - 0.012;
      yTail = this.top(L - (c.shelfR ?? 0.05) + back(yTail)) - 0.012;
    }
    // how far from the ends of the bumpers that edge is
    const goF = (c.shelfF ?? 0.09) - front(yNose);
    const goR = (c.shelfR ?? 0.05) - back(yTail);
    const reachF = Math.max(0.4, 2.5 * goF);
    const reachR = Math.max(0.3, 2.2 * goR);
    this.yNose = yNose;
    this.yTail = yTail;
    const plans = [];
    for (let i = 0; i < n; i++) {
      if (i) s += Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]);
      const near = s < 1.05 || s > total - 1.05;
      if (i && i < n - 1 && s - last < (near ? 0.0095 : 0.024)) continue;
      last = s;
      const [px, pz] = fine[i];
      const before = i ? fine[i - 1] : [fine[1][0], -fine[1][1]];
      const after = i < n - 1 ? fine[i + 1] : [fine[n - 2][0], -fine[n - 2][1]];
      let nx = after[1] - before[1];
      let nz = before[0] - after[0];
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const d = L / 2 - px;
      const drop = mix(c.shoulder ?? 0.1, nx > 0 ? c.shoulderF ?? 0.07 : c.shoulderR ?? 0.05, nx * nx);
      const yb = bottom(d);
      // the profile of the ends stretches with the height of the shoulder
      const kf = 1 - ease(0, reachF, d);
      const kr = 1 - ease(0, reachR, L - d);
      let yc = belt(d + goF * kf - goR * kr);
      const end = Math.max(ease(0.12, 0.96, nx), ease(0.12, 0.96, -nx));
      const stretch = (y, edge) => (y < 0.3 ? y : 0.3 + ((y - 0.3) * (edge - 0.3)) / (yc - 0.3));
      // how much a point of the wall goes in: [along the car, to the side]. The part
      // along the car fades out slowly in the fenders, so the skin never folds
      const goIn = (y, t) => {
        let o = side(t);
        // the fenders grow around the wheels
        for (const [ax, arch, w] of [[this.xF, this.archF, wideF], [this.xR, this.archR, wideR]]) {
          const away = Math.abs(Math.hypot(px - ax, y - this.R) - arch);
          const reach = c.box ? Math.exp(-((away / 0.13) ** 4)) : Math.exp(-((away / 0.17) ** 2));
          o += w * reach * ease(0.05, 0.3, t);
        }
        return [front(stretch(y, yNose)) * kf - back(stretch(y, yTail)) * kr, o * nz];
      };

      // height of the shoulder: at the ends it meets the edge of the hood and the trunk
      yc = mix(yc, nx > 0 ? yNose : yTail, end);
      const [ox, oz] = goIn(yc, 1);
      const xc = px + ox;
      const zc = pz + oz;
      const x1 = xc - (c.shelfF ?? 0.09) * kf + (c.shelfR ?? 0.05) * kr;
      plans.push({ s, px, pz, yb, yc, drop, goIn, xc, zc, x1, z1: Math.max(0, zc - (c.shelf ?? 0.06) * nz) });
    }

    for (const { s, px, pz, yb, yc, drop, goIn, xc, zc, x1, z1 } of plans) {
      const d1 = L / 2 - x1;
      const yTop = this.top(d1);
      const y1 = yc + 0.012;

      const cabin = d1 > c.rail[0][0] && d1 < c.rail[c.rail.length - 1][0];
      const h = cabin ? Math.max(0, rail(d1) - y1) : 0;
      const z2 = z1 - h * tumble;
      const y2 = y1 + h;
      const roofY = (z) => {
        const k = z2 > 0.001 ? clamp(z / z2) : 0;
        return y2 + (yTop - y2) * (1 - k ** crown) + lift(x1, z) * (h > 0.05 ? 0 : 1) * ease(0, 0.12, z1 - z + 0.02);
      };

      const column = [];
      const add = (x, y, z, row) => column.push(x, y, Math.max(0, z), row);
      const yw = yc - drop;
      for (let k = 0; k <= ROWS.wall; k++) {
        const y = mix(yb, yw, k / ROWS.wall);
        const [ax, az] = goIn(y, (y - yb) / (yc - yb));
        add(px + ax, y, pz + az, k / ROWS.wall);
      }
      const [wx, wz] = goIn(yw, (yw - yb) / (yc - yb));
      const bend = (a, b, e, k) => a * (1 - k) * (1 - k) + 2 * b * k * (1 - k) + e * k * k;
      for (let k = 1; k <= ROWS.round; k++) {
        const t = k / ROWS.round;
        add(bend(px + wx, xc, x1, t), bend(yw, yc, y1, t), bend(pz + wz, zc, z1, t), 1 + t);
      }
      const dg = Math.min(0.07, h * 0.4);
      const dr = (c.railRound ?? 0.09) * clamp(h / 0.2);
      const slant = h > 0 ? (h - dg) / h : 1;
      for (let k = 1; k <= ROWS.glass; k++) {
        const t = (k / ROWS.glass) * slant;
        // the glass is a bit curved
        const out = Math.sin(t * Math.PI) * h * 0.035;
        add(x1, y1 + h * t, mix(z1, z2, t) + out, 2 + k / ROWS.glass);
      }
      const zr = Math.max(0, z2 - dr);
      for (let k = 1; k <= ROWS.rail; k++) {
        const t = k / ROWS.rail;
        add(x1, bend(mix(y1, y2, slant), y2, roofY(zr), t), bend(mix(z1, z2, slant), z2, zr, t), 3 + t);
      }
      for (let k = 1; k <= ROWS.roof; k++) {
        const z = zr * (1 - k / ROWS.roof);
        add(x1, roofY(z), z, 4 + k / ROWS.roof);
      }
      grid.push({ column, s });
      this.stations.push({ x: x1, belt: y1, rail: y2, half: z1, roof: z2, top: yTop, roofY });
    }

    /* ---- vertices with their normals, and triangles ---- */
    const R = this.rows;
    const S = grid.length;
    const P = (i, j, k) => grid[i].column[j * 4 + k];
    const normals = new Float32Array(S * R * 3);
    const face = (a, b, e) => {
      const A = [P(...a, 0), P(...a, 1), P(...a, 2)];
      const u = [P(...b, 0) - A[0], P(...b, 1) - A[1], P(...b, 2) - A[2]];
      const w = [P(...e, 0) - A[0], P(...e, 1) - A[1], P(...e, 2) - A[2]];
      const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const [i, j] of [a, b, e]) for (let k = 0; k < 3; k++) normals[(i * R + j) * 3 + k] += nn[k];
    };
    this.all = [];
    for (let i = 0; i < S - 1; i++)
      for (let j = 0; j < R - 1; j++) {
        // front to back is i, up is j
        const a = i * R + j;
        const far = (i0, j0, i1, j1) => Math.hypot(P(i0, j0, 0) - P(i1, j1, 0), P(i0, j0, 1) - P(i1, j1, 1), P(i0, j0, 2) - P(i1, j1, 2));
        // cut by the short diagonal: the reflections are smoother
        if (far(i, j, i + 1, j + 1) < far(i, j + 1, i + 1, j)) {
          face([i, j], [i, j + 1], [i + 1, j + 1]);
          face([i, j], [i + 1, j + 1], [i + 1, j]);
          this.all.push(a, a + 1, a + R + 1, a, a + R + 1, a + R);
        } else {
          face([i, j], [i, j + 1], [i + 1, j]);
          face([i + 1, j], [i, j + 1], [i + 1, j + 1]);
          this.all.push(a, a + 1, a + R, a + R, a + 1, a + R + 1);
        }
      }
    for (let i = 0; i < S; i++) {
      // rows in the same place (no roof there) share the normal
      let from = 0;
      for (let j = 1; j <= R; j++) {
        const same = j < R && Math.abs(P(i, j, 1) - P(i, from, 1)) + Math.abs(P(i, j, 2) - P(i, from, 2)) + Math.abs(P(i, j, 0) - P(i, from, 0)) < 2e-4;
        if (same) continue;
        const sum = [0, 0, 0];
        for (let q = from; q < j; q++) for (let k = 0; k < 3; k++) sum[k] += normals[(i * R + q) * 3 + k];
        for (let q = from; q < j; q++) for (let k = 0; k < 3; k++) normals[(i * R + q) * 3 + k] = sum[k];
        from = j;
      }
      for (let j = 0; j < R; j++) {
        const q = (i * R + j) * 3;
        // the middle of the car is a mirror: no normal to the side there
        if (P(i, j, 2) < 1e-4) normals[q + 2] = 0;
        const l = Math.hypot(normals[q], normals[q + 1], normals[q + 2]) || 1;
        this.v.push(P(i, j, 0), P(i, j, 1), P(i, j, 2), normals[q] / l, normals[q + 1] / l, normals[q + 2] / l, P(i, j, 3), grid[i].s);
      }
    }
    this.columns = S;
    for (const key of ["belt", "rail", "half", "roof", "top"]) this[key + "At"] = byX(this.stations, key);
  }

  // Height of the top of the car (hood, roof, trunk) in a place seen from above
  heightAt(x, z) {
    const list = this.stations;
    let a = 0;
    let b = list.length - 1;
    while (b - a > 1) {
      const mid = (a + b) >> 1;
      if (list[mid].x > x) a = mid;
      else b = mid;
    }
    const k = clamp((list[a].x - x) / (list[a].x - list[b].x || 1));
    return mix(list[a].roofY(Math.abs(z)), list[b].roofY(Math.abs(z)), k);
  }

  // Place and direction of the wall at a length s of the outline and a height.
  // s < 0: measured from the tail
  wallAt(s, y) {
    const { v, rows: R } = this;
    const want = s < 0 ? this.length + s : s;
    let i = 0;
    while (i < this.columns - 2 && v[(i + 1) * R * STRIDE + 7] < want) i++;
    let j = 0;
    while (j < 52 && v[(i * R + j + 1) * STRIDE + 1] < y) j++;
    const q = (i * R + j) * STRIDE;
    const up = q + STRIDE;
    const k = clamp((y - v[q + 1]) / (v[up + 1] - v[q + 1] || 1));
    const out = [0, 1, 2, 3, 4, 5].map((o) => mix(v[q + o], v[up + o], k));
    return { at: new THREE.Vector3(out[0], out[1], out[2]), n: new THREE.Vector3(out[3], out[4], out[5]).normalize() };
  }

  // Where a point is
  point(i) {
    return [0, 1, 2].map((o) => this.v[i * STRIDE + o]);
  }

  // Cuts a list of triangles with f(x, y, z, row, s, nx, ny, nz): f < 0 is inside.
  // edge: the border of the cut, to give it thickness. key: see remember()
  cut(triangles, f, key) {
    return this.remember(triangles, "cut " + key, () => this.cutNow(triangles, f));
  }

  cutNow(triangles, f) {
    const { v } = this;
    if (values.length < v.length / STRIDE) {
      values = new Float64Array((v.length / STRIDE) * 1.5);
      stamps = new Int32Array(values.length);
    }
    const [value, done, now] = [values, stamps, ++stamp];
    // f of each point, calculated once
    const at = (i) => {
      let d = value[i];
      if (done[i] !== now) {
        done[i] = now;
        const q = i * STRIDE;
        d = f(v[q], v[q + 1], v[q + 2], v[q + 6], v[q + 7], v[q + 3], v[q + 4], v[q + 5]);
        if (Math.abs(d) < 1e-6) d = 1e-6;
        value[i] = d;
      }
      return d;
    };
    const made = new Map();
    const between = (i, j) => {
      const key = i < j ? i * 4194304 + j : j * 4194304 + i;
      let id = made.get(key);
      if (id === undefined) {
        const k = at(i) / (at(i) - at(j));
        id = v.length / STRIDE;
        for (let o = 0; o < STRIDE; o++) v.push(mix(v[i * STRIDE + o], v[j * STRIDE + o], k));
        made.set(key, id);
      }
      return id;
    };
    const inside = [];
    const outside = [];
    const edge = [];
    for (let t = 0; t < triangles.length; t += 3) {
      let a = triangles[t];
      let b = triangles[t + 1];
      let e = triangles[t + 2];
      const count = (at(a) < 0) + (at(b) < 0) + (at(e) < 0);
      if (count === 0) outside.push(a, b, e);
      else if (count === 3) inside.push(a, b, e);
      else {
        // turn it until the lonely corner is the first one
        const lonely = count === 1;
        while (at(a) < 0 !== lonely) [a, b, e] = [b, e, a];
        while (at(b) < 0 === lonely) [a, b, e] = [b, e, a];
        const p = between(a, b);
        const q = between(a, e);
        const [one, two] = lonely ? [inside, outside] : [outside, inside];
        one.push(a, p, q);
        two.push(p, b, e, p, e, q);
        edge.push(...(lonely ? [p, q] : [q, p]));
      }
    }
    return { inside, outside, edge };
  }

  // Triangles as geometry for a soup. depth: sunk under the skin.
  // flip: seen from inside the car
  into(soup, triangles, { depth = 0, flip = false, mirror = false, uv = "side" } = {}) {
    const { v } = this;
    if (this.ids.length < v.length / STRIDE) this.ids = new Int32Array((v.length / STRIDE) * 1.5).fill(-1);
    const { ids } = this;
    const tri = [0, 0, 0];
    const side = mirror ? -1 : 1;
    const sign = flip ? -1 : 1;
    for (let t = 0; t < triangles.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const i = triangles[t + k];
        let id = ids[i];
        if (id < 0) {
          id = soup.p.length / 3;
          ids[i] = id;
          const q = i * STRIDE;
          soup.p.push(v[q] - v[q + 3] * depth, v[q + 1] - v[q + 4] * depth, (v[q + 2] - v[q + 5] * depth) * side);
          soup.n.push(v[q + 3] * sign, v[q + 4] * sign, v[q + 5] * sign * side);
          if (uv === "top") soup.u.push(v[q + 2] * side, v[q]);
          else soup.u.push((v[q + 7] > this.length / 2 ? this.length - v[q + 7] : v[q + 7]) * side, v[q + 1]);
        }
        tri[k] = id;
      }
      if (mirror !== flip) soup.i.push(tri[0], tri[2], tri[1]);
      else soup.i.push(tri[0], tri[1], tri[2]);
    }
    for (let t = 0; t < triangles.length; t++) ids[triangles[t]] = -1;
  }

  // The thickness of a cut: a wall from its border to the inside. hole: it is seen
  // from the hole (an air intake), not from the piece (a door)
  wall(soup, edge, depth, { hole = false, mirror = false, from = 0 } = {}) {
    const { v } = this;
    const side = mirror ? -1 : 1;
    for (let e = 0; e < edge.length; e += 2) {
      const [a, b] = [edge[e] * STRIDE, edge[e + 1] * STRIDE];
      const point = (q, d) => [v[q] - v[q + 3] * d, v[q + 1] - v[q + 4] * d, v[q + 2] - v[q + 5] * d];
      const dir = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]];
      const n = [v[a + 3], v[a + 4], v[a + 5]];
      const out = [dir[1] * n[2] - dir[2] * n[1], dir[2] * n[0] - dir[0] * n[2], dir[0] * n[1] - dir[1] * n[0]];
      const l = Math.hypot(...out);
      if (l < 1e-9) continue;
      const sign = (hole ? -1 : 1) / l;
      const start = soup.p.length / 3;
      for (const p of [point(a, from), point(b, from), point(b, depth), point(a, depth)]) {
        soup.p.push(p[0], p[1], p[2] * side);
        soup.n.push(out[0] * sign, out[1] * sign, out[2] * sign * side);
        soup.u.push(p[0], p[1]);
      }
      if (hole !== mirror) soup.i.push(start, start + 1, start + 2, start, start + 2, start + 3);
      else soup.i.push(start, start + 2, start + 1, start, start + 3, start + 2);
    }
  }
}

// Length along the outline of the wall in a place of the side
Skin.prototype.sOf = function (x) {
  const { v, rows: R } = this;
  let a = 0;
  let b = this.columns - 1;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (v[(mid * R + 20) * STRIDE] > x) a = mid;
    else b = mid;
  }
  return v[a * R * STRIDE + 7];
};
