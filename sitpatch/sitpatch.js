// Sitpatch — aerial sketch / map manager
// Objects live in a logical 1000 × 1600 vertical map that is scaled to fit the screen.
// Drag to move, click to open the menu, drag the corners to resize.
// How each object looks from above is painted by drawings.js.

// vertical map (portrait), better suited to phones
const MAP_W = 1000;
const MAP_H = 1600;
const SAVE_VERSION = 2; // v1 = plain array on the old horizontal 1600 × 1000 map
const MIN_SIZE = 30;
const SNAP = 10; // positions and sizes snap to this grid
const SAVE_KEY = "sitpatch-map";

const PALETTE = [
  "#e57373", // casa
  "#8d6e63", // tierra / corral
  "#a1887f",
  "#4fc3f7", // agua
  "#2e7d32", // árbol
  "#81c784",
  "#ffd54f",
  "#ffb74d",
  "#b0bec5", // bodega / concreto
  "#ffffff",
];

// quick picks for the emoji picker (any other emoji can be pasted)
const EMOJIS = [
  "🏠", "🏡", "🏚️", "🏢", "🏫", "⛪", "🏪", "🏭", "🛖", "⛺", "🏰", "🗼",
  "🌳", "🌴", "🌲", "🌵", "🌾", "🌻", "🌷", "🌹", "🍃", "🌿", "🍄", "🪴",
  "🥭", "🍋", "🍊", "🍌", "🥥", "🍎", "🍇", "🥑", "🌽", "🍅", "🥕", "🌶️",
  "🐄", "🐖", "🐓", "🐔", "🐐", "🐑", "🐴", "🐕", "🐈", "🦆", "🐝", "🐟",
  "💧", "🌊", "🏊", "⛲", "🚰", "🛁", "🚿", "🚽", "🔥", "🪵", "🪨", "🧱",
  "🚗", "🚜", "🛻", "🚲", "🛵", "🅿️", "🚪", "🪑", "🛏️", "📦", "🛠️", "🗑️",
  "⚡", "💡", "📡", "🔌", "⚠️", "🚧", "⭐", "❤️", "📍", "🚩", "❓", "✅",
];

// Map shown when the page opens with nothing saved (or an empty map).
// x/y/w/h are the object's unrotated box; r rotates it around its centre.
const DEFAULT_MAP = [
  { name: "Corral", shape: "rect", color: "#a1887f", x: 0, y: 0, w: 310, h: 180, r: 0 },
  { name: "Pasto", shape: "rect", color: "#2e7d32", x: 470, y: 10, w: 310, h: 320, r: 0 },
  { name: "Bodega", shape: "rect", color: "#ffb74d", x: 860, y: 0, w: 140, h: 120, r: 0 },
  { name: "Estanque", shape: "hexagon", color: "#4fc3f7", x: 140, y: 510, w: 130, h: 120, r: 0 },
  { name: "Pasto", shape: "rect", color: "#2e7d32", x: 75, y: 665, w: 210, h: 270, r: 270 },
  { name: "Guayaba", shape: "emoji", emoji: "🌲", color: "#81c784", x: 800, y: 240, w: 70, h: 70, r: 0 },
  { name: "Limon", shape: "emoji", emoji: "🌲", color: "#81c784", x: 780, y: 510, w: 70, h: 70, r: 0 },
  { name: "Lima", shape: "emoji", emoji: "🌲", color: "#81c784", x: 920, y: 570, w: 70, h: 70, r: 0 },
  { name: "Casa", shape: "rect", color: "#e57373", x: 840, y: 750, w: 150, h: 250, r: 0 },
  { name: "Tamarindo", shape: "emoji", emoji: "🌲", color: "#81c784", x: 140, y: 1120, w: 70, h: 70, r: 270 },
  { name: "Oregano", shape: "emoji", emoji: "🌲", color: "#81c784", x: 900, y: 1120, w: 70, h: 70, r: 270 },
  { name: "Nance", shape: "emoji", emoji: "🌲", color: "#81c784", x: 30, y: 1270, w: 70, h: 70, r: 270 },
  { name: "Coco", shape: "emoji", emoji: "🌴", color: "#81c784", x: 310, y: 1270, w: 70, h: 70, r: 0 },
  { name: "Coco", shape: "emoji", emoji: "🌴", color: "#81c784", x: 610, y: 1280, w: 70, h: 70, r: 0 },
  { name: "Coco", shape: "emoji", emoji: "🌴", color: "#81c784", x: 310, y: 1380, w: 70, h: 70, r: 0 },
  { name: "Coco", shape: "emoji", emoji: "🌴", color: "#81c784", x: 610, y: 1380, w: 70, h: 70, r: 0 },
  { name: "Coco", shape: "emoji", emoji: "🌴", color: "#81c784", x: 310, y: 1480, w: 70, h: 70, r: 0 },
  { name: "Coco", shape: "emoji", emoji: "🌴", color: "#81c784", x: 610, y: 1480, w: 70, h: 70, r: 0 },
  { name: "Piscina", shape: "rounded", color: "#4fc3f7", x: 850, y: 1350, w: 100, h: 130, r: 0 },
  { name: "Reja", shape: "rect", color: "#e57373", x: 390, y: 1570, w: 210, h: 30, r: 0 },
  { name: "camino", shape: "rect", color: "#b0bec5", x: 595, y: 415, w: 620, h: 40, r: 270 },
  { name: "Pozo", shape: "ellipse", color: "#4fc3f7", x: 800, y: 1040, w: 70, h: 70, r: 0 },
  { name: "Tinaco", shape: "ellipse", color: "#4fc3f7", x: 690, y: 910, w: 80, h: 80, r: 270 },
  { name: "Mango", shape: "emoji", emoji: "🌲", color: "#81c784", x: 570, y: 640, w: 70, h: 70, r: 0 },
  { name: "Pasto", shape: "rect", color: "#2e7d32", x: 480, y: 360, w: 230, h: 270, r: 0 },
  { name: "Ciruela", shape: "emoji", emoji: "🌲", color: "#81c784", x: 730, y: 1490, w: 70, h: 70, r: 0 },
  { name: "", shape: "emoji", emoji: "🌳", color: "#ffb74d", x: 200, y: 1450, w: 120, h: 120, r: 0 },
  { name: "", shape: "emoji", emoji: "🌳", color: "#ffb74d", x: 700, y: 1080, w: 120, h: 120, r: 270 },
  { name: "camino", shape: "rect", color: "#b0bec5", x: 0, y: 180, w: 310, h: 30, r: 0 },
  { name: "Pasto", shape: "rect", color: "#2e7d32", x: 60, y: 210, w: 210, h: 270, r: 270 },
  { name: "", shape: "emoji", emoji: "🌳", color: "#ffb74d", x: 200, y: 220, w: 70, h: 70, r: 180 },
  { name: "", shape: "emoji", emoji: "🌳", color: "#ffb74d", x: 70, y: 220, w: 70, h: 70, r: 180 },
  { name: "", shape: "emoji", emoji: "🌳", color: "#ffb74d", x: 300, y: 830, w: 120, h: 120, r: 270 },
];

