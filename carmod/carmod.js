// The app: pick a car, choose parts, and keep every build in this browser.

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

/* ---------- Saved things ---------- */

const SAVE = "carmod";
let saved = { lang: navigator.language?.startsWith("es") ? "es" : "en", place: "studio", builds: {} };
try {
  saved = { ...saved, ...JSON.parse(localStorage.getItem(SAVE) ?? localStorage.getItem("tuneme") /* its first name */ ?? "{}") };
} catch { /* a broken save: start again */ }
const save = () => {
  try { localStorage.setItem(SAVE, JSON.stringify(saved)); } catch { /* private window */ }
};

const say = ([en, es]) => (saved.lang === "es" ? es : en);

let carId = null;
let build = null;
let section = "styles";
let history = [];


/* ---------- 1. The poster of cars ---------- */

const GROUPS = [["all", "All", "Todos"], ["jdm", "JDM", "JDM"], ["usa", "Mopar and USA", "Mopar y USA"], ["euro", "Europe", "Europa"]];
let group = "all";

const drawPicker = () => {
  $("groups").replaceChildren(...GROUPS.map(([id, ...name]) => {
    const e = make("button", { textContent: say(name), onclick: () => { group = id; drawPicker(); } });
    e.classList.toggle("active", id === group);
    return e;
  }));
  // by group, brand and year
  const rank = ([, c]) => GROUPS.findIndex((g) => g[0] === c.group);
  const list = Object.entries(CARS).filter(([, c]) => group === "all" || c.group === group)
    .sort((a, b) => rank(a) - rank(b) || a[1].brand.localeCompare(b[1].brand) || a[1].year - b[1].year);
  $("cars").replaceChildren(...list.map(([id, c]) => {
    const e = make("button", { className: "car", onclick: () => openCar(id) });
    const img = make("img", { alt: "", width: 480, height: 176 });
    // a car added by hand, without its picture yet
    img.src = PICTURES[id] ??= pictureOfCar(id);
    e.append(img, make("b", { textContent: `${c.brand} ${c.name}` }), make("small", { textContent: c.year }));
    if (saved.builds[id]) e.append(make("i", { textContent: say(["Your build", "Tu versión"]) }));
    return e;
  }));
};

/* ---------- 2. The garage ---------- */

const openCar = (id) => {
  carId = id;
  const c = CARS[id];
  build = { ...stockOf(id), ...saved.builds[id], car: id };
  // before, the roof wing was one of the trunk wings
  if (build.wing === "window") Object.assign(build, { wing: "none", roofWing: "window" });
  history = [];
  section = "styles";
  document.body.className = "tuning";
  $("brand").textContent = `${c.brand} · ${c.year}`;
  $("model").textContent = c.name;
  for (const k of Object.keys(moving)) delete moving[k];
  Object.assign(wanted, { doors: 0, hood: 0, trunk: 0, roof: 0, pops: 0, active: 0, steer: 0, lights: place === "night" ? 1 : 0 });
  newPace();
  resize();
  // on a quick click the shaders are not ready yet
  paused = !shadersReady;
  $("busy").hidden = shadersReady;
  shaders.then(() => { if (carId === id && document.body.className === "tuning") { paused = false; $("busy").hidden = true; wake(); } });
  rebuild();
  moving.drop = current.dropWant;
  camera.position.set(7, 2.6, 3);
  look([38, 11, 7.6]);
  drawGarage();
  window.scrollTo(0, 0);
};

const closeCar = () => {
  arrows.clear();
  paused = true;
  lock(false);
  document.body.className = "picking";
  drawPicker();
};

const rebuild = () => {
  buildCar(CARS[carId], build);
  drawMoves();
  prepare();
};

