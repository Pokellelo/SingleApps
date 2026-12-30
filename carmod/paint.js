// Materials of the car: paint with its finishes, stripes, carbon, glass, lamps...
// One material for each name used in the Bins.

/* ---------- Finishes ---------- */

const FINISHES = {
  gloss: { metal: 0, rough: 0.42, coat: 1, coatRough: 0.03 },
  metallic: { metal: 0.65, rough: 0.38, coat: 1, coatRough: 0.03, flake: 0.55 },
  pearl: { metal: 0.25, rough: 0.35, coat: 1, coatRough: 0.03, flake: 0.25, iris: 0.3, shift: "light" },
  candy: { metal: 0.95, rough: 0.24, coat: 1, coatRough: 0.02, flake: 0.3, shift: "deep" },
  chameleon: { metal: 0.75, rough: 0.28, coat: 1, coatRough: 0.03, flake: 0.3, shift: "hue" },
  satin: { metal: 0.45, rough: 0.46, coat: 0.25, coatRough: 0.45 },
  matte: { metal: 0, rough: 0.85, coat: 0, coatRough: 1 },
  chrome: { metal: 1, rough: 0.05, coat: 0, coatRough: 0 },
};

/* ---------- Stripes and drawings ---------- */

// Drawn in two canvases: the sides (the right one above, the left one below) and
// the car seen from above. The painter works in metres.
//   side: x from the tail (0) to the nose (L), y up.  above: x the same, z across.
const LIVERIES = {
  none: null,
  racing: {
    above: (p) => { for (const z of [-0.2, 0.2]) p.band(0, z - 0.12, p.L, z + 0.12); },
  },
  offset: {
    above: (p) => { p.band(0, -0.44, p.L, -0.14); p.band(0, -0.1, p.L, -0.05); },
  },
  rocker: {
    side: (p) => {
      p.band(0, 0.27, p.L, 0.38);
      p.band(0, 0.4, p.L, 0.415);
      p.word(p.c.name.toUpperCase(), p.mid, 0.325, 0.075, p.base);
    },
  },
  hockey: {
    side: (p) => p.shape([[p.xF - 0.42, p.belt - 0.13], [p.xR + 0.3, p.belt - 0.09], [p.xR - 0.1, p.belt + 0.05], [0, p.belt + 0.02], [0, p.belt - 0.16], [p.xR, p.belt - 0.14], [p.xF - 0.42, p.belt - 0.16]]),
  },
  bee: {
    above: (p) => { p.band(0.28, -1, 0.5, 1); p.band(0.54, -1, 0.58, 1); },
    side: (p) => { p.band(0.28, 0, 0.5, 2); p.band(0.54, 0, 0.58, 2); },
  },
  twotone: {
    side: (p) => p.shape([[0, 0], [0, p.belt - 0.25], [p.xR, p.belt - 0.2], [p.xF, p.belt - 0.3], [p.L, 0.42], [p.L, 0]]),
  },
  panda: {
    side: (p) => { p.band(0, 0, p.L, 0.56); },
    above: (p) => { p.band(p.xF - 1.1, -0.7, p.xF + 0.75, 0.7); },
  },
  rally: {
    side: (p) => {
      for (let i = 0; i < 5; i++) {
        const x = p.xR + 0.35 + i * 0.32;
        p.g.globalAlpha = 1 - i * 0.13;
        p.shape([[x, 0.2], [x + 0.2, 0.2], [x + 0.62, p.belt + 0.02], [x + 0.42, p.belt + 0.02]]);
      }
      p.g.globalAlpha = 1;
      p.round(p.mid + 0.25, 0.6, 0.2, "#fff");
      p.word(p.number, p.mid + 0.25, 0.59, 0.24, "#111");
    },
    above: (p) => { p.band(p.xF - 0.2, -0.62, p.xF, 0.62); p.band(p.xF + 0.06, -0.62, p.xF + 0.14, 0.62); },
  },
  drift: {
    side: (p) => {
      p.shape([[0, 0.3], [p.xR + 0.5, 0.42], [p.mid + 0.4, 0.3], [p.xF - 0.3, 0.58], [p.xF - 0.5, 0.2], [0, 0.2]]);
      p.shape([[p.xR - 0.3, p.belt], [p.xR + 0.6, 0.62], [p.mid + 0.1, 0.72], [p.xR + 0.9, 0.52], [p.xR + 0.3, 0.55], [0, 0.66]]);
      p.word("全開", p.mid - 0.05, 0.6, 0.2, p.color, "#0c0d0f");
      p.word("LLELO SPEED", p.xR + 0.85, 0.31, 0.075, p.base);
    },
    above: (p) => {
      p.shape([[p.L, -0.7], [p.xF - 0.9, -0.15], [p.xF - 0.2, -0.05], [p.L, 0.25]]);
      p.word("全開", p.xF - 0.35, 0.34, 0.24, p.color, null, true);
    },
  },
  itasha: {
    side: (p) => {
      const pink = p.color;
      p.shape([[0, 0], [0, 1], [p.xR + 0.3, 1], [p.mid + 0.1, 0.45], [p.xF + 0.2, 0.2], [p.xF, 0]]);
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 46; i++) p.petal(rnd() * p.L, 0.2 + rnd() * 0.75, 0.03 + rnd() * 0.05, rnd() * 7, i % 3 ? "#fff" : pink);
      p.word("桜", p.xR + 0.75, 0.6, 0.36, "#fff", pink);
      p.word("SAKURA", p.xR + 1.35, 0.42, 0.13, "#fff", pink);
    },
    above: (p) => {
      let seed = 11;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 40; i++) p.petal(rnd() * p.L, rnd() * 1.6 - 0.8, 0.03 + rnd() * 0.06, rnd() * 7, i % 3 ? "#fff" : p.color);
    },
  },
  touge: {
    // like a tofu delivery car
    side: (p) => {
      p.word("自家用", p.mid + 0.2, 0.68, 0.075, p.color);
      p.word(p.c.name.toUpperCase() + " 専門店", p.mid, 0.56, 0.12, p.color);
    },
  },
  flames: {
    side: (p) => {
      const g = p.g;
      for (const [grow, color] of [[0.03, "#ffd21f"], [0, p.color]]) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(p.L, 0.1);
        g.lineTo(p.L, 1);
        const tips = [[p.mid + 0.7, 0.8], [p.mid + 0.15, 0.68], [p.mid + 0.45, 0.52], [p.mid - 0.25, 0.42], [p.mid + 0.3, 0.26]];
        let y = 0.86;
        for (const [x, ty] of tips) {
          g.bezierCurveTo(x + 0.7, y + grow, x + 0.5, ty + 0.05 + grow, x - grow * 2, ty + grow);
          g.bezierCurveTo(x + 0.4, ty - 0.01 - grow, x + 0.8, ty - 0.02 - grow, x + 0.75, ty - 0.08);
          y = ty - 0.08;
        }
        g.closePath();
        g.fill();
      }
    },
    above: (p) => {
      const g = p.g;
      for (const [grow, color] of [[0.03, "#ffd21f"], [0, p.color]]) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(p.L, -0.9);
        [-0.62, -0.32, 0, 0.32, 0.62].forEach((z, i) => {
          const x = p.xF - (i % 2 ? 0.75 : 0.4) - grow * 2;
          g.lineTo(p.xF + 0.4, z - 0.15 - grow);
          g.bezierCurveTo(p.xF, z - 0.14 - grow, p.xF - 0.2, z - 0.02 - grow, x, z);
          g.bezierCurveTo(p.xF - 0.1, z + 0.03 + grow, p.xF + 0.1, z + 0.12 + grow, p.xF + 0.4, z + 0.13);
        });
        g.lineTo(p.L, 0.9);
        g.closePath();
        g.fill();
      }
    },
  },
  checker: {
    side: (p) => {
      for (let i = 0; i < 40; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) p.band(p.xR + 0.35 + i * 0.07, 0.28 + j * 0.07, p.xR + 0.42 + i * 0.07, 0.35 + j * 0.07);
    },
    above: (p) => {
      for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) if ((i + j) % 2) p.band(p.roof[0] + i * 0.1, -1 + j * 0.1, p.roof[0] + (i + 1) * 0.1, -0.9 + j * 0.1);
    },
  },
};