/* Old maps were horizontal (1600 × 1000). Turn them 90° clockwise onto the
   vertical map so the layout is kept. Shapes that look the same turned
   half-way (rect, rounded, ellipse, hexagon) get their width/height swapped
   instead, so their names stay upright; emojis and triangles stay upright. */
const OLD_MAP_H = 1000;
const SYMMETRIC = ["rect", "rounded", "ellipse", "hexagon"];
const fromHorizontal = (o) => {
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  const ncx = OLD_MAP_H - cy, ncy = cx;
  let w = o.w, h = o.h, r = +o.r || 0;
  if (SYMMETRIC.includes(o.shape)) {
    r = (r + 90) % 360;
    if (r % 180 === 90) {
      [w, h] = [h, w];
      r -= 90;
    }
    r %= 180;
  } else {
    [w, h] = [h, w];
  }
  return { ...o, x: Math.round(ncx - w / 2), y: Math.round(ncy - h / 2), w, h, r };
};

// accepts what we save/export (v2) or an old plain array (v1, horizontal)
const readMapData = (data) => {
  if (Array.isArray(data)) return data.map(fromHorizontal);
  if (data && Array.isArray(data.objects)) return data.objects;
  throw new Error("formato desconocido");
};

const serialize = () => ({ version: SAVE_VERSION, map: "vertical", width: MAP_W, height: MAP_H, objects });

const board = document.getElementById("board");
const layer = document.getElementById("layer");
const ctx = document.getElementById("ctx");
const details = document.getElementById("details");
const fName = document.getElementById("f-name");
const fColor = document.getElementById("f-color");
const fSize = document.getElementById("f-size");

let objects = []; // array order = drawing order (last on top)
let editMode = false; // see setEditMode
let selectedId = null;
let scale = 1;

/* ---- Helpers ---- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const snap = (v) => Math.round(v / SNAP) * SNAP;
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const byId = (id) => objects.find((o) => o.id === id);

/* ---- Save / load ---- */
const save = () => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(serialize()));
  } catch (e) {}
};

const load = () => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const list = readMapData(JSON.parse(raw)); // converts old horizontal saves
      if (list.length) return list;
    }
  } catch (e) {}
  // nothing saved, or the map was left empty: start from the default map
  return defaultObjects();
};

// fresh copy of the initial map (new ids, so it never shares objects with the constant)
const defaultObjects = () => DEFAULT_MAP.map((o) => ({ ...o, id: uid() }));

/* ---- View: zoom & pan ----
   The board is a viewport; the 1000 × 1600 map inside it is scaled to fit
   (zoom 1) and can be zoomed up to MAX_ZOOM and panned around. */
const MAX_ZOOM = 5;
const view = { fit: 1, zoom: 1, panX: 0, panY: 0 };

const applyView = () => {
  scale = view.fit * view.zoom;
  layer.style.transform = `translate(${view.panX}px, ${view.panY}px) scale(${scale})`;
  layer.style.setProperty("--inv", 1 / scale);
  document.getElementById("zoom-level").textContent = Math.round(view.zoom * 100) + "%";
  sharpenSoon();
};

// keep the map on screen: centred when it is smaller than the board,
// otherwise never leave empty space beyond its edges
const clampPan = () => {
  const bw = board.clientWidth, bh = board.clientHeight;
  const mw = MAP_W * view.fit * view.zoom, mh = MAP_H * view.fit * view.zoom;
  view.panX = mw <= bw ? (bw - mw) / 2 : clamp(view.panX, bw - mw, 0);
  view.panY = mh <= bh ? (bh - mh) / 2 : clamp(view.panY, bh - mh, 0);
};

