// Rims, tires and brakes. Each wheel is made around the z axis, with its face to +z.

// A spoke from the hub to the rim: width, height of the face and thickness by radius
const spoke = (r0, r1, width, face, thick, bevel = 0.006, bend = 0, steps = 10) => {
  const sections = [];
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const r = mix(r0, r1, k);
    const w = width(k) / 2;
    const z = face(k);
    const b = Math.min(bevel, w * 0.5);
    const x = bend * k * k;
    sections.push([[x - w, r, z - thick], [x - w, r, z - b], [x - w + b, r, z], [x + w - b, r, z], [x + w, r, z - b], [x + w, r, z - thick]]);
  }
  return loft(sections);
};

const around = (bins, material, geo, n, offset = 0) => {
  for (let i = 0; i < n; i++) bins.add("w", material, geo, put3(0, 0, 0, 0, 0, offset + (i / n) * Math.PI * 2));
};

// w: width. dish: how deep the center is (0 flush, more is deeper)
const RIMS = {
  stock: (b, R, w, z) => around(b, "rim", spoke(0.045, R, (k) => mix(0.075, 0.062, k), (k) => z - 0.01 + 0.012 * k, 0.03, 0.01), 5),
  six: (b, R, w, z) => around(b, "rim", spoke(0.04, R, (k) => mix(0.05, 0.066, k * k), (k) => z - 0.026 + 0.03 * Math.sin(k * 1.5), 0.035, 0.009), 6),
  twin: (b, R, w, z) => {
    for (const s of [-1, 1]) {
      const g = spoke(0.05, R, (k) => mix(0.022, 0.024, k), (k) => z - 0.03 + 0.034 * k, 0.03, 0.005, s * 0.012);
      around(b, "rim", g.translate(s * 0.017, 0, 0), 6);
    }
  },
  ten: (b, R, w, z) => around(b, "rim", spoke(0.045, R, (k) => mix(0.026, 0.03, k), (k) => z - 0.02 + 0.022 * k, 0.03, 0.006), 10),
  meister: (b, R, w, z) => {
    around(b, "rim", spoke(0.04, R * 0.86, (k) => mix(0.07, 0.085, k), (k) => z - 0.055 + 0.008 * k, 0.03, 0.012), 5);
    b.add("w", "rim", turned([[R * 0.8, z - 0.075], [R * 0.8, z - 0.05], [R * 0.9, z - 0.05], [R * 0.9, z - 0.075]]));
    around(b, "bolt", cyl(0.0042, 0.0042, 0.012, 6).rotateX(Math.PI / 2).translate(0, R * 0.855, z - 0.046), 25);
  },
  mesh: (b, R, w, z) => {
    for (const s of [-1, 1]) around(b, "rim", spoke(0.05, R * 0.86, () => 0.0125, (k) => z - 0.045 + 0.012 * Math.sin(k * 3), 0.02, 0.003, s * 0.085, 12), 16);
    b.add("w", "rim", turned([[R * 0.82, z - 0.065], [R * 0.82, z - 0.036], [R * 0.9, z - 0.036], [R * 0.9, z - 0.065]]));
    around(b, "bolt", cyl(0.0042, 0.0042, 0.012, 6).rotateX(Math.PI / 2).translate(0, R * 0.865, z - 0.032), 30);
  },
  eight: (b, R, w, z) => {
    around(b, "rim", spoke(0.05, R * 0.95, (k) => 0.045 - 0.018 * Math.sin(k * Math.PI) , (k) => z - 0.05 + 0.012 * k, 0.03, 0.012), 8);
    b.add("w", "rim", turned([[0, z - 0.04], [0.06, z - 0.042], [0.07, z - 0.06]]));
  },
  star: (b, R, w, z) => {
    for (const s of [-1, 1]) {
      around(b, "rim", spoke(0.045, R, (k) => mix(0.05, 0.02, k), (k) => z - 0.02 + 0.022 * k, 0.03, 0.007, s * 0.048), 5);
    }
  },
  multi: (b, R, w, z) => around(b, "rim", spoke(0.05, R, (k) => mix(0.012, 0.018, k), (k) => z - 0.028 + 0.032 * k * k, 0.028, 0.004), 20),
  fan: (b, R, w, z) => {
    b.add("w", "rim", turned([[0.0, z - 0.004], [0.1, z - 0.006], [R * 0.72, z + 0.006], [R * 0.75, z - 0.004]]));
    const blade = spoke(R * 0.72, R * 0.99, () => 0.034, (k) => z + 0.004 - 0.006 * k, 0.004, 0.001, 0.02, 4).rotateZ(0);
    around(b, "rim", blade, 24);
    b.add("w", "rimDark", turned([[R * 0.6, z - 0.03], [R, z - 0.03]]));
  },
  fuchs: (b, R, w, z) => {
    around(b, "rim", spoke(0.03, R * 0.93, (k) => 0.05 + 0.105 * Math.sin(Math.min(1, k * 1.05) * 2.2) * k, (k) => z - 0.03 + 0.012 * k, 0.03, 0.012), 5);
    b.add("w", "rimDark", turned([[0.05, z - 0.062], [R * 0.95, z - 0.062]]));
  },
  torque: (b, R, w, z) => {
    around(b, "rim", spoke(0.05, R * 0.93, (k) => mix(0.045, 0.085, k * k), (k) => z - 0.055 + 0.028 * Math.sin((1 - k) * 1.4), 0.04, 0.014), 5);
    b.add("w", "chrome", turned([[0, z + 0.004], [0.028, z], [0.034, z - 0.05]]));
  },
  split: (b, R, w, z) => {
    for (const s of [-1, 1]) {
      const g = spoke(0.05, R, (k) => mix(0.03, 0.028, k), (k) => z - 0.02 + 0.024 * k, 0.034, 0.007, s * 0.014);
      around(b, "rim", g.translate(s * 0.024, 0, 0), 5);
    }
  },
  steel: (b, R, w, z) => {
    b.add("w", "rim", turned([[0, z - 0.03], [0.045, z - 0.03], [0.07, z - 0.055], [0.11, z - 0.03], [R * 0.72, z - 0.045], [R * 0.95, z - 0.075], [R, z - 0.07]]));
    around(b, "rimDark", new THREE.CircleGeometry(0.017, 16).scale(1.5, 1, 1).translate(0, R * 0.75, z - 0.045), 12);
    b.add("w", "chrome", turned([[0, z - 0.008], [0.03, z - 0.012], [0.04, z - 0.03]]));
  },
};

