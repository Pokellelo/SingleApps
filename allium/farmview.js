// The farm on the screen, with PixiJS: everything is an object that stays in the
// graphics card, and a frame only moves what changed. There are three kinds of
// places for them:
//   flat      on the ground. The camera is one matrix, nothing is drawn again
//   standing  what stands on it, sorted by depth. In units, already turned
//   screen    in px: the rain, the night, the letters
// The pictures of the things come from farm.js, pictures.js and people.js.

const farmCanvas = document.getElementById("farm");
let farmRenderer = null; // it needs a moment to start

/* ---------- Textures ---------- */

const textureOf = (image, options = {}) => new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: image, ...options }) });
const smallerToo = { autoGenerateMipmaps: true, mipmapFilter: "linear" }; // for what is seen from near and from far

const paintedTexture = (w, h, draw, options) => {
  const image = document.createElement("canvas");
  image.width = w;
  image.height = h;
  draw(image.getContext("2d"));
  return textureOf(image, options);
};

// All of them are white, each object gives them its color
const WHITE = PIXI.Texture.WHITE;
const CIRCLE = paintedTexture(64, 64, (c) => blob(c, 32, 32, 31, 31, [255, 255, 255]), smallerToo);
const RING = paintedTexture(64, 64, (c) => {
  c.strokeStyle = "white";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(32, 32, 30, 0, TAU);
  c.stroke();
}, smallerToo);
const HALO = paintedTexture(128, 128, (c) => {
  const light = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, "white");
  light.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.fillStyle = light;
  c.fillRect(0, 0, 128, 128);
});
const STICK = paintedTexture(32, 128, (c) => {
  c.fillStyle = "white";
  c.beginPath();
  c.roundRect(1, 1, 30, 126, 15);
  c.fill();
}, smallerToo);
// The shadow of the leaves of a tree
const LEAFY = paintedTexture(128, 128, (c) => {
  for (let i = 0; i < 5; i++) blob(c, 64 + Math.cos(i * 1.26) * 27, 64 + Math.sin(i * 1.26) * 27, 27 + 9 * rand(170, i), 27 + 9 * rand(170, i), [255, 255, 255]);
}, smallerToo);
const LEAFY_RADIUS = 54 / 128; // of the radius that it stands for

