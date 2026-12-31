// The people: the farmer, and at the market the ones who sell and who buy. Each
// one is a small skeleton with clothes on, so a pose can turn into another one.
//
// They are 1 unit tall, with the feet at 0, 0 and y down. They look to the right.

// Blond hair that goes back with the wind, and a loose dark blue jacket with red
// sleeves and gold edges over a white shirt
// (what else the farmer can wear is in clothes.js)
const FARMER = {
  id: "farmer", skin: [242, 192, 152], hair: [246, 224, 148], eyes: [228, 164, 36], cut: "swept", earring: [72, 196, 188],
  top: [78, 84, 116], sleeve: [214, 74, 74], farSleeve: [236, 232, 240], sleeves: true, loose: true, shirt: [244, 240, 244], trim: [250, 206, 92],
  bottom: [98, 72, 108], slim: true, shoes: [92, 48, 62],
};
const SKINS = [[224, 172, 130], [208, 152, 108], [232, 186, 148], [192, 136, 96]];
const HAIRS = [[44, 36, 50], [84, 52, 42], [150, 142, 150], [58, 44, 74]];
const EYES = [[112, 70, 44], [84, 58, 52], [150, 104, 48], [82, 116, 92], [84, 104, 150]];
const BOOTS = [[74, 48, 58], [98, 62, 46], [52, 52, 72]];
const SHIRTS = [[240, 232, 220], [214, 222, 236], [250, 226, 176]];
const TRIMS = [[248, 206, 92], [240, 232, 220], [226, 128, 96]];
const COATS = [[214, 66, 118], [124, 82, 150], [190, 98, 48], [52, 112, 176], [222, 168, 52], [168, 46, 52], [70, 130, 108], [230, 176, 186], [88, 92, 112]];
const TROUSERS = [[38, 40, 48], [56, 60, 84], [84, 70, 62], [172, 40, 48], [44, 72, 64]];

const pickOf = (list, dice) => list[Math.floor(dice * list.length) % list.length];
// Always the same person for the same seed
const personOf = (seed) => {
  const dice = (i) => rand(seed, i + 700);
  return {
    id: seed,
    skin: pickOf(SKINS, dice(1)), hair: pickOf(HAIRS, dice(2)), eyes: pickOf(EYES, dice(13)), fringe: Math.floor(dice(14) * 3), cut: pickOf(["short", "long", "bun", "long"], dice(3)),
    top: pickOf(COATS, dice(4)), bottom: pickOf(TROUSERS, dice(5)), shoes: pickOf(BOOTS, dice(10)), sleeves: dice(6) < 0.85,
    shirt: pickOf(SHIRTS, dice(11)), trim: pickOf(TRIMS, dice(12)),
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

// Pixel art moves in steps, and each step is one picture that is kept
const inSteps = (t, steps) => Math.round(t * steps) / steps;
const mixPose = (a, b, t) => a.map(([x, y], i) => [lerp(x, b[i][0], t), lerp(y, b[i][1], t)]);

const WALK_FRAMES = 12; // for two steps

const walkingPose = (time) => {
  const phase = (Math.round((time / TAU) * WALK_FRAMES) / WALK_FRAMES) * TAU;
  const body = STANDING.map((p) => [...p]);
  const bounce = Math.abs(Math.cos(phase)) * 0.02;
  [0, 0.035, 0.055].forEach((lean, i) => {
    body[i][0] += lean;
    body[i][1] -= bounce;
  });
  [[3, 4, 7, 8, 0], [5, 6, 9, 10, Math.PI]].forEach(([knee, foot, elbow, hand, half]) => {
    const swing = Math.sin(phase + half);
    const lift = Math.max(0, Math.cos(phase + half));
    body[knee] = [swing * 0.1 + 0.03 + lift * 0.05, -0.24 - lift * 0.03];
    body[foot] = [swing * 0.2 - lift * 0.06, -lift * 0.08];
    body[elbow] = [-swing * 0.1, -0.61];
    body[hand] = [-swing * 0.17 + 0.06, -0.49 - Math.max(0, -swing) * 0.04];
  });
  return body;
};

/* ---------- Pixel art ---------- */

// Each person is drawn once for each pose, big and smooth, and then turned into
// a small picture with hard pixels, few colors and a dark line around it. After
// that a frame only has to put the picture in its place.

const ART = 120; // pixels for the height of a person, enough for a face
const SMOOTH = 2; // times bigger when it is drawn, before the pixels are chosen
const LINE = 1 / 96;
const INK = [44, 24, 42];
const MOST_SPRITES = 260;
const BOX = { left: 0.55, right: 0.95, up: 1.6, down: 0.1 }; // in units, with room for the tools
const ART_W = Math.round((BOX.left + BOX.right) * ART);
const ART_H = Math.round((BOX.up + BOX.down) * ART);

// The shadows are not only darker, they go to purple
// The skin is warmer in the shadow, k: 0 to 1
const skinShade = (skin, k) => mix(skin, [160, 66, 78], k);
const tone = (color, k) => mix(shade(color, k), [70, 34, 92], (1 - k) * 0.45);

const blob = (c, x, y, rx, ry, color, turn = 0) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fillStyle = css(color);
  c.fill();
};
const limb = (c, points, width, color) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = css(color);
  c.lineWidth = width;
  c.stroke();
};
const shapeOf = (c, points, color, line = null) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (line) {
    c.strokeStyle = css(line);
    c.lineWidth = LINE * 2;
    c.stroke();
  }
  c.fillStyle = css(color);
  c.fill();
};
// A limb that gets thinner: a radius for each point
const taper = (c, points, radius, color, grow = 0) => {
  c.fillStyle = css(color);
  c.beginPath();
  points.forEach(([x, y], i) => {
    const r = radius[i] + grow;
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, TAU);
  });
  c.fill();
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const a = Math.atan2(by - ay, bx - ax) + Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a);
    const p = radius[i - 1] + grow, q = radius[i] + grow;
    c.beginPath();
    c.moveTo(ax + ux * p, ay + uy * p);
    c.lineTo(bx + ux * q, by + uy * q);
    c.lineTo(bx - ux * q, by - uy * q);
    c.lineTo(ax - ux * p, ay - uy * p);
    c.fill();
  }
};
// With its line, its shadow behind and its light in front
const roundLimb = (c, points, radius, color) => {
  taper(c, points, radius, tone(color, 0.42), LINE);
  taper(c, points, radius, tone(color, 0.74));
  taper(c, points.map(([x, y]) => [x + 0.011, y - 0.004]), radius.map((r) => r * 0.68), color);
};

