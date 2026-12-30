// The POV view: the player is one of the good bugs and flies or digs through the
// garden in 3D, with the camera behind it. It eats the pests it touches, and
// hurts the plants when it goes through them. The drawing is in scene3d.js.

const BITE_SECONDS = 0.45;
// health lost per second while the player moves through each part
const HURT = { bulb: 0.16, neck: 0.08, roots: 0.035, stem: 0.06, flower: 0.04 };
const PLAYER_SIZE = 0.62; // compared to the sizes of bugs.js
const PEST_SIZE = 0.8;
const TURN_SPEED = 2.1;

const pickerD = document.getElementById("bugPicker");
const changeBugB = document.getElementById("btn-bug");

let player = null;
let povPointer = null; // finger or mouse button down, [x, y] of the screen
const povKeys = new Set();

const canReach = (bug, pest) => bug.zone === "both" || bug.zone === pest.zone;

/* ---------- Choosing ---------- */

const ZONE_TEXT = { top: "Above ground", under: "Underground", both: "Above and underground" };

const bugCard = (kind, tag) => {
  const card = document.createElement(tag);
  card.className = "bug";
  const icon = document.createElement("canvas");
  icon.width = 176;
  icon.height = 120;
  drawBug(icon.getContext("2d"), kind, 88, 68, 36, { angle: 0, flip: false, steps: 1, flap: 0, dead: false });
  const name = document.createElement("b");
  name.textContent = kind.name;
  const zone = document.createElement("small");
  zone.textContent = ZONE_TEXT[kind.zone];
  card.append(icon, name, zone);
  return card;
};

for (const kind of Object.values(GOOD_BUGS)) {
  const card = bugCard(kind, "button");
  const prey = document.createElement("small");
  prey.className = "prey";
  prey.textContent = "Best against " + kind.prey.map((k) => PESTS[k].name).join(", ");
  card.append(prey);
  card.addEventListener("click", () => startPov(kind));
  document.getElementById("goodBugs").append(card);
}
for (const kind of Object.values(PESTS)) document.getElementById("badBugs").append(bugCard(kind, "div"));

const updatePicker = () => {
  pickerD.hidden = view !== "pov" || player !== null;
  changeBugB.hidden = player === null;
  glCanvas.hidden = player === null;
};

const startPov = (kind) => {
  setupScene();
  const under = kind.zone === "under";
  player = {
    kind,
    // next to the selected plant, looking at the garden
    x: selected.x + 1.3,
    y: selected.y + 1.9,
    z: under ? -BULB_DEPTH : 0.9,
    yaw: Math.atan2(-1.9, -1.3),
    pitch: 0,
    speed: 0,
    rise: 0, // straight up or down, with the keys
    roll: 0,
    steps: 0,
    flap: 0,
    open: 0,
    bite: 0,
    eating: false,
    eaten: 0,
    moved: false,
    warned: 0, // seconds since the last time it hurt a plant, counting down
    fade: 1, // black when it goes in or out of the soil
    eye: null,
  };
  nextPest = Math.min(nextPest, 2);
  slowFrames = 0;
  updatePicker();
};

const stopPov = () => {
  player = null;
  povPointer = null;
  povKeys.clear();
  updatePicker();
};

changeBugB.addEventListener("click", stopPov);

/* ---------- Moving ---------- */

// what each key does: [forward, to the right, up]
const KEY_WAYS = {
  ArrowUp: [1, 0, 0], KeyW: [1, 0, 0], ArrowDown: [-1, 0, 0], KeyS: [-1, 0, 0],
  ArrowLeft: [0, -1, 0], KeyA: [0, -1, 0], ArrowRight: [0, 1, 0], KeyD: [0, 1, 0],
  Space: [0, 0, 1], KeyE: [0, 0, 1], ShiftLeft: [0, 0, -1], ShiftRight: [0, 0, -1], KeyQ: [0, 0, -1],
};

window.addEventListener("keydown", (e) => {
  if (!player) return;
  if (e.code === "Escape") stopPov();
  if (!KEY_WAYS[e.code]) return;
  e.preventDefault();
  povKeys.add(e.code);
});
window.addEventListener("keyup", (e) => povKeys.delete(e.code));
window.addEventListener("blur", () => povKeys.clear());

