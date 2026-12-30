// Day and night: the sun and the moon go over the garden, and with them change
// the light, the shadows and the sky of the three views.

const DAY_SECONDS = 120; // from sunrise to sunset
const NIGHT_SECONDS = 80;
const DAY_PART = DAY_SECONDS / (DAY_SECONDS + NIGHT_SECONDS);
const MORNING = 0.1; // when a new garden starts

// The rest is worked out from the clock by updateDay(). Colors are from 0 to 1,
// directions are [x, y, z] of the garden and point to the light.
const daytime = {
  clock: MORNING, // 0 sunrise, DAY_PART sunset, 1 sunrise again
  sunrises: 0, // since the garden started, see calendar.js
  night: 0, // 0 day, 1 night
  glow: 0, // 1 when the sun is near the horizon
  sun: [0, 0, 1],
  moon: [0, 0, -1],
  light: [0, 0, 1], // the one that is shining, sun or moon
  lightColor: [1, 1, 1],
  ambient: [1, 1, 1], // the light that comes from everywhere
  shadow: [0.5, 0.28], // how far the shadow of something 1 unit high goes
  shadowDark: 1, // 0 when there is no light to make them
};

// A half circle over the garden and back under it. half: 0 rises, 1 sets.
// noon: horizontal direction and height of its highest point
const overGarden = (half, [x, y, z]) => {
  const a = half * Math.PI;
  const flat = Math.hypot(x, y);
  const c = Math.cos(a), s = Math.sin(a);
  return [(-y / flat) * c + x * s, (x / flat) * c + y * s, z * s];
};
const SUN_NOON = [-0.599, -0.338, 0.725];
const MOON_NOON = [0.634, 0.543, 0.55];

const updateDay = (dt) => {
  const d = daytime;
  d.clock += dt / (DAY_SECONDS + NIGHT_SECONDS);
  if (d.clock >= 1) {
    d.clock -= 1;
    d.sunrises++;
  }
  const isDay = d.clock < DAY_PART;
  const half = isDay ? d.clock / DAY_PART : (d.clock - DAY_PART) / (1 - DAY_PART);
  d.sun = overGarden(isDay ? half : half + 1, SUN_NOON);
  d.moon = overGarden(isDay ? half + 1 : half, MOON_NOON);
  const height = d.sun[2];
  d.night = 1 - ramp(height, -0.3, 0.12);
  d.glow = ramp(height, -0.25, 0) * (1 - ramp(height, 0.12, 0.42));

  // both lights are off at the horizon, so the change is not seen
  d.light = isDay ? d.sun : d.moon;
  const shining = ramp(d.light[2], 0, 0.2);
  const color = isDay ? mix([1.25, 0.62, 0.28], [1.2, 1.1, 0.88], ramp(height, 0.08, 0.5)) : [0.46, 0.58, 0.9];
  d.lightColor = mix(shade(color, shining), shade([0.24, 0.27, 0.3], 1 - 0.45 * d.night), rain.amount);
  d.ambient = mix(mix([0.66, 0.72, 0.74], [0.72, 0.6, 0.6], d.glow), [0.22, 0.29, 0.48], d.night);

  const long = 0.6 / Math.max(d.light[2], 0.3);
  d.shadow = [-d.light[0] * long, -d.light[1] * long];
  d.shadowDark = shining * (1 - 0.45 * d.night) * (1 - 0.5 * rain.amount);
};

// The red of the sun near the horizon does not go through the rain
const clearGlow = () => daytime.glow * (1 - rain.amount);

// A color from 0 to 1 of something far away, in the light of the hour
const inDaylight = (color) =>
  color.map((v, i) => v * lerp(lerp(1, [1, 0.8, 0.64][i], clearGlow()), [0.16, 0.23, 0.42][i], daytime.night));

/* ---------- Drawing ---------- */

// The colors under this get multiplied by it
const dayTint = () => mix(mix([255, 255, 255], [255, 226, 196], clearGlow()), [104, 122, 188], daytime.night);

// The light of the hour over the top `height` px of what is already drawn
const drawDayTint = (height, strength = 1) => {
  if (daytime.night < 0.01 && daytime.glow < 0.01) return;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = css(mix([255, 255, 255], dayTint(), strength));
  ctx.fillRect(0, 0, viewW, height);
  ctx.globalCompositeOperation = "source-over";
};