const colorOf = ([r, g, b]) => (clamp(r, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(b, 0, 255);

/* ---------- Places ---------- */

const layer = (parent, options = {}) => parent.addChild(new PIXI.Container({ eventMode: "none", ...options }));
const farm = new PIXI.Container();
const groundL = layer(farm, { isRenderGroup: true }); // flat, it almost never changes
const waterL = layer(farm); // flat, the light on the stream
const fallsL = layer(farm); // standing
const holesL = layer(farm); // flat
const shadowsL = layer(farm); // screen, all of them get dark together
const shadeL = layer(shadowsL); // flat
const standingL = layer(farm, { isRenderGroup: true, sortableChildren: true });
const overL = layer(farm); // screen: the pests and what is dug up
const skyL = layer(farm); // screen: petals, leaves and snow
const nightS = farm.addChild(new PIXI.Sprite({ texture: WHITE, blendMode: "multiply" }));
const lightsL = layer(farm); // standing
const rainS = farm.addChild(new PIXI.Sprite({ texture: WHITE, tint: "#16223a" }));
const rainL = layer(farm); // screen
const tagsL = layer(farm); // screen

const flatLayers = [groundL, waterL, holesL, shadeL];
const standingLayers = [fallsL, standingL, lightsL];
const groundMatrix = new PIXI.Matrix();

const newSprite = (parent, texture, options = {}) => {
  const s = new PIXI.Sprite({ texture, anchor: 0.5, eventMode: "none", ...options });
  return parent.addChild(s);
};
// Things that come and go: next() gives one that is free, done() hides the rest
const poolOf = (parent, texture, options) => {
  const all = [];
  let used = 0;
  return {
    next: () => {
      const s = all[used] || (all[used] = newSprite(parent, texture, options));
      used++;
      s.visible = true;
      return s;
    },
    done: () => {
      for (let i = used; i < all.length && all[i].visible; i++) all[i].visible = false;
      used = 0;
    },
  };
};
const setSize = (s, w, h = w) => s.scale.set(w / s.texture.width, h / s.texture.height);

// Where something is in the standing layers
const unitAt = (x, y, z = 0) => {
  const { turnSin, turnCos, sin, cos } = camera;
  return [x * turnCos - y * turnSin, (x * turnSin + y * turnCos) * sin - z * cos];
};
// Not for each small step: a new order makes PixiJS prepare the layer again
const setOrder = (s, order) => {
  if (Math.abs(s.zIndex - order) > 0.05) s.zIndex = order;
};

const placeLayers = () => {
  const { scale, sin, turnSin, turnCos } = camera;
  const [x, y] = project(0, 0, 0);
  groundMatrix.set(scale * turnCos, scale * turnSin * sin, -scale * turnSin, scale * turnCos * sin, x, y);
  for (const l of flatLayers) l.setFromMatrix(groundMatrix);
  for (const l of standingLayers) {
    l.position.set(x, y);
    l.scale.set(scale);
  }
};

/* ---------- The ground ---------- */

// A phone does not have so many px, and it has less memory
const TILE_PX = Math.min(screen.width, screen.height) < 600 ? TILE / 2 : TILE;
// The season is painted over the tile, not over the farm. wash: how much of it
const tileOf = (image, wash) => {
  const tile = { image, wash };
  tile.texture = paintedTexture(TILE_PX, TILE_PX, (c) => (tile.c = c), { ...smallerToo, addressMode: "repeat", maxAnisotropy: 4 });
  return tile;
};
const tiles = {
  grass: tileOf(grassTile, () => calendar.amount),
  forest: tileOf(forestTile, () => 0.5 * calendar.snow * calendar.amount),
  dirt: tileOf(dirtTile, () => 0.55 * calendar.snow * calendar.amount),
  soil: tileOf(soilTile, () => 0.3 * calendar.snow * calendar.amount),
};
const washTiles = () => {
  for (const { image, wash, texture, c } of Object.values(tiles)) {
    c.drawImage(image, 0, 0, TILE_PX, TILE_PX);
    c.globalAlpha = wash();
    c.fillStyle = css(calendar.tint);
    c.fillRect(0, 0, TILE_PX, TILE_PX);
    c.globalAlpha = 1;
    texture.source.update();
  }
};

const tileMatrix = new PIXI.Matrix().scale(TILE_UNITS / TILE_PX, TILE_UNITS / TILE_PX);
const tiled = ({ texture }) => ({ texture, matrix: tileMatrix, textureSpace: "global" });
const flatShape = (shapes, fill, edge) => {
  const g = new PIXI.Graphics();
  if (edge) for (const points of shapes) g.poly(points.flat()).stroke({ join: "round", ...edge });
  if (fill) for (const points of shapes) g.poly(points.flat()).fill(fill);
  return groundL.addChild(g);
};

const FAR_AWAY = 220;
// From the mountain to the front, whiter in winter
let waterC;
const waterTexture = paintedTexture(4, 256, (c) => (waterC = c));
const paintWater = () => {
  const water = waterC.createLinearGradient(0, 0, 0, 256);
  water.addColorStop(0, css(mix([112, 140, 128], [176, 204, 218], calendar.snow * 0.7)));
  water.addColorStop(1, css(mix([84, 108, 84], [150, 184, 202], calendar.snow * 0.7)));
  waterC.fillStyle = water;
  waterC.fillRect(0, 0, 4, 256);
  waterTexture.source.update();
};
const waterFill = { texture: waterTexture, matrix: new PIXI.Matrix().scale(40 / 256, 40 / 256).translate(0, FARM.y - 20), textureSpace: "global" };

flatShape([[[-FAR_AWAY, -FAR_AWAY], [FAR_AWAY, -FAR_AWAY], [FAR_AWAY, FAR_AWAY], [-FAR_AWAY, FAR_AWAY]]], tiled(tiles.forest));
flatShape([CLEARING], tiled(tiles.grass), { width: 1.2, color: "rgba(38, 66, 30, 0.6)" });
flatShape([YARD, ...PATHS], tiled(tiles.dirt), { width: 0.22, color: "rgba(96, 74, 44, 0.75)" });
flatShape(BANK, tiled(tiles.dirt));
flatShape(WATER, waterFill, { width: 0.22, color: "rgba(48, 30, 16, 0.6)" });

// The blades hang over the edge of an open area. White, for the season
const GRASS_BLADES = [[63, 106, 46], [95, 145, 69], [118, 166, 83]];
const edgeGrass = (plot) => {
  const blades = Math.min(420, Math.round((plot.rx + plot.ry) * 30));
  return GRASS_BLADES.map((_, part) => {
    const g = new PIXI.Graphics();
    for (let i = part; i < blades; i += 3) {
      const a = ((i + rand(3, i)) / blades) * TAU;
      const len = 0.17 + 0.22 * rand(5, i);
      const [x, y] = edgeOf(plot, a, 1.01 + 0.02 * rand(4, i));
      const turn = a + (rand(6, i) - 0.5) * 1.8;
      g.moveTo(x, y).lineTo(x - Math.cos(turn) * len, y - Math.sin(turn) * len);
    }
    return groundL.addChild(g.stroke({ width: 0.032, color: "white" }));
  });
};
const plotNodes = PLOTS.map((plot) => {
  const outline = Array.from({ length: 72 }, (_, k) => edgeOf(plot, (k / 72) * TAU));
  const wild = flatShape([outline], "rgba(40, 52, 22, 0.4)");
  const soil = flatShape([outline], tiled(tiles.soil));
  flatShape([outline], null, { width: 0.12, color: "rgba(25, 14, 8, 0.4)" });
  return { plot, wild, soil, grass: null };
});
const updatePlots = () => {
  plotNodes.forEach((node, i) => {
    const ready = openPart(i);
    node.soil.alpha = ready < 1 ? (ready && 0.15 + 0.5 * ready) : 1;
    node.wild.visible = ready < 1;
    if (ready === 1 && !node.grass) node.grass = edgeGrass(node.plot);
    node.grass?.forEach((g, part) => {
      g.visible = ready === 1 && camera.scale > 16;
      g.tint = colorOf(inSeason(GRASS_BLADES[part]));
    });
  });
};

/* ---------- The stream ---------- */

// Lights that go with the water, at 4 distances from the middle
const DASH_ROOM = 2.2; // units from one to the next
const waterWays = (() => {
  const steps = [];
  let long = 0;
  for (let i = 0; i + 1 < STREAM.length; i++) {
    const [x0, y0] = STREAM[i], [x1, y1] = STREAM[i + 1];
    if (y1 < -62 || y0 > 64) continue; // too far to be seen
    const d = Math.hypot(x1 - x0, y1 - y0);
    steps.push({ from: long, long: d, a: STREAM[i], b: STREAM[i + 1], turn: Math.atan2(y1 - y0, x1 - x0) });
    long += d;
  }
  const dashes = [-0.6, -0.15, 0.3, 0.7].flatMap((by, i) =>
    Array.from({ length: Math.floor(long / DASH_ROOM) }, (_, k) => ({
      by, start: k * DASH_ROOM + i * 0.9, speed: 1.1 + 0.3 * rand(71, i), wave: i, step: 0,
      sprite: newSprite(waterL, STICK, { tint: "#e2f0e8", alpha: 0.32, rotation: steps[0].turn - Math.PI / 2 }),
    })));
  for (const { sprite } of dashes) setSize(sprite, 0.06, 0.75);
  return { steps, dashes, long: Math.floor(long / DASH_ROOM) * DASH_ROOM };
})();
const poolRings = Array.from({ length: 5 }, () => newSprite(waterL, RING, { tint: "#e6f4f0", alpha: 0.24 }));
const FALLS = [[19.2, -17.4, 1.5, 1.5], [16.6, 15, 1.7, 0.5]]; // from the mountain and over the dam
const fallLines = FALLS.flatMap((fall) => Array.from({ length: 16 }, (_, i) => ({ fall, i, sprite: newSprite(fallsL, STICK, { tint: "#f0f8fa", alpha: 0.62 }) })));

const putLine = (s, [x0, y0], [x1, y1], width) => {
  s.position.set((x0 + x1) / 2, (y0 + y1) / 2);
  s.rotation = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
  setSize(s, width, Math.hypot(x1 - x0, y1 - y0) + width);
};
const updateWater = (time) => {
  const { steps, dashes, long } = waterWays;
  for (const d of dashes) {
    const at = (d.start + time * d.speed) % long;
    const before = d.step;
    if (at < steps[d.step].from) d.step = 0;
    while (steps[d.step + 1] && at >= steps[d.step + 1].from) d.step++;
    const { from, long: l, a, b, turn } = steps[d.step];
    const t = (at - from) / l, w = lerp(a[2], b[2], t);
    d.sprite.position.set(lerp(a[0], b[0], t) + d.by * w + 0.18 * Math.sin(time * 0.8 + d.step + d.wave), lerp(a[1], b[1], t));
    if (d.step !== before) d.sprite.rotation = turn - Math.PI / 2;
  }
  poolRings.forEach((s, i) => {
    const beat = time * 0.22 + rand(72, i), turn = Math.floor(beat);
    s.position.set(POOL[0] + (rand(73 + (turn % 9), i) - 0.5) * 7, POOL[1] + (rand(84 + (turn % 9), i) - 0.5) * 6);
    setSize(s, Math.max(0.01, (beat - turn) * 1.8));
  });
  for (const { fall: [x, y, w, high], i, sprite } of fallLines) {
    const dx = ((i + 0.5) / 16 - 0.5) * 2 * w, way = (time * 1.5 + rand(75, i)) % 1;
    putLine(sprite, unitAt(x + dx, y + way * 1.3, high * (1 - way) + 0.05), unitAt(x + dx, y + way * 1.3 + 0.5, high * (1 - way) * 0.6), 0.12);
  }
};

/* ---------- Pictures of the season ---------- */

// Trees, rocks and bushes. A new season paints them again, one in each frame
const SEASON_PICTURES = {
  papaya: papayaSprite, stump0: () => stumpSprite(0), stump1: () => stumpSprite(1), log0: () => logSprite(0), log1: () => logSprite(1), bamboo0: () => bambooSprite(0), bamboo1: () => bambooSprite(1),
  ...Object.fromEntries([0, 1, 2, 3].map((i) => ["crown" + i, () => crownSprite(i)])),
  ...Object.fromEntries([0, 1, 2].flatMap((i) => [["bush" + i, () => bushSprite(i)], ["weeds" + i, () => weedSprite(i)]])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => ["rock" + i, () => rockSprite(i)])),
};
const seasonTextures = new Map(); // name: { texture, users }, users: the sprites that show it
let farmSeason = "";
let oldSeason = []; // names that still are from the season before

const seasonSprite = (name, options) => {
  if (!seasonTextures.has(name)) seasonTextures.set(name, { texture: textureOf(SEASON_PICTURES[name]().image, smallerToo), users: new Set() });
  const kept = seasonTextures.get(name);
  const s = newSprite(standingL, kept.texture, { anchor: { x: 0.5, y: 1 }, ...options });
  kept.users.add(s);
  s.on("destroyed", () => kept.users.delete(s));
  return s;
};
const updateSeason = () => {
  const season = `${calendar.season},${Math.round(calendar.amount * 8)},${Math.round(calendar.snow * 8)}`;
  if (season !== farmSeason) {
    farmSeason = season;
    oldSeason = [...seasonTextures.keys()];
    washTiles();
    paintWater();
  }
  if (!oldSeason.length) return;
  const name = oldSeason.pop(), kept = seasonTextures.get(name), before = kept.texture;
  sprites.delete(name);
  kept.texture = textureOf(SEASON_PICTURES[name]().image, smallerToo);
  for (const s of kept.users) s.texture = kept.texture;
  before.destroy(true);
};

/* ---------- What stands around ---------- */

// name of its picture, how tall it is, and if it can look to the other side
const SCENERY = {
  tree: (i) => ["crown" + i, 1, true], stone: (i) => ["rock" + (i % 6), 0.9], boulder: (i) => ["rock" + (i % 6), 0.95, true],
  bush: (i) => ["bush" + (i % 3), 1, true], bamboo: (i) => ["bamboo" + (i % 2), 0], papaya: () => ["papaya", 0], // 0: shorter from above
};
const SHADOWS = { papaya: [2.6, 1.3], banana: [2, 2], bamboo: [1.6, 2.4], bush: [0.1, 1.15], boulder: [0.1, 0.95], stone: [0.1, 0.8] }; // height and radius
const DARK = "#0e0e1e";

const sceneryNodes = scenery.filter((t) => t.kind !== "banana").map((t) => {
  const [name, tall, flips] = SCENERY[t.kind](t.i);
  const node = { t, tall, seen: null, goal: 1, flip: flips && (t.kind === "tree" ? t.x % 2 > 1 : t.i % 2 === 1) ? -1 : 1 };
  if (t.trunk) node.trunk = newSprite(standingL, STICK, { anchor: { x: 0.5, y: 1 }, tint: colorOf(t.i % 2 ? [150, 142, 124] : [104, 86, 68]) });
  node.sprite = seasonSprite(name, t.kind === "tree" ? { anchor: 0.5 } : {});
  const [z, r] = SHADOWS[t.kind] || [t.high * 0.35, 2.8];
  if (t.kind !== "tree" || t.trunk) {
    const leafy = r > 1.12;
    node.shade = newSprite(shadeL, leafy ? LEAFY : CIRCLE, { tint: DARK, rotation: t.x });
    setSize(node.shade, ((leafy ? r / LEAFY_RADIUS / 2 : r) * 2) * t.size);
    node.shadeZ = z * t.size;
  }
  return node;
});

let lastTurn = ""; // of the camera
let lastSpot = "";
let lastLook = null; // where the camera was when the things out of the screen were hidden
let lastSun = [9, 9];

// Only when the player turns the farm
const turnScenery = () => {
  const upright = clamp(camera.cos + 0.28, 0, 1); // seen from above it is shorter
  for (const { t, tall, flip, sprite, trunk } of sceneryNodes) {
    const [x, y] = unitAt(t.x, t.y, t.z + (t.high || 0));
    sprite.position.set(x, y);
    sprite.scale.set((flip * t.size) / SPRITE_PX, (t.size * (tall || upright)) / SPRITE_PX);
    setOrder(sprite, depthOf(t.x, t.y));
    if (!trunk) continue;
    const [, base] = unitAt(t.x, t.y, t.z);
    trunk.position.set(x, base);
    setSize(trunk, 0.42 * t.size, Math.max(0.01, base - y));
    setOrder(trunk, sprite.zIndex);
  }
};
// What is out of the screen is not sent to the graphics card
const hideFar = () => {
  const s = camera.scale, [ox, oy] = project(0, 0, 0), room = 7;
  const [x0, x1, y0, y1] = [-ox / s - room, (viewW - ox) / s + room, -oy / s - room, (viewH - oy) / s + room + 3];
  for (const { sprite } of sceneryNodes) sprite.near = sprite.x > x0 && sprite.x < x1 && sprite.y > y0 && sprite.y < y1;
  lastLook = { x: camera.x, y: camera.y, scale: s, viewW, viewH };
};
const isLookOld = () => {
  if (!lastLook || lastLook.viewW !== viewW || lastLook.viewH !== viewH) return true;
  return Math.hypot(camera.x - lastLook.x, camera.y - lastLook.y) > 2 || Math.abs(camera.scale / lastLook.scale - 1) > 0.08;
};

const updateScenery = (time) => {
  const turn = `${orbit.yaw},${orbit.pitch}`, look = `${turn},${spot.plot},${isFarmSeen()}`;
  const turned = turn !== lastTurn;
  if (turned) turnScenery();
  lastTurn = turn;
  if (turned || isLookOld()) hideFar();
  if (look !== lastSpot) for (const node of sceneryNodes) node.goal = seenPart(node.t);
  lastSpot = look;
  const [sx, sy] = daytime.shadow;
  const sunMoved = Math.hypot(sx - lastSun[0], sy - lastSun[1]) > 0.004;
  for (const node of sceneryNodes) {
    const { t, sprite, trunk, shade } = node;
    if (node.seen !== node.goal) {
      node.seen = node.seen === null || Math.abs(node.goal - node.seen) < 0.01 ? node.goal : lerp(node.seen, node.goal, 0.14);
      sprite.alpha = node.seen;
      if (trunk) trunk.alpha = node.seen;
    }
    const visible = sprite.near && node.seen > 0.02;
    if (sprite.visible !== visible) {
      sprite.visible = visible;
      if (trunk) trunk.visible = visible;
    }
    if (shade) {
      const dark = sprite.near && node.seen >= 0.5;
      if (shade.visible !== dark) shade.visible = dark;
      if (sunMoved) shade.position.set(t.x + node.shadeZ * sx, t.y + node.shadeZ * sy);
    }
    if (visible && t.high) sprite.skew.x = Math.sin(time * 0.7 + t.x) * 0.014;
  }
  if (sunMoved) {
    lastSun = [sx, sy];
    updateBuildingShadows();
  }
};

/* ---------- The buildings ---------- */

// Pictures too, drawn again when the player turns the farm or comes nearer.
// at: its place in the order, box: where it is, x0 x1 y0 y1 height
const isLit = () => daytime.night > 0.3;
const BUILDINGS = [
  { at: [1.7, -12.8], box: [-4.2, 7.6, -17.8, -8, 8.6], draw: drawHouse, look: isLit, fades: true },
  { at: [-13.5, -13], box: [-16.1, -10.9, -15.2, -11.3, 3.7], draw: drawShed, fades: true },
  { at: [12, -13], box: [10.4, 13.8, -14.9, -11.2, 5], draw: drawOuthouse, fades: true },
  { at: [11, 1.6], box: [9, 13, -1.1, 3.5, 4], draw: drawCoop, look: () => `${isLit()} ${isCoopShut()}`, fades: true },
  { at: [18.5, -7], box: [15.4, 21.6, -6.9, -4.2, 0.5], draw: drawBridge },
  { at: SIGN, box: [SIGN[0] - 1.8, SIGN[0] + 1.8, SIGN[1] - 1.8, SIGN[1] + 1.8, 3.2], draw: drawSign },
  ...scenery.filter((t) => t.kind === "banana").map((t) => ({
    at: [t.x, t.y], box: [t.x - 4.4, t.x + 4.4, t.y - 4.4, t.y + 4.4, 7], draw: () => drawBanana(t.x, t.y, t.i + 1), t, leaves: t.i,
  })),
].map((building) => ({ ...building, picture: newPicture(), sprite: null, seen: 1 }));
const MOST_PX = 72; // for one unit, a house is big
const HOUSE_NODE = BUILDINGS[0];
const FADED = 0.16; // of a building that is in front of the plants

// Like seenPart(), for something wide: it fades when any part of it is in front
const seenBuilding = ({ box: [x0, x1, y0, y1, tall] }) => {
  let seen = 1;
  for (const i of [0, 0.25, 0.5, 0.75, 1])
    for (const j of [0, 0.5, 1]) seen = Math.min(seen, seenPart({ x: lerp(x0, x1, i), y: lerp(y0, y1, j), z: 0, tall }));
  return lerp(FADED, 1, seen);
};

// The texture of a picture that can be drawn again. True when it was
const showPicture = (sprite, picture) => {
  if (sprite.drawn === picture.drawn) return false;
  sprite.drawn = picture.drawn;
  const { image } = picture;
  // always the same texture, or PixiJS would have to prepare the layer again
  if (sprite.texture.source.resource !== image) sprite.texture = textureOf(image);
  else {
    sprite.texture.source.resize(image.width, image.height, 1);
    sprite.texture.source.update();
  }
  return true;
};
const freePicture = (sprite, picture) => {
  if (sprite.texture.source.resource === picture.image) sprite.texture.destroy(true);
  sprite.destroy();
  picture.image.width = picture.image.height = 0; // Safari keeps the memory for a while if not
};

const updateBuildings = (time) => {
  // the scale in steps, not each frame of a zoom
  const px = Math.min(MOST_PX, 2 ** (Math.ceil(Math.log2(camera.scale * dpr) * 2) / 2));
  const turn = `${Math.round(orbit.yaw * 120)},${Math.round(orbit.pitch * 120)},${px},${Math.round(calendar.snow * 8)}`;
  const s = camera.scale, [ox, oy] = project(0, 0, 0);
  for (const b of BUILDINGS) {
    const [x0, x1, y0, y1, high] = b.box;
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].flatMap(([x, y]) => [unitAt(x, y, 0), unitAt(x, y, high)]);
    const xs = corners.map((q) => q[0]), ys = corners.map((q) => q[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    const near = ox + right * s > 0 && ox + left * s < viewW && oy + bottom * s > 0 && oy + top * s < viewH;
    b.sprite ||= newSprite(standingL, PIXI.Texture.EMPTY, { anchor: 0 });
    if (b.t) b.seen = lerp(b.seen, seenPart(b.t), 0.14);
    else if (b.fades) b.seen = lerp(b.seen, seenBuilding(b), 0.14);
    b.sprite.alpha = b.seen > 0.99 ? 1 : b.seen;
    const visible = near && b.seen > 0.02;
    if (b.sprite.visible !== visible) b.sprite.visible = visible;
    if (!visible) continue;
    const key = `${turn},${b.look?.()},${b.leaves === undefined || farmSeason}`;
    const [x, y] = unitAt(...b.at);
    if (key !== b.picture.key) {
      b.picture.key = key;
      withCamera({ scale: px }, () =>
        drawPictureOf(b.picture, { x: b.at[0], y: b.at[1] }, { left: (x - left) * px, right: (right - x) * px, up: (y - top) * px, down: (bottom - y) * px }, 1, b.draw));
      b.picture.drawn = b.picture.version = (b.picture.version || 0) + 1;
    }
    if (showPicture(b.sprite, b.picture)) {
      const { image, left: l, up } = b.picture;
      b.sprite.anchor.set(l / image.width, up / image.height);
      b.sprite.scale.set(1 / px);
      b.sprite.position.set(x, y);
    }
    if (b.leaves !== undefined) b.sprite.skew.x = Math.sin(time * 0.9 + b.leaves) * 0.012;
    setOrder(b.sprite, depthOf(...b.at));
  }
};

const smoke = Array.from({ length: 7 }, () => newSprite(standingL, CIRCLE, { tint: "#c4d0dc" }));
const updateSmoke = (time) => {
  const [x, y] = unitAt(...STOVE_PIPE);
  smoke.forEach((s, i) => {
    const age = (time * 0.13 + i / 7) % 1;
    s.position.set(x + Math.sin(age * 5 + i) * 0.5 + age * 2.2, y - age * 5);
    setSize(s, (0.28 + age * 0.9) * 2, (0.25 + age * 0.8) * 2);
    s.alpha = 0.17 * Math.sin(age * Math.PI) * HOUSE_NODE.seen;
    setOrder(s, depthOf(1.7, -12.8) + 0.02);
  });
};

const buildingShade = shadeL.addChild(new PIXI.Graphics());
const updateBuildingShadows = () => {
  const [sx, sy] = daytime.shadow;
  for (const { b, s } of bananaShades) s.position.set(b.t.x + 2 * sx, b.t.y + 2 * sy);
  buildingShade.clear();
  for (const { x0, x1, y0, y1, z } of [{ ...HOUSE, z: 5.4 }, { x0: -15.6, x1: -11.4, y0: -14.8, y1: -12, z: 2.8 }, { x0: 10.9, x1: 13.3, y0: -14.4, y1: -11.8, z: 4 }, { x0: 9.4, x1: 12.6, y0: -0.6, y1: 1.6, z: 3 }]) {
    const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], high = ([x, y]) => [x + z * sx, y + z * sy];
    // where its top goes, and what is between it and the walls
    buildingShade.poly(corners.flat()).fill(DARK).poly(corners.flatMap(high)).fill(DARK);
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4];
      buildingShade.poly([a, b, high(b), high(a)].flat()).fill(DARK);
    });
  }
};
const bananaShades = BUILDINGS.filter((b) => b.t).map((b) => {
  const s = newSprite(shadeL, LEAFY, { tint: DARK });
  setSize(s, 2 / LEAFY_RADIUS);
  return { b, s };
});