// The parts of the open section that cut the body are made before somebody clicks on
// them: a bit each time, and only while nothing moves
const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 40));
let coming = 0;
const prepare = () => {
  const turn = ++coming;
  // each body needs memory
  if ((navigator.deviceMemory ?? 8) < 4) return;
  const c = CARS[carId];
  const list = SECTIONS.find((s) => s.id === section).groups
    .filter((g) => SHELL_KEYS.includes(g.key) && (!g.when || g.when(build, c)))
    .flatMap((g) => g.options.map(([id]) => ({ ...build, [g.key]: id })).filter((b) => b[g.key] !== build[g.key]))
    // the fenders at the end: they need another skin, that takes longer
    .sort((a, b) => (a.fenders !== build.fenders) - (b.fenders !== build.fenders));
  const work = () => {
    if (turn !== coming || document.body.className !== "tuning") return;
    if (paused || document.hidden || awake > 0) return setTimeout(work, 300);
    if (prepareCar(c, list[0], 7)) list.shift();
    if (list.length) idle(work);
  };
  if (list.length) setTimeout(work, 500);
};

// Only colors and materials: no need to make the car again
const QUICK = new Set(["color", "color2", "finish", "livery", "number", "hoodSkin", "roofSkin", "trunkSkin", "kitSkin", "wingSkin", "roofWingSkin", "mirrorSkin", "rimColor", "caliper", "seatColor", "beltColor", "cageColor", "engineColor", "tint", "headTint", "drlColor", "headColor", "fogColor", "fogs", "tails", "neonColor", "plate", "bannerColor", "rake", "camber", "drop", "doorStyle", "grille", "flame", "fabric", "lugColor"]);

let timer = 0;
const change = (values, { keep = true, redraw = true } = {}) => {
  if (keep) {
    history.push(JSON.stringify(build));
    if (history.length > 60) history.shift();
  }
  const keys = Object.keys(values).filter((k) => values[k] !== build[k]);
  Object.assign(build, values);
  saved.builds[carId] = Object.fromEntries(Object.entries(build).filter(([k, v]) => v !== stockOf(carId)[k]));
  if (!Object.keys(saved.builds[carId]).length) delete saved.builds[carId];
  save();
  const colorOnly = keys.every((k) => QUICK.has(k)) || (keys.length === 1 && ["neon", "cabin"].includes(keys[0]) && keys.every((k) => current.b[k] !== "off" && current.b[k] !== "none" && values[k] !== "off" && values[k] !== "none"));
  if (colorOnly) {
    // the glow of the lamps has its color since it was made
    current.b = build;
    if (keys.includes("headColor")) for (const f of current.flares) if (f.material.color.g > 0.2 || f.material.color.b > 0.2) f.material.color.set(build.headColor);
    paintCar();
    settle();
    if (keys.includes("flame")) drawMoves();
  } else {
    clearTimeout(timer);
    timer = setTimeout(rebuild, 10);
  }
  if (redraw) drawPanel();
  $("btn-undo").disabled = !history.length;
};

/* ---- views ---- */

// With the padlock the camera does not move with anything: mouse, keys, spin, views,
// or a click on a part. The parts still change, and the doors still open
const lock = (on) => {
  setLock(on);
  $("stage").classList.toggle("locked", on);
  $("btn-lock").setAttribute("aria-pressed", on);
  if (!current) return;
  drawViews();
  drawMoves();
};

const look = (v, quick) => {
  if (!v || !current) return;
  const { info, skin } = current;
  const c = CARS[carId];
  const right = c.group === "jdm" ? 1 : -1;
  if (v === "engine") {
    const rear = c.engineAt === "rear";
    const x = c.engineX ? skin.toX(c.engineX) : rear ? skin.xR - 0.3 : skin.xF - 0.1;
    return lookFrom(rear ? 160 : 24, 44, 2.7, [x, 0.65, 0], quick);
  }
  if (v === "cabin") return lookFrom(right * 98, 22, 2.9, [info.xHead - 0.5, 0.66, right * 0.3], quick);
  if (v === "dash") return lookFrom(180 - right * 5, 13, 0.82, [info.xCowl - 0.4, skin.beltAt(info.xCowl - 0.3) - 0.06, right * 0.1], quick, 62);
  const xs = seatX(skin, c, info);
  if (v === "seats") return lookFrom(right * 76, 27, 1.9, [xs - 0.02, 0.64, right * 0.3], quick, 40);
  if (v === "console") return lookFrom(180 - right * 52, 34, 0.95, [xs + 0.2, 0.5, 0], quick, 45);
  if (v === "passenger") return lookFrom(right * -102, 30, 1.5, [xs + 0.36, 0.36, right * -0.4], quick, 40);
  if (v === "nuts") return lookFrom(66, 8, 1.15, [skin.xF, 0.32, skin.halfAt(skin.xF)], quick);
  if (v === "wheel") return lookFrom(74, 5, 2.7, [skin.xF, 0.36, skin.halfAt(skin.xF)], quick);
  const target = v[2] < 5 ? [Math.cos((v[0] * Math.PI) / 180) * (c.L / 2 - 1.1), v[3] ?? 0.5, 0] : [0, 0.52, 0];
  lookFrom(v[0], v[1], v[2] * (c.L / 4.5), target, quick);
};