const CAMO_SPOTS = [[0.2, -0.2, 0.62], [0.42, 0.25, 1.4], [0.6, -0.15, 0.6], [0.74, 0.2, 1.35]];

const drawHat = (c, hat) => {
  // in the units of the head: 1 is its radius
  if (hat === "cone") {
    shapeOf(c, [[-1.95, -0.2], [-0.1, -1.9], [0.1, -1.9], [1.95, -0.2], [0.9, 0.05], [-0.9, 0.05]], [196, 158, 98]);
    shapeOf(c, [[-0.9, -0.3], [0, -1.8], [1.8, -0.24], [0.8, -0.08]], [236, 212, 152]);
    shapeOf(c, [[0.3, -0.35], [0.1, -1.6], [1.1, -0.65], [0.95, -0.35]], [252, 238, 192]);
  } else if (hat === "helmet") {
    shapeOf(c, [[-1.25, -0.2], [-1.2, -0.85], [-0.7, -1.4], [0.1, -1.55], [0.8, -1.25], [1.1, -0.7], [1.1, -0.3]], [150, 162, 184]);
    shapeOf(c, [[-0.6, -0.4], [-0.6, -1.15], [0.1, -1.45], [0.75, -1.15], [1, -0.7], [1, -0.4]], [222, 230, 236]);
    shapeOf(c, [[-1.25, -0.38], [1.45, -0.38], [1.4, -0.12], [-1.25, -0.12]], [84, 90, 112]);
  } else if (hat === "sun") {
    shapeOf(c, [[-0.95, -0.4], [-0.75, -1.3], [0.7, -1.35], [0.95, -0.4]], [236, 222, 180]);
    shapeOf(c, [[-0.95, -0.4], [-0.75, -1.3], [-0.35, -1.32], [-0.45, -0.4]], [196, 170, 128]);
    shapeOf(c, [[-0.98, -0.75], [0.95, -0.75], [0.98, -0.4], [-0.98, -0.4]], [178, 74, 74]);
    shapeOf(c, [[-1.75, -0.12], [-1.2, -0.48], [1.3, -0.48], [1.8, -0.15], [0.9, 0.02], [-0.9, 0.02]], [214, 192, 144]);
  } else if (hat === "wool") {
    blob(c, -0.25, -1.85, 0.42, 0.4, [244, 238, 226]);
    shapeOf(c, [[-1.2, -0.45], [-1.1, -1.15], [-0.6, -1.6], [0.2, -1.65], [0.85, -1.2], [1.05, -0.5]], [168, 44, 48]);
    shapeOf(c, [[-0.5, -0.55], [-0.4, -1.3], [0.2, -1.5], [0.75, -1.1], [0.95, -0.5]], [212, 70, 62]);
    shapeOf(c, [[-1.3, -0.75], [1.1, -0.85], [1.15, -0.4], [-1.28, -0.28]], [244, 238, 226]);
  } else if (hat === "rain") {
    shapeOf(c, [[-1.1, -0.4], [-0.95, -1.3], [-0.3, -1.65], [0.5, -1.5], [0.98, -0.95], [1.05, -0.4]], [206, 146, 28]);
    shapeOf(c, [[-0.45, -0.45], [-0.35, -1.35], [0.4, -1.4], [0.85, -0.9], [0.95, -0.45]], [250, 212, 74]);
    shapeOf(c, [[-2, 0.3], [-1.25, -0.6], [1.15, -0.65], [1.55, -0.3], [0.9, -0.2], [-0.9, -0.1]], [236, 184, 44]);
  }
};

