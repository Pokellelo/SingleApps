// The pests come from the soil, the grass or the air, eat until they are full
// and leave. A plant without health dies. Their place is in the row of row.js,
// and the views show them next to the plant they go for. From above, the ones
// of the soil walk on it.

const FIRST_PEST_SECONDS = 30;
const MAX_PESTS = 14;
const LEAVE_SECONDS = 3;

let pests = [];
let tunnels = []; // { points, fade }
let nextPest = FIRST_PEST_SECONDS;

const clearPests = () => {
  pests = [];
  tunnels = [];
  nextPest = FIRST_PEST_SECONDS;
};

const alivePests = () => pests.filter((a) => a.hits > 0);

/* ---------- Arrival ---------- */

// Above the ground they need something green
const canEat = (kind, p) =>
  !p.dying && (kind.zone === "under" || (p.growth > 2.3 && p.growth < 7));

const pickPestKind = () => {
  let kinds = Object.values(PESTS);
  if (!plants.some((p) => canEat(PESTS.aphids, p))) kinds = kinds.filter((k) => k.zone === "under");
  // mostly the ones that the player can reach
  const near = player ? kinds.filter((k) => canReach(player.kind, k)) : [];
  if (near.length && Math.random() < 0.75 - 0.35 * rain.amount) kinds = near;
  const weight = (k) => k.weight * rainWeight(k);
  let roll = Math.random() * kinds.reduce((sum, k) => sum + weight(k), 0);
  return kinds.find((k) => (roll -= weight(k)) < 0) || kinds[0];
};

const spawnPest = (kind = pickPestKind()) => {
  const targets = plants.filter((p) => canEat(kind, p));
  if (!targets.length) return null;
  const target = targets[Math.floor(Math.random() * targets.length)];
  const side = Math.random() < 0.5 ? -1 : 1;
  const x = target.rowX + side * (2 + Math.random() * 2);
  const z = kind.zone === "under" ? DEEP : kind.flies ? 3 + Math.random() : 0.1;
  const pest = {
    kind,
    x,
    z,
    target,
    shift: [0, 0], // see changeTarget()
    side,
    tunnel: null,
    hits: kind.hits,
    angle: side > 0 ? Math.PI : 0,
    flip: side > 0,
    spot: Math.random(), // where on the plant it eats
    hunger: 0.45 + Math.random() * 0.35, // leaves after eating this much
    steps: Math.random() * 9,
    flap: 0,
    eating: false,
    stun: 0,
    leaving: 0,
    dead: 0,
  };
  if (kind.zone === "under") {
    pest.tunnel = { points: [[x, z]], fade: 1 };
    tunnels.push(pest.tunnel);
  }
  pests.push(pest);
  return pest;
};

const digTunnel = (tunnel, x, z) => {
  const last = tunnel.points[tunnel.points.length - 1];
  if (Math.hypot(x - last[0], z - last[1]) > 0.12) tunnel.points.push([x, z]);
};

/* ---------- Behavior ---------- */

// Place to eat, with the way it looks and where its feet go: [x, z, angle, fx, fy]
const feedingSpot = (a) => {
  const p = inRow(a.target);
  const shape = rowShape(a.target);
  const gap = a.kind.size * 0.8;

  if (a.kind.eats === "neck" && p.growth > 2 && p.growth < 7.1)
    return [p.x + a.side * 0.4, -0.4, a.side > 0 ? Math.PI : 0, 0, 1];
  if (a.kind.zone === "under") {
    const turn = a.spot * TAU;
    const reach = shape.bulb + 0.13;
    const dx = Math.cos(turn);
    const dz = Math.sin(turn);
    return [p.x + dx * reach, bulbZ(shape.bulb) + dz * reach, Math.atan2(-dz, -dx), 0, 1];
  }

  const sway = swayOf(a.target, time);
  if (a.kind.eats === "flower" && shape.head > 0.3) {
    const [x, , z] = stemPoint(p, shape, sway, 1);
    const r = HEAD_RADIUS * p.size * shape.head;
    return [x + a.side * r * 0.45, z + r * 0.88 + gap * 0.6, a.side > 0 ? Math.PI : 0, 0, 1];
  }
  const [x, , z] = stemPoint(p, shape, sway, 0.25 + 0.6 * a.spot);
  // no stem yet: on the leaves
  const height = Math.max(z, 0.12 + 0.6 * PLANT_SCALE * shape.leaf * a.spot * p.size);
  return [x + a.side * gap, height, Math.PI / 2, -a.side, 0];
};

