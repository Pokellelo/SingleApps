// Rain comes now and then. It makes everything grow a bit faster, makes
// the soil wet, and brings the pests of the soil while the ones of the
// surface hide. In winter it looks like snow, see drawSeasonFall().

const RAIN_GROWTH = 0.35; // extra growth while it rains
const RAIN_SECONDS = [18, 32]; // how long it lasts
const DRY_SECONDS = [45, 100]; // and the wait until the next one

const between = ([min, max]) => min + Math.random() * (max - min);

const rain = {
  amount: 0, // 0 dry, 1 raining, in between when it starts or stops
  left: 0,
  next: between(DRY_SECONDS),
  soil: 0, // how wet the soil is, it lasts longer than the rain
};

const startRain = (seconds = between(RAIN_SECONDS)) => {
  rain.left = seconds;
  rain.next = between(DRY_SECONDS);
};

const stopRain = () => {
  rain.left = rain.amount = rain.soil = 0;
  rain.next = between(DRY_SECONDS);
};

const updateRain = (dt) => {
  if (rain.left > 0) rain.left -= dt;
  else if ((rain.next -= dt) <= 0) startRain();
  const target = rain.left > 0 ? 1 : 0;
  rain.amount += clamp(target - rain.amount, -dt / 2.5, dt / 2.5);
  rain.soil += clamp(rain.amount - rain.soil, -dt / 40, dt / 12);
};

// Pests of the soil come out with the rain, the others mostly stay away
const rainWeight = (kind) => lerp(1, kind.zone === "under" ? 3 : 0.3, rain.amount);

/* ---------- Drawing ---------- */

// Falling lines over the top `height` px of the screen
const drawRainLines = (height, time, slant = 0.12) => {
  const amount = rain.amount * (1 - calendar.snow);
  if (amount < 0.02) return;
  const lines = Math.round((viewW * height * amount) / 5200);
  ctx.beginPath();
  for (let i = 0; i < lines; i++) {
    const length = 14 + 22 * rand(31, i);
    const y = ((rand(32, i) + time * (1.3 + 0.7 * rand(33, i))) % 1) * (height + length) - length;
    const x = rand(34, i + Math.floor(time * 1.3 + rand(32, i)) * 7) * (viewW + 80) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - length * slant, Math.min(height, y + length));
  }
  ctx.strokeStyle = "rgba(205, 226, 245, 0.5)";
  ctx.lineWidth = 1.3;
  ctx.stroke();
};

// Seen from above: a darker day, rings where the drops land and the drops
const drawAerialRain = (time) => {
  if (rain.amount < 0.02) return;
  ctx.fillStyle = `rgba(22, 34, 58, ${0.26 * rain.amount})`;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.beginPath();
  const rings = Math.round((viewW * viewH * rain.amount * (1 - calendar.snow)) / 9000);
  for (let i = 0; i < rings; i++) {
    const beat = time * 1.7 + rand(41, i);
    const turn = Math.floor(beat);
    const r = (beat - turn) * 0.16 * camera.scale;
    const x = rand(42 + (turn % 50), i) * viewW;
    const y = rand(143 + (turn % 50), i) * viewH;
    ctx.moveTo(x + r, y);
    ctx.ellipse(x, y, r, r * camera.sin, 0, 0, TAU);
  }
  ctx.strokeStyle = "rgba(210, 230, 248, 0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawRainLines(viewH, time);
};
