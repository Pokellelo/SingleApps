// The basket that the farmer carries on the back. It is small at the start and
// has a limit of bulbs, dirty and clean together. The shops have a bigger one.

const BASKETS = {
  small: { room: 12, wide: 0.27, high: 0.25, market: 0.76 }, // market: how big it is there
  big: { room: 40, wide: 0.38, high: 0.38, market: 1 },
};
const basketNow = () => BASKETS[owns("bigbasket") ? "big" : "small"];
const isBasketFull = () => bulbTotal() >= basketNow().room;

const basketHint = () => {
  if (isBasketFull()) return owns("bigbasket") ? "Your basket is full: plant or sell some bulbs" : "Your basket is full: sell some bulbs, or buy a bigger one";
  return `Tap a plant to dig up its bulb · ${bulbTotal()} of ${basketNow().room} in your basket`;
};

/* ---------- Drawing ---------- */

const CANE = [206, 160, 98];

// With its mouth at 0, 0. rows: of the weave. full: how many bulbs it has
const drawBasketTall = (c, w, h, full = 0, rows = 6) => {
  const low = 0.33, thin = h / rows; // half of the bottom, of w
  const half = (y) => lerp(0.5, low, y / h) * w;
  c.save();
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  c.moveTo(-half(0), 0);
  c.lineTo(-half(h * 0.9), h * 0.9);
  c.quadraticCurveTo(-low * w, h, -low * w * 0.7, h);
  c.quadraticCurveTo(0, h * 1.05, low * w * 0.7, h);
  c.quadraticCurveTo(low * w, h, half(h * 0.9), h * 0.9);
  c.lineTo(half(0), 0);
  c.closePath();
  c.fillStyle = "#6b4324";
  c.fill();
  c.save();
  c.clip();
  // canes that cross, and one around at each row
  const canes = Math.round((w / h) * rows * 1.1);
  for (const [way, color] of [[1, shade(CANE, 0.74)], [-1, shade(CANE, 0.88)]])
    for (let i = -rows; i < canes + rows; i++) {
      const x = (t) => ((i + 0.5 + way * t * rows * 0.5) / canes) * 2 - 1;
      limb(c, [[x(0) * half(0), 0], [x(1) * half(h), h * 1.05]], thin * 0.24, color);
    }
  for (let r = 1; r <= rows; r++) {
    const y = r * thin;
    c.beginPath();
    c.moveTo(-half(y), y - thin * 0.2);
    c.quadraticCurveTo(0, y + thin * 0.2, half(y), y - thin * 0.2);
    c.strokeStyle = css(CANE);
    c.lineWidth = thin * 0.3;
    c.stroke();
  }
  // darker at one side, it is round
  const round = c.createLinearGradient(-w / 2, 0, w / 2, 0);
  round.addColorStop(0, "rgba(56, 26, 30, 0.45)");
  round.addColorStop(0.35, "rgba(56, 26, 30, 0)");
  round.addColorStop(0.85, "rgba(56, 26, 30, 0)");
  round.addColorStop(1, "rgba(56, 26, 30, 0.25)");
  c.fillStyle = round;
  c.fillRect(-w, 0, w * 2, h * 1.1);
  c.restore();

  // the mouth, and the bulbs with what is left of their leaves
  c.beginPath();
  c.ellipse(0, 0, w * 0.5, w * 0.13, 0, 0, TAU);
  c.fillStyle = "#3a2415";
  c.fill();
  const seen = Math.min(9, full);
  for (let i = 0; i < seen; i++) {
    const x = (((i * 4) % 9) / 8 - 0.5) * w * 0.74, y = -w * (0.02 + 0.08 * rand(6, i)) * (1 - Math.abs(x / w));
    const lean = (x / w) * 0.5 + (rand(8, i) - 0.5) * 0.2, tall = w * (0.2 + 0.16 * rand(9, i));
    for (const k of [-1, 1]) {
      c.beginPath();
      c.moveTo(x, y - w * 0.06);
      c.quadraticCurveTo(x + lean * w * 0.2, y - tall, x + (lean + k * 0.16) * w * 0.62, y - tall * (1 + 0.2 * k));
      c.strokeStyle = css(k > 0 ? [128, 172, 74] : [84, 130, 60]);
      c.lineWidth = w * 0.055;
      c.stroke();
    }
  }
  for (let i = 0; i < seen; i++) {
    const x = (((i * 4) % 9) / 8 - 0.5) * w * 0.74, y = -w * (0.02 + 0.08 * rand(6, i)) * (1 - Math.abs(x / w)), color = shade([240, 212, 160], 0.86 + 0.18 * rand(7, i));
    blob(c, x, y, w * 0.105, w * 0.1, shade(color, 0.66));
    blob(c, x + w * 0.012, y - w * 0.012, w * 0.085, w * 0.08, color);
  }
  // the edge in front, with the cane that goes around it
  const edge = () => {
    c.beginPath();
    c.ellipse(0, 0, w * 0.5, w * 0.13, 0, seen ? 0 : -Math.PI, Math.PI);
    c.stroke();
  };
  c.strokeStyle = css(shade(CANE, 0.6));
  c.lineWidth = w * 0.115;
  edge();
  c.strokeStyle = css(shade(CANE, 1.12));
  c.lineWidth = w * 0.07;
  edge();
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI, x = Math.cos(a) * w * 0.5, y = Math.sin(a) * w * 0.13;
    limb(c, [[x - w * 0.012, y - w * 0.035], [x + w * 0.012, y + w * 0.035]], w * 0.02, shade(CANE, 0.66));
  }
  c.restore();
};

// On the back. Always the same function for the same basket, see drawPerson()
const basketCarries = {};
const carryBasket = () => {
  const kind = basketNow(), full = Math.min(9, Math.ceil((bulbTotal() / kind.room) * 9));
  return (basketCarries[`${kind.room},${full}`] ??= (c, body) => {
    const [, [x, y]] = body, top = y + 0.045;
    for (const side of [-1, 1]) limb(c, [[x + side * 0.078, y - 0.022], [x + side * Math.min(0.12, kind.wide * 0.42), top]], 0.03, [196, 92, 104]);
    c.save();
    c.translate(x, top);
    drawBasketTall(c, kind.wide, kind.high, full, kind.high > 0.3 ? 5 : 4);
    c.restore();
  });
};
