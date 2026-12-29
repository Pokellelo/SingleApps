// Sheet Helper — reads the notes of a page, so they can be played.
//
// readSymbols(canvas) looks at the pixels: noteheads, stems, beams, rests,
// accidentals and clefs of every staff. It runs once per page.
// readMusic(rows, staves) turns those symbols into pitches and times for the
// measures of a page, following the barlines the user sees (and can correct).
//
// "sp" is the distance between two staff lines; every size is relative to it.
// "step" counts lines and spaces upwards from the bottom line of the staff (0).

const readSymbols = (canvas) => {
  const img = binarize(canvas);
  const { bin, W, H } = img;
  const staves = findStaves(img, canvas.staves);
  if (!staves.length) return [];

  // Heads and beams are darker than lines. In a photo that tells them apart from
  // blurred crossings of lines and stems; print is black everywhere.
  let heavy = bin;
  if (canvas.tone) {
    heavy = new Uint8Array(W * H);
    const { tone } = canvas;
    staves.forEach((st, i) => {
      const seen = [];
      for (let y = Math.round(st.top); y < st.bottom; y++) for (let x = Math.round(st.left + st.sp * 5); x < st.right - st.sp; x += 3) seen.push(tone[y * W + x]);
      seen.sort((a, b) => a - b);
      st.full = 252 - seen[Math.floor(seen.length * 0.015)]; // as dark as notes get here
      const limit = 252 - st.full * 0.55;
      const from = i ? Math.round((staves[i - 1].bottom + st.top) / 2) : 0;
      const to = staves[i + 1] ? Math.round((st.bottom + staves[i + 1].top) / 2) : H;
      for (let k = from * W; k < to * W; k++) heavy[k] = tone[k] < limit ? 1 : 0;
    });
  }
  const black = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? heavy[Math.round(y) * W + Math.round(x)] : 0);

  /* ---- a copy of the page without staff lines (2 = erased line) ---- */
  const clean = bin.slice();
  const lineRuns = [];
  for (const st of staves)
    for (const ly of st.ys)
      for (let x = st.left; x <= st.right; x += 7) {
        const y = Math.floor(ly);
        if (!bin[y * W + x]) continue;
        let a = y;
        let b = y;
        while (bin[(a - 1) * W + x]) a--;
        while (bin[(b + 1) * W + x]) b++;
        lineRuns.push(b - a + 1);
      }
  lineRuns.sort((a, b) => a - b);
  const thick = lineRuns[lineRuns.length >> 1] || 2;
  for (const st of staves)
    for (const ly of st.ys)
      for (let x = Math.max(0, st.left - 3); x <= Math.min(W - 1, st.right + 3); x++) {
        let y = Math.floor(ly);
        if (!bin[y * W + x]) y = bin[(y - 1) * W + x] ? y - 1 : bin[(y + 1) * W + x] ? y + 1 : -1;
        if (y < 0) continue;
        let a = y;
        let b = y;
        while (a > 0 && bin[(a - 1) * W + x]) a--;
        while (b < H - 1 && bin[(b + 1) * W + x]) b++;
        if (b - a + 1 <= thick + 1) for (y = a; y <= b; y++) clean[y * W + x] = 2;
      }

  /* ---- connected shapes, joined across erased lines ---- */
  const label = new Int32Array(W * H);
  const shapes = [null];
  const stack = [];
  const top0 = Math.max(0, Math.floor(staves[0].top - staves[0].sp * 8));
  const end0 = Math.min(H, Math.ceil(staves.at(-1).bottom + staves[0].sp * 8));
  for (let i = top0 * W; i < end0 * W; i++) {
    if (clean[i] !== 1 || label[i]) continue;
    const id = shapes.length;
    const s = { id, x0: W, x1: 0, y0: H, y1: 0, n: 0 };
    label[i] = id;
    stack.push(i);
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = (p - x) / W;
      s.n++;
      if (x < s.x0) s.x0 = x;
      if (x > s.x1) s.x1 = x;
      if (y < s.y0) s.y0 = y;
      if (y > s.y1) s.y1 = y;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          let q = p + dy * W + dx;
          if (nx < 0 || nx >= W || q < 0 || q >= W * H) continue;
          if (dy) while (clean[q] === 2 && q + dy * W >= 0 && q + dy * W < W * H) q += dy * W;
          if (clean[q] === 1 && !label[q]) {
            label[q] = id;
            stack.push(q);
          }
        }
    }
    s.w = s.x1 - s.x0 + 1;
    s.h = s.y1 - s.y0 + 1;
    s.cx = (s.x0 + s.x1) / 2;
    s.cy = (s.y0 + s.y1) / 2;
    shapes.push(s);
  }
  shapes.shift();

  const dark = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? bin[Math.round(y) * W + Math.round(x)] : 0);
  const ink = (x, y) => (x >= 0 && y >= 0 && x < W && y < H && clean[Math.round(y) * W + Math.round(x)] === 1 ? 1 : 0);

  // every shape and note belongs to the staff it is closest to
  staves.forEach((st, i) => {
    const up = staves[i - 1];
    const down = staves[i + 1];
    st.from = Math.max(0, up ? (up.bottom + st.top) / 2 : 0, st.top - st.sp * 6);
    st.to = Math.min(H - 1, down ? (down.top + st.bottom) / 2 : H - 1, st.bottom + st.sp * 6);
  });

  return staves.map((st) => {
    const { sp } = st;
    const yOf = (step) => {
      const k = 4 - step / 2; // position among the five lines
      if (k <= 0) return st.ys[0] + k * sp;
      if (k >= 4) return st.ys[4] + (k - 4) * sp;
      const f = Math.floor(k);
      return st.ys[f] + (st.ys[f + 1] - st.ys[f]) * (k - f);
    };
    const stepOf = (y) => Math.round((st.bottom - y) / (sp / 2));

    /* ---- noteheads: a dark, slightly tilted oval ---- */
    const oval = (rx, ry) => {
      const pts = [];
      const c = Math.cos(-0.35);
      const s = Math.sin(-0.35);
      for (let y = -Math.ceil(sp); y <= sp; y++)
        for (let x = -Math.ceil(sp); x <= sp; x++)
          if (((x * c + y * s) / (rx * sp)) ** 2 + ((y * c - x * s) / (ry * sp)) ** 2 <= 1) pts.push([x, y]);
      return pts;
    };
    const body = oval(0.6, 0.42);
    const share = (pts, cx, cy, test) => {
      let n = 0;
      for (const [x, y] of pts) n += test(cx + x, cy + y);
      return n / pts.length;
    };
    const area = (x0, x1, y0, y1, test = ink) => {
      let n = 0;
      let all = 0;
      for (let y = Math.round(y0); y <= y1; y++)
        for (let x = Math.round(x0); x <= x1; x++) {
          n += test(x, y);
          all++;
        }
      return all ? n / all : 0;
    };

    // the vertical stroke attached to a head: right side going up or left side going down
    const stemOf = (cx, cy) => {
      let best = null;
      for (const dir of [-1, 1]) {
        for (let d = 0.3 * sp; d <= 0.95 * sp; d++) {
          let x = Math.round(cx - dir * d);
          let y = Math.round(cy + dir * sp * 0.35);
          let miss = 0;
          while (y > 0 && y < H - 1 && miss < 2) {
            // in photos it may lean a little
            if (canvas.tone && !dark(x, y) && Math.abs(y - cy) > sp) x += dark(x - 1, y) ? -1 : dark(x + 1, y) ? 1 : 0;
            miss = dark(x, y) ? 0 : miss + 1;
            y += dir;
          }
          const len = Math.abs(y - dir * miss - cy);
          if (len >= sp * 2.1 && (!best || len > best.len)) best = { x, end: y - dir * (miss + 1), dir, len };
        }
      }
      return best;
    };

    // thick barlines look like stacks of heads
    const thickBar = new Uint8Array(W);
    let barRun = 0;
    for (let x = st.left; x <= Math.min(W - 1, st.right + 3); x++) {
      barRun = area(x, x, st.top, st.bottom, dark) > 0.95 ? barRun + 1 : 0;
      if (barRun > sp * (canvas.tone ? 0.55 : 0.3)) thickBar.fill(1, Math.max(0, Math.round(x - sp * 1.1)), Math.round(x + sp * 0.7));
    }

    const beside = canvas.tone ? black : ink;
    const maxStep = stepOf(st.from);
    const minStep = stepOf(st.to);
    let found = [];

    // In a photo a small hole is just a lighter spot, so heads are weighed in shades
    // of grey: dark rim, clear sides, and a core that is lighter if it's hollow.
    const shade = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? (252 - canvas.tone[Math.round(y) * W + Math.round(x)]) / st.full : 0);
    const weigh = () => {
      const inner = new Set(oval(0.42, 0.24).map(String));
      const rim = oval(0.62, 0.45).filter((p) => !inner.has(String(p)));
      const core = oval(0.32, 0.14);
      for (let step = minStep; step <= maxStep; step++) {
        const cy = Math.round(yOf(step));
        if (cy < sp || cy > H - sp) continue;
        for (let x = Math.round(st.left + sp * 4.4); x < st.right - sp; x++) {
          if (thickBar[x]) continue;
          let depth = 0;
          let y = cy;
          for (const dy of [0, -1, 1]) {
            const d = share(rim, x, cy + dy, shade);
            if (d > depth) [depth, y] = [d, cy + dy];
          }
          if (depth < 0.48) continue;
          const sides = Math.max(
            area(x - sp * 1.15, x - sp * 0.9, y - sp * 0.25, y + sp * 0.25, shade),
            area(x + sp * 0.9, x + sp * 1.15, y - sp * 0.25, y + sp * 0.25, shade)
          );
          const ends = Math.max(
            area(x - sp * 0.3, x + sp * 0.3, y - sp * 0.8, y - sp * 0.65, shade),
            area(x - sp * 0.3, x + sp * 0.3, y + sp * 0.65, y + sp * 0.8, shade)
          );
          const score = depth - sides * 0.4 - ends * 0.3;
          const light = share(core, x, y, shade) / depth;
          const hollow = light < 0.98;
          if (score > (hollow ? 0.41 : 0.46)) found.push({ x, y, step, score, light, kind: hollow ? "half" : "full" });
        }
      }
    };
    if (canvas.tone) weigh();

    for (let step = minStep; step <= maxStep && !canvas.tone; step++) {
      const cy = Math.round(yOf(step));
      if (cy < sp || cy > H - sp) continue;
      for (let x = Math.round(st.left + sp * 3.3); x < st.right; x++) {
        if (thickBar[x] || !heavy[cy * W + x] || !black(x - sp * 0.4, cy) || !black(x + sp * 0.4, cy)) continue;
        let score = 0;
        let at = cy;
        for (const dy of [0, -1, 1]) {
          const s = share(body, x, cy + dy, black);
          if (s > score) [score, at] = [s, cy + dy];
        }
        if (score < 0.88) continue;
        // beams go on to both sides, heads don't
        const l = area(x - sp * 1.1, x - sp * 0.85, at - sp * 0.3, at + sp * 0.3, beside);
        const r = area(x + sp * 0.85, x + sp * 1.1, at - sp * 0.3, at + sp * 0.3, beside);
        if (Math.min(l, r) > 0.35 || l + r > 1.25) continue;
        found.push({ x, y: at, step, score: score - (l + r) * 0.1, kind: "full" });
      }
    }

    /* ---- hollow heads: a small white hole with a dark rim ---- */
    const seen = new Set();
    const holes = [];
    for (let y = Math.round(st.from); y < st.to && !canvas.tone; y++)
      for (let x = Math.round(st.left + sp * 3.3); x < st.right; x++) {
        const p = y * W + x;
        if (heavy[p] || !heavy[p - 1] || seen.has(p)) continue;
        const h = { x0: x, x1: x, y0: y, y1: y, n: 0 };
        const todo = [p];
        const mine = [p];
        seen.add(p);
        while (todo.length && h.n < sp * sp * 1.2) {
          const q = todo.pop();
          const qx = q % W;
          const qy = (q - qx) / W;
          h.n++;
          h.x0 = Math.min(h.x0, qx);
          h.x1 = Math.max(h.x1, qx);
          h.y0 = Math.min(h.y0, qy);
          h.y1 = Math.max(h.y1, qy);
          for (const n of [q - 1, q + 1, q - W, q + W])
            if (n >= 0 && n < W * H && !heavy[n] && !seen.has(n)) {
              seen.add(n);
              mine.push(n);
              todo.push(n);
            }
        }
        if (todo.length || h.n < sp * sp * 0.04 || h.x1 - h.x0 > sp * 1.4 || h.y1 - h.y0 > sp) continue;
        holes.push(h);
      }
    // a line through the head cuts its hole in two
    for (const a of holes)
      for (const b of holes)
        if (a !== b && !a.gone && !b.gone && b.y0 > a.y1 && b.y0 - a.y1 <= thick + 3 && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > -sp * 0.2) {
          const u = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: a.y0, y1: b.y1, n: a.n + b.n };
          if (u.y1 - u.y0 < sp && u.x1 - u.x0 < sp * 1.4) {
            Object.assign(a, u);
            b.gone = true;
          }
        }
    for (const h of holes) {
      if (h.gone) continue;
      const cx = (h.x0 + h.x1) / 2;
      const cy = (h.y0 + h.y1) / 2;
      if (thickBar[Math.round(cx)]) continue;
      const step = stepOf(cy);
      if (Math.abs(yOf(step) - cy) > sp * 0.24) continue;
      const stem = stemOf(cx, cy);
      // outer size, measured above and below a possible ledger line
      const reach = (dx) => {
        let far = 0;
        for (let d = 0; d < sp * 1.6 && d - far < sp * 0.65; d++) {
          const x = Math.round(cx + dx * d);
          if (area(x, x, cy - sp * 0.4, cy - sp * 0.2) > 0.6 || area(x, x, cy + sp * 0.2, cy + sp * 0.4) > 0.6) far = d;
        }
        return far / sp;
      };
      const w = reach(-1) + reach(1);
      const rim = share(oval(0.62, 0.48), cx, cy, dark);
      const hole = h.n / (sp * sp);
      if (rim < 0.35 || w < 0.95 || w > 2.7 || hole > 0.75) continue;
      // nothing but a stem or a line may touch the head from above and below
      const over = area(cx - sp * 0.3, cx + sp * 0.3, cy - sp * 0.95, cy - sp * 0.7);
      const under = area(cx - sp * 0.3, cx + sp * 0.3, cy + sp * 0.7, cy + sp * 0.95);
      if (stem) {
        // a stem is a thin line all along; the numbers of a time signature aren't
        const thin = [0.5, 0.7, 0.9].every((f) => {
          const y = Math.round(cy + (stem.end - cy) * f);
          let a = stem.x;
          let b = stem.x;
          while (dark(a - 1, y) && !(clean[y * W + a - 1] === 2)) a--;
          while (dark(b + 1, y) && !(clean[y * W + b + 1] === 2)) b++;
          return b - a < sp * 0.45;
        });
        if (!thin) continue;
        // accidentals have a narrow, upright hole
        if (w > 1.75 || h.x1 - h.x0 < sp * 0.55 || h.x1 - h.x0 < (h.y1 - h.y0) * 0.9) continue;
        found.push({ x: Math.round(cx), y: cy, step, score: 0.9, kind: "half" });
      } else {
        // a whole note stands alone; clefs, accidentals and letters have holes too
        let id = 0;
        for (let d = 0; d < sp * 1.2 && !id; d++) id = label[Math.round(cy) * W + Math.round(cx + d)];
        const s = shapes[id - 1];
        if (!s || w < 1.35 || s.w < sp * 1.35 || s.w > sp * 3 || over > 0.75 || under > 0.75) continue;
        // outside the staff a note needs its ledger line, letters don't have one
        if (step > 9 || step < -1) {
          const y = Math.round(yOf(step - (step % 2)));
          const line = [-1, 1].every((d) => area(cx + d * sp * 1.12, cx + d * sp * 1.12 + 1, y - 2, y + 2, dark) > 0.1);
          if (!line) continue;
        }
        found.push({ x: Math.round(cx), y: cy, step, score: 0.85, kind: "whole", s });
      }
    }
    // a tall shape is only a chord of whole notes if it has a head for every part of it
    found = found.filter(
      (f) => f.kind !== "whole" || f.s.h < sp * 1.5 || found.filter((o) => o.s === f.s).length >= (f.s.h / sp) * 0.6
    );

    // keep the best of the overlapping candidates
    found.sort((a, b) => b.score - a.score);
    const heads = [];
    for (const f of found) {
      if (heads.some((h) => Math.abs(h.x - f.x) < sp * 0.95 && Math.abs(h.step - f.step) <= 1)) continue;
      if (f.kind !== "whole") {
        f.stem = stemOf(f.x, f.y);
        // no stem: a whole note, unless it's the C of a time signature
        const opening = st.top < staves[0].top + sp * 25 && f.x < st.left + sp * 8;
        if (!f.stem && f.light < 0.7 && f.score > (f.light < 0.55 ? 0.42 : 0.58) && f.step > -3 && f.step < 10 && !opening) f.kind = "whole";
        else if (!f.stem) continue;
      }
      heads.push(f);
    }
    // between two beams and beside a stem there are light spots that aren't whole notes
    if (canvas.tone)
      for (let i = heads.length - 1; i >= 0; i--) {
        const h = heads[i];
        const double = (o, k) => k < i && o.kind === "whole" && Math.abs(o.x - h.x) < sp * 2 && Math.abs(o.step - h.step) <= 1;
        if (h.kind === "whole" && heads.some((o, k) => double(o, k) || (o.stem && Math.abs(o.stem.x - h.x) < sp * 2.2))) heads.splice(i, 1);
      }
    // the numbers of a time signature fill the staff, or exactly half of it
    const near = (a, b) => Math.abs(a - b) < sp * 0.4;
    const digits = shapes.filter(
      (s) =>
        s.w > sp * 1.1 &&
        s.w < sp * 2.6 &&
        (!canvas.tone || s.x0 < st.left + sp * 10) &&
        s.n / (s.w * s.h) > 0.36 &&
        ((near(s.y0, st.top) && (near(s.y1, st.bottom) || near(s.y1, st.ys[2]))) || (near(s.y0, st.ys[2]) && near(s.y1, st.bottom)))
    );
    for (let i = heads.length - 1; i >= 0; i--) {
      const h = heads[i];
      if (h.kind !== "full" && digits.some((s) => h.x > s.x0 && h.x < s.x1 && h.y > s.y0 && h.y < s.y1)) heads.splice(i, 1);
    }
    // rests and accidentals are too short to be a note with its stem
    for (let i = heads.length - 1; i >= 0; i--) {
      const h = heads[i];
      if (h.kind === "whole") continue;
      const s = shapes[label[Math.round(h.y) * W + h.x] - 1];
      if (s && s.h < sp * 3.1 && s.w < sp * 1.6) heads.splice(i, 1);
    }
    // a stem has heads at one end only: at the other one it's the corner of a beam
    const beamlike = (h) => Math.max(area(h.x + sp * 0.9, h.x + sp * 1.9, h.y - sp * 0.3, h.y + sp * 0.3, black), area(h.x - sp * 1.9, h.x - sp * 0.9, h.y - sp * 0.3, h.y + sp * 0.3, black));
    if (canvas.tone) for (const a of [...heads])
      for (const b of [...heads]) {
        if (!a.stem || !b.stem || a.stem.dir === b.stem.dir || Math.abs(a.stem.x - b.stem.x) > sp * 0.4) continue;
        if (!heads.includes(a) || !heads.includes(b) || (b.y - a.y) * a.stem.dir < sp || Math.abs(a.stem.end - b.y) > sp * 1.2) continue;
        const [ba, bb] = [beamlike(a), beamlike(b)];
        const out = Math.abs(ba - bb) > 0.15 && !(canvas.tone && Math.abs(a.score - b.score) > 0.1) ? (ba > bb ? a : b) : a.score < b.score ? a : b;
        heads.splice(heads.indexOf(out), 1);
      }
    // hollow and filled heads never share a stem
    for (let i = heads.length - 1; i >= 0; i--)
      if (
        heads[i].kind === "half" &&
        heads.some(
          ({ kind, stem, y }) =>
            kind === "full" &&
            (Math.abs(stem.x - heads[i].stem.x) < sp * 0.3 ||
              (Math.abs(stem.x - heads[i].x) < sp && (heads[i].y - y) * stem.dir > 0 && (stem.end - heads[i].y) * stem.dir > 0))
        )
      )
        heads.splice(i, 1);
    // in a chord with neighbouring notes, one head sits on the other side of the stem
    for (const f of found) {
      if (f.kind === "whole" || f.stem) continue;
      if (heads.some((h) => Math.abs(h.x - f.x) < sp * 0.95 && Math.abs(h.step - f.step) <= 1)) continue;
      const mate = heads.find(
        (h) => h.stem && h.kind === f.kind && Math.abs(h.step - f.step) === 1 && Math.abs(h.x - f.x) < sp * 1.6 && Math.abs(h.x - f.x) > sp * 1.05 && (h.stem.x - h.x) * (h.stem.x - f.x) < 0
      );
      if (mate) heads.push({ ...f, stem: mate.stem, chordX: mate.x, mate });
    }

    /* ---- the other shapes ---- */
    const rests = [];
    const marks = [];
    const clefs = [];
    const dots = [];
    const headAt = (s, m = 0, kind) =>
      heads.some((h) => (!kind || h.kind === kind) && h.x > s.x0 - sp * m && h.x < s.x1 + sp * m && h.y > s.y0 - sp * m && h.y < s.y1 + sp * m);
    // a natural is empty at the upper right and the lower left
    const natural = ([tl, tr, bl, br]) => (canvas.tone ? tr + bl < (tl + br) * 0.55 : tr < 0.1 && bl < 0.1);
    for (const s of shapes) {
      if (s.cy < st.from || s.cy > st.to || s.x1 < st.left + sp || s.x0 > st.right) continue;
      const w = s.w / sp;
      const h = s.h / sp;
      const fill = s.n / (s.w * s.h);
      const inside = s.cy > st.top - sp * 0.5 && s.cy < st.bottom + sp * 0.5;
      if (w > 0.25 && w < 0.65 && h > 0.25 && h < 0.65 && fill > 0.6) {
        dots.push(s);
        continue;
      }
      // the first clef may hide a false head, any other clef has none
      const free = s.x0 < st.left + sp * 3 || (!canvas.tone && !headAt(s, 0, "full")); // blurry notes can look like clefs
      if (free && h > 4.3 && h < 9 && w > 1.5 && w < 3.4 && s.y1 > st.bottom - sp * 0.5) {
        clefs.push({ x: s.cx, x0: s.x0, x1: s.x1, type: "G" });
        continue;
      }
      const clefDot = (d) => d.w < sp * 0.65 && d.h < sp * 0.65 && d.n > 4 && d.cx > s.x1 - sp * 0.3 && d.cx < s.x1 + sp && d.cy > s.y0 && d.cy < s.y1;
      if (free && h > 2 && h < 3.8 && w > 1.4 && w < 3.1 && s.y0 < st.top + sp && s.y1 < st.bottom && s.y0 > st.top - sp && shapes.some(clefDot)) {
        clefs.push({ x: s.cx, x0: s.x0, x1: s.x1, type: "F" });
        continue;
      }
      if (headAt(s) || s.x1 < st.left + sp * 3.3) continue;
      if (canvas.tone && area(s.x0, s.x1, s.y0, s.y1, black) < (h < 0.8 ? 0.6 : 0.2)) continue; // scraps of lines
      if (inside && w > 0.9 && w < 1.8 && h > 0.3 && h < 0.8 && fill > 0.75) {
        rests.push({ x: s.cx, len: s.cy < st.ys[1] + sp * 0.45 ? 0 : 2 }); // 0 = the whole measure
        continue;
      }
      if (h < 1.4 || h > 4 || w < 0.45 || w > 1.7) continue;
      // columns: how much of the height is drawn
      const col = [];
      for (let x = s.x0; x <= s.x1; x++) {
        let n = 0;
        for (let y = s.y0; y <= s.y1; y++) if (label[y * W + x] === s.id || (bin[y * W + x] && clean[y * W + x] === 2)) n++;
        col.push(n / s.h);
      }
      const third = Math.max(1, Math.round(s.w / 3));
      const lmax = Math.max(...col.slice(0, third + 1));
      const rmax = Math.max(...col.slice(-third - 1));
      const corner = (left, top) =>
        area(
          left ? s.x0 : s.x1 - s.w * 0.34,
          left ? s.x0 + s.w * 0.34 : s.x1,
          top ? s.y0 : s.y1 - s.h * 0.2,
          top ? s.y0 + s.h * 0.2 : s.y1
        );
      const shape = { x: s.cx, x0: s.x0, x1: s.x1, y: s.cy, s, lmax, rmax, w, h, fill };
      shape.c = [corner(true, true), corner(false, true), corner(true, false), corner(false, false)];
      if (h > 1.9 && h < 3.4 && w < 1.35) {
        const [, tr, bl] = shape.c;
        if (lmax > 0.72 && rmax < 0.65 && tr < 0.2 && w > 0.5) {
          marks.push({ ...shape, type: -1, step: stepOf(s.y1 - sp * 0.6) });
          continue;
        }
        const middle = Math.min(...col.slice(Math.floor(s.w * 0.35), Math.ceil(s.w * 0.65)));
        if (h > 2.3 && lmax > 0.6 && rmax > 0.6 && middle < Math.min(lmax, rmax) - 0.08) {
          marks.push({ ...shape, type: natural(shape.c) ? 0 : 1, step: stepOf(s.cy) });
          continue;
        }
      }
      if (w < 0.6) continue;
      // with two voices rests move out of the staff, where letters are too
      if (!inside && (lmax > 0.62 || rmax > 0.6 || fill > 0.5 || h > 3 || w > 1.45 || shape.c[0] < 0.1)) continue;
      // hooked rests have a blob at the upper left; the quarter rest is a tall zigzag
      if (h < 2.2 && w > 1.4 && (!canvas.tone || s.x0 < st.left + sp * 10)) continue; // the C of a time signature
      if (canvas.tone) {
        if (heads.some((o) => o.stem && o.stem.x > s.x0 - 3 && o.stem.x < s.x1 + 3 && Math.min(o.y, o.stem.end) < s.y1 && Math.max(o.y, o.stem.end) > s.y0)) continue; // part of a note
        // a blurry accidental: right before a note, at the same height
        const step = stepOf(s.cy);
        if (h > 2.2 && w > 0.7 && heads.some((o) => o.x - s.x1 > sp * 0.4 && o.x - s.x1 < sp * 1.6 && Math.abs(o.step - step) <= 1)) {
          marks.push({ ...shape, type: natural(shape.c) ? 0 : 1, step });
          continue;
        }
      }
      if (h < 2.2) rests.push({ x: s.cx, len: 0.5, shape });
      else if (h > 2.4 && h < 3.4) rests.push({ x: s.cx, len: fill > 0.42 ? 1 : 0.25, shape });
      else if (h >= 3.4) rests.push({ x: s.cx, len: 0.125, shape });
    }
    /* ---- length: beams or flags at the end of the stem ---- */
    // blurry staff lines may be dark enough to look like beams
    const lineRows = new Map();
    if (canvas.tone)
      for (const ly of st.ys) {
        const runs = [];
        for (let x = Math.round(st.left + sp * 5); x < st.right - sp; x += 5) {
          let a = Math.floor(ly);
          let b = a;
          if (black(x, a)) {
            while (black(x, a - 1)) a--;
            while (black(x, b + 1)) b++;
          }
          runs.push(black(x, a) ? b - a + 1 : 0);
        }
        lineRows.set(Math.floor(ly), runs.sort((a, b) => a - b)[runs.length >> 1]);
      }
    const accidental = new Set(marks.map((m) => m.s.id)); // they stand beside the stem
    for (const h of heads) {
      if (h.kind === "whole") h.len = 4;
      else if (h.kind === "half") h.len = 2;
      else {
        const { x, end, dir } = h.stem;
        const thinnest = (y0, y1) => {
          for (const [y, size] of lineRows) if (y >= Math.min(y0, y1) - 1 && y <= Math.max(y0, y1) + 1) return Math.max(sp * 0.3, size + 1.5);
          return sp * 0.25 + (canvas.tone ? 0 : sp * 0.05);
        };
        const mates = heads.filter((o) => o.stem && Math.abs(o.stem.x - x) < sp * 0.3 && Math.abs(o.stem.end - end) < sp);
        const near = Math.min(...mates.map((o) => Math.abs(o.y - end))) - sp * 0.65;
        const count = (side, off) => {
          const cx = Math.round(x + side * sp * off);
          let n = 0;
          let run = 0;
          const stop = Math.min(near, sp * 3.2);
          for (let d = -sp * 0.35; d <= stop + 1; d++) {
            const y = Math.round(end - dir * d);
            if (d <= stop && black(cx, y) && !accidental.has(label[y * W + cx])) run++;
            else {
              if (run >= thinnest(y + dir, y + dir * run)) n += Math.max(1, Math.round((run / sp + 0.25) / 0.75));
              run = 0;
            }
          }
          return n;
        };
        let beams = Math.max(
          Math.min(count(-1, 0.35), count(-1, 0.55)),
          Math.min(count(1, 0.35), count(1, 0.55))
        );
        // flags are curved: one of the two places may miss a hook
        if (!count(-1, 0.35)) beams = Math.max(count(1, 0.3), count(1, 0.45), count(1, 0.6));
        if (canvas.tone && !count(-1, 0.35) && !heads.some((o) => o.stem && o.stem.dir === dir && o.x > h.x + sp && o.x < h.x + sp * 9 && black((x + o.stem.x) / 2, (end + o.stem.end) / 2)))
          beams = Math.min(beams, 1); // a single blurry flag looks like two
        h.len = 1 / 2 ** Math.min(beams, canvas.tone ? 2 : 4);
      }
    }

    // in photos a dot is a dark spot in the space beside the head
    const spot = (h) => {
      const y = yOf(h.step % 2 ? h.step : h.step + 1);
      const r = sp * 0.14;
      for (let d = sp * 1.1; d < sp * 2.3; d++) {
        const x = h.x + d;
        const around = Math.max(...[-0.5, 0.5].map((k) => area(x + sp * k - r, x + sp * k + r, y - r, y + r, shade)));
        const inner = area(x - r, x + r, y - r, y + r, shade);
        const tall = Math.max(...[-0.8, 0.8].map((k) => Math.min(area(x - r, x + r, y + sp * k - r, y + sp * k + r, shade), 1)));
        if (inner - around > 0.2 && inner - tall > 0.08) return true;
      }
      return false;
    };
    for (const h of heads)
      h.dot = canvas.tone ? spot(h) : dots.some((d) => d.cx - h.x > sp * 0.8 && d.cx - h.x < sp * 2.5 && Math.abs(d.cy - h.y) < sp * 0.7 && !clefs.some((c) => c.type === "F" && d.cx - c.x1 < sp && d.cx > c.x0));
    for (const r of rests)
      r.dot = dots.some((d) => d.cx - r.x > sp * 0.6 && d.cx - r.x < sp * 1.8 && d.cy > st.ys[1] - sp * 0.2 && d.cy < st.ys[2] + sp * 0.2);

    // heads on both sides of one stem are one chord: the smaller side follows the other
    for (const h of heads) {
      if (!h.stem || h.mate) continue;
      const chord = heads.filter((o) => o.stem && !o.mate && Math.abs(o.stem.x - h.stem.x) < sp * 0.3 && Math.abs(o.y - h.y) < sp * 6);
      const other = chord.filter((o) => (o.x - o.stem.x) * (h.x - h.stem.x) < 0);
      const near = other.find((o) => Math.abs(o.step - h.step) === 1);
      if (near && (other.length > chord.length / 2 || (other.length === chord.length / 2 && near.stem.len > h.stem.len))) {
        h.mate = near;
        h.chordX = near.x;
      }
    }
    for (const h of heads) if (h.mate) h.len = h.mate.len;
    for (let i = heads.length - 1; i >= 0; i--) {
      const h = heads[i];
      if (h.kind !== "full" && clefs.some((c) => h.x > c.x0 && h.x < c.x1)) heads.splice(i, 1);
    }

    /* ---- ties: a thin arc between two heads of the same pitch ---- */
    heads.sort((a, b) => a.x - b.x || a.step - b.step);
    for (const a of heads) {
      const b = heads.find((o) => o.x > a.x + sp && o.step === a.step);
      if (!b || b.x - a.x > sp * 30) continue;
      if (heads.some((o) => o.x > a.x + sp && o.x < b.x - sp && o.stem && a.stem && o.stem.dir === a.stem.dir)) continue;
      // an accidental in between means a new note
      if (marks.some((m) => m.step === b.step && m.x > a.x && m.x < b.x)) continue;
      const x0 = a.x + sp * 0.85;
      const x1 = b.x - sp * 0.85;
      if (x1 - x0 < sp * 0.4) continue;
      for (const side of [-1, 1]) {
        let hit = 0;
        let all = 0;
        for (let x = x0; x <= x1; x += 1) {
          all++;
          for (let d = sp * 0.2; d < sp * 1.7; d++) {
            const y = Math.round(a.y + side * d);
            if (!ink(x, y)) continue;
            let t = 0;
            while (ink(x, y + side * t)) t++;
            if (t <= sp * 0.42) hit++;
            break;
          }
        }
        if (hit / all > 0.6) b.tied = a;
      }
    }

    const drawn = clefs.find((c) => c.x0 < st.left + sp * 3.5);
    const startClef = drawn ? drawn.type : area(st.left + sp, st.left + sp * 3.2, st.bottom + sp * 0.35, st.bottom + sp * 1.3) > 0.06 ? "G" : "F"; // no clear shape: only the treble clef hangs below
    return { ...st, heads, rests, marks, clefs, startClef };
  });
};