// zoom keeping the map point under (bx, by) — board coordinates — in place
const zoomAt = (newZoom, bx, by) => {
  newZoom = clamp(newZoom, 1, MAX_ZOOM);
  const old = view.fit * view.zoom;
  const mx = (bx - view.panX) / old, my = (by - view.panY) / old;
  view.zoom = newZoom;
  const now = view.fit * view.zoom;
  view.panX = bx - mx * now;
  view.panY = by - my * now;
  clampPan();
  applyView();
};

const updateFit = () => {
  view.fit = Math.min(board.clientWidth / MAP_W, board.clientHeight / MAP_H);
  clampPan();
  applyView();
};

const resetView = () => {
  view.zoom = 1;
  updateFit();
};

window.addEventListener("resize", () => closeMenu());
// also when the help text under the map takes more or less lines
new ResizeObserver(() => updateFit()).observe(board);

// wheel / trackpad zoom on desktop
board.addEventListener("wheel", (e) => {
  e.preventDefault();
  const r = board.getBoundingClientRect();
  zoomAt(view.zoom * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });

const zoomButton = (factor) => () => zoomAt(view.zoom * factor, board.clientWidth / 2, board.clientHeight / 2);
document.getElementById("btn-zoom-in").onclick = zoomButton(1.4);
document.getElementById("btn-zoom-out").onclick = zoomButton(1 / 1.4);
document.getElementById("btn-zoom-fit").onclick = resetView;

/* ---- Pictures ----
   Every object keeps its canvas, and it is painted again only when the object
   changed or when the zoom needs more pixels. A few in each frame. */
const RES_STEPS = [1, 1.5, 2, 3, 4, 6]; // canvas pixels for each map unit
const MOST_PIXELS = 2.5e6; // in one canvas, phones do not have much memory
const PAINT_MS = 14; // in each frame
const pictures = new Map(); // object id → { canvas, key, res }
const toPaint = new Set(); // object ids

const pictureOf = (o) => {
  if (!pictures.has(o.id)) {
    const canvas = document.createElement("canvas");
    canvas.className = "picture";
    pictures.set(o.id, { canvas, key: "", res: 0 });
  }
  return pictures.get(o.id);
};

const wantedRes = (o) => {
  const need = scale * (window.devicePixelRatio || 1);
  const [halfW, halfH] = Drawings.roomOf(o);
  return Math.min(RES_STEPS.find((res) => res >= need) || RES_STEPS.at(-1), Math.sqrt(MOST_PIXELS / (halfW * halfH * 4)));
};

const paintSome = () => {
  const end = performance.now() + PAINT_MS;
  for (const id of toPaint) {
    toPaint.delete(id);
    const o = byId(id);
    if (!o || !Drawings.hasDrawing(o)) continue;
    const picture = pictureOf(o), key = Drawings.keyOf(o), res = wantedRes(o);
    if (picture.key === key && picture.res >= res * 0.99 && picture.res <= res * 3) continue;
    Drawings.paint(picture.canvas, o, res);
    const [halfW, halfH] = Drawings.roomOf(o);
    Object.assign(picture.canvas.style, { width: halfW * 2 + "px", height: halfH * 2 + "px", marginLeft: -halfW + "px", marginTop: -halfH + "px" });
    Object.assign(picture, { key, res });
    if (performance.now() > end) break;
  }
  if (toPaint.size) requestAnimationFrame(paintSome);
};

const paintSoon = (list) => {
  if (!toPaint.size && list.length) requestAnimationFrame(paintSome);
  list.forEach((o) => toPaint.add(o.id));
};

// after a zoom or a move of the map: more pixels for what is on the screen
const isOnScreen = (o) => {
  const reach = Math.hypot(o.w, o.h) / 2, x = view.panX + (o.x + o.w / 2) * scale, y = view.panY + (o.y + o.h / 2) * scale;
  return x + reach * scale > 0 && x - reach * scale < board.clientWidth && y + reach * scale > 0 && y - reach * scale < board.clientHeight;
};
let sharpenTimer = 0;
const sharpenSoon = () => {
  clearTimeout(sharpenTimer);
  sharpenTimer = setTimeout(() => paintSoon(objects.filter(isOnScreen)), 160);
};

// the land under the map and the forest around it, as repeated backgrounds
const setBackground = (element, canvas, w, h) =>
  canvas.toBlob((blob) => {
    element.style.setProperty("--land", `url("${URL.createObjectURL(blob)}")`);
    element.style.setProperty("--land-size", `${w}px ${h}px`);
  });

/* ---- Render ----
   .obj is the unrotated box. Inside of it the picture and the name stay
   upright, and .turn is what rotates: the area to click and the handles. */
const render = () => {
  layer.innerHTML = "";
  for (const id of pictures.keys()) if (!byId(id)) pictures.delete(id);
  objects.forEach((o) => {
    const el = document.createElement("div");
    el.className = `obj ${o.shape}` + (o.id === selectedId ? " selected" : "");
    el.dataset.id = o.id;
    el.innerHTML =
      '<div class="turn">' +
      (o.shape === "emoji" ? '<div class="glyph"></div>' : "") +
      ["nw", "ne", "sw", "se"].map((c) => `<span class="handle ${c}" data-corner="${c}"></span>`).join("") +
      '<span class="handle rot" data-rotate="1" title="Girar (Shift = libre)"></span></div>' +
      '<div class="label"><span></span></div>';
    el.prepend(pictureOf(o).canvas);
    el.querySelector(".label span").textContent = o.name;
    layer.appendChild(el);
    updateElement(o);
  });
};

// the emoji grows with the smaller side of its box
const emojiSize = (o) => Math.round(Math.min(o.w, o.h) * 0.85);

// cheaper update while dragging: only move/resize one element
const updateElement = (o) => {
  const el = layer.querySelector(`[data-id="${o.id}"]`);
  if (!el) return;
  el.style.left = o.x + "px";
  el.style.top = o.y + "px";
  el.style.width = o.w + "px";
  el.style.height = o.h + "px";
  el.querySelector(".turn").style.transform = `rotate(${o.r || 0}deg)`;
  el.classList.toggle("drawn", Drawings.hasDrawing(o));
  if (o.shape === "emoji") {
    el.querySelector(".glyph").textContent = o.emoji;
    el.style.setProperty("--esize", emojiSize(o) + "px");
  }
  placeLabel(el, o);
  paintSoon([o]);
};

// the name goes in the middle, or under what is small, also when the object is rotated
const SMALL = 145;
const COVERED = ["pond", "pool", "well", "tank"]; // the middle is what says what they are
const placeLabel = (el, o) => {
  const { halfW, halfH } = halfSeen(o), round = Math.min(o.w, o.h) / 2;
  const isUnder = o.shape === "emoji" || (halfW * 2 < SMALL && COVERED.includes(Drawings.lookOf(o)));
  const low = o.shape === "triangle" ? rotVec(0, o.h / 6, o.r || 0) : { x: 0, y: 0 };
  el.classList.toggle("under", isUnder);
  el.style.setProperty("--label-x", low.x + "px");
  el.style.setProperty("--label-y", (!isUnder ? low.y : o.shape === "emoji" && Drawings.hasDrawing(o) ? round : halfH) + "px");
  el.style.setProperty("--label-w", Math.max(halfW * 2 - 8, 130) + "px");
};

/* ---- Rotation math ---- */
const RAD = Math.PI / 180;
const ROTATE_SNAP = 15; // degrees, hold Shift for free rotation
const normDeg = (d) => ((Math.round(d) % 360) + 360) % 360;
const rotVec = (x, y, deg) => {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  return { x: x * c - y * s, y: x * s + y * c };
};

// half size of the box you see when it is rotated
const halfSeen = (o) => {
  // rounded so 90° / 270° give exactly 0 and 1 (cos(270°) is ~1e-16 otherwise)
  const c = Math.round(Math.abs(Math.cos((o.r || 0) * RAD)) * 1e6) / 1e6;
  const s = Math.round(Math.abs(Math.sin((o.r || 0) * RAD)) * 1e6) / 1e6;
  return { halfW: (o.w * c + o.h * s) / 2, halfH: (o.w * s + o.h * c) / 2 };
};

// Allowed x/y range so the object *as it looks* (rotated) stays inside the map.
// Uses the rotated bounding box instead of the original w × h box.
const bounds = (o) => {
  const { halfW, halfH } = halfSeen(o);
  return {
    minX: Math.ceil(halfW - o.w / 2),
    maxX: Math.floor(MAP_W - halfW - o.w / 2),
    minY: Math.ceil(halfH - o.h / 2),
    maxY: Math.floor(MAP_H - halfH - o.h / 2),
  };
};

const placeX = (o, x) => {
  const b = bounds(o);
  return clamp(x, b.minX, b.maxX);
};
const placeY = (o, y) => {
  const b = bounds(o);
  return clamp(y, b.minY, b.maxY);
};

// shrink objects bigger than the map, then pull them inside it
const keepInside = (o) => {
  o.w = Math.min(o.w, MAP_W);
  o.h = Math.min(o.h, MAP_H);
  o.x = placeX(o, o.x);
  o.y = placeY(o, o.y);
};

const setRotation = (o, deg) => {
  o.r = normDeg(deg);
  // turning near an edge pushes the object back inside the map
  o.x = placeX(o, o.x);
  o.y = placeY(o, o.y);
  updateElement(o);
  if (!details.classList.contains("closed") && o.id === selectedId) fillRotation(o);
};

const select = (id) => {
  selectedId = id;
  layer.querySelectorAll(".obj").forEach((el) => el.classList.toggle("selected", el.dataset.id === id));
  if (!id) closeDetails();
  else if (!details.classList.contains("closed")) fillDetails();
};

/* ---- Adding ---- */
const addObject = (shape, emoji) => {
  const square = shape === "ellipse" || shape === "hexagon" || shape === "emoji";
  const w = shape === "emoji" ? 120 : square ? 160 : 200;
  const h = shape === "emoji" ? 120 : square ? 160 : 140;
  // drop new objects near the centre, slightly offset so they don't stack exactly
  const offset = (objects.length % 6) * 20;
  const o = {
    id: uid(),
    name: shape === "emoji" ? "" : "Nuevo",
    shape,
    ...(shape === "emoji" ? { emoji } : {}),
    color: PALETTE[objects.length % PALETTE.length],
    x: snap(MAP_W / 2 - w / 2 + offset),
    y: snap(MAP_H / 2 - h / 2 + offset),
    w,
    h,
  };
  objects.push(o);
  selectedId = o.id;
  render();
  save();
  openDetails();
  // on phones, don't pop the keyboard up automatically
  if (!isTouch()) fName.select();
};

const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

document.querySelectorAll(".tool[data-shape]").forEach((b) => (b.onclick = () => addObject(b.dataset.shape)));

/* ---- Emoji picker ---- */
const picker = document.getElementById("emoji-picker");
const emojiInput = document.getElementById("emoji-input");
let pickerMode = "add"; // "add" a new emoji object, or "change" the selected one

const openPicker = (anchor, mode) => {
  pickerMode = mode;
  document.getElementById("emoji-title").textContent = mode === "add" ? "Agregar emoji" : "Cambiar emoji";
  picker.classList.remove("hidden");
  const a = anchor.getBoundingClientRect();
  const r = picker.getBoundingClientRect();
  picker.style.left = clamp(a.left, 12, innerWidth - r.width - 12) + "px";
  picker.style.top = clamp(a.bottom + 8, 12, innerHeight - r.height - 12) + "px";
  emojiInput.value = "";
};

const closePicker = () => picker.classList.add("hidden");

const choose = (emoji) => {
  if (!emoji) return;
  if (pickerMode === "add") {
    addObject("emoji", emoji);
  } else {
    setProp("emoji", emoji);
  }
  closePicker();
};

EMOJIS.forEach((em) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = em;
  b.onclick = () => choose(em);
  document.getElementById("emoji-grid").appendChild(b);
});