// The hair in front: its dark shape and the one in the light over it. The locks end over the eyebrows, and one goes down between the eyes
const SWEPT = [
  (w) => [
    [0.98, 0.16], [1.12, -0.5], [0.95, -1.12], [0.42, -1.52], [-0.35, -1.58], [-1.02, -1.24], [-1.2 - w * 0.1, -0.5], [-1.04, 0.2], [-0.82, 0.62], [-0.78, -0.1],
    [-0.6, -0.3], [-0.44, 0.52], [-0.28, -0.22], [0.02, 0.05], [0.15, -0.34], [0.4, 0.2], [0.5, -0.3], [0.74, -0.04], [0.86, -0.36],
  ],
  (w) => [
    [0.98, -0.2], [1, -0.55], [0.85, -1.04], [0.38, -1.4], [-0.35, -1.46], [-0.95, -1.14], [-1.08 - w * 0.1, -0.5], [-0.95, 0.05], [-0.72, -0.5], [-0.52, -0.42],
    [-0.42, 0.26], [-0.27, -0.46], [-0.02, -0.12], [0.13, -0.58], [0.37, 0], [0.46, -0.5], [0.7, -0.2], [0.84, -0.56],
  ],
];
const crownOf = (w, grow) => [[1.04 * grow, -0.5], [0.94 * grow, -1.1 * grow], [0.4, -1.44 * grow], [-0.35, -1.48 * grow], [-0.98 * grow, -1.16 * grow], [-1.16 * grow - w * 0.1, -0.45]];
const FRINGES = [
  // parted at one side
  [
    (w) => [...crownOf(w, 1), [-1.02, 0.3], [-0.8, 0.66], [-0.78, -0.15], [-0.56, -0.35], [-0.46, 0.42], [-0.3, -0.1], [0.02, -0.02], [0.4, -0.28], [0.62, -0.62], [0.78, -0.3], [0.94, 0.2]],
    (w) => [...crownOf(w, 0.9), [-0.92, 0.05], [-0.7, -0.5], [-0.46, -0.45], [-0.38, 0], [-0.24, -0.34], [0.02, -0.28], [0.36, -0.52], [0.56, -0.9], [0.8, -0.55]],
  ],
  // straight over the eyebrows
  [
    (w) => [...crownOf(w, 1), [-1.04, 0.35], [-0.8, 0.8], [-0.76, -0.1], [-0.56, -0.3], [-0.46, 0.5], [-0.32, -0.06], [-0.1, 0.04], [0.06, -0.12], [0.24, 0.06], [0.42, -0.1], [0.58, 0.06], [0.76, -0.12], [0.96, 0.12]],
    (w) => [...crownOf(w, 0.9), [-0.92, 0.1], [-0.7, -0.45], [-0.48, -0.4], [-0.4, 0.04], [-0.28, -0.3], [-0.1, -0.18], [0.06, -0.4], [0.24, -0.16], [0.42, -0.4], [0.58, -0.18], [0.78, -0.45]],
  ],
  // locks that fall in the middle
  [
    (w) => [...crownOf(w, 1), [-1.1, 0.1], [-0.84, 0.5], [-0.76, -0.2], [-0.56, -0.35], [-0.48, 0.3], [-0.28, -0.3], [0.04, 0.02], [0.14, -0.3], [0.42, 0.36], [0.46, -0.2], [0.7, -0.45], [0.8, 0], [0.98, -0.1]],
    (w) => [...crownOf(w, 0.9), [-0.95, -0.1], [-0.7, -0.55], [-0.46, -0.5], [-0.4, -0.02], [-0.22, -0.55], [0, -0.24], [0.14, -0.6], [0.38, 0.08], [0.42, -0.42], [0.66, -0.75], [0.82, -0.5]],
  ],
];

const STRANDS = [[[-0.2, -1.32], [-0.55, -0.98], [-0.66, -0.6]], [[-0.04, -1.34], [-0.2, -0.95], [-0.24, -0.6]], [[0.1, -1.34], [0.36, -0.98], [0.46, -0.62]], [[0.34, -1.28], [0.72, -0.92], [0.84, -0.6]]];
// The light on the hair, in short lines around the head: x, y and how long
const SHINE = [[-0.86, -0.72, 0.14], [-0.74, -0.86, 0.2], [-0.46, -0.94, 0.16], [-0.34, -0.98, 0.24], [-0.06, -1, 0.18], [0.1, -1, 0.28], [0.22, -0.98, 0.18], [0.52, -0.92, 0.22], [0.64, -0.88, 0.16], [0.86, -0.72, 0.12]];

// wind: how much the hair goes back
const drawHeadOf = (c, look, wind) => {
  const { skin, hair, cut, hat } = look;
  const deep = tone(hair, 0.6), light = mix(hair, [250, 240, 244], 0.32);
  const w = wind * 0.9;
  if (cut === "long") {
    shapeOf(c, [[-0.2, -0.9], [-1.15, -0.5], [-1.3 - w * 0.5, 0.6], [-1.5 - w, 1.55], [-0.95 - w * 0.7, 1.4], [-0.75 - w * 0.5, 1.85], [-0.35 - w * 0.2, 1.25], [0.1, 0.9]], deep, INK);
    shapeOf(c, [[-0.7, -0.6], [-1.05, 0.2], [-1.15 - w * 0.7, 1.2], [-0.7 - w * 0.4, 1.0], [-0.4, 0.5]], hair);
  }
  if (cut === "swept") {
    // long locks to the back, behind the face
    shapeOf(c, [
      [0.2, -1.3], [-0.9, -1.25], [-1.6 - w * 0.4, -0.85], [-2.25 - w, -0.25], [-1.65 - w * 0.4, -0.2], [-2.05 - w * 0.9, 0.5], [-1.35 - w * 0.3, 0.4],
      [-1.45 - w * 0.5, 1.05], [-0.8, 0.75], [-0.55, 1.05], [-0.2, 0.4],
    ], deep, INK);
    shapeOf(c, [[-0.2, -1.1], [-1.1, -0.95], [-1.95 - w * 0.9, -0.32], [-1.3, -0.4], [-1.75 - w * 0.8, 0.32], [-0.95, 0.05], [-1.15 - w * 0.4, 0.75], [-0.5, 0.3]], hair);
  }
  if (cut === "bun") {
    blob(c, -1.15, -0.75, 0.55, 0.55, INK);
    blob(c, -1.15, -0.75, 0.44, 0.44, deep);
    blob(c, -1.1, -0.85, 0.26, 0.24, hair);
  }
  // the face, a bit turned to us, with a small chin. The eyes come at the end, see drawFace()
  shapeOf(c, [[-0.64, -0.7], [0.88, -0.7], [0.98, -0.05], [0.97, 0.34], [0.87, 0.66], [0.58, 0.95], [0.24, 0.97], [-0.18, 0.8], [-0.54, 0.5]], skin);
  shapeOf(c, [[-0.64, -0.1], [-0.52, -0.1], [-0.47, 0.42], [-0.12, 0.74], [0.26, 0.9], [0.24, 0.97], [-0.18, 0.8], [-0.56, 0.5]], skinShade(skin, SKIN_DARK));
  shapeOf(c, [[-0.6, -0.6], [0.92, -0.6], [0.98, -0.28], [0.6, -0.2], [0.2, -0.24], [-0.45, -0.14]], skinShade(skin, SKIN_DARK)); // under the hair
  // the ear
  shapeOf(c, [[-0.84, -0.02], [-0.66, -0.12], [-0.5, 0], [-0.5, 0.26], [-0.64, 0.42], [-0.78, 0.24]], skin);
  limb(c, [[-0.7, 0.08], [-0.64, 0.18]], 0.1, skinShade(skin, 0.6));
  if (look.earring) blob(c, -0.64, 0.56, 0.1, 0.15, look.earring);
  const [dark, bright] = cut === "swept" ? SWEPT : FRINGES[look.fringe || 0];
  shapeOf(c, dark(w), deep);
  shapeOf(c, bright(w), hair);
  for (const strand of STRANDS) limb(c, strand, 0.055, deep);
  for (const [x, y, long] of SHINE) limb(c, [[x, y], [x + 0.03, y + long]], 0.085, light);
  if (hat) drawHat(c, hat);
};

