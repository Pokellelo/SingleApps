// The people: the farmer, and at the market the ones who sell and who buy. Each
// one is a small skeleton with clothes on, so a pose can turn into another one.
//
// They are 1 unit tall, with the feet at 0, 0 and y down. They look to the right.

// Blond hair that goes back with the wind, and a loose dark blue jacket with red
// sleeves and gold edges over a white shirt
const FARMER = {
  id: "farmer", skin: [242, 192, 152], hair: [246, 224, 148], cut: "swept", earring: [72, 196, 188],
  top: [78, 84, 116], sleeve: [214, 74, 74], farSleeve: [236, 232, 240], sleeves: true, loose: true, shirt: [244, 240, 244], trim: [250, 206, 92],
  bottom: [98, 72, 108], slim: true, shoes: [92, 48, 62],
};
const SKINS = [[224, 172, 130], [208, 152, 108], [232, 186, 148], [192, 136, 96]];
const HAIRS = [[44, 36, 50], [84, 52, 42], [150, 142, 150], [58, 44, 74]];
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
    skin: pickOf(SKINS, dice(1)), hair: pickOf(HAIRS, dice(2)), cut: pickOf(["short", "long", "bun", "long"], dice(3)),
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

const ART = 80; // pixels for the height of a person
const SMOOTH = 3; // times bigger when it is drawn, before the pixels are chosen
const LINE = 1 / ART;
const INK = [44, 24, 42];
const MOST_SPRITES = 400;
const BOX = { left: 0.55, right: 0.95, up: 1.6, down: 0.1 }; // in units, with room for the tools
const ART_W = Math.round((BOX.left + BOX.right) * ART);
const ART_H = Math.round((BOX.up + BOX.down) * ART);

// The shadows are not only darker, they go to purple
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
  }
};

// wind: how much the hair goes back
const drawHeadOf = (c, look, { back, wind }) => {
  const { skin, hair, cut, hat } = look;
  const deep = tone(hair, 0.6), light = mix(hair, [236, 214, 220], 0.2);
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
  if (back) {
    shapeOf(c, [[-0.85, 0.5], [0.85, 0.5], [0.4, 0.9], [-0.4, 0.9]], tone(skin, 0.78));
    shapeOf(c, [[-0.95, 0.3], [-1.1, -0.4], [-0.75, -1.05], [0, -1.3], [0.75, -1.05], [1.1, -0.4], [0.95, 0.3], [0.7, 0.75], [0.45, 0.45], [0.15, 0.85], [-0.15, 0.5], [-0.45, 0.85], [-0.65, 0.5]], deep);
    shapeOf(c, [[-0.6, -0.2], [-0.4, -0.95], [0.2, -1.15], [0.75, -0.8], [0.85, -0.2], [0.5, 0.3], [0.3, -0.1], [0, 0.35], [-0.2, -0.1]], hair);
  } else {
    // the face, with a small nose and a chin
    shapeOf(c, [[-0.7, -0.7], [0.75, -0.7], [0.84, 0.05], [1, 0.25], [0.8, 0.42], [0.72, 0.75], [0.4, 1], [0.05, 0.92], [-0.55, 0.5]], skin);
    shapeOf(c, [[-0.7, -0.1], [-0.2, -0.1], [-0.05, 0.5], [0.4, 1], [0.05, 0.92], [-0.55, 0.5]], tone(skin, 0.78));
    shapeOf(c, [[-0.45, -0.1], [-0.15, -0.1], [-0.15, 0.3], [-0.35, 0.35]], skin);
    if (look.earring) blob(c, -0.32, 0.55, 0.12, 0.16, look.earring);
    if (cut === "swept") {
      // it falls over the forehead and in front of the ear
      shapeOf(c, [
        [0.78, 0.02], [1.02, -0.55], [0.85, -1.1], [0.4, -1.5], [-0.35, -1.55], [-1, -1.2], [-1.15, -0.5], [-0.95, 0.3], [-0.6, 0.7],
        [-0.48, 0.1], [-0.2, -0.3], [-0.1, 0.25], [0.2, -0.45], [0.42, -0.1], [0.6, -0.5],
      ], deep);
      shapeOf(c, [[0.86, -0.4], [0.75, -1], [0.35, -1.38], [-0.35, -1.42], [-0.92, -1.08], [-1.02, -0.4], [-0.72, 0.25], [-0.55, -0.25], [-0.1, -0.6], [0.02, -0.2], [0.25, -0.75], [0.5, -0.45]], hair);
      shapeOf(c, [[0.55, -0.95], [0.25, -1.25], [-0.3, -1.28], [-0.7, -1], [-0.1, -1.02], [0.2, -0.85]], light);
    } else shapeOf(c, [
      [0.7, -0.22], [0.98, -0.75], [0.7, -1.12], [0.75, -1.35], [0.2, -1.25], [-0.3, -1.42], [-0.6, -1.15], [-1.05, -1.1], [-1.1, -0.6],
      [-1.35 - w * 0.4, -0.35], [-1.08, -0.1], [-1.25 - w * 0.5, 0.3], [-0.88, 0.32], [-0.85 - w * 0.3, 0.75], [-0.5, 0.45],
      [-0.42, -0.12], [-0.12, -0.42], [0.08, -0.08], [0.3, -0.5], [0.45, -0.2], [0.58, -0.55],
    ], deep);
    if (cut !== "swept") {
      shapeOf(c, [[0.8, -0.55], [0.85, -0.85], [0.45, -1.15], [-0.25, -1.25], [-0.85, -0.9], [-0.95, -0.35], [-0.65, -0.2], [-0.4, -0.55], [0.05, -0.65], [0.1, -0.35], [0.3, -0.7]], hair);
      shapeOf(c, [[0.5, -0.85], [0.3, -1.08], [-0.25, -1.08], [-0.55, -0.85], [0, -0.92]], light);
    }
  }
  if (hat) drawHat(c, hat);
};

