// The 3D scene of the POV view, in WebGL without libraries: the same garden as
// the aerial view (same x and y, the ground is z = 0) seen by an insect. Above
// the ground there is grass, sky and flowers; below, a tunnel with the light of
// the player, the bulbs, the roots and the ponds.

const glCanvas = document.getElementById("pov3d");
const gl = glCanvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });

/* ---------- Matrices ---------- */

const times = (a, b) => {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The eye of the scene. y goes to the right when looking along x, like in the
// aerial view.
const eye = { at: [0, 0, 1], look: [1, 0, 0], right: [0, 1, 0], up: [0, 0, 1], matrix: new Float32Array(16), tan: 1 };

const NEAR = 0.05;
const FAR = 60;

const placeEye = (at, target) => {
  eye.at = at;
  eye.look = unit(minus(target, at));
  eye.right = unit([-eye.look[1], eye.look[0], 0]);
  eye.up = cross(eye.right, eye.look).map((v) => -v);
  if (eye.up[2] < 0) eye.up = eye.up.map((v) => -v);
  const aspect = viewW / viewH;
  eye.tan = Math.tan((aspect < 1 ? 78 : 64) * (Math.PI / 360));
  const f = 1 / eye.tan;
  const { look: l, right: r, up: u } = eye;
  const lens = [
    f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0,
  ];
  const move = [
    r[0], u[0], -l[0], 0, r[1], u[1], -l[1], 0, r[2], u[2], -l[2], 0, -dot(r, at), -dot(u, at), dot(l, at), 1,
  ];
  eye.matrix = times(lens, move);
  eye.sides = viewSides();
};

// Place on the screen in px with its distance, or null behind the eye
const sceneToScreen = ([x, y, z]) => {
  const m = eye.matrix;
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (w < NEAR) return null;
  const px = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
  const py = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
  return [(0.5 + px / 2) * viewW, (0.5 - py / 2) * viewH, w];
};

// How far a point can be to each side of the view: planes through the eye that
// look inside, [x, y, z] of each one
const viewSides = () => {
  const wide = eye.tan * (viewW / viewH);
  const side = (v, k, tan) => unit(eye.look.map((l, i) => l * tan + v[i] * k));
  return [eye.look, side(eye.right, 1, wide), side(eye.right, -1, wide), side(eye.up, 1, eye.tan), side(eye.up, -1, eye.tan)];
};
const isInView = (at, radius) => eye.sides.every((side) => dot(minus(at, eye.at), side) > -radius);

/* ---------- Shaders ---------- */

// The noise comes from a small 3D texture: to calculate it in each pixel was
// most of the work of the graphics card
const GLSL_NOISE = `
uniform highp sampler3D uNoise;
uint mixBits(uint h) { h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16; return h; }
float hash(ivec3 p) {
  uint h = mixBits(uint(p.x) * 73856093u ^ mixBits(uint(p.y) * 19349663u ^ mixBits(uint(p.z) * 83492791u)));
  return float(h & 0xffffffu) / 16777215.0;
}
float noise(vec3 p) {
  vec3 f = fract(p);
  return texture(uNoise, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0).r;
}
float clouds(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }
`;

const GLSL_BED = `
uniform vec4 uBed; // x, y, radius x, radius y
float bedAt(vec2 p) {
  vec2 q = (p - uBed.xy) / uBed.zw;
  float a = atan(q.y, q.x);
  return length(q) / (1.0 + 0.035 * sin(a * 3.0 + 1.0) + 0.025 * sin(a * 5.0 + 4.0));
}`;

// The sun or the moon above the ground, the lamp of the player below
const GLSL_LIGHT = `
uniform vec3 uEye, uSun, uDay, uAmbient, uFog, uLamp, uAim;
uniform float uUnder, uRain;
vec4 lit(vec3 color, vec3 normal, vec3 at, float through, float alpha) {
  vec3 n = normalize(normal);
  vec3 toEye = uEye - at;
  if (dot(n, toEye) < 0.0) n = -n;
  if (uUnder < 0.5) {
    float sun = dot(n, uSun);
    vec3 c = color * (uAmbient * (0.75 + 0.25 * n.z) + uDay * max(sun, 0.0) * 0.72);
    // leaves and petals shine when the sun is behind them
    c += color * vec3(1.0, 0.98, 0.55) * uDay * max(-sun, 0.0) * through * 0.9;
    float shine = pow(max(dot(reflect(-uSun, n), normalize(toEye)), 0.0), 24.0);
    c += uDay * shine * 0.16 * (1.0 - through);
    return vec4(mix(c, uFog, smoothstep(7.0, 30.0, length(toEye)) * 0.85), alpha);
  }
  vec3 ray = uLamp - at;
  float far = length(ray);
  vec3 l = ray / max(far, 0.001);
  float spot = smoothstep(0.35, 0.95, dot(-l, uAim));
  float face = 0.45 + 0.55 * max(dot(n, l), 0.0);
  vec3 c = color * vec3(1.0, 0.86, 0.62) * face * (0.75 / (1.0 + 1.6 * far * far) + spot * 1.35 / (1.0 + 0.3 * far * far));
  c += color * 0.035;
  return vec4(c, alpha * (1.0 - smoothstep(2.2, 4.2, far))); // see LAMP_REACH
}`;

const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\n";

const buildProgram = (vertex, fragment) => {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, HEAD + code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const places = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const { name } = gl.getActiveUniform(program, i);
    places[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  return { program, places };
};

// values: numbers, vectors, or a matrix of 9 or 16. Unknown names are ignored, so
// that all the programs can take the same light.
const useProgram = ({ program, places }, values) => {
  gl.useProgram(program);
  setValues({ places }, values);
};
const setValues = ({ places }, values) => {
  for (const [name, v] of Object.entries(values)) {
    const place = places[name];
    if (!place) continue;
    if (typeof v === "number") gl.uniform1f(place, v);
    else if (name === "uSpots") gl.uniform4fv(place, v);
    else if (v.length === 16) gl.uniformMatrix4fv(place, false, v);
    else if (v.length === 9) gl.uniformMatrix3fv(place, false, v);
    else gl[`uniform${v.length}fv`](place, v);
  }
};

const FULL_SCREEN = `
out vec2 vAt;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vAt = p;
  gl_Position = vec4(p * 2.0 - 1.0, 1.0, 1.0);
}`;

const PROGRAMS = gl && {
  // plants, insects, stones: the triangles of bugs3d.js
  solid: buildProgram(`
    layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in vec2 aMore;
    uniform mat4 uView; uniform mat3 uAxes; uniform vec3 uMove; uniform float uSway;
    out vec3 vAt, vNormal; out vec4 vColor; out float vThrough;
    void main() {
      vAt = uAxes * aAt + uMove + vec3(uSway * aMore.x, 0.0, 0.0);
      vNormal = uAxes * aNormal; vColor = aColor; vThrough = aMore.y;
      gl_Position = uView * vec4(vAt, 1.0);
    }`, `${GLSL_LIGHT}
    in vec3 vAt, vNormal; in vec4 vColor; in float vThrough; out vec4 color;
    void main() { color = lit(vColor.rgb, vNormal, vAt, vThrough, vColor.a); if (color.a < 0.01) discard; }`),

  // the flower heads
  head: buildProgram(`
    layout(location=0) in vec3 aCenter; layout(location=1) in vec3 aLocal; layout(location=2) in vec2 aMore;
    uniform mat4 uView; uniform vec3 uHead, uDark, uLight, uDrumstick; uniform float uRadius, uTurn, uOpen, uDry;
    out vec3 vAt, vNormal, vColor; out float vThrough;
    void main() {
      float kind = aMore.y; // 0 petal, 1 center, 2 stalk, 3 inside
      float petal = kind > 1.5 ? 1.0 : (0.5 + 0.5 * uOpen) * (1.0 - 0.45 * uDry);
      vec3 p = aCenter * (kind > 2.5 ? 1.0 - 0.75 * uDry : 1.0) + aLocal * petal;
      vec3 n = normalize(aCenter + aLocal * 0.8);
      float c = cos(uTurn), s = sin(uTurn);
      mat2 turn = mat2(c, s, -s, c);
      p.xy = turn * p.xy; n.xy = turn * n.xy;
      vAt = uHead + p * uRadius;
      vNormal = n;
      vec3 straw = vec3(0.67, 0.54, 0.34);
      vec3 petals = mix(uDark, uLight, aMore.x);
      if (uDrumstick.x > 0.5) petals = mix(vec3(0.66, 0.72, 0.46), petals, smoothstep(-0.75, 0.05, aCenter.z));
      vColor = kind < 0.5 ? mix(petals, straw * (0.7 + 0.5 * aMore.x), uDry)
        : kind < 1.5 ? mix(mix(uDark, vec3(0.88, 0.9, 0.62), 0.55), vec3(0.38, 0.32, 0.17), uDry)
        : kind < 2.5 ? mix(mix(uDark, vec3(0.5, 0.62, 0.35), 0.5), straw, uDry)
        : mix(mix(uDark, uLight, 0.14), straw * 0.5, uDry);
      vThrough = kind < 0.5 ? 0.55 * (1.0 - 0.6 * uDry) : 0.0;
      gl_Position = uView * vec4(vAt, 1.0);
    }`, `${GLSL_LIGHT}
    in vec3 vAt, vNormal, vColor; in float vThrough; out vec4 color;
    void main() { color = lit(vColor, vNormal, vAt, vThrough, 1.0); }`),

  // blades around the eye, made from the place of each one
  grass: buildProgram(`${GLSL_NOISE}${GLSL_BED}
    layout(location=0) in ivec2 aCell; // from uCell
    uniform mat4 uView; uniform vec3 uEye, uAt; uniform vec4 uSeason; uniform vec2 uCell; uniform float uSide, uTime, uEvery, uFrom, uSteps;
    out vec3 vAt, vNormal, vColor; out float vThrough;
    void main() {
      ivec2 cell = aCell + ivec2(uCell);
      float h0 = hash(ivec3(cell, 1)), h1 = hash(ivec3(cell, 2)), h2 = hash(ivec3(cell, 3)), h3 = hash(ivec3(cell, 4)), h4 = hash(ivec3(cell, 5));
      vec2 base = (vec2(cell) + vec2(h0, h1)) * uEvery;
      float away = distance(base, uEye.xy);
      float lawn = smoothstep(0.93, 1.1, bedAt(base));
      float tall = mix(0.1 + 0.32 * h2, 0.4 + 0.95 * h2 * h2 + 0.25 * h3, lawn);
      if (h3 > mix(0.34, 1.0, lawn)) tall = 0.0; // only some weeds between the plants
      tall *= 1.0 - smoothstep(0.7, 1.0, away / (uSide * uEvery * 0.5));
      tall *= smoothstep(uFrom, uFrom + 0.5, away);
      // the player is not hidden: no blades between it and the eye
      vec2 way = uAt.xy - uEye.xy;
      float along = clamp(dot(base - uEye.xy, way) / max(dot(way, way), 0.001), 0.0, 1.1);
      tall *= smoothstep(0.08, 0.42, distance(base, uEye.xy + way * along));
      float t = float(gl_VertexID / 2) / uSteps;
      float edge = gl_VertexID % 2 == 0 ? -1.0 : 1.0;
      float a = h4 * 6.2832;
      vec2 lean = vec2(cos(a), sin(a)) * (0.12 + 0.75 * h1 * h1) * tall;
      lean += vec2(sin(uTime * 1.3 + base.x * 0.8 + base.y * 0.5), cos(uTime * 1.1 + base.y)) * 0.05 * tall;
      vec2 across = normalize(vec2(-(base.y - uEye.y), base.x - uEye.x) + 0.0001);
      float wide = (0.009 + 0.012 * h0) * (1.0 - t * t) * (uEvery / 0.12);
      vAt = vec3(base + lean * t * t + across * edge * wide, tall * t * (1.0 - 0.22 * t * length(lean) / max(tall, 0.01)));
      vec3 front = normalize(vec3(uEye.xy - base, 0.35));
      vNormal = normalize(front + vec3(across * edge * 0.9, 0.0));
      vec3 green = mix(vec3(0.2, 0.36, 0.08), vec3(0.5, 0.68, 0.2), h1);
      green = mix(green, vec3(0.7, 0.66, 0.36), step(0.93, h0) * 0.8);
      green = mix(green, uSeason.rgb * (0.75 + 0.4 * h1), uSeason.a);
      vColor = green * (0.35 + 0.85 * t);
      vThrough = 1.0;
      gl_Position = uView * vec4(vAt, 1.0);
    }`, `${GLSL_LIGHT}
    in vec3 vAt, vNormal, vColor; in float vThrough; out vec4 color;
    void main() { color = lit(vColor, vNormal, vAt, vThrough, 1.0); }`),

  ground: buildProgram(`
    uniform mat4 uView; uniform vec3 uEye; out vec3 vAt;
    void main() {
      vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
      vAt = vec3(uEye.xy + p * 45.0, 0.0);
      gl_Position = uView * vec4(vAt, 1.0);
    }`, `${GLSL_NOISE}${GLSL_BED}${GLSL_LIGHT}
    uniform vec4 uSeason; // a color for the grass, and how much of it
    uniform vec4 uSpots[16]; // shadows: x, y, radius, strength
    in vec3 vAt; out vec4 color;
    void main() {
      float away = distance(vAt, uEye);
      float fine = 1.0 - smoothstep(2.0, 9.0, away);
      float big = clouds(vec3(vAt.xy * 3.0, 0.0));
      float crumbs = noise(vec3(vAt.xy * 17.0, 2.0)), grains = noise(vec3(vAt.xy * 46.0, 5.0));
      vec3 soil = mix(vec3(0.2, 0.125, 0.08), vec3(0.42, 0.29, 0.19), big);
      soil *= 1.0 + fine * (0.75 * (crumbs - 0.5) + 0.5 * (grains - 0.5));
      soil *= mix(1.0, 0.62, uRain);
      vec3 lawn = mix(vec3(0.16, 0.26, 0.07), vec3(0.32, 0.46, 0.14), big);
      lawn = mix(lawn, uSeason.rgb * (0.7 + 0.3 * big), uSeason.a);
      lawn *= mix(0.6, 1.0, smoothstep(2.0, 9.0, away));
      vec3 c = mix(soil, lawn, smoothstep(0.95, 1.07, bedAt(vAt.xy)));
      for (int i = 0; i < 16; i++) c *= 1.0 - uSpots[i].w * (1.0 - smoothstep(0.2, 1.0, distance(vAt.xy, uSpots[i].xy) / max(uSpots[i].z, 0.001)));
      vec3 n = normalize(vec3((crumbs - 0.5) * fine, (grains - 0.5) * fine, 1.0));
      color = lit(c, n, vAt, 0.0, 1.0);
    }`),

  // sky, sun, moon, stars and out of focus trees
  sky: buildProgram(FULL_SCREEN, `${GLSL_NOISE}
    uniform vec3 uLook, uRight, uUp, uSunAt, uMoon, uTone, uFog; uniform vec4 uSeason; uniform float uTan, uAspect, uTime, uRain, uNight, uGlow;
    in vec2 vAt; out vec4 color;
    void main() {
      vec2 q = vAt * 2.0 - 1.0;
      vec3 ray = normalize(uLook + uRight * q.x * uTan * uAspect + uUp * q.y * uTan);
      vec2 round = normalize(ray.xy);
      vec3 c = mix(vec3(0.72, 0.87, 0.96), vec3(0.2, 0.47, 0.86), smoothstep(-0.05, 0.75, ray.z));
      // red to the side of the sun when it is low
      float toSun = 0.5 + 0.5 * dot(round, normalize(uSunAt.xy));
      vec3 dusk = mix(mix(vec3(0.95, 0.66, 0.52), vec3(1.0, 0.56, 0.24), toSun), vec3(0.4, 0.42, 0.66), smoothstep(0.05, 0.75, ray.z));
      c = mix(c, dusk, uGlow * (0.45 + 0.5 * toSun));
      c = mix(c, mix(vec3(0.07, 0.11, 0.24), vec3(0.012, 0.02, 0.07), smoothstep(0.0, 0.7, ray.z)), uNight);
      vec2 high = ray.xy / max(ray.z + 0.18, 0.08);
      float cloud = smoothstep(0.5, 0.78, clouds(vec3(high * 1.3 + uTime * 0.01, 1.0)));
      if (uNight > 0.01) {
        vec3 g = ray * 34.0;
        ivec3 cell = ivec3(floor(g));
        float pick = hash(cell);
        float star = 1.0 - smoothstep(0.05, 0.2, length(fract(g) - 0.5));
        c += vec3(0.85, 0.9, 1.0) * star * step(0.72, pick) * (0.75 + 0.25 * sin(uTime * 2.0 + pick * 90.0)) * uNight * (1.0 - uRain);
        float moon = dot(ray, uMoon);
        float disc = smoothstep(0.99865, 0.99905, moon);
        c += vec3(0.42, 0.5, 0.68) * (pow(max(moon, 0.0), 40.0) * 0.22 + pow(max(moon, 0.0), 400.0) * 0.35) * uNight * (1.0 - uRain);
        c = mix(c, vec3(0.97, 0.96, 0.88) * (0.72 + 0.4 * noise(ray * 42.0)), disc * uNight * (1.0 - uRain));
      }
      vec3 cloudColor = mix(mix(vec3(1.0), vec3(1.0, 0.76, 0.66), uGlow), vec3(0.1, 0.13, 0.22), uNight);
      c = mix(c, cloudColor, cloud * mix(0.85, 0.6, uNight) * smoothstep(0.0, 0.25, ray.z));
      c = mix(c, vec3(0.56, 0.61, 0.66) * (0.75 + 0.35 * clouds(vec3(high * 1.6 + uTime * 0.03, 4.0))) * (1.0 - 0.86 * uNight), uRain * 0.92);
      float sun = max(dot(ray, uSunAt), 0.0) * smoothstep(-0.12, 0.05, uSunAt.z);
      vec3 glare = mix(vec3(1.0, 0.93, 0.74), vec3(1.0, 0.62, 0.32), uGlow) * (pow(sun, 9.0) * 0.38 + pow(sun, 90.0) * 0.8 + pow(sun, 900.0) * 3.0) * (1.0 - uRain);

      float crown = 0.13 + 0.3 * noise(vec3(round * 2.3, 9.0)) + 0.12 * noise(vec3(round * 9.0, 4.0)) + 0.05 * noise(vec3(round * 34.0, 2.0));
      float tree = 1.0 - smoothstep(crown - 0.05, crown + 0.03, ray.z);
      vec3 leaves = vec3(round * 13.0, ray.z * 15.0);
      float tuft = clouds(leaves);
      vec3 green = mix(vec3(0.035, 0.085, 0.03), vec3(0.3, 0.46, 0.13), smoothstep(0.28, 0.75, tuft));
      green = mix(green, uSeason.rgb * (0.35 + 0.6 * tuft), uSeason.a * 0.85);
      // round spots of light between the leaves
      vec2 grid = vec2(atan(ray.y, ray.x) * 13.0, ray.z * 13.0);
      for (int layer = 0; layer < 2; layer++) {
        vec2 g = grid * (1.0 + 0.7 * float(layer)) + float(layer) * 5.3;
        ivec2 cell = ivec2(floor(g));
        vec2 spot = fract(g) - 0.5 - 0.3 * (vec2(hash(ivec3(cell, 21 + layer)), hash(ivec3(cell, 25 + layer))) - 0.5);
        float size = 0.12 + 0.22 * hash(ivec3(cell, 31 + layer));
        green += vec3(0.62, 0.72, 0.3) * step(0.62, hash(ivec3(cell, 41 + layer))) * (1.0 - smoothstep(size * 0.8, size, length(spot))) * 0.3 * (1.0 - uNight);
      }
      green = mix(green, vec3(0.62, 0.74, 0.62), 0.16) * mix(1.0, 0.62, uRain) * uTone;
      c = mix(c, green, tree * 0.97);
      c = mix(c, uFog, 0.85 * (1.0 - smoothstep(-0.01, 0.1, ray.z))); // mist over the lawn
      color = vec4(c + glare * (1.0 - 0.6 * tree), 1.0);
    }`),

  // the walls of the tunnel that the player digs
  tunnel: buildProgram(`${GLSL_NOISE}
    layout(location=0) in vec2 aGrid;
    uniform mat4 uView; uniform vec3 uAt, uAim, uSide, uTop; out vec3 vAt, vIn;
    void main() {
      float along = mix(-2.2, 4.2, aGrid.x);
      float a = aGrid.y * 6.283185;
      vec3 out_ = uSide * cos(a) + uTop * sin(a);
      vec3 p = uAt + uAim * along + out_ * mix(0.74, 0.5, smoothstep(1.0, 4.2, along));
      // the bumps stay in their place of the soil while the player moves
      p += out_ * ((clouds(p * 2.3) - 0.5) * 0.62 + (noise(p * 9.0) - 0.5) * 0.07);
      vAt = p;
      vIn = -out_;
      gl_Position = uView * vec4(p, 1.0);
    }`, `${GLSL_NOISE}${GLSL_LIGHT}
    in vec3 vAt, vIn; out vec4 color;
    float bumps(vec3 p) { return noise(p * 7.0) * 0.5 + noise(p * 17.0) * 0.32 + noise(p * 41.0) * 0.18; }
    void main() {
      float b = bumps(vAt);
      vec3 slope = vec3(bumps(vAt + vec3(0.02, 0, 0)), bumps(vAt + vec3(0, 0.02, 0)), bumps(vAt + vec3(0, 0, 0.02))) - b;
      vec3 n = normalize(normalize(vIn) - slope * 7.0);
      vec3 c = mix(vec3(0.1, 0.06, 0.04), vec3(0.56, 0.43, 0.31), smoothstep(0.25, 0.75, b));
      c = mix(c, vec3(0.86, 0.76, 0.6), smoothstep(0.72, 0.86, noise(vAt * 52.0)) * 0.6); // pale grains
      c = mix(c, vec3(0.2, 0.26, 0.33), uRain * 0.35);
      c *= smoothstep(0.2, 0.42, b); // holes between the clods
      color = vec4(lit(c, n, vAt, 0.0, 1.0).rgb * (1.0 - smoothstep(1.6, 3.9, distance(vAt, uLamp))), 1.0);
    }`),

  // the sky is drawn smaller, it is out of focus anyway
  copy: buildProgram(FULL_SCREEN, `
    uniform sampler2D uColor; in vec2 vAt; out vec4 color;
    void main() { color = vec4(texture(uColor, vAt).rgb, 1.0); }`),

  // what is near or far from the player gets out of focus, like in a photo.
  // First the soft picture, with half of the pixels to each side, and in its
  // alpha how much of it is seen
  soften: buildProgram(FULL_SCREEN, `
    uniform sampler2D uColor, uDepth; uniform vec2 uPixel; uniform float uFocus, uBlur, uUnder;
    in vec2 vAt; out vec4 color;
    float distanceAt(vec2 p) {
      float d = texture(uDepth, p).r * 2.0 - 1.0;
      return ${(2 * FAR * NEAR).toFixed(4)} / (${(FAR + NEAR).toFixed(4)} - d * ${(FAR - NEAR).toFixed(4)});
    }
    float blurAt(float d) {
      float near = clamp((uFocus * 0.62 - d) / (uFocus * 0.5), 0.0, 1.0);
      float far = uUnder > 0.5 ? 0.0 : clamp((d - 6.0) / 16.0, 0.0, 1.0) * 0.45;
      return max(near, far) * uBlur;
    }
    void main() {
      vec3 sum = texture(uColor, vAt).rgb;
      float own = blurAt(distanceAt(vAt)), total = 1.0;
      for (int i = 1; i < 22; i++) {
        float r = sqrt(float(i) / 22.0) * uBlur, a = float(i) * 2.39996;
        vec2 p = vAt + vec2(cos(a), sin(a)) * r * uPixel;
        float d = distanceAt(p);
        // a sharp thing does not spread over the others
        float w = smoothstep(r - 1.5, r + 1.5, d < uFocus * 0.62 ? blurAt(d) : min(blurAt(d), own + 0.01));
        sum += texture(uColor, p).rgb * w;
        total += w;
      }
      color = vec4(sum / total, min((total - 1.0) / 3.0, 1.0));
    }`),

  lens: buildProgram(FULL_SCREEN, `
    uniform sampler2D uColor, uSoft; uniform float uBlur, uUnder, uFade;
    in vec2 vAt; out vec4 color;
    void main() {
      vec3 c = texture(uColor, vAt).rgb;
      if (uBlur > 0.0) {
        vec4 soft = texture(uSoft, vAt);
        c = mix(c, soft.rgb, soft.a);
      }
      float corner = length(vAt - 0.5);
      c *= 1.0 - smoothstep(0.35, 0.85, corner) * (uUnder > 0.5 ? 0.75 : 0.35);
      color = vec4(mix(c, vec3(0.05, 0.03, 0.02), uFade), 1.0);
    }`),
};

/* ---------- Noise ---------- */

const NOISE_SIZE = 64;
const NOISE_UNIT = 2; // the texture unit where it stays
const makeNoise = () => {
  const mixBits = (h) => {
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return h ^ (h >>> 16);
  };
  // the same numbers as hash() in the shaders, for -32 to 31
  const at = (i) => (i < NOISE_SIZE / 2 ? i : i - NOISE_SIZE);
  const data = new Uint8Array(NOISE_SIZE ** 3);
  let n = 0;
  for (let z = 0; z < NOISE_SIZE; z++) {
    const hz = mixBits(Math.imul(at(z), 83492791));
    for (let y = 0; y < NOISE_SIZE; y++) {
      const hy = mixBits(Math.imul(at(y), 19349663) ^ hz);
      for (let x = 0; x < NOISE_SIZE; x++) data[n++] = (mixBits(Math.imul(at(x), 73856093) ^ hy) >>> 16) & 255;
    }
  }
  gl.activeTexture(gl.TEXTURE0 + NOISE_UNIT);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE, 0, gl.RED, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  for (const { program, places } of Object.values(PROGRAMS))
    if (places.uNoise) {
      gl.useProgram(program);
      gl.uniform1i(places.uNoise, NOISE_UNIT);
    }
};

/* ---------- Buffers ---------- */

// sizes: floats of each attribute, in order
const createBuffer = (sizes) => {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const stride = sizes.reduce((a, b) => a + b, 0);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  let offset = 0;
  sizes.forEach((size, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
    offset += size;
  });
  gl.bindVertexArray(null);
  return { array, buffer, stride, count: 0 };
};
const fillBuffer = (b, data, size = data.length) => {
  gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, size), gl.DYNAMIC_DRAW);
  b.count = size / b.stride;
};
const drawBuffer = (b) => {
  if (!b.count) return;
  gl.bindVertexArray(b.array);
  gl.drawArrays(gl.TRIANGLES, 0, b.count);
};
const freeBuffer = (b) => {
  gl.deleteVertexArray(b.array);
  gl.deleteBuffer(b.buffer);
};
const SOLID = [3, 3, 4, 2];