const aimOf = (yaw, pitch) => [
  Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch),
];

const movePlayer = (dt) => {
  const b = player;
  let go = 0;
  let turn = 0;
  let rise = 0;
  let pitch = 0;
  if (povPointer) {
    // forward, to the point of the screen that is held
    go = 1;
    turn = clamp(((povPointer[0] / viewW) * 2 - 1) * 1.5, -1, 1);
    pitch = clamp((1 - (povPointer[1] / viewH) * 2) * 1.35, -1.15, 1.15);
  }
  for (const key of povKeys) {
    go += KEY_WAYS[key][0];
    turn += KEY_WAYS[key][1];
    rise += KEY_WAYS[key][2];
  }
  go = clamp(go, -0.6, 1);

  const under = b.z < 0;
  const flying = b.kind.flies && !under;
  const top = b.kind.speed * (under ? 0.72 : 1);
  b.yaw += clamp(turn, -1, 1) * TURN_SPEED * dt;
  b.roll = lerp(b.roll, flying ? clamp(turn, -1, 1) * 0.5 : 0, Math.min(1, dt * 6));
  b.pitch = lerp(b.pitch, pitch, Math.min(1, dt * 5));
  b.speed = lerp(b.speed, go * top, Math.min(1, dt * 5));
  b.rise = lerp(b.rise, clamp(rise, -1, 1) * top * 0.7, Math.min(1, dt * 6));

  const aim = aimOf(b.yaw, b.pitch);
  let x = b.x + aim[0] * b.speed * dt;
  let y = b.y + aim[1] * b.speed * dt;
  let z = b.z + (aim[2] * b.speed + b.rise) * dt;

  // not too far from the plants
  const out = Math.hypot((x - bed.x) / (bed.rx + 4), (y - bed.y) / (bed.ry + 4));
  if (out > 1) {
    x = bed.x + (x - bed.x) / out;
    y = bed.y + (y - bed.y) / out;
  }

  const digs = b.kind.zone !== "top";
  const floor = b.kind.size * PLAYER_SIZE * 0.78; // on its feet
  if (under) {
    z = Math.max(z, DEEP);
    if (z > -0.32) {
      z = floor; // out of the soil
      b.fade = 1;
    }
  } else {
    const down = aim[2] * b.speed + b.rise < -0.35;
    if (z < floor && digs && down) {
      z = -0.5;
      b.fade = 1;
    } else {
      z = clamp(z, floor, b.kind.flies ? 5.4 : floor);
    }
  }

  const pace = dt > 0 ? Math.hypot(x - b.x, y - b.y, z - b.z) / dt : 0;
  Object.assign(b, { x, y, z });
  const inAir = flying && b.z > floor + 0.06;
  b.open = lerp(b.open, inAir ? 1 : 0, Math.min(1, dt * 7));
  b.steps += dt * (inAir ? 0 : 1 + Math.min(pace, 4) * 9);
  b.flap += b.open > 0.05 ? dt * 62 : 0;
  b.fade = Math.max(0, b.fade - dt * 2.2);
  if (pace > 0.2 && pace < 20) b.moved = true;
  return pace;
};

/* ---------- Plants and pests around ---------- */

// The part of a plant that is at a place, if any
const partAt = (p, [x, y, z]) => {
  const shape = rowShape(p);
  const side = Math.hypot(x - p.x, y - p.y);
  if (z < 0) {
    const r = shape.bulb;
    const center = bulbZ(r);
    if (Math.hypot(side, z - center) < r + 0.05) return "bulb";
    if (z > center && p.growth > 2 && p.growth < 7.2 && side < 0.18) return "neck";
    const down = center - r * 0.7 - z;
    if (down > 0 && down < p.size * shape.roots && side < r * 0.4 + down * 0.7) return "roots";
    return null;
  }
  if (shape.stem < 0.05) return null;
  const sway = swayOf(p, time);
  const tip = stemPoint(p, shape, sway, 1);
  if (Math.hypot(...minus([x, y, z], tip)) < HEAD_RADIUS * p.size * shape.head * 0.9) return "flower";
  if (z > tip[2]) return null;
  const stem = stemPoint(p, shape, sway, z / tip[2]);
  return Math.hypot(x - stem[0], y - stem[1]) < 0.14 ? "stem" : null;
};