/* ---------- The plants ---------- */

const plantNodes = new Map(); // plant: { look, shade, away }
const AWAY_FRAMES = 900; // out of the screen, until its pictures are thrown away

const dropPlant = (p) => {
  const { look, shade } = plantNodes.get(p), kept = pictures.get(p);
  if (kept) {
    freePicture(look, kept.look);
    freePicture(shade, kept.shadow);
  }
  plantNodes.delete(p);
  pictures.delete(p);
};

const updatePlants = (all, time) => {
  const seen = new Set(all.filter(isOnScreen)), alive = new Set(all);
  const withShadows = daytime.shadowDark > 0.01;
  updatePictures([...seen], withShadows);
  const { scale, turnCos } = camera;
  const [sx, sy] = daytime.shadow, long = Math.max(0.05, sx * sx + sy * sy);

  for (const p of seen) {
    if (!plantNodes.has(p))
      plantNodes.set(p, { away: 0, look: newSprite(standingL, PIXI.Texture.EMPTY), shade: newSprite(shadeL, PIXI.Texture.EMPTY) });
    const node = plantNodes.get(p), kept = pictures.get(p);
    node.away = 0;
    for (const [sprite, picture] of [[node.look, kept.look], [node.shade, kept.shadow]]) {
      const ready = picture.drawn >= 0;
      if (sprite.visible !== ready) sprite.visible = ready;
      if (!ready || !showPicture(sprite, picture)) continue;
      const { image, left, up, res } = picture;
      sprite.anchor.set((left * res) / image.width, (up * res) / image.height);
      sprite.scale.set(1 / (picture.scale * res));
    }
    // what is higher moves more to the side, on the plant and on its shadow
    const sway = swayOf(p, time);
    node.look.position.set(...unitAt(p.x, p.y));
    node.look.skew.x = (-sway * turnCos) / Math.max(camera.cos, 0.55);
    setOrder(node.look, depthOf(p.x, p.y));
    node.shade.position.set(p.x, p.y);
    node.shade.skew.x = (sway * sy) / long;
  }
  for (const [p, node] of plantNodes) {
    if (seen.has(p)) continue;
    if (!alive.has(p) || node.away++ > AWAY_FRAMES) dropPlant(p);
    else node.look.visible = node.shade.visible = false;
  }
};

