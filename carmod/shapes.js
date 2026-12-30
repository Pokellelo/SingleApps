// Small builders of geometry shared by the wheels, the wings, the interior...

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Matrix from place, turns (in the order z, y, x) and size
const put3 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "ZYX")), V(sx, sy, sz));

const roundBox = (w, h, d, r = 0.01, seg = 2) => new THREE.RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (r0, r1, h, seg = 24, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);
const pipe = (points, r, seg = 10, steps = points.length * 8, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p)), closed, "catmullrom", 0.3), steps, r, seg, closed);

// Straight bar between two points
const bar = (a, b, r, seg = 10) => {
  const from = V(...a);
  const to = V(...b);
  const g = cyl(r, r, from.distanceTo(to), seg);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
  g.applyQuaternion(q);
  const m = from.add(to).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
};

// Turned on a lathe: points [radius, along], around the z axis
const turned = (points, seg = 48) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(Math.max(p[0], 1e-5), p[1])), seg).rotateX(Math.PI / 2);

// Skin through closed sections, each one a list of [x, y, z]. smooth: the corners
// of the section are round. Without it each side is flat.
const loft = (sections, { smooth = false, caps = true } = {}) => {
  const p = [];
  const idx = [];
  const n = sections[0].length;
  const rows = sections.length;
  if (smooth) {
    for (const s of sections) for (const q of s) p.push(...q);
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = i * n + j;
        const b = i * n + ((j + 1) % n);
        idx.push(a, b, a + n, b, b + n, a + n);
      }
  } else {
    for (let j = 0; j < n; j++) {
      const start = p.length / 3;
      for (const s of sections) p.push(...s[j], ...s[(j + 1) % n]);
      for (let i = 0; i < rows - 1; i++) {
        const a = start + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  if (caps) {
    for (const [s, flip] of [[sections[0], false], [sections[rows - 1], true]]) {
      const start = p.length / 3;
      const m = s.reduce((t, q) => [t[0] + q[0] / n, t[1] + q[1] / n, t[2] + q[2] / n], [0, 0, 0]);
      p.push(...m);
      for (const q of s) p.push(...q);
      for (let j = 0; j < n; j++) {
        const a = start + 1 + j;
        const b = start + 1 + ((j + 1) % n);
        if (flip) idx.push(start, a, b);
        else idx.push(start, b, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// Open skin through rows of points. smooth: one round surface; without it there is an
// edge in each row. closed: each row is a loop
const sheet = (rows, { smooth = true, closed = false } = {}) => {
  const p = [];
  const idx = [];
  const n = rows[0].length;
  const band = (a, b) => {
    for (let j = 0; j < (closed ? n : n - 1); j++) {
      const k = (j + 1) % n;
      idx.push(a + j, a + k, b + j, a + k, b + k, b + j);
    }
  };
  if (smooth) {
    for (const r of rows) for (const q of r) p.push(...q);
    for (let i = 0; i < rows.length - 1; i++) band(i * n, (i + 1) * n);
  } else {
    for (let i = 0; i < rows.length - 1; i++) {
      const a = p.length / 3;
      for (const q of [...rows[i], ...rows[i + 1]]) p.push(...q);
      band(a, a + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// Polygon [a, b] with round corners, as a loop of points
const roundLoop = (points, r, steps = 5) => {
  const out = [];
  points.forEach((q, i) => {
    const before = points[(i + points.length - 1) % points.length];
    const after = points[(i + 1) % points.length];
    const to = (e) => {
      const l = Math.hypot(e[0] - q[0], e[1] - q[1]);
      const k = Math.min(r, l * 0.45) / l;
      return [mix(q[0], e[0], k), mix(q[1], e[1], k)];
    };
    const [a, b] = [to(before), to(after)];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      out.push([0, 1].map((o) => a[o] * (1 - t) ** 2 + 2 * q[o] * t * (1 - t) + b[o] * t * t));
    }
  });
  return out;
};

// Section of a wing, from the leading edge: [back, up] for a chord of 1
const FOIL = [];
for (let i = 0; i <= 10; i++) {
  const x = (1 - Math.cos((i / 10) * Math.PI)) / 2;
  FOIL.push([x, 0.052 * Math.sqrt(x) * (1 - x) * 2.2 + 0.006 + 0.05 * x * x]);
}
for (let i = 9; i >= 1; i--) {
  const x = (1 - Math.cos((i / 10) * Math.PI)) / 2;
  FOIL.push([x, -0.085 * Math.sqrt(x) * (1 - x) * 2 - 0.004 + 0.05 * x * x]);
}

// A wing across the car. at(z) gives [x, y] of the leading edge, chord(z), angle(z)
const wingAcross = (span, at, chord, angle, steps = 24, thick = 1) => {
  const sections = [];
  for (let i = 0; i <= steps; i++) {
    const z = mix(-span / 2, span / 2, i / steps);
    const [x, y] = at(z);
    const l = typeof chord === "function" ? chord(z) : chord;
    const a = typeof angle === "function" ? angle(z) : angle;
    sections.push(FOIL.map(([u, v]) => {
      const back = u * l;
      const up = v * l * thick;
      return [x - back * Math.cos(a) + up * Math.sin(a), y + back * Math.sin(a) + up * Math.cos(a), z];
    }));
  }
  return loft(sections, { smooth: true });
};

// Flat plate with a shape [x, y], thick along z
const plate = (points, thick, z = 0, bevel = 0) => {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 });
  return g.translate(0, 0, z - thick / 2);
};

// A canvas as a texture, for plates, gauges, stickers...
const drawn = (w, h, draw) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