const nearestTarget = (a) => {
  const targets = plants.filter((p) => canEat(a.kind, p));
  return targets.length
    ? targets.reduce((m, p) => (Math.abs(p.rowX - a.x) < Math.abs(m.rowX - a.x) ? p : m))
    : null;
};

const movePest = (a, x, z, dt, wobble) => {
  const dx = x - a.x;
  const dz = z - a.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.001) return;
  a.angle = Math.atan2(dz, dx) + (wobble && distance > 0.6 ? Math.sin(a.steps * 0.22) * 0.7 : 0);
  const step = Math.min(distance, a.kind.speed * dt);
  a.x += Math.cos(a.angle) * step;
  a.z += Math.sin(a.angle) * step;
  if (a.kind.zone === "under") {
    a.z = Math.min(-0.15, a.z);
    digTunnel(a.tunnel, a.x, a.z);
    a.flip = flipFor(a.angle, 0, 1);
  } else if (a.kind.flies) {
    // the body stays level in the air
    a.angle = dx < 0 ? Math.PI : 0;
    a.flip = dx < 0;
  } else {
    // feet on the ground, or on the stem
    const climbing = Math.abs(Math.cos(a.angle)) < 0.7;
    a.flip = climbing ? flipFor(a.angle, -a.side, 0) : flipFor(a.angle, 0, 1);
  }
};

// The plants are not in the same place in the row and in the garden: the pest
// walks from the old plant to the new one with this shift.
const changeTarget = (a, target) => {
  const from = pestPlace(a);
  a.target = target;
  a.shift = [0, 0];
  const to = pestPlace(a);
  a.shift = [from[0] - to[0], from[1] - to[1]];
};

const updatePest = (a, dt) => {
  const away = Math.hypot(...a.shift);
  if (away) a.shift = a.shift.map((v) => v * Math.max(0, 1 - (a.kind.speed * dt * 1.5) / away));
  a.stun = Math.max(0, a.stun - dt);
  if (a.stun) return;
  a.steps += dt * (a.eating ? 3 : 14);
  a.flap = a.kind.flies && !a.eating ? a.flap + dt * 50 : 0;

  if (!plants.includes(a.target) || !canEat(a.kind, a.target)) {
    const target = nearestTarget(a);
    if (target) changeTarget(a, target);
    else a.hunger = 0;
  }

  if (a.hunger <= 0) {
    a.eating = false;
    a.leaving += dt;
    if (a.kind.zone === "under") movePest(a, a.x + a.side * 0.5, DEEP - 0.5, dt, true);
    else if (a.kind.flies) movePest(a, a.x + a.side * 2, a.z + 2, dt, true);
    else if (a.z > 0.15) movePest(a, a.x, 0.1, dt * 2);
    else movePest(a, a.x + a.side * 2, 0.1, dt);
    return;
  }

  const [x, z, angle, fx, fy] = feedingSpot(a);
  const distance = Math.hypot(x - a.x, z - a.z);
  a.eating = distance < (a.eating ? 0.4 : 0.12);
  if (a.eating) {
    a.x = lerp(a.x, x, Math.min(1, dt * 8));
    a.z = lerp(a.z, z, Math.min(1, dt * 8));
    a.angle = angle;
    a.flip = flipFor(angle, fx, fy);
    const bite = dt / a.kind.seconds;
    a.hunger -= bite;
    hurtPlant(a.target, bite + dt / HEAL_SECONDS, "Eaten by " + a.kind.name); // no healing meanwhile
  } else if (a.kind.zone === "top" && !a.kind.flies && Math.abs(a.x - a.target.rowX) > 0.45) {
    // down from the last plant, then through the grass
    if (a.z > 0.15) movePest(a, a.x, 0.1, dt);
    else movePest(a, a.target.rowX, 0.1, dt);
  } else {
    movePest(a, x, z, dt, true);
  }
};