const drawBody = (c, body, look, { hold, headOnly }) => {
  const [hip, shoulder, head, kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB] = body;
  const { skin, top, bottom, shoes } = look;
  const lean = Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]);
  const across = [Math.cos(lean), Math.sin(lean)];
  const wind = clamp(Math.abs(footA[0] - footB[0]) * 2.2 - 0.3, 0, 1); // the clothes move with the steps
  // a place on the body: t 0 at the hip and 1 at the shoulder, by to the front
  const on = (t, by) => [lerp(hip[0], shoulder[0], t) + across[0] * by, lerp(hip[1], shoulder[1], t) + across[1] * by];

  const arm = (elbow, hand, from, far) => {
    const sleeve = far ? look.farSleeve || look.sleeve || top : look.sleeve || top;
    const cloth = far ? tone(sleeve, 0.72) : sleeve, bare = far ? tone(skin, 0.74) : skin;
    if (look.sleeves) {
      const wrist = [lerp(elbow[0], hand[0], 0.62), lerp(elbow[1], hand[1], 0.62)];
      roundLimb(c, [wrist, hand], [0.02, 0.024], bare);
      roundLimb(c, [from, elbow, wrist], [0.038, 0.034, 0.034], cloth);
      // the cuff
      c.lineCap = "butt";
      limb(c, [[lerp(elbow[0], hand[0], 0.66), lerp(elbow[1], hand[1], 0.66)], [lerp(elbow[0], hand[0], 0.84), lerp(elbow[1], hand[1], 0.84)]], 0.064, far ? tone(look.trim, 0.68) : look.trim);
      c.lineCap = "round";
    } else {
      roundLimb(c, [from, elbow, hand], [0.03, 0.026, 0.021], bare);
      roundLimb(c, [from, [lerp(from[0], elbow[0], 0.72), lerp(from[1], elbow[1], 0.72)]], [0.04, 0.043], cloth);
    }
  };
  const leg = (knee, foot, from, far) => {
    const cloth = far ? tone(bottom, 0.66) : bottom, boot = far ? tone(shoes, 0.72) : shoes;
    const ankle = [foot[0], foot[1] - 0.035];
    if (look.shorts) {
      roundLimb(c, [from, knee, ankle], [0.042, 0.03, 0.022], far ? tone(skin, 0.74) : skin);
      roundLimb(c, [from, [lerp(from[0], knee[0], 0.86), lerp(from[1], knee[1], 0.86)]], [0.052, 0.046], cloth);
    } else roundLimb(c, [from, knee, ankle], look.slim ? [0.05, 0.036, 0.026] : [0.056, 0.044, 0.032], cloth);
    if (look.camo)
      for (const [t, by, k] of CAMO_SPOTS) {
        const [a, b, q] = t < 0.5 ? [from, knee, t * 2] : [knee, ankle, t * 2 - 1];
        blob(c, lerp(a[0], b[0], q) + by * 0.09, lerp(a[1], b[1], q), 0.017, 0.026, k < 1 ? tone(cloth, k) : shade(cloth, k), by * 4);
      }
    // the boot: the heel goes up when the foot is behind
    const top = look.shorts ? 0.86 : look.slim ? 0.3 : 0.62;
    roundLimb(c, [[lerp(knee[0], ankle[0], top), lerp(knee[1], ankle[1], top)], ankle], [0.037, look.slim ? 0.029 : 0.034], boot);
    c.save();
    c.translate(ankle[0], ankle[1]);
    c.rotate(clamp((knee[0] - foot[0]) * 3 - 0.15, 0, 0.7));
    shapeOf(c, [[-0.036, -0.012], [0.03, -0.012], [0.085, 0.014], [0.09, 0.034], [-0.036, 0.034]], tone(boot, 0.7), tone(boot, 0.42));
    shapeOf(c, [[-0.01, -0.01], [0.03, -0.01], [0.082, 0.014], [0.05, 0.02], [-0.01, 0.014]], boot);
    c.restore();
  };

  if (!headOnly) {
    arm(elbowA, handA, on(0.93, 0.05), true);
    leg(kneeA, footA, on(0.02, 0.024), true);
    leg(kneeB, footB, on(0.02, -0.022), false);

    const line = tone(top, 0.42), dark = tone(top, 0.74);
    if (look.loose) {
      // it only hangs from the shoulders: the shirt is seen, and the wind takes it
      const fly = 0.035 + wind * 0.2, up = wind * 0.3, low = squatOf(body) ? 0.05 : -0.2;
      const red = look.sleeve, gold = look.trim;
      shapeOf(c, [on(1, -0.03), on(1.02, 0.03), on(0.96, 0.08), on(0.45, 0.058), on(-0.04, 0.066), on(-0.04, -0.06), on(0.45, -0.05)], look.shirt, line);
      shapeOf(c, [on(0.5, 0), on(0.4, 0.056), on(-0.04, 0.066), on(-0.04, 0)], tone(look.shirt, 0.84));
      shapeOf(c, [on(-0.02, 0.066), on(-0.02, -0.05), on(-0.09, -0.05), on(-0.09, 0.066)], INK);
      // the red inside, under the blue
      shapeOf(c, [on(0.98, -0.04), on(0.7, 0.01), on(low, 0), on(low - 0.09 + up, -0.1 - fly), on(low + 0.1 + up, -0.15 - fly), on(0.5, -0.09)], tone(red, 0.7), INK);
      shapeOf(c, [on(1.03, -0.075), on(1.06, 0), on(0.98, 0.03), on(0.5, 0.004), on(low + 0.06, -0.018), on(low + up, -0.11 - fly), on(low + 0.2 + up, -0.16 - fly), on(0.5, -0.1)], top, line);
      shapeOf(c, [on(0.9, -0.085), on(0.5, -0.06), on(low + 0.12 + up * 0.5, -0.05 - fly * 0.5), on(low + up, -0.11 - fly), on(low + 0.2 + up, -0.16 - fly), on(0.5, -0.1)], dark);
      shapeOf(c, [on(1.03, 0.005), on(0.97, 0.04), on(0.5, 0.022), on(low + 0.07, 0.004), on(low + 0.06, -0.024), on(0.5, -0.008)], red);
      limb(c, [on(low + 0.07, 0), on(low + 0.03 + up * 0.5, -0.055 - fly * 0.5), on(low + 0.02 + up, -0.11 - fly)], LINE * 1.6, gold);
    } else if (look.sleeves) {
      // an open jacket, with its tail behind
      const tail = 0.03 + wind * 0.1;
      const hem = squatOf(body) ? -0.02 : -0.3;
      shapeOf(c, [on(1, -0.07), on(1.04, 0.02), on(0.97, 0.085), on(0.45, 0.062), on(hem, 0.085), on(hem - 0.04, -0.03), on(hem + wind * 0.08, -0.085 - tail), on(0.4, -0.075)], dark, line);
      shapeOf(c, [on(1, 0.02), on(0.97, 0.07), on(0.45, 0.056), on(-0.06, 0.062), on(-0.06, 0.028), on(0.5, 0.03)], look.shirt);
      shapeOf(c, [on(1.02, -0.02), on(1.02, 0.02), on(0.5, 0.032), on(hem, 0.03), on(hem, -0.045), on(0.4, -0.045)], top);
      limb(c, [on(1.02, 0.03), on(0.72, 0.034)], LINE * 2, look.trim);
    } else {
      shapeOf(c, [on(1, -0.075), on(1.04, 0), on(0.97, 0.085), on(0.45, 0.07), on(-0.1, 0.082), on(-0.14, 0), on(-0.1, -0.086), on(0.45, -0.07)], dark, line);
      shapeOf(c, [on(1.02, -0.03), on(1.02, 0.02), on(0.95, 0.078), on(0.45, 0.062), on(-0.02, 0.07), on(0.3, -0.005), on(0.6, -0.04)], top);
      shapeOf(c, [on(0.2, -0.05), on(0.32, 0.02), on(0.24, 0.022)], dark); // a fold
    }
    if (look.bag) {
      limb(c, [on(1, -0.06), on(0.05, 0.06)], LINE * 1.6, INK);
      const [bx, by] = on(0, 0.07);
      blob(c, bx, by, 0.055, 0.046, INK);
      blob(c, bx, by, 0.043, 0.034, [122, 78, 52]);
      blob(c, bx + 0.008, by - 0.01, 0.026, 0.014, [168, 112, 70]);
    }
    const neck = [lerp(shoulder[0], head[0], 0.55), lerp(shoulder[1], head[1], 0.55)];
    limb(c, [on(1.02, 0.008), neck], 0.056, skinShade(skin, 0.5));
    if (look.sleeves) limb(c, [on(1.05, -0.055), on(1.09, 0.012), on(1, 0.055)], LINE * 2.4, look.trim); // the collar
    if (look.scarf) {
      const [nx, ny] = on(1.08, -0.05);
      shapeOf(c, [[nx, ny - 0.02], [nx - 0.09 - wind * 0.08, ny + 0.05], [nx - 0.13 - wind * 0.1, ny + 0.17 - wind * 0.12], [nx - 0.07 - wind * 0.08, ny + 0.18 - wind * 0.1], [nx + 0.02, ny + 0.05]], tone(look.scarf, 0.74), INK);
      limb(c, [on(1.08, -0.06), on(1.12, 0.012), on(1.02, 0.065)], 0.062, tone(look.scarf, 0.74));
      limb(c, [on(1.1, -0.04), on(1.13, 0.02), on(1.05, 0.06)], 0.036, look.scarf);
    }
  }
  c.save();
  c.translate(head[0], head[1] - HEAD_LIFT);
  c.rotate(headOnly ? 0 : headTurn(body));
  c.scale(HEAD_SIZE, HEAD_SIZE);
  c.lineWidth = LINE * 2;
  drawHeadOf(c, look, wind);
  c.restore();

  if (headOnly) return;
  if (hold) hold(c, body);
  arm(elbowB, handB, on(0.93, -0.045), false);
};
const HEAD_SIZE = 0.124;
const HEAD_LIFT = 0.02; // it is bigger than what the poses were made for
const SKIN_DARK = 0.32;
const headTurn = ([hip, shoulder]) => Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]) * 0.4;
const squatOf = ([hip]) => hip[1] > -0.3;

