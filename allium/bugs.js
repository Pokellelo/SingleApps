// The insects: what each one does and how it is drawn. They look to the right,
// centered, with the feet towards +y. A body is about 2.5 units long.

/* ---------- Drawing helpers ---------- */

const oval = (c, x, y, rx, ry, color, turn = 0) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fill();
};

// lines = [[x, y, x, y, ...], ...]
const strokes = (c, color, width, lines) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  for (const l of lines) {
    c.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]);
  }
  c.stroke();
};

// Three legs per side; b.steps makes them walk
const legs = (c, b, color, { width = 0.12, from = 0.2, reach = 0.8, drop = 0.85, y = 0.1 } = {}) => {
  const lines = [];
  for (let i = 0; i < 6; i++) {
    const row = (i >> 1) - 1;
    const swing = b.dead ? 0 : Math.sin(b.steps + i * 2.1) * 0.2;
    const foot = row * reach + (i % 2) * 0.18 + swing;
    lines.push([row * from, y, foot * 0.8, y + (drop - y) * 0.35, foot * 1.1, drop]);
  }
  strokes(c, color, width, lines);
};

const wing = (c, b, x, y, length, width, turn, color, veins) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn + (b.dead ? 0 : Math.sin(b.flap) * 0.28));
  oval(c, -length / 2, 0, length / 2, width, color);
  if (veins)
    strokes(c, veins, 0.03, [
      [0, 0, -length * 0.95, 0],
      [-length * 0.15, 0, -length * 0.7, -width * 0.7],
      [-length * 0.3, 0, -length * 0.8, width * 0.6],
    ]);
  c.restore();
};

const caterpillar = (c, b, { color, dark, head, parts = 8, thick = 0.42, detail }) => {
  const spots = [];
  for (let i = 0; i < parts; i++) {
    const wave = b.dead ? 0 : Math.sin(b.steps * 0.5 - i * 0.8) * 0.11;
    spots.push([-1.35 + (i * 2.4) / (parts - 1), wave]);
  }
  strokes(c, dark, 0.14, spots.map(([x, y]) => [x, y + thick * 0.6, x + 0.03, y + thick * 1.35]));
  spots.forEach(([x, y], i) => {
    const r = thick * (i ? 1 : 0.8);
    oval(c, x, y, 0.27, r, dark);
    oval(c, x + 0.02, y - 0.04, 0.23, r * 0.9, color);
    if (detail) detail(x, y, i);
  });
  const [x, y] = spots[parts - 1];
  oval(c, x + 0.24, y, 0.28, thick * 0.8, head);
  oval(c, x + 0.36, y - 0.1, 0.06, 0.07, "#111");
};

/* ---------- Good bugs, the ones to play with ---------- */

