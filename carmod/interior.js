// What is inside: seats, dashboard, wheel, cage, and the engine with its filters
// and turbos. It uses the same Bins as the body.

const gaugeTexture = drawn(512, 160, (g, w, h) => {
  g.fillStyle = "#050607";
  g.fillRect(0, 0, w, h);
  for (const [x, r, max] of [[90, 58, 8], [256, 72, 9], [422, 58, 6]]) {
    g.strokeStyle = "#e8ecef";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, h / 2, r, 0, 7);
    g.stroke();
    for (let i = 0; i <= max; i++) {
      const a = Math.PI * (0.75 + (1.5 * i) / max);
      g.strokeStyle = i > max * 0.75 ? "#ff3b30" : "#e8ecef";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.75, h / 2 + Math.sin(a) * r * 0.75);
      g.lineTo(x + Math.cos(a) * r * 0.95, h / 2 + Math.sin(a) * r * 0.95);
      g.stroke();
    }
    g.strokeStyle = "#ff5a1f";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(x, h / 2);
    g.lineTo(x - r * 0.62, h / 2 + r * 0.35);
    g.stroke();
  }
});
mats.gauges.map = gaugeTexture;
const podTexture = drawn(128, 128, (g) => {
  g.fillStyle = "#08090a";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#fff";
  g.lineWidth = 5;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.75 + (1.5 * i) / 8);
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
    g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
    g.stroke();
  }
  g.strokeStyle = "#ff3b30";
  g.beginPath();
  g.moveTo(64, 64);
  g.lineTo(92, 34);
  g.stroke();
});
mats.pod = new THREE.MeshBasicMaterial({ map: podTexture });

// Where the front seats are: the head goes behind the frame of the windshield
const seatX = (skin, c, info) => (c.seatX ? skin.toX(c.seatX) : Math.max(info.xHead - 0.42, info.doors[0].xr + 0.22));

// The cloth of a seat, in its place: the drawing goes across the car, and from the
// front of the seat to the head
const cloth = (geo, matrix) => {
  const g = matrix ? geo.applyMatrix4(matrix) : geo;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getZ(i);
    uv[i * 2 + 1] = p.getY(i) * 0.5 - p.getX(i);
  }
  return g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
};

// White takes the color of the seat, and black stays black
const FABRICS = {
  plain: patternTexture(8, 0.1, (g, s) => { g.fillStyle = "#fff"; g.fillRect(0, 0, s, s); }),
  // little marks, close together at one end and far at the other
  fade: patternTexture(256, 0.17, (g, s) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#08080a";
    for (let j = 0; j < 16; j++) for (let i = 0; i < 9; i++) {
      const w = 28 * (j / 15) ** 0.8 + 2;
      const x = ((i + (j % 2) * 0.5) * s) / 8 - 16 + (28 - w) / 2;
      g.beginPath();
      g.moveTo(x + 5, j * 16 + 1);
      g.lineTo(x + w + 5, j * 16 + 1);
      g.lineTo(x + w - 1, j * 16 + 15);
      g.lineTo(x - 1, j * 16 + 15);
      g.fill();
    }
  }),
  // pepita, of the old German cars
  pepita: patternTexture(128, 0.034, (g, s) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, s, s);
    g.fillStyle = "#0b0b0d";
    const h = s / 2;
    g.fillRect(0, 0, h, h);
    for (const [x, y] of [[h, 0], [0, h]]) for (const k of [0, 0.5]) {
      g.beginPath();
      g.moveTo(x + k * h, y + h);
      g.lineTo(x + h, y + k * h);
      g.lineTo(x + h, y + (k + 0.25) * h);
      g.lineTo(x + (k + 0.25) * h, y + h);
      g.fill();
    }
  }),
  tartan: patternTexture(256, 0.13, (g, s) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, s, s);
    for (const turn of [0, 1]) for (const [x, w, k] of [[0, 84, "rgba(0,0,0,.52)"], [118, 14, "rgba(0,0,0,.4)"], [160, 6, "rgba(0,0,0,.85)"], [208, 14, "rgba(0,0,0,.4)"]]) {
      g.fillStyle = k;
      if (turn) g.fillRect(0, x, s, w);
      else g.fillRect(x, 0, w, s);
    }
  }),
  quilt: patternTexture(128, 0.062, (g, s) => {
    const h = s / 2;
    // each diamond is a small pillow
    for (const [x, y] of [[h, h], [0, 0], [s, 0], [0, s], [s, s]]) {
      g.save();
      g.beginPath();
      g.moveTo(x, y - h); g.lineTo(x + h, y); g.lineTo(x, y + h); g.lineTo(x - h, y);
      g.clip();
      const f = g.createRadialGradient(x - 6, y - 10, 4, x, y, h * 0.95);
      f.addColorStop(0, "#fff");
      f.addColorStop(0.55, "#d4d4d4");
      f.addColorStop(1, "#3c3c3e");
      g.fillStyle = f;
      g.fillRect(x - h, y - h, s, s);
      g.restore();
    }
  }),
  camo: patternTexture(256, 0.3, (g, s) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, s, s);
    let n = 7;
    const any = () => ((n = (n * 16807) % 2147483647) % 1000) / 1000;
    for (const k of ["#9a9a9a", "#4c4c4c", "#121212"]) for (let i = 0; i < 9; i++) {
      const [x, y, r] = [any() * s, any() * s, 14 + any() * 20];
      g.fillStyle = k;
      const blob = Array.from({ length: 5 }, () => [any() * 58 - 29, any() * 34 - 17, r * (0.5 + any() * 0.6)]);
      // again at the other sides, so the cloth has no lines
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) for (const [a, e, q] of blob) {
        g.beginPath();
        g.ellipse(x + a + ox, y + e + oy, q, q * 0.62, 0, 0, 7);
        g.fill();
      }
    }
  }),
};

