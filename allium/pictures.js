// The aerial view keeps a picture of each plant and one of its shadow. A frame
// only puts them in their place and leans them with the wind, and they are drawn
// again when the plant, the light or the camera change. When many change at the
// same time each frame does a few of them, the ones that waited the most first.

const PICTURE_MS = 4; // to draw them again, in each frame
const PICTURE_MS_TURNING = 6; // while the player turns the garden
const SHADOW_COLOR = "rgb(18, 12, 30)";

const pictures = new WeakMap(); // plant: { look, shadow }
const shadowLayer = document.createElement("canvas");
const shadowCtx = shadowLayer.getContext("2d");
let pictureFrame = 0;
let picturesTurn = ""; // the turn of the camera in the last frame

const newPicture = () => {
  const image = document.createElement("canvas");
  image.width = image.height = 0;
  // left and up: px from its corner to the base of the plant
  return { image, c: image.getContext("2d"), key: "", scale: 1, res: 1, left: 0, up: 0, drawn: -1 };
};

// The same functions that draw on the screen draw here, with the base of the
// plant at left, up
const drawPictureOf = (picture, p, { left, up, right, down }, res, draw) => {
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
  const [x, y] = project(p.x, p.y, 0);
  c.setTransform(res, 0, 0, res, (left - x) * res, (up - y) * res);
  c.lineJoin = "round";
  const screen = ctx;
  ctx = c;
  draw();
  ctx = screen;
  Object.assign(picture, { scale: camera.scale, res, left, up, drawn: pictureFrame });
};

// How far a plant goes to its sides and up, in units
const sizeOfPlant = (p, shape) => {
  let leaf = 0;
  for (let i = 0; i < p.leaves; i++) leaf = Math.max(leaf, 0.5 + 0.7 * rand(p.leafSeed, i * 11 + 2));
  leaf *= 2.4 * p.size * shape.leaf;
  const stem = stemHeight(p, shape);
  const head = Math.max(HEAD_RADIUS * p.size * shape.head, 0.21 * p.size * shape.bud);
  const offset = p.growth >= 7 ? 2 * BULB_RADIUS * OFFSET_SIZE : 0;
  return {
    side: 0.12 + Math.max(leaf + 0.1, shape.bulb * 1.9, shape.bulb + offset, head * 1.2 + stem * 0.25),
    high: shape.base + Math.max(leaf, stem + 2.7 * 0.21 * p.size * shape.bud, shape.bulb) + 0.1,
    head,
  };
};

