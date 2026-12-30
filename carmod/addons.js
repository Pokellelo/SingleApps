// More parts, that go over the finished body: eyelids, frames of the grille, other tail
// lamps, vortex generators, louvers of the rear side window and stickers. They do not
// cut the skin, so the body stays as it is when one of them changes.

// Place and direction of the skin at a length s of the outline and a height, between
// its points: a round lamp has to stay round. s: from the middle of the nose, or of the
// tail with rear. Negative is the left side
const onWall = (skin, s, y, out = 0, rear = false) => {
  const { v, rows: R, columns, length } = skin;
  const want = rear ? length - Math.abs(s) : Math.abs(s);
  let a = 0;
  let b = columns - 1;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (v[mid * R * STRIDE + 7] < want) a = mid;
    else b = mid;
  }
  const at = (i) => {
    let j = 0;
    while (j < 52 && v[(i * R + j + 1) * STRIDE + 1] < y) j++;
    const q = (i * R + j) * STRIDE;
    const k = clamp((y - v[q + 1]) / (v[q + STRIDE + 1] - v[q + 1] || 1));
    return [0, 1, 2, 3, 4, 5].map((o) => mix(v[q + o], v[q + STRIDE + o], k));
  };
  const [p, q] = [at(a), at(b)];
  const [s0, s1] = [v[a * R * STRIDE + 7], v[b * R * STRIDE + 7]];
  const k = clamp((want - s0) / (s1 - s0 || 1));
  const w = p.map((o, i) => mix(o, q[i], k));
  const l = Math.hypot(w[3], w[4], w[5]) || 1;
  return [w[0] + (w[3] / l) * out, w[1] + (w[4] / l) * out, (w[2] + (w[5] / l) * out) * (s < 0 ? -1 : 1)];
};

// The same over the side windows, by x and height
const onSide = (skin, x, y, out = 0) => {
  const { v, rows: R, columns } = skin;
  const low = 54; // the row of the belt line
  const X = (i) => v[(i * R + low) * STRIDE];
  let a = 0;
  let b = columns - 1;
  while (b - a > 1) {
    const mid = (a + b) >> 1;
    if (X(mid) > x) a = mid;
    else b = mid;
  }
  const k = clamp((X(a) - x) / (X(a) - X(b) || 1));
  const get = (j, o) => mix(v[(a * R + j) * STRIDE + o], v[(b * R + j) * STRIDE + o], k);
  let j = low;
  while (j < R - 2 && get(j + 1, 1) < y) j++;
  const t = clamp((y - get(j, 1)) / (get(j + 1, 1) - get(j, 1) || 1));
  const [z, ny, nz] = [2, 4, 5].map((o) => mix(get(j, o), get(j + 1, o), t));
  const l = Math.hypot(ny, nz) || 1;
  return [x, y + (ny / l) * out, z + (nz / l) * out];
};

/* ---------- Flat shapes by [s, y] ---------- */

const loopOf = (shape) => {
  if (shape.c) return Array.from({ length: 48 }, (_, i) => [shape.c[0] + Math.cos((i / 24) * Math.PI) * shape.c[2], shape.c[1] + Math.sin((i / 24) * Math.PI) * shape.c[2]]);
  const points = shape.p ?? [[shape.b[0], shape.b[2]], [shape.b[1], shape.b[2]], [shape.b[1], shape.b[3]], [shape.b[0], shape.b[3]]];
  // more points in the long sides, to follow the car
  const round = roundLoop(points, shape.r ?? 0.02);
  return round.flatMap((p, i) => {
    const q = round[(i + 1) % round.length];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.02));
    return Array.from({ length: n }, (_, k) => [mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]);
  });
};
const middleOf = (loop) => {
  const [a, b] = limitsOf(loop);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
};
const limitsOf = (points) => [[Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1]))], [Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))]];
// The loop bigger or smaller by m metres
const grow = (loop, m) => {
  const [[a0, b0], [a1, b1]] = limitsOf(loop);
  const [a, b] = middleOf(loop);
  const [ka, kb] = [1 + (2 * m) / (a1 - a0), 1 + (2 * m) / (b1 - b0)];
  return loop.map((p) => [a + (p[0] - a) * ka, b + (p[1] - b) * kb]);
};
const withPlace = (g, points) => {
  g.setAttribute("uv", new THREE.Float32BufferAttribute(points.flat(), 2));
  return g;
};
// Between two loops of the same number of points. place(s, y, out)
const band = (place, outer, inner, out, out2 = out, steps = 1) => {
  const flat = Array.from({ length: steps + 1 }, (_, i) => outer.map((p, j) => [mix(p[0], inner[j][0], i / steps), mix(p[1], inner[j][1], i / steps)]));
  return withPlace(sheet(flat.map((r, i) => r.map(([s, y]) => place(s, y, mix(out, out2, i / steps)))), { closed: true }), flat.flat());
};
// A full shape, with its border down to the car
const pad = (place, loop, out, from = 0) => {
  const m = middleOf(loop);
  return [band(place, loop, loop, from, out), band(place, loop, loop.map((p) => [mix(m[0], p[0], 0.001), mix(m[1], p[1], 0.001)]), out, out, 8)];
};