/* ---------- Work: the farmer, what covers the soil, the drops ---------- */

const farmerS = newSprite(standingL, PIXI.Texture.EMPTY, { anchor: { x: BOX.left / (BOX.left + BOX.right), y: BOX.up / (BOX.up + BOX.down) } });
const farmerShades = [[0.1, 0.5], [1.6, 0.4]].map(([z, r]) => {
  const s = newSprite(shadeL, CIRCLE, { tint: DARK });
  setSize(s, r * 2);
  return { s, z };
});
let farmerC, farmerImage = null; // the picture that is in its texture
farmerS.texture = paintedTexture(ART_W, ART_H, (c) => (farmerC = c));

const updateFarmerNode = () => {
  const image = personPicture(farmerPose(), farmerLook(), { hold: farmer.act && !farmer.to ? holdTool(farmer.act) : null });
  const { texture } = farmerS;
  if (image !== farmerImage) {
    farmerImage = image;
    farmerC.clearRect(0, 0, ART_W, ART_H);
    farmerC.drawImage(image, 0, 0);
    texture.source.update();
  }
  const size = (FARMER_TALL * clamp(camera.cos + 0.24, 0.5, 1)) / ART;
  // hard pixels, but not when it is smaller than its picture
  const mode = size * camera.scale * dpr > 1 ? "nearest" : "linear";
  if (texture.source.scaleMode !== mode) texture.source.scaleMode = mode;
  farmerS.scale.set(size * farmer.side, size);
  const [fx, fy] = unitAt(farmer.x, farmer.y);
  farmerS.position.set(fx + (needs.heat < -0.5 && !calm.matches ? 0.025 * Math.sin(time * 42) : 0), fy); // it shivers
  setOrder(farmerS, depthOf(farmer.x, farmer.y) + 0.01);
  for (const { s, z } of farmerShades) s.position.set(farmer.x + z * daytime.shadow[0], farmer.y + z * daytime.shadow[1]);
};

