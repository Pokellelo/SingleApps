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


/* ---------- Search ---------- */

// Without accents, capitals or signs: "RX-7" is "rx 7"
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(\d)\.(\d)/g, "$1$2").replace(/[^a-z0-9]+/g, " ").trim();
const wordsOf = (text) => plain(text).split(" ").filter(Boolean);

// Each word has to be the start of a word of the text
const hasWords = (words, text) => {
  const list = ` ${plain(text)}`;
  return words.every((w) => list.includes(" " + w));
};

/* ---------- 1. The poster of cars ---------- */

const GROUPS = [["all", "All", "Todos"], ["jdm", "JDM", "JDM"], ["usa", "Mopar and USA", "Mopar y USA"], ["euro", "Europe", "Europa"]];
const GROUP_WORDS = { jdm: "jdm japan japanese japon japones", usa: "usa american americano muscle", euro: "europe european europa europeo" };
let group = "all";
let posters = [];

// Hides the cars of the other groups, and the ones without the words of the search
const filterCars = () => {
  const words = wordsOf($("find-car").value);
  let found = posters.filter((p) => hasWords(words, p.text));
  // nothing: also in the middle of the words
  if (!found.length) found = posters.filter((p) => words.every((w) => p.text.includes(w)));
  // a car of another group: better to show it than an empty page
  if (words.length && found.length && !found.some((p) => group === "all" || p.group === group)) group = "all";
  const seen = new Set(found.filter((p) => group === "all" || p.group === group));
  for (const p of posters) p.e.hidden = !seen.has(p);
  [...$("groups").children].forEach((e, i) => {
    e.classList.toggle("active", GROUPS[i][0] === group);
    e.setAttribute("aria-pressed", GROUPS[i][0] === group);
  });
  $("no-cars").hidden = seen.size > 0;
  $("no-cars").textContent = say([`No car with “${$("find-car").value.trim()}”. Try the brand, the model or the year.`, `No hay autos con “${$("find-car").value.trim()}”. Prueba con la marca, el modelo o el año.`]);
};

const drawPicker = () => {
  $("groups").replaceChildren(...GROUPS.map(([id, ...name]) => make("button", { textContent: say(name), onclick: () => { group = id; filterCars(); } })));
  // by group, brand and year
  const rank = ([, c]) => GROUPS.findIndex((g) => g[0] === c.group);
  const list = Object.entries(CARS).sort((a, b) => rank(a) - rank(b) || a[1].brand.localeCompare(b[1].brand) || a[1].year - b[1].year);
  posters = list.map(([id, c]) => {
    const e = make("button", { className: "car", onclick: () => openCar(id) });
    const img = make("img", { alt: "", width: 480, height: 176 });
    // a car added by hand, without its picture yet
    img.src = PICTURES[id] ??= pictureOfCar(id);
    e.append(img, make("b", { textContent: `${c.brand} ${c.name}` }), make("small", { textContent: c.year }));
    if (saved.builds[id]) e.append(make("i", { textContent: say(["Your build", "Tu versión"]) }));
    // also without the signs and the spaces, for "rx7" or "evo5"
    const text = [c.brand, c.name, c.year, c.also ?? "", GROUP_WORDS[c.group]].join(" ");
    return { e, group: c.group, text: `${plain(text)} ${text.split(" ").map((w) => plain(w).replaceAll(" ", "")).join(" ")} ${plain(text).replaceAll(" ", "")}` };
  });
  $("cars").replaceChildren(...posters.map((p) => p.e));
  filterCars();
};
$("find-car").oninput = filterCars;
$("find-car").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };

/* ---------- 2. The garage ---------- */