const VIEWS = [
  [["Front", "Frente"], [0, 7, 6.4]], [["Three-quarter", "Tres cuartos"], [38, 11, 7.4]], [["Side", "Lado"], [90, 4, 7.6]],
  [["Rear", "Atrás"], [180, 9, 6.4]], [["Top", "Arriba"], [90, 80, 8]], [["Inside", "Adentro"], "dash"], [["Engine", "Motor"], "engine"],
];

const drawMoves = () => {
  const { info, c } = { ...current, c: CARS[carId] };
  const roofMoves = !c.open && build.roof !== "stock";
  const list = [
    ["doors", ["Doors", "Puertas"], true], ["hood", ["Hood", "Cofre"], true], ["trunk", ["Trunk", "Cajuela"], true],
    ["roof", ["Sunroof", "Quemacocos"], roofMoves], ["lights", ["Lights", "Luces"], true], ["pops", ["Pop-ups", "Faros abatibles"], info.pops.length > 0],
    ["active", ["Raise wing", "Subir alerón"], build.wing === "active"], ["steer", ["Steer", "Girar llantas"], true],
  ];
  $("moves").replaceChildren(
    ...list.filter((m) => m[2]).map(([id, name]) => {
      const e = make("button", { textContent: say(name), onclick: () => toggle(id) });
      e.setAttribute("aria-pressed", wanted[id] > 0);
      return e;
    }),
    ...(build.spinner === "none" ? [] : [make("button", { textContent: say(["Spinners", "Spinners"]), onclick: turnStars })]),
    ...(build.flame === "none" ? [] : [make("button", { textContent: say(["Flames", "Llamas"]), onclick: fireExhaust })]),
    (() => {
      const e = make("button", { textContent: say(["Spin", "Rotar"]), onclick: () => { flags.spin = !flags.spin; wake(); drawMoves(); } });
      e.setAttribute("aria-pressed", flags.spin);
      e.disabled = locked;
      return e;
    })(),
  );
};

const toggle = (id, on = !(wanted[id] > 0)) => {
  wanted[id] = on ? 1 : 0;
  // pop-up lamps go up with the lights
  if (id === "lights" && current.info.pops.length) wanted.pops = wanted.lights;
  // the lamps of the back say where the car goes
  if (id === "steer" && on && build.tailStyle === "led") blinkFor(4.5);
  wake();
  drawMoves();
};

const drawViews = () => $("views").replaceChildren(...VIEWS.map(([name, v]) => make("button", {
  textContent: say(name),
  disabled: locked,
  onclick: () => {
    if (v === "engine") toggle(CARS[carId].engineAt === "rear" ? "trunk" : "hood", true);
    look(v, true);
  },
})));

/* ---- sections and their options ---- */

const openSection = (id) => {
  section = id;
  const s = SECTIONS.find((x) => x.id === id);
  // open what is needed to see this section, and close the rest
  const engine = CARS[carId].engineAt === "rear" ? "trunk" : "hood";
  const open = s.show === "engine" ? engine : s.show;
  for (const k of ["doors", "hood", "trunk"]) wanted[k] = k === open ? 1 : 0;
  if (open === "lights") toggle("lights", true);
  look(s.look, true);
  drawSections();
  drawPanel(true);
  drawMoves();
  prepare();
};