const buildInterior = (skin, c, b, info, bins) => {
  const { xCowl, xHead, xBackT, xBackB } = info;
  const floor = 0.2;
  const B = "body";
  const add = (m, g, p) => bins.add(B, m, g, p);
  const d0 = info.doors[0];
  const four = info.doors.length > 1;
  const sweep = c.glass.sweep ?? 0.2;

  const xs = seatX(skin, c, info);
  const inside = skin.halfAt(xs) - 0.07;
  const zs = inside * 0.52;
  const roofY = c.open ? 1.15 : skin.heightAt(xs - 0.2, zs);
  // never through the floor, in the very low cars
  const seatY = Math.max(0.36, Math.min(0.46, roofY - 0.8));
  const rhd = c.group === "jdm" ? 1 : -1;
  const xBack = four ? xs - 0.95 : Math.max(xs - 0.62, xBackB + 0.1);

  // floor and walls
  const xFire = xCowl - 0.12;
  add("carpet", roundBox(xFire - xBack + 0.3, 0.03, inside * 2, 0.01), put3((xFire + xBack) / 2 - 0.1, floor, 0));
  add("carpet", roundBox(0.03, 0.55, inside * 2, 0.01), put3(xFire + 0.02, floor + 0.27, 0));
  add("carpet", roundBox(0.05, 0.5, inside * 2, 0.02), put3(xBack - 0.22, floor + 0.22, 0, 0, 0, -0.2));
  const xEnd = xBackB - 0.12;
  if (xBack - 0.25 > xEnd) add("carpet", roundBox(xBack - 0.25 - xEnd, 0.02, inside * 1.86, 0.01), put3((xBack - 0.25 + xEnd) / 2, skin.beltAt(xBack) - 0.1, 0));
  for (const s of [-1, 1]) add("trim", roundBox(xFire - xBack, 0.14, 0.05, 0.02), put3((xFire + xBack) / 2, floor + 0.07, s * (inside + 0.01)));
  add("trim", roundBox(0.95, 0.17, 0.2, 0.04), put3(xs + 0.12, floor + 0.09, 0));

  // dashboard
  const yd = skin.beltAt(xCowl - 0.1) - 0.035;
  const xd = xCowl - 0.3;
  const dashAt = (z) => xd - sweep * 0.5 * (z / inside) ** 2;
  const list = [];
  for (let i = 0; i <= 20; i++) {
    const z = mix(-inside, inside, i / 20);
    const hump = 0.045 * Math.exp(-(((z - rhd * zs) / 0.2) ** 4));
    const x = dashAt(z);
    list.push([[x + 0.34, yd + 0.01, z], [x + 0.08, yd + 0.02 + hump, z], [x - 0.02, yd + hump, z], [x - 0.045, yd - 0.05 + hump * 0.6, z], [x + 0.02, yd - 0.16, z], [x + 0.06, yd - 0.28, z], [x + 0.34, yd - 0.28, z]]);
  }
  add("dash", loft(list));
  add("trim", loft([[-0.13, 0], [0.13, 0]].map(([z]) => [[xd - 0.03, yd - 0.06, z], [xd - 0.02, yd - 0.2, z], [xs + 0.35, floor + 0.2, z * 0.8], [xs + 0.35, floor, z * 0.8], [xd + 0.1, floor, z], [xd + 0.1, yd - 0.06, z]])));
  add("screen", new THREE.PlaneGeometry(0.16, 0.085), put3(xd - 0.052, yd - 0.075, 0, 0, -Math.PI / 2 , 0));
  add("gloss", roundBox(0.012, 0.1, 0.18, 0.006), put3(xd - 0.043, yd - 0.075, 0));
  for (const z of [-0.05, 0, 0.05]) add("alloy", cyl(0.014, 0.016, 0.018, 20), put3(xd - 0.035, yd - 0.155, z, 0, 0, Math.PI / 2 - 0.3));
  for (const z of [-inside + 0.1, inside - 0.1, -0.17, 0.17]) add("black", new THREE.TorusGeometry(0.032, 0.008, 8, 24), put3(dashAt(z) - 0.04, yd - 0.05, z, 0, Math.PI / 2));

  // instruments and steering wheel
  const zd = rhd * zs;
  const xg = dashAt(zd) - 0.04;
  add("gauges", new THREE.PlaneGeometry(0.29, 0.095), put3(xg - 0.012, yd + 0.0, zd, 0, -Math.PI / 2, 0));
  const lean = 0.42;
  const wheelR = b.steering === "race" ? 0.155 : b.steering === "wood" ? 0.18 : 0.172;
  const steer = new THREE.Matrix4().makeTranslation(xg - 0.2, yd - 0.075, zd).multiply(new THREE.Matrix4().makeRotationZ(lean)).multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
  const sw = (m, g) => add(m, g, steer);
  sw(b.steering === "wood" ? "wood" : b.steering === "race" ? "suede" : "black", new THREE.TorusGeometry(wheelR, 0.0145, 14, 48));
  const deep = b.steering === "race" || b.steering === "wood" ? -0.05 : -0.012;
  const arms = b.steering === "stock" ? [0, Math.PI, -Math.PI / 2] : [Math.PI * 0.04, Math.PI * 0.96, -Math.PI / 2];
  for (const a of arms) {
    const [x, y] = [Math.cos(a), Math.sin(a)];
    sw(b.steering === "stock" ? "black" : "steel", loft([[0.03, deep, 0.018], [wheelR - 0.004, 0, 0.013]].map(([r, z, w]) => [[x * r - y * w, y * r + x * w, z - 0.003], [x * r + y * w, y * r - x * w, z - 0.003], [x * r + y * w, y * r - x * w, z + 0.003], [x * r - y * w, y * r + x * w, z + 0.003]])));
  }
  if (b.steering === "race") {
    sw("yellow", roundBox(0.022, 0.034, 0.034, 0.004).translate(0, wheelR, 0));
  }
  sw(b.steering === "stock" ? "black" : "darkSteel", b.steering === "stock" ? roundBox(0.14, 0.1, 0.045, 0.02) : cyl(0.032, 0.036, 0.03, 24).rotateX(Math.PI / 2).translate(0, 0, deep + 0.005));
  add("black", bar([xg - 0.19, yd - 0.08, zd], [xg + 0.03, yd - 0.02, zd], 0.022));
  for (const z of [-0.07, 0, 0.07]) add("alloy", roundBox(0.012, 0.07, 0.045, 0.004), put3(xFire - 0.14, floor + 0.14, zd + z, 0, 0, 0.5));

  if (b.pods) {
    // three gauges over the dashboard, looking at the driver
    for (const k of [0, 1, 2]) {
      const z = rhd * (0.02 + k * 0.062);
      const x = dashAt(z) - 0.0;
      const p = put3(x, yd + 0.055 + (k === 2 ? 0.02 : 0), z, 0, -rhd * 0.25);
      add("black", cyl(0.029, 0.026, 0.05, 28).rotateZ(Math.PI / 2), p);
      add("pod", new THREE.CircleGeometry(0.0255, 28).rotateY(-Math.PI / 2).translate(-0.0255, 0, 0), p);
    }
  }

  // gear lever and hand brake
  const xl = xs + 0.3;
  add("black", cyl(0.018, 0.045, 0.07, 20), put3(xl, floor + 0.2, 0));
  const tall = { stock: 0.11, weighted: 0.12, tall: 0.24, pistol: 0.14 }[b.shifter] ?? 0.11;
  add("steel", bar([xl, floor + 0.2, 0], [xl - 0.012, floor + 0.2 + tall, 0], 0.006));
  if (b.shifter === "pistol") add("wood", roundBox(0.035, 0.12, 0.03, 0.012), put3(xl - 0.018, floor + 0.24 + tall, 0, 0, 0, 0.2));
  else add({ stock: "black", weighted: "titanium", tall: "red" }[b.shifter] ?? "black", b.shifter === "weighted" ? cyl(0.017, 0.02, 0.055, 24) : new THREE.SphereGeometry(0.024, 20, 14), put3(xl - 0.012, floor + 0.21 + tall, 0));
  if (!b.hydro) add("black", bar([xl - 0.2, floor + 0.17, rhd * 0.05], [xl - 0.04, floor + 0.24, rhd * 0.05], 0.013));
  else {
    // hydraulic: a tall lever beside the gears, with its pump and its two hoses
    const [x, y, z] = [xl - 0.13, floor + 0.175, rhd * 0.055];
    add("darkSteel", roundBox(0.2, 0.012, 0.07, 0.003), put3(x, y, z));
    for (const s of [-1, 1]) add("alloy", plate([[-0.05, 0], [0.045, 0], [0.024, 0.085], [-0.02, 0.085]], 0.005), put3(x, y, z + s * 0.018));
    add("steel", cyl(0.007, 0.007, 0.05, 12), put3(x, y + 0.066, z, Math.PI / 2));
    add("alloy", bar([x, y + 0.05, z], [x - 0.02, y + 0.25, z], 0.0085, 14));
    add("red", bar([x - 0.0185, y + 0.235, z], [x - 0.033, y + 0.375, z], 0.0165, 18));
    for (const k of [0, 0.35, 0.7, 1]) add("black", cyl(0.0178, 0.0178, 0.006, 18), put3(x - 0.0185 - k * 0.0145, y + 0.235 + k * 0.14, z, 0, 0, 0.1));
    add("steel", bar([x + 0.004, y + 0.03, z], [x + 0.1, y + 0.032, z], 0.014, 16));
    add("blue", cyl(0.016, 0.016, 0.03, 16), put3(x + 0.075, y + 0.055, z));
    for (const s of [-1, 1]) add("steel", pipe([[x + 0.1, y + 0.032, z + s * 0.006], [x + 0.15, y + 0.03, z + s * 0.025], [x + 0.2, y - 0.01, z + s * 0.03]], 0.0045, 8));
  }

  // fire extinguisher, on the floor in front of the seat of the passenger
  if (b.extinguisher !== "none") {
    const l = Math.min(0.32, inside * 0.52);
    const p = put3(xs + 0.4, floor + 0.1, -rhd * zs, 0, -0.08, 0);
    const m = { red: "red", white: "white", chrome: "chrome" }[b.extinguisher] ?? "red";
    const r = 0.053;
    // along z, with the valve at the side of the door
    const s = -rhd;
    add(m, turned([[0, -l / 2], [r * 0.7, -l / 2 + 0.004], [r, -l / 2 + 0.022], [r, l / 2 - 0.045], [r * 0.8, l / 2 - 0.016], [r * 0.36, l / 2], [0, l / 2]].map(([a, k]) => [a, k * s]), 32), p);
    add("steel", cyl(0.017, 0.017, 0.03, 18), p.clone().multiply(put3(0, 0, s * (l / 2 + 0.012), Math.PI / 2)));
    add("black", roundBox(0.03, 0.024, 0.075, 0.006), p.clone().multiply(put3(0, 0.016, s * (l / 2 + 0.05), s * 0.22)));
    add("black", roundBox(0.022, 0.01, 0.085, 0.004), p.clone().multiply(put3(0, 0.043, s * (l / 2 + 0.048), s * -0.28)));
    add("white", cyl(0.014, 0.014, 0.008, 18), p.clone().multiply(put3(0.02, 0, s * (l / 2 + 0.022), 0, 0, Math.PI / 2)));
    // the label, and the two bands that hold it
    add(m === "white" ? "red" : "white", new THREE.CylinderGeometry(r + 0.0008, r + 0.0008, l * 0.3, 20, 1, true, Math.PI * 0.75, Math.PI * 0.9), p.clone().multiply(put3(0, 0, 0, Math.PI / 2)));
    for (const k of [-0.3, 0.26]) add("darkSteel", new THREE.CylinderGeometry(r + 0.003, r + 0.003, 0.02, 32, 1, true), p.clone().multiply(put3(0, 0, k * l * s, Math.PI / 2)));
    add("darkSteel", roundBox(0.09, 0.012, l * 0.9, 0.003), p.clone().multiply(put3(0, -r - 0.008, 0)));
    for (const k of [-0.3, 0.26]) add("darkSteel", roundBox(0.02, 0.03, 0.025, 0.003), p.clone().multiply(put3(0, -r - 0.022, k * l * s)));
  }

  // seats
  const seat = (x, z, y, wide = 0.5) => {
    const at = (dx, dy, dz, rz = 0) => put3(x + dx, y + dy, z + dz, 0, 0, rz);
    const h = Math.min(0.66, roofY - y - 0.12);
    const back = 0.36;
    if (b.seats === "stock") {
      add("seat", roundBox(0.5, 0.13, wide, 0.05, 4), at(0.02, -0.02, 0, 0.12));
      add("seat2", cloth(roundBox(0.4, 0.03, wide * 0.56, 0.015, 3), at(0.03, 0.04, 0, 0.12)));
      add("seat", roundBox(0.13, h * 0.86, wide * 0.94, 0.055, 4), at(-0.3, h * 0.4, 0, back));
      add("seat2", cloth(roundBox(0.03, h * 0.66, wide * 0.52, 0.015, 3), at(-0.232, h * 0.42, 0, back)));
      for (const s of [-1, 1]) {
        add("seat", roundBox(0.12, h * 0.6, 0.075, 0.035, 3), at(-0.225, h * 0.36, s * wide * 0.38, back));
        add("seat", roundBox(0.4, 0.07, 0.08, 0.035, 3), at(0.03, 0.045, s * wide * 0.4, 0.12));
      }
      add("seat", roundBox(0.09, 0.15, 0.24, 0.04, 4), at(-0.325 - h * 0.152, h * 0.8 + 0.068, 0, back * 0.8));
      return;
    }
    // bucket: one shell with wings at the shoulders and the head
    const race = b.seats === "halo";
    const rows = [[0.24, -0.02, 0.4, 0.05], [0.1, -0.055, 0.44, 0.1], [-0.1, -0.06, 0.44, 0.13], [-0.2, 0.0, 0.42, 0.13], [-0.25, 0.12, 0.4, 0.13], [-0.3, 0.28, 0.44, 0.12], [-0.35, 0.44, 0.52, 0.13], [-0.38, 0.52, 0.42, 0.06], [-0.41, 0.62, 0.3, race ? 0.17 : 0.05], [-0.44, 0.75, 0.25, race ? 0.15 : 0.03]];
    const k = h / 0.68;
    const shell = (inset, thick) => rows.map(([dx, dy, w, wing], i) => {
      const p = rows[Math.max(0, i - 1)];
      const q = rows[Math.min(rows.length - 1, i + 1)];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
      const f = [n[0], n[1]].map((v) => v);
      const o = (z, out) => [x + dx + f[0] * (out + inset), y + (dy + f[1] * (out + inset)) * k, z + z0(z)];
      const z0 = () => 0;
      const hw = w / 2 - inset * 1.2;
      const P = (zz, out) => [x + dx + f[0] * (out + inset), y + (dy + f[1] * (out + inset)) * k, z + zz];
      return [P(-hw, wing), P(-hw + 0.03, wing * 0.9), P(-hw * 0.72, 0.012), P(0, 0), P(hw * 0.72, 0.012), P(hw - 0.03, wing * 0.9), P(hw, wing), P(hw * 0.86, -thick), P(0, -thick - 0.012), P(-hw * 0.86, -thick)];
    });
    add(b.seats === "carbon" ? "carbon" : "seat", loft(shell(0, 0.02), { smooth: true }));
    add("seat2", cloth(loft(rows.slice(1, 9).map(([dx, dy, w], i, all) => {
      const p = all[Math.max(0, i - 1)];
      const q = all[Math.min(all.length - 1, i + 1)];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
      const hw = w * 0.3;
      const P = (zz, out) => [x + dx + n[0] * out, y + (dy + n[1] * out) * k, z + zz];
      return [P(-hw, 0.012), P(-hw * 0.8, 0.034), P(hw * 0.8, 0.034), P(hw, 0.012)];
    }))));
    for (const s of [-1, 1]) {
      add("belts", pipe([[x - 0.42, y + 0.53 * k, z + s * 0.05], [x - 0.33, y + 0.5 * k, z + s * 0.075], [x - 0.2, y + 0.26 * k, z + s * 0.085], [x - 0.08, y + 0.06, z + s * 0.04]], 0.011, 6).scale(1, 1, 1));
      add("belts", pipe([[x - 0.12, y + 0.05, z + s * 0.21], [x - 0.06, y + 0.06, z + s * 0.1], [x - 0.05, y + 0.055, z]], 0.011, 6));
    }
    add("alloy", cyl(0.026, 0.026, 0.02, 20), at(-0.05, 0.065, 0));
    add("darkSteel", roundBox(0.4, 0.06, 0.4, 0.01), at(0, -0.13, 0));
  };
  for (const s of [-1, 1]) seat(xs, s * zs, seatY);
  if (four || !c.twoSeats) {
    const x = four ? xs - 0.82 : xs - 0.72;
    const low = Math.min(seatY, skin.heightAt(x - 0.2, 0.3) - 0.66);
    if (low > 0.26 && b.cage !== "full") {
      add("seat", roundBox(0.46, 0.14, inside * 1.86, 0.05, 3), put3(x, low, 0, 0, 0, 0.12));
      const h = Math.min(0.52, skin.heightAt(x - 0.35, 0.3) - low - 0.06);
      add("seat", roundBox(0.12, h, inside * 1.8, 0.05, 3), put3(x - 0.3, low + h * 0.5, 0, 0, 0, 0.4));
      for (const s of [-1, 1]) add("seat2", cloth(roundBox(0.03, h * 0.7, inside * 0.6, 0.014), put3(x - 0.232, low + h * 0.52, s * inside * 0.46, 0, 0, 0.4)));
    }
  }

  // roll cage
  if (b.cage !== "none") {
    const xh = xs - 0.5;
    const w = Math.min(skin.roofAt(xh) - 0.03, inside - 0.05);
    const top = (c.open ? 1.12 : skin.heightAt(xh, w * 0.8)) - 0.06;
    const r = 0.02;
    add("cage", pipe([[xh, floor, -inside + 0.04], [xh, skin.beltAt(xh) - 0.02, -inside + 0.05], [xh, top - 0.05, -w * 0.94], [xh, top, -w * 0.78], [xh, top + 0.01, 0], [xh, top, w * 0.78], [xh, top - 0.05, w * 0.94], [xh, skin.beltAt(xh) - 0.02, inside - 0.05], [xh, floor, inside - 0.04]], r, 14, 80));
    add("cage", bar([xh, skin.beltAt(xh) - 0.06, -inside + 0.06], [xh, skin.beltAt(xh) - 0.06, inside - 0.06], r * 0.9));
    add("cage", bar([xh, top - 0.02, -w * 0.8], [xh, floor + 0.05, inside - 0.06], r * 0.9));
    const xe2 = Math.max(xBackB - 0.05, xh - 0.95);
    for (const s of [-1, 1]) {
      add("cage", bar([xh, top - 0.03, s * w * 0.86], [xe2, skin.beltAt(xe2) - 0.12, s * inside * 0.7], r * 0.9));
      if (b.cage === "full") {
        const xw = xHead - 0.03;
        const zw = Math.min(skin.roofAt(xw) - 0.04, w);
        const yw = skin.heightAt(xw, zw * 0.85) - 0.05;
        const xdash = xCowl - 0.42;
        add("cage", pipe([[xh, top - 0.03, s * w * 0.88], [(xh + xw) / 2, (top + yw) / 2 + 0.012, s * w * 0.92], [xw, yw - 0.02, s * zw * 0.92], [xdash, skin.beltAt(xdash) - 0.02, s * (inside - 0.03)], [xdash, floor, s * (inside - 0.03)]], r, 14, 60));
        add("cage", bar([xh, floor + 0.42, s * (inside - 0.03)], [xdash, floor + 0.12, s * (inside - 0.03)], r * 0.9));
        if (s > 0) add("cage", bar([xw, yw, -zw * 0.9], [xw, yw, zw * 0.9], r * 0.9));
      }
    }
  }

  if (b.audio) {
    // speakers in the trunk
    const x = c.trunk.hatch ? xBackB + 0.15 : info.xLid - 0.28;
    const y = c.trunk.hatch ? skin.beltAt(x) - 0.06 : 0.5;
    add("seat", roundBox(0.32, 0.36, 0.95, 0.02), put3(x, y - 0.12, 0));
    for (const z of [-0.24, 0.24]) {
      const p = put3(x - 0.05, y + 0.07, z, -Math.PI / 2);
      add("steel", new THREE.TorusGeometry(0.115, 0.012, 12, 40), p);
      add("black", turned([[0, 0.02], [0.035, 0.012], [0.1, -0.02], [0.115, 0]], 36), p);
      add("cabinLed", new THREE.TorusGeometry(0.128, 0.004, 8, 40), p);
    }
  } else if (!c.trunk.hatch) {
    const l = info.xLid - skin.toX(c.L) - 0.22;
    add("carpet", roundBox(l, 0.02, 1.0, 0.01), put3(info.xLid + 0.06 - l / 2, 0.42, 0));
  }

  if (b.cabin !== "none") {
    for (const s of [-1, 1]) add("cabinLed", bar([xFire - 0.1, floor + 0.05, s * (inside - 0.05)], [xs - 0.2, floor + 0.05, s * (inside - 0.05)], 0.005, 6));
    add("cabinLed", bar([xd - 0.02, yd - 0.22, -inside + 0.1], [xd - 0.02, yd - 0.22, inside - 0.1], 0.004, 6));
  }

  // two dice, or a pine tree, in the rear view mirror
  {
    const xr = xHead + 0.1;
    const yr = skin.heightAt(xr, 0) - 0.075;
    add("black", roundBox(0.02, 0.055, 0.23, 0.012), put3(xr - 0.02, yr, 0, 0, rhd * 0.2, 0.1));
    add("chrome", roundBox(0.004, 0.045, 0.215, 0.002), put3(xr - 0.032, yr, 0, 0, rhd * 0.2, 0.1));
    if (b.charm === "tree") add("green", plate([[0, 0], [0.028, -0.035], [0.014, -0.035], [0.034, -0.07], [0.005, -0.07], [0.005, -0.085], [-0.005, -0.085], [-0.005, -0.07], [-0.034, -0.07], [-0.014, -0.035], [-0.028, -0.035]], 0.003), put3(xr - 0.035, yr - 0.05, 0.0, 0, Math.PI / 2));
    if (b.charm === "dice") for (const s of [0, 1]) add("white", roundBox(0.034, 0.034, 0.034, 0.006), put3(xr - 0.035, yr - 0.08 - s * 0.03, s * 0.045 - 0.02, 0.3, 0.5 + s));
    if (b.charm === "daruma") {
      add("red", new THREE.SphereGeometry(0.028, 20, 16).scale(0.95, 1.05, 1), put3(xr - 0.04, yr - 0.09, 0));
      add("white", new THREE.SphereGeometry(0.018, 16, 12).scale(0.5, 0.8, 1.1), put3(xr - 0.058, yr - 0.084, 0));
      for (const s of [-1, 1]) add("black", new THREE.SphereGeometry(0.005, 8, 8), put3(xr - 0.067, yr - 0.08, s * 0.008));
    }
    if (b.charm !== "none") add("belts", bar([xr - 0.035, yr - 0.02, 0], [xr - 0.036, yr - 0.07, 0], 0.0018, 5));
  }
};

