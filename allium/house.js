// Inside of the house: one room of wood, empty at first. Every thing from the
// shop has its place in it, and some of them can be used.

const SLEEP_SPEED = 18; // how much faster the time goes in bed

const houseD = document.getElementById("houseButtons");
const sleepB = document.getElementById("btn-sleep");
const eatB = document.getElementById("btn-eat");
const washB = document.getElementById("btn-wash");
let sleeping = false;
let napping = false; // during the day, only until there is enough stamina
let washing = null; // { left, hot }, left in seconds

// In units, standing on 0, 0. card: it is for the shop, not in the room.
// at: where it goes, x from -1 to 1 and y from 0, the wall, to 1, the front.
// up: how high it hangs on the wall
const HOME_THINGS = {
  rug: {
    at: [0.05, 0.62], wide: 3.6, high: 1.2,
    draw: (c) => {
      for (const [k, color] of [[1, "#8f3a34"], [0.82, "#d8b06a"], [0.7, "#a8483e"], [0.38, "#e4c88a"], [0.26, "#7c2f2c"]]) {
        c.beginPath();
        c.ellipse(0, -0.5, 1.75 * k, 0.5 * k, 0, 0, TAU);
        c.fillStyle = color;
        c.fill();
      }
    },
  },
  bed: {
    at: [-0.66, 0.36], wide: 3.5, high: 2,
    draw: (c) => {
      c.fillStyle = "#7a5232";
      c.fillRect(-1.75, -1.75, 0.16, 1.75);
      c.fillRect(1.55, -1.05, 0.16, 1.05);
      c.fillRect(-1.65, -0.62, 3.3, 0.24);
      c.fillStyle = "#e9e2d0";
      c.beginPath();
      c.roundRect(-1.6, -0.98, 3.15, 0.4, 0.1);
      c.fill();
      c.fillStyle = "#fbf8ef";
      c.beginPath();
      c.roundRect(-1.55, -1.24, 0.85, 0.34, 0.14);
      c.fill();
      c.fillStyle = "#5b7fb0";
      c.beginPath();
      c.roundRect(-0.7, -1.1, 2.28, 0.6, 0.12);
      c.fill();
      c.fillStyle = "rgba(255, 255, 255, 0.22)";
      for (let i = 0; i < 4; i++) c.fillRect(-0.5 + i * 0.52, -1.1, 0.12, 0.6);
    },
  },
  table: {
    at: [0.12, 0.6], wide: 2.7, high: 1.5,
    draw: (c) => {
      for (const x of [-1.15, 1.15]) { // the stools
        limb(c, [[x - 0.2, 0.04], [x - 0.14, -0.5]], 0.08, [110, 74, 46]);
        limb(c, [[x + 0.2, 0.04], [x + 0.14, -0.5]], 0.08, [110, 74, 46]);
        blob(c, x, -0.54, 0.32, 0.11, [168, 116, 70]);
      }
      for (const x of [-0.6, 0.6]) limb(c, [[x, 0.12], [x * 0.9, -0.9]], 0.11, [122, 82, 50]);
      blob(c, 0, -0.93, 0.95, 0.26, [122, 80, 48]);
      blob(c, 0, -0.99, 0.95, 0.26, [190, 136, 84]);
      blob(c, -0.2, -1.08, 0.2, 0.1, [250, 248, 240]);
      c.beginPath();
      c.arc(-0.2, -1.07, 0.21, 0, Math.PI);
      c.fillStyle = "#4a7fb5";
      c.fill();
    },
  },
  stove: {
    at: [0.66, 0.06], wide: 1.6, high: 2.1,
    draw: (c, time) => {
      c.fillStyle = "#8d8a84";
      c.fillRect(-0.75, -1.05, 1.5, 1.05);
      c.fillStyle = "#6c6964";
      c.fillRect(-0.82, -1.13, 1.64, 0.14);
      c.fillStyle = "#241a16";
      c.beginPath();
      c.roundRect(-0.42, -0.72, 0.84, 0.6, 0.1);
      c.fill();
      for (let i = 0; i < 4; i++) {
        const h = 0.25 + 0.12 * Math.sin(time * 9 + i * 2);
        c.beginPath();
        c.moveTo(-0.32 + i * 0.17, -0.14);
        c.quadraticCurveTo(-0.3 + i * 0.17, -0.14 - h, -0.24 + i * 0.17, -0.2 - h);
        c.quadraticCurveTo(-0.12 + i * 0.17, -0.14 - h * 0.6, -0.14 + i * 0.17, -0.14);
        c.fillStyle = i % 2 ? "#ffb02e" : "#f2622a";
        c.fill();
      }
      c.fillStyle = "#2f3438";
      c.beginPath();
      c.roundRect(-0.42, -1.55, 0.84, 0.44, 0.1);
      c.fill();
      limb(c, [[-0.5, -1.42], [0.5, -1.42]], 0.07, [70, 76, 82]);
      blob(c, 0, -1.56, 0.42, 0.09, [92, 98, 104]);
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.4 + i / 3) % 1;
        c.fillStyle = `rgba(255, 255, 255, ${0.28 * Math.sin(t * Math.PI)})`;
        c.beginPath();
        c.arc(Math.sin(t * 5 + i) * 0.12, -1.66 - t * 0.7, 0.1 + t * 0.12, 0, TAU);
        c.fill();
      }
    },
  },
  shelf: {
    at: [-0.12, 0], up: 2.1, wide: 1.9, high: 1.1,
    draw: (c) => {
      c.fillStyle = "#8a5c36";
      c.fillRect(-0.95, -0.1, 1.9, 0.1);
      for (const [x, color] of [[-0.75, "#c8553d"], [-0.6, "#e0b04c"], [-0.46, "#4f7f9c"], [-0.31, "#6f9a5a"]]) {
        c.fillStyle = color;
        c.fillRect(x, -0.58, 0.12, 0.48);
      }
      limb(c, [[0.38, -0.36], [0.4, -0.85]], 0.04, [88, 138, 66]);
      drawHead(c, 0.4, -0.98, 0.2, 1, 0, 0);
      c.beginPath();
      c.moveTo(0.26, -0.42);
      c.quadraticCurveTo(0.16, -0.18, 0.3, -0.1);
      c.lineTo(0.5, -0.1);
      c.quadraticCurveTo(0.62, -0.18, 0.52, -0.42);
      c.fillStyle = "#e9e4da";
      c.fill();
    },
  },
  boiler: {
    at: [0.34, 0], up: 2.05, wide: 0.9, high: 1.4,
    draw: (c, time) => {
      limb(c, [[-0.2, 0], [-0.2, 0.4]], 0.06, [176, 116, 72]);
      limb(c, [[0.2, 0], [0.2, 0.4]], 0.06, [176, 116, 72]);
      const steel = c.createLinearGradient(-0.45, 0, 0.45, 0);
      steel.addColorStop(0, "#dfe4e8");
      steel.addColorStop(0.35, "#ffffff");
      steel.addColorStop(1, "#aab2b9");
      c.fillStyle = steel;
      c.beginPath();
      c.roundRect(-0.43, -1.35, 0.86, 1.35, 0.22);
      c.fill();
      blob(c, 0, -0.3, 0.12, 0.12, [240, 240, 236]);
      limb(c, [[0, -0.3], [0.07, -0.36]], 0.02, [200, 50, 40]);
      blob(c, 0.26, -0.16, 0.04, 0.04, Math.sin(time * 2) > -0.5 ? [250, 70, 50] : [120, 40, 34]);
    },
  },
  lamp: {
    at: [-0.97, 0.3], wide: 0.9, high: 2.5,
    draw: (c) => {
      blob(c, 0, -0.03, 0.32, 0.08, [70, 56, 44]);
      limb(c, [[0, 0], [0, -1.8]], 0.06, [92, 74, 56]);
      c.beginPath();
      tracePoints(c, [[-0.24, -2.42], [0.24, -2.42], [0.44, -1.76], [-0.44, -1.76]]);
      c.fillStyle = "#ffd98a";
      c.fill();
      c.strokeStyle = "#d89b45";
      c.lineWidth = 0.03;
      c.stroke();
    },
  },
  tv: {
    at: [0.97, 0.62], wide: 1.8, high: 1.9,
    draw: (c, time, card) => {
      c.fillStyle = "#7c5636";
      c.fillRect(-0.85, -0.55, 1.7, 0.55);
      c.fillStyle = "#593c25";
      c.fillRect(-0.02, -0.5, 0.04, 0.45);
      c.fillStyle = "#1c1e22";
      c.beginPath();
      c.roundRect(-0.8, -1.72, 1.6, 1.12, 0.08);
      c.fill();
      c.fillStyle = "#5fa0c8";
      c.fillRect(-0.7, -1.62, 1.4, 0.88);
      c.fillStyle = "#e9e2c8";
      c.fillRect(-0.7, -0.96, 1.4, 0.22);
      drawPerson(c, -0.35, -0.77, 0.82, STANDING, personOf(0.42), {});
      c.fillStyle = "#e9e2c8";
      c.fillRect(-0.7, -0.96, 1.4, 0.22);
      c.save();
      c.translate(0.32, -1.27 + Math.sin(time * 3) * 0.02);
      const scale = { small: 0.13, medium: 0.17, large: 0.21, giant: 0.25 }[card ? "large" : wantedOn(calendar.day + 1)];
      c.scale(scale, scale);
      const screen = ctx;
      ctx = c;
      drawCleanBulb();
      ctx = screen;
      c.restore();
      c.fillStyle = "#8d2f2a";
      c.font = "bold 0.16px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("TOMORROW", 0, -0.85);
    },
  },
  fan: {
    at: [-0.14, 0.1], wide: 1, high: 2,
    draw: (c, time) => {
      blob(c, 0, -0.03, 0.3, 0.08, [196, 202, 206]);
      limb(c, [[0, 0], [0, -1.25]], 0.07, [206, 212, 216]);
      for (let i = 0; i < 3; i++) {
        const a = time * 13 + (i / 3) * TAU;
        blob(c, Math.cos(a) * 0.2, -1.5 + Math.sin(a) * 0.2, 0.2, 0.11, [110, 170, 196], a);
      }
      c.beginPath();
      for (const r of [0.44, 0.3]) {
        c.moveTo(r, -1.5);
        c.arc(0, -1.5, r, 0, TAU);
      }
      c.strokeStyle = "rgba(230, 236, 240, 0.9)";
      c.lineWidth = 0.03;
      c.stroke();
      blob(c, 0, -1.5, 0.07, 0.07, [230, 234, 238]);
    },
  },
};

