// The place where the car is shown: light, floor, camera, and the car itself, put
// together from the Bins of the other files.

const canvas3d = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: devicePixelRatio < 2, powerPreference: "high-performance" });
renderer.toneMapping = THREE.NeutralToneMapping;
// Asking for errors makes the page wait for each shader. true: to see them while editing one
renderer.debug.checkShaderErrors = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// The shadow is painted again only when something of the car moves, not the camera
renderer.shadowMap.autoUpdate = false;
let shadowOld = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
camera.position.set(4.6, 1.7, 5.2);
const controls = new THREE.OrbitControls(camera, canvas3d);
controls.target.set(0, 0.55, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.35;
controls.maxDistance = 11;
controls.maxPolarAngle = Math.PI / 2 - 0.015;
controls.panSpeed = 0.5;
controls.rotateSpeed = 0.9;
controls.autoRotateSpeed = 1.8;

/* ---------- Places ---------- */

// lights: soft boxes that the paint reflects: [x, y, z, width, height, color, power]
const PLACES = {
  studio: {
    dome: 0.4,
    sky: ["#f4f5f6", "#d3d6d9", "#b4b8bc"], floor: 0x9b9ea1, mark: 0x55595e, rough: 0.55, mirror: 0.35, sun: [2.2, 5, 3, 0xffffff, 1.15], exposure: 0.84, ao: 0.62, env: 0.8,
    lights: [[0, 6, 0, 9, 2.4, "#ffffff", 9], [0, 4.6, 5.4, 9, 0.7, "#ffffff", 8], [0, 4.6, -5.4, 9, 0.7, "#ffffff", 7], [7, 2.6, 0, 3, 1.6, "#fff6ea", 4], [-7, 2.6, 0, 3, 1.6, "#eaf3ff", 4]],
    dark: [[0, 0.4, 0]],
  },
  night: {
    sky: ["#05060c", "#10131f", "#0a0c13"], floor: 0x14161c, mark: 0x9fb0d8, rough: 0.34, mirror: 0.6, sun: [-2, 6, 2, 0xa9c2ff, 0.7], exposure: 1.1, ao: 0.8, env: 0.9,
    lights: [[0, 5.5, 0, 8, 0.35, "#ffffff", 22], [0, 5.2, 2.6, 8, 0.25, "#cfe0ff", 16], [0, 5.2, -2.6, 8, 0.25, "#cfe0ff", 16], [6, 2.2, 5, 4, 0.5, "#ff2f7e", 14], [-6, 2, 5, 4, 0.5, "#25c8ff", 12], [5, 2.6, -6, 5, 0.6, "#ff9a3c", 10], [-6, 1.8, -5, 4, 0.5, "#8d5bff", 12]],
  },
  sunset: {
    sky: ["#4a5f96", "#f3a677", "#6c5560"], floor: 0x5c5250, mark: 0xd8c4b0, rough: 0.72, mirror: 0.2, sun: [-5, 2.4, 4, 0xffb27a, 3.6], exposure: 0.95, ao: 0.7, env: 1,
    lights: [[-9, 1.8, 6, 5, 3, "#ffbe85", 14], [0, 8, 0, 12, 6, "#8fa5dc", 1.6], [8, 2, -4, 6, 2, "#8d7fae", 1.5]],
  },
};

const pmrem = new THREE.PMREMGenerator(renderer);
const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
  uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } },
  vertexShader: "varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 a, b, c; varying vec3 p;
    void main() {
      float y = normalize(p).y;
      vec3 k = y > 0. ? mix(b, a, pow(clamp(y * 1.6, 0., 1.), .7)) : b;
      gl_FragColor = vec4(k, 1.);
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), skyMaterial);
scene.add(sky);

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 0.5, far: 16 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 5;
scene.add(sun, sun.target);

// Floor with the reflection of the car: the car is painted upside down in another
// image, and the floor shows it, more blurred when it is far from the ground
const mirrorTarget = new THREE.WebGLRenderTarget(4, 4, { colorSpace: THREE.SRGBColorSpace, internalFormat: "RGBA8" });
// With this three.js uses for the reflection the same shaders of the screen (with
// tone mapping and sRGB), in place of making a second copy of all of them. The
// shader of the floor turns the colors back.
mirrorTarget.isXRRenderTarget = true;
const floorUniforms = { uMirror: { value: mirrorTarget.texture }, uScreen: { value: new THREE.Vector2(1, 1) }, uPower: { value: 0.4 }, uExposure: { value: 1 },
  // the road that passes: [metres, to the side, how much it is seen, blur], and its lines
  uRoad: { value: new THREE.Vector4() }, uMark: { value: new THREE.Color() } };
const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff });
floorMaterial.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, floorUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vFloor;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloor = position.xz;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>
      varying vec2 vFloor;
      uniform vec4 uRoad;
      uniform vec3 uMark;
      // it repeats each 240 squares, like the metres of the road
      float dot2(vec2 p) { p = fract(vec2(mod(p.x, 240.), p.y) * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      float grain(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(dot2(i), dot2(i + vec2(1., 0.)), f.x), mix(dot2(i + vec2(0., 1.)), dot2(i + 1.), f.x), f.y);
      }`)
    .replace("#include <color_fragment>", `#include <color_fragment>
      vec2 dots = fwidth(vFloor);
      if (uRoad.z > 0.) {
        vec2 p = vFloor + uRoad.xy;
        // the lines of the lanes, softer when they pass fast
        float line = 1. - smoothstep(.05, .06 + dots.y, abs(mod(p.y, 3.8) - 1.9));
        float dash = 1. - smoothstep(1. - uRoad.w, 1.02 + uRoad.w + dots.x, abs(fract(p.x / 4.) - .5) * 4.);
        // and the asphalt, long in the direction of the car
        float asphalt = grain(vec2(p.x * 2., p.y * 11.)) * .6 + grain(vec2(p.x, p.y * 3.)) * .4 - .5;
        diffuseColor.rgb *= 1. + asphalt * .42 * uRoad.z * clamp(1.4 - dots.y * 9., 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, uMark, line * dash * uRoad.z * .85 * clamp(.12 / dots.y, 0., 1.));
      }`)
    .replace("#include <common>", "#include <common>\nuniform sampler2D uMirror; uniform vec2 uScreen; uniform float uPower, uExposure;\nvec4 look(vec2 at, float i) { float t = i * 2.4; float r = sqrt(i + .5) * .0016; return texture2D(uMirror, at + vec2(cos(t) * r, sin(t) * r * 1.6)); }")
    .replace("#include <opaque_fragment>", `
      vec2 at = gl_FragCoord.xy / uScreen;
      vec4 seen = vec4(0.);
      // most of the floor reflects nothing: five looks are enough to know it
      for (int i = 11; i < 16; i++) seen += look(at, float(i));
      if (seen.a > 0.) for (int i = 0; i < 11; i++) seen += look(at, float(i));
      seen /= 16.;
      seen.rgb = pow(seen.rgb / max(seen.a, .001), vec3(2.2)) / uExposure;
      float graze = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.2);
      outgoingLight = mix(outgoingLight, seen.rgb, seen.a * uPower * (.12 + .88 * graze));
      #include <opaque_fragment>`);
};
const floor = new THREE.Mesh(new THREE.CircleGeometry(38, 64).rotateX(-Math.PI / 2), floorMaterial);
floor.receiveShadow = true;
scene.add(floor);

