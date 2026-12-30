// The people: the farmer, and at the market the ones who sell and who buy. Each
// one is a small skeleton with clothes on, so a pose can turn into another one.
//
// They are 1 unit tall, with the feet at 0, 0 and y down. They look to the right.

const FARMER = {
  skin: [214, 160, 118], hair: [28, 24, 26], cut: "short", top: [176, 178, 180], bottom: [92, 112, 66], camo: true,
  shoes: [44, 62, 46], sleeves: false,
};
const SKINS = [[224, 172, 130], [208, 152, 108], [232, 186, 148], [192, 136, 96]];
const HAIRS = [[28, 24, 26], [46, 32, 26], [96, 88, 86]];
const COATS = [[214, 66, 118], [124, 82, 150], [190, 98, 48], [52, 112, 176], [222, 168, 52], [168, 46, 52], [70, 130, 108], [230, 176, 186], [88, 92, 112]];
const TROUSERS = [[38, 40, 48], [56, 60, 84], [84, 70, 62], [172, 40, 48], [44, 72, 64]];

const pickOf = (list, dice) => list[Math.floor(dice * list.length) % list.length];
// Always the same person for the same seed
const personOf = (seed) => {
  const dice = (i) => rand(seed, i + 700);
  return {
    skin: pickOf(SKINS, dice(1)), hair: pickOf(HAIRS, dice(2)), cut: pickOf(["short", "long", "bun", "long"], dice(3)),
    top: pickOf(COATS, dice(4)), bottom: pickOf(TROUSERS, dice(5)), shoes: [50, 46, 48], sleeves: dice(6) < 0.85,
    hat: pickOf(["cone", "cone", "helmet", "sun", null, null, null], dice(7)), bag: dice(8) < 0.45,
    size: 0.93 + 0.12 * dice(9),
  };
};

/* ---------- Poses ---------- */

// hip, shoulder, head, then knee and foot, elbow and hand of the far and the
// near side
const pose = (hip, shoulder, head, ...limbs) => [hip, shoulder, head, ...limbs];
const STANDING = pose([0, -0.46], [0, -0.77], [0.01, -0.9],
  [0.045, -0.24], [0.045, -0.015], [-0.035, -0.23], [-0.045, 0], [0.08, -0.62], [0.09, -0.48], [-0.09, -0.61], [-0.07, -0.47]);
const SQUATTING = pose([-0.1, -0.17], [-0.02, -0.46], [0.02, -0.6],
  [0.17, -0.29], [0.1, -0.02], [0.14, -0.27], [0.04, 0], [0.13, -0.36], [0.25, -0.3], [0.09, -0.33], [0.22, -0.26]);
const BENDING = pose([-0.08, -0.46], [0.18, -0.62], [0.3, -0.67],
  [0.03, -0.24], [0.02, -0.015], [-0.05, -0.23], [-0.08, 0], [0.26, -0.43], [0.31, -0.25], [0.2, -0.42], [0.26, -0.22]);
const LIFTING = pose([-0.02, -0.45], [-0.03, -0.76], [-0.02, -0.89],
  [0.07, -0.23], [0.05, -0.015], [-0.05, -0.23], [-0.08, 0], [0.08, -0.86], [0.13, -1.02], [0.03, -0.87], [0.1, -1.0]);
const STRIKING = pose([-0.05, -0.43], [0.1, -0.68], [0.2, -0.78],
  [0.07, -0.23], [0.07, -0.015], [-0.07, -0.22], [-0.12, 0], [0.22, -0.56], [0.33, -0.42], [0.18, -0.54], [0.3, -0.39]);
const REACHING = pose([0, -0.46], [0.02, -0.77], [0.04, -0.9],
  [0.045, -0.24], [0.045, -0.015], [-0.035, -0.23], [-0.045, 0], [0.13, -0.66], [0.26, -0.66], [0.1, -0.63], [0.24, -0.62]);

const mixPose = (a, b, t) => a.map(([x, y], i) => [lerp(x, b[i][0], t), lerp(y, b[i][1], t)]);

const walkingPose = (phase) => {
  const body = STANDING.map((p) => [...p]);
  const bounce = Math.abs(Math.cos(phase)) * 0.012;
  for (const i of [0, 1, 2]) body[i][1] -= bounce;
  [[3, 4, 7, 8, 0], [5, 6, 9, 10, Math.PI]].forEach(([knee, foot, elbow, hand, half]) => {
    const swing = Math.sin(phase + half);
    const lift = Math.max(0, Math.cos(phase + half));
    body[knee] = [swing * 0.09 + 0.02 + lift * 0.03, -0.24 - lift * 0.02];
    body[foot] = [swing * 0.18 - lift * 0.02, -lift * 0.05];
    body[elbow] = [-swing * 0.08, -0.62];
    body[hand] = [-swing * 0.15 + 0.04, -0.49];
  });
  return body;
};

/* ---------- Drawing ---------- */

