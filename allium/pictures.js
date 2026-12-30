// The farm keeps a picture of each plant and one of its shadow. A frame only
// puts them in their place and leans them with the wind, see farmview.js, and
// they are drawn again when the plant, the light or the camera change. When many
// change at the same time each frame does a few of them, the ones that waited
// the most first.

const PICTURE_MS = 2; // to draw them again, in each frame
const NEW_PICTURE_MS = 16; // when there are plants that do not have one yet
const LOOK_WAIT = 160, SHADOW_WAIT = 450; // ms until it is looked at again, the plants grow slowly
const SHADOW_COLOR = "rgb(14, 13, 30)";

const pictures = new Map(); // plant: { look, shadow }
let pictureFrame = 0;
let picturesTurn = ""; // the turn of the camera in the last frame

const newPicture = () => {
  const image = document.createElement("canvas");
  image.width = image.height = 0;
  // left and up: px from its corner to the base of the plant. scale: the one of
  // the camera when it was drawn. drawn: the frame, -1 never
  return { image, c: image.getContext("2d"), key: "", scale: 1, res: 1, left: 0, up: 0, drawn: -1, next: 0 };
};

// The functions that draw with ctx draw here, with [x, y] of the world at left, up
const drawPictureOf = (picture, { x, y }, { left, up, right, down }, res, draw) => {
  const { image, c } = picture;
  const width = Math.ceil(((left + right) * res) / 32) * 32;
  const height = Math.ceil(((up + down) * res) / 32) * 32;
  const fits = image.width >= width && image.height >= height && image.width * image.height < width * height * 1.8;
  if (fits) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, image.width, image.height);
  } else {
    image.width = width;
    image.height = height;
  }
  const [px, py] = project(x, y, 0);
  c.setTransform(res, 0, 0, res, (left - px) * res, (up - py) * res);
  c.lineJoin = "round";
  const screen = ctx;
  ctx = c;
  draw();
  ctx = screen;
  Object.assign(picture, { scale: camera.scale, res, left, up, drawn: pictureFrame });
};

// Draws with another camera. The shadows are seen from straight above, so they
// do not change when the player turns the farm
const withCamera = (other, draw) => {
  const before = { ...camera };
  Object.assign(camera, other);
  draw();
  Object.assign(camera, before);
};
const FROM_ABOVE = { sin: 1, cos: 0, turnSin: 0, turnCos: 1 };

// How far a plant goes to its sides and up, in units
const sizeOfPlant = (p, shape) => {
  let leaf = 0;
  for (let i = 0; i < p.leaves; i++) leaf = Math.max(leaf, 0.5 + 0.7 * rand(p.leafSeed, i * 11 + 2));
  leaf *= LEAF_LENGTH * p.size * shape.leaf;
  const stem = stemHeight(p, shape);
  const head = Math.max(HEAD_RADIUS * p.size * shape.head, BUD_RADIUS * p.size * shape.bud);
  const offset = p.growth >= 7 ? 2 * BULB_RADIUS * OFFSET_SIZE : 0;
  return {
    side: 0.12 + Math.max(leaf + 0.1, shape.bulb * 1.9, shape.bulb + offset, head * 1.2 + stem * 0.25),
    high: shape.base + Math.max(leaf, stem + 2.7 * BUD_RADIUS * p.size * shape.bud, shape.bulb) + 0.1,
    head,
  };
};

// dugUp: out of the soil, without the new bulb at its side
const drawLook = (picture, p, shape, liveHeads, dugUp = false) => {
  const { side, high, head } = sizeOfPlant(p, shape);
  const s = camera.scale;
  const flat = side * camera.sin * s;
  const box = { left: side * s, right: side * s, up: flat + (high * camera.cos + head * 1.3) * s, down: flat + 0.1 * s };
  drawPictureOf(picture, p, box, Math.min(2, dpr * 1.4), () => {
    const parts = [];
    const add = (depth, draw) => parts.push([depth, draw]);
    const turn = p.seed * TAU;
    if (shape.roots > 0.01) drawRoots(p, shape.bulb, shape.roots);
    if (dugUp) drawTurned(p.x, p.y, 0, shape.bulb, BULB_PROFILE, 16, turn, SKIN, 0.07);
    else add(depthOf(p.x, p.y, shape.bulb * 0.5), () => drawBulb(p.x, p.y, shape.bulb, turn, p.wet));
    if (p.growth >= 7 && !dugUp) {
      const o = offsetShape(p, shape);
      add(depthOf(o.x, o.y, o.r * 0.5), () => drawBulb(o.x, o.y, o.r, turn + 1, p.wet));
    }
    addGreens(p, shape, 0, add, liveHeads, false);
    parts.sort((a, b) => a[0] - b[0]);
    for (const part of parts) part[1]();
  });
};