/* ---------- From behind ---------- */

// Only the farmer is seen from behind, with the hands at the ropes of the basket.
// The same joints as in the other poses, but the far side is the left one
const FROM_BEHIND = pose([0, -0.46], [0, -0.77], [0, -0.9],
  [-0.056, -0.24], [-0.066, 0], [0.056, -0.24], [0.066, 0], [-0.165, -0.61], [-0.1, -0.7], [0.165, -0.61], [0.1, -0.7]);
const BEHIND_BREATH = pose([0, -0.46], [0, -0.785], [0, -0.915],
  [-0.056, -0.24], [-0.066, 0], [0.056, -0.24], [0.066, 0], [-0.172, -0.62], [-0.1, -0.715], [0.172, -0.62], [0.1, -0.715]);

const drawHeadBehind = (c, { skin, hair, hat }) => {
  const deep = tone(hair, 0.6), light = mix(hair, [255, 250, 230], 0.45);
  shapeOf(c, [[-0.42, 0.4], [0.42, 0.4], [0.46, 1.2], [-0.46, 1.2]], tone(skin, 0.74));
  for (const side of [-1, 1]) blob(c, side * 1.02, 0.12, 0.2, 0.3, side < 0 ? tone(skin, 0.74) : skin);
  // all of it goes back and down, in locks
  shapeOf(c, [
    [-1.1, -0.35], [-0.95, -1.02], [-0.42, -1.46], [0.36, -1.48], [0.92, -1.06], [1.12, -0.35], [1.3, 0.34], [0.92, 0.26], [0.84, 0.72], [0.46, 0.5],
    [0.14, 0.92], [-0.2, 0.54], [-0.6, 0.8], [-0.84, 0.32], [-1.3, 0.42],
  ], deep, INK);
  shapeOf(c, [
    [-0.85, -0.3], [-0.72, -0.95], [-0.25, -1.34], [0.36, -1.36], [0.84, -0.95], [1, -0.3], [1.08, 0.16], [0.74, 0], [0.7, 0.46], [0.42, 0.18],
    [0.12, 0.62], [-0.12, 0.2], [-0.48, 0.52], [-0.54, 0], [-0.95, 0.18],
  ], hair);
  for (const [x0, y0, x, y] of [[-0.42, -0.5, -0.5, 0.15], [0.02, -0.25, 0, 0.3], [0.5, -0.55, 0.58, 0.1]]) limb(c, [[x0, y0], [x, y]], 0.12, deep);
  shapeOf(c, [[-0.4, -0.85], [-0.1, -1.18], [0.4, -1.18], [0.7, -0.8], [0.35, -0.95], [0.05, -0.92]], light);
  if (hat === "rain") {
    // its longer side covers the neck
    shapeOf(c, [[-1.05, -0.3], [-0.9, -1.25], [-0.3, -1.65], [0.35, -1.65], [0.92, -1.25], [1.05, -0.3]], [206, 146, 28]);
    shapeOf(c, [[-0.5, -0.4], [-0.4, -1.3], [0.3, -1.45], [0.75, -1.1], [0.9, -0.4]], [250, 212, 74]);
    shapeOf(c, [[-1.55, 0.1], [-1.1, -0.5], [1.1, -0.5], [1.55, 0.1], [0.75, 0.62], [-0.75, 0.62]], [236, 184, 44]);
    shapeOf(c, [[-1.55, 0.1], [-0.75, 0.62], [0.75, 0.62], [1.55, 0.1], [0.7, 0.36], [-0.7, 0.36]], [206, 146, 28]);
  } else if (hat) drawHat(c, hat);
};