const limb = (c, points, width, color) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = css(color);
  c.lineWidth = width;
  c.stroke();
};
const blob = (c, x, y, rx, ry, color, turn = 0) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fillStyle = css(color);
  c.fill();
};

const CAMO_SPOTS = [[0.25, -0.2, [60, 78, 44]], [0.55, 0.22, [140, 150, 92]], [0.8, -0.1, [54, 62, 40]]];

const drawHat = (c, hat, x, y, turn) => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  if (hat === "cone") {
    c.beginPath();
    c.moveTo(-0.16, -0.015);
    c.quadraticCurveTo(-0.06, -0.09, 0, -0.135);
    c.quadraticCurveTo(0.06, -0.09, 0.16, -0.015);
    c.quadraticCurveTo(0, 0.035, -0.16, -0.015);
    c.fillStyle = "#ead9ae";
    c.fill();
    c.beginPath();
    c.moveTo(0, -0.135);
    c.quadraticCurveTo(0.06, -0.09, 0.16, -0.015);
    c.quadraticCurveTo(0.09, 0.012, 0.03, 0.01);
    c.fillStyle = "rgba(120, 88, 40, 0.28)";
    c.fill();
    c.beginPath();
    for (const k of [0.33, 0.62, 0.86]) {
      c.moveTo(-0.155 * k, -0.135 + 0.118 * k);
      c.quadraticCurveTo(0, -0.135 + 0.155 * k, 0.155 * k, -0.135 + 0.118 * k);
    }
    c.strokeStyle = "rgba(130, 98, 50, 0.45)";
    c.lineWidth = 0.005;
    c.stroke();
  } else if (hat === "helmet") {
    c.beginPath();
    c.arc(0, -0.012, 0.09, Math.PI * 0.98, TAU + 0.06);
    c.closePath();
    c.fillStyle = "#d5dade";
    c.fill();
    c.fillStyle = "#6d7680";
    c.fillRect(-0.092, -0.02, 0.2, 0.014);
  } else if (hat === "sun") {
    blob(c, 0.005, -0.012, 0.135, 0.032, [226, 214, 184]);
    blob(c, 0, -0.045, 0.08, 0.05, [236, 226, 200]);
    c.fillStyle = "#a35a48";
    c.fillRect(-0.078, -0.04, 0.156, 0.016);
  }
  c.restore();
};

// look: colors and clothes, see FARMER. back: seen from behind. side: -1 looks
// to the left. hold(c, body): draws what is in the hands
const drawPerson = (c, x, y, size, body, look, { side = 1, back = false, hold = null, carry = null } = {}) => {
  const [hip, shoulder, head, kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB] = body;
  const { skin, top, bottom, shoes, hair } = look;
  const dark = (color, k = 0.78) => shade(color, k);
  c.save();
  c.translate(x, y);
  c.scale(size * side, size);
  c.lineCap = c.lineJoin = "round";
  const lean = Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]);
  const across = [Math.cos(lean), Math.sin(lean)];
  const beside = ([px, py], by) => [px + across[0] * by, py + across[1] * by];

  const arm = (elbow, hand, from, k) => {
    limb(c, [from, elbow, hand], 0.05, dark(skin, k));
    if (look.sleeves) limb(c, [from, elbow, [lerp(elbow[0], hand[0], 0.75), lerp(elbow[1], hand[1], 0.75)]], 0.064, dark(top, k));
    else limb(c, [from, [lerp(from[0], elbow[0], 0.7), lerp(from[1], elbow[1], 0.7)]], 0.068, dark(top, k));
    blob(c, hand[0], hand[1], 0.028, 0.028, dark(skin, k));
  };
  const leg = (knee, foot, from, k) => {
    limb(c, [from, knee, foot], 0.09, dark(bottom, k));
    if (look.camo)
      for (const [t, by, color] of CAMO_SPOTS) {
        const [a, b, q] = t < 0.5 ? [from, knee, t * 2] : [knee, foot, t * 2 - 1];
        blob(c, lerp(a[0], b[0], q) + by * 0.08, lerp(a[1], b[1], q), 0.02, 0.028, dark(color, k), by * 4);
      }
    limb(c, [[foot[0], foot[1] - 0.03], [foot[0] - 0.005, foot[1] - 0.018], [foot[0] + 0.055, foot[1] - 0.014]], 0.05, dark(shoes, k));
  };

  // the far side is darker
  arm(elbowA, handA, beside(shoulder, 0.045), 0.76);
  leg(kneeA, footA, beside(hip, 0.03), 0.74);
  if (carry && !back) carry(c, body);
  leg(kneeB, footB, beside(hip, -0.03), 1);

  // body
  c.beginPath();
  const corners = [beside(shoulder, 0.095), beside(hip, 0.082), beside(hip, -0.085), beside(shoulder, -0.1)];
  corners.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
  c.fillStyle = c.strokeStyle = css(top);
  c.lineWidth = 0.045;
  c.fill();
  c.stroke();
  c.beginPath(); // its shadow
  [beside(shoulder, 0.108), beside(hip, 0.1), beside(hip, 0.03), beside(shoulder, 0.065)].forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
  c.fillStyle = "rgba(20, 12, 30, 0.14)";
  c.fill();
  if (look.bag) {
    limb(c, [beside(shoulder, -0.07), beside(hip, 0.07)], 0.012, [40, 34, 36]);
    const [bx, by] = beside(hip, 0.075);
    blob(c, bx, by, 0.045, 0.036, [46, 40, 44]);
  }

  // head
  const [hx, hy] = head;
  limb(c, [shoulder, [lerp(shoulder[0], hx, 0.6), lerp(shoulder[1], hy, 0.6)]], 0.055, dark(skin, 0.85));
  const tilt = lean * 0.55;
  c.save();
  c.translate(hx, hy);
  c.rotate(tilt);
  if (look.cut === "bun") blob(c, -0.085, -0.03, 0.036, 0.036, dark(hair, 0.9));
  if (look.cut === "long") blob(c, -0.035, 0.035, 0.07, 0.1, dark(hair, 0.85));
  blob(c, 0, 0, 0.07, 0.082, skin);
  if (back) blob(c, 0, -0.008, 0.077, 0.082, hair);
  else {
    // hair: over the front and behind the ear
    c.beginPath();
    c.moveTo(-0.045, 0.045);
    c.bezierCurveTo(-0.105, 0.02, -0.1, -0.1, -0.005, -0.1);
    c.bezierCurveTo(0.07, -0.1, 0.09, -0.05, 0.072, -0.018);
    c.bezierCurveTo(0.05, -0.05, 0.02, -0.052, -0.012, -0.045);
    c.bezierCurveTo(-0.03, -0.02, -0.03, 0.02, -0.045, 0.045);
    c.fillStyle = css(hair);
    c.fill();
    blob(c, -0.022, 0.006, 0.013, 0.018, dark(skin, 0.88));
    blob(c, 0.022, -0.004, 0.0075, 0.011, [40, 26, 24]);
    blob(c, 0.053, -0.004, 0.0065, 0.011, [40, 26, 24]);
    c.beginPath();
    c.arc(0.036, 0.026, 0.02, 0.25, Math.PI - 0.5);
    c.strokeStyle = "rgba(130, 50, 44, 0.85)";
    c.lineWidth = 0.007;
    c.stroke();
  }
  if (look.hat) drawHat(c, look.hat, 0.004, -0.035, 0);
  c.restore();

  if (carry && back) carry(c, body);
  if (hold) hold(c, body);
  arm(elbowB, handB, beside(shoulder, -0.055), 1);
  c.restore();
};

