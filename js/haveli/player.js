/* Munawwar's Haveli — the player (Poop Man in first person): movement, crouch, hiding, his hands (red polo sleeves,
   articulated fingers), held items, the POOP TORCH, and the 3D poop / ber / key / hammer models. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  const H = (PM.haveli = PM.haveli || {});
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  // ======================================================================= item models
  H.makeBer = (M, s = 1) => {
    const g = new T.Group();
    const geo = new T.SphereGeometry(0.045, 22, 16); geo.scale(1, 1.18, 1);
    const b = new T.Mesh(geo, M.ber); b.castShadow = true; g.add(b);
    const stem = new T.Mesh(new T.CylinderGeometry(0.004, 0.006, 0.03, 6), new T.MeshLambertMaterial({ color: 0x5a3a1a })); stem.position.y = 0.06; stem.rotation.z = 0.3; g.add(stem);
    const leafG = new T.SphereGeometry(0.03, 10, 6); leafG.scale(1, 0.12, 0.45);
    const leaf = new T.Mesh(leafG, new T.MeshLambertMaterial({ color: 0x4a7a2a })); leaf.position.set(0.028, 0.07, 0); leaf.rotation.z = -0.5; g.add(leaf);
    g.scale.setScalar(s);
    return g;
  };
  H.makeKey = (kind) => {
    const g = new T.Group(), big = kind === 'tkey';
    const mat = new T.MeshPhongMaterial({ color: big ? 0x5a5650 : 0xc8a040, shininess: 50, specular: 0x555555 });
    const ring = new T.Mesh(new T.TorusGeometry(big ? 0.035 : 0.02, big ? 0.009 : 0.006, 8, 18), mat); g.add(ring);
    const shaft = new T.Mesh(new T.CylinderGeometry(big ? 0.007 : 0.005, big ? 0.007 : 0.005, big ? 0.14 : 0.07, 8), mat); shaft.rotation.z = PI / 2; shaft.position.x = big ? 0.1 : 0.055; g.add(shaft);
    for (const [x, h] of big ? [[0.15, 0.03], [0.165, 0.022]] : [[0.08, 0.018], [0.09, 0.012]]) { const t = new T.Mesh(new T.BoxGeometry(0.01, h, 0.006), mat); t.position.set(x, -h / 2, 0); g.add(t); }
    // a little red tag so it reads in the dark
    const tag = new T.Mesh(new T.BoxGeometry(0.04, 0.025, 0.004), new T.MeshLambertMaterial({ color: big ? 0xb02020 : 0x2060b0, emissive: big ? 0x300404 : 0x041030 })); tag.position.set(big ? -0.05 : -0.03, -0.02, 0); g.add(tag);
    g.traverse((m) => (m.castShadow = true));
    return g;
  };
  H.makeHammer = () => {
    const g = new T.Group();
    const handle = new T.Mesh(new T.CylinderGeometry(0.016, 0.019, 0.34, 8), new T.MeshLambertMaterial({ color: 0x8a5a2a })); handle.position.y = 0.17; g.add(handle);
    const head = new T.Mesh(new T.BoxGeometry(0.13, 0.045, 0.045), new T.MeshPhongMaterial({ color: 0x4a4a4a, shininess: 60 })); head.position.y = 0.35; g.add(head);
    const claw = new T.Mesh(new T.ConeGeometry(0.022, 0.06, 6), head.material); claw.rotation.z = PI / 2; claw.position.set(-0.09, 0.355, 0); g.add(claw);
    g.traverse((m) => (m.castShadow = true));
    return g;
  };
  /** the pickup: a little bunch of 3 ripe ber on a twig with leaves (reads from across a dark room) */
  H.makeBerBunch = (M) => {
    const g = new T.Group();
    if (!M.berLit) { M.berLit = M.ber.clone(); M.berLit.emissive = new T.Color(0x6a4410); M.berLit.emissiveMap = M.ber.map; }
    const twig = new T.Mesh(new T.CylinderGeometry(0.006, 0.009, 0.2, 6), new T.MeshLambertMaterial({ color: 0x5a3a1a })); twig.rotation.z = PI / 2 - 0.25; twig.position.y = 0.1; g.add(twig);
    const geo = new T.SphereGeometry(0.05, 20, 14); geo.scale(1, 1.2, 1);
    for (const [x, y, z, s] of [[-0.05, 0.05, 0.01, 1], [0.04, 0.055, -0.02, 0.92], [0.0, 0.06, 0.06, 0.85]]) {
      const b = new T.Mesh(geo, M.berLit); b.position.set(x, y, z); b.scale.setScalar(s); b.rotation.set(Math.random(), Math.random(), 0); b.castShadow = true; g.add(b);
    }
    const leafG = new T.SphereGeometry(0.05, 10, 6); leafG.scale(1, 0.1, 0.42);
    const leafM = new T.MeshLambertMaterial({ color: 0x5a8a2a, emissive: 0x0c1a04 });
    for (const [x, rz, ry] of [[-0.09, 0.4, 0.3], [0.1, -0.3, -0.5]]) { const l = new T.Mesh(leafG, leafM); l.position.set(x, 0.12, 0); l.rotation.set(0, ry, rz); g.add(l); }
    return g;
  };
  H.makeItem = (M, kind) => (kind === 'ber' ? H.makeBerBunch(M) : kind === 'hammer' ? H.makeHammer() : H.makeKey(kind));
  /** a 4-point twinkle star for the ber glint */
  H.sparkTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 30); rg.addColorStop(0, 'rgba(255,255,230,1)'); rg.addColorStop(0.15, 'rgba(255,230,140,0.7)'); rg.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,250,210,0.95)';
    for (const r of [0, PI / 2]) { g.save(); g.translate(32, 32); g.rotate(r); g.beginPath(); g.moveTo(-31, 0); g.quadraticCurveTo(0, -2.5, 31, 0); g.quadraticCurveTo(0, 2.5, -31, 0); g.fill(); g.restore(); }
    const t = new T.CanvasTexture(c); return t;
  })();

  /** greenish-brown dirty swirl of poop, with flies */
  H.makePoop = (M) => {
    const g = new T.Group();
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * PI * 2 * 2.6, r = 0.085 * (1 - t * 0.82); pts.push(V(Math.cos(a) * r, 0.02 + t * 0.13, Math.sin(a) * r)); }
    const tube = PM.taperTube(pts, (t) => 0.045 * (1 - t * 0.7) + 0.004, { seg: 60, radial: 10, caps: true });
    const m = new T.Mesh(tube, M.poop); m.castShadow = true; g.add(m);
    const base = new T.Mesh(new T.SphereGeometry(0.1, 16, 8), M.poop); base.scale.set(1.05, 0.28, 1.0); base.position.y = 0.012; g.add(base);
    const tip = new T.Mesh(new T.ConeGeometry(0.022, 0.05, 10), M.poop); tip.position.set(pts[40].x, 0.17, pts[40].z); tip.rotation.z = 0.3; g.add(tip);
    // flies
    const fm = new T.MeshBasicMaterial({ color: 0x080808 });
    g.userData.flies = [];
    for (let i = 0; i < 3; i++) { const f = new T.Mesh(new T.SphereGeometry(0.008, 5, 4), fm); g.add(f); g.userData.flies.push({ m: f, ph: Math.random() * 6, r: 0.12 + Math.random() * 0.08, s: 5 + Math.random() * 4 }); }
    // stink lines
    const st = new T.Sprite(new T.SpriteMaterial({ map: H.stinkTex(), transparent: true, depthWrite: false, opacity: 0.7 }));
    st.scale.set(0.35, 0.45, 1); st.position.y = 0.38; g.add(st); g.userData.stink = st;
    g.userData.born = performance.now() / 1000;
    return g;
  };
  let stinkTex = null;
  H.stinkTex = () => stinkTex || (stinkTex = PM.tex(PM.canvas(128, 160, (g) => {
    g.strokeStyle = 'rgba(140,190,60,0.85)'; g.lineWidth = 6; g.lineCap = 'round';
    for (const x of [34, 64, 94]) { g.beginPath(); for (let y = 150; y > 10; y -= 4) { const xx = x + Math.sin(y * 0.09 + x) * 10; y === 150 ? g.moveTo(xx, y) : g.lineTo(xx, y); } g.stroke(); }
  }), { wrap: false }));

  // ======================================================================= hands
  const SKIN = 0xd4a07b, SLEEVE = 0xc81d25;
  function buildArm(side) {
    // side: +1 right, -1 left. The arm group pivots at the elbow-ish point; forearm points along -z (forward)
    const skin = new T.MeshLambertMaterial({ color: SKIN }), red = new T.MeshLambertMaterial({ color: SLEEVE }), nail = new T.MeshLambertMaterial({ color: 0xe8c0a8 });
    const arm = new T.Group();
    const sleeve = new T.Mesh(new T.CylinderGeometry(0.06, 0.058, 0.2, 14, 1, false), red); sleeve.rotation.x = PI / 2; sleeve.position.z = 0.17; arm.add(sleeve);
    const hem = new T.Mesh(new T.TorusGeometry(0.058, 0.008, 6, 16), new T.MeshLambertMaterial({ color: 0x7a1015 })); hem.position.z = 0.07; arm.add(hem);
    const fore = new T.Mesh(PM.taperTube([V(0, 0, 0.12), V(0, 0.004, -0.05), V(0, 0, -0.2)], (t) => [0.043 - 0.012 * t, 0.038 - 0.01 * t], { seg: 8, radial: 14, caps: true }), skin); arm.add(fore);
    const wrist = new T.Group(); wrist.position.z = -0.21; arm.add(wrist);
    const palmG = new T.SphereGeometry(0.05, 16, 12); palmG.scale(0.95, 0.42, 1.15);
    const palm = new T.Mesh(palmG, skin); palm.position.z = -0.045; wrist.add(palm);
    const fingers = [];
    // four fingers along -z from the knuckles, spread across x; thumb on the inside (-side*x)
    for (let i = 0; i < 4; i++) {
      const x = side * (-0.032 + i * 0.021), len = [0.034, 0.038, 0.036, 0.028][i];
      const k1 = new T.Group(); k1.position.set(x, 0.004, -0.098); wrist.add(k1);
      const s1 = new T.Mesh(new T.CapsuleGeometry(0.0095, len, 3, 8), skin); s1.rotation.x = PI / 2; s1.position.z = -len / 2; k1.add(s1);
      const k2 = new T.Group(); k2.position.z = -len; k1.add(k2);
      const s2 = new T.Mesh(new T.CapsuleGeometry(0.0088, len * 0.8, 3, 8), skin); s2.rotation.x = PI / 2; s2.position.z = -len * 0.4; k2.add(s2);
      const n = new T.Mesh(new T.SphereGeometry(0.0075, 6, 4), nail); n.scale.set(1, 0.4, 1.2); n.position.set(0, 0.006, -len * 0.75); k2.add(n);
      fingers.push({ k1, k2, spread: (i - 1.5) * 0.06 * side });
    }
    const th = new T.Group(); th.position.set(-side * 0.045, -0.005, -0.05); th.rotation.set(0, side * 0.7, -side * 0.5); wrist.add(th);
    const t1 = new T.Mesh(new T.CapsuleGeometry(0.011, 0.03, 3, 8), skin); t1.rotation.x = PI / 2; t1.position.z = -0.02; th.add(t1);
    const th2 = new T.Group(); th2.position.z = -0.04; th.add(th2);
    const t2 = new T.Mesh(new T.CapsuleGeometry(0.0105, 0.022, 3, 8), skin); t2.rotation.x = PI / 2; t2.position.z = -0.014; th2.add(t2);
    arm.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; } });
    const hold = new T.Group(); hold.position.set(side * 0.0, -0.025, -0.075); wrist.add(hold);
    return { arm, wrist, fingers, thumb: [th, th2], hold, curl: 0.3, side };
  }
  function setCurl(h, c, pinch = 0) {
    h.fingers.forEach((f, i) => {
      const cc = i < 2 ? Math.max(c, pinch) : c;
      f.k1.rotation.x = -cc * 1.35; f.k2.rotation.x = -cc * 1.5; f.k1.rotation.y = f.spread * (1 - cc);
    });
    h.thumb[0].rotation.x = -c * 0.6 - pinch * 0.8; h.thumb[1].rotation.x = -c * 0.9;
  }

  // ======================================================================= the player
  class Player {
    constructor(M, camera, handScene, handCam) {
      this.M = M; this.cam = camera; this.handCam = handCam;
      this.pos = V(0, 0, 0); this.yaw = 0; this.pitch = 0; this.vy = 0;
      this.crouch = 0; this.crouching = false; this.running = false; this.speed = 0;
      this.hidden = null; this.stepAcc = 0; this.bob = 0; this.eye = 1.55; this.squat = 0; this.shake = 0;
      this.R = 0.28;
      // hands
      this.hands = new T.Group(); handScene.add(this.hands);
      this.right = buildArm(1); this.left = buildArm(-1);
      this.hands.add(this.right.arm, this.left.arm);
      this.pose = { r: V(0.25, -0.27, -0.22), l: V(-0.25, -0.28, -0.22), rr: V(0.25, 0.08, 0.15), lr: V(0.25, -0.08, -0.15) };
      this.right.arm.position.copy(this.pose.r); this.left.arm.position.copy(this.pose.l);
      this.anim = null; this.animT = 0;
      this.base = { r: [0.22, -0.3, -0.06], rr: [0.55, 0.32, 0.35], curl: 0.28 };
      // the POOP TORCH (a brown flashlight) in the left hand
      const phone = new T.Group();
      // label canvas: x runs around the barrel, y along it; four copies of the text so one always faces you
      const lab = document.createElement('canvas'); lab.width = 256; lab.height = 512; const g = lab.getContext('2d');
      g.fillStyle = '#5a3416'; g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '30,15,5' : '120,80,40'},${0.15 + Math.random() * 0.2})`; g.fillRect(Math.random() * 256, Math.random() * 512, 3, 3); }
      for (const cx of [32, 96, 160, 224]) {
        g.save(); g.translate(cx, 300); g.rotate(PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '900 40px Impact, "Arial Black", sans-serif'; g.lineWidth = 6; g.strokeStyle = '#2a1405'; g.strokeText('POOP TORCH', 0, 0); g.fillStyle = '#ffd24a'; g.fillText('POOP TORCH', 0, 0);
        g.font = '34px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; g.fillText('💩', -150, 0);
        g.restore();
      }
      const labTex = new T.CanvasTexture(lab); labTex.colorSpace = T.SRGBColorSpace;
      const brown = new T.MeshLambertMaterial({ map: labTex }), dark = new T.MeshLambertMaterial({ color: 0x3a200c }), rim = new T.MeshPhongMaterial({ color: 0xc89a3a, shininess: 60, specular: 0x665533 });
      const body = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.16, 18, 1, true), brown); body.rotation.x = PI / 2; phone.add(body);
      const cap = new T.Mesh(new T.CylinderGeometry(0.023, 0.02, 0.018, 18), dark); cap.rotation.x = PI / 2; cap.position.z = 0.088; phone.add(cap);
      const head = new T.Mesh(new T.CylinderGeometry(0.034, 0.023, 0.05, 20), dark); head.rotation.x = PI / 2; head.position.z = -0.105; phone.add(head);
      const ring = new T.Mesh(new T.TorusGeometry(0.033, 0.004, 6, 22), rim); ring.position.z = -0.13; phone.add(ring);
      const lens = new T.Mesh(new T.CircleGeometry(0.031, 20), new T.MeshBasicMaterial({ color: 0xfff2c0 })); lens.position.z = -0.131; lens.rotation.y = PI; phone.add(lens);
      const btn = new T.Mesh(new T.BoxGeometry(0.012, 0.008, 0.018), new T.MeshLambertMaterial({ color: 0xb02a1a })); btn.position.set(0, 0.023, -0.03); phone.add(btn);
      phone.position.set(0.0, 0.01, -0.03); phone.rotation.set(0, -0.75, 0); phone.scale.setScalar(1.35); phone.position.x = 0.03; this.left.hold.add(phone); phone.visible = false; // angled across, label towards you
      this.phone = phone;
      this.torchOn = false;
      this.held = null; this.heldMesh = null;
    }
    setHeld(item) {
      if (this.heldMesh) { this.right.hold.remove(this.heldMesh); this.heldMesh = null; }
      this.held = item;
      if (item) {
        const m = H.makeItem(this.M, item.kind);
        m.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
        if (item.kind === 'hammer') { m.rotation.set(-1.25, 0, 0.15); m.position.set(0, -0.0, 0.05); }
        else if (item.kind === 'ber') { m.scale.setScalar(0.8); m.position.set(0, 0.03, 0.0); }
        else { m.rotation.set(0, PI / 2 + 0.3, -0.4); m.position.set(0.0, 0.0, 0.02); }
        this.right.hold.add(m); this.heldMesh = m;
      }
    }
    play(name) { this.anim = name; this.animT = 0; }
    /** feet on a spot */
    place(p, yaw) { this.pos.copy(p); this.yaw = yaw; this.pitch = 0; this.vy = 0; this.hidden = null; this.ko = undefined; this.anim = null; }

    update(dt, inp, gm) {
      // ---------------- look
      this.yaw -= inp.lookX; this.pitch = PM.clamp(this.pitch - inp.lookY, -1.35, 1.35);
      inp.lookX = inp.lookY = 0;
      if (this.hidden) { this.updateHidden(dt, gm); this.updateHands(dt, gm, 0); return; }
      // ---------------- move
      this.crouch = damp(this.crouch, this.crouching ? 1 : 0, 10, dt);
      let mx = inp.moveX, mz = inp.moveZ; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
      const busy = this.squat > 0.3 || gm.frozen;
      this.running = !!inp.run && !this.crouching && ml > 0.3;
      const sp = busy ? 0 : this.crouching ? 1.55 : this.running ? 4.3 : 2.8;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const vx = (-sy * mz + cy * mx) * sp, vz = (-cy * mz - sy * mx) * sp;
      const steps = Math.ceil((Math.hypot(vx, vz) * dt) / 0.12) || 1, h = dt / steps;
      let moved = 0;
      for (let i = 0; i < steps; i++) {
        const ox = this.pos.x, oz = this.pos.z;
        this.tryMove(vx * h, vz * h);
        moved += Math.hypot(this.pos.x - ox, this.pos.z - oz);
      }
      this.speed = moved / Math.max(dt, 1e-4);
      // ---------------- gravity / stairs
      const g = H.groundAt(this.pos.x, this.pos.z, this.pos.y, 0.5);
      if (g !== null && (this.vy > 0 || this.pos.y > g + 0.05)) { // in the air (a jump, or stepping off something)
        this.vy -= 20 * dt; this.pos.y += this.vy * dt;
        if (this.pos.y <= g && this.vy <= 0) { this.pos.y = g; if (this.jumping || this.vy < -4) gm.land(this, this.vy); this.vy = 0; this.jumping = false; }
      } else if (g !== null) { this.pos.y = damp(this.pos.y, g, 25, dt); if (Math.abs(this.pos.y - g) < 0.01) this.pos.y = g; this.vy = 0; this.jumping = false; }
      // ---------------- footsteps
      if (moved > 0.0005 && this.vy === 0) {
        this.stepAcc += moved; this.bob += moved * (this.running ? 2.6 : 3.4);
        const stride = this.crouching ? 0.6 : this.running ? 0.78 : 0.68;
        if (this.stepAcc > stride) { this.stepAcc = 0; gm.footstep(this); }
      }
      this.updateHands(dt, gm, Math.min(1, this.speed / 3));
    }
    /** jump (about 0.7 m): clears fallen beams, rubble and other low stuff */
    jump(gm) {
      if (this.hidden || this.jumping || this.vy !== 0 || this.squat > 0.3 || gm.frozen || this.ko !== undefined) return false;
      const g = H.groundAt(this.pos.x, this.pos.z, this.pos.y, 0.5);
      if (g === null || this.pos.y - g > 0.05) return false;
      this.crouching = false; this.vy = 5.4; this.jumping = true; this.jumpT = 0;
      return true;
    }
    tryMove(dx, dz) {
      const p = this.pos, top = this.crouching ? 1.05 : 1.65;
      const test = (nx, nz) => { const g = H.groundAt(nx, nz, p.y, 0.45); return g !== null && g > p.y - 2.5; };
      let nx = p.x + dx, nz = p.z + dz;
      if (!test(nx, nz)) { if (test(p.x + dx, p.z)) nz = p.z; else if (test(p.x, p.z + dz)) nx = p.x; else return; }
      const q = { x: nx, z: nz };
      H.collide(q, this.R, p.y + 0.3, p.y + top);
      if (test(q.x, q.z)) { p.x = q.x; p.z = q.z; }
    }
    // ---------------- hiding
    hide(rec) {
      this.hidden = rec; this.hideT = 0; this.crouching = false;
      // look out the way you'd climb out: through the almirah's door gap / from under the bed into the room
      rec.viewYaw = Math.atan2(-(rec.out.x - rec.pos.x), -(rec.out.z - rec.pos.z));
      this.yaw = rec.viewYaw; this.pitch = rec.kind === 'bed' ? 0.05 : -0.08;
    }
    unhide() {
      const rec = this.hidden; if (!rec) return;
      this.hidden = null;
      this.pos.set(rec.out.x, rec.h, rec.out.z);
      const q = { x: this.pos.x, z: this.pos.z }; H.collide(q, this.R, rec.h + 0.3, rec.h + 1.6); this.pos.x = q.x; this.pos.z = q.z;
    }
    updateHidden(dt, gm) {
      const rec = this.hidden; this.hideT += dt;
      // limited look-around
      const base = rec.viewYaw !== undefined ? rec.viewYaw : rec.yaw;
      let dy = Math.atan2(Math.sin(this.yaw - base), Math.cos(this.yaw - base));
      dy = PM.clamp(dy, -0.9, 0.9); this.yaw = base + dy; this.pitch = PM.clamp(this.pitch, rec.kind === 'bed' ? -0.25 : -0.4, rec.kind === 'bed' ? 0.12 : 0.4);
    }
    /** camera transform for this frame */
    applyCamera(dt, t) {
      const cam = this.cam;
      if (this.hidden) {
        const rec = this.hidden, k = PM.smooth(Math.min(1, this.hideT * 2.5));
        const vy = rec.viewYaw !== undefined ? rec.viewYaw : rec.yaw, fwd = V(-Math.sin(vy), 0, -Math.cos(vy));
        const target = rec.kind === 'bed' ? V(rec.pos.x, rec.h + 0.2, rec.pos.z).addScaledVector(fwd, 0.15) : V(rec.pos.x, rec.h + 1.5, rec.pos.z).addScaledVector(fwd, 0.12);
        cam.position.lerp(target, Math.min(1, dt * 8 + k * 0.2));
        cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
        return;
      }
      this.eye = 1.56 - this.crouch * 0.62 - this.squat * 0.75;
      this.landDip = Math.max(0, (this.landDip || 0) - dt * 1.2);
      this.eye -= Math.sin(Math.min(1, this.landDip * 3) * Math.PI) * 0.12 * Math.min(1, this.landDip * 4);
      if (this.ko !== undefined) { // knocked out: the bat lands, you crumple sideways onto the floor
        this.ko += dt;
        const k = PM.smooth((this.ko - 0.12) / 0.8), sh = this.ko < 0.5 ? (Math.random() - 0.5) * 0.08 * (1 - this.ko * 2) : 0;
        if (this.koYaw !== undefined && this.ko < 0.3) this.yaw += Math.atan2(Math.sin(this.koYaw - this.yaw), Math.cos(this.koYaw - this.yaw)) * Math.min(1, dt * 14);
        const eye = PM.lerp(this.eye, 0.22, k) + Math.abs(Math.sin(Math.min(1, k) * PI)) * 0.06;
        cam.position.set(this.pos.x + sh + Math.cos(this.yaw) * 0.25 * k, this.pos.y + eye, this.pos.z + sh - Math.sin(this.yaw) * 0.25 * k);
        cam.rotation.set(PM.lerp(this.koPitch || 0, this.koPitchEnd || 0.42, k) + sh, this.yaw + 0.18 * k, 1.1 * k + sh * 2, 'YXZ');
        return;
      }
      const bobA = Math.min(1, this.speed / 3) * (this.crouching ? 0.5 : 1);
      const by = Math.abs(Math.sin(this.bob * PI)) * 0.045 * bobA, bx = Math.sin(this.bob * PI) * 0.02 * bobA;
      const sh = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.06 : 0;
      cam.position.set(this.pos.x + Math.cos(this.yaw) * bx + sh, this.pos.y + this.eye + by + sh, this.pos.z - Math.sin(this.yaw) * bx);
      cam.rotation.set(this.pitch - this.squat * 0.6, this.yaw, Math.sin(this.bob * PI) * 0.008 * bobA + sh * 0.3, 'YXZ');
      this.shake = Math.max(0, this.shake - dt * 2);
    }
    // ---------------- hand animation
    updateHands(dt, gm, walk) {
      this.animT += dt;
      const t = performance.now() / 1000, R = this.right, L = this.left;
      const sway = Math.sin(this.bob * PI) * 0.018 * walk, swayY = Math.abs(Math.cos(this.bob * PI)) * 0.014 * walk;
      const breathe = Math.sin(t * 1.7) * 0.004;
      const B = this.base;
      let rp = V(B.r[0] + sway, B.r[1] - swayY + breathe, B.r[2]), rr = V(B.rr[0], B.rr[1], B.rr[2]), rc = this.held ? 0.85 : B.curl;
      let lp = V(-B.r[0] + sway, B.r[1] - 0.01 + swayY + breathe, B.r[2]), lr = V(B.rr[0], -B.rr[1], -B.rr[2]), lc = B.curl, lpinch = 0;
      if (this.held && this.held.kind === 'hammer') { rr.set(0.35, 0.15, 0.2); }
      if (this.torchOn) { lp.set(-0.36 + sway, -0.27 + breathe, -0.36); lr.set(0.45, -0.1, 0.05); lc = 0.75; }
      if (this.crouching) { rp.y -= 0.03; lp.y -= 0.03; }
      if (this.hidden) {
        if (this.hidden.kind === 'almirah') { rp.set(0.14, -0.06, -0.28); rr.set(-0.25, 0, 0); rc = 0.15; lp.set(-0.14, -0.06, -0.28); lr.set(-0.25, 0, 0); lc = 0.15; }
        else { rp.set(0.16, -0.12, -0.3); rr.set(0.5, 0, 0.3); rc = 0.2; lp.set(-0.16, -0.12, -0.3); lr.set(0.5, 0, -0.3); lc = 0.2; }
      }
      const a = this.anim, k = this.animT;
      if (a === 'reach') { const s = Math.sin(Math.min(1, k / 0.35) * PI); rp.lerp(V(0.08, -0.12, -0.42), s); rr.lerp(V(-0.15, 0, 0), s); rc = PM.lerp(rc, 0.05, s); if (k > 0.35) this.anim = null; }
      else if (a === 'grab') { const s = Math.sin(Math.min(1, k / 0.45) * PI); rp.lerp(V(0.06, -0.22, -0.45), s); rr.lerp(V(-0.5, 0, 0), s); rc = k < 0.22 ? 0.05 : 0.9; if (k > 0.45) this.anim = null; }
      else if (a === 'hammer') { const s = k < 0.18 ? k / 0.18 : Math.max(0, 1 - (k - 0.18) / 0.3); rr.x += s * 1.3 - (k > 0.18 && k < 0.3 ? 0.8 : 0); rp.y += s * 0.08; if (k > 0.5) this.anim = null; }
      else if (a === 'poop') { // pinch the nose, fan the air
        const s = Math.min(1, k / 0.25) * (k > 1.3 ? Math.max(0, 1 - (k - 1.3) / 0.3) : 1);
        lp.lerp(V(-0.03, -0.075, -0.2), s); lr.lerp(V(1.1, 0.4, -0.6), s); lpinch = s; lc = PM.lerp(lc, 0.8, s);
        rp.lerp(V(0.18 + Math.sin(k * 18) * 0.05, -0.12, -0.32), s); rr.lerp(V(0.1, 0, 0.5 + Math.sin(k * 18) * 0.4), s); rc = PM.lerp(rc, 0.05, s);
        if (k > 1.6) this.anim = null;
      } else if (a === 'caught') { // quick flinch (palms up), then the arms drop out of view as he falls
        const up = Math.min(1, k / 0.12), down = PM.smooth((k - 0.22) / 0.35), s = up * (1 - down);
        rp.lerp(V(0.13, -0.13, -0.34), s); rr.lerp(V(0.95, -0.25, -0.15), s); lp.lerp(V(-0.13, -0.14, -0.33), s); lr.lerp(V(0.95, 0.25, 0.15), s);
        rc = lc = PM.lerp(0.35, 0.1, s);
        if (down > 0) { rp.y -= down * 0.35; lp.y -= down * 0.35; rp.x += down * 0.12; lp.x -= down * 0.12; }
      }
      else if (a === 'drop') { const s = Math.sin(Math.min(1, k / 0.3) * PI); rp.lerp(V(0.15, -0.35, -0.35), s); rc = PM.lerp(rc, 0.05, s); if (k > 0.3) this.anim = null; }
      const kk = 1 - Math.exp(-14 * dt);
      R.arm.position.lerp(rp, kk); L.arm.position.lerp(lp, kk);
      R.arm.rotation.x += (rr.x - R.arm.rotation.x) * kk; R.arm.rotation.y += (rr.y - R.arm.rotation.y) * kk; R.arm.rotation.z += (rr.z - R.arm.rotation.z) * kk;
      L.arm.rotation.x += (lr.x - L.arm.rotation.x) * kk; L.arm.rotation.y += (lr.y - L.arm.rotation.y) * kk; L.arm.rotation.z += (lr.z - L.arm.rotation.z) * kk;
      R.curl += (rc - R.curl) * kk; L.curl += (lc - L.curl) * kk; L.pinch = (L.pinch || 0) + (lpinch - (L.pinch || 0)) * kk;
      setCurl(R, R.curl); setCurl(L, L.curl, L.pinch);
      this.phone.visible = this.torchOn;
      this.hands.visible = !gm.cutscene;
      // the hands live in their own scene: follow the camera
      this.handCam.position.copy(this.cam.position); this.handCam.quaternion.copy(this.cam.quaternion);
      this.hands.position.copy(this.cam.position); this.hands.quaternion.copy(this.cam.quaternion);
    }
  }
  H.Player = Player;
})();