const updatePlayer = (dt) => {
  if (!player) return;
  const b = player;
  const pace = movePlayer(dt);
  const at = [b.x, b.y, b.z];

  b.warned = Math.max(0, b.warned - dt);
  if (pace > 0.3) {
    for (const p of [...plants]) {
      if (p.dying || Math.hypot(p.x - b.x, p.y - b.y) > 1.8) continue;
      const part = partAt(p, at);
      if (!part) continue;
      if (!b.warned) floatInScene(at, `You hurt the ${part}!`);
      b.warned = 1.3;
      b.hurting = p;
      hurtPlant(p, (HURT[part] + 1 / HEAL_SECONDS) * dt, "You broke this plant");
    }
  }

  b.bite = Math.max(0, b.bite - dt);
  const near = alivePests().find((a) =>
    a.z < 0 === b.z < 0 && Math.hypot(...minus(pestPlace(a), at)) < 0.42 + a.kind.size);
  b.eating = Boolean(near);
  if (near && !b.bite) {
    b.bite = BITE_SECONDS;
    const favorite = b.kind.prey.some((k) => PESTS[k] === near.kind);
    if (hitPest(near, favorite ? 2 : 1)) {
      b.eaten++;
      floatInScene(pestPlace(near), "Yum! +1");
    }
  }
};

/* ---------- Drawing ---------- */

// null when it is not in front
const povProject = (at) => sceneToScreen(at);
const floatInScene = ([x, y, z], text) => {
  const at = povProject([x, y, z + 0.25]);
  if (at) floatText(at[0], at[1], text);
};

const followPlayer = (dt) => {
  const b = player;
  const under = b.z < 0;
  const aim = aimOf(b.yaw, b.pitch * (under ? 0.9 : 0.75));
  const back = under ? 0.8 : 1.15;
  const above = under ? 0.2 : 0.3;
  const goal = [b.x - aim[0] * back, b.y - aim[1] * back, b.z - aim[2] * back + above];
  // the eye does not cross the ground
  goal[2] = under ? Math.min(goal[2], -0.12) : Math.max(goal[2], 0.16);
  // it stays a bit behind, but jumps with the player through the ground
  const ease = b.eye && b.eye[2] < 0 === under ? Math.min(1, dt * 11) : 1;
  b.eye = goal.map((v, i) => lerp(b.eye ? b.eye[i] : v, v, ease));
  // near the ground it looks up, at the flowers
  const lookUp = under ? 0.02 : 0.16 + 0.22 * (1 - ramp(b.z, 0.2, 2));
  placeEye(b.eye, [b.x + aim[0] * 1.3, b.y + aim[1] * 1.3, b.z + aim[2] * 1.3 + lookUp]);
};

// Turns the plane of the side view, where the pests live, into the garden
const pestMatrix = (a, size) => {
  const front = [Math.cos(a.angle), 0, Math.sin(a.angle)];
  const flip = a.flip !== a.hits <= 0 ? -1 : 1;
  const up = [-Math.sin(a.angle) * flip, 0, Math.cos(a.angle) * flip];
  return [...front, ...cross(up, front), ...up].map((v) => v * size).concat(pestPlace(a));
};