const drawSections = () => {
  $("sections").replaceChildren(...SECTIONS.map((s) => {
    const e = make("button", { onclick: () => openSection(s.id) });
    e.innerHTML = `<svg viewBox="0 0 24 24">${s.icon}</svg><span></span>`;
    e.lastChild.textContent = say(s.name);
    e.classList.toggle("active", s.id === section);
    return e;
  }));
  // on a phone the sections slide: keep the open one in the middle
  const on = $("sections").querySelector(".active");
  if (on) $("sections").scrollLeft = on.offsetLeft - ($("sections").clientWidth - on.offsetWidth) / 2;
};

// Pictures of the parts, made only once
const pics = {};
const PICTURE = {
  rim: (id) => pictureOf(wheelBins({ style: id, inches: 17, R: 0.31, width: 0.23, tire: "sport", dish: 0.03 }), [0.45, 0.12, 1], { zoom: 1.05 }),
  tip: (id) => {
    const bins = new Bins();
    TIPS[id](tipMaker(bins, put3()));
    bins.add("body", "steel", cyl(0.026, 0.026, 0.05, 20), put3(0.06, 0, 0, 0, 0, Math.PI / 2));
    return pictureOf(bins, [-1, 0.45, 0.75], { zoom: 1.1 });
  },
  mirror: (id) => {
    const bins = new Bins();
    const style = id === "stock" ? current.c.mirror ?? "square" : id;
    if (style !== "none") makeMirror(style, (m, geo) => bins.add("body", m, geo), { ...build, mirrorVisor: false });
    return pictureOf(bins, [-1, 0.3, 0.45], { zoom: 1.2 });
  },
  wing: (id) => {
    const bins = new Bins();
    buildParts(current.skin, current.c, { ...STOCK, wing: id }, { ...current.info, hinges: {} }, bins);
    const { trunk = {}, active = {}, body = {} } = bins.groups;
    const lid = shell.bins.list.filter(([group, m]) => group === "trunk" && (m === "trunk" || m === "glass"));
    return pictureOf({ list: lid, groups: { b: Object.fromEntries(Object.entries(trunk).filter(([k]) => k !== "plate")), c: active, d: { wing: body.wing ?? new Soup() } } }, [-1, 0.42, 0.8], { zoom: 1.15 });
  },
};
const pictureFor = (kind, id) => {
  const key = kind === "mirror" ? [kind, id, carId, build.color, build.mirrorSkin, build.mirrorTint, place].join() : kind === "wing" ? [carId, id, build.color, build.wingSkin, build.trunkSkin].join() : `${kind}-${id}-${place}-${kind === "rim" ? build.rimColor + build.color : ""}`;
  return (pics[key] ??= PICTURE[kind](id));
};

// Straight to the place of the part, without turning around the car
const chosenLook = (g) => {
  if (g.show) toggle(g.show, true);
  if (g.blink && build[g.key] === "led") blinkFor(3.5);
  if (g.whirl && build[g.key] !== "none") turnStars();
  if (g.fire && build[g.key] !== "none") fireExhaust();
  if (g.look) look(g.look, true);
};