// pasted / typed emoji: keep only the first character (emoji-aware)
document.getElementById("emoji-custom").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = emojiInput.value.trim();
  if (!text) return;
  const first = window.Intl && Intl.Segmenter
    ? [...new Intl.Segmenter().segment(text)][0].segment
    : Array.from(text)[0];
  choose(first);
});

const btnEmoji = document.getElementById("btn-emoji");
btnEmoji.onclick = (e) => {
  e.stopPropagation();
  picker.classList.contains("hidden") ? openPicker(btnEmoji, "add") : closePicker();
};

const fEmoji = document.getElementById("f-emoji");
fEmoji.onclick = (e) => {
  e.stopPropagation();
  openPicker(fEmoji, "change");
};

// clicking anywhere else closes the picker
document.addEventListener("pointerdown", (e) => {
  if (!picker.contains(e.target) && e.target !== btnEmoji && e.target !== fEmoji) closePicker();
});

/* ---- Pointer input: drag, resize, rotate, pan and pinch ----
   One finger / mouse on an object  → move (or resize / rotate from its handles)
   One finger / mouse on empty map  → pan the view (tap = deselect)
   Two fingers anywhere             → pinch to zoom + pan */
let action = null; // { type: "move"|"resize"|"rotate"|"pan", ... }
let pinch = null;
const pointers = new Map(); // pointerId → { x, y } in board coordinates

