// What the farmer says at the market, so that people stop. One greeting or one
// kind word helps, but too many together make people shy, and then scared: they
// go away, and for a while fewer of them come.

// chance: that somebody stops. noise: how much it fills of what people can bear
const CALLS = {
  hello: { icon: "👋", name: "Greet", title: "Say hello to the nearest person", chance: 0.4, noise: 0.2 },
  offer: { icon: "📣", name: "Call out", title: "Tell everybody about your bulbs", chance: 0.2, noise: 0.34 },
  kind: { icon: "😊", name: "Compliment", title: "Say something nice to a buyer, or to the nearest person", chance: 0.55, noise: 0.28 },
};
const QUIET_AGAIN = 0.055; // of the noise, in a second
const SHY_FROM = 0.6; // of the noise. Under it nobody minds
const SCARED_SECONDS = 14;
const MOST_CALLS = 2; // to the same person, the next one is too much
const RUN = 2.6; // times faster, when somebody goes away
const SAY_SECONDS = 2.2;

const calls = { noise: 0, scared: 0, words: "", age: 9 };
const quietCalls = () => Object.assign(calls, { noise: 0, scared: 0, words: "", age: 9 });

/* ---------- Sentences ---------- */

const helloWords = () => {
  const hour = hourNow();
  return [
    "Hello!", "Hello, my friend!", "Hi there!", "Welcome!", "How are you today?", "Nice to see you!", "Good to see you here!",
    ...(hour < 11 && hour > 4 ? ["Good morning!", "Up so early? Good morning!"] : hour < 18 && hour > 4 ? ["Good afternoon!", "Did you have lunch already?"] : ["Good evening!", "Still out so late?"]),
    ...(rain.amount > 0.3 && calendar.snow < 0.5 ? ["What a rain! Come closer!"] : []),
    ...(airHeat() < 6 ? ["Cold today, isn't it?"] : airHeat() > 28 ? ["So hot today, isn't it?"] : []),
  ];
};
const offerWords = () => {
  const goods = market.goods.filter(Boolean), wanted = wantedOn(calendar.day);
  return [
    "Come, come! Fresh bulbs!", "Come and buy!", "Take a look, looking is free!", "Straight from my farm!", "Dug up and washed by hand!",
    "Good bulbs, good price!", "Fresh from the mountain!", "Plant one, get many!", "The best of the whole market!", "Don't go home without one!",
    ...(goods.some((g) => g.size === wanted && !g.solo) ? [`${sizeNamed(wanted).name} bulbs, just what you want!`] : []),
    ...(goods.some((g) => g.solo) ? ["Solo garlic! Very rare!", "One single clove, look!"] : []),
    ...(goods.length > 0 && goods.length < 4 ? ["Only a few left!", "Almost sold out!"] : []),
  ];
};
const kindWords = ({ look }) => [
  "You look great today!", "What a lovely smile!", "You have good taste!", "That color suits you!", "You bring the sun with you!", "You look so kind!",
  "What beautiful hair!", "You know good bulbs, I see it!", look.hat ? "What a nice hat!" : "What nice eyes!", ...(look.bag ? ["I like your bag!"] : []),
];

const COMING = ["Oh, let me see", "Hmm, looks good", "Why not?", "Show me!", "How much?"];
const FLATTERED = ["Oh, thank you!", "How kind!", "Hihi, thanks!", "You are sweet!"];
const PASSING = ["Hello!", "Not today", "Maybe later", "I am in a hurry", "Hi!"];
const SHY = ["Eh… I have to go", "You make me shy…", "😳", "That is a bit much…"];
const SCARED = ["😨", "Too loud!", "Let's go…", "Leave me alone!", "What a pushy seller!", "Help!"];

/* ---------- What people do ---------- */

const isSeen = (p) => p.x > 0.03 && p.x < 0.97;
const nearestWalker = () => {
  const { x } = marketLayout();
  return market.people.filter((p) => p.state === "walk" && isSeen(p) && !p.hurry).sort((a, b) => Math.abs(a.x * viewW - x) - Math.abs(b.x * viewW - x))[0];
};

const runAway = (p, words) => {
  say(p, pick(words));
  p.hurry = RUN;
  p.decided = true;
  if (p.state !== "walk") leaveMarket(p);
};

const scareAll = () => {
  for (const p of market.people) if (isSeen(p) && !p.hurry) runAway(p, SCARED);
  Object.assign(calls, { noise: 0.8, scared: SCARED_SECONDS });
  playSound("scared");
};

