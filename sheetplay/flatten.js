// Sheet Helper — flattens photos of sheet music, like a scanner app does.
//
// A photographed page is tilted, curved and seen in perspective, so its staff
// lines are neither level nor straight. flatten(canvas) follows every staff
// across the page, measures how much the vertical strokes lean, and redraws the
// page so that both are straight. Pages that are already flat are left alone.

// value of a list of [x, y] points at x: a line fitted through the points around it
const smoothAt = (pts, x, reach) => {
  let near = pts.filter((p) => Math.abs(p[0] - x) <= reach);
  if (near.length < 4) near = x < pts[0][0] + reach ? pts.slice(0, 6) : x > pts.at(-1)[0] - reach ? pts.slice(-6) : pts;
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const [px, py] of near) {
    const dx = px - x;
    n++;
    sx += dx;
    sy += py;
    sxx += dx * dx;
    sxy += dx * py;
  }
  const det = n * sxx - sx * sx;
  return det ? (sy * sxx - sx * sxy) / det : sy / n;
};

// Follows the staves of a page: [{ pts: [[x, top, spacing], …] }]
const traceStaves = ({ gray, W, H }) => {
  // Staff lines are thin and may be faint: what counts is how much darker (0–1) a
  // pixel is than the paper right above and below it.
  const thin = new Float32Array(W * H);
  const off = Math.max(2, Math.round(W / 400));
  for (let y = off; y < H - off; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const around = Math.min(gray[i - off * W], gray[i + off * W]);
      const depth = (around - gray[i]) / (around * 0.14 + 4);
      if (depth > 0.15) thin[i] = Math.min(1, depth);
    }

  // the general tilt of the page
  const pts = [];
  for (let y = 0; y < H; y += 1) for (let x = y % 4; x < W; x += 4) if (thin[y * W + x] > 0.5) pts.push(x - W / 2, y);
  const rows = new Uint32Array(H + 600);
  let tilt = 0;
  let best = 0;
  for (let t = -0.14; t <= 0.14; t += 0.004) {
    rows.fill(0);
    for (let i = 0; i < pts.length; i += 2) rows[Math.max(0, Math.min(H + 599, Math.round(pts[i + 1] - pts[i] * t) + 300))]++;
    const s = rows.reduce((a, v) => a + v * v, 0);
    if (s > best) [best, tilt] = [s, t];
  }

  // darkness per height in narrow strips, each following the tilt
  const step = Math.round(W / 64);
  const half = step;
  const strips = [];
  for (let xc = half; xc < W - half; xc += step) {
    const p = new Float32Array(H + 2);
    for (let x = xc - half; x < xc + half; x++) {
      const dy = Math.round((x - xc) * tilt);
      for (let y = Math.max(0, -dy); y < Math.min(H, H - dy); y++) p[y] += thin[(y + dy) * W + x];
    }
    for (let y = 0; y < H; y++) p[y] /= half * 2;
    // a line may fall between two pixels
    const q = p.map((v, y) => Math.min(1, Math.max(v, (p[y - 1] || 0) * 0.5 + v * 0.8, v * 0.8 + (p[y + 1] || 0) * 0.5)));
    strips.push({ x: xc, p: q });
  }

  // five lines with four gaps: how well does a staff fit here?
  const at = (p, y) => {
    const f = Math.floor(y);
    return f < 0 || f >= H - 1 ? 0 : p[f] + (p[f + 1] - p[f]) * (y - f);
  };
  const fit = (p, y, s) => {
    let lines = 0;
    let least = 1;
    let gaps = 0;
    for (let k = 0; k < 5; k++) {
      const v = at(p, y + k * s);
      lines += v;
      least = Math.min(least, v);
      gaps += at(p, y + (k - 0.5) * s);
    }
    gaps += at(p, y + 4.5 * s);
    return lines / 5 + least * 0.3 - (gaps / 6) * 0.9;
  };

  // the usual distance between the lines
  let sp = 0;
  best = 0;
  for (let s = W / 260; s <= W / 45; s *= 1.03) {
    let sum = 0;
    for (let i = 0; i < strips.length; i += 3)
      for (let y = 0; y < H - 4 * s; y += 1) {
        const f = fit(strips[i].p, y, s);
        if (f > 0.55) sum += f - 0.55;
      }
    if (sum > best) [best, sp] = [sum, s];
  }
  if (!sp) return [];

  // good places in every strip
  const bestNear = (i, y0, y1, s0, s1) => {
    let top = { f: 0 };
    for (let s = s0; s <= s1; s += 0.2)
      for (let y = y0; y <= y1; y += 0.5) {
        const f = fit(strips[i].p, y, s);
        if (f > top.f) top = { f, y, s };
      }
    return top;
  };
  const seeds = [];
  strips.forEach(({ p }, i) => {
    for (let y = 2; y < H - 4 * sp; y++) {
      let f = 0;
      for (const s of [sp * 0.88, sp * 0.94, sp, sp * 1.06, sp * 1.12]) f = Math.max(f, fit(p, y, s));
      if (f > 0.6) seeds.push({ i, y, f });
    }
  });
  seeds.sort((a, b) => b.f - a.f);

  // follow each one to both sides
  const staves = [];
  const taken = (x, y) =>
    staves.some((st) => x > st.pts[0][0] - step * 4 && x < st.pts.at(-1)[0] + step * 4 && Math.abs(smoothAt(st.pts, x, step * 4) - y) < sp * 4.6);
  for (const seed of seeds) {
    if (taken(strips[seed.i].x, seed.y)) continue;
    const first = bestNear(seed.i, seed.y - 1.5, seed.y + 1.5, sp * 0.82, sp * 1.2);
    const pts = [[strips[seed.i].x, first.y, first.s]];
    for (const dir of [1, -1]) {
      let missed = 0;
      for (let i = seed.i + dir; i >= 0 && i < strips.length && missed < 7; i += dir) {
        const { x } = strips[i];
        const ends = dir > 0 ? pts.slice(-8) : pts.slice(0, 8);
        const last = dir > 0 ? pts.at(-1) : pts[0];
        let y = last[1] + (x - last[0]) * tilt;
        if (ends.length >= 5) y = (smoothAt(ends, x, Infinity) * 2 + y) / 3;
        const s = ends.reduce((a, q) => a + q[2], 0) / ends.length;
        const room = 1.5 + missed;
        const hit = bestNear(i, y - room, y + room, s * 0.95, s * 1.05);
        if (hit.f > 0.42) {
          pts[dir > 0 ? "push" : "unshift"]([x, hit.y, hit.s]);
          missed = 0;
        } else missed++;
      }
    }
    // on faint rows the five lines may be off by one or two: take the darkest five
    const dark = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map((k) =>
      pts.reduce((n, [x, y, s]) => {
        const p = strips[Math.round((x - half) / step)].p;
        return n + Math.max(at(p, y + k * s - 1), at(p, y + k * s), at(p, y + k * s + 1));
      }, 0)
    );
    let shift = 0;
    const five = (k) => dark.slice(k + 3, k + 8).reduce((n, v) => n + v, 0);
    for (let k = -3; k <= 3; k++) if (five(k) > five(shift) * 1.05) shift = k;
    for (const q of pts) q[1] += shift * q[2];
    if (shift && taken(strips[seed.i].x, seed.y + shift * first.s)) continue;
    if (pts.length >= 10 && pts.at(-1)[0] - pts[0][0] > W * 0.2) staves.push({ pts });
  }
  // print showing through from the back of the page is much fainter
  for (const st of staves) {
    const v = [];
    for (const [x, y, s] of st.pts)
      for (let k = 0; k < 5; k++) {
        const i = Math.round(y + k * s) * W + x;
        let g = 255;
        for (let d = -1; d <= 1; d++) g = Math.min(g, gray[i + d * W] ?? 255);
        const paper = Math.max(gray[i - Math.round(s / 2) * W] ?? 0, gray[i + Math.round(s / 2) * W] ?? 0);
        v.push(1 - g / (paper || 1));
      }
    st.depth = v.sort((a, b) => a - b)[v.length >> 1];
  }
  const depths = staves.map((s) => s.depth).sort((a, b) => a - b);
  const usual = depths[depths.length >> 1];
  return staves
    .filter((s) => s.depth > usual * 0.4)
    .sort((a, b) => smoothAt(a.pts, W / 2, W) - smoothAt(b.pts, W / 2, W));
};