const drawBodyBehind = (c, body, look) => {
  const [hip, shoulder, head, kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB] = body;
  const { skin, top, bottom, shoes } = look, sleeve = look.sleeve || top;
  const [, up] = shoulder, low = hip[1];
  const sides = [[-1, kneeA, footA, elbowA, handA], [1, kneeB, footB, elbowB, handB]];
  // the light comes from the right, like in the other views
  const lit = (color, side) => (side < 0 ? tone(color, 0.8) : color);

  for (const [side, , , elbow, hand] of sides) roundLimb(c, [elbow, hand], look.sleeves ? [0.034, 0.03] : [0.027, 0.022], lit(look.sleeves ? sleeve : skin, side));
  for (const [side, knee, foot] of sides) {
    const from = [side * 0.045, low], ankle = [foot[0], foot[1] - 0.035], boot = lit(shoes, side);
    if (look.shorts) {
      roundLimb(c, [from, knee, ankle], [0.045, 0.032, 0.024], lit(skin, side));
      roundLimb(c, [from, [lerp(from[0], knee[0], 0.86), lerp(from[1], knee[1], 0.86)]], [0.056, 0.052], lit(bottom, side));
    } else roundLimb(c, [from, knee, ankle], [0.054, 0.042, 0.032], lit(bottom, side));
    const from2 = look.shorts ? 0.8 : 0.4;
    roundLimb(c, [[lerp(knee[0], ankle[0], from2), lerp(knee[1], ankle[1], from2)], ankle], [0.038, 0.034], boot);
    // the heel, and the toes that look a bit to the side
    const [x, y] = ankle;
    shapeOf(c, [[x - 0.034, y], [x + 0.034, y], [x + 0.036 + Math.max(0, side) * 0.018, y + 0.034], [x - 0.036 + Math.min(0, side) * 0.018, y + 0.034]], tone(boot, 0.66), tone(boot, 0.42));
  }

  const line = tone(top, 0.42), dark = tone(top, 0.74);
  const hem = low + (look.loose ? 0.1 : look.sleeves ? 0.12 : 0.035), wide = look.loose ? 0.135 : look.sleeves ? 0.118 : 0.096;
  shapeOf(c, [[-0.05, up - 0.035], [0.05, up - 0.035], [0.115, up + 0.005], [0.105, up + 0.14], [wide, hem], [0, hem + 0.016], [-wide, hem], [-0.105, up + 0.14], [-0.115, up + 0.005]], dark, line);
  shapeOf(c, [[-0.03, up - 0.03], [0.05, up - 0.03], [0.108, up + 0.008], [0.098, up + 0.14], [wide - 0.008, hem - 0.004], [-wide * 0.35, hem + 0.008], [-0.045, up + 0.16]], top);
  if (look.sleeves) {
    limb(c, [[0, low - 0.02], [0, hem + 0.008]], LINE * 1.4, line); // it is open below
    if (look.loose) limb(c, [[-wide + 0.008, hem - 0.006], [0, hem + 0.008], [wide - 0.008, hem - 0.006]], LINE * 1.6, look.trim);
  } else limb(c, [[-0.05, hem - 0.05], [0.02, hem - 0.03]], LINE * 1.4, dark); // a fold
  for (const [side, , , elbow] of sides) {
    const from = [side * 0.098, up + 0.03], end = look.sleeves ? 1 : 0.72;
    if (!look.sleeves) roundLimb(c, [from, elbow], [0.03, 0.027], lit(skin, side));
    roundLimb(c, [from, [lerp(from[0], elbow[0], end), lerp(from[1], elbow[1], end)]], look.sleeves ? [0.042, 0.036] : [0.042, 0.043], lit(sleeve, side));
  }
  c.save();
  c.translate(head[0], head[1] - HEAD_LIFT);
  c.scale(HEAD_SIZE, HEAD_SIZE);
  c.lineWidth = LINE * 2;
  drawHeadBehind(c, look);
  c.restore();
  if (look.scarf) {
    limb(c, [[-0.066, up - 0.034], [0, up - 0.018], [0.066, up - 0.034]], 0.062, tone(look.scarf, 0.74));
    limb(c, [[-0.05, up - 0.042], [0.01, up - 0.028], [0.066, up - 0.042]], 0.034, look.scarf);
  } else if (look.sleeves) limb(c, [[-0.05, up - 0.03], [0, up - 0.018], [0.05, up - 0.03]], LINE * 2.4, look.trim); // the collar
};