const drawBody = (c, body, look, { back, hold, carry, headOnly }) => {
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
    roundLimb(c, [from, knee, ankle], look.slim ? [0.05, 0.036, 0.026] : [0.056, 0.044, 0.032], cloth);
    if (look.camo)
      for (const [t, by, k] of CAMO_SPOTS) {
        const [a, b, q] = t < 0.5 ? [from, knee, t * 2] : [knee, ankle, t * 2 - 1];
        blob(c, lerp(a[0], b[0], q) + by * 0.09, lerp(a[1], b[1], q), 0.017, 0.026, k < 1 ? tone(cloth, k) : shade(cloth, k), by * 4);
      }
    // the boot: the heel goes up when the foot is behind
    const top = look.slim ? 0.3 : 0.62;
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
    if (carry && !back) carry(c, body);
    leg(kneeB, footB, on(0.02, -0.022), false);

    const line = tone(top, 0.42), dark = tone(top, 0.74);
    if (look.loose && !back) {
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
      if (!back) {
        shapeOf(c, [on(1, 0.02), on(0.97, 0.07), on(0.45, 0.056), on(-0.06, 0.062), on(-0.06, 0.028), on(0.5, 0.03)], look.shirt);
        shapeOf(c, [on(1.02, -0.02), on(1.02, 0.02), on(0.5, 0.032), on(hem, 0.03), on(hem, -0.045), on(0.4, -0.045)], top);
        limb(c, [on(1.02, 0.03), on(0.72, 0.034)], LINE * 2, look.trim);
      } else shapeOf(c, [on(1, -0.03), on(0.97, 0.07), on(0.45, 0.055), on(hem, 0.07), on(hem, -0.02)], top);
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
    limb(c, [on(1.02, 0.008), neck], 0.05, tone(skin, 0.68));
    if (look.sleeves) limb(c, [on(1.05, -0.055), on(1.09, 0.012), on(1, 0.055)], LINE * 2.4, look.trim); // the collar
  }
  c.save();
  c.translate(head[0], head[1]);
  c.rotate(headOnly ? 0 : lean * 0.4);
  c.scale(HEAD_SIZE, HEAD_SIZE);
  c.lineWidth = LINE * 2;
  drawHeadOf(c, look, { back, wind });
  c.restore();

  if (headOnly) return;
  if (carry && back) carry(c, body);
  if (hold) hold(c, body);
  arm(elbowB, handB, on(0.93, -0.045), false);
};
const HEAD_SIZE = 0.094;
const squatOf = ([hip]) => hip[1] > -0.3;