const chickTextures = Object.fromEntries(Object.entries(chickPictures).map(([name, image]) => [name, textureOf(image)]));
const chickPool = poolOf(standingL, chickTextures.stand, { anchor: { x: 0.5, y: 1 } });
const chickShades = poolOf(shadeL, CIRCLE, { tint: DARK });
const updateChickNodes = () => {
  const size = CHICK_TALL / CHICK_H, mode = size * camera.scale * dpr > 1 ? "nearest" : "linear";
  for (const { source } of Object.values(chickTextures)) if (source.scaleMode !== mode) source.scaleMode = mode;
  for (const chick of chicks) {
    if (chick.home === "in") continue;
    const s = chickPool.next(), texture = chickTextures[chickFrame(chick)];
    if (s.texture !== texture) s.texture = texture;
    s.scale.set(size * chick.side, size);
    const [x, y] = unitAt(chick.x, chick.y, chick.z);
    // in the mouth of a fox it hangs in front of it
    const fox = chick.caught && foxes.find((o) => o.food === chick);
    s.position.set(x + (fox ? fox.side * FOX_LONG * 0.46 : 0), y - (fox ? 0.12 : 0));
    s.rotation = fox ? fox.side * 0.5 : 0;
    setOrder(s, depthOf(chick.x, chick.y) + (chick.z ? 0.2 : 0.02));
    const shade = chickShades.next();
    shade.position.set(chick.x + 0.2 * daytime.shadow[0], chick.y + 0.2 * daytime.shadow[1]);
    setSize(shade, 0.6);
  }
  chickPool.done();
  chickShades.done();
};