// A second star over the rim, that keeps turning when the wheel stops. R: how far it
// goes, z: over the spokes
const SPINNERS = {
  blades: (add, R, z) => {
    for (let i = 0; i < 3; i++) add("chrome", spoke(0.012, R, (k) => (k < 0.6 ? mix(0.03, 0.085, (k / 0.6) ** 1.6) : mix(0.085, 0.006, ((k - 0.6) / 0.4) ** 1.7)), (k) => z + 0.012 - 0.006 * k, 0.007, 0.01, 0.09, 18), put3(0, 0, 0, 0, 0, (i / 3) * Math.PI * 2));
  },
  star: (add, R, z) => {
    for (let i = 0; i < 5; i++) add("chrome", spoke(0.012, R, (k) => 0.062 * (1 - k) + 0.004, (k) => z + 0.014 - 0.007 * k, 0.007, 0.012), put3(0, 0, 0, 0, 0, (i / 5) * Math.PI * 2));
  },
  daggers: (add, R, z) => {
    for (let i = 0; i < 4; i++) {
      const p = put3(0, 0, 0, 0, 0, (i / 4) * Math.PI * 2);
      add("chrome", spoke(0.012, R * 0.34, () => 0.018, () => z + 0.012, 0.007, 0.005), p);
      add("chrome", spoke(R * 0.34, R, (k) => (k < 0.25 ? mix(0.02, 0.07, k * 4) : mix(0.07, 0.003, (k - 0.25) / 0.75)), (k) => z + 0.013 - 0.005 * k, 0.007, 0.014, 0, 16), p);
    }
  },
};