// The tall basket of the farmer, with its mouth at 0, 0
const drawBasketTall = (c, w, h, full = 0) => {
  c.save();
  c.beginPath();
  c.moveTo(-w * 0.5, 0);
  c.lineTo(-w * 0.38, h);
  c.quadraticCurveTo(0, h * 1.08, w * 0.38, h);
  c.lineTo(w * 0.5, 0);
  c.closePath();
  const straw = c.createLinearGradient(-w / 2, 0, w / 2, 0);
  straw.addColorStop(0, "#a87a48");
  straw.addColorStop(0.35, "#b98a55");
  straw.addColorStop(1, "#6f4a2a");
  c.fillStyle = straw;
  c.fill();
  c.clip();
  // woven: short stitches, every row moved half a step
  c.beginPath();
  const rows = 11, stitches = 12;
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < stitches; i++) {
      const y = ((r + 0.5) / rows) * h, half = lerp(0.5, 0.38, r / rows) * w;
      const t = ((i + (r % 2) / 2) / stitches) * 2 - 1;
      c.moveTo(t * half, y);
      c.lineTo((t + 1.1 / stitches) * half, y + h * 0.015);
    }
  c.strokeStyle = "rgba(60, 34, 16, 0.5)";
  c.lineWidth = h * 0.028;
  c.stroke();
  c.restore();
  // the mouth
  c.beginPath();
  c.ellipse(0, 0, w * 0.5, w * 0.15, 0, 0, TAU);
  c.fillStyle = "#3a2415";
  c.fill();
  if (full > 0) {
    c.save();
    c.beginPath();
    c.ellipse(0, 0, w * 0.48, w * 0.14, 0, 0, TAU);
    c.rect(-w, -w, w * 2, w);
    c.clip();
    for (let i = 0; i < Math.min(9, full); i++) {
      const x = (rand(5, i) - 0.5) * w * 0.68, y = (rand(6, i) - 0.6) * w * 0.14;
      blob(c, x, y, w * 0.105, w * 0.1, shade([240, 216, 166], 0.86 + 0.2 * rand(7, i)));
    }
    c.restore();
  }
  c.beginPath();
  c.ellipse(0, 0, w * 0.5, w * 0.15, 0, 0, TAU);
  c.strokeStyle = "#c79a62";
  c.lineWidth = h * 0.045;
  c.stroke();
};