// One geometry for everything that is rebuilt: it is emptied before each use
const work = createGeo();
const buildInto = (buffer, draw) => {
  work.size = 0;
  work.matrix = IDENTITY;
  work.glow = 0;
  work.sway = null;
  const result = draw(work);
  fillBuffer(buffer, work.data, work.size);
  return result;
};

// The same, and it keeps the ball that has everything inside, to know if it can
// be seen: { at, radius }
const buildStill = (buffer, draw) => {
  buildInto(buffer, draw);
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < work.size; i += VERTEX_FLOATS)
    for (let q = 0; q < 3; q++) {
      const v = work.data[i + q];
      if (v < low[q]) low[q] = v;
      if (v > high[q]) high[q] = v;
    }
  buffer.at = low.map((v, q) => (v + high[q]) / 2);
  buffer.radius = Math.hypot(...minus(high, low)) / 2;
};

/* ---------- Flower heads ---------- */

// Petals, centers and stalks around a ball of radius 1
const headGeometry = (florets, drumstick) => {
  const out = [];
  const put = (center, local, tone, kind) => out.push(...center, ...local, tone, kind);
  const place = ([x, y, z], k = 1) => (drumstick ? [x * 0.68 * k, y * 0.68 * k, z * 1.12 * k] : [x * k, y * k, z * k]);
  const ball = (i, n) => {
    const z = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(i * 2.39996), r * Math.sin(i * 2.39996), z];
  };

  // the inside, so that it is not see-through
  const rows = 8, slices = 12;
  const inner = (i, j) => {
    const a = (i / rows) * Math.PI, b = (j / slices) * TAU;
    return place([Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], drumstick ? 0.86 : 0.76);
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < slices; j++)
      for (const [k, l] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) put(inner(k, l), [0, 0, 0], 0, 3);

  const petal = (drumstick ? 0.2 : 0.225) * Math.sqrt(150 / florets);
  for (let i = 0; i < florets; i++) {
    const n = ball(i, florets);
    const center = place(n, 0.88 + 0.14 * rand(61, i));
    const u = unit(cross(n, Math.abs(n[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const v = cross(n, u);
    const at = (a, r, up) => [0, 1, 2].map((q) => (u[q] * Math.cos(a) + v[q] * Math.sin(a)) * r * petal + n[q] * up * petal);
    const tone = 0.25 + 0.75 * rand(62, i);
    if (drumstick) {
      // a closed bud that points up
      const up = unit([n[0], n[1], n[2] + 0.9]);
      const tip = up.map((q) => q * petal * 0.85);
      const low = up.map((q) => q * petal * -0.55);
      for (let k = 0; k < 5; k++) {
        const a = at((k / 5) * TAU, 0.42, 0), b = at(((k + 1) / 5) * TAU, 0.42, 0);
        for (const [l, light] of [[a, 0.6], [b, 0.6], [tip, 1], [a, 0.6], [b, 0.6], [low, 0.2]]) put(center, l, tone * light, 0);
      }
      continue;
    }
    const spin = rand(63, i) * TAU;
    for (let k = 0; k < 6; k++) {
      const a = spin + (k / 6) * TAU;
      const base = at(a, 0.08, 0), tip = at(a, 1, 0.22);
      const l = at(a + 0.36, 0.46, 0.1), r = at(a - 0.36, 0.46, 0.1);
      for (const [q, light] of [[base, 0.45], [l, 0.8], [tip, 1], [base, 0.45], [tip, 1], [r, 0.8]]) put(center, q, tone * light, 0);
    }
    for (let k = 0; k < 4; k++)
      for (const q of [at((k / 4) * TAU, 0.17, 0.12), at(((k + 1) / 4) * TAU, 0.17, 0.12), at(0, 0, 0.32)]) put(center, q, 1, 1);
    // stalk
    const thin = u.map((q) => q * 0.012);
    const start = place(n, 0.1);
    for (const [c, q] of [[start, thin], [center, thin], [center, thin.map((k) => -k)]]) put(c, q, 0.5, 2);
  }
  return new Float32Array(out);
};

let heads = null; // { near, far, drumstick, drumstickFar }

const drawFlowerHead = (at, radius, turn, age, colorId, away) => {
  const [dark, bright, kind] = PETALS[colorId];
  const buffer = heads[kind ? (away < 7 ? "drumstick" : "drumstickFar") : away < 7 ? "near" : "far"];
  setValues(PROGRAMS.head, {
    uHead: at, uRadius: radius, uTurn: turn, uOpen: clamp(age), uDry: clamp(age - 1),
    uDark: dark.map((v) => v / 255), uLight: bright.map((v) => v / 255), uDrumstick: [kind ? 1 : 0, 0, 0],
  });
  drawBuffer(buffer);
};

/* ---------- Plants ---------- */

const meshes = new WeakMap(); // plant => { top, under }, rebuilt when it changes
// Growing plants change all the time: only some of them are rebuilt in a frame
const REBUILDS = 2;
let rebuilds = 0;

const plantMesh = (p, part, detail, build) => {
  let mesh = meshes.get(p);
  if (!mesh) meshes.set(p, (mesh = {}));
  const key = [Math.round(p.growth * 45), Math.round(p.health * 25), Math.round(p.dying * 40), Math.round(p.size * 60), p.leafSeed, detail].join();
  if (!mesh[part]) mesh[part] = { buffer: createBuffer(SOLID), key: "" };
  if (mesh[part].key !== key && (!mesh[part].key || rebuilds < REBUILDS)) {
    rebuilds++;
    mesh[part].key = key;
    buildStill(mesh[part].buffer, build);
  }
  return mesh[part].buffer;
};
const freePlantMeshes = (p) => {
  const mesh = meshes.get(p);
  if (mesh) for (const { buffer } of Object.values(mesh)) freeBuffer(buffer);
  meshes.delete(p);
};

// Stem and leaves, with the plant at 0, 0
const buildGreens = (geo, p) => {
  const q = { __proto__: p, x: 0, y: 0 };
  const shape = rowShape(p);
  const height = stemHeight(p, shape);
  geo.glow = 1;
  geo.sway = (z) => z * 0.5;
  if (shape.leaf > 0.01)
    for (let i = 0; i < p.leaves; i++) {
      const { left, right, middle } = leafCurve(q, shape, 0, i);
      const tone = rand(p.seed, i + 70);
      const color = mix(leafGreen(tone), mix(YELLOW, STRAW, shape.wilt), shape.wilt);
      // smooth along the leaf, with a fold in the middle
      const normals = [left, right].map((edge, side) =>
        middle.map((q, k) => {
          const along = minus(middle[Math.min(k + 1, middle.length - 1)], middle[Math.max(k - 1, 0)]);
          const across = minus(edge[Math.min(k, middle.length - 2)], middle[Math.min(k, middle.length - 2)]);
          return unit(side ? cross(across, along) : cross(along, across));
        }));
      for (let k = 1; k < middle.length; k++) {
        const t = k / middle.length;
        const c = shade(color, 0.72 + 0.4 * t);
        for (const [edge, n, tint] of [[left, normals[0], c], [right, normals[1], shade(c, 0.9)]])
          for (const [line, m] of [[edge, k - 1], [edge, k], [middle, k], [edge, k - 1], [middle, k], [middle, k - 1]])
            addVertex(geo, ...line[m], ...n[m], tint, 1);
      }
    }
  if (shape.stem > 0.01) {
    geo.glow = 0.35;
    geo.sway = (z) => (Math.max(0, z) ** 2) / Math.max(height, 0.1);
    const points = [];
    for (let k = 0; k <= 9; k++) points.push(stemPoint(q, shape, 0, k / 9));
    const green = mix(mix(GREEN_DARK, GREEN_LIGHT, 0.45), STRAW, shape.wilt);
    addTube(geo, points, (t) => 0.062 * PLANT_SCALE * p.size * (1.1 - 0.25 * t), (t) => shade(green, 0.75 + 0.4 * t), 8);
    const bud = BUD_RADIUS * p.size * shape.bud;
    if (bud > 0.005) {
      const [x, y, z] = points[9];
      addTurned(geo, x, y, z + bud * 0.6, bud, BUD_PROFILE, 10, 0, mix([164, 192, 118], PETALS[p.color][1], ramp(p.growth, 4.4, 5)), 0.04);
    }
  }
};

const ROOTS = 15;
const buildUnderground = (geo, p) => {
  const shape = rowShape(p);
  const r = shape.bulb;
  if (r < 0.02) return;
  const z = bulbZ(r);
  const turn = p.seed * TAU;
  addTurned(geo, 0, 0, z, r, FULL_BULB_PROFILE, 20, turn, SKIN, 0.1);

  // bites, on the side of the bulb
  const bites = Math.ceil((1 - p.health) * 12 - 0.3);
  for (let i = 0; i < bites; i++) {
    const a = i * 2.39996 + turn;
    const up = (rand(p.seed, i + 510) - 0.5) * 0.9;
    const n = unit([Math.cos(a), Math.sin(a), up]);
    const size = r * (0.2 + 0.12 * rand(p.seed, i + 500));
    const at = (k) => [n[0] * r * k, n[1] * r * k, z + r * 0.15 + n[2] * r * k];
    addBall(geo, ...at(0.86), size, size, size, [239, 227, 194], { detail: 9 });
    addBall(geo, ...at(0.94), size * 0.82, size * 0.82, size * 0.82, [38, 22, 14], { detail: 8 });
  }

  if (p.growth >= 7) {
    const o = offsetShape({ ...p, x: 0, y: 0 }, shape);
    addTurned(geo, o.x, o.y, bulbZ(o.r), o.r, FULL_BULB_PROFILE, 14, turn + 1, SKIN, 0.1);
  }

  const up = ramp(p.growth, 1.4, 2.05) * (1 - ramp(p.growth, 7.1, 7.8)) * shape.alive;
  if (up > 0.01) {
    const start = z + r * 1.05;
    const pale = mix([240, 234, 208], STRAW, shape.wilt);
    addTube(geo, [[0, 0, start], [0, 0, lerp(start, 0.02, up)]], 0.1 * p.size, pale, 9);
  }

  if (shape.roots > 0.02)
    for (let i = 0; i < ROOTS; i++) {
      const a = i * 2.39996 + turn;
      let slope = -0.35 - 1.1 * rand(p.seed, i + 130);
      let side = a;
      const length = p.size * (0.8 + 0.8 * rand(p.seed, i + 100)) * shape.roots;
      let at = [Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, z - r * 0.72];
      const points = [at];
      for (let k = 0; k < 7; k++) {
        side += (rand(p.seed, i * 9 + k + 200) - 0.5) * 1.1;
        slope = lerp(slope + (rand(p.seed, i * 9 + k + 300) - 0.5) * 0.9, -1.2, 0.15);
        const step = length / 7;
        at = [
          at[0] + Math.cos(side) * Math.cos(slope) * step,
          at[1] + Math.sin(side) * Math.cos(slope) * step,
          at[2] + Math.sin(slope) * step,
        ];
        points.push(at);
        if (k > 2) {
          const b = side + (k % 2 ? 1.2 : -1.2);
          const reach = 0.2 * p.size * shape.roots;
          addTube(geo, [at, [at[0] + Math.cos(b) * reach, at[1] + Math.sin(b) * reach, at[2] - reach * 0.6]], (t) => 0.008 * (1.4 - t), [214, 194, 154], 3);
        }
      }
      addTube(geo, points, (t) => 0.024 * p.size * (1.15 - 0.85 * t), [226, 208, 170], 5);
    }
};

/* ---------- Insects ---------- */

const bugBodies = new Map(); // kind => buffer, see MODELS
const bodyOf = (kind) => {
  let buffer = bugBodies.get(kind);
  if (!buffer) {
    buffer = createBuffer(SOLID);
    bugBodies.set(kind, buffer);
    buildInto(buffer, kind.model.body);
  }
  return buffer;
};

/* ---------- Grass ---------- */

// The blades are chosen again only when the eye has moved or turned this much,
// so some more than the ones on the screen are taken
const GRASS_MOVE = 0.4;
const GRASS_TURN = 0.15; // radians
const BLADE_ROOM = 1.6; // the longest blades reach this far from their place

// The places of the blades in a circle around the eye, the nearest first, so
// that the ones behind are covered and cost less: i, j of each one
const circles = new Map();
const circleOf = (radius) => {
  if (circles.has(radius)) return circles.get(radius);
  const cells = [];
  for (let i = -radius; i <= radius; i++)
    for (let j = -radius; j <= radius; j++) if (Math.hypot(i, j) <= radius) cells.push([i, j]);
  cells.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const circle = Int16Array.from(cells.flat());
  circles.set(radius, circle);
  return circle;
};

// every: between two blades. steps: pieces of each blade. chosen: for which eye
let grassLayers = null;
const setupGrass = () => {
  grassLayers = [{ every: 0.12, steps: 4 }, { every: 0.27, steps: 3 }].map((layer) => {
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribIPointer(0, 2, gl.SHORT, 0, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.bindVertexArray(null);
    return { ...layer, array, buffer, cells: new Int16Array(0), count: 0, chosen: null };
  });
};

const chooseBlades = (layer, side, from) => {
  const { every } = layer;
  const old = layer.chosen;
  const shape = `${side} ${viewW / viewH}`;
  const still = Math.cos(GRASS_TURN);
  if (old && old.shape === shape && Math.hypot(...minus(old.at, eye.at)) < GRASS_MOVE &&
    dot(old.look, eye.look) > still && dot(old.right, eye.right) > still) return;

  const cell = [Math.floor(eye.at[0] / every), Math.floor(eye.at[1] / every)];
  layer.chosen = { shape, at: eye.at, look: eye.look, right: eye.right, cell };
  const circle = circleOf(Math.ceil(side / 2 + 1 + GRASS_MOVE / every));
  if (layer.cells.length < circle.length) layer.cells = new Int16Array(circle.length);
  const { cells } = layer;
  // from the eye to the middle of the first cell, and to half the height of a blade
  const [x0, y0] = cell.map((c, i) => (c + 0.5) * every - eye.at[i]);
  const room = BLADE_ROOM + GRASS_MOVE;
  const [a, b, c, d, e] = eye.sides.map((s) => [s[0] * every, s[1] * every, s[0] * x0 + s[1] * y0 + s[2] * (0.6 - eye.at[2]) + room]);
  const nearest = Math.max(0, (from - GRASS_MOVE) / every - 1) ** 2;
  // what is far moves more on the screen when the eye turns
  const turned = Math.sin(GRASS_TURN) * every;
  let n = 0;
  for (let k = 0; k < circle.length; k += 2) {
    const i = circle[k], j = circle[k + 1];
    const far = i * i + j * j;
    if (far < nearest) continue;
    const least = -Math.sqrt(far) * turned;
    if (a[0] * i + a[1] * j + a[2] < least || b[0] * i + b[1] * j + b[2] < least || c[0] * i + c[1] * j + c[2] < least) continue;
    if (d[0] * i + d[1] * j + d[2] < least || e[0] * i + e[1] * j + e[2] < least) continue;
    cells[n++] = i;
    cells[n++] = j;
  }
  layer.count = n / 2;
  gl.bindBuffer(gl.ARRAY_BUFFER, layer.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, cells.subarray(0, n), gl.DYNAMIC_DRAW);
};

// side: how many blades from one side to the other
const drawGrass = (layer, side, from) => {
  chooseBlades(layer, side, from);
  if (!layer.count) return;
  setValues(PROGRAMS.grass, { uSide: side, uEvery: layer.every, uFrom: from, uSteps: layer.steps, uCell: layer.chosen.cell });
  gl.bindVertexArray(layer.array);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, layer.steps * 2 + 2, layer.count);
};

/* ---------- Things that are always there ---------- */

// Daisies and yellow flowers in the lawn around the plants
let meadow = null;
const updateMeadow = () => {
  const key = [Math.round(bed.rx), Math.round(bed.ry)].join();
  if (meadow.key === key) return;
  meadow.key = key;
  buildInto(meadow.buffer, (geo) => {
    for (let i = 0; i < 90; i++) {
      const a = rand(71, i) * TAU;
      const out = 1.12 + (0.4 + 7 * rand(72, i) ** 1.5) / Math.min(bed.rx, bed.ry);
      const x = Math.cos(a) * bed.rx * out;
      const y = Math.sin(a) * bed.ry * out;
      const height = 0.7 + 1.3 * rand(73, i);
      const lean = [(rand(74, i) - 0.5) * 0.8, (rand(75, i) - 0.5) * 0.8];
      const at = (t) => [x + lean[0] * height * t * t, y + lean[1] * height * t * t, height * t];
      geo.sway = (z) => (z * z) / height;
      geo.glow = 0.5;
      addTube(geo, [0, 0.25, 0.5, 0.75, 1].map(at), 0.016, [96, 140, 58], 4);

      const yellow = rand(76, i) < 0.35;
      const n = unit([lean[0] * 1.6, lean[1] * 1.6, 1]);
      const u = unit(cross(n, [0, 1, 0]));
      const v = cross(n, u);
      const tip = at(1);
      const point = (b, r, up) => [0, 1, 2].map((q) => tip[q] + (u[q] * Math.cos(b) + v[q] * Math.sin(b)) * r + n[q] * up);
      const petals = yellow ? 8 : 15;
      const size = 0.17 + 0.09 * rand(77, i);
      geo.glow = 0.8;
      for (let k = 0; k < petals; k++) {
        const b = (k / petals) * TAU;
        const w = yellow ? 0.42 : 0.19;
        const color = yellow ? [250, 190, 24] : [250, 250, 246];
        addQuad(geo, point(b, size * 0.2, 0), point(b - w * 0.7, size * 0.75, 0.02), point(b, size, 0.01), point(b + w * 0.7, size * 0.75, 0.02), color);
      }
      geo.glow = 0;
      inside(geo, [...u, ...v, ...n, ...tip], () => addBall(geo, 0, 0, 0.015, size * 0.3, size * 0.3, size * 0.16, yellow ? [120, 78, 20] : [236, 178, 30], { detail: 8 }));
      geo.sway = null;
    }
  });
};

// The soil by cubes: stones, dry roots and ponds, always the same in each place
const CHUNK = 2.6;
const chunks = new Map();
const chunkBuffer = (i, j) => {
  const key = i + "," + j;
  let buffer = chunks.get(key);
  if (buffer) return buffer;
  if (chunks.size > 80) {
    for (const old of chunks.values()) freeBuffer(old);
    chunks.clear();
  }
  buffer = createBuffer(SOLID);
  chunks.set(key, buffer);
  const seed = 0.137 * i + 0.713 * j + 5.1;
  const spot = (k) => [(i + rand(seed, k)) * CHUNK, (j + rand(seed, k + 1)) * CHUNK, -0.35 - 4.3 * rand(seed, k + 2)];
  buildStill(buffer, (geo) => {
    for (let k = 0; k < 9; k++) {
      const r = 0.05 + 0.13 * rand(seed, k + 100) ** 2;
      addBall(geo, ...spot(k * 3), r * 1.3, r, r * 0.8, shade([150, 136, 120], 0.6 + 0.5 * rand(seed, k + 120)), { detail: 7 });
    }
    for (let k = 0; k < 13; k++) {
      let at = spot(k * 3 + 200);
      let a = rand(seed, k + 260) * TAU;
      const points = [at];
      for (let n = 0; n < 6; n++) {
        a += (rand(seed, k * 7 + n + 300) - 0.5) * 1.5;
        at = [at[0] + Math.cos(a) * 0.26, at[1] + Math.sin(a) * 0.26, at[2] + (rand(seed, k * 7 + n + 400) - 0.5) * 0.3];
        points.push(at);
      }
      const width = 0.01 + 0.028 * rand(seed, k + 280) ** 2;
      addTube(geo, points, (t) => width * (1.1 - 0.7 * t), shade([206, 170, 116], 0.6 + 0.5 * rand(seed, k + 290)), 5);
    }
    if (rand(seed, 500) < 0.55) {
      const [x, y] = spot(501);
      const z = -2.9 - 1.5 * rand(seed, 505);
      const r = 0.45 + 0.4 * rand(seed, 506);
      addBall(geo, x, y, z, r, r * 0.8, 0.16, [70, 160, 214], { alpha: 0.85, detail: 16 });
      addBall(geo, x - r * 0.25, y, z + 0.11, r * 0.4, r * 0.25, 0.055, [214, 240, 255], { alpha: 0.6, detail: 10 });
    }
  });
  return buffer;
};

/* ---------- Setup ---------- */

let bugBuffer = null;
let tunnelBuffer = null;
let target = null; // where the scene is drawn before the lens

const setupScene = () => {
  if (heads) return;
  heads = {};
  makeNoise();
  setupGrass();
  for (const [name, florets, drumstick] of [["near", 210, false], ["far", 60, false], ["drumstick", 190, true], ["drumstickFar", 70, true]]) {
    heads[name] = createBuffer([3, 3, 2]);
    fillBuffer(heads[name], headGeometry(florets, drumstick));
  }
  meadow = { key: "", buffer: createBuffer(SOLID) };
  bugBuffer = createBuffer(SOLID);

  const grid = [];
  const ALONG = 56, AROUND = 44;
  for (let i = 0; i < ALONG; i++)
    for (let j = 0; j < AROUND; j++)
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) grid.push((i + a) / ALONG, (j + b) / AROUND);
  tunnelBuffer = createBuffer([2]);
  fillBuffer(tunnelBuffer, new Float32Array(grid));
};

// 2 everything, 1 without the lens and with less grass, 0 also fewer pixels.
// It goes down by itself when the device can not keep up with its screen. A
// phone starts at 1, and tries 2 when it goes well.
const coarsePointer = matchMedia("(pointer: coarse)"); // a touch screen
let quality = coarsePointer.matches ? 1 : 2;
let bestQuality = 2; // lower when it was already too much
const WATCHED = 90; // frames
let frameTimes = [];
let goodTimes = 0;
const watchSpeed = (seconds) => {
  frameTimes.push(seconds);
  if (frameTimes.length < WATCHED) return;
  const sorted = frameTimes.sort((a, b) => a - b);
  const usual = sorted[Math.floor(WATCHED * 0.1)]; // the time between two frames of the screen
  const average = sorted.reduce((a, b) => a + b, 0) / WATCHED;
  const late = sorted.filter((t) => t > usual * 1.5).length / WATCHED;
  frameTimes = [];
  if (average > 0.025 || (average > 0.0185 && late > 0.15)) {
    goodTimes = 0;
    if (quality > 0) bestQuality = --quality;
  } else if (late > 0.04) goodTimes = 0;
  else if (++goodTimes >= 2 && quality < bestQuality) {
    goodTimes = 0;
    quality++;
  }
};

const prepareTarget = () => {
  const ratio = quality === 2 ? Math.min(1.5, dpr) : quality === 1 ? 1 : 0.7;
  const width = Math.round(viewW * ratio);
  const height = Math.round(viewH * ratio);
  if (target && target.width === width && target.height === height) return;
  if (target) {
    for (const t of [target.color, target.depth, target.sky.color, target.soft.color]) gl.deleteTexture(t);
    for (const b of target.buffers) gl.deleteRenderbuffer(b);
    gl.deleteFramebuffer(target.smooth);
    for (const f of [target.plain, target.sky.frame, target.soft.frame]) gl.deleteFramebuffer(f);
  }
  glCanvas.width = width;
  glCanvas.height = height;

  const texture = (inner, format, type, w = width, h = height) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, null);
    const filter = format === gl.RGBA ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const color = texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
  const depth = texture(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT);
  const plain = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);

  // smaller pictures: the sky and what is out of focus
  const small = (part) => {
    const w = Math.ceil(width / part), h = Math.ceil(height / part);
    const picture = { width: w, height: h, color: texture(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w, h), frame: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture.color, 0);
    return picture;
  };
  const sky = small(3);
  const soft = small(2);

  // drawn with smooth edges, then copied to the textures
  const smooth = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  const buffers = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([format, place]) => {
    const b = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, b);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, b);
    return b;
  });
  target = { width, height, color, depth, plain, smooth, buffers, sky, soft };
};