const foxTextures = Object.fromEntries(Object.entries(foxPictures).map(([name, image]) => [name, textureOf(image)]));
const foxPool = poolOf(standingL, foxTextures.far, { anchor: { x: 0.5, y: 1 } });
const foxShades = poolOf(shadeL, CIRCLE, { tint: DARK });
const FOX_LONG = (FOX_TALL * FOX_W) / FOX_H;
const updateFoxNodes = () => {
  const size = FOX_TALL / FOX_H, mode = size * camera.scale * dpr > 1 ? "nearest" : "linear";
  for (const { source } of Object.values(foxTextures)) if (source.scaleMode !== mode) source.scaleMode = mode;
  for (const fox of foxes) {
    const s = foxPool.next(), texture = foxTextures[foxFrame(fox)];
    if (s.texture !== texture) s.texture = texture;
    s.scale.set(size * fox.side, size);
    s.position.set(...unitAt(fox.x, fox.y));
    // it comes out of the dark between the trees
    s.alpha = clamp(Math.hypot(fox.x - fox.den[0], fox.y - fox.den[1]) / 2.5);
    setOrder(s, depthOf(fox.x, fox.y) + 0.01);
    const shade = foxShades.next();
    shade.position.set(fox.x + 0.3 * daytime.shadow[0], fox.y + 0.3 * daytime.shadow[1]);
    setSize(shade, 1.7, 0.7);
  }
  foxPool.done();
  foxShades.done();
};

const coverNodes = new Map(); // cover: { sprite, shade }
const COVER_PICTURES = { weeds: (id) => "weeds" + (id % 3), wood: (id) => ["log0", "stump0", "log1", "stump1"][id % 4], rock: (id) => "rock" + (id % 3) * 2 };
const updateCovers = () => {
  const now = new Set(covers);
  for (const [c, { sprite, shade }] of coverNodes) {
    if (now.has(c)) continue;
    sprite.destroy();
    shade.destroy();
    coverNodes.delete(c);
  }
  for (const c of covers) {
    const { size, id, hits } = COVERS[c.kind];
    if (!coverNodes.has(c)) {
      const shade = newSprite(shadeL, CIRCLE, { tint: DARK });
      setSize(shade, 1.8);
      coverNodes.set(c, { sprite: seasonSprite(COVER_PICTURES[id](c.id)), shade });
    }
    const { sprite, shade } = coverNodes.get(c);
    const [x, y] = unitAt(c.x, c.y);
    const shake = calm.matches ? 0 : Math.sin(c.shake * 22) * c.shake * 0.12;
    const full = (size * (0.6 + 0.4 * (c.left / hits)) * (0.85 + 0.3 * c.seed)) / SPRITE_PX;
    sprite.position.set(x + shake, y + 0.2);
    sprite.scale.set(c.seed > 0.5 ? -full : full, full);
    setOrder(sprite, depthOf(c.x, c.y));
    shade.position.set(c.x + 0.3 * daytime.shadow[0], c.y + 0.3 * daytime.shadow[1]);
  }
};

const dropPool = poolOf(standingL, CIRCLE, { tint: "#aadcff", alpha: 0.9 });
const chipPool = poolOf(standingL, CIRCLE);
const updateSmallThings = () => {
  for (const d of drops) {
    if (d.z <= 0) continue; // already in the soil
    const x = d.plant.x + d.dx, y = d.plant.y + d.dy, s = dropPool.next();
    s.position.set(...unitAt(x, y, d.z));
    setSize(s, 0.07 + 1.6 / camera.scale, 0.11 + 2 / camera.scale);
    setOrder(s, depthOf(x, y, d.z));
  }
  dropPool.done();
  for (const c of chips) {
    const s = chipPool.next();
    s.position.set(...unitAt(c.x, c.y, c.z));
    setSize(s, c.size * 2, c.size * 1.4);
    s.tint = c.color;
    s.alpha = 1 - ramp(c.age, 0.9, 1.4);
    setOrder(s, depthOf(c.x, c.y, c.z));
  }
  chipPool.done();
};

// The hole that is left, it fills up little by little
const holePool = poolOf(holesL, CIRCLE);
const updateHoles = () => {
  for (const { plant: p, age } of digs) {
    const open = ramp(age, 0.3, 0.7) * (1 - ramp(age, HOLE_SECONDS * 0.6, HOLE_SECONDS));
    if (open < 0.01) continue;
    const r = Math.max(0.2, plantShape(p).bulb * 1.25);
    for (const [size, tint, alpha] of [[r * 1.45, "#7a5236", 0.75 * open], [r * open * 1.05, "#100804", 0.85]]) {
      const s = holePool.next();
      s.position.set(p.x, p.y);
      setSize(s, size * 2);
      s.tint = tint;
      s.alpha = alpha;
    }
  }
  holePool.done();
};

// The plant comes out with the shovel, and then flies to the counter
const SHOVEL_PX = 90;
const SHOVEL = paintedTexture(SHOVEL_PX, SHOVEL_PX * 2.6, (c) => {
  const before = ctx;
  ctx = c;
  drawShovel(SHOVEL_PX / 2, SHOVEL_PX * 2.55, 0, SHOVEL_PX);
  ctx = before;
}, smallerToo);
const digNodes = new Map(); // dig: { picture, sprite, shovel }
const updateDigNodes = () => {
  const s = camera.scale;
  for (const [d, { picture, sprite, shovel }] of digNodes) {
    if (digs.includes(d) && d.age <= DIG_SECONDS) continue;
    freePicture(sprite, picture);
    shovel.destroy();
    digNodes.delete(d);
  }
  for (const d of digs) {
    const { plant: p, age } = d;
    if (age > DIG_SECONDS) continue;
    const shape = plantShape(p), r = shape.bulb;
    if (!digNodes.has(d)) {
      const node = { picture: newPicture(), sprite: newSprite(overL, PIXI.Texture.EMPTY), shovel: newSprite(overL, SHOVEL, { anchor: { x: 0.5, y: 2.55 / 2.6 } }) };
      drawLook(node.picture, p, shape, true, true);
      showPicture(node.sprite, node.picture);
      const { image, left, up, res } = node.picture;
      node.sprite.anchor.set((left * res) / image.width, (up * res) / image.height);
      digNodes.set(d, node);
    }
    const { picture, sprite, shovel } = digNodes.get(d);
    const [x, y] = project(p.x, p.y, r * 0.6);
    const lift = ramp(age, 0.35, 0.85) * 0.9 * s, fly = ramp(age, 0.85, DIG_SECONDS);
    const box = dirtyD.getBoundingClientRect(), size = lerp(1, 0.15, fly);
    sprite.position.set(lerp(x, box.left + box.width / 2, fly), lerp(y - lift, box.top + box.height / 2, fly) + r * 0.6 * camera.cos * s * size);
    sprite.scale.set((size * s) / (picture.scale * picture.res));
    sprite.rotation = age < 0.35 ? Math.sin(age * 45) * 0.04 : 0;
    // it goes in at the side of the bulb and pulls
    const push = 1 - ramp(age, 0, 0.3), pull = ramp(age, 0.35, 0.85);
    shovel.position.set(x + r * 0.55 * s, y + r * s * 0.8 - lift - push * 1.4 * s);
    shovel.rotation = lerp(0.3, 0.62, pull);
    shovel.scale.set(Math.max(26, s * 0.75) / SHOVEL_PX);
    shovel.alpha = 1 - ramp(age, 0.85, 1.15);
  }
};