const softBox = (draw) => {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  draw(canvas.getContext("2d"));
  return new THREE.CanvasTexture(canvas);
};
const shade = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, depthWrite: false, toneMapped: false,
    alphaMap: softBox((g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 512, 256);
      g.filter = "blur(22px)";
      g.fillStyle = "#fff";
      g.beginPath();
      g.roundRect(62, 58, 388, 140, 40);
      g.fill();
    }),
  }),
);
shade.position.y = 0.004;
shade.renderOrder = 1;
scene.add(shade);

const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    map: softBox((g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 512, 256);
      g.filter = "blur(24px)";
      g.lineWidth = 30;
      g.strokeStyle = "#fff";
      g.beginPath();
      g.roundRect(128, 88, 256, 80, 30);
      g.stroke();
      g.stroke();
    }),
  }),
);
glow.position.y = 0.008;
glow.renderOrder = 2;
glow.visible = false;
scene.add(glow);
const neonLights = [1, -1].map((s) => {
  const l = new THREE.PointLight(0xffffff, 0, 2.6, 1.6);
  l.position.set(0, 0.1, s * 1.15);
  scene.add(l);
  return l;
});
const cabinLight = new THREE.PointLight(0xffffff, 0, 1.7, 1.6);
scene.add(cabinLight);

const beams = [1, -1].map((s) => {
  const l = new THREE.SpotLight(0xffffff, 0, 14, 0.42, 0.75, 1.3);
  l.target.position.set(8, 0, s * 0.7);
  scene.add(l, l.target);
  return l;
});
const flareTexture = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  f.addColorStop(0, "rgba(255,255,255,1)");
  f.addColorStop(0.12, "rgba(255,255,255,.5)");
  f.addColorStop(0.4, "rgba(255,255,255,.09)");
  f.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();

let place = "";
const setPlace = (id) => {
  if (place === id) return;
  place = id;
  const p = PLACES[id];
  const [a, b, c] = p.sky;
  for (const [k, v] of Object.entries({ a, b, c })) skyMaterial.uniforms[k].value.set(v);
  scene.fog = new THREE.Fog(b, 9, 30);
  floorMaterial.color.set(p.floor);
  floorUniforms.uMark.value.set(p.mark);
  floorMaterial.roughness = p.rough;
  sun.position.set(...p.sun.slice(0, 3)).normalize().multiplyScalar(8);
  sun.color.set(p.sun[3]);
  sun.intensity = p.sun[4];
  renderer.toneMappingExposure = floorUniforms.uExposure.value = p.exposure;
  shadowOld = true;
  shade.material.opacity = p.ao;

  // the room that the paint reflects
  const room = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), skyMaterial.clone());
  dome.material.toneMapped = false;
  // a studio is dark around the lights: that is what gives contrast to the paint
  for (const k of ["a", "b", "c"]) dome.material.uniforms[k].value.multiplyScalar(p.dome ?? 1);
  room.add(dome);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(19, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.floor).multiplyScalar(0.55) }));
  ground.position.y = -0.6;
  room.add(ground);
  for (const [x, y, z, w, h, color, power] of p.lights) {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const box = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    box.position.set(x, y, z);
    box.lookAt(0, 0.4, 0);
    room.add(box);
  }
  const old = scene.environment;
  scene.environment = pmrem.fromScene(room, 0.012, 0.1, 60).texture;
  scene.environmentIntensity = p.env;
  old?.dispose();
  wake();
};

/* ---------- The car ---------- */

const car = new THREE.Group(); // everything that goes up and down with the springs
const wheels = new THREE.Group();
const root = new THREE.Group();
root.add(car, wheels);
scene.add(root);

let shell = { key: "" };
let current = null; // { c, b, skin, info, groups }
const moving = {}; // how open each thing is now
const wanted = { doors: 0, hood: 0, trunk: 0, roof: 0, pops: 0, active: 0, steer: 0, lights: 0 };

const SHELL_KEYS = ["car", "front", "rear", "hood", "roof", "fenders", "trunkPart"];

const disposeAll = (group) => {
  group.traverse((o) => o.isMesh && o.geometry.dispose());
  group.clear();
};

// The last skins (each car has two: normal and widebody) and the last bodies. A skin
// remembers its cuts, so a new body only makes the ones that are different
const skins = [];
const shells = [];
const recent = (list, key, max, make) => {
  let found = list.find((s) => s.key === key);
  if (found) list.splice(list.indexOf(found), 1);
  else found = { key, ...make() };
  list.unshift(found);
  list.length = Math.min(list.length, max);
  return found;
};
const skinOf = (c, b) => recent(skins, b.car + (b.fenders === "wide"), 3, () => ({ skin: new Skin(c, { wide: b.fenders === "wide" ? 0.045 : 0 }), pieces: {} }));

const shellOf = (c, b, deadline = Infinity) => {
  const { skin, pieces } = skinOf(c, b);
  return recent(shells, SHELL_KEYS.map((k) => b[k]).join(), 32, () => {
    // too many points of old cuts
    if (skin.v.length > skin.clean * 5) skin.reset();
    skin.deadline = deadline;
    try {
      const bins = new Bins();
      return { skin, pieces, bins, info: buildPanels(skin, c, b, bins) };
    } finally {
      skin.deadline = Infinity;
    }
  });
};

