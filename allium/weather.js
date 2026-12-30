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

// The lines over the top `height` px of the screen: draw(x, y, length) for each
const eachRainLine = (height, time, draw) => {
  const lines = Math.round((viewW * height * rain.amount * (1 - calendar.snow)) / 5200);
  for (let i = 0; i < lines; i++) {
    const length = 14 + 22 * rand(31, i);
    const y = ((rand(32, i) + time * (1.3 + 0.7 * rand(33, i))) % 1) * (height + length) - length;
    draw(rand(34, i + Math.floor(time * 1.3 + rand(32, i)) * 7) * (viewW + 80) - 40, y, length);
  }
};
const drawRainLines = (height, time, slant = 0.12) => {
  ctx.beginPath();
  eachRainLine(height, time, (x, y, length) => {
    ctx.moveTo(x, y);
    ctx.lineTo(x - length * slant, Math.min(height, y + length));
  });
  ctx.strokeStyle = "rgba(205, 226, 245, 0.5)";
  ctx.lineWidth = 1.3;
  ctx.stroke();
};