const houseLayout = () => {
  const bottom = viewH - (viewH < 500 ? 16 : 150), top = viewH < 500 ? 8 : 128;
  const unit = Math.min(viewW / 9.2, (bottom - top) / 6.2);
  const wall = bottom - unit * 2.5; // where the floor starts
  const half = Math.min(viewW / 2, unit * 5.4);
  return { unit, wall, bottom, top, half, x: viewW / 2 };
};
const spotInRoom = ({ at: [ax, ay], up = 0 }) => {
  const { unit, wall, half, x, bottom } = houseLayout();
  const size = unit * (1 + 0.22 * ay);
  return [x + ax * (half - unit * (1.05 - 0.35 * ay)), wall + ay * (bottom - wall) - up * unit, size];
};

const drawRoom = (time) => {
  const { unit, wall, half, x } = houseLayout();
  const lit = lerp(1, owns("lamp") ? 0.82 : 0.5, daytime.night);
  // the wall of planks
  ctx.fillStyle = css(shade([150, 112, 74], lit));
  ctx.fillRect(0, 0, viewW, wall);
  const plank = unit * 0.52;
  for (let i = 0; i * plank < wall; i++) {
    const y = wall - (i + 1) * plank;
    ctx.fillStyle = css(shade([178, 136, 92], lit * (0.88 + 0.16 * rand(91, i))));
    ctx.fillRect(0, y, viewW, plank - 2);
    ctx.fillStyle = "rgba(70, 40, 20, 0.16)";
    for (let k = 0; k < 7; k++) ctx.fillRect(rand(92 + i, k) * viewW, y + plank * (0.2 + 0.6 * rand(93 + i, k)), unit * (0.5 + rand(94 + i, k)), 1.5);
  }
  for (const k of [-1, -0.34, 0.34, 1]) {
    ctx.fillStyle = css(shade([122, 86, 54], lit));
    ctx.fillRect(x + k * half - unit * 0.1, 0, unit * 0.2, wall);
  }
  // the floor, its planks come to the front
  ctx.fillStyle = css(shade([120, 84, 54], lit));
  ctx.fillRect(0, wall, viewW, viewH - wall);
  ctx.beginPath();
  for (let i = -14; i <= 14; i++) {
    ctx.moveTo(x + i * unit * 0.55, wall);
    ctx.lineTo(x + i * unit * 0.95, viewH);
  }
  ctx.strokeStyle = "rgba(50, 28, 14, 0.42)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(40, 22, 10, 0.4)";
  ctx.fillRect(0, wall - 3, viewW, 7);

  // the window, with the forest and the time of the day outside
  const wx = x - half * 0.68, wy = wall - unit * 3.05, w = unit * 1.7, h = unit * 1.35;
  const { night, glow } = daytime;
  const sky = ctx.createLinearGradient(0, wy, 0, wy + h);
  sky.addColorStop(0, css(mix(mix([122, 182, 222], [150, 140, 180], glow), [18, 26, 56], night)));
  sky.addColorStop(1, css(mix(mix([214, 232, 234], [255, 184, 120], glow), [40, 52, 84], night)));
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx, wy, w, h);
  ctx.clip();
  if (night > 0.6) {
    for (let i = 0; i < 9; i++) oval(ctx, wx + rand(95, i) * w, wy + rand(96, i) * h * 0.6, 1.2, 1.2, "rgba(255, 255, 255, 0.8)");
    oval(ctx, wx + w * 0.74, wy + h * 0.26, unit * 0.13, unit * 0.13, "#f6f2d8");
  }
  for (const [k, tone] of [[0.55, 0.5], [0.72, 0.36]]) {
    ctx.beginPath();
    ctx.moveTo(wx, wy + h);
    for (let i = 0; i <= 12; i++) ctx.lineTo(wx + (i / 12) * w, wy + h * (k + 0.12 * Math.sin(i * 1.7 + k * 9)));
    ctx.lineTo(wx + w, wy + h);
    ctx.fillStyle = css(shade(mix([92, 146, 86], [230, 238, 244], calendar.snow * 0.6), (tone + 0.4) * lerp(1, 0.28, night)));
    ctx.fill();
  }
  if (rain.amount > 0.05) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const ry = wy + ((rand(97, i) + time * 1.5) % 1) * h, rx = wx + rand(98, i) * w;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 2, ry + 12);
    }
    ctx.strokeStyle = `rgba(220, 234, 246, ${0.6 * rain.amount})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = css(shade([110, 74, 44], lit));
  ctx.lineWidth = unit * 0.13;
  ctx.strokeRect(wx, wy, w, h);
  ctx.beginPath();
  ctx.moveTo(wx + w / 2, wy);
  ctx.lineTo(wx + w / 2, wy + h);
  ctx.lineWidth = unit * 0.07;
  ctx.stroke();

  // the light bulb of the ceiling
  const bx = x + half * 0.2, by = Math.max(wall - unit * 3.4, viewH < 500 ? 30 : 150);
  limb(ctx, [[bx, 0], [bx, by]], 2, [40, 30, 24]);
  oval(ctx, bx, by + unit * 0.1, unit * 0.09, unit * 0.13, night > 0.3 ? "#ffe9a8" : "#e8e4d4");
};

// When there is nothing else to sleep on
const drawMat = () => {
  const [x, y, size] = spotInRoom(HOME_THINGS.bed);
  ctx.save();
  ctx.translate(x, y + size * 0.25);
  ctx.scale(size, size);
  ctx.beginPath();
  tracePoints(ctx, [[-1.4, -0.42], [1.25, -0.42], [1.5, 0], [-1.6, 0]]);
  ctx.fillStyle = "#c9ab6c";
  ctx.fill();
  ctx.beginPath();
  for (let i = 1; i < 14; i++) {
    ctx.moveTo(-1.4 + (i / 14) * 2.65, -0.42);
    ctx.lineTo(-1.6 + (i / 14) * 3.1, 0);
  }
  ctx.strokeStyle = "rgba(110, 80, 36, 0.4)";
  ctx.lineWidth = 0.02;
  ctx.stroke();
  ctx.restore();
};

const isEvening = () => daytime.clock > DAY_PART - 0.12;
const canSleep = () => isEvening() || needs.stamina < 0.6;

const updateHouseButtons = () => {
  setHidden(houseD, view !== "house");
  if (houseD.hidden) {
    setHidden(wardrobeD, true);
    return;
  }
  updateWardrobe();
  sleepB.disabled = washing !== null || (!canSleep() && !sleeping);
  setText(sleepB, sleeping ? "Wake up" : isEvening() ? "😴 Sleep" : "😴 Rest");
  eatB.disabled = sleeping || washing !== null || !meals || needs.food > 0.9;
  setText(eatB, `🍚 Eat (${meals})`);
  washB.disabled = sleeping || washing !== null || needs.clean > washKind().most - 0.04;
  setText(washB, owns("boiler") ? "🚿 Hot shower" : "🪣 Cold wash");
};
sleepB.addEventListener("click", () => {
  if (washing) return;
  sleeping = !sleeping && canSleep();
  napping = sleeping && !isEvening();
  if (sleeping && chicksToLock()) floatText(viewW / 2, viewH * 0.35, "🦊 The chicks are still outside!");
});
eatB.addEventListener("click", eat);
washB.addEventListener("click", () => {
  if (sleeping || washing || needs.clean > washKind().most - 0.04) return;
  startSound();
  washing = { left: washKind().seconds, hot: owns("boiler") };
});

const wakeUp = () => {
  floatText(viewW / 2, viewH * 0.35, napping ? "⚡ Rested!" : "☀️ Good morning!");
  if (!napping && eaten) floatText(viewW / 2, viewH * 0.42, `🦊 A fox took ${chickWords(eaten)}`);
  sleeping = napping = false;
  save();
};
const updateWash = (dt) => {
  const { most, seconds } = washKind();
  washing.left -= dt;
  if (needs.clean < most) changeNeed("clean", Math.min(most - needs.clean, (dt / seconds) * 1.1));
  if (washing.left > 0) return;
  floatText(viewW / 2, viewH * 0.35, washing.hot ? "✨ Completely clean!" : "🥶 Cold, but cleaner");
  if (washing.hot) changeNeed("stamina", 0.08);
  washing = null;
  playSound("done");
  save();
};

// Behind a curtain, in a wooden tub. The water comes from the boiler, or from a
// bucket that hangs there
const WASH_AT = { at: [0.34, 0.1] };
const drawWash = (time) => {
  const [px, y, size] = spotInRoom(WASH_AT);
  const { hot } = washing, x = px - size * 0.85;
  oval(ctx, x, y, size * 0.95, size * 0.16, "rgba(30, 16, 8, 0.3)");
  drawPerson(ctx, x, y - size * 0.08, size * 2.5, mixPose(STANDING, REACHING, inSteps(0.12 + 0.12 * Math.sin(time * 5), 12)), farmerLook(), { side: 1 });
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = ctx.lineJoin = "round";
  if (hot) {
    limb(ctx, [[0.85, -2.95], [0.1, -2.95], [0.1, -2.84]], 0.07, [176, 116, 72]);
    blob(ctx, 0.1, -2.8, 0.2, 0.06, [196, 202, 206]);
  } else {
    limb(ctx, [[0.42, -3.6], [0.42, -3.1]], 0.03, [120, 92, 60]);
    ctx.save();
    ctx.translate(0.42, -2.95);
    ctx.rotate(-0.9);
    ctx.beginPath();
    tracePoints(ctx, [[-0.26, -0.24], [0.26, -0.24], [0.2, 0.26], [-0.2, 0.26]]);
    ctx.fillStyle = "#8f98a0";
    ctx.fill();
    limb(ctx, [[-0.26, -0.24], [0.26, -0.24]], 0.05, [186, 194, 200]);
    ctx.restore();
  }
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const way = (time * 2.2 + rand(391, i)) % 1, wx = 0.08 + (rand(392, i) - 0.5) * (0.34 + 0.24 * way);
    ctx.moveTo(wx, -2.72 + way * 1);
    ctx.lineTo(wx, -2.6 + way * 1);
  }
  ctx.strokeStyle = "rgba(168, 214, 240, 0.85)";
  ctx.lineWidth = 0.035;
  ctx.stroke();
  // the curtain
  limb(ctx, [[-0.85, -1.98], [0.85, -1.98]], 0.05, [150, 156, 160]);
  for (let i = 0; i < 10; i++) {
    const w = 1.6 / 10, sway = 0.02 * Math.sin(time * 2 + i);
    ctx.fillStyle = i % 2 ? "#e9eef0" : "#7fb2cc";
    ctx.beginPath();
    tracePoints(ctx, [[-0.8 + i * w, -1.96], [-0.8 + (i + 1) * w + 0.005, -1.96], [-0.8 + (i + 1) * w + sway + 0.005, -0.3], [-0.8 + i * w + sway, -0.3]]);
    ctx.fill();
  }
  // the tub
  ctx.beginPath();
  tracePoints(ctx, [[-0.92, -0.46], [0.92, -0.46], [0.8, 0.06], [-0.8, 0.06]]);
  ctx.fillStyle = "#8a5c36";
  ctx.fill();
  for (let i = 1; i < 8; i++) limb(ctx, [[-0.92 + i * 0.23, -0.44], [-0.8 + i * 0.2, 0.05]], 0.015, [96, 62, 36]);
  limb(ctx, [[-0.88, -0.3], [0.88, -0.3]], 0.05, [150, 156, 160]);
  for (let i = 0; i < (hot ? 7 : 0); i++) {
    const way = (time * 0.35 + i / 7) % 1;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.34 * Math.sin(way * Math.PI)})`;
    ctx.beginPath();
    ctx.arc((rand(393, i) - 0.5) * 1.7 + Math.sin(time + i) * 0.1, -1.7 - way * 1.5, 0.16 + 0.24 * way, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
};