// zone: "top", "under" or "both". prey takes double damage.
const GOOD_BUGS = {
  ladybug: {
    name: "Ladybug", zone: "top", speed: 2.2, size: 0.21, flies: true,
    prey: ["aphids", "mites", "whiteflies"],
    draw(c, b) {
      legs(c, b, "#1a1a1a", { from: 0.4, drop: 0.8 });
      strokes(c, "#1a1a1a", 0.07, [[1.05, -0.2, 1.4, -0.55], [1.1, -0.1, 1.5, -0.3]]);
      oval(c, 0.88, 0.02, 0.36, 0.36, "#1a1a1a");
      oval(c, 0, 0.12, 1, 0.45, "#1a1a1a");
      c.fillStyle = "#d8261c";
      c.beginPath();
      c.ellipse(-0.05, 0.22, 1.02, 1.02, 0, Math.PI, TAU);
      c.fill();
      for (const [x, y, r] of [[-0.6, -0.2, 0.16], [-0.1, -0.45, 0.2], [0.4, -0.2, 0.17], [-0.2, 0.02, 0.14]])
        oval(c, x, y, r, r, "#1a1a1a");
      oval(c, 0.2, -0.58, 0.2, 0.08, "rgba(255,255,255,0.45)", 0.4);
      oval(c, 0.95, -0.13, 0.1, 0.1, "white");
    },
  },
  mantis: {
    name: "Praying Mantis", zone: "top", speed: 1.8, size: 0.26, flies: true,
    prey: ["hornworm", "cabbageworm", "squashbug"],
    draw(c, b) {
      const swing = b.dead ? 0 : Math.sin(b.steps) * 0.12;
      strokes(c, "#6f9a2e", 0.08, [
        [-0.3, 0.15, -0.8 + swing, -0.25, -1.1 + swing, 0.85], [0, 0.15, -0.3 - swing, -0.2, -0.45 - swing, 0.85],
        [0.1, 0.1, 0.45 + swing, 0, 0.35 + swing, 0.85],
      ]);
      oval(c, -0.75, 0.12, 0.95, 0.24, "#8fbf3f", -0.12);
      oval(c, -0.8, 0.02, 0.95, 0.15, "#b0d765", -0.12);
      strokes(c, "#8fbf3f", 0.24, [[0, 0.02, 0.85, -0.75]]);
      const grab = b.eating ? Math.sin(b.steps * 5) * 0.18 : 0;
      strokes(c, "#7cab33", 0.14, [[0.72, -0.6, 1.05, -0.12, 1.4 + grab, -0.62, 1.55 + grab, -0.25]]);
      strokes(c, "#6f9a2e", 0.05, [[1, -1.1, 1.35, -1.55], [0.92, -1.1, 1.05, -1.65]]);
      c.fillStyle = "#a4cf55";
      c.beginPath();
      c.moveTo(0.72, -1.12);
      c.lineTo(1.22, -1.05);
      c.lineTo(1.12, -0.68);
      c.fill();
      oval(c, 1.12, -1, 0.12, 0.14, "#4d6b1e");
    },
  },
  lacewing: {
    name: "Lacewing", zone: "top", speed: 2.5, size: 0.23, flies: true,
    prey: ["aphids", "whiteflies", "mites"],
    draw(c, b) {
      legs(c, b, "#9dc96a", { width: 0.06, drop: 0.7 });
      strokes(c, "#9dc96a", 0.04, [[1, -0.1, 1.7, -0.75], [1, -0.05, 1.9, -0.45]]);
      wing(c, b, 0.35, -0.1, 2.1, 0.36, 0.55, "rgba(214,245,205,0.55)", "rgba(110,170,90,0.8)");
      oval(c, -0.45, 0, 0.85, 0.14, "#a9d873");
      oval(c, 0.45, -0.02, 0.36, 0.2, "#8cc152");
      oval(c, 0.9, -0.03, 0.2, 0.2, "#b5e07f");
      wing(c, b, 0.4, -0.12, 2.3, 0.42, 0.28, "rgba(226,250,218,0.6)", "rgba(110,170,90,0.8)");
      oval(c, 0.98, -0.08, 0.1, 0.11, "#d9a520");
    },
  },
  hoverfly: {
    name: "Hoverfly", zone: "top", speed: 3, size: 0.21, flies: true,
    prey: ["aphids"],
    draw(c, b) {
      legs(c, b, "#7a5a1c", { width: 0.07, drop: 0.7 });
      wing(c, b, 0.3, -0.25, 1.7, 0.3, 0.75, "rgba(230,240,250,0.5)", "rgba(90,80,60,0.6)");
      oval(c, -0.75, 0.05, 0.85, 0.34, "#f0b429", -0.08);
      strokes(c, "#2b2115", 0.14, [[-0.35, -0.2, -0.35, 0.32], [-0.75, -0.2, -0.75, 0.36], [-1.12, -0.12, -1.12, 0.3]]);
      oval(c, 0.25, -0.05, 0.45, 0.42, "#6e5120");
      oval(c, 0.2, -0.2, 0.3, 0.16, "#a5823a");
      oval(c, 0.82, -0.02, 0.3, 0.34, "#e0b040");
      oval(c, 0.85, -0.1, 0.24, 0.27, "#7d2315");
      wing(c, b, 0.35, -0.3, 1.8, 0.32, 0.45, "rgba(236,244,252,0.6)", "rgba(90,80,60,0.6)");
    },
  },
  wasp: {
    name: "Parasitic Wasp", zone: "both", speed: 2.6, size: 0.22, flies: true,
    prey: ["hornworm", "cutworm", "cabbageworm"],
    draw(c, b) {
      legs(c, b, "#1c1512", { width: 0.08, reach: 1, drop: 0.95 });
      strokes(c, "#1c1512", 0.07, [[1.15, -0.2, 1.6, -0.6], [1.15, -0.15, 1.7, -0.35]]);
      strokes(c, "#1c1512", 0.1, [[0, 0, -0.6, -0.12]]);
      oval(c, -1.05, -0.05, 0.55, 0.26, "#d9661f", -0.15);
      oval(c, -1.42, 0.02, 0.24, 0.18, "#1c1512", -0.15);
      oval(c, 0.35, -0.05, 0.46, 0.3, "#26201c");
      oval(c, 0.98, -0.05, 0.27, 0.29, "#26201c");
      oval(c, 1.06, -0.1, 0.09, 0.14, "#8a7a66");
      wing(c, b, 0.35, -0.25, 1.7, 0.24, 0.45, "rgba(222,170,92,0.6)", "rgba(90,50,20,0.7)");
    },
  },
  beetle: {
    name: "Ground Beetle", zone: "under", speed: 1.9, size: 0.22,
    prey: ["cutworm", "ant"],
    draw(c, b) {
      legs(c, b, "#1d120d", { width: 0.12, from: 0.4, reach: 0.95 });
      const chew = b.eating ? Math.sin(b.steps * 5) * 0.08 : 0;
      strokes(c, "#1d120d", 0.07, [[1.2, -0.1, 1.55, -0.5, 1.9, -0.45]]);
      strokes(c, "#5a3524", 0.1, [[1.3, 0.02, 1.62, -0.06 - chew], [1.3, 0.12, 1.62, 0.16 + chew]]);
      oval(c, -0.45, -0.05, 1, 0.5, "#2c1c17");
      strokes(c, "#6b4536", 0.05, [[-1.3, -0.15, -0.5, -0.38, 0.35, -0.3], [-1.35, 0, -0.5, -0.18, 0.4, -0.12], [-1.3, 0.14, -0.5, 0.04, 0.4, 0.06]]);
      oval(c, 0.62, -0.02, 0.36, 0.4, "#3a241c");
      oval(c, 1.12, 0.02, 0.28, 0.26, "#2c1c17");
      oval(c, -0.3, -0.36, 0.5, 0.06, "rgba(255,235,220,0.45)", -0.03);
      oval(c, 1.2, -0.06, 0.06, 0.06, "#e8c08a");
    },
  },
  tachinid: {
    name: "Tachinid Fly", zone: "top", speed: 2.8, size: 0.21, flies: true,
    prey: ["squashbug", "japanese", "hornworm"],
    draw(c, b) {
      legs(c, b, "#1a1614", { width: 0.09 });
      wing(c, b, 0.2, -0.3, 1.6, 0.34, 0.7, "rgba(190,195,200,0.45)", "rgba(50,45,40,0.6)");
      const bristles = [];
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (1.02 + i * 0.1);
        bristles.push([-0.65 + Math.cos(a) * 0.6, 0.02 + Math.sin(a) * 0.4, -0.7 + Math.cos(a) * 0.95, Math.sin(a) * 0.68]);
      }
      strokes(c, "#1a1614", 0.05, bristles);
      oval(c, -0.65, 0.02, 0.75, 0.48, "#c96a1e");
      oval(c, -0.65, -0.12, 0.7, 0.26, "#221a16");
      oval(c, 0.25, -0.05, 0.48, 0.44, "#3a3633");
      strokes(c, "#8d8780", 0.05, [[0, -0.35, 0.5, -0.35], [-0.05, -0.2, 0.6, -0.2]]);
      oval(c, 0.85, 0, 0.3, 0.34, "#c9bfae");
      oval(c, 0.86, -0.07, 0.22, 0.26, "#8e1f16");
      wing(c, b, 0.25, -0.35, 1.7, 0.36, 0.4, "rgba(205,210,215,0.55)", "rgba(50,45,40,0.6)");
    },
  },
  dragonfly: {
    name: "Dragonfly", zone: "top", speed: 3.5, size: 0.25, flies: true,
    prey: ["whiteflies"],
    draw(c, b) {
      legs(c, b, "#3a1d12", { width: 0.06, from: 0.12, reach: 0.35, drop: 0.6 });
      wing(c, b, 0.35, -0.2, 1.7, 0.2, 1.25, "rgba(225,238,248,0.5)", "rgba(80,60,50,0.6)");
      wing(c, b, 0.65, -0.2, 1.8, 0.2, 1.75, "rgba(225,238,248,0.5)", "rgba(80,60,50,0.6)");
      strokes(c, "#8c3a1f", 0.17, [[0.2, 0, -1.7, 0.08]]);
      strokes(c, "#4a1d10", 0.18, [-0.3, -0.7, -1.1, -1.5].map((x) => [x, 0.03, x - 0.06, 0.03]));
      oval(c, 0.5, -0.03, 0.42, 0.28, "#6d2f1a");
      oval(c, 1.02, -0.03, 0.26, 0.27, "#7fa650");
      oval(c, 1.02, -0.1, 0.22, 0.18, "#a63c22");
      wing(c, b, 0.4, -0.22, 1.8, 0.21, 0.95, "rgba(236,246,252,0.6)", "rgba(80,60,50,0.6)");
      wing(c, b, 0.7, -0.22, 1.9, 0.21, 2.05, "rgba(236,246,252,0.6)", "rgba(80,60,50,0.6)");
    },
  },
};