const boardPoint = (e) => {
  const r = board.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

const toMap = (e) => {
  const b = boardPoint(e);
  return { x: (b.x - view.panX) / scale, y: (b.y - view.panY) / scale };
};

const startPinch = () => {
  const [a, b] = [...pointers.values()];
  pinch = {
    dist: Math.hypot(a.x - b.x, a.y - b.y),
    mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    zoom: view.zoom,
    panX: view.panX,
    panY: view.panY,
  };
};

const cancelAction = () => {
  if (!action) return;
  if (action.id) {
    const el = layer.querySelector(`[data-id="${action.id}"]`);
    if (el) el.classList.remove("dragging");
    if (action.moved) save();
  }
  action = null;
};

board.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".zoom-controls")) return;
  pointers.set(e.pointerId, boardPoint(e));
  try {
    board.setPointerCapture(e.pointerId); // keep getting moves even outside the board
  } catch (err) {}
  closeMenu();

  // second finger: switch to pinch, drop whatever the first finger was doing
  if (pointers.size === 2) {
    cancelAction();
    startPinch();
    return;
  }
  if (pointers.size > 2) return;

  const el = e.target.closest(".obj");
  // empty map, or any object outside edit mode → pan the view;
  // a tap (no drag) on an object then shows its details (read-only)
  if (!el || !editMode) {
    const b = boardPoint(e);
    action = {
      type: "pan", startX: b.x, startY: b.y, panX: view.panX, panY: view.panY, moved: false,
      tapId: el ? el.dataset.id : null,
    };
    return;
  }

  e.preventDefault();
  const o = byId(el.dataset.id);
  const p = toMap(e);
  const handle = e.target.closest(".handle");
  action = {
    type: !handle ? "move" : handle.dataset.rotate ? "rotate" : "resize",
    corner: handle && handle.dataset.corner,
    id: o.id,
    startX: p.x,
    startY: p.y,
    orig: { ...o },
    moved: false,
  };
  if (selectedId !== o.id) select(o.id);
  el.classList.add("dragging");
});