const drawLook = (picture, p, shape, liveHeads) => {
  const { side, high, head } = sizeOfPlant(p, shape);
  const s = camera.scale;
  const flat = side * camera.sin * s;
  const box = { left: side * s, right: side * s, up: flat + (high * camera.cos + head * 1.3) * s, down: flat + 0.1 * s };
  drawPictureOf(picture, p, box, Math.min(2, dpr * 1.4), () => {
    const parts = [];
    const add = (depth, draw) => parts.push([depth, draw]);
    const turn = p.seed * TAU;
    if (shape.roots > 0.01) drawRoots(p, shape.bulb, shape.roots);
    add(depthOf(p.x, p.y, shape.bulb * 0.5), () => drawBulb(p.x, p.y, shape.bulb, turn, p.wet));
    if (p.growth >= 7) {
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
  const [x, y] = project(p.x, p.y, 0);
  const [tipX, tipY] = onGround([p.x, p.y, high]);
  const r = (side + head) * camera.scale;
  const box = {
    left: r + Math.max(0, x - tipX), right: r + Math.max(0, tipX - x),
    up: r * camera.sin + Math.max(0, y - tipY) + 2, down: r * camera.sin + Math.max(0, tipY - y) + 2,
  };
  drawPictureOf(picture, p, box, dpr / 2, () => {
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

// Draws again the pictures that are old, the new ones always
const updatePictures = (plants, withShadows) => {
  pictureFrame++;
  const liveHeads = plants.length <= 10;
  const turn = `${Math.round(orbit.yaw * 90)},${Math.round(orbit.pitch * 90)}`;
  const turning = turn !== picturesTurn;
  picturesTurn = turn;
  const px = Math.max(1, Math.round(camera.scale / 20)) * 20; // for one unit
  const sun = daytime.shadow.map((v) => Math.round(v * 24)).join();

  const old = [];
  const check = (picture, key, draw) => {
    if (picture.key === key && Math.abs(camera.scale / picture.scale - 1) < 0.03) return;
    old.push({ picture, key, draw });
  };
  for (const p of plants) {
    if (!pictures.has(p)) pictures.set(p, { look: newPicture(), shadow: newPicture() });
    const { look, shadow } = pictures.get(p);
    const shape = plantShape(p);
    // everything that can be seen, in steps of about one px
    const tall = px * p.size;
    const form = [
      shape.bulb * px, shape.leaf * tall * 2.4, shape.spread * 40, shape.wilt * 20, shape.stem * tall * STEM_HEIGHT,
      shape.head * tall, shape.bud * tall * 0.3, shape.splitting * 30, p.growth >= 7 ? 1 + p.splitAngle * 20 : 0, p.leaves,
    ].map(Math.round).join() + `,${p.leafSeed},${turn}`;
    const color = [shape.roots * 12, shape.age * 20, ramp(p.growth, 4.4, 5) * 12, p.wet * 6].map(Math.round).join();
    check(look, `${form},${color},${isFar()},${liveHeads}`, () => drawLook(look, p, shape, liveHeads));
    if (withShadows) check(shadow, `${form},${sun}`, () => drawShadow(shadow, p, shape));
  }

  old.sort((a, b) => a.picture.drawn - b.picture.drawn);
  const end = performance.now() + (turning ? PICTURE_MS_TURNING : PICTURE_MS);
  for (const { picture, key, draw } of old) {
    if (picture.drawn >= 0 && performance.now() > end) break;
    draw();
    picture.key = key;
  }
};

const putPicture = (c, { image, left, up, res }) => c.drawImage(image, -left, -up, image.width / res, image.height / res);

// What is higher moves more to the side
const putPlant = (p, time) => {
  const { look } = pictures.get(p);
  const [x, y] = project(p.x, p.y, 0);
  const size = camera.scale / look.scale;
  const lean = swayOf(p, time) / Math.max(camera.cos, 0.55);
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(size, 0, -lean * camera.turnCos * size, (1 - lean * camera.turnSin * camera.sin) * size, 0, 0);
  putPicture(ctx, look);
  ctx.restore();
};

// All of them go first to a layer, so that where two meet it is not darker
const putShadows = (plants, time) => {
  const res = dpr / 2;
  const width = Math.ceil(viewW * res), height = Math.ceil(viewH * res);
  if (shadowLayer.width !== width || shadowLayer.height !== height) {
    shadowLayer.width = width;
    shadowLayer.height = height;
  }
  const c = shadowCtx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, width, height);
  const [sx, sy] = daytime.shadow;
  const { sin, turnSin, turnCos } = camera;
  const long = Math.max(0.05, sx * sx + sy * sy);
  const alongX = (turnCos * sx - turnSin * sy) / long;
  const alongY = (turnSin * sx + turnCos * sy) / (long * sin);
  for (const p of plants) {
    const { shadow } = pictures.get(p);
    if (shadow.drawn < 0) continue;
    const [x, y] = project(p.x, p.y, 0);
    const sway = swayOf(p, time);
    const size = camera.scale / shadow.scale;
    c.setTransform(res, 0, 0, res, x * res, y * res);
    c.transform(
      1 + turnCos * alongX * sway, turnSin * sin * alongX * sway,
      turnCos * alongY * sway, 1 + turnSin * sin * alongY * sway, 0, 0,
    );
    c.scale(size, size);
    putPicture(c, shadow);
  }
  ctx.globalAlpha = 0.34 * daytime.shadowDark;
  ctx.drawImage(shadowLayer, 0, 0, viewW, viewH);
  ctx.globalAlpha = 1;
};