/* ---------- The window behind the door ---------- */

// Its two sides by the height over the belt line. null: this car has none, or a tiny one
const quarterOf = (c) => {
  if (c.open) return null;
  const last = c.doors[c.doors.length - 1].rear;
  const door = (y) => last[0] + ((last[1] - last[0]) * (y - 0.35)) / 0.5;
  const [r0, r1] = c.quarter ?? c.glass.rear;
  const belt = curveAt(c.belt, r0);
  const front = (y) => door(y) + 0.045;
  const rear = (y) => mix(r0, r1, clamp((y - belt) / 0.32, 0, 1.5)) - 0.02;
  return rear(belt + 0.12) - front(belt + 0.12) > 0.09 ? { front, rear, belt } : null;
};
const curveAt = (points, d) => {
  let i = 0;
  while (i < points.length - 2 && points[i + 1][0] < d) i++;
  const [a, b] = [points[i], points[i + 1]];
  return mix(a[1], b[1], clamp((d - a[0]) / (b[0] - a[0])));
};

/* ---------- Stickers: brands that do not exist ---------- */

const LOGOS = [
  ["KAZE TUNED", "#e8202a", "#ffffff", "italic 900", 1], ["OVERBOOST", "#111111", "#ffd400", "900", 1],
  ["TOUGE CLUB", "#ffffff", "#16181b", "italic 900", 1], ["9000 RPM", "#1546b8", "#ffffff", "900", 1],
  ["GARAGE 86", "#ffd400", "#111111", "900", 1], ["DRIFT LAB", "#0f8f4d", "#ffffff", "italic 900", 1],
  ["LLELO RACING", "#ffffff", "#c8201f", "italic 900", 1], ["夜明け前", "#7a2bd6", "#ffffff", "900", 1],
];
const LOGO = [512, 128];
mats.logos = standard(0xffffff, 0.45, 0, {
  polygonOffset: true, polygonOffsetFactor: -4, transparent: true, forceSinglePass: true,
  map: drawn(LOGO[0] * 2, LOGO[1] * 4, (g) => {
    LOGOS.forEach(([text, back, front, weight], i) => {
      const [x, y] = [(i % 2) * LOGO[0], (i >> 1) * LOGO[1]];
      g.fillStyle = back;
      g.beginPath();
      g.roundRect(x + 5, y + 5, LOGO[0] - 10, LOGO[1] - 10, 14);
      g.fill();
      g.strokeStyle = front;
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(x + 15, y + 15, LOGO[0] - 30, LOGO[1] - 30, 8);
      g.stroke();
      g.fillStyle = front;
      g.font = `${weight} 66px "Arial Black", "Yu Gothic", "Hiragino Sans", Arial, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, x + LOGO[0] / 2, y + LOGO[1] / 2 + 5, LOGO[0] - 60);
    });
  }),
});
// place(u, v) gives the point: u to the right of who reads it, v up
const logo = (i, place, nu = 14, nv = 5) => {
  const [u0, v0] = [(i % 2) / 2, 1 - ((i >> 1) + 1) / 4];
  const rows = [];
  const uv = [];
  for (let a = 0; a <= nv; a++) {
    rows.push(Array.from({ length: nu + 1 }, (_, b) => place(b / nu, a / nv)));
    for (let b = 0; b <= nu; b++) uv.push([u0 + (b / nu) * 0.5, v0 + (a / nv) * 0.25]);
  }
  return withPlace(sheet(rows), uv);
};

/* ---------- All of them ---------- */

const buildAddons = (skin, c, b, info, bins) => {
  const front = (s, y, out) => onWall(skin, s, y, out);
  const back = (s, y, out) => onWall(skin, s, y, out, true);
  const X = skin.toX;

  /* ---- eyelids: metal over the top of each lamp ---- */

  if (b.eyelids !== "none") {
    // how much of the lamp is covered. k: 0 at the side of the grille, 1 at the fender
    const cover = b.eyelids === "angry" ? (k) => mix(0.74, 0.26, k) : (k) => 0.26 + 0.05 * Math.cos(k * Math.PI * 2);
    for (const h of c.popup ? [] : c.head ?? []) {
      const f = shapeOf(h);
      const [[s0, y0], [s1, y1]] = limitsOf(loopOf(h));
      const rows = [];
      for (let i = 0; i <= 36; i++) {
        const s = mix(s0 + 0.002, s1 - 0.002, i / 36);
        const inside = Array.from({ length: 81 }, (_, k) => mix(y1, y0, k / 80)).filter((y) => f(s, y) < 0);
        if (inside.length < 2) continue;
        const [top, low] = [inside[0], inside[inside.length - 1]];
        const end = top - (top - low) * cover(i / 36);
        rows.push([front(s, top + 0.007, -0.002), front(s, top + 0.005, 0.004), ...[0.25, 0.5, 0.75, 1].map((k) => front(s, mix(top, end, k), 0.006)), front(s, end - 0.0005, -0.004)]);
      }
      if (rows.length > 3) bins.both("body", "kit", sheet(rows));
    }
    for (const p of info.pops) {
      const { h, w, face } = popPlace(skin, p);
      const wide = w * 0.46;
      const at = face.clone().multiply(put3(0, -h / 2, 0, 0, Math.PI / 2));
      // +x is the side of the grille
      const lid = plate([[-wide, h * 0.42], [wide, h * 0.42], [wide, h * (0.42 - 0.84 * cover(0))], [-wide, h * (0.42 - 0.84 * cover(1))]], 0.005, 0.0185);
      bins.soup("popR", "kit").add(lid, at);
      bins.soup("popL", "kit").add(lid, at, true);
    }
  }

  /* ---- frame of the grille ---- */

  if (b.grilleTrim !== "stock") {
    const material = { chrome: "chrome", red: "red", black: "gloss" }[b.grilleTrim];
    for (const g of c.grille ?? []) {
      const loop = loopOf(g);
      const tube = pipe(loop.filter((_, i) => i % 2 === 0).map(([s, y]) => front(s, y, 0.003)), 0.0065, 8, loop.length, true);
      if (limitsOf(loop)[0][0] < 0) bins.add("body", material, tube);
      else bins.both("body", material, tube);
    }
  }

  /* ---- tail lamps over the place of the first ones ---- */

  if (b.tailStyle !== "stock" && c.tail?.length) {
    const loops = c.tail.map(loopOf);
    const [[s0, y0], [s1, y1]] = limitsOf(loops.flat());
    const one = loops.length === 1 ? c.tail[0] : { b: [s0 - 0.006, s1 + 0.006, y0 - 0.006, y1 + 0.006], r: 0.02 };
    const cover = grow(loopOf(one), 0.003);
    const both = (m, list) => { for (const g of list) bins.both("body", m, g); };
    both("gloss", pad(back, cover, 0.004));
    const [w, h] = [s1 - s0, y1 - y0];

    if (b.tailStyle === "round") {
      // two circles, the big one at the outside
      const r = Math.min(clamp(h * 0.52, 0.04, 0.072), w / 4.1);
      for (const [s, k] of [[s1 - r * 1.08, 1], [s0 + r * 1.08, 0.9]]) {
        const circle = (q) => loopOf({ c: [s, (y0 + y1) / 2, r * k * q] });
        both("gloss", pad(back, circle(1.12), 0.008));
        both("lensRed", [band(back, circle(1), circle(1), 0.007, 0.012), band(back, circle(1), circle(0.6), 0.012, 0.011, 3)]);
        both("chrome", [band(back, circle(0.6), circle(0.52), 0.0115, 0.009)]);
        both("lensRed", pad(back, circle(0.5), 0.011, 0.006));
      }
    }
    if (b.tailStyle === "led") {
      // three lamps on each side, that light up one after the other in the turns
      const f = shapeOf(one);
      const n = 3;
      for (let k = 0; k < n; k++) {
        const rows = [];
        const flat = [];
        for (let i = 0; i <= 10; i++) {
          const s = mix(s0 + 0.012, s1 - 0.012, (k + mix(0.07, 0.93, i / 10)) / n);
          const inside = Array.from({ length: 81 }, (_, q) => mix(y0, y1, q / 80)).filter((y) => f(s, y) < -0.01);
          if (inside.length < 3) continue;
          const [low, top] = [inside[0], inside[inside.length - 1]];
          const line = [low, low, mix(low, top, 0.33), mix(low, top, 0.66), top, top];
          rows.push(line.map((y, j) => back(s, y, j === 0 || j === 5 ? 0.003 : 0.009)));
          flat.push(...line.map((y) => [s, y]));
        }
        if (rows.length < 2) continue;
        const g = withPlace(sheet(rows), flat);
        bins.soup("body", "seqR" + k).add(g);
        bins.soup("body", "seqL" + k).add(g, null, true);
      }
    }
    if (b.tailStyle === "bar") {
      // the outline of the lamp, and a line from one to the other
      both("lensRed", [band(back, grow(cover, -0.009), grow(cover, -0.009 - Math.min(0.017, h * 0.18)), 0.0085, 0.0085)]);
      const half = Math.min(0.016, h * 0.2);
      let y = (y0 + y1) / 2;
      const ph = c.group === "euro" ? 0.055 : c.group === "jdm" ? 0.083 : 0.076;
      // over the plate, not across it
      if (c.plateR && Math.abs(y - c.plateR) < ph + half + 0.02) y = c.plateR + ph + half + 0.016;
      const end = s0 + 0.004;
      // the piece over the trunk opens with it
      let cut = end;
      if (y > c.trunk.y) for (cut = 0; cut < end && back(cut, y, 0)[2] < c.trunk.w; ) cut += 0.004;
      const line = (group, a, z, mirror) => {
        const strip = (m, e, out) => {
          const n = Math.max(2, Math.ceil((z - a) / 0.03));
          const flat = Array.from({ length: n + 1 }, (_, i) => mix(a, z, i / n));
          const ys = [y - e, y - e, y + e, y + e];
          const g = withPlace(sheet(flat.map((s) => ys.map((q, j) => back(s, q, j % 3 ? out : 0))), { smooth: true }), flat.flatMap((s) => ys.map((q) => [s, q])));
          bins.add(group, m, g);
          if (mirror) bins.soup(group, m).add(g, null, true);
        };
        strip("gloss", half + 0.009, 0.004);
        strip("lensRed", half, 0.0085);
      };
      const G = y > c.trunk.y ? "trunk" : "body";
      const edge = cut < end ? cut - 0.006 : end;
      line(G, -edge, edge, false);
      if (cut < end - 0.02) line("body", cut + 0.006, end, true);
    }
  }

  /* ---- on the roof ---- */

  if (!c.open && b.roofAdd === "fins") {
    // vortex generators: a thin strip with fins, at the end of the roof
    const x0 = info.xBackT + 0.05;
    const w = Math.min(0.48, skin.roofAt(x0) - 0.09);
    const bow = (z) => x0 - 0.05 * (z / w) ** 2;
    const strip = [];
    for (let i = 0; i <= 28; i++) {
      const z = mix(-w - 0.03, w + 0.03, i / 28);
      const at = (d, up) => [bow(z) + d, skin.heightAt(bow(z) + d, z) + up, z];
      strip.push([at(0.05, 0), at(0.03, 0.006), at(-0.055, 0.007), at(-0.062, 0)]);
    }
    bins.add("body", "kit", loft(strip));
    for (let i = 0; i < 8; i++) {
      const z = mix(-w, w, i / 7);
      const x = bow(z);
      const y = (d) => skin.heightAt(x + d, z);
      const fin = [[0.045, 0.002, 0.003], [0.02, 0.022, 0.005], [-0.015, 0.042, 0.006], [-0.05, 0.05, 0.006], [-0.066, 0.046, 0.004]];
      bins.add("body", "kit", loft(fin.map(([d, h, t]) => [[x + d, y(d), z - t * 2], [x + d, y(d) + h, z - t * 0.6], [x + d, y(d) + h, z + t * 0.6], [x + d, y(d), z + t * 2]])));
    }
  }
  if (!c.open && b.roofAdd === "antenna") {
    const x = info.xBackT + 0.13;
    const y = (d) => skin.heightAt(x + d, 0);
    const list = [[0.1, 0.002, 0.012], [0.06, 0.018, 0.028], [0.0, 0.045, 0.034], [-0.045, 0.064, 0.028], [-0.066, 0.064, 0.016], [-0.072, 0.03, 0.01]];
    bins.add("body", "kit", loft(list.map(([d, h, t]) => [[-1, 0], [-0.75, 0.45], [-0.3, 0.92], [0, 1], [0.3, 0.92], [0.75, 0.45], [1, 0]].map(([q, u]) => [x + d, y(d) + h * u - 0.002, t * q])), { smooth: true }));
  }

  /* ---- over the window behind the door ---- */

  const side = quarterOf(c);
  if (side && b.quarter !== "none") {
    const frame = c.glass.frame ?? 0.05;
    // u: 0 at the door, 1 at the back. v: 0 at the belt line, 1 at the roof
    const at = (u, v, out) => {
      let y = side.belt + 0.1;
      let x = 0;
      for (let i = 0; i < 8; i++) {
        x = X(mix(side.front(y), side.rear(y), u));
        const low = skin.beltAt(x) + 0.026;
        y = mix(low, Math.max(low + 0.012, skin.railAt(x) - frame * 1.12 - 0.008), v);
      }
      return onSide(skin, x, y, out);
    };
    const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    if (b.quarter === "louvers") {
      bins.both("body", "gloss", sheet(line(8, (v) => line(10, (u) => at(u, v, 0.004)))));
      const wide = side.rear(side.belt + 0.1) - side.front(side.belt + 0.1);
      const n = Math.round(clamp(wide / 0.075, 3, 6));
      for (let i = 0; i < n; i++) {
        const [a, z] = [i / n, (i + 0.96) / n];
        bins.both("body", "kit", loft(line(8, (v) => [at(a, v, 0.003), at(a, v, 0.009), at(z, v, 0.03), at(z, v, 0.024)])));
      }
      // its frame, above and below
      for (const v of [0, 1]) bins.both("body", "kit", loft(line(12, (u) => [at(u, v, 0), at(u, v + (v ? 0.03 : -0.03), 0.012), at(u, v + (v ? -0.05 : 0.05), 0.014), at(u, v + (v ? -0.05 : 0.05), 0)])));
    } else {
      // an air intake, open to the front
      const out = (u, v) => 0.003 + 0.05 * (1 - u) ** 0.8 * Math.max(0, Math.sin(Math.PI * v)) ** 0.42;
      bins.both("body", "kit", sheet(line(16, (u) => line(20, (v) => at(u, v, out(u, v))))));
      bins.both("body", "kit", sheet([line(20, (v) => at(0, v, out(0, v))), line(20, (v) => at(0.02, v, Math.max(0.003, out(0, v) - 0.007)))]));
      bins.both("body", "black", sheet([line(20, (v) => at(0.02, v, Math.max(0.003, out(0, v) - 0.007))), line(20, (v) => at(0.22, v, 0.002))]));
      bins.both("body", "gloss", sheet([line(20, (v) => at(0, v, 0.0035)), line(20, (v) => at(0.22, v, 0.0035))]));
    }
  }

  /* ---- stickers ---- */

  const size = (w) => [w, w / 4];
  // the text is not a mirror in the left side, so each side has its own
  const sides = (group, i, x, y, w) => {
    const [l, h] = size(w);
    for (const s of [1, -1]) {
      bins.add(group + (group.startsWith("door") ? (s > 0 ? "R" : "L") : ""), "logos", logo(i, (u, v) => {
        const xx = x + (u - 0.5) * l * s;
        const p = onWall(skin, skin.sOf(xx), y + (v - 0.5) * h, 0.0025);
        return [xx, p[1], p[2] * s];
      }));
    }
  };
  const set = b.stickers;
  if (set === "sponsors" || set === "all") {
    const d = info.doors[0];
    const y0 = Math.max(0.37, (c.doors[0].y ?? 0.28) + 0.1);
    [[0, 0.46], [1, 0.42], [4, 0.38]].forEach(([i, w], k) => {
      let y = y0 + k * 0.118;
      // not across the moulding of the door
      if (c.rub && Math.abs(y - c.rub[0]) < c.rub[1] + w / 8 + 0.008) y = c.rub[0] + c.rub[1] + w / 8 + 0.014;
      sides(d.id, i, d.xf - 0.1 - w / 2, y, w);
    });
    // and one before the rear wheel
    const last = info.doors[info.doors.length - 1];
    const room = last.xr - (skin.xR + skin.archR);
    if (room > 0.24) sides("body", 5, last.xr - room / 2, y0 + 0.02, Math.min(0.3, room - 0.08));
  }
  if (set === "windows" || set === "all") {
    const G = c.trunk.hatch ? "trunk" : "body";
    const { xBackT, xBackB } = info;
    if (!(c.open && b.roof === "stock")) {
      const x = mix(xBackB, xBackT, 0.2);
      const w = Math.min(0.26, (skin.roofAt(x) - 0.12) * 0.8);
      const slope = Math.hypot(1, (skin.heightAt(x + 0.05, 0) - skin.heightAt(x, 0)) / 0.05);
      const z0 = skin.roofAt(x) - 0.13 - w;
      [[2, 0], [7, 1], [3, 2]].forEach(([i, k]) => bins.add(G, "logos", logo(i, (u, v) => {
        const z = z0 + u * w;
        const xx = x + ((k * 1.12 + v) * (w / 4)) / slope;
        return [xx, skin.heightAt(xx, z) + 0.0035, z];
      })));
    }
    // one low in the windshield, read from the front
    const w = 0.22;
    const slope = Math.hypot(1, (skin.heightAt(info.xCowl - 0.3, 0.4) - skin.heightAt(info.xCowl - 0.2, 0.4)) / 0.1);
    bins.add("body", "logos", logo(6, (u, v) => {
      const z = -(0.12 + u * w);
      const x = info.xCowl - 0.16 - (v * (w / 4)) / slope;
      return [x, skin.heightAt(x, z) + 0.0035, z];
    }));
  }
  if (set === "bumper" || set === "all") {
    // read from behind: right is +z
    const y = Math.min(0.5, (c.bumperR ?? 0.55) - 0.06);
    [[4, 0.42, 0.25, 0.02, 0.05], [0, 0.7, 0.3, 0.03, -0.09], [3, 0.46, 0.22, -0.045, 0.02]].forEach(([i, s, w, up, turn]) => bins.add("body", "logos", logo(i, (u, v) => {
      const [a, e] = [(u - 0.5) * w, (v - 0.5) * (w / 4)];
      return onWall(skin, s + a - e * turn, y + up + e + a * turn, 0.0025, true);
    })));
  }
};

/* ---------- Flames of the exhaust ---------- */

const FLAMES = { orange: [0xff5a10, 0xffd58a], blue: [0x2a5cff, 0xbfe0ff], purple: [0xa02cff, 0xffc4f4], green: [0x22d43a, 0xe2ffb0] };
{
  const fade = drawn(4, 128, (g) => {
    const f = g.createLinearGradient(0, 128, 0, 0);
    f.addColorStop(0, "#777");
    f.addColorStop(0.15, "#fff");
    f.addColorStop(0.45, "#6c6c6c");
    f.addColorStop(0.75, "#1a1a1a");
    f.addColorStop(1, "#000");
    g.fillStyle = f;
    g.fillRect(0, 0, 4, 128);
  });
  const fire = () => new THREE.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  mats.flame = fire();
  mats.flameCore = fire();
}
// A drop along -x, from the mouth of the pipe
const flameShape = (() => {
  let made = null;
  return () => {
    if (made) return made;
    const drop = (l, r) => new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => new THREE.Vector2(r * (0.55 + 1.7 * (i / 12)) * Math.sqrt(1 - i / 12) + 1e-4, (i / 12) * l)), 18).rotateZ(Math.PI / 2);
    return (made = [[drop(0.5, 0.045), "flame"], [drop(0.3, 0.028), "flameCore"]]);
  };
})();