const TIRES = {
  sport: {}, semi: { slick: 1 }, stretch: { stretch: 1 }, letters: { text: "#f2f1ec" }, whitewall: { line: 0.028 },
  redline: { line: 0.008, color: 0xd01c1c }, drag: { slick: 1, tall: 0.02, wide: 1.25, text: "#f2c21a" }, cross: { knobs: 1, tall: 0.022 },
};

const tireTexts = {};
const tireText = (color) =>
  (tireTexts[color] ??= drawn(1024, 1024, (g, s) => {
    g.translate(s / 2, s / 2);
    g.fillStyle = color;
    g.font = `900 ${s * 0.062}px "Arial Black", Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    ["LLELO", "SINGLE APPS", "CARMOD"].forEach((word, i) => {
      const step = 0.135;
      [...word].forEach((l, k) => {
        g.save();
        g.rotate((i * Math.PI * 2) / 3 + (k - (word.length - 1) / 2) * step);
        g.fillText(l, 0, -s * 0.44);
        g.restore();
      });
    });
  }));

const treadTexture = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#000";
  g.lineWidth = 9;
  for (const y of [38, 64, 90]) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(20, 0); g.lineTo(60, 40); g.moveTo(20, 128); g.lineTo(60, 88);
  g.stroke();
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(34, 1);
  return t;
})();
mats.tread = standard(0x151617, 0.95, 0, { bumpMap: treadTexture, bumpScale: 3 });

// Geometry of one wheel. inches: size of the rim. R: radius of the tire
const wheelBins = ({ style, inches, R, width, tire, dish = 0, brakes = "stock", lugs = "stock", spinner = "none" }) => {
  const bins = new Bins();
  const t = TIRES[tire] ?? {};
  const rim = Math.min((inches * 0.0254) / 2, R - 0.035);
  const outer = R + (t.tall ?? 0) * 0.5;
  const w = width * (t.wide ?? 1);
  const face = width / 2;
  const deep = ["meister", "mesh", "eight", "torque"].includes(style);
  const z = face - 0.012 - dish * (deep ? 1 : 0.7);

  // barrel and lip
  bins.add("w", deep ? "rimLip" : "rim", turned([
    [rim + 0.008, face], [rim + 0.012, face - 0.006], [rim + 0.002, face - 0.012], [rim - 0.008, face - 0.018],
    [rim - 0.014, z - 0.03], [rim - 0.03, z - 0.075], [rim - 0.034, -face + 0.03], [rim + 0.008, -face],
  ], 64));
  bins.add("w", "rim", turned([[0, z - 0.008], [0.028, z - 0.01], [0.034, z - 0.018], [0.062, z - 0.024], [0.07, z - 0.07]], 40));
  RIMS[style]?.(bins, rim - 0.01, width, z);
  // the nuts. Under a spinner there is no room for the long ones
  const nut = (m, points, seg = 6) => around(bins, m, turned(points.map(([r, k]) => [r, z + k]), seg).translate(0, 0.046, 0), 5);
  if (lugs === "stock") around(bins, "bolt", cyl(0.0075, 0.0075, 0.02, 6).rotateX(Math.PI / 2).translate(0, 0.046, z - 0.014), 5);
  else if (spinner !== "none") nut("lug", [[0.0092, -0.024], [0.0092, -0.002], [0.006, 0.0], [0, 0.0]]);
  else if (lugs === "spike") {
    nut("lug", [[0.0098, -0.024], [0.0098, 0.012], [0.0085, 0.014]]);
    nut("lug", [[0.0085, 0.013], [0.0078, 0.02], [0.0008, 0.05], [0, 0.05]], 16);
  } else {
    // long and open
    nut("lug", [[0.0098, -0.024], [0.0098, 0.028], [0.0085, 0.031], [0.0058, 0.031], [0.0058, 0.016]], 10);
    nut("rimDark", [[0.0059, 0.017], [0, 0.017]], 10);
  }
  if (spinner !== "none") {
    const add = (m, g, p) => bins.add("s", m, g, p);
    SPINNERS[spinner]?.(add, rim - 0.034, z);
    add("chrome", turned([[0.036, z + 0.003], [0.036, z + 0.014], [0.028, z + 0.022], [0.012, z + 0.027], [0, z + 0.027]], 36));
  }

  // tire
  const tw = w / 2;
  const bead = t.stretch ? face * 1.0 : Math.min(face, tw);
  const tread = t.stretch ? tw * 0.8 : tw;
  const side = [
    [rim + 0.001, bead - 0.012], [rim + 0.01, bead + 0.001], [mix(rim, outer, 0.45), t.stretch ? mix(bead, tread, 0.45) : tw + 0.008],
    [mix(rim, outer, 0.8), t.stretch ? tread + 0.004 : tw + 0.003], [outer - 0.012, tread - 0.008], [outer - 0.003, tread - 0.022],
  ];
  const curveSide = new THREE.SplineCurve(side.map((p) => new THREE.Vector2(...p))).getPoints(14).map((p) => [p.x, p.y]);
  bins.add("w", "tire", turned(curveSide, 64));
  bins.add("w", "tire", turned([...curveSide].reverse().map(([r, a]) => [r, -a]), 64));
  bins.add("w", t.slick ? "tire" : "tread", turned([[outer - 0.003, tread - 0.022], [outer, tread * 0.5], [outer, -tread * 0.5], [outer - 0.003, -tread + 0.022]], 72));
  if (t.knobs) around(bins, "tire", roundBox(0.03, 0.014, tread * 1.9, 0.003).translate(0, outer, 0), 34);
  if (t.line) {
    const r = mix(rim, outer, 0.42);
    const zz = (t.stretch ? tread : tw) + 0.0085;
    bins.add("w", "tireLine", turned([[r - t.line / 2, zz - 0.001], [r + t.line / 2, zz - 0.0005]], 64));
  }
  if (t.text) {
    const r = mix(rim, outer, 0.52);
    const h = (outer - rim) * 0.62;
    const ring = new THREE.RingGeometry(r - h / 2, r + h / 2, 64, 1);
    const uv = ring.attributes.uv;
    const pos = ring.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const a = Math.atan2(pos.getY(i), pos.getX(i));
      const rr = Math.hypot(pos.getX(i), pos.getY(i)) > r ? 0.482 : 0.398;
      uv.setXY(i, 0.5 + Math.cos(a) * rr, 0.5 + Math.sin(a) * rr);
    }
    bins.add("w", "tireText", ring.translate(0, 0, tw + 0.0095));
  }

  // brake: it does not turn, but the wheels do not either
  const big = brakes !== "stock";
  const disc = rim * (big ? 0.92 : 0.8);
  bins.add("b", brakes === "ceramic" ? "discDark" : "disc", turned([[0.07, z - 0.085], [disc, z - 0.085], [disc, z - 0.11], [0.07, z - 0.11]], 48));
  bins.add("b", "darkSteel", turned([[0, z - 0.06], [0.07, z - 0.06], [0.075, z - 0.09]], 32));
  if (brakes === "drilled" || brakes === "ceramic") {
    const hole = new THREE.CircleGeometry(0.0042, 10).translate(0, 0, z - 0.0845);
    for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) {
      const a = ((i + k * 0.22) / 16) * Math.PI * 2;
      const r = mix(0.6, 0.93, k / 3) * disc;
      bins.add("b", "black", hole, put3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
  }
  if (brakes === "slotted") {
    const cut = roundBox(disc * 0.36, 0.0052, 0.002, 0.0008).rotateZ(0.5).translate(disc * 0.76, 0, z - 0.0848);
    for (let i = 0; i < 12; i++) bins.add("b", "black", cut, put3(0, 0, 0, 0, 0, (i / 12) * Math.PI * 2));
  }
  const cal = [];
  const long = big ? 0.56 : 0.42;
  for (let i = 0; i <= 10; i++) {
    const a = mix(-long, long, i / 10);
    const [r0, r1] = [disc * (big ? 0.6 : 0.66), disc + 0.008];
    cal.push([[r0, z - 0.066], [r1, z - 0.06], [r1, z - 0.125], [r0, z - 0.12]].map(([r, zz]) => [Math.cos(a) * r, Math.sin(a) * r, zz]));
  }
  bins.add("b", "caliper", loft(cal));
  return bins;
};