board.addEventListener("pointermove", (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, boardPoint(e));

  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    // map point that was under the fingers at the start stays under them
    const startScale = view.fit * pinch.zoom;
    const mx = (pinch.mid.x - pinch.panX) / startScale;
    const my = (pinch.mid.y - pinch.panY) / startScale;
    view.zoom = clamp(pinch.zoom * (dist / pinch.dist), 1, MAX_ZOOM);
    const now = view.fit * view.zoom;
    view.panX = mid.x - mx * now;
    view.panY = mid.y - my * now;
    clampPan();
    applyView();
    return;
  }

  if (!action) return;

  if (action.type === "pan") {
    const b = boardPoint(e);
    const dx = b.x - action.startX, dy = b.y - action.startY;
    if (!action.moved && Math.hypot(dx, dy) < 6) return;
    action.moved = true;
    view.panX = action.panX + dx;
    view.panY = action.panY + dy;
    clampPan();
    applyView();
    return;
  }

  const o = byId(action.id);
  const p = toMap(e);
  const dx = p.x - action.startX;
  const dy = p.y - action.startY;
  // small wiggles still count as a tap (fingers are less precise than a mouse)
  if (!action.moved && Math.hypot(dx, dy) * scale < (e.pointerType === "touch" ? 8 : 4)) return;
  action.moved = true;
  const s = action.orig;

  if (action.type === "move") {
    o.x = placeX(o, snap(s.x + dx));
    o.y = placeY(o, snap(s.y + dy));
  } else if (action.type === "rotate") {
    // angle from the object's centre to the pointer; 0° = handle straight up
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    let deg = Math.atan2(p.y - cy, p.x - cx) / RAD + 90;
    if (!e.shiftKey) deg = Math.round(deg / ROTATE_SNAP) * ROTATE_SNAP;
    setRotation(o, deg);
    return;
  } else if (s.r) {
    // resizing a rotated object: work in its local axes and keep the
    // opposite corner fixed in place
    const c = action.corner;
    const sx = c.includes("e") ? 1 : -1;
    const sy = c.includes("s") ? 1 : -1;
    const local = rotVec(dx, dy, -s.r);
    const w = Math.max(MIN_SIZE, snap(s.w + sx * local.x));
    const h = Math.max(MIN_SIZE, snap(s.h + sy * local.y));
    const anchorOff = rotVec((-sx * s.w) / 2, (-sy * s.h) / 2, s.r);
    const anchor = { x: s.x + s.w / 2 + anchorOff.x, y: s.y + s.h / 2 + anchorOff.y };
    const centerOff = rotVec((sx * w) / 2, (sy * h) / 2, s.r);
    o.w = w;
    o.h = h;
    o.x = Math.round(anchor.x + centerOff.x - w / 2);
    o.y = Math.round(anchor.y + centerOff.y - h / 2);
  } else {
    const c = action.corner;
    let left = s.x, top = s.y, right = s.x + s.w, bottom = s.y + s.h;
    if (c.includes("w")) left = clamp(snap(s.x + dx), 0, right - MIN_SIZE);
    if (c.includes("e")) right = clamp(snap(right + dx), left + MIN_SIZE, MAP_W);
    if (c.includes("n")) top = clamp(snap(s.y + dy), 0, bottom - MIN_SIZE);
    if (c.includes("s")) bottom = clamp(snap(bottom + dy), top + MIN_SIZE, MAP_H);
    o.x = left;
    o.y = top;
    o.w = right - left;
    o.h = bottom - top;
  }
  updateElement(o);
  if (!details.classList.contains("closed")) fillSize(o);
});

const endPointer = (e, cancelled) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);

  if (pinch) {
    // lifting one finger of a pinch ends it; the other finger does nothing
    if (pointers.size < 2) pinch = null;
    return;
  }
  if (!action) return;

  if (action.type === "pan") {
    if (!action.moved && !cancelled) {
      if (action.tapId) {
        // view mode: tapping an object shows its details directly
        select(action.tapId);
        openDetails();
      } else {
        select(null); // tap on empty map
      }
    }
  } else {
    const el = layer.querySelector(`[data-id="${action.id}"]`);
    if (el) el.classList.remove("dragging");
    if (action.moved) save();
    else if (action.type === "move" && !cancelled) openMenu(e.clientX, e.clientY); // it was a tap
  }
  action = null;
};
board.addEventListener("pointerup", (e) => endPointer(e, false));
board.addEventListener("pointercancel", (e) => endPointer(e, true));

/* ---- Click menu ---- */
const openMenu = (x, y) => {
  ctx.classList.remove("hidden");
  const r = ctx.getBoundingClientRect();
  ctx.style.left = clamp(x + 6, 6, innerWidth - r.width - 6) + "px";
  ctx.style.top = clamp(y + 6, 6, innerHeight - r.height - 6) + "px";
};

const closeMenu = () => ctx.classList.add("hidden");

const deleteSelected = () => {
  if (!selectedId) return;
  objects = objects.filter((o) => o.id !== selectedId);
  selectedId = null;
  closeDetails();
  render();
  save();
};

ctx.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || !selectedId) return;
  const o = byId(selectedId);
  const i = objects.indexOf(o);

  switch (btn.dataset.action) {
    case "details":
      openDetails();
      break;
    case "duplicate": {
      const copy = {
        ...o,
        id: uid(),
      };
      copy.x = placeX(copy, o.x + 30);
      copy.y = placeY(copy, o.y + 30);
      objects.push(copy);
      selectedId = copy.id;
      break;
    }
    case "rotate90":
      setRotation(o, (o.r || 0) + 90);
      break;
    case "front":
      objects.splice(i, 1);
      objects.push(o);
      break;
    case "back":
      objects.splice(i, 1);
      objects.unshift(o);
      break;
    case "delete":
      deleteSelected();
      break;
  }
  closeMenu();
  render();
  save();
});

/* ---- Details panel ---- */
const fillSize = (o) => {
  fSize.textContent = `${o.w} × ${o.h}  ·  posición ${o.x}, ${o.y}`;
};

const fRot = document.getElementById("f-rot");
const fRotValue = document.getElementById("f-rot-value");

const fillRotation = (o) => {
  fRot.value = o.r || 0;
  fRotValue.textContent = (o.r || 0) + "°";
};