const SIDE_W = 2048;
const SIDE_H = 1024;
const sideCanvas = document.createElement("canvas");
sideCanvas.width = SIDE_W;
sideCanvas.height = SIDE_H;
const aboveCanvas = document.createElement("canvas");
aboveCanvas.width = 2048;
aboveCanvas.height = 1024;
const textureOf = (canvas) => {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
let liveryNow = "";
const sideTexture = textureOf(sideCanvas);
const aboveTexture = textureOf(aboveCanvas);

const paintLivery = (c, b) => {
  const livery = LIVERIES[b.livery];
  const { L } = c;
  // the drawings are big: only when something in them changed
  const key = livery ? [b.car, b.livery, b.color, b.color2, b.number].join() : "";
  if (key === liveryNow) return;
  liveryNow = key;
  const info = {
    c, L, color: b.color2, base: b.color, number: b.number || "86",
    xF: L - c.axle, xR: L - c.axle - c.wb, mid: L - c.axle - c.wb / 2,
    belt: c.belt[Math.floor(c.belt.length / 2)][1],
    roof: [L - c.glass.backTop, L - c.glass.head],
  };
  const draw = (g, x0, y0, w, h, sx, sy, oy, mirror, fn) => {
    g.save();
    g.beginPath();
    g.rect(x0, y0, w, h);
    g.clip();
    // metres, with y up; the left side is drawn mirrored
    if (mirror) g.transform(-sx, 0, 0, -sy, x0 + w, y0 + h - oy * sy);
    else g.transform(sx, 0, 0, -sy, x0, y0 + h - oy * sy);
    const p = {
      ...info, g,
      band: (a, d, e, f) => { g.fillStyle = info.color; g.fillRect(a, d, e - a, f - d); },
      shape: (points) => {
        g.fillStyle = info.color;
        g.beginPath();
        points.forEach((q, i) => g[i ? "lineTo" : "moveTo"](q[0], q[1]));
        g.fill();
      },
      round: (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); },
      petal: (x, y, r, a, color) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.fillStyle = color;
        for (let i = 0; i < 5; i++) {
          g.rotate((Math.PI * 2) / 5);
          g.beginPath();
          g.ellipse(0, r * 0.6, r * 0.34, r * 0.55, 0, 0, 7);
          g.fill();
        }
        g.restore();
      },
      word: (text, x, y, size, color, outline, turned) => {
        g.save();
        g.translate(x, y);
        // on the hood it is read from the front of the car
        if (turned) g.transform(0, -1, -1, 0, 0, 0);
        g.scale((mirror ? -1 : 1) * 0.01, -0.01);
        g.font = `italic 900 ${size * 100}px "Arial Black", "Yu Gothic", "Hiragino Sans", "Noto Sans CJK JP", sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        // the space between the wheels
        const fit = (c.wb - 0.95) * 100;
        if (outline) { g.lineWidth = size * 14; g.lineJoin = "round"; g.strokeStyle = outline; g.strokeText(text, 0, 0, fit); }
        g.fillStyle = color;
        g.fillText(text, 0, 0, fit);
        g.restore();
      },
    };
    fn(p);
    g.restore();
  };
  const s = sideCanvas.getContext("2d");
  s.clearRect(0, 0, SIDE_W, SIDE_H);
  const a = aboveCanvas.getContext("2d");
  a.clearRect(0, 0, 2048, 1024);
  if (livery?.side) for (const left of [false, true]) draw(s, 0, left ? SIDE_H / 2 : 0, SIDE_W, SIDE_H / 2, SIDE_W / L, SIDE_H / 2 / 1.25, 0, left, livery.side);
  if (livery?.above) draw(a, 0, 0, 2048, 1024, 2048 / L, 512, 1, false, livery.above);
  sideTexture.needsUpdate = true;
  aboveTexture.needsUpdate = true;
};

/* ---------- Lights that are off cost nothing ---------- */

THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  .replaceAll("RE_Direct( directLight,", "if ( directLight.visible ) RE_Direct( directLight,")
  // a surface that looks away from the light is dark already: no need of its shadow
  .replaceAll("( directLight.visible && receiveShadow ) ? getShadow( directional", "( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0. ) ? getShadow( directional");

/* ---------- The paint shader ---------- */

const paintShared = {
  uSide: { value: sideTexture },
  uAbove: { value: aboveTexture },
  uL: { value: 4.3 },
};

const paintMaterial = (livery = true) => {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, clearcoat: 1 });
  const u = {
    ...paintShared,
    uLivery: { value: livery ? 1 : 0 },
    uCarbon: { value: 0 },
    uFlake: { value: 0 },
    uShift: { value: new THREE.Color() },
    uShiftOn: { value: 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRest; varying vec3 vRestN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position; vRestN = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vRest; varying vec3 vRestN;
        uniform sampler2D uSide, uAbove;
        uniform float uL, uLivery, uCarbon, uFlake, uShiftOn;
        uniform vec3 uShift;
        float hash3(vec3 p) { p = fract(p * 0.3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 an = abs(vRestN);
        bool onSide = an.z > an.y * .8 && an.z > an.x;
        float carbonRough = 0.;
        if (uCarbon > .5) {
          vec2 w = (onSide ? vRest.xy : an.x > an.y ? vRest.zy : vRest.xz) * 260.;
          vec2 cell = floor(w);
          float over = step(1.5, mod(cell.x + cell.y, 4.));
          vec2 f = fract(w) - .5;
          float thread = over > .5 ? 1. - f.x * f.x * 2.2 : 1. - f.y * f.y * 2.2;
          float far = clamp(length(fwidth(w)) * 1.1 - .25, 0., 1.);
          float tone = mix(mix(.012, .075, over) * thread, .035, far);
          diffuseColor.rgb = vec3(tone);
          carbonRough = mix((over - .5) * .25, 0., far);
        } else if (uLivery > .5) {
          vec4 t;
          if (onSide) {
            float k = vRest.x / uL + .5;
            float y = clamp(vRest.y / 1.25, .002, .998) * .5;
            t = texture2D(uSide, vRestN.z > 0. ? vec2(k, .5 + y) : vec2(1. - k, y));
          } else t = texture2D(uAbove, vec2(clamp(vRest.x / uL + .5, .01, .99), vRest.z * .5 + .5));
          diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, t.a);
        }
        if (uFlake > 0. && uCarbon < .5) {
          vec3 q = vRest * 700.;
          float far = clamp(1.6 - length(fwidth(q)) * .8, 0., 1.);
          diffuseColor.rgb *= 1. + (hash3(floor(q)) - .45) * uFlake * far;
        }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + carbonRough, .04, 1.);")
      .replace("#include <lights_physical_fragment>", `
        if (uShiftOn > .5 && uCarbon < .5) {
          float turn = 1. - abs(dot(normal, normalize(vViewPosition)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uShift, smoothstep(.08, .75, turn));
        }
        #include <lights_physical_fragment>`);
  };
  return m;
};

/* ---------- Small textures ---------- */

const patternTexture = (size, metres, draw) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"), size);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const GRILLES = {
  mesh: patternTexture(64, 0.024, (g, s) => {
    g.fillStyle = "#030303";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "#3b3d40";
    g.lineWidth = 9;
    g.beginPath();
    for (const k of [-s, 0, s]) { g.moveTo(k, 0); g.lineTo(k + s, s); g.moveTo(k + s, 0); g.lineTo(k, s); }
    g.stroke();
  }),
  slats: patternTexture(64, 0.026, (g, s) => {
    g.fillStyle = "#050505";
    g.fillRect(0, 0, s, s);
    const f = g.createLinearGradient(0, 0, 0, s * 0.45);
    f.addColorStop(0, "#77797c");
    f.addColorStop(1, "#1b1c1e");
    g.fillStyle = f;
    g.fillRect(0, 0, s, s * 0.45);
  }),
  bars: patternTexture(64, 0.03, (g, s) => {
    g.fillStyle = "#050505";
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#6a6c70";
    g.fillRect(0, 0, s * 0.3, s);
  }),
  comb: patternTexture(128, 0.045, (g, s) => {
    g.fillStyle = "#040404";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "#3a3c3f";
    g.lineWidth = 12;
    const h = s / 2;
    for (const [x, y] of [[h, h], [0, 0], [s, 0], [0, s], [s, s]]) {
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos((k * Math.PI) / 3) * s * 0.32, y + Math.sin((k * Math.PI) / 3) * s * 0.32);
      g.closePath();
      g.stroke();
    }
  }),
  // the same comb, in metal
  bright: patternTexture(128, 0.05, (g, s) => {
    g.fillStyle = "#050505";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "#e4e7ea";
    g.lineWidth = 11;
    g.beginPath();
    for (const k of [-s, 0, s]) { g.moveTo(k, 0); g.lineTo(k + s, s); g.moveTo(k + s, 0); g.lineTo(k, s); }
    g.stroke();
  }),
  plain: patternTexture(8, 0.02, (g, s) => {
    g.fillStyle = "#08090a";
    g.fillRect(0, 0, s, s);
  }),
  cooler: patternTexture(64, 0.02, (g, s) => {
    g.fillStyle = "#8d9296";
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#3d4144";
    g.fillRect(0, s * 0.62, s, s * 0.38);
    g.fillStyle = "#5d6266";
    for (let i = 0; i < 4; i++) g.fillRect((i * s) / 4, 0, 5, s * 0.62);
  }),
};
const redLens = patternTexture(64, 0.02, (g, s) => {
  g.fillStyle = "#fff";
  g.fillRect(0, 0, s, s);
  g.fillStyle = "rgba(0,0,0,.28)";
  g.fillRect(0, 0, s, 9);
  g.fillRect(0, 0, 9, s);
});
const fabricTexture = patternTexture(64, 0.012, (g, s) => {
  g.fillStyle = "#bbb";
  g.fillRect(0, 0, s, s);
  g.fillStyle = "#777";
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * 16, j * 16, 16, 16);
});