const openCar = (id) => {
  carId = id;
  const c = CARS[id];
  build = { ...stockOf(id), ...saved.builds[id], car: id };
  // before, the roof wing was one of the trunk wings
  if (build.wing === "window") Object.assign(build, { wing: "none", roofWing: "window" });
  history = [];
  section = "styles";
  $("find-mod").value = "";
  presetName = "";
  presetNote = null;
  document.body.className = "tuning";
  $("brand").textContent = `${c.brand} · ${c.year}`;
  $("model").textContent = c.name;
  for (const k of Object.keys(moving)) delete moving[k];
  parkCar();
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
  fullScreen(false);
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
    ["roof", ["Sunroof", "Quemacocos"], roofMoves], ["lights", ["Lights", "Luces"], true], ["drive", ["Drive", "Manejar"], true], ["pops", ["Pop-ups", "Faros abatibles"], info.pops.length > 0],
    ["active", ["Raise wing", "Subir alerón"], build.wing === "active"], ["steer", ["Steer", "Girar llantas"], true],
  ];
  $("moves").replaceChildren(
    ...list.filter((m) => m[2]).map(([id, name]) => {
      const e = make("button", { textContent: say(name), onclick: () => toggle(id) });
      e.setAttribute("aria-pressed", id === "drive" ? flags.drive : wanted[id] > 0);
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

const OPENS = ["doors", "hood", "trunk"];
const toggle = (id, on = !(wanted[id] > 0)) => {
  if (id === "drive") {
    driveCar(!flags.drive);
    if (flags.drive) for (const k of OPENS) wanted[k] = 0;
    return drawMoves();
  }
  // nobody drives with the doors open
  if (on && OPENS.includes(id)) driveCar(false);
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

// Opens what is needed to see a section, and closes the rest
const uncover = (s) => {
  const engine = CARS[carId].engineAt === "rear" ? "trunk" : "hood";
  const open = s.show === "engine" ? engine : s.show;
  if (OPENS.includes(open)) driveCar(false);
  for (const k of OPENS) wanted[k] = k === open ? 1 : 0;
  if (open === "lights") toggle("lights", true);
  look(s.look, true);
};

const openSection = (id) => {
  section = id;
  $("find-mod").value = "";
  uncover(SECTIONS.find((x) => x.id === id));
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
    e.classList.toggle("active", s.id === section && !searching());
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
    const lid = shell.bins.list.filter(([group, m]) => group === "trunk" && ["trunk", "paint", "glass"].includes(m));
    return pictureOf({ list: lid, groups: { b: Object.fromEntries(Object.entries(trunk).filter(([k]) => k !== "plate")), c: active, d: { wing: body.wing ?? new Soup() } } }, [-1, 0.42, 0.8], { zoom: 1.15 });
  },
};
const pictureFor = (kind, id) => {
  const key = kind === "mirror" ? [kind, id, carId, build.color, build.mirrorSkin, build.mirrorTint, place].join() : kind === "wing" ? [carId, id, build.color, build.wingSkin, build.trunkSkin, build.trunkPart].join() : `${kind}-${id}-${place}-${kind === "rim" ? build.rimColor + build.color : ""}`;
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

// from: the section of a part that was found with the search
const drawGroup = (g, from) => {
  if (g.kind === "presets") return drawPresets(say(g.name), g.options?.map((o) => o[0]));
  const c = CARS[carId];
  const box = make("fieldset", { className: g.kind });
  const title = make("legend", { textContent: say(g.name) });
  box.append(title);
  const value = build[g.key];
  const choose = (v) => { change({ [g.key]: v }); reveal(); };
  const reveal = () => {
    if (from) { uncover(from); wake(); drawMoves(); }
    chosenLook(g);
  };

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
    for (const [id, ...name] of g.options ?? SKIN_OPTIONS) {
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
    input.onchange = () => { drawPanel(); reveal(); };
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
      if (first) reveal();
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
    input.onchange = () => { change({ [g.key]: input.value.trim() }); reveal(); };
    input.onkeydown = (e) => { if (e.key === "Enter") input.blur(); };
    box.append(input);
  }
  if (g.kind === "styles") {
    const list = make("div", { className: "options" });
    for (const [, en, es, textEn, textEs, values] of g.options ?? STYLE_OPTIONS) {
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
  wear(next);
};

// All the parts at once
const wear = (next) => {
  change(next);
  look([38, 11, 7.6], true);
  if (next.neon === "on" && place === "studio") { setPlace("night"); saved.place = "night"; save(); toggle("lights", true); }
};

/* ---- the search of parts, in all the sections ---- */

const SKIN_OPTIONS = [...SKINS, ["own", "Other color", "Otro color"]];
const STYLE_OPTIONS = [["stock", "Stock", "Original", "As it left the factory", "Como salió de fábrica", {}], ...STYLES];
const searching = () => wordsOf($("find-mod").value).length > 0;

// In English and in Spanish, in all the sections
const findMods = () => {
  const words = wordsOf($("find-mod").value);
  const c = CARS[carId];
  const found = [];
  const later = [];
  for (const s of SECTIONS) {
    const groups = [];
    for (const g of s.groups) {
      const title = [...s.name, ...g.name, g.also ?? ""].join(" ");
      let part = g;
      if (!hasWords(words, title)) {
        // only the options with those words
        const all = g.options ?? { skin: SKIN_OPTIONS, styles: STYLE_OPTIONS, presets: presets.map((p) => [p.name, CARS[p.car]?.name ?? ""]) }[g.kind] ?? [];
        const options = all.filter((o) => hasWords(words, `${title} ${o.filter((x) => typeof x === "string").join(" ")}`));
        if (!options.length) continue;
        part = { ...g, options };
      }
      if (!g.when || g.when(build, c)) groups.push(part);
      else if (!s.groups.some((x) => x !== g && x.key === g.key)) later.push([s, g]);
    }
    if (groups.length) found.push([s, groups]);
  }
  return { found, later };
};

const drawFound = () => {
  const { found, later } = findMods();
  const list = found.flatMap(([s, groups]) => [make("h2", { textContent: say(s.name) }), ...groups.map((g) => drawGroup(g, s))]);
  if (!list.length) list.push(make("p", { className: "nothing", textContent: say(["No mods with that name.", "No hay piezas con ese nombre."]) }));
  if (later.length) {
    list.push(make("p", { className: "nothing", textContent: say(["Not with this car, or not with the parts it has now:", "No van con este auto, o no con las piezas que trae ahora:"]) }));
    list.push(make("ul", { className: "later" }, ...later.map(([s, g]) => make("li", {}, make("button", { textContent: `${say(g.name)} (${say(s.name)})`, onclick: () => openSection(s.id) })))));
  }
  return list;
};

$("find-mod").oninput = () => {
  drawSections();
  drawPanel(true);
};
$("find-mod").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };

let queue = [];
const drawPanel = (toTop) => {
  const s = SECTIONS.find((x) => x.id === section);
  const panel = $("panel");
  const at = $("side").scrollTop;
  const focus = panel.contains(document.activeElement) ? [...panel.querySelectorAll("button, input")].indexOf(document.activeElement) : -1;
  queue = [];
  panel.className = searching() ? "found" : "";
  panel.replaceChildren(...(searching() ? drawFound() : [make("h2", { textContent: say(s.name) }), ...s.groups.filter((g) => !g.when || g.when(build, CARS[carId])).map((g) => drawGroup(g))]));
  $("side").scrollTop = toTop ? 0 : at;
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

// Only the car and its buttons. Also without the bars of the browser, if it lets (the
// iPhone does not)
let full = false;
const fullScreen = (on) => {
  if (full === on) return;
  full = on;
  $("garage").classList.toggle("full", on);
  $("btn-full").setAttribute("aria-pressed", on);
  $("grip").disabled = !on;
  if (on) document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  fit();
};
$("btn-full").onclick = () => fullScreen(!full);
$("grip").onclick = () => fullScreen(false);
// out with the gesture to go back, or with Escape
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) fullScreen(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape") fullScreen(false); });

// On a phone standing up, the menu also slides with the finger: down to leave only the
// car, and up to come back. Meanwhile the car takes all the screen behind the menu, and
// what is seen of it moves with the finger: its size is the same in both
const STANDING = matchMedia("(max-width: 960px) and (orientation: portrait), (max-width: 560px)");
const slide = { on: false, way: 1, x: 0, y: 0, at: 0, menu: 1, last: [0, 0], speed: 0 };
const slideTo = (at) => {
  slide.at = clamp(at, 0, slide.menu);
  $("garage").style.setProperty("--down", `${slide.at}px`);
  $("garage").style.setProperty("--menu", `${slide.menu}px`);
};
const startSlide = () => {
  slide.on = true;
  $("garage").classList.remove("full");
  $("garage").classList.add("sliding");
  slide.menu = $("garage").clientHeight - $("sections").offsetTop;
  slideTo(full ? slide.menu : 0);
  fit();
};
const endSlide = (down) => {
  slide.on = false;
  $("garage").classList.add("settling");
  slideTo(down ? slide.menu : 0);
  setTimeout(() => {
    $("garage").classList.remove("sliding", "settling");
    $("garage").classList.toggle("full", full);
    fullScreen(down);
    fit();
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230);
};
const slides = (e, able) => {
  e.addEventListener("touchstart", (ev) => {
    const [t] = ev.touches;
    slide.able = !slide.on && ev.touches.length === 1 && STANDING.matches && !$("garage").classList.contains("settling") && ev.target.type !== "range" && able();
    Object.assign(slide, { x: t.clientX, y: t.clientY, last: [t.clientY, ev.timeStamp], speed: 0, way: full ? -1 : 1 });
  }, { passive: true });
  e.addEventListener("touchmove", (ev) => {
    if (!slide.able) return;
    const [t] = ev.touches;
    let move = t.clientY - slide.y;
    if (!slide.on) {
      if (Math.hypot(move, t.clientX - slide.x) < 4) return;
      // to the side it is the scroll of the buttons, and the other way the one of the parts
      if (Math.abs(move) < Math.abs(t.clientX - slide.x) || move * slide.way < 0 || !ev.cancelable) { slide.able = false; return; }
      startSlide();
      // from here on, to not start with a jump
      slide.y = t.clientY;
      move = 0;
    }
    ev.preventDefault();
    const [y, when] = slide.last;
    if (ev.timeStamp > when) slide.speed = mix(slide.speed, (t.clientY - y) / (ev.timeStamp - when), 0.6);
    slide.last = [t.clientY, ev.timeStamp];
    slideTo((full ? slide.menu : 0) + move);
  }, { passive: false });
  const drop = (ev) => {
    if (!slide.on) return;
    // the finger did not press the button where it started
    if (ev.cancelable) ev.preventDefault();
    // a finger that stopped before leaving has no speed
    const speed = ev.timeStamp - slide.last[1] > 90 ? 0 : slide.speed;
    const done = full ? 1 - slide.at / slide.menu : slide.at / slide.menu;
    const go = ev.type === "touchend" && (speed * slide.way > 0.35 || (done > 0.25 && speed * slide.way > -0.35));
    endSlide(go ? !full : full);
  };
  e.addEventListener("touchend", drop);
  e.addEventListener("touchcancel", drop);
};
slides($("sections"), () => !full);
// the list of parts, when it can not go up more
slides($("side"), () => !full && $("side").scrollTop <= 0);
for (const id of ["grip", "moves", "views"]) slides($(id), () => full);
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
  if ((e.ctrlKey || e.metaKey) && e.key === "z" && document.body.className === "tuning" && !["text", "search"].includes(e.target.type)) { e.preventDefault(); $("btn-undo").click(); }
});

/* ---- language ---- */

const drawTexts = () => {
  document.documentElement.lang = saved.lang;
  for (const e of document.querySelectorAll("[data-en]")) e.textContent = e.dataset[saved.lang];
  for (const e of document.querySelectorAll("[data-tip]")) e.title = e.ariaLabel = say(e.dataset.tip.split("|"));
  for (const e of document.querySelectorAll("[data-hint]")) e.placeholder = e.ariaLabel = say(e.dataset.hint.split("|"));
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