const drawShadow = (picture, p, shape) => {
  const { side, high, head } = sizeOfPlant(p, shape);
  const s = camera.scale, r = (side + head) * s;
  const [dx, dy] = daytime.shadow.map((v) => v * high * s);
  const box = { left: r + Math.max(0, -dx), right: r + Math.max(0, dx), up: r + Math.max(0, -dy) + 2, down: r + Math.max(0, dy) + 2 };
  drawPictureOf(picture, p, box, 1, () => {
    ctx.beginPath();
    shadowBall([p.x, p.y, shape.bulb * 0.5], shape.bulb);
    if (p.growth >= 7) {
      const o = offsetShape(p, shape);
      shadowBall([o.x, o.y, o.r * 0.5], o.r);
    }
    addGreens(p, shape, 0, () => {}, false, true);
    ctx.fillStyle = SHADOW_COLOR;
    ctx.fill();
  });
};

// Draws again the pictures that are old, the new ones first
const updatePictures = (plants, withShadows) => {
  pictureFrame++;
  const liveHeads = plants.length <= 10;
  const turn = `${Math.round(orbit.yaw * 90)},${Math.round(orbit.pitch * 90)}`;
  const px = Math.max(1, Math.round(camera.scale / 20)) * 20; // for one unit
  const above = { ...FROM_ABOVE, scale: camera.scale < 24 ? 24 : 64 };
  const sun = daytime.shadow.map((v) => Math.round(v * 24)).join();

  // a turn of the camera changes all of them
  const all = turn !== picturesTurn;
  picturesTurn = turn;

  const now = performance.now();
  const isTime = (picture, wait) => {
    if (!all && picture.drawn >= 0 && now < picture.next) return false;
    picture.next = now + wait * (0.8 + 0.4 * Math.random()); // not all in the same frame
    return true;
  };

  const old = [];
  let isNew = false;
  const check = (picture, key, scale, draw, isShadow = false) => {
    if (picture.key === key && Math.abs(scale / picture.scale - 1) < 0.09) return;
    old.push({ picture, key, draw, isShadow });
    if (picture.drawn < 0) isNew = true;
  };
  for (const p of plants) {
    if (!pictures.has(p)) pictures.set(p, { look: newPicture(), shadow: newPicture() });
    const { look, shadow } = pictures.get(p);
    const forLook = isTime(look, LOOK_WAIT), forShadow = withShadows && isTime(shadow, SHADOW_WAIT);
    if (!forLook && !forShadow) continue;
    const shape = plantShape(p);
    // everything that can be seen, in steps of about one px
    const formAt = (px) => {
      const tall = px * p.size;
      return [
        shape.bulb * px, shape.leaf * tall * LEAF_LENGTH, shape.spread * 40, shape.wilt * 20, shape.stem * tall * STEM_HEIGHT,
        shape.head * tall, shape.bud * tall * 0.3, shape.splitting * 30, p.growth >= 7 ? 1 + p.splitAngle * 20 : 0, p.leaves,
      ].map(Math.round).join() + `,${p.leafSeed}`;
    };
    const color = [shape.roots * 12, shape.age * 20, ramp(p.growth, 4.4, 5) * 12, p.wet * 6].map(Math.round).join();
    if (forLook) check(look, `${formAt(px)},${turn},${color},${isFar()},${liveHeads}`, camera.scale, () => drawLook(look, p, shape, liveHeads));
    if (forShadow)
      check(shadow, `${formAt(above.scale / 2)},${sun}`, above.scale, () => withCamera(above, () => drawShadow(shadow, p, shape)), true);
  }

  // the new plants before the new shadows
  const order = ({ picture, isShadow }) => (picture.drawn < 0 ? (isShadow ? -1 : -2) : picture.drawn);
  old.sort((a, b) => order(a) - order(b));
  const end = now + (isNew ? NEW_PICTURE_MS : PICTURE_MS);
  for (const { picture, key, draw } of old) {
    if (performance.now() > end) {
      picture.next = 0; // in the next frame
      continue;
    }
    draw();
    picture.key = key;
  }
};