const flatten = (canvas) => {
  const img = binarize(canvas);
  const { W, H } = img;
  const staves = traceStaves(img);
  if (!staves.length) return straighten(canvas);

  // every 8 px: where the first and last line of each staff are
  const cols = Math.ceil(W / 8) + 1;
  for (const st of staves) {
    const tops = st.pts;
    const spaces = st.pts.map(([x, , s]) => [x, s]);
    st.top = new Float32Array(cols);
    st.low = new Float32Array(cols);
    for (let c = 0; c < cols; c++) {
      const x = c * 8;
      st.top[c] = smoothAt(tops, x, W / 14);
      st.low[c] = st.top[c] + 4 * smoothAt(spaces, x, W / 5);
    }
    st.left = tops[0][0] - W / 64;
    st.right = tops.at(-1)[0] + W / 64;
    const mid = tops.map((p) => p[1]);
    st.mean = mid.reduce((a, v) => a + v, 0) / mid.length;
    // how far from a straight line, once turned
    const slope = (smoothAt(tops, st.right, W) - smoothAt(tops, st.left, W)) / (st.right - st.left);
    const centre = smoothAt(tops, W / 2, W * 2);
    st.slope = slope;
    st.bend = Math.max(...tops.map((p) => Math.abs(p[1] - centre - (p[0] - W / 2) * slope)));
  }
  const slopes = staves.map((s) => s.slope);
  const uneven = (Math.max(...slopes) - Math.min(...slopes)) * W;
  const usualBend = staves.map((s) => s.bend).sort((a, b) => a - b)[staves.length >> 1];
  if (uneven < 5 && usualBend < 2) return straighten(canvas);

  /* ---- where everything goes ---- */
  const sp = staves.map((s) => (s.low[cols >> 1] - s.top[cols >> 1]) / 4).sort((a, b) => a - b)[staves.length >> 1];
  const x0 = Math.max(0, Math.min(...staves.map((s) => s.left)) - sp * 5);
  const x1 = Math.min(W, Math.max(...staves.map((s) => s.right)) + sp * 5);
  const scale = PAGE_W / (x1 - x0);
  const height = (st) => st.low.reduce((a, v, c) => a + v - st.top[c], 0) / cols;
  const above = Math.min(staves[0].mean, sp * 32);
  let y = above * scale;
  staves.forEach((st, j) => {
    const prev = staves[j - 1];
    if (prev) y += Math.max(sp, st.mean - prev.mean - height(prev)) * scale;
    st.outTop = Math.round(y);
    st.outLow = st.outTop + Math.round((height(st) * scale) / 4) * 4;
    y = st.outLow;
  });
  const outH = Math.round(y + Math.min(H - staves.at(-1).mean - height(staves.at(-1)), sp * 14) * scale);

  // height in the photo of a point of the flat page
  const along = (list, x) => {
    const c = Math.max(0, Math.min(cols - 1.001, x / 8));
    const f = Math.floor(c);
    return list[f] + (list[f + 1] - list[f]) * (c - f);
  };
  const anchors = staves.flatMap((st) => [
    { y: st.outTop, list: st.top, gain: clamp(0.55 / st.depth, 1, 3.4) },
    { y: st.outLow, list: st.low, gain: clamp(0.55 / st.depth, 1, 3.4) },
  ]);
  const sourceY = (x, Y, k) => {
    // k: index of the first anchor below Y
    if (k === 0) return along(anchors[0].list, x) - (anchors[0].y - Y) / scale;
    if (k === anchors.length) return along(anchors[k - 1].list, x) + (Y - anchors[k - 1].y) / scale;
    const a = anchors[k - 1];
    const b = anchors[k];
    const ya = along(a.list, x);
    return ya + ((along(b.list, x) - ya) * (Y - a.y)) / (b.y - a.y);
  };

  const src = canvas.getContext("2d").getImageData(0, 0, W, H).data;
  // paper brightness around every point, to even out the shadows
  const G = 32;
  const gw = Math.ceil(W / G) + 1;
  const gh = Math.ceil(H / G) + 1;
  const paper = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      const v = [];
      for (let yy = Math.max(0, gy * G - G); yy < Math.min(H, gy * G + G); yy += 4)
        for (let xx = Math.max(0, gx * G - G); xx < Math.min(W, gx * G + G); xx += 4) {
          const i = (yy * W + xx) * 4;
          v.push(0.3 * src[i] + 0.59 * src[i + 1] + 0.11 * src[i + 2]);
        }
      v.sort((a, b) => a - b);
      paper[gy * gw + gx] = Math.max(60, v[Math.floor(v.length * 0.8)] || 255);
    }

  const draw = (lean) => {
    const [out, ctx] = newCanvas(PAGE_W, outH);
    const data = ctx.getImageData(0, 0, PAGE_W, outH);
    const px = data.data;
    const tone = new Uint8Array(PAGE_W * outH).fill(252);
    let k = 0;
    for (let Y = 0; Y < outH; Y++) {
      while (k < anchors.length && anchors[k].y <= Y) k++;
      // staff lines come out equally dark in every row, blurry or not
      const a = anchors[Math.max(0, k - 1)];
      const b = anchors[Math.min(k, anchors.length - 1)];
      const gain = a.gain + (b.gain - a.gain) * (b.y > a.y ? clamp((Y - a.y) / (b.y - a.y), 0, 1) : 0);
      for (let X = 0; X < PAGE_W; X++) {
        const x = x0 + (X + lean(X, Y)) / scale;
        const yy = sourceY(x, Y, k);
        if (x < 0 || yy < 0 || x >= W - 1 || yy >= H - 1) continue;
        const fx = Math.floor(x);
        const fy = Math.floor(yy);
        const ax = x - fx;
        const ay = yy - fy;
        const i = (fy * W + fx) * 4;
        const g = Math.floor(yy / G) * gw + Math.floor(x / G);
        const tx = (x / G) % 1;
        const ty = (yy / G) % 1;
        const white =
          (paper[g] * (1 - tx) + paper[g + 1] * tx) * (1 - ty) + (paper[g + gw] * (1 - tx) + paper[g + gw + 1] * tx) * ty;
        const o = (Y * PAGE_W + X) * 4;
        let g1 = 0;
        for (let c = 0; c < 3; c++) {
          const v =
            (src[i + c] * (1 - ax) + src[i + 4 + c] * ax) * (1 - ay) +
            (src[i + W * 4 + c] * (1 - ax) + src[i + W * 4 + 4 + c] * ax) * ay;
          px[o + c] = 252 - (252 - (v * 252) / white) * gain;
          g1 += (v * 252) / white / 3;
        }
        tone[o / 4] = Math.min(252, g1);
      }
    }
    ctx.putImageData(data, 0, 0);
    out.tone = tone; // brightness before adding contrast: noteheads are darker than lines
    return out;
  };

  /* ---- how much do barlines and stems lean? ---- */
  const level = draw(() => 0);
  const flat = binarize(level).bin;
  const S = sp * scale;
  const samples = [];
  for (const st of staves) {
    const a = Math.max(0, Math.round(st.outTop - S * 2));
    const b = Math.min(outH - 1, Math.round(st.outLow + S * 2));
    const parts = 6;
    for (let t = 0; t < parts; t++) {
      const from = Math.round((PAGE_W * t) / parts);
      const to = Math.round((PAGE_W * (t + 1)) / parts);
      const pts = [];
      for (let Y = a; Y <= b; Y++) {
        const k = (Y - st.outTop) / S;
        if (k > -0.3 && k < 4.3 && Math.abs(k - Math.round(k)) < 0.22) continue; // staff lines
        for (let X = from; X < to; X++) {
          if (!flat[Y * PAGE_W + X]) continue;
          const s = X;
          while (X < to && flat[Y * PAGE_W + X]) X++;
          if (X - s <= S * 0.45) pts.push((s + X - 1) / 2, Y - (a + b) / 2);
        }
      }
      if (pts.length < S * 8) continue;
      const cols = new Float32Array(to - from + 200);
      const scores = [];
      for (let l = -0.16; l <= 0.1601; l += 0.005) {
        cols.fill(0);
        for (let i = 0; i < pts.length; i += 2) cols[Math.round(pts[i] - from - pts[i + 1] * l) + 100]++;
        scores.push([cols.reduce((n, v) => n + v * v, 0), l]);
      }
      scores.sort((p, q) => q[0] - p[0]);
      const typical = scores[scores.length >> 1][0];
      samples.push({ x: (from + to) / 2 / PAGE_W - 0.5, y: (a + b) / 2 / outH - 0.5, l: scores[0][1], w: scores[0][0] / typical - 1 });
    }
  }
  // lean = a + b·x + c·y, ignoring the parts that disagree with the rest
  let model = [0, 0, 0];
  let used = samples;
  for (let round = 0; round < 5 && used.length >= 4; round++) {
    const M = [0, 1, 2].map(() => [0, 0, 0, 0]);
    for (const s of used) {
      const v = [1, s.x, s.y];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) M[r][c] += s.w * v[r] * v[c];
        M[r][3] += s.w * v[r] * s.l;
      }
    }
    for (let r = 0; r < 3; r++) M[r][r] += 0.02; // few samples: stay close to zero
    for (let r = 0; r < 3; r++) {
      const p = M[r][r];
      for (let c = r; c < 4; c++) M[r][c] /= p;
      for (let q = 0; q < 3; q++) if (q !== r) {
        const f = M[q][r];
        for (let c = r; c < 4; c++) M[q][c] -= f * M[r][c];
      }
    }
    model = M.map((r) => r[3]);
    const off = (s) => Math.abs(model[0] + model[1] * s.x + model[2] * s.y - s.l);
    const errors = samples.map(off).sort((p, q) => p - q);
    const limit = Math.max(0.012, errors[errors.length >> 1] * 2);
    used = samples.filter((s) => off(s) <= limit);
  }
  const [a, b, c] = model;
  const out = draw((X, Y) => {
    const v = Y / outH - 0.5;
    return (a * v + b * (X / PAGE_W - 0.5) * v + (c * v * v) / 2) * outH;
  });
  const across = (x) => clamp(Math.round((x - x0) * scale), 1, PAGE_W - 2);
  out.staves = staves.map((st) => ({ top: st.outTop, bottom: st.outLow, left: across(st.left), right: across(st.right) }));
  return out;
};
