// The drawings of the map: how each spot looks from above, painted on a canvas
// in the style of the allium farm. Nothing here moves or changes the map, it
// only gives a picture for what sitpatch.js keeps.
//
// Everything is in map units, with 0, 0 in the middle of the object. The
// pictures are not turned with the object: only its outline is. So the light
// always comes from the top left, and the grass and the shadows stay upright.

const Drawings = (() => {
  const TAU = Math.PI * 2;
  const PAD = 30; // room around the object, for its shadow and its stones
  const LIGHT = [-0.6, -0.8]; // where the light comes from

  /* ---------- Helpers ---------- */

  const rand = (seed, i) => {
    const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const clamp = (v, min = 0, max = 1) => Math.min(Math.max(v, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const shade = (color, k) => color.map((v) => v * k);
  const css = (color, alpha = 1) => `rgba(${color.map((v) => clamp(v, 0, 255) | 0).join()}, ${alpha})`;
  const rgbOf = (hex) => {
    const n = parseInt(String(hex).slice(1), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const seedOf = (text) => [...String(text)].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 9973, 7) / 10;

  const blob = (c, x, y, rx, ry, color, turn = 0) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, TAU);
    c.fillStyle = typeof color === "string" ? color : css(color);
    c.fill();
  };
  const line = (c, points, width, color) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = typeof color === "string" ? color : css(color);
    c.lineWidth = width;
    c.stroke();
  };
  const trace = (c, points, dx = 0, dy = 0) => {
    points.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
    c.closePath();
  };
  // The same points with round corners
  const traceSoft = (c, points) => {
    const middle = (i) => {
      const [a, b] = [points[i % points.length], points[(i + 1) % points.length]];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    c.moveTo(...middle(0));
    for (let i = 1; i <= points.length; i++) c.quadraticCurveTo(...points[i % points.length], ...middle(i));
    c.closePath();
  };

  /* ---------- The outline of an object ---------- */

  const outlineOf = ({ shape, w, h }, inset) => {
    const x = Math.max(1, w / 2 - inset), y = Math.max(1, h / 2 - inset);
    if (shape === "ellipse") return Array.from({ length: 72 }, (_, i) => [Math.cos((i / 72) * TAU) * x, Math.sin((i / 72) * TAU) * y]);
    if (shape === "rounded") {
      const rx = Math.max(1, w * 0.22 - inset), ry = Math.max(1, h * 0.22 - inset);
      return Array.from({ length: 40 }, (_, i) => {
        const corner = Math.floor(i / 10), a = ((corner + (i % 10) / 9) / 4) * TAU;
        const side = [[1, 1], [-1, 1], [-1, -1], [1, -1]][corner];
        return [side[0] * (x - rx) + Math.cos(a) * rx, side[1] * (y - ry) + Math.sin(a) * ry];
      });
    }
    if (shape === "triangle") {
      const k = 1 - (inset * 3.2) / Math.min(w, h), low = h / 6; // around its center of mass
      return [[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => [a * k, low + (b - low) * k]);
    }
    if (shape === "hexagon") return [[-0.5, -1], [0.5, -1], [1, 0], [0.5, 1], [-0.5, 1], [-1, 0]].map(([a, b]) => [a * x, b * y]);
    return [[-x, -y], [x, -y], [x, y], [-x, y]];
  };

  // What the painters need to know about an object
  const spotOf = (o, seed) => {
    const angle = ((o.r || 0) * Math.PI) / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    const turned = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];
    const edge = (inset = 0) => outlineOf(o, inset).map(turned);
    const c = Math.abs(cos), s = Math.abs(sin);
    return {
      o, seed, angle, edge, color: rgbOf(o.color),
      halfW: (o.w * c + o.h * s) / 2, halfH: (o.w * s + o.h * c) / 2, // of the box you see
      // points around it, each one about `step` from the next one
      along: (step, inset = 0) => {
        const points = edge(inset), found = [];
        let left = 0;
        points.forEach((a, i) => {
          const b = points[(i + 1) % points.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (; left < long; left += step) found.push([lerp(a[0], b[0], left / long), lerp(a[1], b[1], left / long)]);
          left -= long;
        });
        return found;
      },
    };
  };

  // An edge that is not straight, for what nature made
  const wild = ({ along, seed }, inset = 3, by = 3) =>
    along(13, inset).map(([x, y], i) => [x + (rand(seed, i) - 0.5) * 2 * by, y + (rand(seed + 1, i) - 0.5) * 2 * by]);

  // Draws inside of a path
  const inside = (c, path, draw) => {
    c.save();
    c.beginPath();
    path();
    c.clip();
    draw();
    c.restore();
  };
  // Draws turned like the object. The long side goes along x
  const alongIt = (c, { o, angle }, draw) => {
    const tall = o.h > o.w, turn = angle + (tall ? Math.PI / 2 : 0);
    c.save();
    c.rotate(turn);
    draw(Math.max(o.w, o.h) / 2, Math.min(o.w, o.h) / 2, turn);
    c.restore();
  };

  const SHADOW = "rgba(16, 24, 12, 0.34)";
  // Of something as high as `high`. One path, so it is not darker where it is over itself
  const castShadow = (c, points, high) => {
    c.beginPath();
    for (let i = 0; i <= 6; i++) trace(c, points, (high * 0.7 * i) / 6, (high * i) / 6);
    c.fillStyle = SHADOW;
    c.fill("nonzero");
  };

  // Many places inside the box of the object, from the back to the front. room: units for each one
  const scatter = ({ halfW, halfH, seed }, room, draw, most = 6000) => {
    const n = Math.min(most, Math.round((halfW * halfH * 4) / room));
    for (let i = 0; i < n; i++) draw((rand(seed + 2, i) - 0.5) * 2 * halfW, ((i + rand(seed + 3, i)) / n - 0.5) * 2 * halfH, rand(seed + 4, i), i);
  };

  const stone = (c, x, y, r, seed, warm = 0.3) => {
    const base = mix([136, 136, 132], [150, 128, 104], warm + 0.4 * (rand(seed, 1) - 0.5)), turn = rand(seed, 2) * TAU;
    const points = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU + turn, k = r * (0.84 + 0.3 * rand(seed, i + 5));
      return [x + Math.cos(a) * k * 1.12, y + Math.sin(a) * k * 0.92];
    });
    blob(c, x + r * 0.3, y + r * 0.42, r * 1.1, r * 0.92, SHADOW);
    c.beginPath();
    traceSoft(c, points);
    c.fillStyle = css(shade(base, 0.72));
    c.fill();
    inside(c, () => traceSoft(c, points), () => {
      blob(c, x - r * 0.2, y - r * 0.26, r * 0.95, r * 0.8, shade(base, 1.02), turn);
      blob(c, x - r * 0.32, y - r * 0.42, r * 0.58, r * 0.4, shade(base, 1.26), turn);
    });
  };

  /* ---------- The ground ---------- */

  const blades = (c, x, y, tall, dark, light, dice) => {
    c.beginPath();
    for (let k = -1; k <= 1; k++) {
      const lean = k * tall * 0.42 + (dice - 0.5) * tall * 0.5, high = tall * (k ? 0.72 : 1);
      c.moveTo(x + k * 1.1 - 0.8, y);
      c.quadraticCurveTo(x + k * 1.2, y - high * 0.6, x + lean, y - high);
      c.quadraticCurveTo(x + k * 1.2 + 1, y - high * 0.5, x + k * 1.1 + 0.8, y);
    }
    c.fillStyle = css(mix(dark, light, dice));
    c.fill();
  };

  const PETALS = [[238, 226, 130], [240, 240, 232], [222, 150, 190], [178, 128, 214]];

  const grass = (c, spot) => {
    const { seed, color } = spot;
    const base = mix([74, 118, 44], color, 0.42), dark = shade(base, 0.68), light = mix(shade(base, 1.35), [190, 206, 92], 0.3);
    const edge = wild(spot, 5, 3);
    inside(c, () => traceSoft(c, edge), () => {
      c.fillStyle = css(shade(base, 0.86));
      c.fillRect(-spot.halfW, -spot.halfH, spot.halfW * 2, spot.halfH * 2);
      scatter(spot, 2600, (x, y, dice) => blob(c, x, y, 34 + 26 * dice, 20 + 14 * dice, css(dice > 0.5 ? light : dark, 0.13)));
    });
    // the ones at the edge go a bit over it
    inside(c, () => trace(c, spot.edge(-3)), () => {
      scatter(spot, 34, (x, y, dice) => blades(c, x, y + 4, 8 + 7 * dice, dark, light, dice));
      scatter({ ...spot, seed: seed + 9 }, 4200, (x, y, dice, i) => blob(c, x, y, 1.9, 1.9, PETALS[i % 4]));
    });
  };

  const earth = (c, spot, base, path = () => traceSoft(c, wild(spot, 3, 2.5))) => {
    inside(c, path, () => {
      c.fillStyle = css(base);
      c.fillRect(-spot.halfW - 4, -spot.halfH - 4, spot.halfW * 2 + 8, spot.halfH * 2 + 8);
      scatter(spot, 1500, (x, y, dice) => blob(c, x, y, 22 + 22 * dice, 10 + 12 * dice, css(shade(base, dice > 0.5 ? 1.16 : 0.8), 0.22)));
      scatter(spot, 90, (x, y, dice, i) => blob(c, x, y, 0.8 + 2 * dice, 0.7 + 1.2 * dice, css(shade(base, i % 3 ? 0.72 : 1.3), 0.7), dice * 3));
    });
    c.beginPath();
    path();
    c.strokeStyle = css(shade(base, 0.6), 0.55);
    c.lineWidth = 2.5;
    c.stroke();
  };

  const soil = (c, spot) => earth(c, spot, mix([124, 84, 56], spot.color, 0.35));

  const WOOD = [176, 134, 88];
  const corral = (c, spot) => {
    earth(c, spot, mix([146, 108, 76], spot.color, 0.4));
    // straw
    inside(c, () => trace(c, spot.edge(14)), () =>
      scatter({ ...spot, seed: spot.seed + 5 }, 420, (x, y, dice) => {
        const a = dice * TAU, r = 3 + 3 * dice;
        line(c, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6]], 1, css([224, 194, 122], 0.75));
      }));
    // two rails and their posts
    const rails = [4, 9].map((inset) => spot.edge(inset)), posts = spot.along(36, 6.5);
    c.lineJoin = "round";
    for (const [points, dx, dy, width, color] of [
      [rails[0], 5, 7, 3.4, SHADOW], [rails[0], 0, 0, 3.8, css(shade(WOOD, 0.66))], [rails[0], -0.5, -0.7, 2.2, css(shade(WOOD, 1.08))],
      [rails[1], 0, 0, 3.8, css(shade(WOOD, 0.6))], [rails[1], -0.5, -0.7, 2.2, css(WOOD)],
    ]) {
      c.beginPath();
      trace(c, points, dx, dy);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    for (const [x, y] of posts) {
      blob(c, x + 4, y + 6, 5, 4.4, SHADOW);
      blob(c, x, y, 5, 5, shade(WOOD, 0.6));
      blob(c, x - 0.6, y - 0.8, 3.9, 3.9, shade(WOOD, 1.24));
      blob(c, x - 0.6, y - 0.8, 1.7, 1.7, shade(WOOD, 0.95));
    }
  };

  const stoneRing = (c, spot, size = 8) => {
    spot.along(size * 1.95, 2).forEach(([x, y], i) => stone(c, x, y, size * (0.78 + 0.42 * rand(spot.seed + 6, i)), spot.seed + i));
  };

  const crops = (c, spot) => {
    const base = [104, 68, 46], leaf = mix([92, 150, 58], spot.color, 0.25);
    earth(c, spot, base);
    inside(c, () => trace(c, spot.edge(11)), () => {
      const plants = [];
      alongIt(c, spot, (long, short, turn) => {
        const rows = Math.max(1, Math.round((short * 2 - 16) / 24)), step = (short * 2 - 10) / rows;
        for (let k = 0; k < rows; k++) {
          const y = -short + 5 + step * (k + 0.5);
          line(c, [[-long, y + step * 0.42], [long, y + step * 0.42]], step * 0.26, css(shade(base, 0.62), 0.7));
          line(c, [[-long, y - 2], [long, y - 2]], step * 0.3, css(shade(base, 1.3), 0.45));
          for (let x = -long + 20; x < long - 12; x += 17) {
            const px = x + 4 * rand(spot.seed + k, x), cos = Math.cos(turn), sin = Math.sin(turn);
            plants.push([px * cos - y * sin, px * sin + y * cos]);
          }
        }
      });
      plants.sort((a, b) => a[1] - b[1]);
      plants.forEach(([x, y], i) => {
        blob(c, x + 2, y + 2, 7, 4, SHADOW);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + rand(spot.seed, i), dx = Math.cos(a) * 5, dy = Math.sin(a) * 4 - 2;
          blob(c, x + dx * 0.7, y + dy * 0.7, 4.4, 1.7, mix(shade(leaf, 0.72), shade(leaf, 1.4), clamp(0.5 - (dx + dy) * 0.08)), Math.atan2(dy, dx));
        }
      });
    });
    stoneRing(c, spot, 7);
  };

  const road = (c, spot) => {
    const base = mix([152, 112, 78], spot.color, 0.42), edge = wild(spot, 3, 2);
    earth(c, spot, base, () => traceSoft(c, edge));
    inside(c, () => traceSoft(c, edge), () => {
      alongIt(c, spot, (long, short) => {
        if (short < 11) return;
        for (const y of [-short * 0.42, short * 0.42]) line(c, [[-long, y], [-long * 0.3, y + 1.5], [long * 0.4, y - 1.5], [long, y]], short * 0.3, css(shade(base, 0.7), 0.3));
      });
      scatter({ ...spot, seed: spot.seed + 8 }, 330, (x, y, dice) => {
        const r = 1.6 + 2.6 * dice * dice;
        blob(c, x + 0.8, y + 1.2, r, r * 0.8, SHADOW);
        blob(c, x, y, r, r * 0.8, shade(mix([150, 146, 138], base, 0.35), 0.8 + 0.5 * dice), dice * 3);
      });
    });
    spot.along(24, 1).forEach(([x, y], i) => rand(spot.seed + 7, i) > 0.45 && blades(c, x, y + 3, 7, [58, 98, 38], [140, 176, 76], rand(spot.seed, i)));
  };

  const concrete = (c, spot) => {
    const base = mix([186, 182, 172], spot.color, 0.5);
    castShadow(c, spot.edge(), 3);
    inside(c, () => trace(c, spot.edge()), () => {
      c.fillStyle = css(base);
      c.fillRect(-spot.halfW, -spot.halfH, spot.halfW * 2, spot.halfH * 2);
      alongIt(c, spot, (long, short) => {
        const cols = Math.max(1, Math.round(long / 24)), rows = Math.max(1, Math.round(short / 24));
        const w = (long * 2) / cols, h = (short * 2) / rows;
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            c.fillStyle = css(shade(base, 0.92 + 0.15 * rand(spot.seed + i, j)));
            c.fillRect(-long + i * w + 0.8, -short + j * h + 0.8, w - 1.6, h - 1.6);
          }
      });
      scatter(spot, 130, (x, y, dice) => blob(c, x, y, 0.9, 0.7, css(shade(base, dice > 0.5 ? 1.15 : 0.72), 0.6)));
    });
    c.beginPath();
    trace(c, spot.edge(0.8));
    c.strokeStyle = css(shade(base, 0.68));
    c.lineWidth = 1.6;
    c.stroke();
  };

  /* ---------- Water ---------- */

  const water = (c, spot, path, base) => {
    const { halfW, halfH, seed } = spot;
    inside(c, path, () => {
      const deep = c.createRadialGradient(halfW * 0.1, halfH * 0.15, 0, 0, 0, Math.max(halfW, halfH) * 1.1);
      deep.addColorStop(0, css(shade(base, 0.72)));
      deep.addColorStop(1, css(shade(base, 1.12)));
      c.fillStyle = deep;
      c.fillRect(-halfW - 4, -halfH - 4, halfW * 2 + 8, halfH * 2 + 8);
      c.lineCap = "round";
      scatter({ ...spot, seed: seed + 3 }, 480, (x, y, dice) => {
        const r = 5 + 9 * dice;
        c.beginPath();
        c.ellipse(x, y, r, r * 0.3, 0, Math.PI * 1.1, Math.PI * 1.9);
        c.strokeStyle = `rgba(255, 255, 255, ${0.14 + 0.22 * dice})`;
        c.lineWidth = 1.3;
        c.stroke();
      });
      // the shadow of the bank
      c.beginPath();
      c.save();
      c.translate(3, 5);
      path();
      c.restore();
      c.rect(-halfW * 2 - 60, -halfH * 2 - 60, halfW * 4 + 120, halfH * 4 + 120);
      c.fillStyle = "rgba(10, 30, 36, 0.28)";
      c.fill("evenodd");
    });
  };

  const pond = (c, spot) => {
    const edge = wild(spot, 7, 3);
    c.beginPath();
    traceSoft(c, wild(spot, -1, 3));
    c.fillStyle = css([116, 88, 60]);
    c.fill();
    water(c, spot, () => traceSoft(c, edge), mix([70, 142, 150], spot.color, 0.4));
    const small = Math.min(spot.halfW, spot.halfH);
    if (small > 28)
      for (let i = 0; i < 5; i++) {
        const a = 0.6 + i * 0.42 + rand(spot.seed, i) * 0.2, x = Math.cos(a) * spot.halfW * 0.62, y = Math.sin(a) * spot.halfH * 0.6, r = 5 + 3 * rand(spot.seed + 1, i);
        blob(c, x + 1.5, y + 2.5, r, r * 0.75, "rgba(10, 40, 40, 0.35)");
        c.beginPath();
        c.moveTo(x, y);
        c.ellipse(x, y, r, r * 0.75, 0, a, a + 5.6);
        c.fillStyle = css(mix([84, 142, 62], [132, 180, 84], rand(spot.seed + 2, i)));
        c.fill();
        if (i === 2) for (let k = 0; k < 5; k++) blob(c, x + Math.cos(k * 1.26) * 2.4, y - 1 + Math.sin(k * 1.26) * 1.8, 2, 1.4, [246, 206, 224], k * 1.26);
      }
    stoneRing(c, spot, clamp(small * 0.16, 5, 9));
  };

  const pool = (c, spot) => {
    const small = Math.min(spot.halfW, spot.halfH), rim = clamp(small * 0.2, 5, 11), edge = spot.edge(rim);
    const base = mix([64, 190, 226], spot.color, 0.5);
    castShadow(c, spot.edge(), 3);
    c.beginPath();
    trace(c, spot.edge());
    c.fillStyle = css([226, 218, 200]);
    c.fill();
    c.strokeStyle = css([168, 156, 136]);
    c.lineWidth = 1.4;
    c.stroke();
    // the joints of the border
    inside(c, () => trace(c, spot.edge()), () => {
      const out = spot.along(14, 0), k = 1 - (rim * 1.1) / small;
      for (const [x, y] of out) line(c, [[x, y], [x * k, y * k]], 1, "rgba(150, 136, 114, 0.6)");
    });
    water(c, spot, () => trace(c, edge), base);
    inside(c, () => trace(c, edge), () => {
      // light on the floor
      c.beginPath();
      for (let y = -spot.halfH; y < spot.halfH; y += 13)
        for (let x = -spot.halfW; x < spot.halfW; x += 13) {
          const at = (i, j) => [x + i * 13 + 6 * rand(spot.seed + x + i * 13, y + j * 13), y + j * 13 + 6 * rand(spot.seed + y + j * 13, x + i * 13)];
          c.moveTo(...at(0, 0));
          c.lineTo(...at(1, 0));
          c.moveTo(...at(0, 0));
          c.lineTo(...at(0, 1));
        }
      c.strokeStyle = "rgba(255, 255, 255, 0.26)";
      c.lineWidth = 1.6;
      c.stroke();
    });
    alongIt(c, spot, (long, short) => {
      for (const y of [-4.5, 4.5]) line(c, [[long - rim * 1.7, y], [long - rim * 0.3, y]], 2, [240, 244, 246]);
      for (const x of [1.5, 1.05]) line(c, [[long - rim * x, -4.5], [long - rim * x, 4.5]], 1.4, [214, 222, 226]);
    });
  };

  const well = (c, spot) => {
    const small = Math.min(spot.halfW, spot.halfH), wide = small * 0.36;
    castShadow(c, spot.edge(), 9);
    c.beginPath();
    trace(c, spot.edge());
    c.fillStyle = css([92, 88, 82]);
    c.fill();
    const n = Math.max(8, Math.round((small * TAU) / 17)), out = spot.edge(1);
    for (let i = 0; i < n; i++) {
      const at = (k) => out[Math.floor((((i + k) % n) / n) * out.length)];
      const lit = clamp(0.5 + (at(0.5)[0] * LIGHT[0] + at(0.5)[1] * LIGHT[1]) / small / 2);
      const k = 1 - wide / small;
      c.beginPath();
      if (out.length > 20) {
        const from = Math.floor((i / n) * out.length), to = Math.floor(((i + 0.9) / n) * out.length);
        const part = out.slice(from, to + 1);
        trace(c, [...part, ...part.reverse().map(([x, y]) => [x * k, y * k])]);
      } else trace(c, [at(0), at(0.9), at(0.9).map((v) => v * k), at(0).map((v) => v * k)]);
      c.fillStyle = css(shade(mix([156, 150, 140], [150, 128, 104], rand(spot.seed, i)), 0.8 + 0.42 * lit));
      c.fill();
    }
    water(c, spot, () => trace(c, spot.edge(wide)), shade(mix([44, 104, 122], spot.color, 0.35), 0.8));
    // the beam, the rope and the bucket
    alongIt(c, spot, (long) => {
      line(c, [[-long, 4], [long, 4]], 5, SHADOW);
      line(c, [[-long * 1.02, 0], [long * 1.02, 0]], 6, shade(WOOD, 0.62));
      line(c, [[-long * 1.02, -0.8], [long * 1.02, -0.8]], 3.6, shade(WOOD, 1.1));
      line(c, [[-4, 0], [4, 0]], 7, [214, 196, 152]);
    });
    blob(c, 1, 9, small * 0.14, small * 0.14, [92, 70, 50]);
    blob(c, 0.5, 8.4, small * 0.1, small * 0.1, [120, 176, 192]);
  };

  // Seen from above, with the rings of the plastic and its lid
  const tank = (c, spot) => {
    const small = Math.min(spot.halfW, spot.halfH), base = mix(spot.color, [70, 84, 92], 0.25);
    castShadow(c, spot.edge(), 13);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const inset = (small * 0.78 * i) / steps;
      c.beginPath();
      trace(c, spot.edge(inset));
      const light = c.createLinearGradient(-spot.halfW, -spot.halfH, spot.halfW, spot.halfH);
      light.addColorStop(0, css(mix(shade(base, 1.1 + 0.05 * i), [255, 255, 255], 0.16)));
      light.addColorStop(1, css(shade(base, 0.62 + 0.06 * i)));
      c.fillStyle = light;
      c.fill();
      c.strokeStyle = css(shade(base, 0.5), 0.5);
      c.lineWidth = 1.2;
      c.stroke();
    }
    blob(c, 1.5, 2.5, small * 0.3, small * 0.3, SHADOW);
    blob(c, 0, 0, small * 0.29, small * 0.29, shade(base, 0.7));
    blob(c, -1, -1.2, small * 0.23, small * 0.23, shade(base, 1.12));
  };

  /* ---------- Roofs and fences ---------- */

  const BUILDING = 17; // how high, for the shadow
  // The light on a side that looks to the angle `turn`
  const litSide = (turn) => 1 + 0.2 * (Math.cos(turn) * LIGHT[0] + Math.sin(turn) * LIGHT[1]);

  const eaves = (c, spot, base) => {
    c.beginPath();
    trace(c, spot.edge(1));
    c.strokeStyle = css(shade(base, 0.46));
    c.lineWidth = 2.4;
    c.stroke();
  };

  const tiles = (c, spot) => {
    const base = shade(mix(spot.color, [176, 78, 48], 0.5), 0.88);
    castShadow(c, spot.edge(), BUILDING);
    if (spot.o.shape === "rect" || spot.o.shape === "rounded") {
      inside(c, () => trace(c, spot.edge()), () =>
        alongIt(c, spot, (long, short, turn) => {
          const big = Math.max(1, Math.sqrt((long * short) / 12000)), row = 11 * big, wide = 9.5 * big;
          for (const side of [-1, 1]) {
            const color = shade(base, litSide(turn + (side * Math.PI) / 2));
            c.fillStyle = css(shade(color, 0.62));
            c.fillRect(-long, side < 0 ? -short : 0, long * 2, short);
            // from the edge up to the top, each row over the one below
            for (let y = short - row, j = 0; y > -row; y -= row, j++)
              for (let x = -long - (j % 2 ? wide / 2 : 0), i = 0; x < long; x += wide, i++) {
                c.beginPath();
                c.roundRect(x + 0.5, side > 0 ? y : -y - row * 1.12, wide - 1, row * 1.12, side > 0 ? [0, 0, wide * 0.45, wide * 0.45] : [wide * 0.45, wide * 0.45, 0, 0]);
                c.fillStyle = css(shade(color, 0.9 + 0.22 * rand(spot.seed + j * side, i)));
                c.fill();
                c.fillStyle = "rgba(255, 255, 255, 0.1)";
                c.fillRect(x + wide * 0.2, side > 0 ? y : -y - row, wide * 0.24, row * 0.9);
              }
          }
          // the top of the roof
          line(c, [[-long, 0], [long, 0]], 9 * big, shade(base, 0.6));
          for (let x = -long; x < long; x += 14 * big) line(c, [[x + 1, 0], [x + 12.6 * big, 0]], 6.4 * big, shade(base, 1.2));
        }));
    } else {
      // from the middle down to all sides, like a palapa
      const edge = spot.edge(), middle = [0, spot.o.shape === "triangle" ? spot.o.h / 6 : 0];
      const [mx, my] = [-middle[1] * Math.sin(spot.angle), middle[1] * Math.cos(spot.angle)];
      edge.forEach((a, i) => {
        const b = edge[(i + 1) % edge.length], x = (a[0] + b[0]) / 2 - mx, y = (a[1] + b[1]) / 2 - my;
        c.beginPath();
        trace(c, [a, b, [mx, my]]);
        c.fillStyle = c.strokeStyle = css(shade(base, litSide(Math.atan2(y, x)) * 1.02));
        c.lineWidth = 0.8;
        c.fill();
        c.stroke();
      });
      const rows = Math.max(2, Math.round(Math.min(spot.halfW, spot.halfH) / 11));
      for (let i = 1; i < rows; i++)
        for (const [by, color] of [[0, css(shade(base, 0.55), 0.6)], [-1.6, "rgba(255, 255, 255, 0.16)"]]) {
          c.beginPath();
          trace(c, edge.map(([x, y]) => [mx + ((x - mx) * i) / rows, my + ((y - my) * i) / rows + by]));
          c.strokeStyle = color;
          c.lineWidth = 1.5;
          c.stroke();
        }
      for (const [x, y] of spot.along(12)) line(c, [[mx, my], [x, y]], 0.8, css(shade(base, 0.6), 0.35));
      blob(c, mx, my, 5, 5, shade(base, 0.62));
      blob(c, mx - 1, my - 1.2, 3.6, 3.6, shade(base, 1.24));
    }
    eaves(c, spot, base);
  };

  const sheet = (c, spot) => {
    const base = mix(spot.color, [128, 132, 136], 0.3);
    castShadow(c, spot.edge(), BUILDING);
    inside(c, () => trace(c, spot.edge()), () =>
      alongIt(c, spot, (long, short, turn) => {
        for (const side of [-1, 1]) {
          const color = shade(base, litSide(turn + (side * Math.PI) / 2)), y = side < 0 ? -short : 0;
          c.fillStyle = css(color);
          c.fillRect(-long, y, long * 2, short);
          for (let x = -long, i = 0; x < long; x += 7, i++) {
            c.fillStyle = css(shade(color, 0.7), 0.6);
            c.fillRect(x, y, 2, short);
            c.fillStyle = "rgba(255, 255, 255, 0.2)";
            c.fillRect(x + 3.4, y, 1.7, short);
            // each sheet is a bit different
            if (i % 6 === 0) {
              c.fillStyle = css(rand(spot.seed + side, i) > 0.5 ? [255, 255, 255] : [30, 20, 14], 0.08);
              c.fillRect(x, y, 42, short);
            }
          }
          for (let i = 0; i < (long * short) / 700; i++) {
            const x = (rand(spot.seed + side * 3, i) - 0.5) * 2 * long, r = rand(spot.seed + 5, i);
            c.fillStyle = css([128, 74, 46], 0.12 + 0.2 * r);
            c.fillRect(x, y + short * r * 0.8, 2 + 3 * r, 6 + 18 * r);
          }
        }
        line(c, [[-long, 0], [long, 0]], 8, shade(base, 0.62));
        line(c, [[-long, -0.8], [long, -0.8]], 5, shade(base, 1.22));
      }));
    eaves(c, spot, base);
  };

  // Bars between two posts, along the long side
  const bars = (c, spot) => {
    const base = mix(spot.color, [70, 62, 60], 0.3);
    alongIt(c, spot, (long, short, turn) => {
      const post = Math.min(short, 13), dx = Math.cos(-turn) * 4 - Math.sin(-turn) * 6, dy = Math.sin(-turn) * 4 + Math.cos(-turn) * 6;
      const draw = (x, y, rail, bar) => {
        for (const side of [-0.62, 0.62]) line(c, [[-long + post + x, short * side + y], [long - post + x, short * side + y]], 3.2, rail);
        for (let at = -long + post * 2; at < long - post; at += 9) line(c, [[at + x, -short * 0.86 + y], [at + x, short * 0.86 + y]], 2.1, bar);
      };
      c.lineCap = "round";
      draw(dx, dy, SHADOW, SHADOW);
      draw(0, 0, css(shade(base, 0.72)), css(base));
      draw(-0.5, -0.7, css(shade(base, 1.2), 0.5), css(shade(base, 1.4), 0.4));
      line(c, [[0, -short * 0.9], [0, short * 0.9]], 3, shade(base, 0.55)); // where it opens
      for (const side of [-1, 1]) {
        const x = side * (long - post);
        c.fillStyle = SHADOW;
        c.fillRect(x - post + dx, -post + dy, post * 2, post * 2);
        c.fillStyle = css([134, 126, 116]);
        c.fillRect(x - post, -post, post * 2, post * 2);
        c.fillStyle = css([196, 186, 170]);
        c.fillRect(x - post + 1.6, -post + 1.6, post * 2 - 3.2, post * 2 - 3.2);
      }
    });
  };

  const wall = (c, spot) => {
    const base = mix(spot.color, [176, 104, 78], 0.4);
    castShadow(c, spot.edge(), 11);
    inside(c, () => trace(c, spot.edge()), () => {
      c.fillStyle = css(mix(base, [214, 204, 188], 0.6));
      c.fillRect(-spot.halfW, -spot.halfH, spot.halfW * 2, spot.halfH * 2);
      alongIt(c, spot, (long, short) => {
        const rows = Math.max(1, Math.round(short / 5)), h = (short * 2) / rows;
        for (let j = 0; j < rows; j++)
          for (let x = -long - (j % 2 ? 10 : 0), i = 0; x < long; x += 20, i++) {
            c.fillStyle = css(shade(base, 0.86 + 0.28 * rand(spot.seed + j, i)));
            c.fillRect(x + 0.8, -short + j * h + 0.8, 18.4, h - 1.6);
          }
      });
    });
    eaves(c, spot, base);
  };

  /* ---------- Plants and rocks ---------- */

  const treeShadow = (c, balls, high) => {
    c.beginPath();
    for (const [x, y, r] of balls) {
      c.moveTo(x + high * 0.7 + r, y + high);
      c.arc(x + high * 0.7, y + high, r, 0, TAU);
    }
    c.fillStyle = SHADOW;
    c.fill("nonzero");
  };

  const CROWNS = [[[30, 66, 36], [92, 142, 62]], [[34, 76, 44], [84, 146, 78]], [[44, 80, 34], [128, 164, 66]], [[26, 58, 40], [70, 122, 74]]];

  // Balls of leaves with the light from the top left, like the forest of allium
  const crown = (c, size, seed, { fruit, petal, balls: count = 13, colors = CROWNS[Math.floor(rand(seed, 0) * 4)] } = {}) => {
    const [dark, light] = colors, u = size / 3.3;
    const balls = Array.from({ length: count }, (_, k) => {
      const a = k * 2.39996 + seed, r = Math.sqrt(k / count) * 2.3 * u;
      return [Math.cos(a) * r, Math.sin(a) * r, (1 + 0.45 * rand(seed + 1, k)) * u];
    });
    treeShadow(c, balls, size * 0.28);
    for (const [x, y, r] of balls) blob(c, x, y + 0.12 * u, r, r, shade(dark, 0.6));
    balls.sort((a, b) => a[1] - b[1]);
    for (const [k, [x, y, r]] of balls.entries()) {
      blob(c, x, y, r * 0.96, r * 0.93, shade(dark, 0.86));
      for (let j = 0; j < 80; j++) {
        const a = rand(seed + k, j) * TAU, q = Math.sqrt(rand(seed + k + 20, j)) * r * 1.05, lx = Math.cos(a) * q, ly = Math.sin(a) * q;
        const lit = clamp(0.44 - (lx * 0.32 + ly * 0.42) / r - ((x + y) / size) * 0.16 + (rand(seed + k + 40, j) - 0.5) * 0.5);
        blob(c, x + lx, y + ly, 0.19 * u, 0.085 * u, mix(dark, light, lit), rand(seed + k + 60, j) * TAU);
      }
    }
    const spots = fruit || petal;
    if (!spots) return;
    const n = petal ? 26 : 15, r = (petal ? 0.13 : 0.2) * u;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + 1, q = Math.sqrt((i + 0.6) / n) * 2.75 * u, x = Math.cos(a) * q, y = Math.sin(a) * q;
      blob(c, x + r * 0.3, y + r * 0.45, r * 1.05, r * 1.05, "rgba(10, 26, 10, 0.4)");
      blob(c, x, y, r, r, shade(spots, 0.86));
      blob(c, x - r * 0.25, y - r * 0.3, r * 0.62, r * 0.6, mix(spots, [255, 255, 255], 0.3));
    }
  };

  const pine = (c, size, seed) => {
    const star = (r, turn, x, y) =>
      Array.from({ length: 30 }, (_, i) => {
        const a = (i / 30) * TAU + turn, k = r * (i % 2 ? 0.74 : 0.92 + 0.12 * rand(seed + r, i));
        return [x + Math.cos(a) * k, y + Math.sin(a) * k];
      });
    c.beginPath();
    for (let i = 0; i < 5; i++) trace(c, star(size * (1 - i * 0.16), 0, size * 0.09 * i, size * 0.12 * i));
    c.fillStyle = SHADOW;
    c.fill("nonzero");
    for (let i = 0; i < 6; i++) {
      const r = size * (0.96 - i * 0.16), up = -i * size * 0.012, color = mix([26, 62, 42], [104, 152, 92], i / 5.5), turn = i * 0.4 + seed;
      c.beginPath();
      trace(c, star(r, turn, up + size * 0.03, up + size * 0.045));
      c.fillStyle = "rgba(8, 24, 14, 0.4)";
      c.fill();
      c.beginPath();
      trace(c, star(r, turn, up, up));
      c.fillStyle = css(color);
      c.fill();
      for (let j = 0; j < 15; j++) {
        const a = ((j * 2) / 30) * TAU + turn, lit = clamp(0.5 + (Math.cos(a) * LIGHT[0] + Math.sin(a) * LIGHT[1]) * 0.5);
        line(c, [[up + Math.cos(a) * r * 0.3, up + Math.sin(a) * r * 0.3], [up + Math.cos(a) * r * 0.86, up + Math.sin(a) * r * 0.86]], size * 0.03, css(mix(shade(color, 0.7), shade(color, 1.45), lit), 0.8));
      }
    }
  };

  const palm = (c, size, seed) => {
    const leaves = Array.from({ length: 17 }, (_, i) => ({ a: (i / 17) * TAU * 2 + rand(seed, i) * 0.3 + seed, long: size * (i < 9 ? 1.02 : 0.8) * (0.9 + 0.16 * rand(seed + 1, i)), low: i < 9, bend: (rand(seed + 2, i) - 0.5) * 0.7 }));
    const at = ({ a, long, bend }, t) => [Math.cos(a + bend * t * t) * long * t, Math.sin(a + bend * t * t) * long * t];
    const draw = (leaf, dx, dy, colorOf) => {
      for (let t = 0.14; t < 1; t += 0.065) {
        const [x, y] = at(leaf, t), [nx, ny] = at(leaf, t + 0.02), a = Math.atan2(ny - y, nx - x), long = leaf.long * 0.3 * (1.05 - t * 0.72);
        for (const side of [-1, 1]) {
          const b = a + side * 0.95;
          line(c, [[x + dx, y + dy], [x + dx + Math.cos(b) * long, y + dy + Math.sin(b) * long]], size * 0.042, colorOf(b));
        }
      }
    };
    c.lineCap = "round";
    // solid color with the same alpha for all of it, so the leaves do not add up
    c.save();
    c.globalAlpha = 0.16;
    for (const leaf of leaves) draw(leaf, size * 0.2, size * 0.28, () => "rgb(16, 24, 12)");
    c.restore();
    for (const leaf of leaves) {
      const dark = leaf.low ? [42, 84, 38] : [58, 112, 46], light = leaf.low ? [104, 146, 62] : [156, 192, 88];
      draw(leaf, 0, 0, (b) => css(mix(dark, light, clamp(0.45 + (Math.cos(b) * LIGHT[0] + Math.sin(b) * LIGHT[1]) * 0.5))));
      line(c, [0.05, 0.3, 0.6, 0.98].map((t) => at(leaf, t)), size * 0.035, [188, 196, 112]);
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + seed, x = Math.cos(a) * size * 0.13, y = Math.sin(a) * size * 0.13, r = size * 0.085;
      blob(c, x + 0.8, y + 1.2, r, r, "rgba(20, 20, 8, 0.45)");
      blob(c, x, y, r, r, i % 2 ? [122, 84, 48] : [134, 148, 62]);
      blob(c, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.35, i % 2 ? [176, 132, 84] : [190, 200, 110]);
    }
  };

  const bush = (c, size, seed, petal) => crown(c, size * 0.92, seed, { balls: 6, petal, colors: [[52, 92, 44], [150, 182, 92]] });

  const rocks = (c, size, seed) => {
    stone(c, size * 0.42, size * 0.3, size * 0.44, seed + 1);
    stone(c, -size * 0.16, -size * 0.08, size * 0.68, seed);
    stone(c, -size * 0.52, size * 0.52, size * 0.28, seed + 2);
  };

  /* ---------- What each thing is ---------- */

  const PAINTERS = { grass, crops, soil, corral, road, concrete, pond, pool, well, tank, tiles, sheet, wall, bars };
  // for the list of the details panel
  const LOOKS = [
    ["grass", "Pasto"], ["crops", "Siembra"], ["soil", "Tierra"], ["corral", "Corral"], ["road", "Camino"], ["concrete", "Concreto"],
    ["pond", "Estanque"], ["pool", "Piscina"], ["well", "Pozo"], ["tank", "Tinaco"],
    ["tiles", "Techo de teja"], ["sheet", "Techo de lámina"], ["wall", "Barda"], ["bars", "Reja"],
  ];

  // Words of the names, without accents
  const WORDS = {
    pool: /\b(piscina|alberca|jacuzzi|chapoteadero|pool)/,
    well: /\b(pozo|noria)/,
    tank: /\b(tinaco|tanque|cisterna)/,
    pond: /\b(estanque|laguna|lago|rio|arroyo|agua|charco|presa|canal)\b/,
    bars: /\b(reja|porton|puerta|cerca|barandal|zaguan)/,
    wall: /\b(barda|muro|pared|tapia)/,
    corral: /\b(corral|chiquero|redil|manga)/,
    crops: /\b(siembra|sembradio|huert[oa]|cultivo|milpa|hortaliza|parcela|surco|invernadero|vivero)/,
    road: /\b(camino|vereda|sendero|calle|carretera|brecha|andador|entrada)/,
    concrete: /\b(patio|piso|plancha|banqueta|terraza|estacionamiento|concreto|cemento|asador)/,
    sheet: /\b(bodega|galera|gallinero|establo|granero|garage|garaje|cochera|taller|almacen|tejaban|caballeriza)/,
    tiles: /\b(casa|cuarto|cocina|bano|recamara|sala|palapa|cabana|tienda|iglesia|capilla|oficina|departamento)/,
    grass: /\b(pasto|zacate|cesped|jardin|potrero|prado|cancha|campo|pastizal)/,
    soil: /\b(tierra|terreno|lodo|arena|composta|abono)/,
  };
  const plain = (text) => String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const lookByColor = (hex) => {
    const [r, g, b] = rgbOf(hex), max = Math.max(r, g, b), min = Math.min(r, g, b), by = max - min, middle = (max + min) / 510;
    const strong = by / 255 / (1 - Math.abs(2 * middle - 1) || 1);
    const hue = !by ? 0 : (((max === r ? (g - b) / by : max === g ? 2 + (b - r) / by : 4 + (r - g) / by) * 60) + 360) % 360;
    if (hue < 50 && by > 12 && (strong < 0.25 || middle < 0.4)) return "soil";
    if (strong < 0.2 || middle > 0.94) return "concrete";
    if (hue >= 70 && hue < 165) return "grass";
    if (hue >= 165 && hue < 255) return "pond";
    return hue >= 25 && hue < 70 ? "sheet" : "tiles";
  };

  // What was chosen, or the first word of the name that says it, or the color
  const lookOf = ({ look, name, color }) => {
    if (PAINTERS[look]) return look;
    const text = plain(name);
    const [found] = Object.entries(WORDS).map(([id, word]) => [id, text.search(word)]).filter(([, at]) => at >= 0).sort((a, b) => a[1] - b[1]);
    return found ? found[0] : lookByColor(color);
  };

  const FRUITS = [
    [/mango/, [244, 158, 52]], [/limon|toronja/, [240, 222, 74]], [/lima/, [176, 212, 84]], [/naranj|mandarin/, [246, 146, 40]], [/guayab/, [222, 214, 112]],
    [/ciruel|cerez/, [206, 62, 56]], [/tamarind/, [150, 98, 58]], [/nance|nanche/, [246, 202, 62]], [/aguacate/, [58, 88, 44]], [/manzan|granad/, [212, 58, 50]],
    [/durazn|chabacan/, [248, 176, 120]], [/pera/, [200, 210, 100]], [/zapote|chico|mamey/, [168, 108, 66]], [/guanaban|anona|chirimoya/, [150, 190, 96]], [/\bcafe\b/, [178, 48, 40]], [/cacao/, [170, 96, 44]],
  ];
  const FLOWERS = [[/bugambili|buganvil/, [214, 70, 150]], [/rosa/, [226, 86, 110]], [/jacarand|lavand/, [156, 116, 214]], [/jazmin|azahar/, [246, 246, 236]], [/tabachin|flamboy|tulipan/, [232, 84, 44]], [/primaver/, [248, 206, 62]]];
  const HERBS = /oregano|albahaca|hierba|menta|romero|epazote|cilantro|perejil|manzanilla|ruda|chile|arbusto|sabila/;
  const colorIn = (list, text) => list.find(([word]) => word.test(text))?.[1];

  // The emojis that have a drawing. The others are shown as they are
  const plantOf = ({ emoji, name }) => {
    const kind = plain(emoji).replace(/\ufe0f/g, ""), text = plain(name);
    if (kind === "🪨") return rocks;
    if (["🌿", "🍃", "🪴", "🌱"].includes(kind)) return (c, size, seed) => bush(c, size, seed, colorIn(FLOWERS, text));
    if (kind === "🌴") return palm;
    if (!["🌳", "🌲", "🎄"].includes(kind)) return null;
    if (/coco|palm|datil/.test(text)) return palm;
    if (HERBS.test(text)) return bush;
    const fruit = colorIn(FRUITS, text), petal = colorIn(FLOWERS, text);
    return kind === "🌳" || fruit || petal ? (c, size, seed) => crown(c, size, seed, { fruit, petal }) : pine;
  };

  /* ---------- Pictures ---------- */

  const hasDrawing = (o) => o.shape !== "emoji" || (o.look !== "emoji" && plantOf(o) !== null);

  // How much of the map the picture of an object takes, from its middle
  const roomOf = (o) => {
    const { halfW, halfH } = spotOf(o, 1);
    return [Math.ceil(halfW + PAD), Math.ceil(halfH + PAD)];
  };

  // Everything that changes the picture
  const keyOf = (o) => {
    if (o.shape === "emoji") return [o.emoji, plain(o.name), o.w, o.h, o.look].join("|");
    return [o.shape, lookOf(o), o.color, o.w, o.h, o.r || 0].join("|");
  };

  // res: pixels for each unit of the map
  const paint = (canvas, o, res) => {
    const [halfW, halfH] = roomOf(o), c = canvas.getContext("2d");
    canvas.width = Math.ceil(halfW * 2 * res); // this also cleans it
    canvas.height = Math.ceil(halfH * 2 * res);
    c.setTransform(res, 0, 0, res, halfW * res, halfH * res);
    const seed = seedOf(o.id);
    if (o.shape === "emoji") plantOf(o)(c, Math.min(o.w, o.h) / 2, seed);
    else PAINTERS[lookOf(o)](c, spotOf(o, seed));
  };

  /* ---------- The land around ---------- */

  // A picture that can be repeated: what goes out on a side comes in on the other
  const tileOf = (w, h, res, draw) => {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    canvas.width = w * res;
    canvas.height = h * res;
    c.scale(res, res);
    const around = (x, y, r, one) => {
      for (const dx of [0, x < r ? w : x > w - r ? -w : null])
        for (const dy of [0, y < r ? h : y > h - r ? -h : null]) if (dx !== null && dy !== null) one(x + dx, y + dy);
    };
    draw(c, around);
    return canvas;
  };

  const meadow = () =>
    tileOf(500, 400, 3, (c, around) => {
      const base = [104, 156, 66];
      c.fillStyle = css(base);
      c.fillRect(0, 0, 500, 400);
      for (let i = 0; i < 60; i++) {
        const dice = rand(3, i), r = 26 + 44 * dice;
        around(rand(1, i) * 500, rand(2, i) * 400, r, (x, y) => blob(c, x, y, r, r * 0.6, css(shade(base, i % 2 ? 1.14 : 0.86), 0.16)));
      }
      for (let i = 0; i < 2600; i++) {
        const dice = rand(6, i);
        around(rand(4, i) * 500, rand(5, i) * 400, 12, (x, y) => blades(c, x, y, 4 + 3.5 * dice, [78, 128, 50], [142, 186, 86], dice));
      }
      for (let i = 0; i < 26; i++)
        around(rand(7, i) * 500, rand(8, i) * 400, 8, (x, y) => {
          for (let k = 0; k < 5; k++) blob(c, x + Math.cos(k * 1.257) * 1.7, y + Math.sin(k * 1.257) * 1.5, 1.2, 1.1, PETALS[i % 3]);
          blob(c, x, y, 0.9, 0.9, [226, 176, 60]);
        });
      for (let i = 0; i < 16; i++) around(rand(9, i) * 500, rand(10, i) * 400, 12, (x, y) => stone(c, x, y, 1.8 + 2 * rand(11, i), i));
    });

  const forest = () =>
    tileOf(420, 420, 2, (c, around) => {
      c.fillStyle = css([22, 46, 28]);
      c.fillRect(0, 0, 420, 420);
      const trees = Array.from({ length: 95 }, (_, i) => [rand(21, i) * 420, ((i + rand(22, i)) / 95) * 420, 24 + 16 * rand(23, i)]);
      trees.forEach(([x, y, r], i) => {
        const [dark, light] = CROWNS[i % 4];
        around(x, y, r * 1.5, (px, py) => {
          blob(c, px + r * 0.2, py + r * 0.3, r * 1.08, r * 1.05, "rgba(8, 22, 12, 0.5)");
          blob(c, px, py, r, r * 0.95, shade(dark, 0.56));
          for (let j = 0; j < 120; j++) {
            const a = rand(i + 24, j) * TAU, q = Math.sqrt(rand(i + 25, j)) * r * 1.04, lx = Math.cos(a) * q, ly = Math.sin(a) * q;
            const lit = clamp(0.4 - (lx * 0.34 + ly * 0.44) / r + (rand(i + 26, j) - 0.5) * 0.5);
            blob(c, px + lx, py + ly, 3.2, 1.5, shade(mix(dark, light, lit * 0.7), 0.66), rand(i + 27, j) * TAU);
          }
        });
      });
    });

  return { LOOKS, lookOf, hasDrawing, keyOf, roomOf, paint, meadow, forest };
})();