const bigPicture = document.createElement("canvas");
bigPicture.width = ART_W * SMOOTH;
bigPicture.height = ART_H * SMOOTH;
const bigCtx = bigPicture.getContext("2d", { willReadFrequently: true });

// Each pixel takes the color that is seen the most in its place, not a mix
const choosePixels = () => {
  const from = new Uint32Array(bigCtx.getImageData(0, 0, bigPicture.width, bigPicture.height).data.buffer);
  const to = new ImageData(ART_W, ART_H), out = new Uint32Array(to.data.buffer);
  const seen = new Uint32Array(SMOOTH * SMOOTH), wide = bigPicture.width;
  for (let y = 0; y < ART_H; y++)
    for (let x = 0; x < ART_W; x++) {
      const corner = y * SMOOTH * wide + x * SMOOTH, first = from[corner];
      let count = 0, same = true;
      for (let j = 0; j < SMOOTH; j++)
        for (let i = 0; i < SMOOTH; i++) {
          const color = from[corner + j * wide + i];
          if (color !== first) same = false;
          if (color >>> 24 > 127) seen[count++] = color;
        }
      if (count * 2 < SMOOTH * SMOOTH) continue;
      let best = first;
      if (!same)
        for (let a = 0, most = 0; a < count && most * 2 <= count; a++) {
          let times = 0;
          for (let b = 0; b < count; b++) if (seen[a] === seen[b]) times++;
          if (times > most) [best, most] = [seen[a], times];
        }
      out[y * ART_W + x] = (best | 0xff000000) >>> 0;
    }
  return { to, out };
};
const pixelOf = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;

const drawFace = (out, [hx, hy], look, asleep) => {
  const x = Math.round((BOX.left + hx) * ART), y = Math.round((BOX.up + hy) * ART);
  const skinTones = [look.skin, tone(look.skin, 0.78)].map((s) => pixelOf(s.map(Math.floor)));
  // only on the skin: a hand can be in front
  const dot = (dx, dy, color) => {
    const i = (y + dy) * ART_W + x + dx;
    if (skinTones.includes(out[i])) out[i] = pixelOf(color);
  };
  const eye = [46, 26, 44], mouth = tone(look.skin, 0.55).map(Math.round);
  for (const dx of [0, 4]) {
    if (asleep) {
      dot(dx, 2, eye);
      dot(dx + 1, 2, eye);
    } else {
      dot(dx, 0, eye);
      dot(dx, 1, eye);
      dot(dx, 2, eye);
    }
  }
  dot(3, 5, mouth);
  dot(4, 5, mouth);
};

// Spots of soil on the clothes, only over what is already drawn
const drawMud = (c, body, much) => {
  c.globalCompositeOperation = "source-atop";
  body.forEach(([x, y], i) => {
    if (i === 2) return; // not on the eyes
    for (let k = 0; k < much; k++) {
      const r = 0.012 + 0.014 * rand(371 + k, i);
      blob(c, x + (rand(372 + k, i) - 0.5) * 0.13, y + (rand(381 + k, i) - 0.4) * 0.13, r * 1.3, r, k % 2 ? [92, 60, 40] : [122, 84, 54]);
    }
  });
  if (much > 1) blob(c, body[2][0] - 0.01, body[2][1] + 0.052, 0.022, 0.012, [122, 84, 54]);
  c.globalCompositeOperation = "source-over";
};

const makeSprite = (body, look, options) => {
  const c = bigCtx, k = ART * SMOOTH;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, bigPicture.width, bigPicture.height);
  c.setTransform(k, 0, 0, k, BOX.left * k, BOX.up * k);
  c.lineCap = c.lineJoin = "round";
  c.save();
  drawBody(c, body, look, options);
  if (look.mud && !options.headOnly) drawMud(c, body, look.mud);
  c.restore();
  const { to, out } = choosePixels();
  if (!options.back) drawFace(out, body[2], look, options.asleep);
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
// behind. hold(c, body): draws what is in the hands. The picture is kept for
// each hold and carry, so they have to be the same function in every frame.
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
