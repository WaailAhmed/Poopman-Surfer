/* Poopman Surfer — Poop Man's wardrobe: Classic, Super Poop, Toilet-Paper Mummy and Dulha (groom).
   Each suit is a set of meshes on the rig joints, plus simulated cloth (capes / paper streamers). */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G, PI = Math.PI;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  PM.SUITS = [
    { id: 'classic', name: 'Classic Poop Man', desc: 'The original red polo. Fresh-ish.', price: 0, color: '#c81d25' },
    { id: 'super', name: 'Super Poop', desc: 'Dirty cape, big P, undies on the outside. Faster than a speeding toot.', price: 250, color: '#ffd447' },
    { id: 'mummy', name: 'Toilet Paper Mummy', desc: 'Wrapped head to toe in 3-ply. The flies love it.', price: 750, color: '#f2f2f2' },
    { id: 'dulha', name: 'Dulha Poop Man', desc: 'Sherwani, sehra, garland and curly khussas. Shaadi mode ON!', price: 1500, color: '#ff9f1c' },
    { id: 'venger', name: 'Poop-Venger', desc: 'Poop Man + Avenger. Armoured, glowing, rocket boots. Still smells.', price: 10000, tp: 100, color: '#ff4b4b' },
  ];

  // ------------------------------------------------------------------ shared helpers
  const POLO_PROFILE = [[0.19, -0.15], [0.178, -0.1], [0.168, -0.03], [0.168, 0.08], [0.178, 0.2], [0.19, 0.3], [0.195, 0.38], [0.19, 0.43], [0.165, 0.475], [0.12, 0.505], [0.075, 0.52]];
  const TIGHT_PROFILE = [[0.16, -0.11], [0.163, -0.03], [0.168, 0.08], [0.178, 0.2], [0.19, 0.3], [0.195, 0.38], [0.19, 0.43], [0.165, 0.475], [0.12, 0.505], [0.075, 0.52]];
  const torsoGeo = (k = 1, extra = 0, prof = POLO_PROFILE) => {
    const g = new T.LatheGeometry(prof.map(([r, y]) => new T.Vector2(r * k + extra, y)), 28, PI, PI * 2);
    g.scale(1.2, 1, 0.8);
    return g;
  };
  const bags = () => { const b = {}; PM.JOINTS.forEach((n) => (b[n] = new PM.Bag())); return b; };
  function attach(rig, b, list, outline = 0.013) {
    for (const n of PM.JOINTS) { const m = b[n].build(outline, true, PM.charMat); if (m) { rig.j[n].add(m); list.push(m); } }
  }
  function texPart(rig, joint, geo, map, list, opts = {}) {
    const m = PM.partMesh(geo, PM.charTex(map, opts.mat || {}), opts.outline === undefined ? 0.012 : opts.outline);
    rig.j[joint].add(m); list.push(m);
    return m;
  }
  const limb = (pts, r0, r1, seg = 6) => PM.taperTube(pts.map((p) => V(...p)), (t) => r0 + (r1 - r0) * t, { seg, radial: 14, caps: true });
  const noise = (g, w, h, a = 0.05, n = 1500) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
  const DISPLAY = '"Luckiest Guy", "Arial Black", Impact, sans-serif';
  function pShield(g, cx, cy, s) {
    g.save(); g.translate(cx, cy);
    g.beginPath(); g.moveTo(-s, -s * 0.55); g.lineTo(s, -s * 0.55); g.lineTo(s * 1.15, -s * 0.15); g.lineTo(0, s * 0.95); g.lineTo(-s * 1.15, -s * 0.15); g.closePath();
    g.fillStyle = '#ffd447'; g.fill(); g.lineWidth = s * 0.14; g.strokeStyle = '#b3141b'; g.stroke();
    g.fillStyle = '#5a3210'; g.font = `${s * 1.15}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 0, s * 0.08);
    g.restore();
  }
  function stains(g, w, h, n, col = 'rgba(90,50,16,0.55)') {
    const r = PM.seeded(77);
    for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, s = 6 + r() * 16; g.fillStyle = col; g.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2, rr = s * (0.6 + r() * 0.6); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
  }

  /** simulated cloth strip hanging from an anchor (cape / paper streamer) */
  function makeCloth(parent, anchor, o) {
    const cols = o.cols || 8, rows = o.rows || 12;
    const geo = new T.PlaneGeometry(1, 1, cols, rows);
    if (o.stiff === undefined) o.stiff = 1;
    const mesh = new T.Mesh(geo, o.mat); mesh.castShadow = true; mesh.frustumCulled = false;
    mesh.position.copy(anchor); parent.add(mesh);
    const pos = geo.attributes.position, q = new T.Quaternion(), gL = new T.Vector3(), wL = new T.Vector3(), d = new T.Vector3(), p = new T.Vector3();
    const rowPts = Array.from({ length: rows + 1 }, () => new T.Vector3());
    const mx = o.mirror ? -1 : 1;
    if (o.mirror) mesh.scale.x = -1;
    return {
      mesh,
      update(t, wind, lift) {
        parent.getWorldQuaternion(q).invert();
        gL.set(0, -1, 0).applyQuaternion(q);
        wL.set(0, 0.08 + lift, 1).normalize().applyQuaternion(q); // runner moves to -z, so the wind blows to +z
        const seg = o.length / rows;
        rowPts[0].set(0, 0, 0);
        for (let i = 1; i <= rows; i++) {
          const f = i / rows;
          d.copy(gL).multiplyScalar(1 - Math.min(0.45, wind * Math.pow(f, 0.5) * 0.5) * o.stiff).addScaledVector(wL, wind * (0.2 + f * 0.4) * o.stiff);
          d.y += Math.sin(t * 9 - i * 0.8) * 0.22 * wind * f;
          d.normalize();
          p.copy(rowPts[i - 1]).addScaledVector(d, seg);
          if (p.z > o.maxZ) p.z = o.maxZ; // never swing into the body (back is -z in rig space)
          rowPts[i].copy(p);
        }
        for (let i = 0; i <= rows; i++) {
          const f = i / rows, w = o.wTop + (o.wBot - o.wTop) * f;
          for (let j = 0; j <= cols; j++) {
            const u = j / cols - 0.5, k = i * (cols + 1) + j;
            pos.setXYZ(k, u * w + rowPts[i].x * mx + Math.sin(t * 11 + j * 0.9 - i * 0.6) * 0.012 * f * (0.3 + wind), rowPts[i].y, rowPts[i].z + Math.abs(u) * o.curl * (1 - f * 0.5));
          }
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      },
    };
  }

  // ------------------------------------------------------------------ CLASSIC: red polo, jeans, white sneakers
  function classic(rig, list) {
    const RED = 0xc41e2a, NAVY = 0x16203b, PANTS = 0x19191c;
    const tex = PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#c41e2a'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.06);
      g.strokeStyle = 'rgba(90,0,8,0.18)'; g.lineWidth = 8;
      for (const x of [140, 372]) { g.beginPath(); g.moveTo(x, 60); g.quadraticCurveTo(x + 15, 150, x - 5, 250); g.stroke(); }
      g.fillStyle = '#141417'; g.beginPath(); g.moveTo(w / 2 - 22, 0); g.lineTo(w / 2 + 22, 0); g.lineTo(w / 2, 36); g.fill();
      g.fillStyle = '#b0101a'; g.fillRect(w / 2 - 12, 24, 24, 58); g.strokeStyle = '#850b12'; g.lineWidth = 2; g.strokeRect(w / 2 - 12, 24, 24, 58);
      for (const y of [40, 66]) { g.fillStyle = '#7d0a12'; g.beginPath(); g.arc(w / 2, y, 5, 0, PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(w / 2 - 1.5, y - 1.5, 1.6, 0, PI * 2); g.fill(); }
      g.fillStyle = '#a90f18'; g.fillRect(0, h - 10, w, 10);
    }));
    texPart(rig, 'spine', torsoGeo(), tex, list);
    const b = bags();
    // collar band (open at the front) with navy tipping
    const ring = (y0, r, a0 = 0.5) => Array.from({ length: 13 }, (_, i) => { const a = a0 + (i / 12) * (PI * 2 - 2 * a0); return V(Math.sin(a) * r * 1.08, y0 + 0.022 * (1 - Math.cos(a)) / 2, Math.cos(a) * r); });
    b.spine.add(PM.taperTube(ring(0.503, 0.085), [0.024, 0.011], { seg: 26, radial: 6, caps: true }), RED);
    b.spine.add(PM.taperTube(ring(0.527, 0.087), 0.0065, { seg: 26, radial: 5, caps: true }), NAVY, { outline: false });
    // collar flaps with tipping
    for (const s of [1, -1]) {
      const shp = new T.Shape([new T.Vector2(s * 0.006, 0), new T.Vector2(s * 0.078, 0.012), new T.Vector2(s * 0.04, -0.052)]);
      const o = { pos: [0, 0.5, 0.112], rot: [-0.62, 0, 0] };
      b.spine.add(new T.ExtrudeGeometry(shp, { depth: 0.01, bevelEnabled: false }), RED, o);
      b.spine.add(PM.taperTube([V(s * 0.074, 0.01, 0.012), V(s * 0.058, -0.02, 0.012), V(s * 0.042, -0.048, 0.012)], 0.0045, { seg: 6, radial: 5, caps: true }), NAVY, Object.assign({ outline: false }, o));
    }
    for (const [sn, s] of [['shL', 1], ['shR', -1]]) {
      b[sn].add(G.sphere(0.08, 14, 10), RED, { pos: [0, -0.01, 0], scale: [1, 0.92, 0.95] });
      b[sn].add(new T.CylinderGeometry(0.08, 0.088, 0.17, 18, 1, true), RED, { pos: [0, -0.085, 0] });
      for (const y of [-0.148, -0.162]) b[sn].add(G.torus(0.087, 0.0055, 5, 18), NAVY, { pos: [0, y, 0], rot: [PI / 2, 0, 0], outline: false });
    }
    // black undershirt peeking out of the open collar
    b.spine.add(G.torus(0.062, 0.012, 6, 20), 0x131316, { pos: [0, 0.515, 0.012], rot: [PI / 2 - 0.12, 0, 0], outline: false });
    // black track pants: lathe legs so the print sits on the outside of the left shin
    b.pelvis.add(G.sphere(0.165), PANTS, { pos: [0, -0.03, 0], scale: [1.08, 0.74, 0.82] });
    const pantsTex = (side, print) => PM.tex(PM.canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#19191c'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.08, 900);
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 10; for (const x of [w * 0.25, w * 0.75]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      const u = side > 0 ? 0.75 : 0.25;
      if (print === 'text') {
        g.save(); g.translate(u * w, h * 0.5); g.rotate(PI / 2);
        g.font = `54px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4f4f4'; g.fillText('POOPS', 0, 4, h * 0.78);
        g.restore();
      } else if (print === 'logo') { // three little slanted stripes, like the logo on his trackies
        g.save(); g.translate(0.5 * w + side * 40, h * 0.7);
        g.fillStyle = '#f4f4f4'; for (let i = 0; i < 3; i++) { g.save(); g.translate(i * 9 - 9, 0); g.rotate(-0.45); g.fillRect(-3, -6 - i * 5, 6, 14 + i * 9); g.restore(); }
        g.restore();
      }
      g.fillStyle = '#0f0f11'; g.fillRect(0, 0, w, 18);
    }));
    const leg = (pts) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 20, PI, PI * 2);
    for (const [h, k, a, s] of [['hipL', 'knL', 'anL', 1], ['hipR', 'knR', 'anR', -1]]) {
      texPart(rig, h, leg([[0.074, -0.41], [0.079, -0.3], [0.084, -0.15], [0.088, -0.02], [0.08, 0.04]]), pantsTex(s, s < 0 ? 'logo' : ''), list);
      texPart(rig, k, leg([[0.06, -0.39], [0.066, -0.36], [0.064, -0.3], [0.067, -0.15], [0.072, -0.02], [0.07, 0.03]]), pantsTex(s, s > 0 ? 'text' : ''), list);
      b[k].add(new T.CylinderGeometry(0.06, 0.063, 0.035, 18), 0x0e0e10, { pos: [0, -0.37, 0] });
      slide(b[a], s);
    }
    attach(rig, b, list);
  }
  /** bare foot in a grey slide (chappal), as in the photo */
  function slide(bag, s) {
    const SKIN = 0xd4a07b, SOLE = 0x3a3b40, STRAP = 0x6e7076;
    bag.add(G.sphere(1, 16, 12), SKIN, { pos: [0, -0.04, 0.05], scale: [0.048, 0.03, 0.115] });
    bag.add(G.sphere(1, 12, 8), SKIN, { pos: [0, -0.02, -0.02], scale: [0.042, 0.04, 0.05] });
    for (let i = 0; i < 5; i++) { const x = -s * (0.03 - i * 0.015), r = i === 0 ? 0.017 : 0.012 - i * 0.0008; bag.add(G.sphere(r, 8, 6), SKIN, { pos: [x, -0.05, 0.155 - Math.abs(i - 0.6) * 0.008], scale: [1, 0.85, 1.1], outline: false }); }
    bag.add(G.capsule(0.056, 0.18, 4, 14), SOLE, { pos: [0, -0.074, 0.05], rot: [PI / 2, 0, 0], scale: [1.08, 1, 0.32] });
    bag.add(new T.CylinderGeometry(0.058, 0.058, 0.085, 18, 1, true, -PI / 2, PI), STRAP, { pos: [0, -0.066, 0.075], rot: [-PI / 2, 0, 0], scale: [1.08, 1, 1.02] });
    for (const z of [0.05, 0.075, 0.1]) bag.add(G.box(0.11, 0.008, 0.008), 0x1c1c1f, { pos: [0, -0.003 - Math.abs(z - 0.075) * 0.2, z], outline: false });
  }
  function sneaker(bag, s, upper, sole, stripe, collar) {
    bag.add(G.capsule(0.05, 0.17, 4, 12), sole, { pos: [0, -0.055, 0.05], rot: [PI / 2, 0, 0], scale: [1.12, 1, 0.42] });
    bag.add(G.sphere(1, 16, 12), upper, { pos: [0, -0.005, 0.04], scale: [0.058, 0.052, 0.12] });
    bag.add(G.sphere(1, 14, 10), upper, { pos: [0, -0.022, 0.12], scale: [0.054, 0.04, 0.065] });
    bag.add(G.torus(0.05, 0.012, 6, 16), collar, { pos: [0, 0.035, -0.012], rot: [PI / 2 + 0.2, 0, 0], outline: false });
    for (const z of [0.03, 0.06, 0.09]) bag.add(G.box(0.05, 0.008, 0.008), 0xffffff, { pos: [0, 0.042 - z * 0.25, z], outline: false });
    bag.add(PM.taperTube([V(s * 0.056, -0.03, -0.02), V(s * 0.06, -0.005, 0.05), V(s * 0.052, -0.03, 0.12)], 0.006, { seg: 8, radial: 4, caps: true }), stripe, { outline: false });
  }

  // ------------------------------------------------------------------ SUPER POOP: brown suit, P shield, undies outside, dirty torn cape
  function superPoop(rig, list) {
    const BROWN = 0x7b4a1e, BROWN_D = 0x5e3713, RED = 0xc81d25, YEL = 0xffd447;
    const tex = PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#7b4a1e'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.06);
      g.strokeStyle = 'rgba(40,20,5,0.35)'; g.lineWidth = 5;
      for (const sx of [-1, 1]) { g.beginPath(); g.arc(w / 2 + sx * 45, 120, 48, PI * 0.15, PI * 0.85); g.stroke(); }
      for (let r = 0; r < 3; r++) for (const sx of [-1, 1]) { g.strokeRect(w / 2 + (sx < 0 ? -36 : 4), 160 + r * 30, 32, 24); }
      pShield(g, w / 2, 70, 46);
      stains(g, w, h, 9);
      g.fillStyle = '#ffd447'; g.fillRect(0, h - 22, w, 14);
    }));
    texPart(rig, 'spine', torsoGeo(0.98, 0, TIGHT_PROFILE), tex, list);
    const b = bags();
    b.spine.add(PM.taperTube(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2; return V(Math.sin(a) * 0.09, 0.51, Math.cos(a) * 0.075); }), 0.018, { seg: 24, radial: 6, closed: true }), BROWN_D);
    for (const [sn, en] of [['shL', 'elL'], ['shR', 'elR']]) {
      b[sn].add(G.sphere(0.074, 14, 10), BROWN, { pos: [0, -0.01, 0] });
      b[sn].add(limb([[0, 0, 0], [0, -0.14, 0], [0, -0.27, 0]], 0.062, 0.056), BROWN);
      b[en].add(limb([[0, 0.02, 0], [0, -0.12, 0.004], [0, -0.2, 0]], 0.055, 0.047), BROWN);
      b[en].add(G.torus(0.05, 0.016, 6, 16), RED, { pos: [0, -0.2, 0], rot: [PI / 2, 0, 0] });
    }
    // red undies + yellow belt, worn proudly on the outside
    b.pelvis.add(G.sphere(0.172, 20, 14), RED, { pos: [0, -0.03, 0], scale: [1.14, 0.66, 0.9] });
    b.pelvis.add(PM.taperTube(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2; return V(Math.sin(a) * 0.196, 0.035, Math.cos(a) * 0.155); }), 0.022, { seg: 28, radial: 6, closed: true }), YEL);
    b.pelvis.add(G.box(0.07, 0.05, 0.02), 0xc98f12, { pos: [0, 0.035, 0.158] });
    for (const [h, k, a, s] of [['hipL', 'knL', 'anL', 1], ['hipR', 'knR', 'anR', -1]]) {
      b[h].add(limb([[0, 0.02, 0], [0, -0.2, 0.006], [0, -0.41, 0]], 0.082, 0.066), BROWN);
      b[k].add(limb([[0, 0, 0], [0, -0.16, 0.006], [0, -0.2, 0]], 0.065, 0.062), BROWN);
      b[k].add(limb([[0, -0.15, 0], [0, -0.28, 0.008], [0, -0.39, 0]], 0.072, 0.068), RED);
      b[k].add(G.torus(0.072, 0.013, 6, 16), 0x9c141b, { pos: [0, -0.15, 0], rot: [PI / 2, 0, 0], outline: false });
      b[a].add(G.sphere(1, 16, 12), RED, { pos: [0, -0.01, 0.04], scale: [0.062, 0.058, 0.13] });
      b[a].add(G.capsule(0.05, 0.17, 4, 12), 0x2a1a12, { pos: [0, -0.055, 0.05], rot: [PI / 2, 0, 0], scale: [1.12, 1, 0.4] });
    }
    attach(rig, b, list);
    const b2 = bags();
    // the cape: torn, stained, a big P on the back
    const capeTex = PM.tex(PM.canvas(256, 384, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#7e1216'); gr.addColorStop(0.5, '#a4191e'); gr.addColorStop(1, '#7e1216');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(40,0,0,0.25)'; g.lineWidth = 6; for (const x of [60, 128, 196]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (x - 128) * 0.3, h); g.stroke(); }
      stains(g, w, h, 14, 'rgba(92,52,14,0.75)');
      pShield(g, w / 2, 150, 58);
      g.globalCompositeOperation = 'destination-out';
      const r = PM.seeded(5);
      for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 8, h - 18 - r() * 34); g.lineTo(x + 16, h); g.fill(); }
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(r() * w, 220 + r() * 120, 4 + r() * 6, 0, PI * 2); g.fill(); }
    }), { wrap: false });
    const capeMat = PM.charTex(capeTex, { side: T.DoubleSide, alphaTest: 0.5 });
    // mirrored so the P reads correctly from behind (where the game camera sits)
    const cape = makeCloth(rig.j.spine, V(0, 0.5, -0.15), { mat: capeMat, cols: 8, rows: 12, length: 0.95, wTop: 0.34, wBot: 0.62, curl: 0.07, maxZ: -0.025, mirror: true });
    for (const s of [1, -1]) b2.spine.add(G.sphere(0.03, 10, 8), YEL, { pos: [s * 0.13, 0.49, -0.1], scale: [1, 1, 0.6] });
    attach(rig, b2, list);
    list.push(cape.mesh);
    return [cape];
  }

  // ------------------------------------------------------------------ TOILET-PAPER MUMMY
  function mummy(rig, list) {
    const tex = PM.tex(PM.canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, w, h);
      g.save(); g.translate(w / 2, h / 2); g.rotate(-0.35); g.translate(-w, -h);
      for (let y = 0; y < h * 2; y += 32) {
        g.fillStyle = 'rgba(150,140,120,0.28)'; g.fillRect(0, y, w * 2, 3);
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, y + 4, w * 2, 2);
        for (let x = 0; x < w * 2; x += 10) { g.fillStyle = 'rgba(160,150,130,0.18)'; g.fillRect(x, y + 14, 3, 3); }
      }
      g.restore();
      stains(g, w, h, 3, 'rgba(110,70,25,0.45)');
    }));
    tex.repeat.set(2, 3);
    const paper = (geo) => { const m = PM.partMesh(geo, PM.charTex(tex), 0.012); return m; };
    const put = (joint, geo) => { const m = paper(geo); rig.j[joint].add(m); list.push(m); };
    put('spine', torsoGeo(1.04, 0.004, TIGHT_PROFILE));
    put('pelvis', new T.SphereGeometry(0.175, 20, 14).scale(1.14, 0.8, 0.9).translate(0, -0.02, 0));
    for (const [sn, en] of [['shL', 'elL'], ['shR', 'elR']]) {
      put(sn, limb([[0, 0.02, 0], [0, -0.14, 0], [0, -0.28, 0]], 0.068, 0.058));
      put(en, limb([[0, 0.02, 0], [0, -0.12, 0.004], [0, -0.2, 0]], 0.058, 0.05));
    }
    for (const [h, k, a] of [['hipL', 'knL', 'anL'], ['hipR', 'knR', 'anR']]) {
      put(h, limb([[0, 0.03, 0], [0, -0.2, 0.006], [0, -0.41, 0]], 0.092, 0.075));
      put(k, limb([[0, 0, 0], [0, -0.2, 0.008], [0, -0.38, 0]], 0.074, 0.066));
      put(a, new T.SphereGeometry(1, 14, 10).scale(0.062, 0.058, 0.13).translate(0, -0.02, 0.045));
    }
    // head wrapped up (hair hidden while worn), an eye slit to peek through
    const { S, C } = rig.face;
    const wrapTex = tex.clone(); wrapTex.repeat.set(3, 5); wrapTex.needsUpdate = true;
    const hg = new T.SphereGeometry(1, 40, 30), hp = hg.attributes.position, dv = new T.Vector3();
    const dirs = [];
    for (let i = 0; i < hp.count; i++) {
      dv.fromBufferAttribute(hp, i).normalize(); dirs.push(dv.clone());
      const out = 0.075 + 0.06 * Math.max(0, dv.y) + 0.1 * PM.smooth((dv.z - 0.4) / 0.4) * PM.smooth((-dv.y - 0.12) / 0.25);
      const q = S(dv.x, dv.y, dv.z, out); hp.setXYZ(i, q.x, q.y, q.z);
    }
    hg.computeVertexNormals(); PM.weldSphere(hg, 40, 30);
    { const src = hg.index.array, keep = [];
      for (let i = 0; i < src.length; i += 3) {
        dv.copy(dirs[src[i]]).add(dirs[src[i + 1]]).add(dirs[src[i + 2]]).normalize();
        if (!(dv.z > 0.5 && dv.y > -0.09 && dv.y < 0.25 && Math.abs(dv.x) < 0.64)) keep.push(src[i], src[i + 1], src[i + 2]);
      }
      hg.setIndex(keep); }
    put('head', hg); list[list.length - 1].material = PM.charTex(wrapTex, { side: T.DoubleSide });
    // headbands + toilet roll hat
    const b = bags();
    b.head.add(G.torus(0.176, 0.026, 8, 28), 0xf3f1ea, { pos: [C.x, C.y + 0.14, C.z + 0.005], rot: [PI / 2 - 0.22, 0, 0], scale: [1.0, 1.12, 1] });
    b.head.add(G.torus(0.185, 0.022, 8, 28), 0xe9e6dc, { pos: [C.x, C.y + 0.05, C.z - 0.005], rot: [PI / 2 - 0.1, 0, 0.36], scale: [1.0, 1.1, 1] });
    const ry = C.y + 0.3;
    b.head.add(new T.CylinderGeometry(0.085, 0.085, 0.14, 22, 1, true), 0xf7f6f1, { pos: [0.03, ry, -0.02], rot: [0.15, 0, 0.18] });
    b.head.add(new T.CylinderGeometry(0.03, 0.03, 0.141, 12, 1, true), 0x9c7a52, { pos: [0.03, ry, -0.02], rot: [0.15, 0, 0.18], outline: false });
    b.head.add(new T.RingGeometry(0.03, 0.085, 22).rotateX(-PI / 2), 0xe8e6de, { pos: [0.043, ry + 0.07, -0.01], rot: [0.15, 0, 0.18], outline: false });
    attach(rig, b, list);
    const sm = PM.charTex(tex, { side: T.DoubleSide });
    const cloths = [];
    cloths.push(makeCloth(rig.j.spine, V(0.06, 0.4, -0.15), { mat: sm, cols: 2, rows: 10, length: 0.8, wTop: 0.06, wBot: 0.05, curl: 0, maxZ: 0.02 }));
    cloths.push(makeCloth(rig.j.elL, V(0, -0.12, -0.04), { mat: sm, cols: 2, rows: 8, length: 0.5, wTop: 0.05, wBot: 0.04, curl: 0, maxZ: 0.2 }));
    cloths.push(makeCloth(rig.j.head, V(0.06, C.y + 0.28, -0.08), { mat: sm, cols: 2, rows: 10, length: 0.7, wTop: 0.06, wBot: 0.05, curl: 0, maxZ: 0.05, stiff: 1.6 }));
    cloths.forEach((c) => list.push(c.mesh));
    return cloths;
  }

  // ------------------------------------------------------------------ DULHA (groom): sherwani, turban, sehra, garland, curly khussas
  function dulha(rig, list) {
    const CREAM = 0xf3e6c8, GOLD = 0xd4a62a, MAROON = 0x8c1c2c, ORANGE = 0xff8c1a, MARIGOLD = 0xffb703;
    const tex = PM.tex(PM.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.04);
      const vine = (x0, y0, y1) => { g.strokeStyle = '#c9a227'; g.lineWidth = 3; g.beginPath(); for (let y = y0; y < y1; y += 4) g.lineTo(x0 + Math.sin(y * 0.08) * 8, y); g.stroke();
        for (let y = y0 + 10; y < y1; y += 22) { g.fillStyle = '#c9a227'; g.beginPath(); g.ellipse(x0 + Math.sin(y * 0.08) * 8 + 9, y, 7, 4, 0.6, 0, PI * 2); g.fill(); g.beginPath(); g.ellipse(x0 + Math.sin(y * 0.08) * 8 - 9, y + 8, 7, 4, -0.6, 0, PI * 2); g.fill(); } };
      vine(w / 2 - 26, 0, h); vine(w / 2 + 26, 0, h);
      for (let y = 18; y < h; y += 30) { g.fillStyle = '#d4a62a'; g.beginPath(); g.arc(w / 2, y, 6, 0, PI * 2); g.fill(); g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(w / 2 - 2, y - 2, 2, 0, PI * 2); g.fill(); }
      g.fillStyle = '#c9a227'; g.fillRect(0, h - 16, w, 16); g.fillRect(0, 0, w, 10);
      for (let x = 0; x < w; x += 24) { g.fillStyle = '#8c1c2c'; g.beginPath(); g.arc(x + 12, h - 8, 4, 0, PI * 2); g.fill(); }
    }));
    texPart(rig, 'spine', torsoGeo(1.03, 0.004), tex, list);
    const skirtPts = [[0.17, 0.0], [0.19, -0.14], [0.215, -0.3], [0.235, -0.44]];
    const sk = PM.charTex(tex, { side: T.DoubleSide });
    const skF = new T.Mesh(G.lathe(skirtPts, 14, -PI / 2, PI).scale(1.15, 1, 0.92), sk), skB = new T.Mesh(G.lathe(skirtPts, 14, PI / 2, PI).scale(1.15, 1, 0.92), sk);
    skF.castShadow = skB.castShadow = true;
    rig.j.pelvis.add(skF, skB); list.push(skF, skB);
    const b = bags();
    b.spine.add(new T.CylinderGeometry(0.084, 0.09, 0.07, 20, 1, true), GOLD, { pos: [0, 0.53, 0] });
    // marigold garland
    const gar = [];
    for (let i = 0; i <= 16; i++) { const a = -1.2 + (i / 16) * 2.4; gar.push(V(Math.sin(a) * 0.2, 0.47 - Math.pow(1 - Math.abs(a) / 1.2, 1.3) * 0.24, 0.1 + Math.cos(a) * 0.085)); }
    for (let i = 1; i < 8; i++) { const a = 1.35 + (i / 8) * (2 * PI - 2.7); gar.push(V(Math.sin(a) * 0.18, 0.505, Math.cos(a) * 0.12)); }
    const gc = new T.CatmullRomCurve3(gar, true);
    for (let i = 0; i < 52; i++) { const p = gc.getPointAt(i / 52); b.spine.add(G.sphere(0.022, 8, 6), i % 3 === 2 ? 0xd62839 : i % 2 ? ORANGE : MARIGOLD, { pos: [p.x, p.y, p.z], scale: [1, 0.85, 1], outline: false }); }
    for (const [sn, en] of [['shL', 'elL'], ['shR', 'elR']]) {
      b[sn].add(G.sphere(0.078, 14, 10), CREAM, { pos: [0, -0.01, 0] });
      b[sn].add(limb([[0, 0, 0], [0, -0.14, 0], [0, -0.27, 0]], 0.064, 0.058), CREAM);
      b[en].add(limb([[0, 0.02, 0], [0, -0.12, 0.004], [0, -0.205, 0]], 0.057, 0.05), CREAM);
      b[en].add(G.torus(0.052, 0.012, 6, 16), GOLD, { pos: [0, -0.2, 0], rot: [PI / 2, 0, 0] });
    }
    b.pelvis.add(G.sphere(0.168), 0xf7f0de, { pos: [0, -0.02, 0], scale: [1.12, 0.78, 0.88] });
    for (const [h, k, a, s] of [['hipL', 'knL', 'anL', 1], ['hipR', 'knR', 'anR', -1]]) {
      b[h].add(limb([[0, 0.03, 0], [0, -0.2, 0.006], [0, -0.41, 0]], 0.082, 0.066), 0xf7f0de);
      b[k].add(limb([[0, 0, 0], [0, -0.2, 0.008], [0, -0.38, 0]], 0.064, 0.056), 0xf7f0de);
      for (let i = 0; i < 4; i++) b[k].add(G.torus(0.058, 0.009, 5, 14), 0xe6dcc4, { pos: [0, -0.27 - i * 0.03, 0], rot: [PI / 2 + 0.15 * (i % 2 ? 1 : -1), 0, 0], outline: false });
      // golden khussa with a curly toe
      b[a].add(G.sphere(1, 16, 12), GOLD, { pos: [0, -0.02, 0.05], scale: [0.058, 0.05, 0.13] });
      b[a].add(G.capsule(0.045, 0.16, 4, 10), MAROON, { pos: [0, -0.06, 0.05], rot: [PI / 2, 0, 0], scale: [1.1, 1, 0.3] });
      b[a].add(PM.taperTube([V(0, -0.03, 0.16), V(0, -0.02, 0.23), V(0, 0.03, 0.27), V(0, 0.08, 0.25), V(0, 0.07, 0.21)], (t) => 0.028 * (1 - t * 0.8), { seg: 14, radial: 8, caps: true }), GOLD);
      b[a].add(G.sphere(0.012, 6, 5), MAROON, { pos: [0, 0.072, 0.212], outline: false });
    }
    // turban: kulla cone + wrapped pagri + fan (turra) + kalgi brooch with plume
    const { C } = rig.face;
    const top = C.y + 0.08;
    b.head.add(G.sphere(0.205, 24, 14), 0xf28c0f, { pos: [0, top + 0.17, -0.02], scale: [0.98, 0.62, 1.08] });
    b.head.add(new T.ConeGeometry(0.075, 0.13, 16), MAROON, { pos: [0, top + 0.33, -0.03] });
    b.head.add(G.sphere(0.02, 8, 6), GOLD, { pos: [0, top + 0.4, -0.03] });
    for (let i = 0; i < 4; i++) b.head.add(G.torus(0.205 + i * 0.006, 0.04, 10, 30), i % 2 ? 0xffb703 : 0xf28c0f, { pos: [0, top + i * 0.048, -0.015], rot: [PI / 2 + (i % 2 ? 0.16 : -0.08), 0, 0], scale: [0.96, 1.1, 1] });
    for (let i = 0; i < 7; i++) b.head.add(G.box(0.045, 0.19, 0.012), i % 2 ? 0xffb703 : 0xf28c0f, { pos: [0.17 + i * 0.004, top + 0.27, -0.08 - i * 0.022], rot: [0, 0, -0.45 + i * 0.1], outline: false });
    b.head.add(G.sphere(0.034, 12, 8), 0xd62839, { pos: [0, top + 0.08, 0.235], scale: [1, 1.25, 0.5] });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; b.head.add(G.sphere(0.011, 6, 5), 0xfff3c0, { pos: [Math.cos(a) * 0.04, top + 0.08 + Math.sin(a) * 0.048, 0.24], outline: false }); }
    b.head.add(PM.taperTube([V(0, top + 0.1, 0.23), V(0.02, top + 0.26, 0.22), V(0.08, top + 0.4, 0.14)], (t) => 0.022 * (1 - t * 0.7), { seg: 10, radial: 6, caps: true }), 0xffffff);
    attach(rig, b, list);
    // sehra: strings of marigolds & jasmine hanging from the turban (sways with the head)
    const sehra = new PM.Bag();
    for (let i = 0; i < 15; i++) {
      const a = -1.6 + (i / 14) * 3.2;
      if (Math.abs(a) < 0.45) continue; // keep the face peeking out in the middle
      const x0 = Math.sin(a) * 0.22, z0 = Math.cos(a) * 0.235 + 0.01;
      for (let k = 0; k < 10; k++) sehra.add(G.sphere(0.0135, 6, 5), k % 3 === 0 ? 0xffffff : k % 2 ? ORANGE : MARIGOLD, { pos: [x0 * (1 + k * 0.012), top - 0.05 - k * 0.03, z0 * (1 + k * 0.018)], outline: false });
    }
    const sm = sehra.build(0, true, PM.charMat);
    rig.j.head.add(sm); list.push(sm);
    return { skirt: [skF, skB], sehra: sm };
  }

  // ------------------------------------------------------------------ POOP-VENGER: Poop Man + Avenger. Red & gunmetal armour, glowing seams, poop reactor
  /** the poop emoji painted by hand (same on every device) */
  function drawPoop(g, cx, cy, s) {
    const layer = (y, rx, ry, c1, c2) => { const gr = g.createLinearGradient(0, cy + y - ry, 0, cy + y + ry); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy + y, rx, ry, 0, 0, PI * 2); g.fill(); };
    g.fillStyle = '#5a3210'; g.beginPath(); g.moveTo(cx + s * 0.05, cy - s * 0.98); g.quadraticCurveTo(cx + s * 0.32, cy - s * 0.8, cx + s * 0.1, cy - s * 0.62); g.lineTo(cx - s * 0.12, cy - s * 0.66); g.fill();
    layer(s * 0.48, s * 0.92, s * 0.36, '#a5652a', '#5e3412');
    layer(s * 0.05, s * 0.7, s * 0.3, '#b87430', '#6a3b15');
    layer(-s * 0.36, s * 0.46, s * 0.24, '#c58439', '#77441a');
    g.fillStyle = 'rgba(255,240,210,0.35)'; for (const [x, y, r] of [[-0.45, 0.32, 0.12], [-0.3, -0.08, 0.1], [-0.15, -0.45, 0.07]]) { g.beginPath(); g.ellipse(cx + x * s, cy + y * s, r * s * 1.4, r * s * 0.6, -0.3, 0, PI * 2); g.fill(); }
    for (const d of [-1, 1]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx + d * s * 0.26, cy - s * 0.05, s * 0.17, s * 0.21, 0, 0, PI * 2); g.fill();
      g.fillStyle = '#1a0f08'; g.beginPath(); g.arc(cx + d * s * 0.23, cy - s * 0.02, s * 0.09, 0, PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + d * s * 0.21, cy - s * 0.06, s * 0.03, 0, PI * 2); g.fill();
    }
    g.fillStyle = '#3a1608'; g.beginPath(); g.ellipse(cx, cy + s * 0.36, s * 0.36, s * 0.17, 0, 0, PI); g.fill();
    g.fillStyle = '#e86a6a'; g.beginPath(); g.ellipse(cx, cy + s * 0.45, s * 0.18, s * 0.07, 0, 0, PI); g.fill();
  }
  PM.drawPoop = drawPoop;
  function poopVenger(rig, list) {
    const RED = 0xc51d24, RED_D = 0x8e1218, GUN = 0x7f8791, GUN_D = 0x464b53, BLACK = 0x1a1b1f, GLOW = 0x6fe6ff;
    const tex = PM.tex(PM.canvas(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d8262d'); gr.addColorStop(1, '#a8161c');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const glowLine = (pts, wd = 4) => { g.save(); g.shadowColor = '#6fe6ff'; g.shadowBlur = 10; g.strokeStyle = '#9ff2ff'; g.lineWidth = wd; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); };
      // gunmetal side panels with glowing seams
      for (const u of [0.25, 0.75]) {
        g.fillStyle = '#7f8791'; PM.roundRect(g, u * w - 62, 70, 124, 380, 26); g.fill();
        g.strokeStyle = '#464b53'; g.lineWidth = 6; for (let y = 140; y < 440; y += 70) { g.beginPath(); g.moveTo(u * w - 56, y); g.lineTo(u * w + 56, y); g.stroke(); }
        glowLine([[u * w - 66, 80], [u * w - 66, 440]], 3); glowLine([[u * w + 66, 80], [u * w + 66, 440]], 3);
      }
      // segmented abs
      g.fillStyle = '#2a2c31'; PM.roundRect(g, w * 0.5 - 92, 250, 184, 230, 18); g.fill();
      for (let r = 0; r < 3; r++) for (const d of [-1, 1]) { g.fillStyle = '#4a4f57'; PM.roundRect(g, w * 0.5 + (d < 0 ? -84 : 6), 262 + r * 72, 78, 62, 12); g.fill(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(w * 0.5 + (d < 0 ? -76 : 14), 268 + r * 72, 60, 6); }
      glowLine([[w * 0.5, 252], [w * 0.5, 478]], 3);
      // chest plates
      g.strokeStyle = '#8e1218'; g.lineWidth = 8;
      for (const d of [-1, 1]) { g.beginPath(); g.moveTo(w * 0.5 + d * 14, 70); g.quadraticCurveTo(w * 0.5 + d * 150, 60, w * 0.5 + d * 190, 140); g.quadraticCurveTo(w * 0.5 + d * 170, 230, w * 0.5 + d * 20, 235); g.stroke(); }
      for (const d of [-1, 1]) glowLine([[w * 0.5 + d * 30, 238], [w * 0.5 + d * 120, 232], [w * 0.5 + d * 178, 170]], 4);
      g.fillStyle = '#2a2c31'; g.beginPath(); g.arc(w * 0.5, 150, 58, 0, PI * 2); g.fill();
      // back plate with two thruster vents
      for (const u of [0, 1]) for (const d of [-1, 1]) {
        const x = u * w + d * 70 * (u ? -1 : 1) * -1;
        g.fillStyle = '#2a2c31'; g.beginPath(); g.arc(x, 170, 36, 0, PI * 2); g.fill();
        g.save(); g.shadowColor = '#6fe6ff'; g.shadowBlur = 16; g.fillStyle = '#9ff2ff'; g.beginPath(); g.arc(x, 170, 18, 0, PI * 2); g.fill(); g.restore();
      }
      // spine plate down the middle of the back (the back is at u = 0 / 1)
      for (const x0 of [-46, w - 46]) { g.fillStyle = '#5a6068'; PM.roundRect(g, x0, 120, 92, 330, 18); g.fill(); g.strokeStyle = '#3a3e45'; g.lineWidth = 5; for (let y = 190; y < 440; y += 62) { g.beginPath(); g.moveTo(x0 + 8, y); g.lineTo(x0 + 84, y); g.stroke(); } }
      glowLine([[0, 130], [0, 440]], 3); glowLine([[w, 130], [w, 440]], 3);
      g.fillStyle = '#464b53'; g.fillRect(0, h - 22, w, 22); g.fillRect(0, 0, w, 26);
    }));
    texPart(rig, 'spine', torsoGeo(1.07, 0.006, TIGHT_PROFILE), tex, list);
    const b = bags(), gl = bags();
    // chest armour: pec plates, collar, the poop reactor
    for (const s of [1, -1]) b.spine.add(G.sphere(1, 18, 12), RED, { pos: [s * 0.085, 0.38, 0.115], scale: [0.105, 0.08, 0.06], rot: [0, s * 0.35, s * 0.1] });
    b.spine.add(G.torus(0.088, 0.024, 8, 22), GUN_D, { pos: [0, 0.515, 0], rot: [PI / 2, 0, 0], scale: [1.15, 1, 1] });
    b.spine.add(new T.CylinderGeometry(0.082, 0.088, 0.03, 28), GUN, { pos: [0, 0.37, 0.168], rot: [PI / 2 - 0.12, 0, 0] });
    const emTex = PM.tex(PM.canvas(256, 256, (g, w) => {
      const gr = g.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff4c8'); gr.addColorStop(0.55, '#ffd98a'); gr.addColorStop(0.82, '#5fb7d0'); gr.addColorStop(1, '#4fd8ff');
      g.fillStyle = gr; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, PI * 2); g.fill();
      g.save(); g.shadowColor = '#7ff0ff'; g.shadowBlur = 22; g.strokeStyle = '#d8fbff'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 12, 0, PI * 2); g.stroke(); g.restore();
      drawPoop(g, w / 2, w / 2 + 16, 86);
    }), { wrap: false });
    const emblem = new T.Mesh(new T.CircleGeometry(0.076, 36), new T.MeshBasicMaterial({ map: emTex }));
    emblem.position.set(0, 0.37, 0.185); emblem.rotation.x = -0.12; rig.j.spine.add(emblem); list.push(emblem);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: PM.radialTex([[0, 'rgba(140,240,255,0.9)'], [0.35, 'rgba(110,230,255,0.35)'], [1, 'rgba(110,230,255,0)']]), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.set(0.34, 0.34, 1); halo.position.set(0, 0.37, 0.16); rig.j.spine.add(halo); list.push(halo);
    // shoulders, arms, gauntlets
    for (const [sn, en, s] of [['shL', 'elL', 1], ['shR', 'elR', -1]]) {
      b[sn].add(new T.SphereGeometry(0.108, 20, 12, 0, PI * 2, 0, PI * 0.56), RED, { pos: [s * 0.018, 0.016, 0], scale: [1.12, 0.98, 1.08] });
      b[sn].add(new T.SphereGeometry(0.1, 18, 10, 0, PI * 2, 0, PI * 0.5), RED_D, { pos: [s * 0.03, -0.035, 0], scale: [1.08, 0.8, 1.02], outline: false });
      gl[sn].add(G.box(0.012, 0.012, 0.09), GLOW, { pos: [s * 0.1, -0.01, 0] });
      b[sn].add(G.torus(0.088, 0.014, 6, 20), GUN, { pos: [s * 0.012, -0.012, 0], rot: [PI / 2, 0, s * 0.1] });
      b[sn].add(new T.SphereGeometry(0.093, 18, 10, 0, PI * 2, PI * 0.42, PI * 0.2), GUN_D, { pos: [s * 0.012, 0.0, 0], outline: false });
      b[sn].add(limb([[0, -0.05, 0], [0, -0.16, 0], [0, -0.27, 0]], 0.062, 0.058), RED);
      b[sn].add(new T.CylinderGeometry(0.065, 0.065, 0.05, 18), GUN_D, { pos: [0, -0.13, 0] });
      b[en].add(G.sphere(0.058, 14, 10), GUN, {});
      b[en].add(limb([[0, -0.02, 0], [0, -0.12, 0.004], [0, -0.21, 0]], 0.056, 0.064), RED);
      b[en].add(G.torus(0.064, 0.011, 6, 18), GUN, { pos: [0, -0.215, 0], rot: [PI / 2, 0, 0] });
      gl[en].add(G.box(0.012, 0.13, 0.012), GLOW, { pos: [s * 0.058, -0.12, 0.02] });
      // armoured fist over the hand
      b[en].add(G.capsule(0.052, 0.08, 6, 14), RED, { pos: [s * -0.01, -0.3, 0.01], scale: [0.95, 1, 1.3] });
      b[en].add(G.sphere(0.028, 10, 8), RED_D, { pos: [s * -0.03, -0.27, 0.05], scale: [1, 1.3, 1] });
      b[en].add(G.box(0.05, 0.025, 0.11), GUN, { pos: [s * -0.008, -0.335, 0.008] });
      gl[en].add(G.sphere(0.017, 10, 8), GLOW, { pos: [s * -0.052, -0.3, 0.0] });
    }
    // belt with glowing panels and a toilet-paper holster
    b.pelvis.add(G.sphere(0.168, 20, 14), BLACK, { pos: [0, -0.03, 0], scale: [1.12, 0.76, 0.88] });
    b.pelvis.add(PM.taperTube(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2; return V(Math.sin(a) * 0.2, 0.03, Math.cos(a) * 0.16); }), 0.026, { seg: 30, radial: 6, closed: true }), GUN);
    b.pelvis.add(G.box(0.09, 0.06, 0.03), GUN_D, { pos: [0, 0.03, 0.17] });
    gl.pelvis.add(G.box(0.05, 0.022, 0.01), GLOW, { pos: [0, 0.03, 0.188] });
    for (const s of [1, -1]) gl.pelvis.add(G.box(0.03, 0.016, 0.01), GLOW, { pos: [s * 0.12, 0.03, 0.135], rot: [0, s * 0.6, 0] });
    b.pelvis.add(G.sphere(1, 16, 12), GUN_D, { pos: [0, -0.07, 0.12], scale: [0.07, 0.06, 0.02], rot: [0.25, 0, 0] });
    for (const s of [1, -1]) b.pelvis.add(G.sphere(1, 14, 10), GUN, { pos: [s * 0.15, -0.02, 0.04], scale: [0.04, 0.07, 0.11], rot: [0, s * 0.3, 0] });
    b.pelvis.add(new T.CylinderGeometry(0.04, 0.04, 0.07, 14), 0xf4f2ea, { pos: [-0.205, -0.02, 0.02], rot: [0, 0, PI / 2] });
    b.pelvis.add(new T.CylinderGeometry(0.015, 0.015, 0.072, 8), 0x9c7a52, { pos: [-0.205, -0.02, 0.02], rot: [0, 0, PI / 2], outline: false });
    b.pelvis.add(G.box(0.02, 0.1, 0.06), GUN_D, { pos: [-0.17, -0.02, 0.02] });
    // legs: thigh plates, knee caps, greaves, armoured boots with thrusters
    for (const [h, k, a, s] of [['hipL', 'knL', 'anL', 1], ['hipR', 'knR', 'anR', -1]]) {
      b[h].add(limb([[0, 0.02, 0], [0, -0.2, 0.006], [0, -0.41, 0]], 0.085, 0.07), BLACK);
      b[h].add(new T.CylinderGeometry(0.09, 0.077, 0.34, 18, 1, false, -1.4, 2.8), RED, { pos: [0, -0.2, 0.004] });
      b[h].add(G.box(0.022, 0.3, 0.05), GUN, { pos: [s * 0.083, -0.2, 0] });
      gl[h].add(G.box(0.008, 0.26, 0.01), GLOW, { pos: [s * 0.094, -0.2, 0.03] });
      b[k].add(G.sphere(0.07, 14, 10), GUN, { pos: [0, 0.0, 0.03], scale: [1, 1, 0.8] });
      b[k].add(limb([[0, -0.03, 0], [0, -0.2, 0.008], [0, -0.36, 0]], 0.066, 0.076), RED);
      b[k].add(G.box(0.05, 0.22, 0.02), GUN_D, { pos: [0, -0.18, 0.068] });
      gl[k].add(G.box(0.012, 0.18, 0.006), GLOW, { pos: [0, -0.18, 0.08] });
      b[a].add(G.sphere(1, 18, 12), RED, { pos: [0, -0.01, 0.045], scale: [0.068, 0.062, 0.145] });
      b[a].add(G.box(0.13, 0.04, 0.28), GUN_D, { pos: [0, -0.06, 0.05] });
      b[a].add(G.sphere(1, 14, 10), GUN, { pos: [0, 0.005, 0.15], scale: [0.05, 0.035, 0.05] });
      for (const x of [-0.067, 0.067]) gl[a].add(G.box(0.01, 0.012, 0.22), GLOW, { pos: [x, -0.058, 0.05] });
      gl[a].add(G.box(0.1, 0.012, 0.01), GLOW, { pos: [0, -0.058, -0.087] });
    }
    // neck seal
    b.neck.add(new T.CylinderGeometry(0.06, 0.066, 0.08, 18), BLACK, { pos: [0, 0.0, 0] });
    attach(rig, b, list);
    for (const n of PM.JOINTS) { const m = gl[n].build(0, false, new T.MeshBasicMaterial({ vertexColors: true })); if (m) { rig.j[n].add(m); list.push(m); } }
    // boot thrusters (lit while flying / Toot Jumping)
    const flameMat = new T.MeshBasicMaterial({ color: 0x8ff3ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
    const glowMap = PM.radialTex([[0, 'rgba(190,250,255,1)'], [0.3, 'rgba(110,230,255,0.6)'], [1, 'rgba(110,230,255,0)']]);
    const thrusters = [];
    for (const a of ['anL', 'anR']) {
      const grp = new T.Group(); grp.position.set(0, -0.1, 0.03);
      const flame = new T.Mesh(new T.ConeGeometry(0.05, 0.32, 14, 1, true), flameMat); flame.rotation.x = PI; flame.position.y = -0.16; grp.add(flame);
      const glow = new T.Sprite(new T.SpriteMaterial({ map: glowMap, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.set(0.42, 0.42, 1); glow.position.y = -0.05; grp.add(glow);
      grp.visible = false; rig.j[a].add(grp); thrusters.push(grp); list.push(grp);
    }
    return { halo, thrusters };
  }

  // ------------------------------------------------------------------ assemble
  PM.buildSuits = function (rig) {
    rig.outfits = {}; rig.cloths = {};
    const make = (id, fn) => { const list = []; const extra = fn(rig, list); rig.outfits[id] = list; return extra; };
    make('classic', classic);
    rig.cloths.super = make('super', superPoop);
    rig.cloths.mummy = make('mummy', mummy);
    const d = make('dulha', dulha);
    rig.dulhaSkirt = d.skirt; rig.sehra = d.sehra;
    rig.venger = make('venger', poopVenger);
    rig.setSuit = (id) => {
      if (!rig.outfits[id]) id = 'classic';
      rig.suit = id;
      for (const k in rig.outfits) for (const m of rig.outfits[k]) m.visible = k === id;
      if (rig.hairPivot) rig.hairPivot.visible = id !== 'mummy';
      if (id === 'dulha') { rig.skirtF = rig.dulhaSkirt[0]; rig.skirtB = rig.dulhaSkirt[1]; } else { rig.skirtF = rig.skirtB = null; }
      if (rig.applyFace) rig.applyFace();
    };
    /** animate capes / streamers. wind 0..1 (running speed), lift (jump/fall) */
    rig.updateCloth = (t, wind, lift) => {
      for (const c of rig.cloths[rig.suit] || []) c.update(t, wind, lift);
      if (rig.suit === 'dulha' && rig.sehra) rig.sehra.rotation.x = PM.clamp(wind * 0.25 + lift * 0.2, -0.2, 0.45);
      if (rig.suit === 'venger') { const v = rig.venger, p = 1 + Math.sin(t * 5) * 0.08; v.halo.scale.set(0.34 * p, 0.34 * p, 1);
        for (const th of v.thrusters) { th.visible = !!rig.thrust; if (th.visible) { const f = 0.85 + Math.random() * 0.3; th.children[0].scale.set(f, f * (0.8 + rig.thrust * 0.6), f); } } }
    };
    rig.setSuit('classic');
  };
})();