/* ---------- The pests ---------- */

// Their legs never stop, so each one has a small picture that is drawn all the time
const PEST_REACH = 2.9; // units from its middle to the edge of the picture
const pestNodes = new Map(); // pest: { picture, sprite }
const updatePestNodes = () => {
  const now = new Set(pests);
  for (const [a, { picture, sprite }] of pestNodes) {
    if (now.has(a)) continue;
    freePicture(sprite, picture);
    pestNodes.delete(a);
  }
  for (const a of pests) {
    if (!pestNodes.has(a)) pestNodes.set(a, { picture: newPicture(), sprite: newSprite(overL, PIXI.Texture.EMPTY) });
    const { picture, sprite } = pestNodes.get(a), { image, c } = picture;
    const [x, y] = pestOnScreen(a), size = pestSize(a), room = size * PEST_REACH;
    const visible = x > -room && x < viewW + room && y > -room && y < viewH + room;
    if (sprite.visible !== visible) sprite.visible = visible;
    if (!visible) continue;
    const px = Math.ceil((room * 2 * dpr) / 32) * 32;
    if (image.width !== px) image.width = image.height = px;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, px, px);
    c.setTransform(dpr, 0, 0, dpr, px / 2, px / 2);
    drawPest(c, a, size);
    picture.drawn++;
    showPicture(sprite, picture);
    sprite.scale.set(1 / dpr);
    sprite.position.set(x, y);
  }
};

/* ---------- The sky and the lights ---------- */

const fallPool = poolOf(skyL, CIRCLE);
const linePool = poolOf(rainL, WHITE, { tint: "#cde2f5", alpha: 0.5 });
const ringPool = poolOf(rainL, RING, { tint: "#d2e6f8", alpha: 0.5 });
const RAIN_SLANT = 0.12;

const updateSky = (time) => {
  eachFalling(viewH, time, (x, y, size, thin, turn, color) => {
    const s = fallPool.next();
    s.position.set(x, y);
    s.rotation = turn;
    setSize(s, size * 2, thin * 2);
    s.tint = color;
  });
  fallPool.done();

  nightS.visible = daytime.night >= 0.01 || daytime.glow >= 0.01;
  nightS.tint = colorOf(dayTint());

  // a darker day, rings where the drops land, and the drops
  rainS.visible = rain.amount >= 0.02;
  rainS.alpha = 0.26 * rain.amount;
  if (rainS.visible) {
    const rings = Math.round((viewW * viewH * rain.amount * (1 - calendar.snow)) / 9000);
    for (let i = 0; i < rings; i++) {
      const beat = time * 1.7 + rand(41, i), turn = Math.floor(beat), r = (beat - turn) * 0.16 * camera.scale;
      const s = ringPool.next();
      s.position.set(rand(42 + (turn % 50), i) * viewW, rand(143 + (turn % 50), i) * viewH);
      setSize(s, r * 2, r * 2 * camera.sin);
    }
    eachRainLine(viewH, time, (x, y, length) => {
      const s = linePool.next();
      s.position.set(x - (length * RAIN_SLANT) / 2, y + length / 2);
      s.rotation = RAIN_SLANT;
      setSize(s, 1.3, length);
    });
  }
  ringPool.done();
  linePool.done();
};

const newHalo = (color, r) => {
  const s = newSprite(lightsL, HALO, { tint: colorOf(color), blendMode: "add" });
  if (r) setSize(s, r * 2);
  return s;
};
const lamps = [...LIGHTS.map((at) => [at, 1.9, [255, 190, 96], 0.65]), [[-0.4, HOUSE.y1, 3], 2.6, [255, 170, 80], 0.5], [[1.5, -8.4, 0], 6.5, [255, 160, 80], 0.2], [[11.7, 1.7, 1.85], 1.5, [255, 176, 84], 0.45]]
  .map(([at, r, color, alpha]) => ({ at, alpha, sprite: newHalo(color, r) }));
const fireflies = Array.from({ length: 26 }, () => newHalo([206, 255, 130]));
const updateLights = (time) => {
  const on = ramp(daytime.night, 0.2, 0.8);
  lightsL.visible = on >= 0.02;
  if (!lightsL.visible) return;
  const front = facing(0, 1) > 0;
  for (const { at, alpha, sprite } of lamps) {
    sprite.position.set(...unitAt(...at));
    sprite.alpha = front ? alpha * on : 0;
  }
  fireflies.forEach((s, i) => {
    const x = FARM.x + (rand(160, i) - 0.5) * 60 + Math.sin(time * 0.4 + i) * 1.4, y = (rand(161, i) - 0.5) * 38 + Math.cos(time * 0.3 + i * 2) * 1.2;
    const blink = Math.max(0, Math.sin(time * 1.3 + i * 2.1)) ** 2 * on * (1 - calendar.snow) * (1 - rain.amount);
    s.position.set(...unitAt(x, y, 1 + rand(162, i)));
    setSize(s, Math.max(5 / camera.scale, 0.32) * 2);
    s.alpha = 0.85 * blink;
  });
};

/* ---------- Marks and letters ---------- */

const RING_DASHES = 24;
const chosenG = new PIXI.Graphics(); // around the plant shown in the bottom panel
for (let i = 0; i < RING_DASHES; i++) {
  const a = (i / RING_DASHES) * TAU, b = a + (TAU / RING_DASHES) * 0.55;
  chosenG.moveTo(Math.cos(a) * 0.5, Math.sin(a) * 0.5).arc(0, 0, 0.5, a, b).stroke({ width: 0.035, color: "white" });
}
chosenG.alpha = 0.75;
farm.addChildAt(chosenG, farm.getChildIndex(standingL));
flatLayers.push(chosenG);

const barPool = poolOf(tagsL, WHITE, { anchor: 0 });
const bar = (x, y, w, h, tint, alpha = 1) => {
  const s = barPool.next();
  s.position.set(x, y);
  setSize(s, w, h);
  s.tint = tint;
  s.alpha = alpha;
};
const LETTER_PX = 48;
const letterPools = BULB_SIZES.map(({ letter, color }) => poolOf(tagsL, paintedTexture(LETTER_PX, LETTER_PX, (c) => {
  c.scale(LETTER_PX / 24, LETTER_PX / 24);
  oval(c, 12, 12, 11, 11, "rgba(20, 14, 10, 0.8)");
  oval(c, 12, 12, 9.5, 9.5, color);
  c.fillStyle = "#20140c";
  c.font = "bold 11px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(letter, 12, 12.5);
})));