/* ---------- Scene ---------- */

const NO_TURN = IDENTITY.slice(0, 9);
const LAMP_REACH = 4.2; // nothing is seen farther, see lit()

const drawInto = ({ frame, width, height }) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.viewport(0, 0, width, height);
};
// A program that fills the screen, with the textures that it reads
const drawPicture = (program, values, textures = {}) => {
  useProgram(program, values);
  Object.entries(textures).forEach(([name, texture], i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(program.places[name], i);
  });
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

// me: { at, aim, under, fade } of the player. drawBugs adds the insects.
const drawScene = (plants, me, drawBugs) => {
  prepareTarget();
  rebuilds = 0;
  const under = me.under;
  const rainy = rain.amount;
  const season = calendar.tint.map((v) => (v / 255) * 0.85); // the light makes it brighter
  const light = {
    uView: eye.matrix, uEye: eye.at, uSun: daytime.light, uDay: daytime.lightColor, uAmbient: daytime.ambient, uRain: rainy, uUnder: under ? 1 : 0, uAim: me.aim,
    uFog: inDaylight(mix(mix([0.5, 0.64, 0.38], season, calendar.amount), [0.4, 0.47, 0.42], rainy)),
    uSeason: [...season, calendar.amount],
    uLamp: [me.at[0], me.at[1], me.at[2] + 0.12],
    uBed: [bed.x, bed.y, bed.rx, bed.ry], uTime: time, uMove: [0, 0, 0], uAxes: NO_TURN, uSway: 0,
  };
  const near = plants
    .map((p) => ({ p, away: Math.hypot(p.x - eye.at[0], p.y - eye.at[1]) }))
    .filter(({ p, away }) => away < (under ? 5.5 : 40) &&
      // not behind the eye
      (away < 3 || (p.x - eye.at[0]) * eye.look[0] + (p.y - eye.at[1]) * eye.look[1] > -1))
    .sort((a, b) => a.away - b.away);

  // the meshes first: they change the bound buffers
  const bodies = near.map(({ p, away }) =>
    under
      ? plantMesh(p, "under", 0, (geo) => buildUnderground(geo, p))
      : plantMesh(p, "top", away > 9 ? 1 : 0, (geo) => {
          const old = camera.scale;
          camera.scale = away > 9 ? 10 : 100; // fewer steps far away, see isFar()
          buildGreens(geo, p);
          camera.scale = old;
        }));
  if (!under) updateMeadow();
  const insects = buildInto(bugBuffer, drawBugs);
  insects.forEach(({ kind }) => bodyOf(kind));
  // room: how much the wind can move it
  const isSeen = (mesh, x = 0, y = 0, room = 0) => {
    if (!mesh.count) return false;
    const at = [mesh.at[0] + x, mesh.at[1] + y, mesh.at[2]];
    if (under && Math.hypot(...minus(at, light.uLamp)) > LAMP_REACH + mesh.radius) return false;
    return isInView(at, mesh.radius + room);
  };

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  if (!under) {
    drawInto(target.sky);
    drawPicture(PROGRAMS.sky, {
      ...light, uLook: eye.look, uRight: eye.right, uUp: eye.up, uTan: eye.tan, uAspect: viewW / viewH,
      uSunAt: daytime.sun, uMoon: daytime.moon, uTone: inDaylight([1, 1, 1]), uNight: daytime.night, uGlow: clearGlow(),
    });
  }

  drawInto({ frame: target.smooth, width: target.width, height: target.height });
  gl.clearColor(0.012, 0.008, 0.006, 1);
  gl.depthMask(true);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);

  if (under) {
    // behind everything: what is inside the soil can be seen through the wall
    gl.enable(gl.DEPTH_TEST);
    const side = unit([-me.aim[1], me.aim[0], 0]);
    useProgram(PROGRAMS.tunnel, { ...light, uRain: rain.soil, uAt: me.at, uSide: side, uTop: cross(side, me.aim) });
    drawBuffer(tunnelBuffer);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const ci = Math.floor(me.at[0] / CHUNK), cj = Math.floor(me.at[1] / CHUNK);
    const around = [];
    let made = 0;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        // the light does not get to the outer ones: they are made one by one
        const outer = Math.max(Math.abs(i), Math.abs(j)) === 2;
        if (outer && !chunks.has(`${ci + i},${cj + j}`) && made++) continue;
        around.push(chunkBuffer(ci + i, cj + j));
      }
    useProgram(PROGRAMS.solid, light);
    around.filter((mesh) => isSeen(mesh)).forEach(drawBuffer);
    near.forEach(({ p }, i) => {
      if (!isSeen(bodies[i], p.x, p.y)) return;
      setValues(PROGRAMS.solid, { uMove: [p.x, p.y, 0] });
      drawBuffer(bodies[i]);
    });
  } else {
    // from the nearest to the farthest, so that what is covered costs nothing
    gl.enable(gl.DEPTH_TEST);
    useProgram(PROGRAMS.solid, light);
    near.forEach(({ p }, i) => {
      if (!isSeen(bodies[i], p.x, p.y, 0.5)) return;
      setValues(PROGRAMS.solid, { uMove: [p.x, p.y, 0], uSway: swayOf(p, time) });
      drawBuffer(bodies[i]);
    });
    setValues(PROGRAMS.solid, { uMove: [bed.x, bed.y, 0], uSway: Math.sin(time * 1.2) * 0.04 });
    drawBuffer(meadow.buffer);

    useProgram(PROGRAMS.head, light);
    for (const { p, away } of near) {
      const shape = rowShape(p);
      if (shape.head < 0.01 || shape.stem < 0.01) continue;
      const at = stemPoint(p, shape, swayOf(p, time), 1);
      const radius = HEAD_RADIUS * p.size * shape.head;
      if (isInView(at, radius * 1.4)) drawFlowerHead(at, radius, p.seed * TAU, shape.age, p.color, away);
    }

    // thin blades around, then wider ones far away
    const side = quality === 2 ? 132 : quality === 1 ? 96 : 70;
    useProgram(PROGRAMS.grass, { ...light, uAt: me.at });
    drawGrass(grassLayers[0], side, 0.15);
    drawGrass(grassLayers[1], side, side * 0.12 * 0.32);

    const spots = new Float32Array(64);
    const [shadowX, shadowY] = daytime.shadow;
    spots.set([me.at[0] + me.at[2] * shadowX, me.at[1] + me.at[2] * shadowY, 0.2 + 0.12 * me.at[2], 0.75 / (1 + me.at[2])]);
    near.slice(0, 15).forEach(({ p }, i) => spots.set([p.x, p.y, 0.25 + p.size * 0.6, 0.5 * clamp(p.growth - 2)], (i + 1) * 4));
    useProgram(PROGRAMS.ground, { ...light, uSpots: spots });
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    drawPicture(PROGRAMS.copy, {}, { uColor: target.sky.color });
  }

  // the insects also get light from the side of the eye, or the back of the
  // player would be black
  useProgram(PROGRAMS.solid, under
    ? { ...light, uLamp: eye.at.map((v, i) => v + eye.up[i] * 0.45 + eye.look[i] * 0.2), uAim: eye.look }
    : light);
  for (const { kind, matrix } of insects) {
    setValues(PROGRAMS.solid, { uAxes: matrix.slice(0, 9), uMove: matrix.slice(9) });
    drawBuffer(bodyOf(kind));
  }
  // after the bodies, that can be seen through the wings
  setValues(PROGRAMS.solid, { uAxes: NO_TURN, uMove: [0, 0, 0] });
  drawBuffer(bugBuffer);

  // through the lens to the screen
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.smooth);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.plain);
  gl.blitFramebuffer(0, 0, target.width, target.height, 0, 0, target.width, target.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  const lens = { uUnder: under ? 1 : 0, uFade: me.fade, uBlur: quality === 2 ? target.height * 0.011 : 0 };
  if (lens.uBlur) {
    drawInto(target.soft);
    drawPicture(PROGRAMS.soften, {
      ...lens, uPixel: [1 / target.width, 1 / target.height], uFocus: Math.hypot(...minus(me.at, eye.at)),
    }, { uColor: target.color, uDepth: target.depth });
  }
  drawInto({ frame: null, width: target.width, height: target.height });
  drawPicture(PROGRAMS.lens, lens, { uColor: target.color, uSoft: target.soft.color });
};