mats.seat2.map = FABRICS.plain;
mats.wood = standard(0x6b3a1c, 0.35, 0);
mats.suede = standard(0x2a2a2d, 1);
mats.green = standard(0x1f7a3a, 0.8);

/* ---------- Engine ---------- */

const buildEngine = (skin, c, b, info, bins) => {
  const G = "body";
  const back = c.engineAt === "rear";
  const cx = c.engineX ? skin.toX(c.engineX) : back ? skin.xR - 0.35 : skin.xF - 0.12;
  const add = (m, g, p) => bins.add(G, m, g, p);

  // the bay
  // between the wheels, that turn
  const hoodW = back ? 0.5 : Math.min(Math.min(...c.hood.wide) + 0.06, skin.halfAt(skin.xF) - c.tw - 0.13);
  // the big hoods have their own frame (panels.js)
  const whole = c.hood.low || c.hood.nose;
  const lip = whole ? Math.max(hoodW + 0.03, Math.min(...c.hood.wide) + 0.02) : Math.max(...c.hood.wide) + 0.06;
  const x0 = back ? cx + 0.42 : skin.toX(c.hood.front) - 0.05;
  const x1 = back ? cx - 0.42 : info.xCowl + 0.02;
  const topAt = (x, z = 0) => skin.heightAt(x, z);
  add("under", roundBox(x0 - x1, 0.02, hoodW * 2, 0.005), put3((x0 + x1) / 2, 0.24, 0));
  if (!back) {
    for (const s of [-1, 1]) {
      // inner fenders, with the towers of the suspension
      add("part", loft([0, 0.25, 0.5, 0.75, 1].map((k) => {
        const x = mix(x0 + 0.02, x1, k);
        const y = topAt(x, hoodW) - 0.05;
        return [[x, 0.24, s * (hoodW - 0.06)], [x, y - 0.12, s * (hoodW - 0.05)], [x, y, s * hoodW], [x, y, s * lip], [x, y - 0.02, s * lip], [x, y - 0.02, s * (hoodW + 0.03)], [x, 0.24, s * (hoodW + 0.03)]];
      }), { caps: false }));
      const yt = topAt(skin.xF - 0.05, hoodW - 0.1) - 0.1;
      add("part", cyl(0.085, 0.11, yt - 0.3, 28), put3(skin.xF - 0.05, (yt + 0.3) / 2, s * (hoodW - 0.1)));
      add("steel", cyl(0.05, 0.05, 0.02, 24), put3(skin.xF - 0.05, yt + 0.008, s * (hoodW - 0.1)));
      if (b.strut) {
        add("strut", cyl(0.07, 0.07, 0.008, 24), put3(skin.xF - 0.05, yt + 0.02, s * (hoodW - 0.1)));
      }
    }
    if (b.strut) {
      const yt = topAt(skin.xF - 0.05, hoodW - 0.1) - 0.07;
      add("strut", pipe([[skin.xF - 0.05, yt, -hoodW + 0.1], [skin.xF - 0.07, yt + 0.02, -hoodW + 0.2], [skin.xF - 0.07, yt + 0.02, hoodW - 0.2], [skin.xF - 0.05, yt, hoodW - 0.1]], 0.014, 12));
    }
    add("part", roundBox(0.02, topAt(x1, 0) - 0.3, hoodW * 2, 0.005), put3(x1 + 0.0, (topAt(x1, 0) + 0.2) / 2, 0));
    if (whole) {
      // the latch of the hood
      const x = c.hood.nose ? skin.toX(c.hood.nose + 0.065) : skin.stations[0].x - 0.025;
      const y = topAt(x) - 0.034;
      add("black", roundBox(0.12, 0.02, 0.17, 0.006), put3(x, y, 0));
      add("steel", roundBox(0.05, 0.012, 0.07, 0.004), put3(x - 0.01, y + 0.012, 0));
    }
    // radiator, battery and tank
    const xr = x0 - 0.05;
    const yr = topAt(xr, 0) - 0.07;
    add("cooler", roundBox(0.04, yr - 0.3, 0.62, 0.005), put3(xr, (yr + 0.3) / 2, 0));
    add("black", roundBox(0.06, 0.035, 0.66, 0.01), put3(xr, yr - 0.005, 0));
    add("steel", cyl(0.022, 0.022, 0.014, 20), put3(xr, yr + 0.018, 0.2));
    const yb = topAt(x1 + 0.17, hoodW - 0.16) - 0.13;
    add("black", roundBox(0.2, 0.17, 0.15, 0.01), put3(x1 + 0.17, yb - 0.06, -hoodW + 0.16));
    for (const s of [-1, 1]) add(s > 0 ? "red" : "steel", cyl(0.012, 0.012, 0.02, 12), put3(x1 + 0.17 + s * 0.065, yb + 0.032, -hoodW + 0.12));
    add("white", roundBox(0.12, 0.1, 0.09, 0.02), put3(x1 + 0.14, yb - 0.02, hoodW - 0.15));
  }

  if (back) {
    // the trunk is in the front: a tub, to not see the wheels
    const w = Math.min(Math.min(...c.hood.wide) - 0.02, skin.halfAt(skin.xF) - c.tw - 0.13);
    const wide = Math.min(Math.max(...c.hood.wide) + 0.03, c.popup ? c.popup.z - c.popup.w / 2 - 0.03 : 9);
    const xa = skin.toX(c.hood.front) - 0.07;
    const xb = info.xCowl + 0.05;
    const low = 0.34;
    for (const s of [-1, 1]) {
      add("trim", loft([0, 0.25, 0.5, 0.75, 1].map((k) => {
        const x = mix(xa, xb, k);
        const y = topAt(x, w) - 0.05;
        const yo = Math.min(y, topAt(x, wide) - 0.05);
        return [[x, low, s * w], [x, y, s * w], [x, yo, s * wide], [x, yo - 0.015, s * wide], [x, y - 0.015, s * (w + 0.02)], [x, low, s * (w + 0.02)]];
      }), { caps: false }));
    }
    add("trim", roundBox(xa - xb, 0.02, w * 2, 0.005), put3((xa + xb) / 2, low, 0));
    for (const x of [xa, xb]) add("trim", roundBox(0.02, topAt(x, w) - 0.05 - low, w * 2, 0.005), put3(x, (topAt(x, w) - 0.05 + low) / 2, 0));
  }

  // height of the engine: always under the hood
  const yTop = Math.min(topAt(cx - (back ? 0.36 : 0.12)), topAt(cx + 0.18)) - (back ? 0.1 : 0.075);
  const kind = c.engine ?? "I4";
  const cover = "engineTop";
  const block = (w, l, h) => add("alloy", roundBox(l, h, w, 0.03), put3(cx, yTop - 0.09 - h / 2, 0));
  const caps = (z, y, n, l, tilt = 0) => {
    // cover of the camshafts with its bolts and its wires
    add(cover, roundBox(l, 0.06, 0.13, 0.022, 3), put3(cx, y, z, tilt));
    add("steel", cyl(0.022, 0.022, 0.018, 20), put3(cx + l * 0.36, y + 0.036, z, tilt));
    for (let i = 0; i < n; i++) {
      const x = cx + mix(-l * 0.38, l * 0.3, n > 1 ? i / (n - 1) : 0.5);
      add("black", cyl(0.012, 0.014, 0.03, 12), put3(x, y + 0.034, z + 0.0, tilt));
    }
  };
  let zin = 0.2;
  if (kind[0] === "I") {
    const n = +kind.slice(1);
    const l = n * 0.095 + 0.06;
    block(0.2, l, 0.32);
    for (const s of [-1, 1]) caps(s * 0.075, yTop - 0.045, s > 0 ? 0 : 0, l);
    for (let i = 0; i < n; i++) {
      const x = cx + mix(-l * 0.4, l * 0.4, i / (n - 1));
      add("black", roundBox(0.03, 0.02, 0.035, 0.006), put3(x, yTop - 0.03, 0));
      add("alloy", pipe([[x, yTop - 0.1, 0.09], [x, yTop - 0.08, 0.17], [x, yTop - 0.13, 0.25]], 0.019, 12));
      add("exhaustM", pipe([[x, yTop - 0.13, -0.09], [x, yTop - 0.15, -0.17], [mix(x, cx, 0.5), yTop - 0.26, -0.21]], 0.018, 12));
    }
    add("alloy", cyl(0.045, 0.045, l * 0.95, 24), put3(cx, yTop - 0.12, 0.27, 0, 0, Math.PI / 2));
    zin = 0.27;
  } else if (kind === "R2") {
    // two rotors: short, round and low
    for (const x of [-0.09, 0.09]) {
      add("alloy", cyl(0.15, 0.15, 0.08, 36), put3(cx + x, yTop - 0.17, 0, 0, 0, Math.PI / 2, 1, 1, 0.85));
      add("darkSteel", cyl(0.155, 0.155, 0.03, 36), put3(cx + x + 0.06, yTop - 0.17, 0, 0, 0, Math.PI / 2, 1, 1, 0.85));
    }
    add(cover, roundBox(0.34, 0.07, 0.2, 0.03, 3), put3(cx, yTop - 0.045, 0.02));
    for (const x of [-0.12, -0.04, 0.04, 0.12]) add("alloy", pipe([[cx + x, yTop - 0.05, 0.1], [cx + x, yTop - 0.04, 0.18], [cx + x, yTop - 0.12, 0.25]], 0.02, 12));
    zin = 0.25;
  } else if (kind[0] === "F") {
    const n = +kind.slice(1) / 2;
    add("alloy", roundBox(0.5, 0.24, 0.62, 0.05), put3(cx, yTop - 0.24, 0));
    for (const s of [-1, 1]) {
      add(cover, roundBox(0.46, 0.13, 0.08, 0.02, 3), put3(cx, yTop - 0.24, s * 0.33));
      for (let i = 0; i < n; i++) {
        const x = cx + mix(-0.14, 0.14, i / (n - 1));
        add("alloy", pipe([[x, yTop - 0.16, s * 0.22], [x, yTop - 0.05, s * 0.2], [x, yTop - 0.02, s * 0.1]], 0.024, 12));
      }
    }
    add("fanRed", cyl(0.12, 0.12, 0.05, 32), put3(cx - 0.3, yTop - 0.07, 0, 0, 0, Math.PI / 2));
    add("black", new THREE.TorusGeometry(0.13, 0.012, 10, 40), put3(cx - 0.3, yTop - 0.07, 0, 0, Math.PI / 2));
    add("black", roundBox(0.3, 0.05, 0.16, 0.02), put3(cx, yTop - 0.01, 0));
    zin = 0.05;
  } else {
    // V6, V8, V12
    const n = +kind.slice(1) / 2;
    const l = Math.min(n * 0.12 + 0.05, 0.66);
    block(0.24, l, 0.3);
    for (const s of [-1, 1]) {
      add("alloy", roundBox(l, 0.16, 0.13, 0.02), put3(cx, yTop - 0.13, s * 0.15, s * 0.7));
      add(cover, roundBox(l * 0.98, 0.06, 0.14, 0.022, 3), put3(cx, yTop - 0.065, s * 0.215, s * 0.7));
      for (let i = 0; i < n; i++) {
        const x = cx + mix(-l * 0.38, l * 0.38, i / (n - 1));
        add("belts", pipe([[x, yTop - 0.1, s * 0.27], [x, yTop + 0.0, s * 0.2], [x * 0.7 + cx * 0.3, yTop - 0.015, s * 0.07]], 0.005, 6));
        add("exhaustM", pipe([[x, yTop - 0.18, s * 0.21], [x - 0.02, yTop - 0.2, s * 0.29], [mix(x, cx - l / 2, 0.6), yTop - 0.36, s * 0.28]], 0.019, 12));
      }
    }
    add("alloy", roundBox(l * 0.86, 0.07, 0.2, 0.025, 3), put3(cx, yTop - 0.045, 0));
    zin = 0.0;
  }
  // pulleys and belt
  const xp = cx + (kind[0] === "F" ? 0.27 : kind[0] === "I" ? (+kind.slice(1) * 0.095 + 0.06) / 2 + 0.02 : 0.24);
  if (kind[0] !== "F") {
    for (const [y, z, r] of [[-0.12, 0, 0.05], [-0.28, 0, 0.07], [-0.2, 0.15, 0.04], [-0.2, -0.14, 0.045]]) add("steel", cyl(r, r, 0.028, 28), put3(xp, yTop + y, z, 0, 0, Math.PI / 2));
    add("rubber", pipe([[xp, yTop - 0.07, 0.01], [xp, yTop - 0.155, 0.17], [xp, yTop - 0.24, 0.16], [xp, yTop - 0.35, 0], [xp, yTop - 0.24, -0.17], [xp, yTop - 0.155, -0.17]], 0.008, 6, 50, true));
  }

  /* ---- filters: from the engine to one side, or on top ---- */

  const side = 1;
  const xi = back ? Math.max(cx - 0.3, 0.45 - c.L / 2) : Math.min(xp + 0.1, x0 - 0.16);
  const zi = side * Math.min(hoodW - 0.17, 0.42);
  // at the back the car goes down behind the engine
  const yi = Math.min(topAt(xi, zi) - 0.1, yTop - 0.05, back ? topAt(xi - 0.17, zi + 0.1) - 0.09 : 9);
  const from = [cx + 0.08, yTop - 0.1, Math.max(zin, 0.05)];
  const cone = (p, m, r = 0.075, l = 0.15) => {
    const g = turned([[0.045, 0], [r, 0.012], [r, 0.03]], 30);
    add("steel", g, p);
    const list = [];
    for (let i = 0; i <= 1; i++) {
      const ring = [];
      const n = 44;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = (i ? r * 0.62 : r * 0.96) * (k % 2 ? 1 : 0.9);
        ring.push([Math.cos(a) * rr, Math.sin(a) * rr, 0.03 + i * l]);
      }
      list.push(ring);
    }
    add(m, loft(list), p);
    add("steel", turned([[r * 0.66, 0.028 + l], [r * 0.6, 0.045 + l], [0, 0.048 + l]], 30), p);
  };
  const F = b.filter;
  if (F === "box") {
    add("black", roundBox(0.2, 0.13, 0.19, 0.02), put3(xi - 0.05, yi - 0.03, zi));
    add("darkSteel", roundBox(0.205, 0.012, 0.195, 0.004), put3(xi - 0.05, yi - 0.01, zi));
    add("rubber", pipe([[xi - 0.15, yi, zi], [mix(xi - 0.15, from[0], 0.5), yi + 0.01, mix(zi, from[2], 0.4)], from], 0.034, 16));
  }
  if (F === "cone" || F === "carbon" || F === "mushroom") {
    const m = { cone: "red", carbon: "blue", mushroom: "green" }[F];
    const p = put3(xi - 0.04, yi, zi - 0.03, 0, Math.PI / 2 - 0.4, 0);
    if (F === "mushroom") {
      add("steel", new THREE.TorusGeometry(0.05, 0.012, 10, 28), p);
      add(m, new THREE.SphereGeometry(0.088, 28, 16).scale(1, 1, 0.62).translate(0, 0, 0.045), p);
    } else cone(p, m);
    if (F === "carbon") add("carbon", cyl(0.1, 0.09, 0.21, 32, true).rotateX(Math.PI / 2).translate(0, 0, 0.09), p);
    add(F === "carbon" ? "carbon" : "tip", pipe([[xi - 0.05, yi, zi - 0.035], [xi - 0.13, yi, zi - 0.07], [mix(xi - 0.13, from[0], 0.5), yi + 0.005, mix(zi, from[2], 0.6)], from], 0.034, 18));
  }
  if (F === "twincone") {
    for (const s of [-1, 1]) {
      const z = s * zi;
      cone(put3(xi - 0.04, yi, z, 0, Math.PI / 2 - s * 0.3, 0), "red", 0.065, 0.12);
      add("tip", pipe([[xi - 0.05, yi, z], [xi - 0.15, yi, z * 0.85], [cx + 0.02, yTop - 0.07, s * Math.min(0.12, Math.abs(zin))]], 0.028, 16));
    }
  }
  if (F === "stacks") {
    // open trumpets, one for each cylinder
    const n = kind === "R2" ? 4 : clamp(+kind.slice(1), 4, 8);
    const oneRow = kind[0] === "I";
    for (let i = 0; i < n; i++) {
      const k = oneRow ? i / (n - 1) : Math.floor(i / 2) / (n / 2 - 1);
      const x = cx + mix(-0.17, 0.17, k) * (oneRow ? n / 4 : 1);
      const z = oneRow ? 0.27 : (i % 2 ? 1 : -1) * 0.055;
      add("tip", turned([[0.019, 0], [0.019, 0.05], [0.024, 0.07], [0.035, 0.08], [0.036, 0.077]], 28), put3(x, yTop - (oneRow ? 0.1 : 0.03), z, -Math.PI / 2 + (oneRow ? 0.3 : 0)));
    }
  }

  /* ---- turbo and compressor ---- */

  const turbo = (x, y, z, r, turn = 0) => {
    const p = put3(x, y, z, 0, turn);
    // snail: the housing gets wider as it turns
    const snail = (dir) => {
      const list = [];
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * Math.PI * 1.95 * dir;
        const t = r * mix(0.2, 0.42, i / 26);
        const ring = [];
        for (let k = 0; k < 14; k++) {
          const q = (k / 14) * Math.PI * 2;
          const rr = r * 0.78 + Math.cos(q) * t;
          ring.push([Math.sin(q) * t, Math.cos(a) * rr, Math.sin(a) * rr]);
        }
        list.push(ring);
      }
      return loft(list, { smooth: true });
    };
    add("alloy", snail(1).translate(r * 0.62, 0, 0), p);
    add("exhaustM", snail(-1).translate(-r * 0.62, 0, 0), p);
    add("steel", cyl(r * 0.4, r * 0.4, r * 1.2, 24).rotateZ(Math.PI / 2), p);
    add("steel", turned([[r * 0.52, 0], [r * 0.56, r * 0.5], [r * 0.6, r * 0.52], [r * 0.5, r * 0.5], [r * 0.46, 0]], 32).rotateY(Math.PI / 2).translate(r * 0.7, 0, 0), p);
    for (let i = 0; i < 9; i++) add("steel", roundBox(r * 0.05, r * 0.4, r * 0.16, 0.001).translate(0, r * 0.22, 0).rotateZ(0.0).applyMatrix4(new THREE.Matrix4().makeRotationX((i / 9) * Math.PI * 2)).translate(r * 0.95, 0, 0), p);
    add("gold", cyl(r * 0.09, r * 0.12, r * 0.2, 12).rotateZ(-Math.PI / 2).translate(r * 1.02, 0, 0), p);
  };
  const zt = -Math.min(hoodW - 0.2, 0.32);
  const T = b.turbo;
  const xt = back ? cx - 0.2 : cx + 0.1;
  const yt = Math.min(yTop - 0.16, topAt(xt, zt) - 0.2);
  if (T === "single") turbo(xt, yt, zt, 0.07, 0);
  if (T === "big") {
    const y = Math.min(yTop - 0.1, topAt(xt + 0.12, zt) - 0.17);
    turbo(xt + 0.06, y, zt, 0.105, 0.15);
    add("tip", pipe([[xt + 0.06, y - 0.1, zt], [xt - 0.02, y - 0.16, zt * 0.95], [xt - 0.2, y - 0.22, zt]], 0.036, 16));
  }
  if (T === "twin") {
    if (kind[0] === "V" || kind[0] === "F") for (const s of [-1, 1]) turbo(xt + 0.04, yt - 0.02, s * Math.abs(zt), 0.062, 0);
    else { turbo(xt + 0.13, yt, zt, 0.06, 0); turbo(xt - 0.13, yt, zt, 0.06, 0); }
  }
  if (T === "super") {
    add("alloy", roundBox(0.32, 0.1, 0.17, 0.035, 3), put3(cx, yTop + 0.005, 0));
    for (let i = 0; i < 7; i++) add("steel", roundBox(0.012, 0.106, 0.176, 0.004), put3(cx - 0.12 + i * 0.04, yTop + 0.006, 0));
    add("steel", cyl(0.045, 0.045, 0.03, 28), put3(cx + 0.19, yTop - 0.01, 0, 0, 0, Math.PI / 2));
  }
  if (T !== "none" && T !== "super") {
    // hot pipe to the cooler of the nose, cold pipe to the engine, and the blow-off
    const xc = back ? cx + 0.3 : x0 - 0.02;
    const y0 = yt - 0.02;
    add(b.pipes === "titanium" ? "titanium" : "tip", pipe([[xt + 0.12, y0 + 0.05, zt], [xt + 0.24, y0 + 0.04, zt - 0.03], [xc, y0 - 0.06, zt - 0.04], [xc + 0.03, 0.34, zt - 0.02]], 0.028, 16));
    add("blueHose", pipe([[xt + 0.2, y0 + 0.045, zt - 0.02], [xt + 0.25, y0 + 0.035, zt - 0.032]], 0.033, 16));
    const ye = Math.min(topAt(xp + 0.1, zt) - 0.13, yTop - 0.05);
    add(b.pipes === "titanium" ? "titanium" : "tip", pipe([[xc + 0.03, 0.36, -zt + 0.02], [xc - 0.01, ye - 0.1, -zt], [xp + 0.05, ye, -zt * 0.75], [cx + 0.12, yTop - 0.09, Math.max(zin, 0.08) + 0.01]], 0.028, 16));
    add("steel", cyl(0.026, 0.026, 0.05, 20), put3(xp + 0.07, ye + 0.022, -zt * 0.8));
    add("red", cyl(0.028, 0.022, 0.018, 20), put3(xp + 0.07, ye + 0.05, -zt * 0.8));
  }
  if (b.nitrous) {
    const x = Math.max(info.xBackB - 0.05, skin.xR - 0.3);
    const at = c.trunk.hatch ? [x, skin.beltAt(x) - 0.02, 0.3] : [info.xLid - 0.3, 0.54, 0.38];
    for (const s of [0, 1]) {
      const z = at[2] - s * 0.19;
      add("blue", cyl(0.075, 0.075, 0.38, 28), put3(at[0], at[1], z, 0, 0, Math.PI / 2 - 0.1));
      add("blue", new THREE.SphereGeometry(0.075, 24, 14), put3(at[0] + 0.19, at[1] + 0.02, z));
      add("gold", cyl(0.018, 0.018, 0.06, 14), put3(at[0] + 0.28, at[1] + 0.03, z, 0, 0, Math.PI / 2));
    }
  }
};
mats.exhaustM = standard(0x8a7462, 0.5, 0.8);
mats.strut = standard(0xc4161c, 0.35, 0.4);
mats.fanRed = standard(0xb5201c, 0.5, 0.1);
mats.blueHose = standard(0x1f4fd0, 0.45);