fRot.addEventListener("input", () => {
  const o = byId(selectedId);
  if (!o) return;
  setRotation(o, +fRot.value);
  save();
});

document.getElementById("btn-rot-reset").onclick = () => {
  const o = byId(selectedId);
  if (!o) return;
  setRotation(o, 0);
  save();
};

const fillDetails = () => {
  const o = byId(selectedId);
  if (!o) return;
  fillRotation(o);
  const isEmoji = o.shape === "emoji";
  document.getElementById("field-emoji").classList.toggle("hidden", !isEmoji);
  document.getElementById("field-color").classList.toggle("hidden", isEmoji);
  fEmoji.textContent = o.emoji || "";
  fName.placeholder = isEmoji ? "Nombre opcional…" : "Ej: Casa, Corral, Piscina…";
  fName.value = o.name;
  fNotes.value = o.notes || "";
  fColor.value = o.color;
  fillLooks(o);
  fillSize(o);

  // view mode: only name and notes are shown, and they can't be changed
  // (emoji, colour, rotation and size fields are .edit-only, hidden by CSS)
  const readOnly = !editMode;
  details.classList.toggle("view-only", readOnly);
  document.getElementById("details-title").textContent = readOnly ? "Detalles" : "Editar";
  fName.readOnly = readOnly;
  fName.placeholder = readOnly ? "Sin nombre" : fName.placeholder;
  fNotes.readOnly = readOnly;
  fNotes.placeholder = readOnly ? "Sin notas" : NOTES_PLACEHOLDER;
  fitNotes();
  fColor.disabled = readOnly;
  fEmoji.disabled = readOnly;
  fRot.disabled = readOnly;
  document.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s.dataset.color === o.color));
};

const openDetails = () => {
  fillDetails();
  details.classList.remove("closed");
};

const closeDetails = () => details.classList.add("closed");

const setProp = (key, value) => {
  const o = byId(selectedId);
  if (!o || !editMode) return;
  o[key] = value;
  if (key === "name") layer.querySelector(`[data-id="${o.id}"] .label span`).textContent = value;
  if (key === "emoji") fEmoji.textContent = value;
  if (key === "color") {
    document.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s.dataset.color === value));
  }
  updateElement(o); // the name and the color also say how it looks
  if (key !== "look") fillLooks(o);
  save();
};

/* ---- Look: chosen by the name and the color, or by hand ---- */
const fLook = document.getElementById("f-look");

const fillLooks = (o) => {
  const isEmoji = o.shape === "emoji";
  const auto = isEmoji ? "Dibujo" : `Automático (${Drawings.LOOKS.find(([id]) => id === Drawings.lookOf({ ...o, look: "" }))[1]})`;
  fLook.replaceChildren(new Option(auto, ""), ...(isEmoji ? [["emoji", "Emoji"]] : Drawings.LOOKS).map(([id, name]) => new Option(name, id)));
  fLook.value = o.look || "";
  // an emoji without a drawing can only be an emoji
  document.getElementById("field-look").classList.toggle("hidden", isEmoji && !Drawings.hasDrawing({ ...o, look: "" }));
};
fLook.addEventListener("change", () => setProp("look", fLook.value));

fName.addEventListener("input", () => setProp("name", fName.value));

/* ---- Notes ---- */
const fNotes = document.getElementById("f-notes");
const NOTES_PLACEHOLDER = fNotes.placeholder;

// grow the box with its text (view mode reads like a paragraph, no scrollbar)
const fitNotes = () => {
  fNotes.style.height = "auto";
  fNotes.style.height = Math.max(fNotes.scrollHeight, editMode ? 90 : 0) + 2 + "px";
};

fNotes.addEventListener("input", () => {
  setProp("notes", fNotes.value);
  fitNotes();
});
fColor.addEventListener("input", () => setProp("color", fColor.value));

PALETTE.forEach((c) => {
  const s = document.createElement("button");
  s.className = "swatch";
  s.style.background = c;
  s.dataset.color = c;
  s.title = c;
  s.onclick = () => {
    fColor.value = c;
    setProp("color", c);
  };
  document.getElementById("swatches").appendChild(s);
});

document.getElementById("btn-close-details").onclick = closeDetails;
document.getElementById("btn-delete-details").onclick = deleteSelected;

/* ---- Keyboard ---- */
window.addEventListener("keydown", (e) => {
  // typing in a field never triggers map shortcuts (Supr, R, arrows…)
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") {
    const multiline = e.target.tagName === "TEXTAREA";
    if (e.key === "Escape" || (e.key === "Enter" && !multiline)) e.target.blur();
    return;
  }
  if (e.key === "Escape") {
    closePicker();
    closeMenu();
    closeDetails();
    select(null);
  }
  // everything below changes the map: only in edit mode
  if (!editMode) return;

  if ((e.key === "Delete" || e.key === "Backspace") && selectedId) deleteSelected();

  // R rotates 15° clockwise, Shift+R counter-clockwise
  if (e.key.toLowerCase() === "r" && selectedId && !e.ctrlKey && !e.metaKey) {
    const o = byId(selectedId);
    setRotation(o, (o.r || 0) + (e.shiftKey ? -ROTATE_SNAP : ROTATE_SNAP));
    save();
  }

  // arrows nudge the selected object (Shift = bigger steps)
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[e.key] && selectedId) {
    e.preventDefault();
    const o = byId(selectedId);
    const step = e.shiftKey ? SNAP * 5 : SNAP;
    o.x = placeX(o, o.x + arrows[e.key][0] * step);
    o.y = placeY(o, o.y + arrows[e.key][1] * step);
    updateElement(o);
    if (!details.classList.contains("closed")) fillSize(o);
    save();
  }
});