// Over the chicks that are still outside when it gets dark, and over the foxes
const MARK_PX = 44;
const markPool = (letter, color) => poolOf(tagsL, paintedTexture(MARK_PX, MARK_PX, (c) => {
  c.scale(MARK_PX / 22, MARK_PX / 22);
  c.beginPath();
  c.moveTo(6, 13);
  c.lineTo(11, 21);
  c.lineTo(16, 13);
  c.fillStyle = "rgba(20, 14, 10, 0.85)";
  c.fill();
  oval(c, 11, 9, 9, 9, "rgba(20, 14, 10, 0.85)");
  oval(c, 11, 9, 7.6, 7.6, color);
  c.fillStyle = "#20140c";
  c.font = "bold 11px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(letter, 11, 9.6);
}), { anchor: { x: 0.5, y: 1 } });
const chickMarks = markPool("z", "#ffd94a"), foxMarks = markPool("!", "#ff7a5c");
const updateMarks = () => {
  const mark = (pool, at, high, i) => {
    const s = pool.next(), [x, y] = project(at.x, at.y, high);
    s.position.set(x, y - (calm.matches ? 0 : Math.abs(Math.sin(time * 4 + i)) * 5));
    setSize(s, 22);
  };
  if (isEvening()) chicks.forEach((chick, i) => isOutside(chick) && !chick.caught && mark(chickMarks, chick, 1, i));
  foxes.forEach((fox, i) => !fox.scared && mark(foxMarks, fox, 1.5, i));
  chickMarks.done();
  foxMarks.done();
};

// What each area is, when the whole farm is seen
const plotTags = PLOTS.map((plot, i) => ({ plot, i, key: "", picture: newPicture(), sprite: newSprite(tagsL, PIXI.Texture.EMPTY) }));
const TAG_WIDE = 96;
const drawPlotTag = ({ image, c }, open, lines) => {
  const h = lines.length * 16 + 8;
  image.width = TAG_WIDE * dpr;
  image.height = h * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = open ? "rgba(24, 60, 28, 0.8)" : "rgba(40, 30, 22, 0.8)";
  c.beginPath();
  c.roundRect(0, 0, TAG_WIDE, h, 9);
  c.fill();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "white";
  lines.forEach((text, k) => {
    c.font = k ? "12px sans-serif" : "bold 13px sans-serif";
    c.fillText(text, TAG_WIDE / 2, 13 + k * 16);
  });
};

const updateTags = (all) => {
  const chosen = all.length > 1 && isSelectedSeen();
  if (chosenG.visible !== chosen) chosenG.visible = chosen;
  if (chosen) {
    const [x, y] = project(selected.x, selected.y, 0);
    chosenG.position.set(x, y);
  }

  for (const p of plantNodes.keys()) {
    if (p.dying || !plantNodes.get(p).look.visible) continue;
    if (p.health <= 0.98) {
      const [x, y] = project(p.x, p.y, -0.8 * p.size), w = 0.6 * camera.scale;
      bar(x - w / 2 - 2, y - 2, w + 4, 10, "black", 0.6);
      bar(x - w / 2, y, w * clamp(p.health), 6, healthColor(p.health));
    }
    // while the shovel is in the hand each bulb has the letter of its size
    if (!shovelOn) continue;
    const s = letterPools[BULB_SIZES.indexOf(bulbSize(p))].next();
    s.position.set(...project(p.x, p.y, 0.15 * p.size));
    setSize(s, 24);
  }
  // the work that waits, when there is no food
  for (const { at, left } of jobs) {
    const [x, y] = project(at.x, at.y, 1.4);
    bar(x - 18, y - 2, 36, 9, "black", 0.6);
    bar(x - 16, y, 32 * clamp(1 - left / HUNGRY_SECONDS), 5, "#ffd94a");
  }
  barPool.done();
  for (const pool of letterPools) pool.done();

  const show = 1 - ramp(spot.zoom, 0.3, 0.6);
  for (const tag of plotTags) {
    const { plot, i, picture, sprite } = tag;
    if (sprite.visible !== show > 0.02) sprite.visible = show > 0.02;
    if (!sprite.visible) continue;
    const open = isOpen(i);
    const lines = [`Area ${i + 1}`, ...(open ? [`${plantsIn(i).length} / ${PLOT_ROOM} plants`] : new Set(covers.filter((c) => c.plot === i).map((c) => TOOL_ICONS[COVERS[c.kind].tool])))];
    const key = `${lines},${dpr}`;
    if (key !== tag.key) {
      tag.key = key;
      drawPlotTag(picture, open, lines);
      picture.drawn++;
      showPicture(sprite, picture);
      sprite.scale.set(1 / dpr);
    }
    sprite.alpha = show;
    sprite.position.set(...project(plot.x, plot.y, 0));
  }
};

/* ---------- A frame ---------- */

const shadowsF = new PIXI.AlphaFilter({ alpha: 0.32, resolution: 0.5 });
shadowsL.filters = [shadowsF];

const drawFarm = (plants, time) => {
  if (!farmRenderer) return;
  if (farmRenderer.screen.width !== viewW || farmRenderer.screen.height !== viewH || farmRenderer.resolution !== dpr) {
    farmRenderer.resize(viewW, viewH, dpr);
    for (const s of [nightS, rainS]) setSize(s, viewW, viewH);
    shadowsL.filterArea = new PIXI.Rectangle(0, 0, viewW, viewH);
    shadowsF.resolution = dpr / 2;
  }
  placeLayers();
  updateSeason();
  updatePlots();
  updateWater(time);
  updateScenery(time);
  updateBuildings(time);
  updateSmoke(time);
  updatePlants(plants, time);
  updateFarmerNode();
  updateChickNodes();
  updateFoxNodes();
  updateCovers();
  updateSmallThings();
  updateHoles();
  updateDigNodes();
  updatePestNodes();
  updateSky(time);
  updateLights(time);
  updateTags(plants);
  updateMarks();
  shadowsL.visible = daytime.shadowDark > 0.01;
  shadowsF.alpha = 0.32 * daytime.shadowDark;
  farmRenderer.render({ container: farm });
};

const startFarm = async () => {
  try {
    farmRenderer = await PIXI.autoDetectRenderer({
      canvas: farmCanvas, preference: "webgl", width: 1, height: 1, powerPreference: "high-performance",
      antialias: dpr < 2, // a screen with small px does not need it
      backgroundColor: "#1f3a22", eventMode: "none", eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
    });
  } catch (e) {
    console.error(e);
    floatText(viewW / 2, viewH / 2, "The farm needs WebGL, and this browser does not have it");
  }
};