const updatePests = (dt) => {
  nextPest -= dt;
  if (nextPest <= 0) {
    const limit = Math.min(MAX_PESTS, (player ? 3 : 1) + Math.round(3 * rain.amount) + Math.floor(plants.length / 2));
    if (pests.length < limit) spawnPest();
    nextPest = (20 + Math.random() * 20) / (1 + plants.length / 15) / (player ? 2.5 : 1) / (1 + rain.amount) / calendar.pests;
  }
  for (const a of [...pests]) {
    if (a.hits > 0) {
      updatePest(a, dt);
    } else {
      a.dead += dt;
      if (a.z > 0.1) a.z = Math.max(0.1, a.z - 4 * dt);
    }
  }
  pests = pests.filter((a) => a.dead < 1.5 && a.leaving < LEAVE_SECONDS);

  for (const t of tunnels)
    if (!pests.some((a) => a.tunnel === t) && !(player && player.tunnel === t)) t.fade -= dt / 8;
  tunnels = tunnels.filter((t) => t.fade > 0);
};

const hurtPlant = (p, amount, reason) => {
  if (p.dying) return;
  p.health = Math.max(0, p.health - amount);
  if (!p.health) killPlant(p, reason);
};

// Returns true when it was the last hit
const hitPest = (a, power = 1) => {
  a.hits = Math.max(0, a.hits - power);
  a.stun = 0.35;
  return a.hits === 0;
};

/* ---------- On the screen ---------- */

// Where it is in the garden, [x, y, z], with the ground at z = 0
const pestPlace = (a) => {
  const p = a.target;
  const lean = a.z > 0 ? stemLean(p, rowShape(p), a.z) : 0;
  return [p.x + a.x - p.rowX + a.shift[0], p.y + lean + a.shift[1], a.z];
};

const pestOnScreen = (a) => {
  const [x, y, z] = pestPlace(a);
  const { base, bulb } = plantShape(a.target);
  if (a.kind.zone !== "under") return project(x, y, z + base);
  // on the soil, in front of the bulb
  const [px, py] = project(x, y, 0.05);
  return [px, py + bulb * 0.9 * camera.scale];
};

const pestAt = (x, y) => {
  let best = null;
  let bestDistance = Math.max(22, camera.scale * 0.32);
  for (const a of alivePests()) {
    const at = pestOnScreen(a);
    const d = Math.hypot(x - at[0], y - at[1]);
    if (d < bestDistance) {
      bestDistance = d;
      best = a;
    }
  }
  return best;
};

// Never too small to be seen (and tapped) in a big garden
const pestSize = (a) => Math.max(7, a.kind.size * 0.75 * camera.scale);

// With its middle at 0, 0
const drawPest = (c, a, size) => {
  const under = a.kind.zone === "under";
  const out = under ? ramp(a.z, DEEP, DEEP + 0.8) : 1; // it comes out of the soil
  const alpha = out * (1 - clamp(Math.max((a.dead - 0.7) / 0.8, a.leaving - LEAVE_SECONDS + 1)));
  // the ones of the soil stay flat on it
  const angle = under ? (Math.cos(a.angle) < 0 ? Math.PI : 0) : a.angle;
  // from the other side of the garden it looks the other way
  const behind = camera.turnCos < 0;
  drawBug(c, a.kind, 0, 0, size, {
    angle: behind ? Math.PI - angle : angle, flip: (under ? angle !== 0 : a.flip) !== behind, steps: a.steps, flap: a.flap, eating: a.eating, stun: a.stun, dead: a.hits <= 0,
  }, alpha);

  // hits left, once it got the first one
  if (a.hits > 0 && a.hits < a.kind.hits) {
    for (let i = 0; i < a.kind.hits; i++)
      oval(c, (i - (a.kind.hits - 1) / 2) * size * 0.7, -size * 1.7, size * 0.24, size * 0.24,
        i < a.hits ? "#ff5a3c" : "rgba(255, 255, 255, 0.35)");
  }
};
