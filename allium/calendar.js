// The time of the garden: a clock and a calendar with four short seasons. Each
// day and night of daytime.js is one day. The season changes the color of the
// grass, what falls from the sky, and how the plants live.

const SEASON_DAYS = 7;
const SUNRISE_HOUR = 6;
const YEAR_DAYS = SEASON_DAYS * 4;
// tint: a color over the grass, and how much of it. falls: how many things for
// each million of px, and their colors. The rest is compared to a normal day:
// growth, water: how much a click helps, fat: the width of the bulbs, and pests:
// how often they come, and price: what a bulb is worth at the market
const SEASONS = [
  { name: "Spring", icon: "🌸", color: "#d4568c", tint: [122, 178, 70], amount: 0.12, falls: 10, colors: ["#ffd3e4", "#ffb3d0"],
    growth: 1.35, water: 1, fat: 1, pests: 1, price: 1, effect: "The plants grow faster" },
  { name: "Summer", icon: "🌻", color: "#3f8f3a", tint: [196, 178, 62], amount: 0.2, falls: 0, colors: [],
    growth: 0.85, water: 2, fat: 1, pests: 1.4, price: 1, effect: "Dry soil: watering helps twice as much, but more pests come" },
  { name: "Autumn", icon: "🍂", color: "#c4641b", tint: [208, 138, 46], amount: 0.46, falls: 14, colors: ["#d9822b", "#b5471f", "#e3b23c"],
    growth: 1, water: 1, fat: 1.12, pests: 0.8, price: 1, effect: "The bulbs are fatter: a good time to dig them up" },
  { name: "Winter", icon: "❄️", color: "#3d7fb0", tint: [236, 243, 250], amount: 0.74, falls: 110, colors: ["#ffffff"],
    growth: 0.4, water: 1, fat: 1, pests: 0.2, price: 1.35, effect: "The plants are half asleep, but bulbs sell for more" },
];

const calendarB = document.getElementById("btn-calendar");
const yearD = document.getElementById("calendarYear");
const seasonD = document.getElementById("seasonName");
const dayD = document.getElementById("dayNumber");
const clockD = document.getElementById("clock");

// Worked out from the clock by updateCalendar()
const calendar = {
  day: 0, // since the garden started, it changes at midnight
  season: null, // its number in SEASONS
  tint: [0, 0, 0],
  amount: 0,
  snow: 0, // 0 to 1, how much of it is winter
  growth: 1, water: 1, fat: 1, pests: 1, price: 1, // see SEASONS
};

const updateCalendar = () => {
  const days = daytime.sunrises + daytime.clock + SUNRISE_HOUR / 24;
  calendar.day = Math.floor(days);
  const year = (days % YEAR_DAYS) / SEASON_DAYS;
  const number = Math.floor(year);
  if (calendar.season !== null && calendar.season !== number)
    floatText(viewW / 2, viewH * 0.3, `${SEASONS[number].icon} ${SEASONS[number].name} is here`);
  calendar.season = number;

  // the last day already is a bit like the next season
  const now = SEASONS[number], next = SEASONS[(number + 1) % 4];
  const turn = ramp(year - number, 1 - 1 / SEASON_DAYS, 1);
  calendar.tint = mix(now.tint, next.tint, turn);
  for (const part of ["amount", "growth", "water", "fat", "pests", "price"]) calendar[part] = lerp(now[part], next[part], turn);
  calendar.snow = number === 3 ? 1 - turn : number === 2 ? turn : 0;
};

/* ---------- Drawing ---------- */

// A color of the grass in this season
const inSeason = (color) => css(mix(color, calendar.tint, calendar.amount));

// The grass is already drawn, this goes over it
const washSeason = (strength = 1) => {
  ctx.globalAlpha = calendar.amount * strength;
  ctx.fillStyle = css(calendar.tint);
};

// Petals, leaves or snow over the top `height` px of the screen. In winter it
// snows more when it would rain
const drawSeasonFall = (height, time) => {
  if (calm.matches) return;
  const { falls, colors } = SEASONS[calendar.season];
  const snow = calendar.season === 3;
  const count = Math.round(((viewW * height) / 1e6) * falls * (snow ? 1 + 3 * rain.amount : 1));
  colors.forEach((color, part) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = part; i < count; i += colors.length) {
      const speed = (snow ? 0.07 : 0.055) * (0.7 + 0.6 * rand(61, i));
      const way = rand(62, i) + time * speed;
      const y = (way % 1) * (height + 40) - 20;
      const x = rand(63, i + Math.floor(way) * 7) * viewW + Math.sin(time * (0.6 + rand(64, i)) + i) * 34;
      if (snow) {
        const r = 1.2 + 2.2 * rand(65, i);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
        continue;
      }
      // they turn while they fall, so they get thin and wide again
      const turn = time * (0.8 + rand(66, i)) + i;
      const size = 4 + 3 * rand(67, i), thin = size * (0.25 + 0.35 * Math.abs(Math.sin(turn * 1.7)));
      ctx.moveTo(x + Math.cos(turn) * size, y + Math.sin(turn) * size);
      ctx.ellipse(x, y, size, thin, turn, 0, TAU);
    }
    ctx.fill();
  });
};

/* ---------- The card and the year ---------- */

const dayInSeason = () => (calendar.day % SEASON_DAYS) + 1;

const showYear = (open) => {
  yearD.hidden = !open;
  calendarB.setAttribute("aria-expanded", open);
};

const yearRows = SEASONS.map(({ name, icon, color }) => {
  const row = document.createElement("div");
  row.style.setProperty("--season", color);
  row.innerHTML = `<span>${icon} ${name}</span>` + Array.from({ length: SEASON_DAYS }, (_, i) => `<i>${i + 1}</i>`).join("");
  return row;
});
const yearTitleD = document.createElement("b");
const yearEffectD = document.createElement("small");
const yearNextD = document.createElement("small");
yearD.append(yearTitleD, yearEffectD, ...yearRows, yearNextD);

const updateCard = () => {
  const { name, icon, color } = SEASONS[calendar.season];
  const minutes = Math.floor(((daytime.clock * 24 + SUNRISE_HOUR) % 24) * 6) * 10;
  const two = (n) => String(n).padStart(2, "0");
  setText(seasonD, name);
  setText(dayD, dayInSeason());
  setText(clockD, `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`);
  if (calendarB.dataset.season !== name) {
    calendarB.dataset.season = name;
    calendarB.style.setProperty("--season", color);
  }
  if (yearD.hidden) return;

  const left = SEASON_DAYS - dayInSeason() + 1;
  const next = SEASONS[(calendar.season + 1) % 4];
  setText(yearTitleD, `${icon} Year ${Math.floor(calendar.day / YEAR_DAYS) + 1}`);
  setText(yearEffectD, SEASONS[calendar.season].effect);
  setText(yearNextD, `${left} ${left === 1 ? "day" : "days"} until ${next.name.toLowerCase()}`);
  const today = calendar.day % YEAR_DAYS;
  yearRows.forEach((row, s) =>
    row.querySelectorAll("i").forEach((cell, i) => {
      const day = s * SEASON_DAYS + i;
      cell.className = day === today ? "today" : day < today ? "past" : "";
    }));
};

calendarB.addEventListener("click", () => showYear(yearD.hidden));
window.addEventListener("pointerdown", (e) => {
  if (!yearD.contains(e.target) && !calendarB.contains(e.target)) showYear(false);
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") showYear(false);
});