/* ---------- The pictures ---------- */

const bigPicture = document.createElement("canvas");
bigPicture.width = ART_W * SMOOTH;
bigPicture.height = ART_H * SMOOTH;
const bigCtx = bigPicture.getContext("2d", { willReadFrequently: true });

// Each pixel takes the color that is seen the most in its place, not a mix
const choosePixels = () => {
  const from = new Uint32Array(bigCtx.getImageData(0, 0, bigPicture.width, bigPicture.height).data.buffer);
  const to = new ImageData(ART_W, ART_H), out = new Uint32Array(to.data.buffer), wide = bigPicture.width;
  const isSeen = (color) => color >>> 24 > 127;
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      // SMOOTH is 2: four colors
      const i = (y * wide + x) * 2, a = from[i], b = from[i + 1], c = from[i + wide], d = from[i + wide + 1];
      if (!(a | b | c | d) || isSeen(a) + isSeen(b) + isSeen(c) + isSeen(d) < 2) continue;
      const best = isSeen(a) && (a === b || a === c || a === d) ? a : isSeen(b) && (b === c || b === d) ? b : isSeen(c) ? c : isSeen(d) ? d : a;
      out[y * ART_W + x] = (best | 0xff000000) >>> 0;
    }
  return { to, out };
};
const pixelOf = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

// The eyes, in pixels: K lashes, W white, G white in the shadow, D the dark edge
// of the color, L its light below, P the middle, H a small light.
// The far eye is narrower
const EYE_NEAR = [".KKKKKK", "KKHDDDK", ".GDPPDG", ".WDLLDW", "..DLLD."];
const EYE_FAR = ["KKKKKK", "GHDDDK", "GDPPDG", "WDLLDW", ".DLLD."];
const SHUT_NEAR = [".......", ".......", ".......", "K.....K", ".KKKKK."];
const SHUT_FAR = ["......", "......", "......", "K....K", ".KKKK."];
// Straight, and a bit lower near the nose
const BROW_NEAR = ["BBB...", ".BBBBB"], BROW_FAR = ["..BBB", "BBBB."];