const drawGroup = (g) => {
  const c = CARS[carId];
  const box = make("fieldset", { className: g.kind });
  const title = make("legend", { textContent: say(g.name) });
  box.append(title);
  const value = build[g.key];
  const choose = (v) => { change({ [g.key]: v }); chosenLook(g); };

  if (g.kind === "chips" || g.kind === "pics") {
    const list = make("div", { className: "options" });
    for (const [id, ...name] of g.options) {
      const e = make("button", { onclick: () => choose(id) });
      if (g.kind === "pics") {
        const img = make("img", { alt: "", width: 160, height: 104 });
        e.append(img);
        queue.push([img, g.pic, id]);
      }
      if (g.swatch) {
        const dot = make("i");
        dot.style.background = id === "body" ? build.color : "#" + RIM_COLORS[id][0].toString(16).padStart(6, "0");
        e.append(dot);
      }
      e.append(make("span", { textContent: say(name) }));
      e.setAttribute("aria-pressed", id === value);
      list.append(e);
    }
    box.append(list);
  }
  if (g.kind === "skin") {
    // the materials, and any color
    const own = value[0] === "#";
    const list = make("div", { className: "options" });
    for (const [id, ...name] of [...SKINS, ["own", "Other color", "Otro color"]]) {
      const e = make("button", { onclick: () => choose(id === "own" ? (own ? value : build.color2) : id) }, make("span", { textContent: say(name) }));
      e.setAttribute("aria-pressed", id === (own ? "own" : value));
      list.append(e);
    }
    box.append(list);
  }
  if (g.kind === "color" || (g.kind === "skin" && value[0] === "#")) {
    const list = make("div", { className: "swatches" });
    for (const k of COLORS[g.from ?? "body"]) {
      const e = make("button", { onclick: () => choose(k), title: k, ariaLabel: k });
      e.style.background = k;
      e.setAttribute("aria-pressed", k === value);
      list.append(e);
    }
    const free = make("label", { className: "free", title: say(["Any color", "Cualquier color"]) });
    const input = make("input", { type: "color", value });
    let first = true;
    input.oninput = () => { change({ [g.key]: input.value }, { keep: first, redraw: false }); first = false; };
    input.onchange = () => { drawPanel(); chosenLook(g); };
    free.append(input);
    list.append(free);
    box.append(list);
  }
  if (g.kind === "range") {
    const text = (v) => (g.say ? g.say(v, c) : v);
    const out = make("output", { textContent: text(+value) });
    title.append(out);
    const input = make("input", { type: "range", min: g.min, max: g.max, step: g.step, value, ariaLabel: say(g.name) });
    let first = true;
    input.oninput = () => {
      out.textContent = text(+input.value);
      change({ [g.key]: +input.value }, { keep: first, redraw: false });
      if (first) chosenLook(g);
      first = false;
    };
    input.onchange = () => { first = true; };
    box.append(input);
  }
  if (g.kind === "switch" || g.kind === "switch2") {
    const [on, off] = g.kind === "switch" ? [true, false] : [g.on, g.off];
    const is = value !== off;
    const e = make("button", { className: "toggle", role: "switch", ariaLabel: say(g.name), onclick: () => choose(is ? off : on) });
    e.setAttribute("aria-checked", is);
    box.append(e);
  }
  if (g.kind === "text") {
    const input = make("input", { type: "text", maxLength: g.max, value, ariaLabel: say(g.name) });
    input.onchange = () => { change({ [g.key]: input.value.trim() }); chosenLook(g); };
    input.onkeydown = (e) => { if (e.key === "Enter") input.blur(); };
    box.append(input);
  }
  if (g.kind === "styles") {
    const list = make("div", { className: "options" });
    const stock = make("button", { onclick: () => applyStyle({}) });
    stock.append(make("b", { textContent: say(["Stock", "Original"]) }), make("small", { textContent: say(["As it left the factory", "Como salió de fábrica"]) }));
    list.append(stock);
    for (const [, en, es, textEn, textEs, values] of STYLES) {
      const e = make("button", { onclick: () => applyStyle(values) });
      e.append(make("b", { textContent: say([en, es]) }), make("small", { textContent: say([textEn, textEs]) }));
      list.append(e);
    }
    box.append(list);
  }
  return box;
};

const applyStyle = (values) => {
  const next = { ...stockOf(carId), ...values };
  // a pipe or a roof that this car can not have
  if (CARS[carId].open) next.roof = build.roof;
  change(next);
  look([38, 11, 7.6], true);
  if (values.neon === "on" && place === "studio") { setPlace("night"); saved.place = "night"; save(); toggle("lights", true); }
};

let queue = [];
const drawPanel = (toTop) => {
  const s = SECTIONS.find((x) => x.id === section);
  const panel = $("panel");
  const at = panel.scrollTop;
  const focus = panel.contains(document.activeElement) ? [...panel.querySelectorAll("button, input")].indexOf(document.activeElement) : -1;
  queue = [];
  panel.replaceChildren(make("h2", { textContent: say(s.name) }), ...s.groups.filter((g) => !g.when || g.when(build, CARS[carId])).map(drawGroup));
  panel.scrollTop = toTop ? 0 : at;
  if (focus >= 0) panel.querySelectorAll("button, input")[focus]?.focus({ preventScroll: true });
  drawPictures();
};