// The other pieces. Each one remembers what it read from the options and from the body,
// and it is made again only when that changes. The bodies of a skin share them
const PIECES = {
  floor: buildFloor, parts: buildParts, addons: buildAddons, lamps: buildLamps, cabin: buildInterior, engine: buildEngine,
  neon: (skin, c, b, info, bins) => {
    if (b.neon === "off") return;
    const y = 0.15;
    const x = [skin.xF - skin.archF - 0.08, skin.xR + skin.archR + 0.08];
    for (const s of [-1, 1]) bins.add("body", "neon", bar([x[0], y, s * 0.62], [x[1], y, s * 0.62], 0.009, 8));
    for (const [xx, w] of [[skin.toX(0.4), 0.5], [skin.toX(c.L - 0.35), 0.5]]) bins.add("body", "neon", bar([xx, y + 0.02, -w], [xx, y + 0.02, w], 0.009, 8));
  },
};
const pieceOf = (name, { skin, pieces }, b, info) => {
  const list = (pieces[name] ??= []);
  // the hinges that are there before this piece
  const own = { ...info.hinges };
  const text = (k) => JSON.stringify(k === "hinges" ? own : info[k]);
  const old = list.find((p) => Object.keys(p.read).every((k) => p.read[k] === b[k]) && Object.keys(p.body).every((k) => p.body[k] === text(k)));
  if (old) {
    if (old !== list[0]) list.unshift(...list.splice(list.indexOf(old), 1));
    Object.assign(info.hinges, old.hinges);
    return old.bins;
  }
  const read = {};
  const body = {};
  const bins = new Bins();
  PIECES[name](
    skin, CARS[b.car],
    new Proxy(b, { get: (all, k) => (read[k] = all[k]) }),
    new Proxy(info, { get: (all, k) => { body[k] ??= text(k); return all[k]; } }),
    bins,
  );
  const hinges = Object.fromEntries(Object.entries(info.hinges).filter(([k]) => !own[k]));
  bins.pack();
  list.unshift({ read, body, bins, hinges });
  list.length = Math.min(list.length, 6);
  return bins;
};

// Makes a body before it is chosen, a bit each time: ms is the time that it has.
// true when it is ready
const prepareCar = (c, b, ms) => {
  const deadline = performance.now() + ms;
  try {
    const body = shellOf(c, b, deadline);
    const info = { ...body.info, hinges: { ...body.info.hinges } };
    for (const name of Object.keys(PIECES)) {
      if (performance.now() > deadline) return false;
      pieceOf(name, body, b, info);
    }
    return true;
  } catch (e) {
    if (e !== PAUSE) throw e;
    return false;
  }
};

// Geometries by group and material. The ones with the same soups stay in the
// memory of the graphics card
let geometries = new Map();

const NO_SHADOW = new Set(["glass", "glassSide", "lens", "neon", "cabinLed", "sticker", "logos", "leaf", "tireText"]);
const OUTSIDE = new Set(["paint", "hood", "roof", "trunk", "kit", "part", "roofwing", "overfender", "tire", "tread"]);
// The back of the metal and the small things: the reflection goes without them
const BEHIND = new Set(["under", "headliner", "trim", "seam", "bolt", "lug", "disc", "caliper", "darkSteel", "tireText", "rubber", "sticker", "logos", "leaf", "housing", "bulb"]);
const meshOf = (name, geometry) => {
  if (!mats[name]) console.warn("No material", name);
  const mesh = new THREE.Mesh(geometry, mats[name] ?? mats.black);
  mesh.castShadow = mesh.receiveShadow = !NO_SHADOW.has(name);
  if (name === "glass" || name === "glassSide" || name === "roofGlass") mesh.renderOrder = 5;
  if (name === "lens") mesh.renderOrder = 4;
  // the outside first: what is behind it does not need to be painted
  if (OUTSIDE.has(name)) mesh.renderOrder = -2;
  return mesh;
};

// Things that the reflection of the floor does not need
const INSIDE = 1;
camera.layers.enable(INSIDE);

const buildCar = (c, b) => {
  busyFrames();
  shell = shellOf(c, b);
  const { skin } = shell;
  const info = { ...shell.info, hinges: { ...shell.info.hinges } };
  // [group, material, place] → its soups. place: INSIDE for the cabin and the engine
  const all = new Map();
  const take = (bins, place = 0) => {
    const add = (group, name, soup) => {
      if (!soup.i.length) return;
      const key = `${group}|${name}|${place}`;
      if (!all.has(key)) all.set(key, []);
      all.get(key).push(soup);
    };
    for (const [group, list] of Object.entries(bins.groups)) for (const [name, soup] of Object.entries(list)) add(group, name, soup);
    for (const one of bins.list) add(...one);
  };
  take(shell.bins);
  for (const name of Object.keys(PIECES)) take(pieceOf(name, shell, b, info), name === "cabin" || name === "engine" ? INSIDE : 0);

  car.clear();
  const groups = {};
  const next = new Map();
  for (const [key, soups] of all) {
    const [group, name, place] = key.split("|");
    if (!groups[group]) {
      const hinge = info.hinges[group];
      const g = (groups[group] = new THREE.Group());
      if (hinge) g.position.set(...hinge.at);
      g.userData = { hinge, rest: g.position.clone() };
    }
    const old = geometries.get(key);
    const same = old && old.soups.length === soups.length && old.soups.every((s, i) => s === soups[i]);
    next.set(key, same ? old : { soups, geometry: geometryOf(soups) });
    const mesh = meshOf(name, next.get(key).geometry);
    mesh.layers.set(+place || BEHIND.has(name) ? INSIDE : 0);
    if (+place) mesh.renderOrder = -1;
    const at = info.hinges[group]?.at;
    if (at) mesh.position.set(-at[0], -at[1], -at[2]);
    groups[group].add(mesh);
  }
  for (const [key, old] of geometries) if (next.get(key) !== old) old.geometry.dispose();
  geometries = next;
  for (const [name, g] of Object.entries(groups)) {
    const parent = g.userData.hinge?.group;
    if (parent && groups[parent]) {
      const at = groups[parent].userData.hinge.at;
      g.position.sub(V(...at));
      g.userData.rest.copy(g.position);
      groups[parent].add(g);
    } else car.add(g);
    if (name === "body") g.userData.rest.set(0, 0, 0);
  }

  // glow of the lamps
  current = { c, b, skin, info, groups, flares: [] };
  const flare = (at, color, size, group = car) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTexture, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    s.position.copy(at);
    s.scale.setScalar(size);
    s.renderOrder = 9;
    group.add(s);
    current.flares.push(s);
  };
  const headAt = [];
  for (const l of info.lamps) {
    for (const side of [1, -1]) {
      const at = l.at?.clone().multiply(V(1, 1, side));
      if (l.kind === "head") { flare(at.addScaledVector(V(l.n.x, l.n.y, l.n.z * side), 0.03), b.headColor, 0.62); headAt.push(at); }
      if (l.kind === "tail") flare(at.addScaledVector(V(l.n.x, l.n.y, l.n.z * side), 0.03), 0xff1a10, 0.42);
    }
  }
  for (const p of info.pops) for (const side of [1, -1]) {
    const x = skin.toX(p.d - p.l / 2);
    const at = V(x + 0.05, skin.heightAt(x, p.z) + 0.1, side * p.z);
    flare(at, b.headColor, 0.62);
    headAt.push(at);
  }
  // the flames of the exhaust: hidden until somebody asks for them
  const pipes = ((skin.ends ??= {})[b.exits + b.tip] ??= (() => {
    const ends = [];
    buildExhaust(skin, c, b, new Bins(), ends);
    return ends;
  })());
  current.flames = pipes.map((place) => {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    g.matrix.copy(place);
    const inside = new THREE.Group();
    for (const [geo, name] of flameShape()) inside.add(new THREE.Mesh(geo, mats[name]));
    const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    inside.add(light);
    light.position.x = -0.1;
    g.add(inside);
    g.visible = false;
    car.add(g);
    return g;
  });
  current.headAt = headAt.length ? headAt[0] : V(skin.toX(0.1), 0.6, 0.6);

  buildWheels();
  paintCar();
  shade.scale.set(c.L * 1.3, 1, c.W * 1.75);
  glow.scale.set(c.L * 2, 1, c.W * 3);
  settle();
  wake();
};