/* ---------- Pests ---------- */

// eats: "bulb", "neck" (just under the surface), "stem" or "flower"
// seconds: to finish a healthy plant alone. weight: how often it comes.
const PESTS = {
  ant: {
    name: "Ants", zone: "under", eats: "bulb", hits: 3, seconds: 40, speed: 0.75, size: 0.2, weight: 4,
    draw(c, b) {
      legs(c, b, "#7c2a14", { width: 0.13 });
      const chew = b.eating ? Math.sin(b.steps * 5) * 0.1 : 0;
      strokes(c, "#7c2a14", 0.13, [
        [0.95, -0.25, 1.3, -0.75, 1.65, -0.55 + chew], [0.95, -0.25, 1.3, -0.45, 1.65, -0.25 + chew],
      ]);
      oval(c, -0.85, -0.08, 0.62, 0.42, "#a83c1e");
      oval(c, 0, 0, 0.36, 0.25, "#c04c28");
      oval(c, 0.75, -0.08, 0.36, 0.32, "#cf5a32");
      oval(c, 0.85, -0.14, 0.08, 0.08, "#1c0a05");
    },
  },
  cutworm: {
    name: "Cutworms", zone: "under", eats: "neck", hits: 4, seconds: 30, speed: 0.5, size: 0.23, weight: 2,
    draw(c, b) {
      caterpillar(c, b, {
        color: "#a39a8c", dark: "#5e554b", head: "#7a4a26", parts: 9,
        detail: (x, y) => oval(c, x, y - 0.18, 0.18, 0.06, "#d3cabb"),
      });
    },
  },
  aphids: {
    name: "Aphids", zone: "top", eats: "stem", hits: 2, seconds: 60, speed: 0.45, size: 0.2, weight: 1,
    draw(c, b) {
      for (const [x, y, k] of [[-0.95, 0.2, 0.9], [-0.35, -0.35, 0.8], [0.05, 0.28, 1.1], [0.55, -0.25, 0.85], [0.98, 0.22, 0.95]]) {
        c.save();
        c.translate(x, y + (b.dead ? 0 : Math.sin(b.steps + x * 5) * 0.05));
        c.scale(0.42 * k, 0.42 * k);
        legs(c, b, "#7d9420", { width: 0.12, drop: 0.95 });
        oval(c, -0.2, 0, 0.8, 0.58, "#c3da3c");
        oval(c, 0.55, 0.02, 0.35, 0.35, "#d6e65c");
        strokes(c, "#7d9420", 0.1, [[-0.75, -0.3, -1.05, -0.6], [0.7, -0.2, 1.1, -0.7]]);
        oval(c, 0.7, -0.05, 0.1, 0.1, "#222");
        c.restore();
      }
    },
  },
  squashbug: {
    name: "Squash Bugs", zone: "top", eats: "stem", hits: 3, seconds: 45, speed: 0.7, size: 0.2, weight: 1,
    draw(c, b) {
      legs(c, b, "#4b3420", { from: 0.35, reach: 1.1, drop: 1, width: 0.13 });
      strokes(c, "#4b3420", 0.09, [[1.05, -0.1, 1.4, -0.6, 1.85, -0.6]]);
      c.fillStyle = "#6e5033";
      c.beginPath();
      c.moveTo(1, 0);
      c.lineTo(0.5, -0.5);
      c.lineTo(-0.7, -0.45);
      c.lineTo(-1.4, 0.02);
      c.lineTo(-0.7, 0.36);
      c.lineTo(0.5, 0.32);
      c.fill();
      strokes(c, "#c58a45", 0.09, [[-1.2, 0.12, -0.7, 0.3, 0.3, 0.28]]);
      strokes(c, "#3f2b1a", 0.06, [[0.4, -0.42, 0.1, 0, -1.2, 0], [0.1, 0, 0.35, 0.28]]);
      oval(c, 1.02, 0, 0.22, 0.18, "#4b3420");
    },
  },
  hornworm: {
    name: "Tomato Hornworms", zone: "top", eats: "stem", hits: 4, seconds: 28, speed: 0.5, size: 0.26, weight: 1,
    draw(c, b) {
      strokes(c, "#a83a4a", 0.12, [[-1.4, -0.3, -1.75, -0.8]]);
      caterpillar(c, b, {
        color: "#8cc63f", dark: "#5a8f27", head: "#a6d65c", thick: 0.5,
        detail: (x, y, i) => {
          if (i) strokes(c, "#f2f7dc", 0.06, [[x - 0.1, y - 0.2, x + 0.1, y + 0.2]]);
          oval(c, x + 0.08, y + 0.28, 0.05, 0.05, "#2f4d12");
        },
      });
    },
  },
  japanese: {
    name: "Japanese Beetles", zone: "top", eats: "flower", hits: 3, seconds: 38, speed: 1.2, size: 0.19, weight: 1, flies: true,
    draw(c, b) {
      legs(c, b, "#1f3d22", { from: 0.4, width: 0.13 });
      strokes(c, "#1f3d22", 0.08, [[1.15, -0.1, 1.45, -0.4]]);
      oval(c, -0.3, 0, 0.95, 0.6, "#8a3d1c");
      oval(c, -0.25, -0.16, 0.8, 0.36, "#c06a35");
      strokes(c, "#6e2c12", 0.05, [[-1.15, -0.1, 0.4, -0.2], [-1.1, 0.1, 0.45, 0.08]]);
      for (const x of [-0.9, -0.55, -0.2]) oval(c, x, 0.42, 0.09, 0.09, "white");
      oval(c, 0.66, -0.02, 0.4, 0.48, "#1f7a3e");
      oval(c, 0.66, -0.2, 0.25, 0.14, "#6fd08a");
      oval(c, 1.08, 0.04, 0.24, 0.27, "#175a2d");
    },
  },
  mites: {
    name: "Spider Mites", zone: "top", eats: "stem", hits: 2, seconds: 60, speed: 0.5, size: 0.2, weight: 1,
    draw(c, b) {
      strokes(c, "rgba(255,255,255,0.45)", 0.03, [
        [-1.4, -0.7, 0, 0.9, 1.4, -0.6], [-1.2, 0.8, 0, -0.9, 1.3, 0.8], [-1.4, 0, 1.4, 0.1],
      ]);
      for (const [x, y, k] of [[-0.8, 0.1, 1], [0, -0.35, 0.85], [0.75, 0.15, 1.1], [0.05, 0.42, 0.8]]) {
        c.save();
        c.translate(x, y);
        c.scale(0.42 * k, 0.42 * k);
        legs(c, b, "#7a1d14", { reach: 0.95, drop: 1, width: 0.1 });
        legs(c, b, "#7a1d14", { reach: 1.2, drop: 0.5, width: 0.1 });
        oval(c, 0, 0, 0.78, 0.62, "#c2372a");
        oval(c, -0.1, -0.2, 0.4, 0.2, "#e0705f");
        oval(c, 0.6, -0.05, 0.09, 0.09, "#200");
        c.restore();
      }
    },
  },
  whiteflies: {
    name: "Whiteflies", zone: "top", eats: "stem", hits: 2, seconds: 60, speed: 1.4, size: 0.2, weight: 1, flies: true,
    draw(c, b) {
      for (const [x, y, k] of [[-0.75, 0.15, 0.9], [0.1, -0.4, 0.8], [0.7, 0.2, 1]]) {
        c.save();
        c.translate(x, y);
        c.scale(0.55 * k, 0.55 * k);
        legs(c, b, "#c9a94c", { width: 0.08, drop: 0.7 });
        oval(c, 0.1, 0.05, 0.75, 0.24, "#f0d774");
        oval(c, 0.8, 0, 0.24, 0.24, "#f0d774");
        oval(c, 0.88, -0.05, 0.08, 0.1, "#a02a1a");
        wing(c, b, 0.6, -0.1, 2, 0.45, 0.22, "#dcebf0");
        wing(c, b, 0.6, -0.05, 1.9, 0.38, 0.02, "#f8fdff");
        c.restore();
      }
    },
  },
  cabbageworm: {
    name: "Cabbage Worms", zone: "top", eats: "stem", hits: 3, seconds: 45, speed: 0.55, size: 0.22, weight: 1,
    draw(c, b) {
      caterpillar(c, b, {
        color: "#ead95a", dark: "#8d8a34", head: "#2c2c22", thick: 0.36, parts: 9,
        detail: (x, y) => {
          oval(c, x, y - 0.17, 0.09, 0.08, "#23231c");
          oval(c, x + 0.05, y + 0.1, 0.07, 0.07, "#23231c");
          strokes(c, "#55552f", 0.03, [[x, y - 0.3, x - 0.05, y - 0.58]]);
        },
      });
    },
  },
};

/* ---------- One insect on the screen ---------- */

// b: { angle, flip, steps, flap, eating, stun, dead }, size in px per unit
const drawBug = (c, kind, x, y, size, b, alpha = 1) => {
  c.save();
  c.globalAlpha = alpha;
  c.translate(x + (b.stun ? Math.sin(b.stun * 60) * size * 0.2 : 0), y);
  c.rotate(-b.angle);
  // on its back when it is dead
  c.scale(size, b.flip !== b.dead ? -size : size);
  kind.draw(c, b);
  c.restore();
};

// Which way up: the feet have to point to (fx, fy) of the screen
const flipFor = (angle, fx, fy) => Math.sin(angle) * fx + Math.cos(angle) * fy < 0;
