// The rhythm of cleaning: each part that comes off, without long pauses, makes
// the combo longer, and with it the tools work faster. Nothing is lost when it
// stops. Here are also the sparks that fly.

const COMBO_SECONDS = 2.5;
const COMBO_SECONDS_KEYS = 4; // the arrows need more time to get to a place
const COMBO_FULL = 30; // no faster after this
const COMBO_WORDS = { 8: "Nice rhythm!", 16: "Faster!", 30: "In the flow! ✨", 60: "Bulb master! 👑" };
const MOST_SPARKS = 180;

const RECORD_FROM = 10; // shorter ones are not worth a message

// best is saved, record is true while the best one is getting longer
const combo = { count: 0, left: 0, pop: 0, best: 0, record: false };
let sparks = []; // { x, y, vx, vy, age, life, size, color, star } in px

const comboTime = () => (table.byKeys ? COMBO_SECONDS_KEYS : COMBO_SECONDS);
const comboPace = () => Math.min(1, combo.count / COMBO_FULL);
const comboSpeed = () => 1 + 1.2 * comboPace();

const stopCombo = () => {
  combo.count = combo.left = combo.pop = 0;
  combo.record = false;
  sparks = [];
  stopMusic();
};

// working is true while the combo has to wait: the water is on some dirt, a
// piece of peel is being pulled, or the next bulb is on its way
const updateCombo = (dt, working) => {
  if (!working) combo.left -= dt;
  if (combo.left <= 0) {
    combo.count = 0;
    combo.record = false;
  }
  combo.pop = Math.max(0, combo.pop - dt * 5);
  updateMusic(combo.count, comboPace());
  for (const s of sparks) {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.star) {
      s.vx *= 1 - 2.5 * dt;
      s.vy *= 1 - 2.5 * dt;
    } else s.vy += 620 * dt;
  }
  sparks = sparks.filter((s) => s.age < s.life);
};

// done, 0 to 1, is how much of the step is done: the notes go up with it.
// Gives the word for this combo, if it has one
const addHit = (done) => {
  combo.count++;
  combo.left = comboTime();
  combo.pop = 1;
  addNote(Math.round(done * 9));
  if (coarsePointer.matches && navigator.vibrate) navigator.vibrate(8);
  if (combo.count <= combo.best) return COMBO_WORDS[combo.count];
  const first = !combo.record && combo.best >= RECORD_FROM;
  combo.best = combo.count;
  if (!first) return COMBO_WORDS[combo.count];
  combo.record = true;
  playSound("record");
  return "New best combo! 🏆";
};

const addSparks = (x, y, count, colors, star = false) => {
  if (calm.matches) return;
  for (let i = 0; i < count && sparks.length < MOST_SPARKS; i++) {
    const a = star ? (i / count) * TAU : Math.random() * TAU;
    const speed = star ? 190 + Math.random() * 190 : 50 + Math.random() * 170;
    sparks.push({
      x, y, star,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (star ? 0 : 110),
      age: 0,
      life: star ? 0.6 + Math.random() * 0.5 : 0.35 + Math.random() * 0.3,
      size: star ? 6 + Math.random() * 8 : 2 + Math.random() * 3.5,
      color: colors[i % colors.length],
    });
  }
};

/* ---------- Drawing ---------- */

const drawStar = (x, y, r, color) => {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, far = i % 2 ? r * 0.28 : r;
    ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
  }
  ctx.fillStyle = color;
  ctx.fill();
};

const drawSparks = () => {
  for (const { x, y, age, life, size, color, star } of sparks) {
    const left = 1 - age / life;
    if (!star) {
      oval(ctx, x, y, size * left, size * left, color);
      continue;
    }
    drawStar(x, y, size * Math.sin(Math.min(1, left * 1.4) * Math.PI * 0.5), color);
  }
};

// The number, inside a ring with the time that is left
const drawCombo = (x, y) => {
  if (combo.count < 3) return;
  const pace = comboPace();
  const r = 25 + pace * 7;
  ctx.save();
  ctx.translate(x, y);
  if (!calm.matches) ctx.scale(1 + combo.pop * 0.16, 1 + combo.pop * 0.16);
  oval(ctx, 0, 0, r, r, "rgba(20, 28, 16, 0.82)");
  ctx.lineCap = "round";
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = css(mix([255, 236, 170], [255, 168, 60], pace));
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(combo.left / comboTime()));
  ctx.stroke();
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${Math.round(r * 0.66)}px sans-serif`;
  ctx.fillText(`×${combo.count}`, 0, 1);
  ctx.restore();
};