const buildWheels = () => {
  const { c, b, skin } = current;
  disposeAll(wheels);
  const inches = (c.rimInches ?? 16) + +b.rimSize;
  const R = c.tire + Math.max(0, +b.rimSize - 2) * 0.004;
  current.wheelR = R;
  const kinds = {};
  current.wheels = [];
  current.stars = [];
  for (const rear of [false, true]) {
    const x = rear ? skin.xR : skin.xF;
    const arch = rear ? skin.archR : skin.archF;
    const width = (c.tw + (rear ? c.twR ?? 0 : 0)) + b.offset * 0.012 + (b.fenders === "stock" ? 0 : 0.03);
    const key = width.toFixed(3);
    const bins = (kinds[key] ??= wheelBins({ style: b.rim, inches, R, width, tire: b.tire, dish: b.dish * 0.016, brakes: b.brakes, lugs: b.lugs, spinner: b.spinner }));
    const zBody = skin.wallAt(skin.sOf(x), skin.R + arch + 0.02).at.z;
    const zFace = zBody - 0.03 + b.offset * 0.014 + (b.fenders === "bolt" ? 0.045 : 0);
    for (const s of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, R, s * (zFace - width / 2));
      const spin = new THREE.Group();
      const still = new THREE.Group();
      kinds[key].cache ??= Object.fromEntries(["w", "b", "s"].map((g) => [g, Object.fromEntries(Object.entries(bins.groups[g] ?? {}).map(([m, soup]) => [m, soup.geometry()]))]));
      const star = new THREE.Group();
      spin.add(star);
      current.stars.push(star);
      for (const [g, into] of [["w", spin], ["b", still], ["s", star]]) {
        for (const [m, geo] of Object.entries(kinds[key].cache[g])) {
          const mesh = new THREE.Mesh(geo, mats[m]);
          mesh.castShadow = m !== "tireText";
          mesh.receiveShadow = true;
          if (BEHIND.has(m)) mesh.layers.set(INSIDE);
          if (OUTSIDE.has(m)) mesh.renderOrder = -2;
          into.add(mesh);
        }
      }
      if (s < 0) spin.rotation.y = still.rotation.y = Math.PI;
      if (s < 0) still.rotation.z = Math.PI;
      if (rear) still.rotation.z += s < 0 ? 0 : 0;
      else still.rotation.z += Math.PI;
      pivot.add(spin, still);
      pivot.userData = { rear, s };
      wheels.add(pivot);
      current.wheels.push(pivot);
    }
  }
};

let bannerNow = "";
// Colors: they do not need to build anything again
const paintCar = () => {
  if (!current) return;
  shadowOld = true;
  const { c, b, info } = current;
  paintShared.uL.value = c.L;
  paintLivery(c, b);
  setPaint(mats.paint, b.color, b.finish);
  for (const k of ["hood", "roof", "trunk"]) setPaint(mats[k], b.color, b.finish, b[k + "Skin"]);
  setPaint(mats.kit, b.color, b.finish, b.kitSkin);
  setPaint(mats.wing, b.color, b.finish, b.wingSkin);
  setPaint(mats.mirror, b.color, b.finish, b.mirrorSkin);
  setPaint(mats.handle, b.color, b.finish, b.handleSkin);
  setPaint(mats.roofwing, b.color, b.finish, b.roofWingSkin);
  setPaint(mats.overfender, b.color, b.finish, b.kitSkin);
  setPaint(mats.part, b.color, b.finish);
  setPaint(mats.carbon, "#111", "gloss", "carbon");

  const tint = [0.34, 0.6, 0.82, 0.95][b.tint];
  mats.glass.opacity = [0.3, 0.38, 0.5, 0.62][b.tint];
  mats.glassSide.opacity = tint;

  const rim = RIM_COLORS[b.rimColor] ?? RIM_COLORS.silver;
  mats.rim.color.set(b.rimColor === "body" ? b.color : rim[0]);
  mats.rim.roughness = rim[1];
  mats.rim.metalness = rim[2];
  mats.caliper.color.set(b.caliper);
  mats.tireText.map = tireText(TIRES[b.tire]?.text ?? "#2b2d2f");
  mats.tireText.opacity = 1;
  mats.tireLine.color.set(TIRES[b.tire]?.color ?? 0xf0efe9);

  mats.seat2.color.set(b.seatColor);
  mats.seat2.map = FABRICS[b.fabric] ?? FABRICS.plain;
  mats.lug.color.set(b.lugColor);
  mats.belts.color.set(b.beltColor);
  mats.cage.color.set(b.cageColor);
  mats.engineTop.color.set(b.engineColor);
  mats.strut.color.set(b.engineColor);

  // lamps
  const smoked = b.tails === "smoked";
  const clear = b.tails === "clear";
  mats.lensRed.color.set(clear ? 0xd5d8da : smoked ? 0x2a0506 : 0x960a10);
  for (const m of SEQUENCE) m.color.copy(mats.lensRed.color);
  mats.lensAmber.color.set(clear ? 0xe5e2dc : smoked ? 0x3a2008 : 0xe8720c);
  // the patterns of the grille, and of the intakes under it
  const kit = KITS_F[b.front];
  const kindOf = (list) => list?.find(hasPattern)?.m ?? "mesh";
  for (const [m, first] of [[mats.grille, kindOf(c.grille)], [mats.intake, kindOf(kit?.low ? kit.low(c) : c.low)]]) {
    const kind = b.grille === "stock" ? first : b.grille;
    m.map = GRILLES[kind];
    [m.roughness, m.metalness] = { bright: [0.2, 0.9], plain: [0.25, 0], slats: [0.4, 0.4], bars: [0.4, 0.4] }[kind] ?? [0.6, 0.3];
  }
  const fire = FLAMES[b.flame] ?? FLAMES.orange;
  mats.flame.color.set(fire[0]);
  mats.flameCore.color.set(fire[1]);
  for (const f of current.flames) f.children[0].children[2].material.color.set(fire[0]);
  mats.lens.opacity = b.headTint === "yellow" ? 0.5 : b.headTint === "smoked" ? 0.55 : 0.16;
  mats.lens.color.set(b.headTint === "yellow" ? 0xffd21c : b.headTint === "smoked" ? 0x0a0a0c : 0xffffff);
  mats.housing.color.set(b.headType === "stock" ? 0x8f9498 : 0x1c1d20);
  mats.halo.emissive.set(b.drlColor);
  mats.strip.emissive.set(b.drlColor);
  mats.bulb.emissive.set(b.headColor);
  mats.fogbulb.emissive.set(b.fogColor);
  const neon = b.neon === "off" ? null : b.neonColor;
  glow.visible = !!neon;
  if (neon) {
    mats.neon.color.set(neon).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(2);
    glow.material.color.set(neon).multiplyScalar(place === "studio" ? 0.5 : 1.05);
  }
  for (const l of neonLights) {
    l.color.set(neon ?? 0xffffff);
    l.intensity = neon ? 1.6 : 0;
  }
  const cabin = b.cabin === "none" ? null : b.cabin;
  mats.cabinLed.color.set(cabin ?? 0x333333).multiplyScalar(cabin ? 2 : 1);
  cabinLight.color.set(cabin ?? 0xffffff);
  cabinLight.intensity = cabin ? 0.9 : 0;
  cabinLight.position.set(info.xHead - 0.2, 0.62, 0);

  const plate = c.group === "jdm" ? "jdm" : c.group;
  mats.plate.map = plateTexture(plate, b.plate);
  const banner = b.banner + b.bannerColor;
  if (b.banner && banner !== bannerNow) {
    bannerNow = banner;
    mats.sticker.map.dispose();
    mats.sticker.map = drawn(1024, 128, (g) => {
      g.fillStyle = b.bannerColor;
      g.fillRect(0, 0, 1024, 128);
      g.fillStyle = new THREE.Color(b.bannerColor).getHSL({}).l > 0.6 ? "#111" : "#fff";
      g.font = 'italic 900 84px "Arial Black", "Yu Gothic", "Hiragino Sans", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(b.banner, 512, 68, 960);
    });
  }
  applyLights();
  wake();
};