const houseScene = {
  close: () => {
    sleeping = napping = false;
    washing = null;
    setWater("");
  },
  update: (dt) => {
    if (washing) updateWash(dt);
    setWater(washing ? "clean" : "");
    if (!sleeping) return;
    if (napping && needs.stamina >= sleepPlace().most - 0.02) wakeUp();
    else if (isEvening()) napping = false; // it got late: until the morning
    else if (!napping) wakeUp();
  },
  draw: (time) => {
    drawRoom(time);
    if (!owns("bed")) drawMat();
    const farmerAt = owns("table") ? [-0.25, 0.75] : [0.1, 0.7];
    const parts = HOME_ITEMS.filter(({ id }) => owns(id)).map(({ id }) => ({ ...HOME_THINGS[id], id }));
    const order = ({ id, at }) => (id === "rug" ? -1 : at[1]);
    if (washing) parts.push({ id: "wash", ...WASH_AT });
    else if (!sleeping) parts.push({ id: "farmer", at: farmerAt });
    for (const part of parts.sort((a, b) => order(a) - order(b))) {
      const [x, y, size] = spotInRoom(part);
      if (part.id === "farmer") {
        oval(ctx, x, y, size * 0.5, size * 0.1, "rgba(30, 16, 8, 0.3)");
        const breath = 0.05 + 0.05 * Math.sin(time * 1.3);
        drawPerson(ctx, x, y, size * 2.5, mixPose(SQUATTING, STANDING, inSteps(breath * 0.4, 50)), farmerLook(), { side: 1 });
        continue;
      }
      if (part.id === "wash") {
        drawWash(time);
        continue;
      }
      if (!part.up && part.id !== "rug") oval(ctx, x, y, size * part.wide * 0.5, size * 0.12, "rgba(30, 16, 8, 0.28)");
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      ctx.lineCap = ctx.lineJoin = "round";
      part.draw(ctx, time);
      ctx.restore();
    }
    if (sleeping) {
      // only the head is out of the blanket
      const [x, bedY, size] = spotInRoom(HOME_THINGS.bed), y = bedY + (owns("bed") ? 0 : size * 1.12);
      if (!owns("bed")) {
        ctx.fillStyle = "#6f8a9c";
        ctx.beginPath();
        ctx.roundRect(x - size * 0.92, y - size * 1.34, size * 2.1, size * 0.4, size * 0.14);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
        for (let i = 0; i < 4; i++) ctx.fillRect(x + size * (-0.66 + i * 0.48), y - size * 1.34, size * 0.1, size * 0.4);
      }
      ctx.save();
      ctx.translate(x - size * 1.12, y - size * 1.28);
      ctx.rotate(-Math.PI / 2 + 0.2);
      drawPerson(ctx, 0, size * 2.2, size * 2.45, STANDING, farmerLook(), { headOnly: true, asleep: true });
      ctx.restore();
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.textAlign = "center";
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.35 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(t * Math.PI);
        ctx.font = `bold ${size * (0.2 + 0.2 * t)}px sans-serif`;
        ctx.fillText("z", x - size * (0.8 - t * 0.5), y - size * (1.6 + t * 1.2));
      }
      ctx.globalAlpha = 1;
    }
    // the night, then the lights that are on
    const { night } = daytime;
    if (night > 0.02) {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = css(mix([255, 255, 255], sleeping ? [112, 122, 172] : owns("lamp") ? [186, 168, 158] : [122, 116, 142], night));
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalCompositeOperation = "lighter";
      const { x, half, wall, unit } = houseLayout();
      if (!sleeping) drawHalo(x + half * 0.2, Math.max(wall - unit * 3.4, 150) + unit * 0.1, unit * 2.4, "255, 196, 110", 0.34 * night);
      if (owns("lamp") && !sleeping) {
        const [lx, ly, size] = spotInRoom(HOME_THINGS.lamp);
        drawHalo(lx, ly - size * 2.1, size * 3.4, "255, 190, 100", 0.55 * night);
      }
      if (owns("stove")) {
        const [sx, sy, size] = spotInRoom(HOME_THINGS.stove);
        drawHalo(sx, sy - size * 0.4, size * 1.5, "255, 130, 50", 0.45 * night);
      }
      ctx.globalCompositeOperation = "source-over";
    }
  },
  key: (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    sleepB.click();
  },
  title: () => {
    const n = HOME_ITEMS.filter(({ id }) => owns(id)).length;
    return ["Your house", n ? `${n} of ${HOME_ITEMS.length} things` : "There is nothing here yet"];
  },
  hint: () => {
    if (coopWarning()) return coopWarning();
    if (sleeping) return napping ? "Resting…" : "Sleeping…";
    if (washing) return washing.hot ? "Hot water, at last" : "It is very cold!";
    if (isExhausted()) return "No energy left: rest before you go on";
    if (needs.stamina < 0.4 && !canSleep()) return "You are tired: rest a bit";
    if (needs.food < LOW) return meals ? "You are hungry: eat something" : "You are hungry: buy food at the shops";
    if (needs.clean < LOW) return "You are dirty: people at the market will not stop";
    if (Math.abs(needs.heat) > 0.5) return needs.heat < 0 ? "It is cold in here. A stove would help" : "It is hot in here. A fan would help";
    if (dressHint()) return dressHint();
    if (owns("tv")) return `📺 Tomorrow they will want ${sizeNamed(wantedOn(calendar.day + 1)).name.toLowerCase()} bulbs`;
    return HOME_ITEMS.every(({ id }) => owns(id)) ? "It feels like home" : "Sell bulbs at the market, then buy things at the shops";
  },
};

const SCENES = { market: marketScene, shops: shopsScene, house: houseScene };