const drawFace = (out, body, look, { asleep, headOnly }) => {
  const [hx, hy] = [body[2][0], body[2][1] - HEAD_LIFT], turn = headOnly ? 0 : headTurn(body), cos = Math.cos(turn), sin = Math.sin(turn);
  const { skin, hair, eyes = EYES[0] } = look;
  const pixel = (color) => pixelOf(color.map((v) => Math.round(clamp(v, 0, 255))));
  // the canvas rounds the colors down
  const skins = [skin, skinShade(skin, SKIN_DARK)].map((s) => pixelOf(s.map(Math.floor)));
  const colors = {
    K: [40, 24, 38], W: [240, 236, 242], G: [186, 178, 196], D: mix(shade(eyes, 0.5), [60, 30, 30], 0.25), L: mix(eyes, [255, 226, 120], 0.3), P: [38, 24, 34], H: [255, 255, 255],
    B: tone(hair, 0.42), M: mix(skinShade(skin, 0.8), [70, 34, 40], 0.4), N: skinShade(skin, 0.42), T: mix(skin, [255, 250, 244], 0.65), R: mix(skin, [255, 132, 132], 0.34),
  };
  // x, y: of its corner in the head. Each part stays straight, but it goes where
  // the head turns
  const put = (rows, x, y) => {
    const px = Math.round((BOX.left + hx + (x * cos - y * sin) * HEAD_SIZE) * ART), py = Math.round((BOX.up + hy + (x * sin + y * cos) * HEAD_SIZE) * ART);
    rows.forEach((row, j) => [...row].forEach((letter, i) => {
      const at = (py + j) * ART_W + px + i;
      // only on the skin: the hair, or a hand, can be in front
      if (letter !== "." && skins.includes(out[at])) out[at] = pixel(colors[letter]);
    }));
  };
  put(["RRR"], -0.3, 0.5);
  put(["RR"], 0.76, 0.5);
  put(asleep ? SHUT_NEAR : EYE_NEAR, -0.36, 0.02);
  put(asleep ? SHUT_FAR : EYE_FAR, 0.44, 0.02);
  put(BROW_NEAR, -0.28, -0.22);
  put(BROW_FAR, 0.5, -0.22);
  put(["T.", "NN"], 0.32, 0.46);
  put(["....N", "MMMM."], 0.24, 0.66);
};

// Spots of soil on the clothes, only over what is already drawn
const drawMud = (c, body, much, back) => {
  c.globalCompositeOperation = "source-atop";
  body.forEach(([x, y], i) => {
    if (i === 2) return; // not on the eyes
    for (let k = 0; k < much; k++) {
      const r = 0.012 + 0.014 * rand(371 + k, i);
      blob(c, x + (rand(372 + k, i) - 0.5) * 0.13, y + (rand(381 + k, i) - 0.4) * 0.13, r * 1.3, r, k % 2 ? [92, 60, 40] : [122, 84, 54]);
    }
  });
  if (much > 1 && !back) blob(c, body[2][0] - 0.01, body[2][1] + 0.052, 0.022, 0.012, [122, 84, 54]);
  c.globalCompositeOperation = "source-over";
};

const makeSprite = (body, look, options) => {
  const c = bigCtx, k = ART * SMOOTH;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, bigPicture.width, bigPicture.height);
  c.setTransform(k, 0, 0, k, BOX.left * k, BOX.up * k);
  c.lineCap = c.lineJoin = "round";
  c.save();
  (options.back ? drawBodyBehind : drawBody)(c, body, look, options);
  if (look.mud && !options.headOnly) drawMud(c, body, look.mud, options.back);
  options.carry?.(c, body);
  c.restore();
  const { to, out } = choosePixels();
  if (!options.back) drawFace(out, body, look, options);
  // the line around
  const solid = out.map((color) => (color ? 1 : 0)), ink = pixelOf(INK);
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const i = y * ART_W + x;
      if (solid[i]) continue;
      if ((x && solid[i - 1]) || (x < ART_W - 1 && solid[i + 1]) || (y && solid[i - ART_W]) || (y < ART_H - 1 && solid[i + ART_W])) out[i] = ink;
    }
  const image = document.createElement("canvas");
  image.width = ART_W;
  image.height = ART_H;
  image.getContext("2d").putImageData(to, 0, 0);
  return image;
};

const people = new Map(); // the pictures, the last used at the end
const drawIds = new WeakMap(); // a number for each hold() and carry()
let lastDrawId = 0;
const idOf = (draw) => {
  if (!draw) return 0;
  if (!drawIds.has(draw)) drawIds.set(draw, ++lastDrawId);
  return drawIds.get(draw);
};

// The picture of a person. look: colors and clothes, see FARMER. back: seen from
// behind, with FROM_BEHIND. hold(c, body) draws what is in the hands, carry(c, body)
// what is on the back. The picture is kept for each hold and carry, so they have to
// be the same function in every frame.
const personPicture = (pose, look, { back = false, hold = null, carry = null, headOnly = false, asleep = false } = {}) => {
  const joints = pose.map(([px, py]) => [Math.round(px * ART), Math.round(py * ART)]);
  const key = `${look.id}|${joints}|${back}${headOnly}${asleep}|${idOf(hold)},${idOf(carry)}`;
  let image = people.get(key);
  if (image) people.delete(key);
  else image = makeSprite(joints.map(([px, py]) => [px / ART, py / ART]), look, { back, hold, carry, headOnly, asleep });
  people.set(key, image);
  if (people.size > MOST_SPRITES) people.delete(people.keys().next().value);
  return image;
};

// side: -1 looks to the left. The rest is for personPicture()
const drawPerson = (c, x, y, size, pose, look, { side = 1, ...options } = {}) => {
  const image = personPicture(pose, look, options);
  c.save();
  c.translate(x, y);
  c.scale(size * side, size);
  const { a, b } = c.getTransform();
  c.imageSmoothingEnabled = Math.hypot(a, b) < ART; // hard pixels, but not when it is smaller than the picture
  c.drawImage(image, -BOX.left, -BOX.up, ART_W / ART, ART_H / ART);
  c.restore();
};