const plates = {};
const plateTexture = (kind, text) =>
  (plates[kind + text] ??= drawn(kind === "euro" ? 1024 : 512, kind === "euro" ? 216 : 256, (g, w, h) => {
    g.fillStyle = kind === "usa" ? "#fdfdfb" : "#fff";
    g.fillRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const font = (px, weight = 700) => `${weight} ${px}px "Bahnschrift", "Yu Gothic", "Hiragino Sans", "Arial Narrow", Arial, sans-serif`;
    if (kind === "jdm") {
      g.fillStyle = "#0b5a3c";
      g.font = font(62);
      g.fillText("群馬 330", w / 2, 50);
      g.font = font(56);
      g.fillText("あ", 46, 165);
      g.font = font(150);
      g.fillText(text, w / 2 + 34, 172, 390);
    } else if (kind === "euro") {
      g.fillStyle = "#1741a6";
      g.fillRect(0, 0, 90, h);
      g.fillStyle = "#111";
      g.font = font(170);
      g.fillText(text, w / 2 + 40, h / 2 + 10, 800);
    } else {
      g.fillStyle = "#1b3f86";
      g.fillRect(0, 0, w, 52);
      g.fillStyle = "#fff";
      g.font = font(34);
      g.fillText("SINGLE APPS", w / 2, 28);
      g.fillStyle = "#1b3f86";
      g.font = font(140);
      g.fillText(text, w / 2, 160, 440);
    }
  }));

const SEQUENCE = ["R0", "R1", "R2", "L0", "L1", "L2"].map((k) => mats["seq" + k]);
// seconds of the turn lamps and of the flames that are left
let blink = 0;
let fire = 0;
const blinkFor = (s) => { blink = s; wake(); };
// how fast the spinners turn, in radians for each second. They stop slowly
let whirl = 0;
const WHIRL = 15;
const turnStars = () => { whirl = WHIRL; wake(); };
const fireExhaust = () => { fire = 1.7; wake(); };

const applyLights = () => {
  if (!current) return;
  const { b, flares, headAt, info, c } = current;
  const k = moving.lights ?? 0;
  const day = place === "studio" ? 0.5 : 1;
  mats.bulb.emissiveIntensity = k * 5;
  mats.halo.emissiveIntensity = Math.max(k, b.drl !== "none" ? 0.8 : 0) * 3;
  mats.strip.emissiveIntensity = 3.2;
  mats.fogbulb.emissiveIntensity = b.fogs ? k * 4 : 0;
  // the car slows down
  const stop = clamp(-road.push / 3);
  mats.lensRed.emissiveIntensity = Math.max(k, stop * 1.7) * (b.tails === "smoked" ? 1.1 : 1.6);
  mats.lensDark.emissiveIntensity = Math.max(k, stop * 1.7) * 0.8;
  // turning: the lamps of that side fill from the middle to the outside, in amber
  const turn = blink > 0 ? (blink % 0.9) / 0.9 : -1;
  SEQUENCE.forEach((m, i) => {
    const on = turn >= 0 && i > 2;
    m.emissive.set(on ? 0xff5a00 : 0xff1208);
    m.emissiveIntensity = on ? (1 - turn > (i - 3) * 0.24 + 0.08 && turn > 0.12 ? 1.7 : 0) : mats.lensRed.emissiveIntensity;
  });
  mats.gauges.color.setScalar(0.35 + k * 0.9);
  mats.screen.color.set(k > 0.5 ? 0x5fb4e0 : 0x1c262c);
  const popsUp = !info.pops.length || (moving.popR ?? moving.pops ?? 0) > 0.3;
  for (const f of flares) f.material.opacity = k * day * (popsUp || f.material.color.g < 0.2 ? 0.75 : 0);
  beams.forEach((l, i) => {
    const s = i ? -1 : 1;
    l.position.set(headAt.x + 0.02, headAt.y - (current.dropNow ?? 0), headAt.z * s);
    l.color.set(b.headColor);
    l.intensity = popsUp ? k * (place === "studio" ? 5 : 26) : 0;
  });
};

// Height over the wheels
const settle = () => {
  if (!current) return;
  const { c, b } = current;
  const down = b.drop * 0.01;
  current.dropWant = down - (current.wheelR - c.tire);
};

/* ---------- Movement ---------- */

const flags = { spin: false, drive: false };

/* ---------- Driving without leaving its place ---------- */