/* ================= From symbols to music ================= */

const SCALE = [0, 2, 4, 5, 7, 9, 11]; // C D E F G A B
const SHARPS = [3, 0, 4, 1, 5, 2, 6];
const FLATS = [6, 2, 5, 1, 4, 0, 3];
const CLEF_BASE = { G: 30, F: 18 }; // bottom line, counted in white keys from C0

// A key signature draws its accidentals in a fixed order; anything else isn't one.
// Returns how many (negative for flats), even if one of them was missed.
const keySize = (group, base) => {
  const type = group[0]?.type;
  if (!type || group.some((m) => m.type !== type)) return 0;
  const order = type > 0 ? SHARPS : FLATS;
  const at = group.map((m) => order.indexOf((base + m.step) % 7));
  if (at.some((n, i) => i && n <= at[i - 1])) return 0;
  const size = at.at(-1) + 1;
  return group.length >= size * 0.5 ? size * type : 0;
};
const keyOf = (size) => {
  const order = size > 0 ? SHARPS : FLATS;
  return Object.fromEntries(order.slice(0, Math.abs(size)).map((n) => [n, Math.sign(size)]));
};

// For each row, the notes of each measure:
//   music[r][i] = { total, columns: [{ x, at }], notes: [{ midi, at, dur, tied }] }
// x is a fraction of the page width; times are in quarter notes (see fitMeasures).
const readMusic = (rows, staves, W, H) =>
  rows.map((row) => {
    const own = staves.filter((s) => (s.top + s.bottom) / 2 > row.top * H && (s.top + s.bottom) / 2 < row.bottom * H);
    const measures = row.m.map(() => ({ events: [] }));
    const bars = row.bars.map((x) => x * W);

    // the key signature that starts between two points, read from any of the staves
    const keyBetween = (from, to, bases) => {
      let best = 0;
      own.forEach((st, si) => {
        const { sp } = st;
        // accidentals standing close together
        const groups = [];
        for (const m of [...st.marks].sort((a, b) => a.x - b.x)) {
          const g = groups.at(-1);
          if (g && m.x0 - g.at(-1).x1 < sp * 1.8) g.push(m);
          else groups.push([m]);
        }
        for (const g of groups) {
          if (g[0].x0 < from || g[0].x0 >= to(sp)) continue;
          for (let n = g.length; n > 0; n--) {
            const size = keySize(g.slice(0, n), bases[si]);
            if (!size) continue;
            // one accidental right before its note belongs to the note
            const next = st.heads.find((h) => h.x > g[n - 1].x1);
            if (n === 1 && next && next.x - g[0].x1 < sp * 1.6) break;
            g.slice(0, n).forEach((m) => (m.used = true));
            if (Math.abs(size) > Math.abs(best)) best = size;
            break;
          }
        }
      });
      return best;
    };
    own.forEach((st) => st.marks.forEach((m) => (m.used = false)));
    const startBases = own.map((st) => CLEF_BASE[st.startClef]);
    const left = own.length ? Math.min(...own.map((st) => st.left)) : 0;
    const keys = [keyOf(keyBetween(left, (sp) => Math.max(bars[0] + sp * 3, left + sp * 5), startBases))];
    for (let i = 1; i < row.m.length; i++) {
      const size = keyBetween(bars[i], (sp) => bars[i] + sp * 3.2, startBases);
      keys.push(size ? keyOf(size) : keys[i - 1]);
    }

    own.forEach((st, si) => {
      const { sp } = st;
      let base = startBases[si];
      const place = new Map(); // head → its note

      row.m.forEach((_, i) => {
        const [x0, x1] = [bars[i], bars[i + 1]];
        const key = keys[i];
        const local = {};
        const things = [
          ...st.clefs.filter((c) => c.x0 > st.left + sp * 3.5).map((c) => ({ x: c.x, clef: c.type })),
          ...st.marks.filter((m) => !m.used).map((m) => ({ x: m.x, mark: m })),
          ...st.heads.map((h) => ({ x: h.x, head: h })),
          ...st.rests.map((r) => ({ x: r.x, rest: r })),
        ]
          .filter((t) => t.x > x0 && t.x <= x1)
          .sort((a, b) => a.x - b.x);
        for (const t of things) {
          if (t.clef) {
            base = CLEF_BASE[t.clef];
            for (const k in local) delete local[k];
          } else if (t.mark) {
            // only if a head follows on the same line or space
            const m = t.mark;
            const target = st.heads.find((h) => h.x > m.x && h.x - m.x1 < sp * 4 && Math.abs(h.step - m.step) <= 1);
            if (target) {
              const exact = st.heads.some((h) => h.x > m.x && h.x - m.x1 < sp * 4 && h.step === m.step);
              local[base + (exact ? m.step : target.step)] = m.type;
            }
          } else if (t.rest) {
            const len = t.rest.len * (t.rest.dot ? 1.5 : 1);
            measures[i].events.push({ x: t.x, len, staff: si, sp, rest: true });
          } else {
            const h = t.head;
            const white = base + h.step;
            const alter = local[white] ?? key[white % 7] ?? 0;
            const e = {
              x: h.chordX ?? h.x,
              len: h.len * (h.dot ? 1.5 : 1),
              staff: si,
              sp,
              midi: 12 + 12 * Math.floor(white / 7) + SCALE[white % 7] + alter,
              tied: h.tied && place.get(h.tied),
            };
            if (e.tied) e.midi = e.tied.midi;
            place.set(h, e);
            measures[i].events.push(e);
          }
        }
      });
    });

    return measures.map(({ events }) => {
      // whatever is drawn at the same place starts at the same time
      events.sort((a, b) => a.x - b.x);
      const columns = [];
      for (const e of events) {
        if (e.rest && !e.len) continue; // a rest for the whole measure says nothing
        const c = columns.at(-1);
        if (c && e.x - c.x < e.sp * 0.7) c.events.push(e);
        else columns.push({ x: e.x, events: [e] });
      }
      // the next column starts when the first of the sounding notes ends
      let t = 0;
      let active = [];
      for (const c of columns) {
        c.at = t;
        c.events.forEach((e) => active.push(t + e.len));
        const next = Math.min(...active.filter((end) => end > t + 1e-3));
        t = next;
        active = active.filter((end) => end > t + 1e-3);
      }
      const total = active.length ? Math.max(t, ...active) : t;
      return {
        total,
        columns: columns.map((c) => ({ x: c.x / W, at: c.at })),
        notes: columns.flatMap((c) => c.events.filter((e) => !e.rest).map((e) => Object.assign(e, { at: c.at, dur: e.len }))),
      };
    });
  });

// Turns quarter notes into fractions (0–1) of the measure. The usual length of the
// piece's measures shows which ones were misread: a note that lasts beyond the
// measure is cut, and too many or too few notes (triplets, for one) are spread out.
const fitMeasures = (measures) => {
  const votes = new Map();
  for (const m of measures) if (m.total) votes.set(m.total, (votes.get(m.total) || 0) + 1);
  const usual = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const m of measures) {
    if (!m.total) continue;
    const last = m.columns.at(-1).at;
    const total = m.total > usual && last < usual ? usual : m.total;
    for (const c of m.columns) c.at /= total;
    for (const n of m.notes) {
      n.at /= total;
      n.dur = Math.min(n.dur / total, 1 - n.at);
    }
  }
};