/* ---- Export / import / clear ---- */
document.getElementById("btn-export").onclick = () => {
  const blob = new Blob([JSON.stringify(serialize(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sitpatch-mapa.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

const fileInput = document.getElementById("file-input");
document.getElementById("btn-import").onclick = () => fileInput.click();
fileInput.onchange = async () => {
  const file = fileInput.files[0];
  if (!file) return;
  try {
    // old exports (horizontal map) are turned onto the vertical map
    const list = readMapData(JSON.parse(await file.text()));
    objects = list
      .filter((o) => typeof o.x === "number" && typeof o.w === "number")
      .map((o) => ({
        id: uid(),
        name: String(o.name || ""),
        ...(o.notes ? { notes: String(o.notes) } : {}),
        shape: o.shape || "rect",
        ...(o.shape === "emoji" ? { emoji: String(o.emoji || "❓") } : {}),
        ...(o.look ? { look: String(o.look) } : {}),
        color: o.color || "#b0bec5",
        x: o.x, y: o.y, w: o.w, h: o.h,
        r: normDeg(+o.r || 0),
      }));
    objects.forEach(keepInside);
    selectedId = null;
    closeDetails();
    render();
    save();
  } catch (err) {
    alert("No se pudo leer el archivo: " + err.message);
  }
  fileInput.value = "";
};

/* ---- "⋯" menu (phones): holds export / import / reset / clear ---- */
const actionsBox = document.getElementById("actions");
const btnMore = document.getElementById("btn-more");
btnMore.onclick = (e) => {
  e.stopPropagation();
  actionsBox.classList.toggle("open");
};
document.addEventListener("pointerdown", (e) => {
  if (!actionsBox.contains(e.target) && e.target !== btnMore) actionsBox.classList.remove("open");
});
actionsBox.addEventListener("click", (e) => {
  if (e.target.closest("button")) actionsBox.classList.remove("open");
});

/* ---- Edit mode (off by default, every time the page opens) ----
   Off  → view only: tap an object to see its details, drag moves the map.
   On   → tap opens the object menu; move, resize, rotate, add, delete. */
const btnEditToggle = document.getElementById("btn-edit-toggle");
const HINTS = {
  view: {
    desktop: "Modo vista · clic en un objeto para ver sus detalles · arrastra para moverte · rueda para zoom · activa ✏️ Modo edición para cambiar el mapa",
    touch: "Modo vista · toca un objeto para ver sus detalles · arrastra para moverte · pellizca para zoom",
  },
  edit: {
    desktop: "Modo edición · arrastra para mover · clic para opciones · esquinas para cambiar tamaño · ● de arriba o R para girar · Supr para borrar",
    touch: "Modo edición · toca un objeto para opciones · arrastra para moverlo · esquinas para tamaño · ● para girar",
  },
};

function setEditMode(on) {
  editMode = on;
  document.body.classList.toggle("editing", on);
  btnEditToggle.classList.toggle("on", on);
  btnEditToggle.setAttribute("aria-pressed", on);
  const hints = HINTS[on ? "edit" : "view"];
  document.getElementById("hint").textContent = hints.desktop;
  document.getElementById("hint-touch").textContent = hints.touch;
  closeMenu();
  closePicker();
  if (!details.classList.contains("closed")) fillDetails(); // switch panel between view / edit
}

btnEditToggle.onclick = () => setEditMode(!editMode);

/* ---- Zoom buttons on/off (off by default, remembered per browser) ---- */
const ZOOM_UI_KEY = "sitpatch-zoom-controls";
const zoomControls = document.getElementById("zoom-controls");
const btnZoomToggle = document.getElementById("btn-zoom-toggle");

const setZoomControls = (on) => {
  zoomControls.classList.toggle("hidden", !on);
  btnZoomToggle.classList.toggle("on", on);
  btnZoomToggle.setAttribute("aria-pressed", on);
  try {
    localStorage.setItem(ZOOM_UI_KEY, on ? "1" : "0");
  } catch (e) {}
};

btnZoomToggle.onclick = () => setZoomControls(zoomControls.classList.contains("hidden"));

let zoomUiOn = false;
try {
  zoomUiOn = localStorage.getItem(ZOOM_UI_KEY) === "1";
} catch (e) {}
setZoomControls(zoomUiOn);

document.getElementById("btn-reset").onclick = () => {
  if (!confirm("¿Volver al mapa inicial? Se perderán los cambios actuales.")) return;
  objects = defaultObjects();
  selectedId = null;
  closeMenu();
  closePicker();
  closeDetails();
  render();
  save();
};

document.getElementById("btn-clear").onclick = () => {
  if (!confirm("¿Borrar todos los objetos del mapa?")) return;
  objects = [];
  selectedId = null;
  closeDetails();
  render();
  save();
};

/* ---- Start ---- */
layer.style.width = MAP_W + "px";
layer.style.height = MAP_H + "px";
objects = load();
objects.forEach(keepInside);
save(); // stores converted old maps in the new format right away
updateFit();
render();
setBackground(layer, Drawings.meadow(), 500, 400);
setBackground(document.body, Drawings.forest(), 420, 420);
setEditMode(false); // always open in view mode