// The car stays in the middle and the road passes under it
//   speed in metres for each second, push: how much it changes, turn: of the wheels
const road = { speed: 0, push: 0, turn: 0, time: 0 };
const CRUISE = 9;
const driveCar = (on) => {
  flags.drive = on;
  if (on && current.b.flame !== "none") fireExhaust();
  wake();
};
const parkCar = () => {
  flags.drive = false;
  Object.assign(road, { speed: 0, push: 0, time: 0 });
  floorUniforms.uRoad.value.set(0, 0, 0, 0);
};
const roll = (dt) => {
  if (!dt || (!flags.drive && !road.speed && !road.push)) return;
  const old = road.speed;
  // it goes out strong and arrives softly to its speed
  const want = flags.drive ? 4 * Math.min(1, (CRUISE - old) / 2.5 + 0.03) : -5.5 * Math.min(1, old / 1.5 + 0.12);
  road.speed = clamp(old + want * dt, 0, CRUISE);
  road.push = mix((road.speed - old) / dt, road.push, Math.exp(-dt * 6));
  if (!flags.drive && !road.speed && Math.abs(road.push) < 0.03) {
    road.push = 0;
    // the spinners go on when the car stops
    if (current.b.spinner !== "none") turnStars();
  }
  const k = road.speed / CRUISE;
  road.time += dt * k;
  // with few frames a wheel would look like it goes back
  road.turn = (road.turn + Math.min(0.5, (road.speed * dt) / current.wheelR)) % (Math.PI * 2);
  const u = floorUniforms.uRoad.value;
  u.set((u.x + road.speed * dt) % 240, 0.35 * (1 - Math.cos(road.time * 0.55)), ease(0, 0.3, k), 0.35 * k);
  applyLights();
  wake(50);
};
// The padlock: the camera stays where it is
let locked = false;
const setLock = (on) => {
  locked = on;
  controls.enabled = !on;
  if (on) turnTo.active = false;
  turning.side = turning.up = 0;
};
const turnTo = { active: false };
// how much time is left to paint, in ms. In time and not in frames: a slow computer
// has to rest at the same moment as a quick one
let awake = 1000;
const wake = (ms = 500) => { awake = Math.max(awake, ms); };
// The soft stop ends with moves that nobody can see: they do not count
const seen = new THREE.Vector3();
controls.addEventListener("change", () => {
  if (camera.position.distanceTo(seen) > camera.position.distanceTo(controls.target) * 0.0012) wake(60);
});
controls.addEventListener("start", () => { turnTo.active = false; });

const near = (now, want, dt, speed = 5) => {
  const next = now + (want - now) * (1 - Math.exp(-dt * speed));
  return Math.abs(next - want) < 0.0006 ? want : next;
};

// How the doors open: turn, and around what: [Euler, place from the front edge].
// side: 1 right, -1 left. Nothing: to the side, like always
const DOORS = {
  scissor: (h, k, side) => [new THREE.Euler(side * k * 0.22, 0, k * -1.15)],
  butterfly: (h, k, side) => [new THREE.Euler(side * k * 0.62, side * k * 0.42, k * -0.95)],
  gull: (h, k, side) => [new THREE.Euler(-side * k * 1.5, 0, 0), V(-h.long / 2, h.top[0], side * h.top[1])],
  suicide: (h, k, side) => (h.last ? [new THREE.Euler(0, -side * k * 1.08, 0), V(-h.long, 0, 0)] : null),
};

const step = (dt) => {
  if (!current) return;
  const { b, groups } = current;
  let busy = false;
  const go = (key, want, speed) => {
    const old = moving[key] ?? 0;
    const now = near(old, want, dt, speed);
    if (now !== old) busy = true;
    return (moving[key] = now);
  };
  for (const [name, g] of Object.entries(groups)) {
    const h = g.userData.hinge;
    if (!h) continue;
    const kind = name.startsWith("door") ? "doors" : name.startsWith("pop") ? "pops" : name === "slide" || name.startsWith("ttop") ? "roof" : name;
    const k = go(name, wanted[kind] ?? 0, kind === "pops" ? 7 : 4.2);
    g.position.copy(g.userData.rest);
    if (h.move) g.position.add(V(h.move[0] * ease(0.2, 1, k), h.move[1] * ease(0, 0.4, k), h.move[2] * k));
    const swing = kind === "doors" && DOORS[b.doorStyle]?.(h, k, name.endsWith("R") ? 1 : -1);
    if (swing) {
      const [turn, pivot] = swing;
      g.quaternion.setFromEuler(turn);
      // around another place that is not its front edge
      if (pivot) g.position.add(pivot).sub(pivot.clone().applyQuaternion(g.quaternion));
    } else g.quaternion.setFromAxisAngle(V(...h.axis), h.open * k);
  }
  const drop = go("drop", current.dropWant ?? 0, 4);
  current.dropNow = drop;
  roll(dt);
  // the springs: the bumps of the road, the nose up when it goes faster and down when it
  // slows, and a bit to the outside in the turns
  const k = road.speed / CRUISE;
  const t = road.time;
  car.position.y = -drop + k * (0.0035 * Math.sin(t * 9.1) + 0.0025 * Math.sin(t * 14.3 + 1));
  car.rotation.z = -b.rake * 0.0045 + road.push * 0.0032 + k * 0.0011 * Math.sin(t * 11.7 + 2);
  car.rotation.x = k * (0.006 * Math.sin(t * 0.55) + 0.0014 * Math.sin(t * 8.3));
  const steer = go("steer", wanted.steer, 5) + k * 0.09 * Math.sin(t * 0.55);
  for (const w of current.wheels) {
    const { rear, s } = w.userData;
    w.rotation.set((s * -b.camber * Math.PI) / 180, rear ? 0 : steer * 0.5, 0, "YXZ");
    w.children[0].rotation.z = -s * road.turn;
  }
  go("lights", wanted.lights, 9);
  if (blink > 0) {
    blink = Math.max(0, blink - dt);
    applyLights();
    wake(50);
  }
  if (b.spinner !== "none" && (whirl > 0 || flags.spin)) {
    whirl = Math.max(0, whirl - dt * 2.4);
    // while the car turns they do not stop
    const speed = Math.max(whirl, flags.spin ? 5 : 0);
    current.stars.forEach((s) => { s.rotation.z -= speed * dt; });
    wake(50);
  }
  if (fire > 0) {
    fire = Math.max(0, fire - dt);
    // three shots, each one shorter
    const shot = (1.7 - fire) % 0.52;
    const power = fire > 0 ? clamp(shot * 22) * (1 - ease(0.1, 0.34, shot)) * (0.65 + (fire / 1.7) * 0.5) : 0;
    current.flames.forEach((f) => {
      f.visible = power > 0.02;
      const shake = 0.8 + Math.random() * 0.4;
      f.children[0].scale.set(power * shake + 0.01, 0.6 + power * 0.5 * shake, 0.6 + power * 0.5 * shake);
      f.children[0].children[2].scale.setScalar(0.9);
    });
    wake(50);
  }
  if (busy) {
    shadowOld = true;
    applyLights();
    wake(50);
  }
  if (turnTo.active) {
    turnTo.t = Math.min(1, turnTo.t + dt / 1.05);
    const k = ease(0, 1, turnTo.t);
    controls.target.lerpVectors(turnTo.from, turnTo.to, k);
    // around the car, not through it
    const [r0, a0, y0] = turnTo.start;
    const [r1, a1, y1] = turnTo.end;
    const r = mix(r0, r1, k);
    const a = mix(a0, a1, k);
    camera.position.set(controls.target.x + Math.cos(a) * r, controls.target.y + mix(y0, y1, k), controls.target.z + Math.sin(a) * r);
    camera.fov = mix(turnTo.fov0, turnTo.fov, k);
    camera.updateProjectionMatrix();
    if (turnTo.t >= 1) turnTo.active = false;
    wake(50);
  }
};