// Adds the moving parts of the insects, and returns where their bodies go
const drawPovBugs = (geo) => {
  const bodies = [];
  const add = (kind, matrix, state) => {
    bodies.push({ kind, matrix });
    inside(geo, matrix, () => kind.model.moving(geo, state));
  };
  const b = player;
  const size = b.kind.size * PLAYER_SIZE;
  const front = aimOf(b.yaw, b.z < 0 ? b.pitch : b.pitch * 0.55);
  const flat = [-Math.sin(b.yaw), Math.cos(b.yaw), 0];
  const straight = cross(front, flat);
  if (straight[2] < 0) straight.forEach((v, i) => (straight[i] = -v));
  const c = Math.cos(b.roll), s = Math.sin(b.roll);
  const side = flat.map((v, i) => v * c - straight[i] * s);
  const up = straight.map((v, i) => v * c + flat[i] * s);
  add(b.kind, [...front, ...side, ...up].map((v) => v * size).concat(b.x, b.y, b.z), { ...b, dead: false });

  for (const a of pests) {
    if (a.z < 0 !== b.z < 0) continue;
    const at = pestPlace(a);
    if (Math.hypot(...minus(at, eye.at)) > (b.z < 0 ? 5 : 16)) continue;
    const air = a.kind.flies && !a.eating && a.hits > 0 && a.z > 0.2;
    a.open = lerp(a.open || 0, air ? 1 : 0, 0.2);
    if (!isInView(at, 1)) continue;
    const shrink = 1 - clamp(Math.max((a.dead - 0.7) / 0.8, a.leaving - LEAVE_SECONDS + 1));
    const m = pestMatrix(a, a.kind.size * PEST_SIZE * shrink);
    if (a.stun) m[9] += Math.sin(a.stun * 60) * 0.04;
    add(a.kind, m, { steps: a.steps, flap: a.flap, open: a.open, eating: a.eating, dead: a.hits <= 0 });
  }
  return bodies;
};

// Marks over the pests, and arrows to the ones out of the screen
const drawMarks = () => {
  for (const a of alivePests()) {
    if (!canReach(player.kind, a.kind)) continue;
    const place = pestPlace(a);
    const at = sceneToScreen(place);
    const color = a.eating ? "#ff5a3c" : "#ffd24a";
    ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
    ctx.lineWidth = 2;
    const arrow = (x, y, angle, size) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.65, -size * 0.7);
      ctx.lineTo(-size * 0.3, 0);
      ctx.lineTo(-size * 0.65, size * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    };
    if (at && at[0] > 0 && at[0] < viewW && at[1] > 0 && at[1] < viewH) {
      const size = clamp(22 / at[2] + 5, 7, 16);
      const over = Math.min(90, (0.36 / at[2] / eye.tan) * viewH * 0.5);
      arrow(at[0], at[1] - over, Math.PI / 2, size);
      if (a.hits < a.kind.hits)
        for (let i = 0; i < a.kind.hits; i++)
          oval(ctx, at[0] + (i - (a.kind.hits - 1) / 2) * 11, at[1] - over - size - 8, 4, 4, i < a.hits ? "#ff5a3c" : "rgba(255, 255, 255, 0.45)");
      continue;
    }
    // to the side where the player has to turn
    const to = minus(place, eye.at);
    const x = dot(to, eye.right);
    const y = dot(to, eye.up);
    const ahead = dot(to, eye.look);
    const angle = Math.atan2(-y * (ahead < 0 ? 0.3 : 1), x || 0.01);
    arrow(
      clamp(viewW / 2 + Math.cos(angle) * viewW, 26, viewW - 26),
      clamp(viewH / 2 + Math.sin(angle) * viewH, 150, viewH - 150),
      angle, 14,
    );
  }
};

const drawPov = (dt) => {
  const b = player;
  followPlayer(dt);
  drawScene(plants, {
    at: [b.x, b.y, b.z], aim: aimOf(b.yaw, b.pitch), under: b.z < 0, fade: b.fade,
  }, drawPovBugs);

  // over the 3D scene
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, viewW, viewH);
  if (b.z > 0) {
    drawSeasonFall(viewH, time);
    drawRainLines(viewH, time, 0.05);
  }
  drawMarks();
  if (b.warned && plants.includes(b.hurting))
    drawHealthBar(Math.min(0.97, b.hurting.health), viewW / 2, viewH - 150, 160);
};

const povHint = () => {
  if (player.warned > 0) return "Careful, going through a plant hurts it!";
  if (!player.moved) return coarsePointer.matches ? "Hold where you want to go" : "Hold the mouse, or use arrows, Space and Shift";
  if (!player.eaten) return "Touch the pests to eat them, follow the arrows";
  return "";
};

if (!gl) {
  document.querySelector("#bugPicker p").textContent = "This view needs WebGL 2, and this browser does not have it.";
  for (const card of document.querySelectorAll("#goodBugs button")) card.disabled = true;
}
