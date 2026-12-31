// The presets of the person: a name, a picture and all the parts of a car, to put them
// again on that car or on any other. They have their own place in this browser, because
// the pictures are big to write them again with each change of the car.

const PRESETS = "carmod-presets";

const readPresets = () => {
  try {
    const list = JSON.parse(localStorage.getItem(PRESETS) ?? "[]");
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === "string" && p.build) : [];
  } catch { return []; }
};
let presets = readPresets();
let presetName = ""; // what is written and not saved yet
let presetNote = null; // { text, undo }

// Always from what is saved now: another tab can have changed it. False if it did not fit
const writePresets = (edit) => {
  const next = edit(readPresets());
  try { localStorage.setItem(PRESETS, JSON.stringify(next)); } catch { return false; }
  presets = next;
  return true;
};
addEventListener("storage", (e) => {
  if (e.key !== PRESETS && e.key !== null) return;
  presets = readPresets();
  if (document.body.className === "tuning") drawPanel();
});

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const presetCalled = (name) => presets.find((p) => sameName(p.name, name));
const freeName = () => {
  let i = 1;
  while (presetCalled(`${CARS[carId].name} ${i}`)) i++;
  return `${CARS[carId].name} ${i}`;
};

// All the parts of a preset for a car. In another car, what the first one had only
// because it was stock does not change the stock parts of this one
const presetFor = (p, id) => {
  const next = stockOf(id);
  const first = CARS[p.car] ? stockOf(p.car) : STOCK;
  for (const k of Object.keys(STOCK)) {
    const v = p.build[k];
    if (v !== undefined && (p.car === id || k === "color" || v !== STOCK[k] || v !== first[k])) next[k] = v;
  }
  // a soft top does not go in a car with a roof, or a sunroof in one without it
  const roofs = SECTIONS.flatMap((s) => s.groups).filter((g) => g.key === "roof" && g.when(next, CARS[id])).flatMap((g) => g.options.map((o) => o[0]));
  if (!roofs.includes(next.roof)) next.roof = "stock";
  return next;
};

const savePreset = () => {
  const name = presetName.trim() || freeName();
  const { car, ...parts } = build;
  const one = { name, car, build: parts, pic: pictureNow() };
  const ok = writePresets((list) => [one, ...list.filter((p) => !sameName(p.name, name))]);
  if (ok) presetName = "";
  presetNote = { text: ok ? [`Saved “${name}”.`, `Se guardó “${name}”.`] : ["It was not saved: this browser has no room, or does not let pages save.", "No se guardó: este navegador ya no tiene espacio, o no deja guardar."] };
  drawPanel();
};

const deletePreset = (p) => {
  const at = presets.indexOf(p);
  if (!writePresets((list) => list.filter((x) => !sameName(x.name, p.name)))) return;
  presetNote = {
    text: [`Deleted “${p.name}”.`, `Se borró “${p.name}”.`],
    undo: () => {
      writePresets((list) => (list.some((x) => sameName(x.name, p.name)) ? list : [...list.slice(0, at), p, ...list.slice(at)]));
      presetNote = null;
      drawPanel();
    },
  };
  drawPanel();
};

// names: only these ones, that were found with the search
const drawPresets = (title, names) => {
  const box = make("fieldset", { className: "presets" }, make("legend", { textContent: title }));
  if (!names) {
    const input = make("input", { type: "text", maxLength: 40, value: presetName, placeholder: freeName(), autocomplete: "off", ariaLabel: say(["Name of the preset", "Nombre del estilo"]) });
    const button = make("button", { type: "submit" });
    const word = () => { button.textContent = say(presetCalled(input.value) ? ["Replace", "Reemplazar"] : ["Save", "Guardar"]); };
    input.oninput = () => { presetName = input.value; word(); };
    word();
    box.append(make("form", { onsubmit: (e) => { e.preventDefault(); savePreset(); } }, input, button));
    if (!presets.length && !presetNote) box.append(make("p", { textContent: say(["Keeps all the parts and colors of this car. You can put them on any car.", "Guarda todas las piezas y colores de este auto. Los puedes poner en cualquier auto."]) }));
  }
  const note = make("p", { role: "status" });
  if (presetNote) {
    note.append(say(presetNote.text));
    if (presetNote.undo) note.append(" ", make("button", { textContent: say(["Undo", "Deshacer"]), onclick: presetNote.undo }));
    box.append(note);
  }
  const list = make("div", { className: "options" });
  for (const p of presets) {
    if (names && !names.includes(p.name)) continue;
    const parts = presetFor(p, carId);
    const e = make("button", { onclick: () => { presetNote = null; wear(parts); } });
    e.append(make("img", { alt: "", src: p.pic ?? "", width: 200, height: 124 }), make("b", { textContent: p.name }), make("small", { textContent: CARS[p.car]?.name ?? "" }));
    e.setAttribute("aria-pressed", Object.keys(STOCK).every((k) => parts[k] === build[k]));
    const tip = say([`Delete “${p.name}”`, `Borrar “${p.name}”`]);
    const x = make("button", { className: "delete", title: tip, ariaLabel: tip, onclick: () => deletePreset(p) });
    x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>';
    list.append(make("div", {}, e, x));
  }
  if (list.children.length) box.append(list);
  return box;
};