// True when the person comes to the sheet
const attract = (p, chance) => {
  if (Math.random() > chance) return false;
  if (!market.goods.some(Boolean)) {
    say(p, "But there is nothing here");
    return false;
  }
  const place = freePlace();
  if (place === undefined) return false;
  Object.assign(p, { state: "come", place, decided: true });
  return true;
};

const complimentBuyer = (p) => {
  if (p.praised) {
    runAway(p, SHY);
    return;
  }
  p.praised = true;
  p.age *= 0.5; // there is no hurry anymore
  const { offer } = p;
  offer.most *= 1.12;
  offer.price = Math.max(offer.price + 1, Math.round(offer.price * 1.1));
  say(p, pick(FLATTERED));
};

const callOut = (id) => {
  const { chance, noise } = CALLS[id], buyer = id === "kind" && buyerNow();
  const one = buyer || (id === "offer" ? null : nearestWalker());
  let words = { hello: helloWords, offer: offerWords, kind: () => (one ? kindWords(one) : ["Such nice people here!", "What a lovely market!"]) }[id]();
  words = words.filter((word) => word !== calls.words); // not the same twice
  Object.assign(calls, { words: pick(words), age: 0, noise: calls.noise + noise });
  playSound("call", id === "offer" ? 1 : 0);
  if (calls.noise >= 1) {
    scareAll();
    return;
  }
  if (calls.scared > 0) return; // nobody listens now
  // the more noise, the less it helps
  const luck = chance * charm() * (1 - 0.8 * ramp(calls.noise, SHY_FROM, 1));
  if (buyer) complimentBuyer(buyer);
  else if (one) {
    one.called = (one.called || 0) + 1;
    if (one.called > MOST_CALLS) runAway(one, SHY);
    else if (attract(one, luck)) say(one, pick(id === "kind" ? FLATTERED : COMING));
    else if (one.wordAge > 0.1) say(one, pick(id === "kind" ? FLATTERED : PASSING));
  } else if (id === "offer") {
    for (const p of market.people)
      if (p.state === "walk" && isSeen(p) && !p.hurry && attract(p, luck)) say(p, pick(COMING));
  }
  // the first ones already do not like it
  if (calls.noise > SHY_FROM) {
    const shy = market.people.find((p) => p.state === "walk" && isSeen(p) && !p.hurry && p !== one);
    if (shy) runAway(shy, SHY);
  }
};

const updateCalls = (dt) => {
  calls.age += dt;
  calls.noise = Math.max(0, calls.noise - QUIET_AGAIN * dt);
  calls.scared = Math.max(0, calls.scared - dt);
};
// Fewer people come after a scare
const calmPart = () => (calls.scared > 0 ? 0.3 : 1);

const callHint = () => {
  if (calls.scared > 0) return "You scared the people away. Be quiet for a while";
  return calls.noise > SHY_FROM ? "People are getting shy: wait a bit before you talk again" : "";
};

/* ---------- Buttons ---------- */

const callsD = document.getElementById("calls");
Object.entries(CALLS).forEach(([id, { icon, name, title }]) => {
  const b = document.createElement("button");
  const label = document.createElement("b"); // hidden on low screens
  label.textContent = ` ${name}`;
  b.append(icon, label);
  b.title = title;
  b.setAttribute("aria-label", name);
  b.addEventListener("click", () => callOut(id));
  callsD.append(b);
});
const noiseD = document.createElement("span"); // how much people can still bear
noiseD.title = "When it is full, people get scared";
noiseD.append(document.createElement("i"));
callsD.append(noiseD);

const updateCallButtons = () => {
  setHidden(callsD, view !== "market");
  if (callsD.hidden) return;
  const full = `scaleX(${Math.round(Math.min(1, calls.noise) * 50) / 50})`, bar = noiseD.firstChild;
  if (bar.style.transform !== full) bar.style.transform = full;
  const how = calls.scared > 0 ? "scared" : calls.noise > SHY_FROM ? "shy" : "";
  if (callsD.className !== how) callsD.className = how;
};

// What the farmer says. x and y: over the head
const drawCall = (x, y) => {
  if (calls.age > SAY_SECONDS) return;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "bold 15px sans-serif";
  const from = viewH < 500 ? 250 : 8; // beside the panel, on low screens
  drawBubble(x, y, (left, middle) => {
    ctx.fillStyle = "#7a2f12";
    ctx.fillText(calls.words, left + 12, middle + 1);
  }, ctx.measureText(calls.words).width + 24, 32, from);
};