// Views: [direction (0 = front, 90 = right side), height in degrees, distance, target]
const lookFrom = (degrees, up, distance, target = [0, 0.55, 0], quick = false, fov = 30) => {
  if (locked) return;
  const el = (up * Math.PI) / 180;
  let a = (degrees * Math.PI) / 180;
  const d = camera.position.clone().sub(controls.target);
  const now = Math.atan2(d.z, d.x);
  while (a - now > Math.PI) a -= Math.PI * 2;
  while (a - now < -Math.PI) a += Math.PI * 2;
  Object.assign(turnTo, {
    active: true, t: quick ? 1 : 0, fov0: camera.fov, fov, from: controls.target.clone(), to: V(...target),
    start: [Math.hypot(d.x, d.z), now, d.y], end: [Math.cos(el) * distance, a, Math.sin(el) * distance],
  });
  wake(quick ? 60 : 1200);
};

// Arrow keys: around the car while they are down, with a soft start and stop
const arrows = new Set();
const turning = { side: 0, up: 0 };
const turnWithKeys = (dt) => {
  const want = (plus, minus) => arrows.has(plus) - arrows.has(minus);
  turning.side = near(turning.side, want("ArrowRight", "ArrowLeft"), dt, 9);
  turning.up = near(turning.up, want("ArrowUp", "ArrowDown"), dt, 9);
  if (locked || (!turning.side && !turning.up)) return;
  turnTo.active = false;
  const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  // right: the car turns the same way as when it is dragged to the right
  from.theta -= turning.side * dt * 1.7;
  from.phi = clamp(from.phi - turning.up * dt * 1.1, 0.05, controls.maxPolarAngle);
  camera.position.setFromSpherical(from).add(controls.target);
  wake(50);
};

/* ---------- Painting the frames ---------- */

// With slow graphics there are fewer pixels while the picture moves, and at the end
// no reflection. When it stops, all of it comes back
const LEVELS = [0.7, 0.55, 0.42, 0.32];
const pace = { list: [], total: 0, level: 0, before: 0, done: false, skip: 0 };
let quality = LEVELS[0];
let sharp = true;
const measure = (ms) => {
  if (pace.done) return;
  // building something is slow in any computer: those frames say nothing
  if (pace.skip > 0) { pace.skip--; return forget(); }
  pace.list.push(ms);
  pace.total += ms;
  // some frames, or half a second in a very slow computer
  if (pace.list.length < (pace.total > 600 ? 5 : 14)) return;
  const middle = pace.list.sort((a, b) => a - b)[pace.list.length >> 1];
  forget();
  if (middle < 19.5) return;
  // fewer pixels did not help: they are not the problem
  if (pace.before && middle > pace.before * 0.93) {
    pace.level = 0;
    pace.done = true;
  } else {
    pace.before = middle;
    pace.level = Math.min(LEVELS.length - 1, pace.level + (middle > 60 ? 3 : 1));
    pace.done = pace.level === LEVELS.length - 1;
  }
  quality = LEVELS[pace.level];
  sharp = false;
  resize();
};
const forget = () => { pace.list = []; pace.total = 0; };
const busyFrames = (n = 6) => { pace.skip = Math.max(pace.skip, n); };
const newPace = () => {
  Object.assign(pace, { level: 0, before: 0, done: false });
  forget();
  quality = LEVELS[0];
  sharp = true;
};

const resize = () => {
  const { clientWidth: w, clientHeight: h } = canvas3d.parentElement;
  if (!w || !h) return;
  const ratio = Math.min(devicePixelRatio, w * h > 1.6e6 ? 1.5 : 2) * (sharp ? 1 : quality);
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // in a narrow screen it sees more above and below, for the car to fit from side to side
  camera.zoom = Math.min(1, camera.aspect / 1.32);
  camera.updateProjectionMatrix();
  mirrorTarget.setSize(Math.round((w * ratio) / 2), Math.round((h * ratio) / 2));
  floorUniforms.uScreen.value.set(w * ratio, h * ratio);
};
// A canvas is empty after changing its size: paint it in the same moment
let fitted = "";
const fit = () => {
  const { clientWidth: w, clientHeight: h } = canvas3d.parentElement;
  if (fitted === `${w} ${h}`) return;
  fitted = `${w} ${h}`;
  resize();
  if (current && !paused) paintFrame();
  wake();
};
new ResizeObserver(fit).observe(canvas3d.parentElement);