// A few pictures in each frame, to not stop the car
const drawPictures = () => {
  const list = queue;
  const next = () => {
    if (list !== queue || !current) return;
    if (!shadersReady) return shaders.then(next);
    const until = performance.now() + 14;
    busyFrames();
    while (list.length) {
      const [img, kind, id] = list.shift();
      img.src = pictureFor(kind, id);
      if (performance.now() > until) break;
    }
    if (!paused) paintFrame();
    if (list.length) requestAnimationFrame(next);
  };
  setTimeout(next, 30);
};

/* ---- buttons over the car ---- */

const random = (list) => list[Math.floor(Math.random() * list.length)];
$("btn-random").onclick = () => {
  // from one of the styles, with some parts changed
  const next = { ...stockOf(carId), ...random(STYLES)[5], color: random(COLORS.body), color2: random(COLORS.extra) };
  for (const s of SECTIONS) for (const g of s.groups) {
    if (!g.key || (g.when && !g.when(next, CARS[carId])) || Math.random() > 0.3) continue;
    if (g.kind === "chips" || g.kind === "pics") next[g.key] = random(g.options)[0];
    if (g.kind === "color" && g.key !== "cabin") next[g.key] = random(COLORS[g.from]);
    if (g.kind === "skin") next[g.key] = random([...SKINS.map((s) => s[0]), next.color2]);
  }
  if (next.color === next.color2) next.color2 = next.color === "#ffffff" ? "#0c0d0f" : "#ffffff";
  change(next);
  look([38, 11, 7.6], true);
};
$("btn-undo").onclick = () => {
  if (history.length) change(JSON.parse(history.pop()), { keep: false });
};
$("btn-reset").onclick = () => change(stockOf(carId));
$("btn-photo").onclick = () => {
  sharp = true;
  resize();
  paintFrame();
  canvas3d.toBlob((blob) => {
    const a = make("a", { href: URL.createObjectURL(blob), download: `carmod-${carId}.png` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
};
$("btn-place").onclick = () => {
  const list = Object.keys(PLACES);
  saved.place = list[(list.indexOf(place) + 1) % list.length];
  save();
  setPlace(saved.place);
  if (saved.place === "night") toggle("lights", true);
  if (saved.place === "studio") toggle("lights", false);
  busyFrames();
  paintCar();
};
$("btn-cars").onclick = closeCar;
$("btn-lock").onclick = () => lock(!locked);
addEventListener("keydown", (e) => {
  if (!e.key.startsWith("Arrow") || document.body.className !== "tuning" || e.ctrlKey || e.metaKey || e.altKey) return;
  // the sliders and the texts use the arrows too
  if (e.target.tagName === "INPUT") return;
  e.preventDefault();
  arrows.add(e.key);
});
addEventListener("keyup", (e) => arrows.delete(e.key));
addEventListener("blur", () => arrows.clear());
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "z" && document.body.className === "tuning" && e.target.type !== "text") { e.preventDefault(); $("btn-undo").click(); }
});

/* ---- language ---- */

const drawTexts = () => {
  document.documentElement.lang = saved.lang;
  for (const e of document.querySelectorAll("[data-en]")) e.textContent = e.dataset[saved.lang];
  for (const e of document.querySelectorAll("[data-tip]")) e.title = e.ariaLabel = say(e.dataset.tip.split("|"));
  for (const e of document.querySelectorAll(".lang")) {
    e.textContent = saved.lang === "es" ? "EN" : "ES";
    e.title = saved.lang === "es" ? "English" : "Español";
  }
};
const drawGarage = () => {
  drawSections();
  drawViews();
  drawMoves();
  drawPanel(true);
  $("btn-undo").disabled = !history.length;
};
for (const e of document.querySelectorAll(".lang")) e.onclick = () => {
  saved.lang = saved.lang === "es" ? "en" : "es";
  save();
  drawTexts();
  drawPicker();
  if (current && document.body.className === "tuning") drawGarage();
};

setPlace(PLACES[saved.place] ? saved.place : "studio");
const shaders = makeShaders();
drawTexts();
drawPicker();
