// The temperature, what the farmer wears, and how both feel. Every outfit is
// for one kind of weather, and only the old clothes are there from the start.
// The clothes are changed at home, or in the shop.

const NIGHT_COLD = 8; // degrees
const RAIN_COLD = 4;
const WET_COLD = 9; // for who has nothing against the rain
const GOOD = [16, 28]; // between these it feels good
const HEAT_SPEED = { worse: 1 / 30, better: 1 / 9 }; // in a second

// warm: degrees that it adds. shade: what it takes away under the sun. dry: 0 to
// 1, against the rain. stuffy: degrees more when it does not rain
const { skin, hair, eyes, cut, earring } = FARMER;
const OUTFITS = {
  old: {
    name: "old clothes", icon: "👕", warm: 2, shade: 0, dry: 0, stuffy: 0,
    look: { skin, hair, eyes, cut, earring, id: "old", top: [206, 194, 172], bottom: [112, 94, 80], shoes: [92, 66, 52], slim: true },
  },
  jacket: { name: "jacket", icon: "🧥", warm: 8, shade: 0, dry: 0.25, stuffy: 0, look: FARMER },
  summer: {
    name: "summer clothes", icon: "👒", warm: 0, shade: 7, dry: 0, stuffy: 0,
    look: { skin, hair, eyes, cut, earring, id: "summer", top: [126, 200, 214], bottom: [232, 214, 170], shoes: [150, 98, 60], slim: true, shorts: true, hat: "sun" },
  },
  coat: {
    name: "winter coat", icon: "🧣", warm: 24, shade: 0, dry: 0.5, stuffy: 0,
    look: {
      skin, hair, eyes, cut, earring, id: "coat", top: [52, 104, 122], shirt: [42, 84, 100], trim: [244, 238, 226], sleeves: true,
      bottom: [74, 62, 78], slim: true, shoes: [104, 70, 50], hat: "wool", scarf: [206, 62, 58],
    },
  },
  raincoat: {
    name: "raincoat", icon: "☔", warm: 7, shade: 0, dry: 1, stuffy: 6,
    look: {
      skin, hair, eyes, cut, earring, id: "raincoat", top: [246, 200, 48], shirt: [226, 174, 34], trim: [206, 146, 28], sleeves: true,
      bottom: [66, 78, 108], slim: true, shoes: [70, 136, 92], hat: "rain",
    },
  },
};
let wearing = "old";

const wearsNow = () => OUTFITS[wearing];
const ownOutfits = () => Object.keys(OUTFITS).filter((id) => id === "old" || owned.has(id));

/* ---------- The temperature ---------- */

const isHome = () => view === "house";
// Of the air outside, in degrees
const airHeat = () => calendar.warm - NIGHT_COLD * daytime.night - RAIN_COLD * rain.amount * (1 - 0.5 * calendar.snow);
// The house takes away some of the cold and of the heat, the stove and the fan the rest
const homeHeat = () => {
  let heat = lerp(airHeat(), 20, 0.45);
  if (owns("stove")) heat = Math.max(heat, 19);
  if (owns("fan")) heat = Math.min(heat, 24);
  return heat;
};
const outsideFeel = ({ warm, shade, dry, stuffy }) => {
  const air = airHeat(), sun = (1 - daytime.night) * (1 - rain.amount);
  const wet = rain.amount * (1 - dry) * (1 - 0.5 * calendar.snow);
  return air + warm - shade * sun * ramp(air, 18, 26) - WET_COLD * wet + stuffy * (1 - rain.amount);
};
const feelsLike = () => {
  if (!isHome()) return outsideFeel(wearsNow());
  const heat = homeHeat() + 3;
  return sleeping && heat < 18 ? heat + 5 : heat; // under the blanket
};
// -1 freezing, 0 good, 1 too hot
const strainOf = (feel) => (feel < GOOD[0] ? -clamp((GOOD[0] - feel) / 16) : clamp((feel - GOOD[1]) / 12));

const HEAT_WORDS = [[-0.95, "🥶 You are freezing!"], [-0.35, "🥶 You are getting cold"], [0.35, "🥵 You are getting hot"], [0.95, "🥵 It is too hot!"]];
const updateHeat = (dt) => {
  const before = needs.heat, target = strainOf(feelsLike());
  const worse = Math.abs(target) > Math.abs(before) && target * before >= 0;
  const step = (worse ? HEAT_SPEED.worse : HEAT_SPEED.better) * dt;
  needs.heat = before + clamp(target - before, -step, step);
  for (const [at, word] of HEAT_WORDS)
    if (at < 0 ? before > at && needs.heat <= at : before < at && needs.heat >= at) floatText(viewW / 2, viewH * 0.36, word);
};
// How much the cold or the heat bothers, 0 to 1
const discomfort = () => ramp(Math.abs(needs.heat), 0.15, 1);

/* ---------- To change clothes ---------- */

// The one for the weather that there is now
const bestOutfit = (ids = Object.keys(OUTFITS)) => {
  const strain = (id) => Math.abs(outsideFeel(OUTFITS[id]) - 22);
  return ids.reduce((a, b) => (strain(b) < strain(a) ? b : a));
};

const wear = (id) => {
  if (!OUTFITS[id] || (id !== "old" && !owned.has(id))) return;
  wearing = id;
  playSound("rip");
  save();
};

const wardrobeD = document.getElementById("wardrobe");
const outfitBs = Object.entries(OUTFITS).map(([id, { name, icon }]) => {
  const b = document.createElement("button");
  b.textContent = icon;
  b.title = `Wear the ${name}`;
  b.setAttribute("aria-label", b.title);
  b.addEventListener("click", () => wear(id));
  wardrobeD.append(b);
  return { id, b };
});
const updateWardrobe = () => {
  setHidden(wardrobeD, owned.size === 0 || ownOutfits().length < 2);
  for (const { id, b } of outfitBs) {
    setHidden(b, id !== "old" && !owned.has(id));
    const on = String(wearing === id);
    if (b.getAttribute("aria-pressed") !== on) b.setAttribute("aria-pressed", on);
  }
};

const heatHint = () => {
  if (Math.abs(needs.heat) < 0.35) return "";
  const word = needs.heat < 0 ? "cold" : "hot", mine = bestOutfit(ownOutfits()), best = bestOutfit();
  if (mine !== wearing) return `You are ${word}: put on your ${OUTFITS[mine].name} at home`;
  return best === wearing ? `You are ${word}: go home for a while` : `You are ${word}: the shops have a better outfit, the ${OUTFITS[best].name}`;
};
// Before going out
const dressHint = () => {
  const mine = bestOutfit(ownOutfits());
  if (mine === wearing || Math.abs(strainOf(outsideFeel(wearsNow()))) < 0.3) return "";
  return `It is ${Math.round(airHeat())}° outside: better put on your ${OUTFITS[mine].name}`;
};

/* ---------- How the farmer looks ---------- */

const looks = new Map(); // always the same object for the same clothes and mud
// bare: without the hat
const farmerLook = (bare = isHome()) => {
  const mud = needs.clean < LOW ? 2 : needs.clean < 0.55 ? 1 : 0, id = `farmer ${wearing} ${mud} ${bare}`;
  if (!looks.has(id)) {
    const { look } = wearsNow();
    looks.set(id, { ...look, id, mud, hat: bare ? null : look.hat });
  }
  return looks.get(id);
};