/* ---------- All the materials ---------- */

const standard = (color, rough = 0.6, metal = 0, more = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...more });
const glassy = (color, opacity, more = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.04, metalness: 0, transparent: true, forceSinglePass: true, opacity, specularIntensity: 1, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide, ...more });
const lamp = (color, more = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04, emissive: color, emissiveIntensity: 0, side: THREE.DoubleSide, ...more });

// In the place of a drawing that comes later: with a map from the start, the
// shader is always the same one
const BLANK = new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 4, height: 4 }));
BLANK.colorSpace = THREE.SRGBColorSpace;

const mats = {
  paint: paintMaterial(), hood: paintMaterial(), roof: paintMaterial(), trunk: paintMaterial(),
  // parts that are not in their place of the drawing: without stripes
  part: paintMaterial(false), wing: paintMaterial(false), kit: paintMaterial(false), mirror: paintMaterial(false),
  handle: paintMaterial(false), roofwing: paintMaterial(false),
  carbon: paintMaterial(false), overfender: paintMaterial(false),
  seam: standard(0x0b0b0c, 0.9),
  black: standard(0x121314, 0.75),
  gloss: standard(0x050506, 0.12, 0, { envMapIntensity: 0.8 }),
  under: standard(0x141516, 0.95),
  under2: standard(0x0c0c0d, 1),
  dark: new THREE.MeshBasicMaterial({ color: 0x050506, side: THREE.DoubleSide }),
  mirrorGlass: standard(0xdde4e8, 0.03, 1), mirrorBlue: standard(0x5c9bcb, 0.03, 1),
  chrome: standard(0xf2f4f6, 0.08, 1),
  steel: standard(0xb9bdc1, 0.28, 1),
  alloy: standard(0x9da2a7, 0.45, 0.9),
  darkSteel: standard(0x35373a, 0.45, 0.9),
  gold: standard(0xd0a03c, 0.28, 1),
  rubber: standard(0x111213, 0.88),
  red: standard(0xc4161c, 0.4, 0.1),
  blue: standard(0x1f55d0, 0.4, 0.2),
  yellow: standard(0xf4c20d, 0.45, 0.1),
  white: standard(0xf4f4f2, 0.5),
  mesh: standard(0xffffff, 0.6, 0.3, { map: GRILLES.mesh }),
  comb: standard(0xffffff, 0.6, 0.3, { map: GRILLES.comb }),
  slats: standard(0xffffff, 0.4, 0.4, { map: GRILLES.slats }),
  bars: standard(0xffffff, 0.4, 0.4, { map: GRILLES.bars }),
  // the grilles of the front, that can be changed: see paintCar()
  grille: standard(0xffffff, 0.6, 0.3, { map: GRILLES.mesh }),
  intake: standard(0xffffff, 0.6, 0.3, { map: GRILLES.mesh }),
  cooler: standard(0xffffff, 0.4, 0.7, { map: GRILLES.cooler }),
  glass: glassy(0x0c1216, 0.34), glassSide: glassy(0x0c1216, 0.38), roofGlass: glassy(0x05080a, 0.86),
  lens: glassy(0xffffff, 0.16),
  lensAmber: lamp(0xe8720c), lensClear: lamp(0xd9dcdf, { emissive: 0xffffff }),
  lensRed: lamp(0xb50d12, { map: redLens, emissive: 0xff1208, emissiveMap: redLens }),
  lensDark: lamp(0x1a0506, { emissive: 0xff1208 }),
  // three on each side, that light up one after the other
  ...Object.fromEntries(["R0", "R1", "R2", "L0", "L1", "L2"].map((k) => ["seq" + k, lamp(0xb50d12, { map: redLens, emissive: 0xff1208, emissiveMap: redLens })])),
  housing: standard(0x8f9498, 0.22, 0.95),
  bulb: new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.15, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0 }),
  halo: new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0 }),
  strip: new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0 }),
  fogbulb: new THREE.MeshStandardMaterial({ color: 0xf5f2d8, roughness: 0.2, emissive: 0xffffff, emissiveIntensity: 0 }),
  neon: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  cabinLed: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  fabric: standard(0x17181a, 0.95, 0, { bumpMap: fabricTexture, bumpScale: 0.4 }),
  headliner: standard(0xa5a19a, 0.95), trim: standard(0x4a4d52, 0.85), dash: standard(0x383b3f, 0.75),
  carpet: standard(0x2c2e31, 1), seat: standard(0x3a3d42, 0.85), seat2: standard(0xb3161b, 0.8, 0, { map: BLANK }),
  screen: new THREE.MeshBasicMaterial({ color: 0x2a3a44 }),
  gauges: new THREE.MeshBasicMaterial({ map: BLANK, color: 0xffffff }),
  plate: new THREE.MeshStandardMaterial({ map: BLANK, color: 0xffffff, roughness: 0.5 }),
  belts: standard(0xc4161c, 0.7), cage: standard(0xc4161c, 0.35, 0.2),
  engineTop: standard(0xc4161c, 0.45, 0.2),
  rim: standard(0xb9bdc1, 0.25, 0.9), rimLip: standard(0xe8ebee, 0.08, 1), rimDark: standard(0x1a1b1d, 0.6, 0.5),
  bolt: standard(0xd8dcdf, 0.2, 1), lug: standard(0xc4161c, 0.22, 0.75), tire: standard(0x141516, 0.92), tireText: standard(0xffffff, 0.9, 0, { map: BLANK, transparent: true, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2 }),
  tireLine: standard(0xf0efe9, 0.8), disc: standard(0x9b9fa3, 0.35, 1), discDark: standard(0x4b4d50, 0.5, 0.5), caliper: standard(0xc4161c, 0.35, 0.1),
  titanium: standard(0xffffff, 0.22, 1, { vertexColors: false }), tip: standard(0xd7dbde, 0.12, 1),
  sticker: standard(0xffffff, 0.6, 0, { map: BLANK, transparent: true, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -4 }),
};

