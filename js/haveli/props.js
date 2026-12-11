/* Munawwar's Haveli — furniture & interactive things: doors, drawers, almirahs, beds to hide under, the dead ber tree,
   lights, windows, decals and the spots where ber / keys / hammer can be hidden. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  const H = (PM.haveli = PM.haveli || {});
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const rnd = PM.seeded(777), R = () => rnd();

  let M, B, scene;
  const W = H.W, D = H.D;
  const world = {
    interact: [],   // { proxy, kind, prompt(g), use(g) }
    proxies: [],    // raycast targets
    spots: [],      // item hiding spots { name, parent, pos, lock, level }
    hides: [],      // hiding places
    lights: [],     // bulb fixtures { pos, color, power, flicker, level }
    doors: [],      // house doors
    spinners: [], rockers: [], swayers: [], tvs: [], toilets: [], clocks: [],
    poi: [],        // patrol points
    anim: [],       // tweening objects { obj, prop, to, k }
  };
  H.world = world;

  // ------------------------------------------------------------------ static prop placement (batched)
  /** placement context: local coordinates rotated by ry (multiples of PI/2) around (x, y, z) */
  function P(x, y, z, ry = 0) {
    const m = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    const add = (mat, g) => {
      g.applyMatrix4(m);
      if (typeof mat === 'number') B.add(M.vc, PM.bake(g, { color: mat }));
      else B.add(mat, g.index ? g.toNonIndexed() : g);
    };
    const api = {
      m,
      box(mat, w, h, d, lx, ly, lz, o = {}) { const g = new T.BoxGeometry(w, h, d); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); g.translate(lx, ly, lz); add(mat, g); return api; },
      cyl(mat, rt, rb, h, lx, ly, lz, o = {}) { const g = new T.CylinderGeometry(rt, rb, h, o.seg || 12, 1, !!o.open); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); g.translate(lx, ly, lz); add(mat, g); return api; },
      sphere(mat, r, lx, ly, lz, sx = 1, sy = 1, sz = 1, seg = 12) { const g = new T.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)); g.scale(sx, sy, sz); g.translate(lx, ly, lz); add(mat, g); return api; },
      geo(mat, g) { add(mat, g); return api; },
      /** collision box in local coords (y relative), plus nav-blocking of covered cells */
      block(x0, x1, z0, z1, h, o = {}) {
        const a = V(x0, 0, z0).applyMatrix4(m), b = V(x1, 0, z1).applyMatrix4(m);
        const bb = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), y0: y + (o.y0 || 0), y1: y + h, sight: o.sight !== undefined ? o.sight : h > 1.3, kind: 'prop' };
        H.addBlocker(bb);
        if (o.nav !== false) {
          const l = H.levelOf(y + 0.3);
          for (let cz = Math.floor(bb.z0); cz <= Math.floor(bb.z1 - 0.001); cz++) for (let cx = Math.floor(bb.x0); cx <= Math.floor(bb.x1 - 0.001); cx++) {
            const ox = Math.min(bb.x1, cx + 1) - Math.max(bb.x0, cx), oz = Math.min(bb.z1, cz + 1) - Math.max(bb.z0, cz);
            if (ox * oz > 0.3) H.navBlock(l, cx, cz);
          }
        }
        return bb;
      },
      /** world position of a local point */
      w(lx, ly, lz) { return V(lx, ly, lz).applyMatrix4(m); },
    };
    return api;
  }
  /** an Object3D placed with the same frame as P(...) for interactive parts */
  function frame(x, y, z, ry = 0) { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; }
  const mesh = (geo, mat, cast = true) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
  const boxMesh = (mat, w, h, d, x, y, z) => { const m = mesh(new T.BoxGeometry(w, h, d), typeof mat === 'number' ? new T.MeshLambertMaterial({ color: mat }) : mat); m.position.set(x, y, z); return m; };
  /** invisible raycast proxy */
  function proxy(parent, w, h, d, x, y, z, ia) {
    const p = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ visible: false }));
    p.position.set(x, y, z); parent.add(p);
    p.userData.ia = ia; ia.proxy = p;
    world.interact.push(ia); world.proxies.push(p);
    return p;
  }
  const tween = (obj, prop, to, k = 7) => { const e = world.anim.find((a) => a.obj === obj && a.prop === prop); if (e) e.to = to; else world.anim.push({ obj, prop, to, k }); };
  H.tween = tween;
  /** item hiding spot: parent (Object3D or null for scene), local pos */
  const spot = (name, parent, pos, lock = null, o = {}) => world.spots.push(Object.assign({ name, parent: parent || scene, pos, lock }, o));

  // ------------------------------------------------------------------ interactive furniture
  /** chest of drawers: n drawers; returns { frame, drawers } ; front faces local +z */
  function drawers(x, y, z, ry, w, h, d, n, name, opts = {}) {
    const p = P(x, y, z, ry), mat = opts.mat || 'wood';
    p.box(mat, w, 0.04, d, 0, h - 0.02, 0).box(mat, 0.04, h, d, -w / 2 + 0.02, h / 2, 0).box(mat, 0.04, h, d, w / 2 - 0.02, h / 2, 0).box(mat, w, h, 0.03, 0, h / 2, -d / 2 + 0.015).box(mat, w, 0.06, d, 0, 0.03, 0);
    p.block(-w / 2, w / 2, -d / 2, d / 2, h, { sight: h > 1.3 });
    const fr = frame(x, y, z, ry), list = [];
    const dh = (h - 0.1) / n;
    for (let i = 0; i < n; i++) {
      const g = new T.Group(); g.position.set(0, 0.07 + dh * i + dh / 2, 0); fr.add(g);
      const dw = w - 0.1, dd = d - 0.06;
      const front = boxMesh(M[opts.front || 'woodDark'] || M.woodDark, dw + 0.04, dh - 0.03, 0.03, 0, 0, d / 2 - 0.01); g.add(front);
      g.add(boxMesh(M.wood, dw, 0.02, dd, 0, -dh / 2 + 0.03, 0));
      g.add(boxMesh(M.wood, 0.02, dh * 0.6, dd, -dw / 2, -dh * 0.2, 0)); g.add(boxMesh(M.wood, 0.02, dh * 0.6, dd, dw / 2, -dh * 0.2, 0)); g.add(boxMesh(M.wood, dw, dh * 0.6, 0.02, 0, -dh * 0.2, -dd / 2));
      g.add(boxMesh(0xb89a4a, 0.12, 0.025, 0.03, 0, 0, d / 2 + 0.02));
      const ia = { kind: 'drawer', name, open: false, g, z0: 0, sound: 'drawer',
        prompt: () => (ia.open ? 'Band karo' : 'Kholo'), use: (gm) => { ia.open = !ia.open; tween(g.position, 'z', ia.open ? Math.min(0.32, d * 0.7) : 0, 9); gm.sfx('drawer', g); gm.noise(g, 2.5); } };
      proxy(g, dw + 0.04, dh - 0.02, 0.06, 0, 0, d / 2, ia);
      list.push({ g, ia });
      spot(`${name} ki daraaz ${i + 1}`, g, V((R() - 0.5) * dw * 0.4, -dh / 2 + 0.07, 0.02), opts.lock || null, { drawer: ia });
    }
    return { fr, list };
  }
  /** hinged cabinet doors (almirah / wardrobe / fridge). front faces +z. hide: can hide inside. lock: key id */
  function cabinet(x, y, z, ry, w, h, d, o = {}) {
    const p = P(x, y, z, ry), mat = o.mat || 'metalGreen';
    p.box(mat, w, h, 0.03, 0, h / 2, -d / 2 + 0.015).box(mat, 0.03, h, d, -w / 2 + 0.015, h / 2, 0).box(mat, 0.03, h, d, w / 2 - 0.015, h / 2, 0)
      .box(mat, w, 0.04, d, 0, h - 0.02, 0).box(mat, w, 0.06, d, 0, 0.03, 0);
    if (!o.noShelf) p.box(mat, w - 0.06, 0.025, d - 0.05, 0, h * 0.62, 0);
    if (o.legs) for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(0x2a2a2a, 0.04, 0.12, 0.04, sx * (w / 2 - 0.04), -0.06, sz * (d / 2 - 0.04));
    p.block(-w / 2, w / 2, -d / 2, d / 2 + 0.02, h, { sight: true });
    const fr = frame(x, y, z, ry);
    const nd = o.single ? 1 : 2, dw = w / nd;
    const ia = { kind: o.hide ? 'almirah' : 'cabinet', name: o.name || 'Almari', open: false, locked: !!o.lock, key: o.lock, leaves: [], sound: o.fridge ? 'fridge' : 'cabinet',
      prompt: (gm) => {
        if (ia.locked) return gm.held && gm.held.kind === ia.key ? '🔑 Taala kholo' : `🔒 Band hai (${H.ITEM_NAMES[ia.key]} chahiye)`;
        return ia.open ? 'Band karo' : 'Kholo';
      },
      use: (gm) => {
        if (ia.locked) { if (gm.held && gm.held.kind === ia.key) { ia.locked = false; gm.consumeHeld(); gm.sfx('unlock', fr); gm.toast('Taala khul gaya! 🔓'); } else { gm.sfx('locked', fr); gm.noise(fr, 3); } return; }
        ia.open = !ia.open;
        ia.leaves.forEach((lf, i) => tween(lf.rotation, 'y', ia.open ? (i === 0 ? -1 : 1) * 1.9 : 0, 6));
        gm.sfx(ia.sound, fr); gm.noise(fr, ia.open ? 4 : 3);
      } };
    for (let i = 0; i < nd; i++) {
      const s = nd === 1 ? -1 : i === 0 ? -1 : 1, hinge = new T.Group();
      hinge.position.set(s * w / 2, 0, d / 2); fr.add(hinge);
      const leaf = boxMesh(M[o.leafMat || mat], dw - 0.01, h - 0.02, 0.03, -s * dw / 2, h / 2, 0.015); hinge.add(leaf);
      if (o.fridge) leaf.add(boxMesh(0xd8d6cc, 0.04, 0.5, 0.04, -s * (dw / 2 - 0.08), 0.1, 0.035));
      else { leaf.add(boxMesh(0xb0a070, 0.025, 0.18, 0.03, -s * (dw / 2 - 0.06), 0, 0.03)); for (const yy of [0.32, -0.32]) leaf.add(boxMesh(M[mat === 'metalGreen' ? 'metalGrey' : 'woodDark'], dw - 0.12, h * 0.3, 0.012, 0, yy * h, 0.018)); }
      if (o.mirror && i === 1) leaf.add(boxMesh(new T.MeshPhongMaterial({ color: 0x8d9aa0, shininess: 120, specular: 0xffffff }), dw * 0.6, h * 0.5, 0.01, 0, 0.08, 0.035));
      ia.leaves.push(hinge);
      if (nd === 1) hinge.rotation.y = 0;
    }
    if (nd === 2) { const l1 = ia.leaves[1]; l1.position.x = w / 2; }
    proxy(fr, w, h, 0.08, 0, h / 2, d / 2 + 0.03, ia);
    if (o.hide) world.hides.push({ kind: 'almirah', ia, pos: p.w(0, 0, 0), out: p.w(0, 0, d / 2 + 0.6), yaw: ry, level: H.levelOf(y + 0.3), h: y });
    if (o.spot !== false) spot(o.spotName || `${ia.name} ke andar`, fr, V((R() - 0.5) * w * 0.4, o.fridge ? h * 0.62 + 0.02 : h * 0.62 + 0.02, -d * 0.1), o.lock ? (o.lockTag || 'almari') : null, { cab: ia });
    return ia;
  }
  /** chest / trunk / suitcase with a hinged lid (front +z) */
  function chest(x, y, z, ry, w, h, d, o = {}) {
    const p = P(x, y, z, ry), mat = o.mat || 'woodDark';
    p.box(mat, w, 0.04, d, 0, 0.02, 0).box(mat, w, h, 0.03, 0, h / 2, d / 2 - 0.015).box(mat, w, h, 0.03, 0, h / 2, -d / 2 + 0.015).box(mat, 0.03, h, d, -w / 2 + 0.015, h / 2, 0).box(mat, 0.03, h, d, w / 2 - 0.015, h / 2, 0);
    if (o.bands) for (const bx of [-w / 3, w / 3]) p.box(0x8a7a40, 0.04, h + 0.01, d + 0.01, bx, h / 2, 0);
    p.block(-w / 2, w / 2, -d / 2, d / 2, h + 0.05, { sight: false });
    const fr = frame(x, y, z, ry), hinge = new T.Group(); hinge.position.set(0, h, -d / 2); fr.add(hinge);
    const lid = boxMesh(M[mat], w + 0.02, 0.05, d + 0.02, 0, 0.025, d / 2); hinge.add(lid);
    if (o.bands) for (const bx of [-w / 3, w / 3]) lid.add(boxMesh(0x8a7a40, 0.045, 0.055, d + 0.03, bx, 0, 0));
    lid.add(boxMesh(0xb89a4a, 0.08, 0.06, 0.02, 0, -0.02, d / 2 + 0.015));
    const ia = { kind: 'lid', name: o.name || 'Sandook', open: false, prompt: () => (ia.open ? 'Band karo' : 'Kholo'),
      use: (gm) => { ia.open = !ia.open; tween(hinge.rotation, 'x', ia.open ? -1.75 : 0, 7); gm.sfx('lid', fr); gm.noise(fr, 3); } };
    proxy(fr, w + 0.04, 0.1, d + 0.04, 0, h + 0.03, 0, ia);
    spot(`${ia.name} ke andar`, fr, V((R() - 0.5) * w * 0.3, 0.06, 0), o.lock || null, { lid: ia });
    return ia;
  }
  /** bed (hide underneath). local: head at -x, length along x, width along z */
  function bed(x, y, z, ry, len, wid, o = {}) {
    const p = P(x, y, z, ry), hgt = o.charpai ? 0.45 : 0.5;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(o.charpai ? 'woodLight' : 'woodDark', 0.07, hgt, 0.07, sx * (len / 2 - 0.04), hgt / 2, sz * (wid / 2 - 0.04));
    p.box(o.charpai ? 'woodLight' : 'woodDark', len, 0.08, 0.06, 0, hgt - 0.04, wid / 2 - 0.03).box(o.charpai ? 'woodLight' : 'woodDark', len, 0.08, 0.06, 0, hgt - 0.04, -wid / 2 + 0.03)
      .box(o.charpai ? 'woodLight' : 'woodDark', 0.06, 0.08, wid, len / 2 - 0.03, hgt - 0.04, 0).box(o.charpai ? 'woodLight' : 'woodDark', 0.06, 0.08, wid, -len / 2 + 0.03, hgt - 0.04, 0);
    if (o.charpai) { for (let i = -6; i <= 6; i++) { p.box(0xb89a6a, len - 0.1, 0.012, 0.015, 0, hgt - 0.02, (i / 13) * wid); p.box(0xa8885a, 0.015, 0.012, wid - 0.1, (i / 13) * len, hgt - 0.015, 0); } }
    else {
      p.box('mattress', len - 0.06, 0.16, wid - 0.06, 0, hgt + 0.06, 0).box('sheet', len - 0.04, 0.05, wid - 0.04, 0.08, hgt + 0.15, 0);
      p.box(0xd8d2c0, 0.32, 0.12, wid * 0.65, -len / 2 + 0.25, hgt + 0.22, 0);
      p.box('woodDark', 0.08, 1.05, wid, -len / 2 - 0.02, 0.52, 0).box('woodDark', 0.1, 0.08, wid + 0.06, -len / 2 - 0.02, 1.08, 0);
      // a few hanging sheet edges so the gap under the bed reads as a hiding place
      p.box('sheet', len - 0.2, 0.18, 0.012, 0.08, hgt + 0.02, wid / 2 - 0.005).box('sheet', len - 0.2, 0.18, 0.012, 0.08, hgt + 0.02, -wid / 2 + 0.005);
    }
    p.block(-len / 2, len / 2, -wid / 2, wid / 2, o.charpai ? 0.5 : 0.75, { sight: false });
    const fr = frame(x, y, z, ry);
    if (!o.charpai || o.hide) {
      const ia = { kind: 'bed', name: o.name || 'Palang', prompt: () => 'Neeche chhupo 🛏', use: (gm) => gm.hide(hideRec) };
      proxy(fr, len, 0.5, wid, 0, hgt * 0.5, 0, ia);
      const side = o.side || 1; // which long side you crawl out of (+z / -z local)
      const hideRec = { kind: 'bed', ia, pos: p.w(0.1, 0, 0), out: p.w(0.1, 0, side * (wid / 2 + 0.45)), yaw: ry + (side > 0 ? 0 : PI), level: H.levelOf(y + 0.3), h: y };
      world.hides.push(hideRec);
      ia.hideRec = hideRec;
    }
    spot(`${o.name || 'Palang'} ke neeche`, null, p.w((R() - 0.5) * len * 0.4, 0.02, (R() - 0.5) * wid * 0.3), null, { under: true });
    return fr;
  }
  function table(x, y, z, ry, w, d, h = 0.78, mat = 'wood', spotName) {
    const p = P(x, y, z, ry);
    p.box(mat, w, 0.05, d, 0, h - 0.025, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(mat, 0.06, h - 0.05, 0.06, sx * (w / 2 - 0.06), (h - 0.05) / 2, sz * (d / 2 - 0.06));
    p.block(-w / 2, w / 2, -d / 2, d / 2, h, { sight: false });
    if (spotName) spot(spotName, null, p.w((R() - 0.5) * w * 0.5, h + 0.01, (R() - 0.5) * d * 0.4));
    return p;
  }
  function chair(x, y, z, ry, mat = 'wood') {
    const p = P(x, y, z, ry);
    p.box(mat, 0.44, 0.04, 0.42, 0, 0.45, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(mat, 0.04, 0.45, 0.04, sx * 0.19, 0.225, sz * 0.18);
    for (const sx of [-1, 1]) p.box(mat, 0.04, 0.5, 0.04, sx * 0.19, 0.72, -0.18);
    p.box(mat, 0.42, 0.12, 0.03, 0, 0.9, -0.18).box(mat, 0.42, 0.05, 0.03, 0, 0.66, -0.18);
    p.block(-0.22, 0.22, -0.21, 0.21, 0.5, { nav: false, sight: false });
  }
  function shelf(x, y, z, ry, w, h, d, levels, mat = 'wood', stuff = 'jars') {
    const p = P(x, y, z, ry);
    p.box(mat, 0.04, h, d, -w / 2, h / 2, 0).box(mat, 0.04, h, d, w / 2, h / 2, 0).box(mat, w, h, 0.02, 0, h / 2, -d / 2);
    for (let i = 0; i <= levels; i++) {
      const yy = 0.05 + (i * (h - 0.1)) / levels; p.box(mat, w, 0.03, d, 0, yy, 0);
      if (i === levels) continue;
      for (let k = 0; k < Math.floor(w / 0.16); k++) {
        if (R() < 0.3) continue;
        const xx = -w / 2 + 0.1 + k * 0.16, gap = (h - 0.1) / levels;
        if (stuff === 'books') { const bh = gap * (0.6 + R() * 0.3); p.box([0x5a1e1e, 0x1e3a5a, 0x2e4a2a, 0x6a5020, 0x3a2a4a][(R() * 5) | 0], 0.035 + R() * 0.03, bh, d * 0.8, xx, yy + bh / 2 + 0.015, 0); p.box([0x6a2e2e, 0x2e4a6a, 0x3e5a3a][(R() * 3) | 0], 0.035, bh * 0.95, d * 0.8, xx + 0.05, yy + bh * 0.47 + 0.015, 0); }
        else if (stuff === 'jars') { const jh = gap * (0.4 + R() * 0.3); p.cyl([0x7a5a2a, 0x9a3a1a, 0x5a6a2a, 0x8a8a7a][(R() * 4) | 0], 0.05, 0.055, jh, xx, yy + jh / 2 + 0.015, 0, { seg: 10 }); p.cyl(0x8a2a1a, 0.045, 0.045, 0.03, xx, yy + jh + 0.03, 0, { seg: 10 }); }
        else { p.box([0x6a5a40, 0x4a4030, 0x8a7a5a][(R() * 3) | 0], 0.12, gap * 0.5, d * 0.7, xx, yy + gap * 0.25 + 0.015, 0); }
      }
    }
    p.block(-w / 2 - 0.02, w / 2 + 0.02, -d / 2, d / 2, h, { sight: h > 1.3 });
    return p;
  }
  /** a framed picture on a wall: tex = canvas texture; facing local +z */
  function picture(x, y, z, ry, w, h, map, frameCol = 0x3a2412) {
    const fr = frame(x, y, z, ry);
    fr.add(boxMesh(frameCol, w + 0.08, h + 0.08, 0.03, 0, 0, 0));
    const pic = mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map }), false); pic.position.z = 0.017; fr.add(pic);
    return fr;
  }
  function decal(mat, x, y, z, nx, ny, nz, s, rot = R() * PI * 2) {
    const g = new T.PlaneGeometry(s, s);
    const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.lookAt(x + nx, y + ny, z + nz); m.rotateZ(rot);
    m.updateMatrix(); g.applyMatrix4(m.matrix);
    B.add(mat, g.toNonIndexed());
  }
  function bulb(x, y, z, o = {}) {
    const p = P(x, y, z);
    if (o.tube) { p.box(0x444444, 0.9, 0.04, 0.08, 0, 0.02, 0); p.cyl(o.off ? 0x777777 : 0xeaffef, 0.02, 0.02, 0.8, 0, -0.02, 0, { rz: PI / 2, seg: 8 }); }
    else { p.cyl(0x222222, 0.006, 0.006, o.wire || 0.5, 0, (o.wire || 0.5) / 2, 0, { seg: 4 }); p.cyl(0x3a3020, 0.025, 0.03, 0.06, 0, -0.01, 0, { seg: 8 }); if (o.shade) p.cyl(0x2e4a3a, 0.06, 0.2, 0.14, 0, -0.07, 0, { open: true, seg: 14 }); }
    if (!o.off) {
      const glow = new T.Mesh(new T.SphereGeometry(o.tube ? 0.03 : 0.045, 10, 8), new T.MeshBasicMaterial({ color: o.color || 0xffd28a }));
      glow.position.set(x, y - (o.tube ? 0.02 : 0.07), z); if (o.tube) glow.scale.set(14, 0.7, 0.7); scene.add(glow);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: H.glowTex, color: o.color || 0xffb05a, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
      sp.scale.setScalar(o.tube ? 1.2 : 0.7); sp.position.copy(glow.position); scene.add(sp);
      world.lights.push({ pos: glow.position.clone(), color: o.color || 0xffb36a, power: o.power || 1, flicker: o.flicker || 0, level: H.levelOf(y - 1), glow, sprite: sp, range: o.range || 7 });
    }
  }
  function fan(x, y, z) {
    const p = P(x, y, z); p.cyl(0x2a2a2a, 0.012, 0.012, 0.35, 0, -0.175, 0, { seg: 6 });
    const g = frame(x, y - 0.38, z);
    g.add(boxMesh(0x3a3a3a, 0.16, 0.08, 0.16, 0, 0, 0));
    for (let i = 0; i < 3; i++) { const b = boxMesh(M.metalGrey, 0.62, 0.012, 0.13, 0.38, -0.02, 0); const h2 = new T.Group(); h2.rotation.y = (i * 2 * PI) / 3; h2.add(b); b.rotation.x = 0.12; g.add(h2); }
    world.spinners.push({ obj: g, speed: 0.6 + R() * 0.8 });
  }
  function windowAt(e, line, s, l, side) {
    // side: +1 room on the positive side of the line
    const y0 = H.BASE[l];
    const o = 0.1 * side + 0.012 * side;
    const cx = e === 'h' ? s + 0.5 : line + o, cz = e === 'h' ? line + o : s + 0.5;
    const ry = e === 'h' ? (side > 0 ? 0 : PI) : side > 0 ? PI / 2 : -PI / 2;
    const p = P(cx, y0, cz, ry);
    p.box(M.glass, 0.78, 1.1, 0.01, 0, 1.55, 0).box('woodDark', 0.9, 0.07, 0.05, 0, 0.98, 0.02).box('woodDark', 0.9, 0.07, 0.05, 0, 2.12, 0.02).box('woodDark', 0.07, 1.2, 0.05, -0.42, 1.55, 0.02).box('woodDark', 0.07, 1.2, 0.05, 0.42, 1.55, 0.02);
    for (let k = -2; k <= 2; k++) p.box(0x1e1e1e, 0.018, 1.1, 0.018, k * 0.15, 1.55, 0.03);
    for (let k = 0; k < 3; k++) p.box('woodLight', 1.0, 0.1, 0.025, 0, 1.2 + k * 0.33 + (R() - 0.5) * 0.08, 0.06, { rz: (R() - 0.5) * 0.5 });
    p.box(H.moonMat, 0.74, 1.04, 0.01, 0, 1.55, 0.005);
  }
  H.moonMat = null;

  // ------------------------------------------------------------------ house doors
  function buildDoors() {
    for (const d of H.DOORS) {
      if (d.t === 'arch' || !d.geo) continue;
      const g = d.geo, len = g.b - g.a, hgt = g.top - 0.02;
      const hingeX = d.t === 'front' && d.half === 1 ? g.b : g.a;
      const dir = d.t === 'front' && d.half === 1 ? -1 : 1;
      const pivot = new T.Group();
      if (g.e === 'h') pivot.position.set(hingeX, g.y0, g.line); else { pivot.position.set(g.line, g.y0, hingeX); pivot.rotation.y = -PI / 2; }
      scene.add(pivot);
      const leafMat = d.t === 'front' ? M.woodDark : M.wood;
      const leaf = mesh(new T.BoxGeometry(len, hgt, 0.06), leafMat); leaf.position.set(dir * len / 2, hgt / 2, 0); pivot.add(leaf);
      // panels + handle
      for (const yy of [0.28, 0.72]) leaf.add(boxMesh(M.woodDark, len * 0.7, hgt * 0.3, 0.075, 0, (yy - 0.5) * hgt, 0));
      leaf.add(boxMesh(0xb08a3a, 0.04, 0.12, 0.1, dir * (len / 2 - 0.1), 0, 0));
      if (d.t === 'front') { for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) leaf.add(boxMesh(0x4a4a44, 0.05, 0.05, 0.09, (k - 1) * 0.25, (i - 1.5) * 0.55, 0)); }
      const o = 0.07;
      const blk = H.addBlocker(g.e === 'h' ? { x0: g.a, x1: g.b, z0: g.line - o, z1: g.line + o, y0: g.y0, y1: g.y0 + g.top, kind: 'door' } : { x0: g.line - o, x1: g.line + o, z0: g.a, z1: g.b, y0: g.y0, y1: g.y0 + g.top, kind: 'door' });
      d.open = false; d.pivot = pivot; d.blk = blk; d.locked = d.t === 'locked' || d.t === 'boarded' || d.t === 'front'; d.dir = dir;
      d.center = g.e === 'h' ? V((g.a + g.b) / 2, g.y0 + 1, g.line) : V(g.line, g.y0 + 1, (g.a + g.b) / 2);
      if (d.t === 'boarded') {
        d.planks = [];
        for (let k = 0; k < 3; k++) {
          const pl = mesh(new T.BoxGeometry(len + 0.3, 0.14, 0.04), M.woodLight); pl.position.set(dir * len / 2, 0.6 + k * 0.5, 0.08); pl.rotation.z = (k - 1) * 0.35; pivot.add(pl);
          for (const sx of [-1, 1]) pl.add(boxMesh(0x777777, 0.03, 0.03, 0.03, sx * (len / 2 + 0.05), 0, 0.03));
          d.planks.push(pl);
        }
        d.hits = 0;
      }
      if (d.t === 'locked') { const lock = boxMesh(0x8a7a3a, 0.09, 0.12, 0.05, dir * (len / 2 - 0.1), -0.1, 0.07); leaf.add(lock); const lock2 = lock.clone(); lock2.position.z = -0.07; leaf.add(lock2); d.padlocks = [lock, lock2]; }
      if (d.t === 'front') {
        if (d.half === 0) { // chains + big padlock across both halves
          const ch = new T.Group(); ch.position.set(len, 1.1, 0.06); pivot.add(ch);
          for (let k = -6; k <= 6; k++) { const ring = mesh(new T.TorusGeometry(0.035, 0.009, 5, 10), M.metalGrey); ring.position.set(k * 0.06, Math.sin(k * 0.6) * 0.02 - Math.abs(k) * 0.01, 0); ring.rotation.y = k % 2 ? PI / 2 : 0; ch.add(ring); }
          const pl = boxMesh(0x9a8a40, 0.13, 0.15, 0.06, 0, -0.12, 0.02); ch.add(pl); d.chains = ch;
          for (const zz of [0.09, -0.09]) { const c2 = ch.clone(); c2.position.z = zz; }
        }
      }
      const ia = { kind: 'door', door: d, prompt: (gm) => doorPrompt(gm, d), use: (gm) => useDoor(gm, d) };
      proxy(pivot, len, hgt, 0.14, dir * len / 2, hgt / 2, 0, ia);
      world.doors.push(d);
    }
  }
  H.ITEM_NAMES = { tkey: 'Tehkhane ki chabi', akey: 'Almari ki chabi', hammer: 'Hathora', ber: 'Ber' };
  function doorPrompt(gm, d) {
    if (d.t === 'front') return gm.ber >= 5 ? '🚪 BHAAGO! Darwaza kholo' : `🔒 Bahar nikalne ke liye 5 ber chahiye (${gm.ber}/5)`;
    if (d.t === 'boarded' && d.locked) return gm.held && gm.held.kind === 'hammer' ? `🔨 Takhte todo (${d.hits}/3)` : '🪵 Takhte lage hain (hathora chahiye)';
    if (d.locked) return gm.held && gm.held.kind === d.key ? '🔑 Taala kholo' : `🔒 Band hai (${H.ITEM_NAMES[d.key]} chahiye)`;
    return d.open ? 'Darwaza band karo' : 'Darwaza kholo';
  }
  H.setDoor = (d, open, gm, by) => {
    if (d.open === open) return;
    d.open = open; d.blk.on = !open;
    const ang = open ? d.dir * (by && by.swing ? by.swing : 1.75) : 0;
    tween(d.pivot.rotation, 'y', (d.pivot.userData.base = d.pivot.userData.base === undefined ? d.pivot.rotation.y : d.pivot.userData.base) + (d.geo.e === 'h' ? -ang : -ang), 5);
    if (gm) { gm.sfx(open ? 'doorOpen' : 'doorClose', d.pivot); gm.noise(d.center, open ? 5 : 6); }
  };
  function useDoor(gm, d) {
    if (d.t === 'front') { if (gm.ber >= 5) gm.escape(d); else { gm.sfx('locked', d.pivot); gm.toast(`Pehle 5 ber dhoondo! (${gm.ber}/5)`); } return; }
    if (d.t === 'boarded' && d.locked) {
      if (gm.held && gm.held.kind === 'hammer') {
        gm.player.play('hammer'); d.hits++;
        gm.sfx('hammer', d.pivot); gm.noise(d.center, 16);
        const pl = d.planks[d.hits - 1];
        if (pl) { pl.userData.fall = { v: 0, spin: (R() - 0.5) * 4 }; world.anim.push({ fallPlank: pl }); }
        if (d.hits >= 3) { d.locked = false; d.t = 'door'; gm.toast('Takhte toot gaye! 🔨'); H.rebuildNav && H.rebuildNav(); }
      } else { gm.sfx('locked', d.pivot); gm.noise(d.center, 2); }
      return;
    }
    if (d.locked) {
      if (gm.held && gm.held.kind === d.key) { d.locked = false; gm.consumeHeld(); (d.padlocks || []).forEach((p) => (p.visible = false)); gm.sfx('unlock', d.pivot); gm.toast('Tehkhane ka taala khul gaya! 🔓'); }
      else { gm.sfx('locked', d.pivot); gm.noise(d.center, 3); }
      return;
    }
    H.setDoor(d, !d.open, gm);
  }

  // ------------------------------------------------------------------ furnishing
  function furnish(images) {
    const y1 = 0, y2 = H.FH, y0 = -H.FH;
    const portrait = images.munawwar || null;
    const wanted = images.wanted;

    // ============ GROUND FLOOR
    // --- kitchen (K: x0..8, z0..6)
    { const p = P(2.8, y1, 0.4);
      p.box('wood', 5.4, 0.86, 0.62, 0, 0.43, 0).box(0x6e6a62, 5.5, 0.05, 0.68, 0, 0.885, 0.02); // counter + stone top
      p.box(0x9aa09c, 0.6, 0.12, 0.45, -0.9, 0.86, 0.02).box(0x2a2a2a, 0.5, 0.02, 0.36, -0.9, 0.92, 0.02).cyl(0x9a9a9a, 0.015, 0.015, 0.3, -0.9, 1.05, -0.18, { seg: 6 }); // sink + tap
      for (const bx of [1.2, 1.6]) { p.cyl(0x222222, 0.12, 0.12, 0.04, bx, 0.93, 0.02, { seg: 14 }); p.cyl(0x3a3a3a, 0.16, 0.12, 0.18, bx, 1.03, 0.02, { seg: 14 }); } // stove + pateelas
      p.box('wood', 4.2, 0.03, 0.3, -0.4, 1.6, -0.15).box('wood', 4.2, 0.03, 0.3, -0.4, 2.0, -0.15);
      for (let i = 0; i < 12; i++) p.cyl([0x7a5a2a, 0x9a3a1a, 0x5a6a2a, 0xc0b8a0][i % 4], 0.05, 0.05, 0.14 + R() * 0.1, -2.3 + i * 0.35, 1.7 + (i % 2) * 0.4, -0.15, { seg: 10 });
      p.block(-2.7, 2.7, -0.3, 0.36, 0.9);
      spot('Bawarchi khane ke shelf par', null, p.w(0.6, 2.03, -0.12));
      spot('Choolhe ki pateeli mein', null, p.w(1.6, 1.1, 0.02));
      bulb(3.5, y1 + 2.6, 3, { color: 0xffc070, flicker: 0.6 });
      cabinet(6.6, y1, 0.42, 0, 0.78, 1.75, 0.72, { mat: 'metalGrey', single: true, fridge: true, name: 'Fridge', spotName: 'Fridge ke andar' });
      table(3.5, y1, 3.6, 0, 1.3, 0.85, 0.76, 'woodLight', 'Rasoi ki mez par'); chair(3.5, y1, 4.4, PI); chair(2.6, y1, 3.6, -PI / 2);
      drawers(7.55, y1, 1.8, -PI / 2, 0.8, 0.9, 0.55, 2, 'Rasoi ki almari');
      P(5.3, y1, 0.75).cyl(0xa02020, 0.17, 0.17, 0.75, 0, 0.375, 0, { seg: 14 }).cyl(0x777777, 0.05, 0.05, 0.08, 0, 0.8, 0).block(-0.18, 0.18, -0.18, 0.18, 0.8, { nav: false });
      shelf(0.3, y1, 3.2, PI / 2, 1.6, 1.8, 0.4, 4, 'wood', 'jars');
      decal(M.blood, 2.2, y1 + 0.005, 2.3, 0, 1, 0, 1.4); decal(M.hand, 0.11, 1.3, 1.8, 1, 0, 0, 0.35, 0.2);
      world.poi.push(V(3.5, y1, 2.5));
    }
    // --- dining (D: x8..16, z0..6)
    { table(12, y1, 2.6, 0, 3.0, 1.1, 0.78, 'woodDark', 'Khaane ki mez par');
      for (const cx of [11, 12, 13]) { chair(cx, y1, 1.75, 0, 'woodDark'); chair(cx, y1, 3.45, PI, 'woodDark'); }
      drawers(10.3, y1, 0.36, 0, 1.8, 0.85, 0.55, 3, 'Sideboard');
      const cab = cabinet(14.2, y1, 0.36, 0, 1.0, 1.9, 0.5, { mat: 'woodDark', name: 'Bartanon ki almari', spotName: 'Bartanon ki almari mein' });
      if (portrait) picture(10.3, y1 + 1.75, 0.12, 0, 0.55, 0.86, portrait, 0x6a4a1a);
      fan(12, y1 + H.CH, 2.6);
      bulb(9.5, y1 + 2.5, 4.5, { color: 0xffb860, flicker: 0.15 });
      decal(M.blood, 13.5, y1 + 0.005, 4.4, 0, 1, 0, 1.0);
      world.poi.push(V(12, y1, 4.5));
    }
    // --- store (S: x16..20, z0..6) behind the boarded door
    { const p = P(18, y1, 0.35);
      shelf(18, y1, 0.3, 0, 3.4, 2.0, 0.45, 4, 'woodLight', 'boxes');
      spot('Store ke shelf par', null, V(17.2, y1 + 1.06, 0.3), 'store');
      for (let i = 0; i < 4; i++) P(16.6 + (i % 2) * 0.6, y1, 3.6 + Math.floor(i / 2) * 0.7).sphere(0xb8a27a, 0.32, 0, 0.3, 0, 1, 1.1, 0.9);
      P(16.9, y1, 4.0).block(-0.6, 0.6, -0.8, 0.8, 0.7, { sight: false });
      chest(18.6, y1, 4.8, PI, 1.0, 0.5, 0.55, { name: 'Purana sandook', bands: true, lock: 'store' });
      for (const [bx, bz, s] of [[19.3, 2.4, 0.6], [19.4, 3.2, 0.45], [19.3, 2.4, 0.4]]) P(bx, y1 + (s === 0.4 ? 0.6 : 0), bz).box('woodLight', s, s, s, 0, s / 2, 0);
      P(19.3, y1, 2.8).block(-0.35, 0.35, -0.75, 0.75, 1.0);
      bulb(18, y1 + 2.7, 3, { color: 0xffa050, flicker: 0.8, power: 0.7 });
      decal(M.cobweb, 16.3, y1 + 2.8, 0.3, 1, -0.3, 1, 1.0, 0);
    }
    // --- bathroom (B: x20..24, z0..6) — Munawwar's "dhulai" room
    { const p = P(22.6, y1, 0.42);
      p.box(0xd8d4c8, 0.42, 0.4, 0.55, 0, 0.2, 0.1).cyl(0xe0dcd0, 0.22, 0.18, 0.12, 0, 0.44, 0.15, { seg: 16 }).box(0xd8d4c8, 0.45, 0.4, 0.2, 0, 0.75, -0.18).box(0x9a9a9a, 0.05, 0.03, 0.05, 0.15, 0.97, -0.16);
      p.block(-0.25, 0.25, -0.3, 0.5, 0.95);
      world.toilets.push(p.w(0, 0, 0.15));
      spot('Flush ki tanki mein', null, p.w(0, 0.97, -0.18));
      P(21.6, y1, 0.6).cyl(0x2c6aa0, 0.2, 0.16, 0.36, 0, 0.18, 0, { seg: 14, open: false }).cyl(0x2a8a4a, 0.07, 0.06, 0.18, 0.32, 0.09, 0.1, { seg: 10 });
      const tub = P(23.45, y1, 2.9, -PI / 2);
      tub.box(0xcfccc2, 1.7, 0.08, 0.72, 0, 0.12, 0).box(0xcfccc2, 1.7, 0.55, 0.06, 0, 0.35, 0.33).box(0xcfccc2, 1.7, 0.55, 0.06, 0, 0.35, -0.33).box(0xcfccc2, 0.06, 0.55, 0.72, 0.82, 0.35, 0).box(0xcfccc2, 0.06, 0.55, 0.72, -0.82, 0.35, 0);
      tub.box(0x5a4a2a, 1.6, 0.02, 0.6, 0, 0.2, 0); tub.block(-0.85, 0.85, -0.36, 0.36, 0.62, { sight: false });
      spot('Bathtub mein', null, tub.w(0.3, 0.22, 0));
      P(20.25, y1, 2.2, PI / 2).box(0xd8d4c8, 0.55, 0.15, 0.42, 0, 0.82, 0.1).cyl(0xd0ccc0, 0.05, 0.07, 0.75, 0, 0.4, 0.1).box(0x7d8a90, 0.5, 0.65, 0.02, 0, 1.5, -0.08);
      decal(M.blood, 21.8, y1 + 0.005, 3.2, 0, 1, 0, 1.6); decal(M.hand, 23.88, 1.2, 1.4, -1, 0, 0, 0.4, 0.4); decal(M.hand, 23.88, 1.0, 1.9, -1, 0, 0, 0.4, -0.3);
      bulb(21.8, y1 + 2.65, 3, { color: 0xd8ffd0, flicker: 0.9, power: 0.8 });
      world.bathroom = { inside: V(22, y1, 2.5), door: H.DOORS.find((d) => d.bath) };
    }
    // --- Ammi ka kamra (W: x0..8, z6..14)
    { bed(1.25, y1, 8.6, 0, 2.2, 1.5, { name: 'Ammi ka palang', side: 1 });
      cabinet(6.4, y1, 6.42, 0, 1.0, 1.9, 0.55, { hide: true, name: 'Steel ki almari', mirror: true });
      drawers(1.3, y1, 13.62, PI, 1.2, 0.8, 0.5, 2, 'Singhaar mez');
      P(1.3, y1, 13.85).box(0x7d8a90, 0.8, 0.9, 0.02, 0, 1.4, 0).box('woodDark', 0.9, 1.0, 0.03, 0, 1.4, 0.02);
      // rocking chair (rocks by itself...)
      { const g = frame(5.2, y1, 11.2, -PI / 2), rk = new T.Group(); g.add(rk);
        const mk = (w, h, d, x, y, z, rx = 0) => { const m = boxMesh(M.woodDark, w, h, d, x, y, z); m.rotation.x = rx; rk.add(m); };
        mk(0.5, 0.04, 0.48, 0, 0.45, 0); for (const sx of [-0.22, 0.22]) { mk(0.04, 0.42, 0.04, sx, 0.25, 0.18); mk(0.04, 0.95, 0.04, sx, 0.72, -0.2, -0.15); const r2 = mesh(new T.TorusGeometry(0.75, 0.02, 4, 24, 0.9), M.woodDark); r2.rotation.set(0, PI / 2, PI + 1.12); r2.position.set(sx, 0.78, 0.05); rk.add(r2); }
        mk(0.48, 0.5, 0.03, 0, 0.95, -0.25, -0.15);
        world.rockers.push({ obj: rk, amp: 0.12, speed: 1.6, ax: 'x' });
        P(5.2, y1, 11.2).block(-0.3, 0.3, -0.35, 0.35, 0.6, { nav: false, sight: false }); }
      table(6.9, y1, 12.9, 0, 0.9, 0.55, 0.75, 'woodDark', 'Silai machine ke paas');
      P(6.9, y1 + 0.75, 12.9).box(0x1a1a1a, 0.4, 0.22, 0.2, 0, 0.11, 0).box(0xb8a040, 0.08, 0.05, 0.08, 0.18, 0.2, 0);
      P(3.6, y1 + 0.005, 10.5).box(0x2a5a3a, 0.8, 0.01, 1.4, 0, 0, 0); // prayer mat
      bulb(4, y1 + 2.55, 10, { color: 0xffb060, flicker: 0.3, shade: true });
      decal(M.blood, 4.3, y1 + 0.005, 8.0, 0, 1, 0, 0.9);
      world.poi.push(V(4, y1, 10));
    }
    // --- aangan / courtyard (C: x8..16, z6..14): the dead ber tree
    { const tb = new H.Batch();
      const bark = 0x3b2c22, bark2 = 0x2a1f18;
      const branch = (pts, r0, r1, col) => { const g = PM.taperTube(pts.map(([x, y, z]) => V(x, y, z)), (t) => r0 + (r1 - r0) * t, { seg: 12, radial: 8, caps: true }); B.add(M.vc, PM.bake(g, { color: col })); };
      const tx = 11.6, tz = 9.6;
      branch([[tx, 0, tz], [tx + 0.1, 1.0, tz - 0.05], [tx - 0.1, 2.0, tz + 0.1], [tx + 0.05, 2.9, tz]], 0.32, 0.14, bark);
      const rr = PM.seeded(99);
      const grow = (x, y, z, dx, dy, dz, len, r, depth) => {
        if (depth <= 0 || len < 0.25) return;
        const pts = [[x, y, z]]; let cx = x, cy = y, cz = z;
        for (let k = 1; k <= 3; k++) { cx += dx * len / 3 + (rr() - 0.5) * 0.2; cy += dy * len / 3 + (rr() - 0.5) * 0.12; cz += dz * len / 3 + (rr() - 0.5) * 0.2; pts.push([cx, cy, cz]); }
        branch(pts, r, r * 0.55, depth % 2 ? bark : bark2);
        const n = depth > 2 ? 3 : 2;
        for (let i = 0; i < n; i++) { const a = rr() * PI * 2; grow(cx, cy, cz, dx * 0.5 + Math.cos(a) * 0.7, 0.35 + rr() * 0.5, dz * 0.5 + Math.sin(a) * 0.7, len * 0.68, r * 0.55, depth - 1); }
      };
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; grow(tx, 2.2 + i * 0.25, tz, Math.cos(a), 0.55, Math.sin(a), 1.6, 0.1, 4); }
      for (let i = 0; i < 5; i++) { const a = i * 1.25; branch([[tx, 0.15, tz], [tx + Math.cos(a) * 0.5, 0.05, tz + Math.sin(a) * 0.5], [tx + Math.cos(a) * 0.9, 0.0, tz + Math.sin(a) * 0.9]], 0.12, 0.03, bark2); }
      H.addBlocker({ x0: tx - 0.35, x1: tx + 0.35, z0: tz - 0.35, z1: tz + 0.35, y0: 0, y1: 3, kind: 'prop', sight: false }); H.navBlock(1, 11, 9);
      // a few shrivelled ber still hanging (decor)
      for (let i = 0; i < 6; i++) { const b = mesh(new T.SphereGeometry(0.04, 10, 8), M.ber); b.scale.set(1, 1.2, 1); b.position.set(tx + (rr() - 0.5) * 2.4, 2.9 + rr() * 0.8, tz + (rr() - 0.5) * 2.4); scene.add(b); }
      spot('Ber ke darakht ki jadon mein', null, V(tx + 0.45, 0.03, tz + 0.35));
      // hand pump + bucket
      const hp = P(9.0, y1, 7.0); hp.box(0x6a6a5a, 0.6, 0.1, 0.6, 0, 0.05, 0).cyl(0x2e4a3e, 0.06, 0.08, 1.0, 0, 0.55, 0).cyl(0x2e4a3e, 0.03, 0.03, 0.3, 0.12, 0.85, 0, { rz: PI / 2 + 0.4 }).cyl(0x2e4a3e, 0.02, 0.02, 0.8, -0.3, 1.1, 0, { rz: -1.1 });
      hp.block(-0.3, 0.3, -0.3, 0.3, 1.1, { sight: false });
      P(9.4, y1, 7.5).cyl(0x7a7a72, 0.16, 0.13, 0.3, 0, 0.15, 0, { seg: 14 });
      spot('Nalke ki balti mein', null, V(9.4, y1 + 0.08, 7.5));
      bed(13.9, y1, 11.7, PI / 2, 1.9, 0.95, { charpai: true, name: 'Charpai' });
      // clothesline with kurtas swaying in the night wind
      P(12, y1, 12.75).cyl(0x2a2a2a, 0.006, 0.006, 7.4, 0, 2.05, 0, { rz: PI / 2, seg: 4 });
      for (const [kx, col] of [[9.6, 0xd9d4c8], [11.0, 0x8aa6b8], [13.4, 0xc8c0b0], [14.6, 0x6a2a2a]]) {
        const g = frame(kx, y1 + 2.05, 12.75); const k = mesh(new T.PlaneGeometry(0.62, 1.05, 2, 4), new T.MeshLambertMaterial({ color: col, side: T.DoubleSide })); k.position.y = -0.5; g.add(k);
        const sl = mesh(new T.PlaneGeometry(1.0, 0.22), k.material); sl.position.y = -0.12; g.add(sl);
        world.swayers.push({ obj: g, amp: 0.18, speed: 0.7 + R() * 0.5, ph: R() * 6 });
      }
      for (const [mx, mz] of [[15.5, 6.5], [15.5, 7.2]]) { P(mx, y1, mz).sphere(0x9a5a3a, 0.24, 0, 0.26, 0, 1, 1.15, 1).cyl(0x9a5a3a, 0.09, 0.12, 0.1, 0, 0.55, 0); }
      P(15.5, y1, 6.85).block(-0.3, 0.3, -0.65, 0.65, 0.6, { sight: false, nav: false });
      spot('Matke ke andar', null, V(15.5, y1 + 0.45, 6.5));
      for (const [px, pz] of [[8.4, 13.5], [15.5, 13.4], [8.4, 9.9]]) P(px, y1, pz).cyl(0x8a4a2a, 0.2, 0.15, 0.35, 0, 0.175, 0).cyl(0x3a2a1a, 0.015, 0.02, 0.7, 0, 0.7, 0, { seg: 5 }).cyl(0x3a2a1a, 0.01, 0.01, 0.4, 0.1, 0.9, 0, { rz: 0.8, seg: 4 });
      decal(M.blood, 12.8, y1 + 0.005, 8.2, 0, 1, 0, 1.3);
      world.poi.push(V(10, y1, 11), V(13.5, y1, 8));
    }
    // --- stair hall (T)
    { const gc = P(18.35, y1, 8.0, PI / 2); // grandfather clock
      gc.box('woodDark', 0.5, 2.1, 0.35, 0, 1.05, 0).cyl(0xe8e0c8, 0.17, 0.17, 0.02, 0, 1.75, 0.18, { rx: PI / 2, seg: 20 }).box(M.glass, 0.3, 0.9, 0.01, 0, 0.8, 0.18);
      gc.block(-0.25, 0.25, -0.18, 0.18, 2.1);
      const pend = frame(18.35, y1 + 1.2, 8.0, PI / 2); const pg = new T.Group(); pend.add(pg); const rod = boxMesh(0xb89a4a, 0.015, 0.6, 0.015, 0, -0.3, 0.12); pg.add(rod); const bob = mesh(new T.CylinderGeometry(0.07, 0.07, 0.02, 14), new T.MeshLambertMaterial({ color: 0xc8a84a })); bob.rotation.x = PI / 2; bob.position.set(0, -0.6, 0.12); pg.add(bob);
      world.rockers.push({ obj: pg, amp: 0.25, speed: 3.1, ax: 'z' }); world.clocks.push(V(18.35, y1 + 1.5, 8));
      drawers(18.35, y1, 11.0, PI / 2, 0.7, 0.75, 0.45, 1, 'Telephone ki mez');
      P(18.35, y1 + 0.75, 11.0, PI / 2).box(0x141414, 0.22, 0.09, 0.2, 0, 0.045, 0).cyl(0x141414, 0.025, 0.025, 0.24, 0, 0.12, 0, { rz: PI / 2, seg: 6 });
      P(19.6, y1, 6.35).box('woodDark', 1.4, 0.06, 0.4, 0, 0.45, 0).box('woodDark', 0.06, 0.45, 0.35, -0.65, 0.22, 0).box('woodDark', 0.06, 0.45, 0.35, 0.65, 0.22, 0).block(-0.7, 0.7, -0.2, 0.2, 0.5, { sight: false });
      spot('Bench par', null, V(19.9, y1 + 0.49, 6.35));
      bulb(20.5, y1 + 2.6, 10, { color: 0xffbd70, flicker: 0.25, shade: true });
      bulb(17, y1 + 2.6, 12.5, { color: 0xffa860, flicker: 0.7, power: 0.6 });
      decal(M.hand, 19.5, 1.5, 6.11, 0, 0, 1, 0.4, 0.2);
      world.poi.push(V(20, y1, 9.5), V(19, y1, 13.5));
    }
    // --- baithak (R: x0..10, z14..20)
    { P(4.5, y1 + 0.004, 16.9).box('rug', 4.2, 0.008, 3.0, 0, 0, 0);
      const sofa = (x, z, ry, w) => { const p = P(x, y1, z, ry); p.box('sofa', w, 0.42, 0.8, 0, 0.21, 0).box('sofa', w, 0.55, 0.2, 0, 0.6, -0.3).box('sofa', 0.18, 0.62, 0.8, -w / 2 + 0.09, 0.31, 0).box('sofa', 0.18, 0.62, 0.8, w / 2 - 0.09, 0.31, 0); p.block(-w / 2, w / 2, -0.4, 0.4, 0.8, { sight: false }); return p; };
      sofa(0.55, 16.9, PI / 2, 2.0); sofa(4.5, 14.6, 0, 1.0); sofa(7.9, 16.9, -PI / 2, 1.0);
      spot('Sofa ki gaddi ke peeche', null, V(0.5, y1 + 0.44, 17.4));
      table(4.2, y1, 16.9, 0, 1.2, 0.7, 0.42, 'woodDark', 'Baithak ki mez par');
      drawers(4.2, y1, 19.62, PI, 1.4, 0.6, 0.5, 1, 'TV ki almari');
      // CRT TV
      { const tv = P(4.2, y1 + 0.6, 19.6, PI); tv.box(0x2a241e, 0.68, 0.55, 0.5, 0, 0.275, 0.05);
        const scr = mesh(new T.PlaneGeometry(0.5, 0.38), new T.MeshBasicMaterial({ color: 0x0a0c0a })); const f = frame(4.2, y1 + 0.6, 19.6, PI); scr.position.set(0, 0.29, -0.205 + 0.5); f.add(scr);
        scr.position.z = 0.305;
        const ia = { kind: 'tv', on: false, screen: scr, pos: tv.w(0, 0.3, 0.3), prompt: () => (ia.on ? 'TV band karo' : 'TV chalao 📺 (shor!)'), use: (gm) => gm.toggleTV(ia) };
        proxy(f, 0.7, 0.6, 0.55, 0, 0.29, 0.05, ia); world.tvs.push(ia); }
      cabinet(7.6, y1, 14.36, 0, 1.2, 1.8, 0.45, { mat: 'woodDark', name: 'Showcase', spotName: 'Showcase mein' });
      fan(4.5, y1 + H.CH, 16.9);
      bulb(2.0, y1 + 2.6, 18.5, { color: 0xffb060, flicker: 0.2 });
      bulb(7.5, y1 + 2.6, 16, { color: 0xffb060, flicker: 0, off: true });
      world.poi.push(V(4.5, y1, 18), V(2, y1, 15.5));
    }
    // --- entrance (E: x10..16, z14..20)
    { const sr = shelf(10.35, y1, 18.6, PI / 2, 1.0, 0.9, 0.35, 3, 'wood', 'boxes');
      spot('Jooton ki almari mein', null, V(10.35, y1 + 0.37, 18.4));
      P(15.6, y1, 15.6, -PI / 2).box('woodDark', 1.2, 0.06, 0.4, 0, 0.45, 0).box('woodDark', 0.06, 0.45, 0.35, -0.55, 0.22, 0).box('woodDark', 0.06, 0.45, 0.35, 0.55, 0.22, 0).block(-0.6, 0.6, -0.2, 0.2, 0.5, { sight: false });
      for (let i = 0; i < 3; i++) P(10.13, y1 + 1.75, 15.2 + i * 0.45).cyl(0x8a7a40, 0.012, 0.012, 0.12, 0.05, 0, 0, { rz: PI / 2, seg: 5 });
      P(10.3, y1 + 1.2, 15.65).box(0x2a2a30, 0.12, 1.0, 0.5, 0, 0, 0); // hanging coat
      if (wanted) picture(15.88, y1 + 1.6, 18.6, -PI / 2, 0.55, 0.75, wanted, 0x2a1a0a);
      bulb(13, y1 + 2.6, 17, { color: 0xffc070, flicker: 0.5 });
      decal(M.blood, 12.4, y1 + 0.005, 18.8, 0, 1, 0, 1.2);
      world.poi.push(V(13, y1, 17));
      world.frontDoor = H.DOORS.find((d) => d.t === 'front');
    }
    // --- guest room (G: x16..24, z14..20)
    { bed(22.8, y1, 16.8, PI, 2.1, 1.4, { name: 'Mehman ka palang', side: -1 });
      cabinet(17.0, y1, 19.6, PI, 1.0, 2.0, 0.55, { mat: 'woodDark', hide: true, name: 'Lakri ki almari', leafMat: 'wood' });
      drawers(23.6, y1, 18.6, -PI / 2, 0.5, 0.55, 0.45, 1, 'Side table');
      chest(19.6, y1, 18.9, 0, 0.75, 0.25, 0.5, { name: 'Purana suitcase', mat: 'metalGrey' });
      chair(19.5, y1, 15.2, PI / 4);
      bulb(20, y1 + 2.6, 17, { color: 0xffb060, flicker: 0.4 });
      world.poi.push(V(20, y1, 16.5));
    }
    // ============ UPSTAIRS
    // --- Poopman's room (P: x0..7, z0..5) — you wake up here
    { bed(1.15, y2, 2.2, 0, 2.0, 1.2, { name: 'Tumhara palang', side: 1 });
      cabinet(5.5, y2, 0.4, 0, 0.9, 1.9, 0.5, { mat: 'wood', hide: true, name: 'Kapron ki almari', leafMat: 'woodLight' });
      table(3.4, y2, 0.45, 0, 1.1, 0.6, 0.75, 'woodLight'); chair(3.4, y2, 1.1, PI, 'woodLight');
      drawers(3.4, y2 + 0.5, 0.45, 0, 0.5, 0.2, 0.5, 1, 'Padhai ki mez');
      chest(5.8, y2, 3.9, -PI / 2, 0.45, 0.35, 0.3, { name: 'School bag', mat: 'sofa' });
      bulb(3.5, y2 + 2.6, 2.5, { color: 0xffc078, flicker: 0.1 });
      world.spawn = { pos: V(2.9, y2, 2.2), yaw: -PI / 2, bed: V(0.75, y2 + 0.95, 2.2) };
      world.poi.push(V(3.5, y2, 3.2));
    }
    // --- Munawwar ka kamra (U: x7..17, z0..5)
    { bed(12, y2, 1.25, PI / 2, 2.1, 1.9, { name: 'Munawwar ka palang', side: 1 });
      cabinet(8.0, y2, 0.4, 0, 1.0, 1.9, 0.55, { mat: 'metalGreen', name: 'Munawwar ki steel almari', lock: 'akey', spotName: 'Munawwar ki taala-band almari mein' });
      drawers(15.6, y2, 0.4, 0, 1.0, 0.8, 0.5, 2, 'Munawwar ki singhaar mez');
      drawers(10.4, y2, 0.4, 0, 0.5, 0.55, 0.45, 1, 'Palang ki side table');
      drawers(13.6, y2, 0.4, 0, 0.5, 0.55, 0.45, 1, 'Doosri side table');
      P(15.2, y2 + 0.005, 3.6).box(0x5a2a2a, 0.8, 0.01, 1.3, 0, 0, 0);
      P(9.0, y2, 3.6).cyl(0x5a6a7a, 0.12, 0.16, 0.35, 0, 0.175, 0, { seg: 12 }).cyl(0x8a7a40, 0.02, 0.02, 0.4, 0, 0.55, 0, { seg: 6 }).cyl(0x3a2a1a, 0.06, 0.04, 0.1, 0, 0.8, 0, { seg: 10 }); // hookah
      if (portrait) picture(12, y2 + 1.95, 0.12, 0, 0.7, 1.1, portrait, 0x7a5a1a);
      bulb(12, y2 + 2.55, 3.2, { color: 0xff9a50, flicker: 0.15, shade: true });
      decal(M.blood, 11, y2 + 0.005, 3.5, 0, 1, 0, 1.1);
      world.poi.push(V(12, y2, 3.6), V(15.5, y2, 2.5));
    }
    // --- nursery (N: x17..24, z0..5)
    { const cr = frame(20.2, y2, 2.2, 0), rk = new T.Group(); cr.add(rk); rk.position.y = 0.9;
      const cb = new T.Group(); cb.position.y = -0.5; rk.add(cb);
      cb.add(boxMesh(M.woodLight, 0.9, 0.04, 0.5, 0, 0, 0)); for (const sz of [-0.25, 0.25]) for (let i = -4; i <= 4; i++) cb.add(boxMesh(M.woodLight, 0.02, 0.3, 0.02, i * 0.1, 0.15, sz)); for (const sx of [-0.45, 0.45]) cb.add(boxMesh(M.woodLight, 0.02, 0.3, 0.5, sx, 0.15, 0));
      for (const sx of [-0.5, 0.5]) { const pst = boxMesh(M.woodDark, 0.05, 1.0, 0.05, sx, 0.5, 0); cr.add(pst); }
      cr.add(boxMesh(M.woodDark, 1.05, 0.05, 0.05, 0, 1.0, 0));
      world.rockers.push({ obj: rk, amp: 0.22, speed: 1.3, ax: 'x' });
      P(20.2, y2, 2.2).block(-0.55, 0.55, -0.3, 0.3, 1.0, { sight: false });
      spot('Jhoole mein', cb, V(0.1, 0.04, 0));
      chest(22.6, y2, 0.5, 0, 0.8, 0.45, 0.45, { name: 'Khilonon ka sandook', mat: 'woodLight' });
      bed(22.7, y2, 3.6, PI / 2, 1.5, 1.0, { name: 'Chhota palang', side: -1 });
      // creepy doll on the shelf
      const dl = P(17.6, y2, 0.3); shelf(18.2, y2, 0.3, 0, 1.0, 1.4, 0.3, 3, 'woodLight', 'boxes');
      dl.sphere(0xe8d8c8, 0.08, 0.6, 1.5, 0, 1, 1, 1).box(0xa02a4a, 0.14, 0.18, 0.1, 0.6, 1.36, 0).sphere(0x050505, 0.012, 0.57, 1.52, 0.07).sphere(0x050505, 0.012, 0.63, 1.52, 0.07);
      bulb(20, y2 + 2.6, 3.4, { color: 0xff9a7a, flicker: 0.85, power: 0.6 });
      decal(M.hand, 17.12, 1.2 + y2, 3.4, 1, 0, 0, 0.35, 0.2);
      world.poi.push(V(20, y2, 3.8));
    }
    // --- library (A: x0..7, z5..15)
    { for (let i = 0; i < 4; i++) shelf(0.25, y2, 6.4 + i * 2.1, PI / 2, 1.8, 2.3, 0.4, 5, 'woodDark', 'books');
      spot('Kitabon ke peeche', null, V(0.3, y2 + 1.4, 8.6)); spot('Kitabon ki shelf par', null, V(0.3, y2 + 0.52, 12.4));
      table(3.6, y2, 10.0, 0, 1.6, 0.8, 0.78, 'woodDark'); drawers(3.6, y2 + 0.56, 10.0, 0, 0.6, 0.2, 0.7, 1, 'Likhne ki mez');
      chair(3.6, y2, 10.8, PI, 'woodDark');
      P(5.6, y2, 13.2).box('sofa', 0.8, 0.45, 0.8, 0, 0.22, 0).box('sofa', 0.8, 0.5, 0.2, 0, 0.7, 0.3).block(-0.4, 0.4, -0.4, 0.4, 0.8, { sight: false });
      P(5.8, y2, 6.0).cyl(0x3a2a1a, 0.15, 0.2, 0.06, 0, 0.03, 0).cyl(0x3a2a1a, 0.02, 0.02, 0.8, 0, 0.45, 0).sphere(0x2a5a7a, 0.22, 0, 1.05, 0, 1, 1, 1, 16);
      for (let i = 0; i < 4; i++) P(1.5 + i * 0.4, y2, 13.9).box([0x5a1e1e, 0x1e3a5a, 0x6a5020][i % 3], 0.3, 0.06 * (2 + i), 0.22, 0, 0.03 * (2 + i), 0);
      bulb(3.6, y2 + 2.5, 9.5, { color: 0xffb468, flicker: 0.1, shade: true });
      bulb(3.6, y2 + 2.5, 13, { color: 0xffb468, off: true });
      decal(M.cobweb, 0.3, y2 + 2.8, 5.3, 1, -0.3, 1, 1.2, 0);
      world.poi.push(V(3.6, y2, 8), V(3.6, y2, 12.5));
    }
    // --- gallery (L) around the courtyard
    { bed(9.8, y2, 5.45, 0, 1.8, 0.8, { charpai: true, name: 'Charpai' });
      for (const [px, pz] of [[7.4, 14.6], [16.6, 14.6], [16.6, 5.4]]) P(px, y2, pz).cyl(0x8a4a2a, 0.18, 0.13, 0.3, 0, 0.15, 0).sphere(0x2e3a22, 0.2, 0, 0.42, 0, 1, 0.6, 1);
      spot('Baramde ke gamle mein', null, V(7.4, y2 + 0.33, 14.6));
      spot('Charpai par', null, V(10.3, y2 + 0.47, 5.45));
      bulb(12, y2 + 2.65, 14.5, { color: 0xffb468, flicker: 0.35, power: 0.7 });
      world.poi.push(V(7.5, y2, 10), V(16.5, y2, 10), V(12, y2, 5.5), V(12, y2, 14.5));
    }
    // --- fallen ceiling beams + rubble across the gallery (jump over them; Munawwar clambers over slowly)
    for (const r of H.RUBBLE) {
      const y = H.BASE[r.l], cx = r.x + 0.5, cz = r.z + 0.5, ry = r.along === 'z' ? PI / 2 : 0; // local x runs across the walkway
      const p = P(cx, y, cz, ry);
      for (let i = 0; i < 9; i++) p.box('brick', 0.22, 0.07, 0.11, (R() - 0.5) * 0.9, 0.035 + (i % 3) * 0.06, (R() - 0.5) * 0.45, { ry: R() * 2 });
      p.box('plasterCream', 0.5, 0.05, 0.3, -0.2, 0.03, 0.25, { ry: 0.4, rz: 0.15 }).box('plasterCream', 0.3, 0.04, 0.25, 0.3, 0.02, -0.3, { ry: -0.7 });
      p.box('woodDark', 1.25, 0.2, 0.2, 0, 0.32, 0, { rz: 0.12, ry: 0.06 });              // the beam, one end on the bricks
      p.box('woodDark', 0.9, 0.08, 0.16, 0.25, 0.52, 0.06, { rz: -0.25, ry: -0.15 });       // a snapped batten on top
      p.box('woodDark', 0.12, 1.1, 0.1, 0.35, H.CH - 0.5, 0, { rz: 0.35 });                  // broken rafter hanging from above
      decal(M.cobweb, cx, y + H.CH - 0.02, cz, 0, -1, 0, 0.9);
      const b = p.block(-0.5, 0.5, -0.17, 0.17, 0.5, { nav: false, sight: false }); b.low = true; b.kind = 'rubble';
      world.rubble = world.rubble || []; world.rubble.push(b);
    }
    // --- upper stair hall (T2)
    { cabinet(22.6, y2, 14.62, PI, 0.9, 1.9, 0.5, { mat: 'wood', hide: true, name: 'Kone ki almari', leafMat: 'woodDark' });
      table(18.4, y2, 6.0, PI / 2, 0.8, 0.5, 0.75, 'wood', 'Upar ki mez par');
      P(18.4, y2 + 0.75, 6.0).cyl(0x3a5a4a, 0.06, 0.08, 0.3, 0, 0.15, 0).cyl(0xd8c8a0, 0.08, 0.14, 0.15, 0, 0.36, 0, { open: true });
      bulb(20, y2 + 2.6, 10, { color: 0xffb060, flicker: 0.5 });
      world.poi.push(V(19.5, y2, 11), V(20, y2, 6.5));
    }
    // --- junk room (M: x0..7, z15..20): furniture under ghostly sheets
    { const ghost = (x, z, w, h, d) => { const p = P(x, y2, z); p.box(0xc8c4b8, w, h, d, 0, h / 2, 0).box(0xc0bcb0, w + 0.08, 0.3, d + 0.08, 0, 0.15, 0); p.block(-w / 2 - 0.04, w / 2 + 0.04, -d / 2 - 0.04, d / 2 + 0.04, h, { sight: h > 1.3 }); };
      ghost(1.0, 16.2, 1.2, 1.7, 0.6); ghost(4.0, 19.3, 1.6, 0.9, 0.7); ghost(1.2, 19.0, 0.9, 1.2, 0.9);
      spot('Safed chaadar par', null, V(4.0, y2 + 0.92, 19.3));
      for (let i = 0; i < 5; i++) P(5.9 - (i % 2) * 0.5, y2 + Math.floor(i / 2) * 0.45, 15.6).box('woodLight', 0.45, 0.45, 0.45, 0, 0.225, 0, { ry: R() * 0.3 });
      P(5.65, y2, 15.6).block(-0.5, 0.5, -0.3, 0.3, 1.2);
      chest(3.0, y2, 15.5, 0, 0.9, 0.5, 0.5, { name: 'Lohe ka sandook', mat: 'metalGreen', bands: true });
      bulb(3.5, y2 + 2.7, 17.5, { color: 0xffa050, flicker: 0.95, power: 0.5 });
      decal(M.cobweb, 0.3, y2 + 2.8, 19.7, 1, -0.3, -1, 1.2, PI / 2);
      world.poi.push(V(3, y2, 17.5));
    }
    // --- jharoka front room (F: x7..17, z15..20)
    { const tk = P(12, y2, 18.9); tk.box('woodDark', 2.4, 0.42, 1.4, 0, 0.21, 0).box(0x7a2a2a, 2.3, 0.08, 1.3, 0, 0.46, 0);
      for (let i = 0; i < 3; i++) tk.cyl(0x9a6a2a, 0.15, 0.15, 0.6, -0.8 + i * 0.8, 0.62, 0.45, { rz: PI / 2, seg: 12 });
      tk.block(-1.2, 1.2, -0.7, 0.7, 0.5, { sight: false });
      spot('Takht ke gao takiye ke peeche', null, tk.w(0.4, 0.52, 0.2));
      table(15.8, y2, 16.0, 0, 0.7, 0.7, 0.7, 'woodDark', 'Gramophone ke paas');
      P(15.8, y2 + 0.7, 16.0).box('woodDark', 0.35, 0.15, 0.35, 0, 0.075, 0).cyl(0xb89a3a, 0.02, 0.18, 0.4, 0.05, 0.38, 0, { rz: -0.8, open: true, seg: 14 });
      drawers(8.2, y2, 15.4, 0, 1.4, 0.9, 0.5, 2, 'Purani almari');
      bulb(12, y2 + 2.6, 17, { color: 0xffb468, flicker: 0.2, shade: true });
      world.poi.push(V(12, y2, 16.8));
    }
    // --- upstairs bathroom (O: x17..24, z15..20)
    { const p = P(22.6, y2, 19.55, PI);
      p.box(0xd8d4c8, 0.42, 0.4, 0.55, 0, 0.2, 0.1).cyl(0xe0dcd0, 0.22, 0.18, 0.12, 0, 0.44, 0.15, { seg: 16 }).box(0xd8d4c8, 0.45, 0.4, 0.2, 0, 0.75, -0.18);
      p.block(-0.25, 0.25, -0.3, 0.5, 0.95); world.toilets.push(p.w(0, 0, 0.15));
      const tub = P(18.0, y2, 18.3, PI / 2);
      tub.box(0xcfccc2, 1.7, 0.08, 0.72, 0, 0.12, 0).box(0xcfccc2, 1.7, 0.55, 0.06, 0, 0.35, 0.33).box(0xcfccc2, 1.7, 0.55, 0.06, 0, 0.35, -0.33).box(0xcfccc2, 0.06, 0.55, 0.72, 0.82, 0.35, 0).box(0xcfccc2, 0.06, 0.55, 0.72, -0.82, 0.35, 0);
      tub.box(0x3a3a20, 1.6, 0.02, 0.6, 0, 0.3, 0); tub.block(-0.85, 0.85, -0.36, 0.36, 0.62, { sight: false });
      spot('Upar ke bathtub mein', null, tub.w(-0.3, 0.32, 0));
      cabinet(23.75, y2 + 1.2, 16.5, -PI / 2, 0.6, 0.6, 0.25, { mat: 'wood', name: 'Dawai ki almari', noShelf: true, spotName: 'Dawai ki almari mein' });
      P(21.0, y2, 19.6).cyl(0x2c6aa0, 0.2, 0.16, 0.36, 0, 0.18, 0, { seg: 14 });
      decal(M.blood, 20.5, y2 + 0.005, 17.2, 0, 1, 0, 1.3);
      bulb(20.5, y2 + 2.65, 17.5, { color: 0xd8ffd0, flicker: 0.6, power: 0.7 });
      world.poi.push(V(20.5, y2, 17.5));
    }
    // ============ BASEMENT
    // --- hall (H: x8..20, z1..6 + ramp)
    { for (const px of [11.5, 14.5]) P(px, y0, 3.5).box('stone', 0.45, H.CH, 0.45, 0, H.CH / 2, 0).block(-0.23, 0.23, -0.23, 0.23, 3, { nav: true });
      const wb = table(9.6, y0, 1.45, 0, 2.0, 0.7, 0.9, 'woodDark', 'Workbench par');
      P(9.6, y0 + 0.9, 1.45).box(0x5a5a5a, 0.3, 0.12, 0.2, -0.6, 0.06, 0).cyl(0x8a3a2a, 0.03, 0.03, 0.25, 0.3, 0.03, 0.1, { rz: PI / 2, seg: 6 });
      P(9.6, y0 + 1.7, 1.12).box('woodLight', 2.0, 0.9, 0.03, 0, 0, 0);
      shelf(14.6, y0, 1.3, 0, 2.2, 2.0, 0.45, 4, 'wood', 'jars');
      spot('Achaar ke martabanon ke beech', null, V(14.0, y0 + 0.92, 1.3));
      for (const [bx, bz] of [[18.6, 1.6], [19.2, 2.4], [18.7, 3.2]]) P(bx, y0, bz).cyl(0x3a4a5a, 0.28, 0.28, 0.85, 0, 0.425, 0, { seg: 14 }).cyl(0x2a3a4a, 0.285, 0.285, 0.04, 0, 0.6, 0, { seg: 14 });
      P(18.9, y0, 2.4).block(-0.6, 0.6, -1.1, 1.1, 0.9);
      spot('Drum ke peeche', null, V(19.6, y0 + 0.02, 1.4));
      for (let i = 0; i < 3; i++) { const cx = 12.6 + i * 0.5; for (let k = 0; k < 10; k++) { const ring = new T.TorusGeometry(0.035, 0.01, 5, 10); ring.rotateY(k % 2 ? PI / 2 : 0); ring.translate(cx, y0 + H.CH - 0.05 - k * 0.07, 4.2); B.add(M.metalGrey, ring.toNonIndexed()); } }
      P(8.6, y0, 4.6).box(0xc8c8c0, 0.65, 0.85, 0.6, 0, 0.425, 0).cyl(0x2a2a2a, 0.2, 0.2, 0.02, 0, 0.6, 0.31, { rx: PI / 2, seg: 16 }).block(-0.33, 0.33, -0.3, 0.3, 0.9, { sight: false });
      bulb(12, y0 + 2.9, 2.6, { tube: true, color: 0xc8ffd8, flicker: 0.7, power: 0.9 });
      bulb(17, y0 + 2.9, 4.5, { color: 0xffa050, flicker: 0.5, power: 0.6 });
      decal(M.blood, 12.5, y0 + 0.005, 4.2, 0, 1, 0, 1.8); decal(M.hand, 11.27, y0 + 1.3, 3.5, -1, 0, 0, 0.4, 0.1);
      world.poi.push(V(13, y0, 4.5), V(17.5, y0, 2.5));
    }
    // --- godam (J: x8..16, z6..12): cages
    { const cg = P(9.6, y0, 9.0);
      for (let i = 0; i <= 8; i++) { cg.cyl(0x3a3a3a, 0.012, 0.012, 1.8, -1 + i * 0.25, 0.9, -1, { seg: 5 }); cg.cyl(0x3a3a3a, 0.012, 0.012, 1.8, -1, 0.9, -1 + i * 0.25, { seg: 5 }); cg.cyl(0x3a3a3a, 0.012, 0.012, 1.8, 1, 0.9, -1 + i * 0.25, { seg: 5 }); }
      for (let i = 0; i <= 3; i++) cg.cyl(0x3a3a3a, 0.012, 0.012, 1.8, -1 + i * 0.25, 0.9, 1, { seg: 5 });
      cg.box(0x2a2a2a, 2, 0.04, 2, 0, 1.8, 0);
      for (const [a, b, c, d] of [[-1.02, 1.02, -1.04, -0.96], [-1.04, -0.96, -1.02, 1.02], [0.96, 1.04, -1.02, 1.02], [-1.02, -0.2, 0.96, 1.04]]) cg.block(a, b, c, d, 1.8, { sight: false, nav: false });
      spot('Pinjre ke andar', null, V(9.2, y0 + 0.02, 8.6));
      for (let i = 0; i < 6; i++) P(13.6 + (i % 3) * 0.55, y0, 6.5 + Math.floor(i / 3) * 0.6).sphere(0xc8b890, 0.3, 0, 0.3 + Math.floor(i / 6) * 0.4, 0, 1, 1.15, 0.85);
      P(14.15, y0, 6.8).block(-0.85, 0.85, -0.5, 0.6, 0.8, { sight: false });
      chair(12.8, y0, 10.4, PI);
      for (let k = 0; k < 6; k++) { const rp = new T.TorusGeometry(0.2 - k * 0.01, 0.012, 4, 12); rp.rotateX(PI / 2); rp.translate(12.8, y0 + 0.3 + k * 0.07, 10.4); B.add(M.vc, PM.bake(rp, { color: 0x9a8a5a })); }
      chest(15.2, y0, 10.9, -PI / 2, 0.8, 0.5, 0.6, { name: 'Lakri ka crate', mat: 'woodLight', lock: 'basement' });
      bulb(12, y0 + 2.8, 8.5, { color: 0xffa050, flicker: 0.9, power: 0.6 });
      decal(M.blood, 9.6, y0 + 0.005, 9.0, 0, 1, 0, 1.5);
      world.poi.push(V(12, y0, 8.5));
    }
    // --- generator room (Z: x20..24, z1..6)
    { P(22.2, y0, 2.6).box(0x7a5a1a, 1.2, 0.8, 0.7, 0, 0.4, 0).box(0x2a2a2a, 0.8, 0.12, 0.5, 0, 0.86, 0).cyl(0x3a3a3a, 0.05, 0.05, 1.0, 0.5, 1.4, -0.2, { seg: 8 }).block(-0.6, 0.6, -0.35, 0.35, 1.0, { sight: false });
      P(23.88, y0 + 1.5, 4.6, -PI / 2).box(0x5a5a5a, 0.5, 0.6, 0.12, 0, 0, 0);
      for (const [bx, bz] of [[20.6, 1.5], [20.6, 2.2]]) P(bx, y0, bz).cyl(0x7a2a1a, 0.28, 0.28, 0.85, 0, 0.425, 0, { seg: 14 });
      P(20.6, y0, 1.85).block(-0.3, 0.3, -0.65, 0.65, 0.9);
      chest(22.6, y0, 5.4, PI, 0.6, 0.3, 0.35, { name: 'Auzaaron ka dabba', mat: 'metalGrey', lock: 'basement' });
      bulb(22, y0 + 2.8, 4, { color: 0xffd080, flicker: 0.3, power: 0.7 });
      world.poi.push(V(21.5, y0, 4.2));
    }
    // ---- windows on outside walls (levels 1-2), boarded with iron grills
    const doorSet = new Set(H.DOORS.map((d) => `${d.l}|${d.e}|${d.x}|${d.z}`));
    for (let l = 1; l <= 2; l++) {
      for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        const c = H.ch(l, x, z); if (!H.isRoom(c) || c === 'C') continue;
        for (const [e, line, s, side, nx, nz] of [['v', x, z, 1, x - 1, z], ['v', x + 1, z, -1, x + 1, z], ['h', z, x, 1, x, z - 1], ['h', z + 1, x, -1, x, z + 1]]) {
          if (H.ch(l, nx, nz) !== ' ') continue;
          if (doorSet.has(`${l}|${e}|${e === 'v' ? line : s}|${e === 'v' ? s : line}`)) continue;
          if ((s * 7 + line * 3 + l) % 4 !== 0) continue;
          windowAt(e, line, s, l, side);
        }
      }
    }
    // ---- spare blood + cobwebs here and there
    for (let i = 0; i < 18; i++) {
      const l = 1 + (i % 2), x = 0.5 + R() * 23, z = 0.5 + R() * 19;
      if (!H.hasFloor(l, Math.floor(x), Math.floor(z)) || H.ch(l, Math.floor(x), Math.floor(z)) === 'C') continue;
      decal(i % 3 ? M.cobweb : M.blood, x, H.BASE[l] + (i % 3 ? 2.95 : 0.005), z, 0, i % 3 ? -1 : 1, 0, i % 3 ? 0.9 : 0.7 + R() * 0.6);
    }
  }

  // ------------------------------------------------------------------ public: build everything
  H.buildWorld = (sceneRef, mats, images) => {
    scene = sceneRef; M = mats; B = new H.Batch();
    H.glowTex = PM.radialTex([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,220,170,0.6)'], [1, 'rgba(255,180,90,0)']], 64);
    H.moonMat = new T.MeshBasicMaterial({ color: 0x4a6a9a, transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false });
    const structure = new T.Group(); scene.add(structure);
    H.buildStructure(M, structure);
    buildDoors();
    furnish(images || {});
    B.build(M, structure);
    H.buildNav();
    H.rebuildNav = () => H.buildNav();
    return world;
  };
})();