const paintFrame = () => {
  seen.copy(camera.position);
  floorUniforms.uPower.value = sharp || pace.level < LEVELS.length - 1 ? PLACES[place].mirror : 0;
  if (floorUniforms.uPower.value > 0) {
    // the car upside down
    const hidden = [floor, shade, glow, sky];
    for (const o of hidden) { o.userData.was = o.visible; o.visible = false; }
    root.scale.y = -1;
    camera.layers.disable(INSIDE);
    renderer.setRenderTarget(mirrorTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    camera.layers.enable(INSIDE);
    root.scale.y = 1;
    for (const o of hidden) o.visible = o.userData.was;
  }
  renderer.shadowMap.needsUpdate = shadowOld;
  shadowOld = false;
  renderer.render(scene, camera);
};

let lastFrame = performance.now();
let paused = true;
let rested = 0;
const loop = (now) => {
  requestAnimationFrame(loop);
  const ms = now - lastFrame;
  const dt = Math.min(0.1, ms / 1000);
  lastFrame = now;
  if (paused || document.hidden) return;
  step(dt);
  turnWithKeys(dt);
  controls.autoRotate = flags.spin && !turnTo.active;
  // the same softness with any number of frames for each second
  controls.dampingFactor = 1 - Math.exp(-dt * 11);
  if (locked) controls.autoRotate = false;
  else if (!turnTo.active) controls.update(dt);
  else camera.lookAt(controls.target);
  if (flags.spin && !locked) wake(50);
  if (awake <= 0) {
    forget();
    // a short wait, to not go and come back in the middle of a slow move
    rested += ms;
    if (sharp || rested < 160) return;
    sharp = true;
    resize();
    return paintFrame();
  }
  if (sharp && quality < 1) {
    sharp = false;
    resize();
  } else measure(ms);
  awake -= ms;
  rested = 0;
  paintFrame();
};
requestAnimationFrame(loop);

/* ---------- Small pictures of the parts for the buttons ---------- */

const thumbScene = new THREE.Scene();
const thumbCamera = new THREE.PerspectiveCamera(24, 4 / 3, 0.01, 60);
const thumbSun = new THREE.DirectionalLight(0xffffff, 2.4);
thumbSun.position.set(-2, 4, 3);
thumbScene.add(thumbSun);
// The same number of lights and the fog of the big scene, all off: like that it uses
// the shaders that are already made
thumbSun.castShadow = true;
thumbScene.add(new THREE.PointLight(0, 0), new THREE.PointLight(0, 0), new THREE.PointLight(0, 0), new THREE.SpotLight(0, 0), new THREE.SpotLight(0, 0));
thumbScene.fog = new THREE.Fog(0, 50, 60);

// bins → image, looking from a direction. It is painted in a corner of the main
// canvas and copied in the same instant. After them call paintFrame()
const pictureOf = (bins, from, { w = 160, h = 104, back = "#e6e4dd", zoom = 1, up = 0 } = {}) => {
  const group = new THREE.Group();
  const soups = Object.values(bins.groups).flatMap((g) => Object.entries(g));
  for (const [name, soup] of [...soups, ...(bins.list ?? []).map((one) => one.slice(1))]) {
    if (!soup.i.length) continue;
    const mesh = meshOf(name, soup.geometry());
    mesh.receiveShadow = false;
    group.add(mesh);
  }
  thumbScene.add(group);
  thumbScene.environment = scene.environment;
  thumbScene.background = new THREE.Color(back);
  const box = new THREE.Box3().setFromObject(group);
  const ball = box.getBoundingSphere(new THREE.Sphere());
  thumbCamera.aspect = w / h;
  thumbCamera.updateProjectionMatrix();
  const d = V(...from).normalize();
  thumbCamera.position.copy(ball.center).addScaledVector(d, (ball.radius / Math.sin((12 * Math.PI) / 180)) * 0.92 / zoom);
  thumbCamera.lookAt(ball.center.x, ball.center.y + up, ball.center.z);
  const ratio = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const [pw, ph] = [Math.min(w * 2, size.x * ratio), Math.min(h * 2, size.y * ratio)];
  const exposure = renderer.toneMappingExposure;
  renderer.toneMappingExposure = 1;
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, pw / ratio, ph / ratio);
  renderer.setScissor(0, 0, pw / ratio, ph / ratio);
  renderer.render(thumbScene, thumbCamera);
  const out = document.createElement("canvas");
  out.width = pw;
  out.height = ph;
  out.getContext("2d").drawImage(canvas3d, 0, canvas3d.height - ph, pw, ph, 0, 0, pw, ph);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, size.x, size.y);
  renderer.toneMappingExposure = exposure;
  thumbScene.remove(group);
  disposeAll(group);
  return out.toDataURL("image/webp", 0.85);
};

// The car from its right side, over white, for the poster. The pictures of
// pictures.js are made with this: after changing cars.js, run in the console
//   copy("const PICTURES = " + JSON.stringify(Object.fromEntries(Object.keys(CARS).map((id) => [id, pictureOfCar(id)])), null, 2) + ";")
const pictureOfCar = (id) => {
  const c = CARS[id];
  setPlace("studio");
  buildCar(c, stockOf(id));
  for (let i = 0; i < 40; i++) step(0.05);
  const [w, h] = [480, 176];
  const eye = new THREE.PerspectiveCamera(4.9, w / h, 1, 80);
  eye.layers.enable(INSIDE);
  eye.position.set(0, 1.3, 23.6);
  eye.lookAt(0, 0.64, 0);
  const hidden = [floor, sky, glow];
  for (const o of hidden) o.visible = false;
  scene.background = new THREE.Color(0xffffff);
  const fog = scene.fog;
  scene.fog = null;
  const old = [renderer.getPixelRatio(), renderer.getSize(new THREE.Vector2())];
  renderer.setPixelRatio(2);
  renderer.setSize(w, h, false);
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, eye);
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const g = out.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(canvas3d, 0, 0, w, h);
  renderer.setPixelRatio(old[0]);
  renderer.setSize(old[1].x, old[1].y, false);
  renderer.toneMappingExposure = PLACES.studio.exposure;
  scene.background = null;
  scene.fog = fog;
  floor.visible = sky.visible = true;
  return out.toDataURL("image/webp", 0.82);
};

// The car as it is now, small, for the presets
const pictureNow = () => {
  const [w, h] = [200, 124];
  const eye = new THREE.PerspectiveCamera(30, w / h, 0.05, 80);
  eye.layers.enable(INSIDE);
  const far = current.c.L * 1.62;
  eye.position.set(far * 0.77, far * 0.29, far * 0.6);
  eye.lookAt(0, 0.5, 0);
  const ratio = renderer.getPixelRatio();
  const size = renderer.getSize(new THREE.Vector2());
  const k = Math.min(2, (size.x * ratio) / w, (size.y * ratio) / h);
  const [pw, ph] = [w * k, h * k].map(Math.floor);
  // without the reflection, that is made for the other camera
  floorUniforms.uPower.value = 0;
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, pw / ratio, ph / ratio);
  renderer.setScissor(0, 0, pw / ratio, ph / ratio);
  renderer.render(scene, eye);
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const g = out.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(canvas3d, 0, canvas3d.height - ph, pw, ph, 0, 0, w, h);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, size.x, size.y);
  paintFrame();
  // some browsers do not make webp, and their png is very big
  const text = out.toDataURL("image/webp", 0.8);
  return text.startsWith("data:image/webp") ? text : out.toDataURL("image/jpeg", 0.8);
};

/* ---------- Shaders, made while the person chooses a car ---------- */

// Making them takes seconds in some computers. Here the browser does it at the same
// time, without stopping the page, and the first car appears at once
let shadersReady = false;
const makeShaders = async () => {
  const one = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) one.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  const group = new THREE.Group();
  for (const m of Object.values(mats)) {
    const mesh = new THREE.Mesh(one, m);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // the pearl finish has a shader of its own
  const pearl = paintMaterial();
  pearl.iridescence = 0.3;
  group.add(new THREE.Mesh(one, pearl));
  group.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTexture, transparent: true })));
  scene.add(group);
  const made = renderer.compileAsync(scene, camera);
  scene.remove(group);
  await made;
  shadersReady = true;
};