// Burnt titanium: colors along the pipe
mats.titanium.map = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  const f = g.createLinearGradient(0, 0, 0, 256);
  ["#2b63d9", "#4a3fc0", "#8a3aa8", "#c0603a", "#d9a441", "#cfc9bd", "#c9ccd0"].forEach((k, i) => f.addColorStop(i / 6, k));
  g.fillStyle = f;
  g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// skin: "body" (like the car), "carbon", "black", "chrome", or a color of its own
const setPaint = (m, color, finishId, skin = "body") => {
  if (skin[0] === "#") [color, skin] = [skin, "body"];
  if (skin === "chrome") [color, finishId, skin] = ["#eef1f3", "chrome", "body"];
  const f = FINISHES[skin === "body" ? finishId : "gloss"] ?? FINISHES.gloss;
  const u = m.userData.u;
  u.uCarbon.value = skin === "carbon" ? 1 : 0;
  m.color.set(skin === "black" ? 0x08090a : color);
  m.metalness = skin === "carbon" ? 0.35 : f.metal;
  m.roughness = skin === "carbon" ? 0.42 : f.rough;
  // never 0: that would be another shader
  m.clearcoat = Math.max(f.coat, 0.001);
  m.clearcoatRoughness = f.coatRough;
  m.iridescence = f.iris ?? 0;
  u.uFlake.value = f.flake ?? 0;
  u.uShiftOn.value = f.shift && skin === "body" ? 1 : 0;
  if (f.shift) {
    const base = new THREE.Color(color);
    const hsl = base.getHSL({});
    if (f.shift === "hue") u.uShift.value.setHSL((hsl.h + 0.36) % 1, Math.max(0.7, hsl.s), clamp(hsl.l, 0.3, 0.5));
    if (f.shift === "deep") u.uShift.value.copy(base).multiplyScalar(0.18);
    if (f.shift === "light") u.uShift.value.copy(base).lerp(new THREE.Color(0xffffff), 0.16);
  }
};
