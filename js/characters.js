/* Poopman Surfer — procedural toon 3D models of Poop Man (the boy in the red polo) and the Chowkidar
   (the bearded security guard in the light-blue kurta), with a joint rig and procedural animation. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, G = PM.G;
  const PI = Math.PI;

  const JOINTS = ['pelvis', 'spine', 'neck', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR'];

  /** cylinder geometry spanning point a -> b */
  PM.stickGeo = (r, a, b, seg = 6) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const g = new T.CylinderGeometry(r, r, len, seg, 1, false);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return g;
  };

  function makeRig(d) {
    const root = new T.Group();
    const body = new T.Group(); root.add(body);
    const j = {};
    const add = (name, parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); j[name] = g; return g; };
    add('pelvis', body, 0, d.hipY, 0);
    add('spine', j.pelvis, 0, d.spineY, 0);
    add('neck', j.spine, 0, d.torso, 0);
    add('head', j.neck, 0, d.neckH, 0);
    add('shL', j.spine, d.shX, d.shY, 0);
    add('shR', j.spine, -d.shX, d.shY, 0);
    add('elL', j.shL, 0, -d.upper, 0);
    add('elR', j.shR, 0, -d.upper, 0);
    add('hipL', j.pelvis, d.hipX, -0.04, 0);
    add('hipR', j.pelvis, -d.hipX, -0.04, 0);
    add('knL', j.hipL, 0, -d.thigh, 0);
    add('knR', j.hipR, 0, -d.thigh, 0);
    add('anL', j.knL, 0, -d.shin, 0);
    add('anR', j.knR, 0, -d.shin, 0);
    const bags = {};
    JOINTS.forEach((n) => (bags[n] = new PM.Bag()));
    return { root, body, j, bags, dims: d, phase: 0, t: 0 };
  }
  function finish(rig, outline) {
    for (const n of JOINTS) {
      const m = rig.bags[n].build(outline);
      if (m) rig.j[n].add(m);
    }
    delete rig.bags;
    rig.root.traverse((o) => { if (o.isMesh && o.material !== PM.vcToon && !o.material.isMeshBasicMaterial) o.castShadow = true; });
    return rig;
  }

  // shared face helpers ----------------------------------------------------------
  function eyes(b, o) {
    for (const s of [1, -1]) {
      const x = s * o.x;
      b.add(G.sphere(o.r, 16, 12), 0xf7f3ee, { pos: [x, o.y, o.z], scale: [1, 0.78, 0.55] });
      b.add(G.sphere(o.r * 0.6, 12, 8), o.iris, { pos: [x, o.y - 0.003, o.z + o.r * 0.42], scale: [1, 1, 0.5], outline: false });
      b.add(G.sphere(o.r * 0.32, 10, 8), 0x050505, { pos: [x, o.y - 0.003, o.z + o.r * 0.62], scale: [1, 1, 0.5], outline: false });
      b.add(G.sphere(o.r * 0.16, 8, 6), 0xffffff, { pos: [x + 0.008, o.y + 0.006, o.z + o.r * 0.75], outline: false });
      b.add(new T.SphereGeometry(o.r * 1.09, 16, 8, 0, PI * 2, 0, PI / 2), o.skin, { pos: [x, o.y, o.z], scale: [1, 0.8, 0.6], rot: [o.lid, 0, 0], outline: false });
      b.add(G.box(o.browW, o.browH, 0.03), o.browColor, { pos: [s * (o.x + 0.003), o.browY, o.z + 0.008], rot: [0, s * 0.35, s * o.browTilt] });
    }
  }

  // ============================================================================
  // POOP MAN — the boy: curly black hair, red polo with dark trims, black tee underneath, jeans.
  // ============================================================================
  PM.buildPoopMan = function () {
    const SK = 0xdcab8d, NOSE = 0xd29c7d, HAIR = 0x16100d, HAIR2 = 0x241a14, RED = 0xc9141f, RED_D = 0x9c0e17,
      TRIM = 0x1b1b24, TEE = 0x121215, JEANS = 0x2d3c60, JEANS_D = 0x243150, SHOE = 0xf3f3f3, SOLE = 0x3b3b3b, LIP = 0xc27a77, LIP2 = 0xd28c89;
    const rig = makeRig({ hipY: 0.9, spineY: 0.06, torso: 0.5, neckH: 0.07, shX: 0.235, shY: 0.43, upper: 0.27, hipX: 0.095, thigh: 0.4, shin: 0.4 });
    const B = rig.bags;
    rig.kind = 'boy';

    B.pelvis.add(G.sphere(0.165), JEANS, { pos: [0, -0.02, 0], scale: [1.12, 0.8, 0.88] });

    // torso: red polo
    B.spine.add(G.lathe([[0.168, -0.11], [0.172, -0.02], [0.178, 0.1], [0.19, 0.25], [0.2, 0.36], [0.198, 0.42], [0.17, 0.47], [0.11, 0.5], [0.001, 0.505]], 20), RED, { scale: [1.22, 1, 0.8] });
    B.spine.add(G.torus(0.088, 0.024, 8, 22), RED, { pos: [0, 0.5, -0.005], rot: [PI / 2, 0, 0] });
    B.spine.add(G.torus(0.091, 0.009, 6, 22), TRIM, { pos: [0, 0.522, -0.005], rot: [PI / 2, 0, 0], outline: false });
    for (const s of [1, -1]) {
      B.spine.add(G.box(0.1, 0.08, 0.016), RED, { pos: [s * 0.05, 0.472, 0.132], rot: [-0.4, 0, s * 0.6] });
      B.spine.add(G.box(0.105, 0.013, 0.02), TRIM, { pos: [s * 0.072, 0.446, 0.142], rot: [-0.4, 0, s * 0.6], outline: false });
    }
    B.spine.add(G.box(0.07, 0.07, 0.01), TEE, { pos: [0, 0.47, 0.125], rot: [-0.3, 0, 0], outline: false });
    B.spine.add(G.box(0.042, 0.13, 0.012), RED_D, { pos: [0, 0.38, 0.158], outline: false });
    B.spine.add(G.sphere(0.009, 8, 6), 0x6e0a10, { pos: [0, 0.41, 0.166], outline: false });
    B.spine.add(G.sphere(0.009, 8, 6), 0x6e0a10, { pos: [0, 0.35, 0.166], outline: false });

    B.neck.add(G.cyl(0.058, 0.064, 0.12), SK, { pos: [0, 0.03, 0] });

    // head
    const H = B.head;
    H.add(G.sphere(0.19, 22, 16), SK, { pos: [0, 0.17, 0], scale: [0.9, 1.08, 0.98] });
    H.add(G.sphere(0.12, 18, 14), SK, { pos: [0, 0.065, 0.05], scale: [1, 0.85, 1] });
    for (const s of [1, -1]) H.add(G.sphere(0.048, 12, 10), SK, { pos: [s * 0.165, 0.17, -0.005], scale: [0.45, 1, 0.75] });
    eyes(H, { x: 0.068, y: 0.2, z: 0.162, r: 0.036, iris: 0x3b2416, skin: SK, lid: 0.78, browW: 0.088, browH: 0.024, browY: 0.262, browTilt: -0.08, browColor: HAIR });
    H.add(G.capsule(0.02, 0.06), SK, { pos: [0, 0.165, 0.183], rot: [-0.35, 0, 0], outline: false });
    H.add(G.sphere(0.025, 14, 10), NOSE, { pos: [0, 0.13, 0.193], scale: [1.1, 0.85, 0.85] });
    for (const s of [1, -1]) H.add(G.sphere(0.009, 8, 6), 0x8f5a45, { pos: [s * 0.016, 0.116, 0.198], outline: false });
    H.add(G.capsule(0.0095, 0.04), LIP, { pos: [0, 0.08, 0.172], rot: [0, 0, PI / 2], outline: false });
    H.add(G.capsule(0.013, 0.032), LIP2, { pos: [0, 0.064, 0.171], rot: [0, 0, PI / 2], outline: false });
    // hair: a cap plus lots of curls (seeded so he always has the same hairdo)
    H.add(new T.SphereGeometry(0.2, 20, 12, 0, PI * 2, 0, PI * 0.52), HAIR, { pos: [0, 0.2, -0.01], scale: [0.96, 1.12, 1.02], rot: [-0.45, 0, 0] });
    const rnd = PM.seeded(4242);
    let curls = 0;
    for (let i = 0; i < 520 && curls < 125; i++) {
      const u = rnd() * 2 - 1, th = rnd() * PI * 2, rr = Math.sqrt(1 - u * u);
      const dx = rr * Math.cos(th), dy = u, dz = rr * Math.sin(th);
      let ok;
      if (dz < -0.2) ok = dy > -0.42;
      else if (Math.abs(dx) > 0.75) ok = dy > 0.12;
      else if (dz > 0.45) ok = dy > 0.44 || (dy > 0.27 && Math.abs(dx) < 0.55 && rnd() < 0.55);
      else ok = dy > 0.02;
      if (!ok) continue;
      const puff = 0.016 + 0.045 * Math.pow(Math.max(0, dy), 1.4);
      const p = [dx * (0.178 + puff), 0.2 + dy * (0.222 + puff), -0.005 + dz * (0.195 + puff)];
      H.add(G.sphere(0.047 + rnd() * 0.032, 7, 5), rnd() < 0.5 ? HAIR : HAIR2, { pos: p, outline: rnd() < 0.85 });
      curls++;
    }

    // arms: short red sleeves with dark trim
    for (const [sn, en, s] of [['shL', 'elL', 1], ['shR', 'elR', -1]]) {
      const S = B[sn], E = B[en];
      S.add(G.sphere(0.086, 14, 10), RED, { pos: [0, -0.01, 0], scale: [1, 0.9, 0.95] });
      S.add(G.cyl(0.083, 0.092, 0.19, 16), RED, { pos: [0, -0.09, 0] });
      S.add(G.torus(0.09, 0.011, 6, 18), TRIM, { pos: [0, -0.16, 0], rot: [PI / 2, 0, 0], outline: false });
      S.add(G.capsule(0.052, 0.1), SK, { pos: [0, -0.2, 0] });
      E.add(G.capsule(0.048, 0.16), SK, { pos: [0, -0.11, 0] });
      E.add(G.sphere(0.058, 14, 10), SK, { pos: [0, -0.255, 0.005], scale: [0.85, 1.15, 0.65] });
      E.add(G.capsule(0.018, 0.03), SK, { pos: [s * -0.012, -0.225, 0.04], rot: [0.4, 0, 0] });
    }
    // legs
    for (const [h, k, a] of [['hipL', 'knL', 'anL'], ['hipR', 'knR', 'anR']]) {
      B[h].add(G.capsule(0.083, 0.26), JEANS, { pos: [0, -0.19, 0] });
      B[k].add(G.capsule(0.07, 0.28), JEANS, { pos: [0, -0.2, 0] });
      B[k].add(G.cyl(0.078, 0.082, 0.06, 14), JEANS_D, { pos: [0, -0.36, 0] });
      B[a].add(G.sphere(0.08, 16, 10), SHOE, { pos: [0, -0.02, 0.05], scale: [1, 0.66, 1.7] });
      B[a].add(G.box(0.14, 0.032, 0.27), SOLE, { pos: [0, -0.056, 0.05] });
      B[a].add(G.box(0.06, 0.02, 0.07), 0xc9c9c9, { pos: [0, 0.022, 0.07], rot: [-0.3, 0, 0], outline: false });
    }
    return finish(rig, 0.014);
  };

  // ============================================================================
  // THE CHOWKIDAR — bearded security guard: light-blue kurta, white shalwar, lathi and whistle.
  // ============================================================================
  PM.buildGuard = function () {
    const SK = 0xb98060, NOSE = 0xad7456, HAIR = 0x18120f, BEARD = 0x15100d, BEARD2 = 0x221914, KURTA = 0xbfdde6, KURTA_D = 0xa3c4ce,
      WHITE = 0xe9eef0, WHITE_D = 0xd3dbde, NAVY = 0x1f2c55, LATHI = 0xc89b5a, LATHI_D = 0x6a4421, SANDAL = 0x5c3b22;
    const rig = makeRig({ hipY: 0.96, spineY: 0.06, torso: 0.56, neckH: 0.08, shX: 0.29, shY: 0.48, upper: 0.3, hipX: 0.11, thigh: 0.44, shin: 0.44 });
    const B = rig.bags;
    rig.kind = 'guard';

    B.pelvis.add(G.sphere(0.19), KURTA, { pos: [0, -0.01, 0], scale: [1.15, 0.8, 0.92] });
    B.spine.add(G.lathe([[0.205, -0.08], [0.215, 0.02], [0.235, 0.15], [0.25, 0.3], [0.255, 0.42], [0.235, 0.5], [0.14, 0.555], [0.001, 0.565]], 20), KURTA, { scale: [1.25, 1, 0.85] });
    B.spine.add(G.sphere(0.17, 18, 14), KURTA, { pos: [0, 0.14, 0.055], scale: [1.25, 1.05, 0.85] });
    B.spine.add(G.cyl(0.09, 0.098, 0.065, 18), KURTA_D, { pos: [0, 0.565, 0] });
    B.spine.add(G.box(0.05, 0.25, 0.012), KURTA_D, { pos: [0, 0.42, 0.214], outline: false });
    for (const y of [0.5, 0.44, 0.38]) B.spine.add(G.sphere(0.011, 8, 6), 0xf8f8f8, { pos: [0, y, 0.222], outline: false });
    // whistle on a cord
    for (const s of [1, -1]) {
      B.spine.add(PM.stickGeo(0.006, [s * 0.1, 0.565, 0.09], [s * 0.06, 0.49, 0.215]), 0x262626, { outline: false });
      B.spine.add(PM.stickGeo(0.006, [s * 0.06, 0.49, 0.215], [0, 0.43, 0.232]), 0x262626, { outline: false });
    }
    B.spine.add(G.capsule(0.017, 0.036), 0xc3c9cf, { pos: [0, 0.42, 0.238], rot: [0, 0, PI / 2] });

    B.neck.add(G.cyl(0.072, 0.078, 0.12), SK, { pos: [0, 0.03, 0] });

    const H = B.head;
    H.add(G.sphere(0.205, 22, 16), SK, { pos: [0, 0.17, 0], scale: [0.96, 1.02, 0.98] });
    H.add(G.sphere(0.14, 18, 14), SK, { pos: [0, 0.06, 0.04], scale: [1.05, 0.8, 0.95] });
    for (const s of [1, -1]) H.add(G.sphere(0.05, 12, 10), SK, { pos: [s * 0.192, 0.17, -0.01], scale: [0.45, 1, 0.75] });
    eyes(H, { x: 0.072, y: 0.205, z: 0.178, r: 0.033, iris: 0x2b1a10, skin: SK, lid: 0.55, browW: 0.094, browH: 0.03, browY: 0.258, browTilt: 0.16, browColor: HAIR });
    H.add(G.capsule(0.024, 0.07), SK, { pos: [0, 0.17, 0.198], rot: [-0.3, 0, 0], outline: false });
    H.add(G.sphere(0.042, 14, 10), NOSE, { pos: [0, 0.122, 0.212], scale: [1.15, 0.85, 0.92] });
    for (const s of [1, -1]) H.add(G.sphere(0.022, 10, 8), NOSE, { pos: [s * 0.036, 0.113, 0.198], outline: false });
    // mustache + lower lip + big full beard
    H.add(G.capsule(0.024, 0.075), BEARD, { pos: [0, 0.084, 0.205], rot: [0, 0, PI / 2] });
    for (const s of [1, -1]) H.add(G.capsule(0.02, 0.05), BEARD, { pos: [s * 0.054, 0.062, 0.19], rot: [0, 0, s * 0.9] });
    H.add(G.capsule(0.013, 0.035), 0x9a5a50, { pos: [0, 0.058, 0.206], rot: [0, 0, PI / 2], outline: false });
    H.add(G.sphere(0.15, 18, 14), BEARD, { pos: [0, -0.05, 0.06], scale: [1.0, 1.0, 0.85] });
    const rnd = PM.seeded(777);
    for (let i = 0; i <= 16; i++) {
      const a = -1.55 + (i * 3.1) / 16, fa = Math.abs(a) / 1.55;
      const top = -0.005 + 0.11 * Math.pow(fa, 1.2), bot = -0.22 + 0.25 * Math.pow(fa, 1.6);
      for (let y = top; y >= bot - 0.001; y -= 0.045) {
        const bx = y > 0.06 ? 0.185 : y > 0 ? 0.155 + (y / 0.06) * 0.03 : Math.max(0.06, 0.155 + y * 0.45);
        const p = [Math.sin(a) * bx, y, 0.035 + Math.cos(a) * (bx * 0.95 + 0.01)];
        H.add(G.sphere(0.042 + rnd() * 0.022, 7, 5), rnd() < 0.5 ? BEARD : BEARD2, { pos: p });
      }
    }
    // receding hairline: hair on sides/back, thin on the crown, bald forehead
    H.add(new T.SphereGeometry(0.213, 26, 10, PI / 2 + 1.05, PI * 2 - 2.1, 0.42, 1.06), HAIR, { pos: [0, 0.17, 0], scale: [0.97, 1.03, 0.99], outline: false });
    H.add(new T.SphereGeometry(0.211, 18, 6, PI, PI, 0.12, 0.36), HAIR, { pos: [0, 0.17, 0], scale: [0.97, 1.03, 0.99], outline: false });
    H.add(new T.SphereGeometry(0.212, 18, 8, PI + 0.55, PI - 1.1, 1.4, 0.85), HAIR, { pos: [0, 0.17, 0], scale: [0.97, 1.03, 0.99], outline: false });

    // security cap (hidden in the photo pose, worn while on duty)
    const cap = new PM.Bag();
    cap.add(G.cyl(0.232, 0.21, 0.13, 24), NAVY, { pos: [0, 0.36, -0.01], rot: [-0.08, 0, 0] });
    cap.add(G.cyl(0.212, 0.212, 0.045, 24), 0x111111, { pos: [0, 0.305, 0], outline: false });
    cap.add(new T.CylinderGeometry(0.17, 0.17, 0.018, 20, 1, false, -PI / 2, PI), 0x141b36, { pos: [0, 0.292, 0.13], scale: [1.1, 1, 0.78], rot: [0.2, 0, 0] });
    cap.add(G.sphere(0.034, 12, 8), 0xf2c230, { pos: [0, 0.37, 0.218], scale: [1, 1.1, 0.35] });
    rig.cap = cap.build(0.014);
    rig.j.head.add(rig.cap);

    // arms: long kurta sleeves; right hand carries the lathi
    for (const [sn, en, s] of [['shL', 'elL', 1], ['shR', 'elR', -1]]) {
      B[sn].add(G.sphere(0.095, 14, 10), KURTA, { pos: [0, -0.01, 0] });
      B[sn].add(G.capsule(0.085, 0.17), KURTA, { pos: [0, -0.15, 0] });
      B[en].add(G.capsule(0.077, 0.14), KURTA, { pos: [0, -0.1, 0] });
      B[en].add(G.torus(0.071, 0.014, 6, 16), KURTA_D, { pos: [0, -0.205, 0], rot: [PI / 2, 0, 0], outline: false });
      B[en].add(G.sphere(0.065, 14, 10), SK, { pos: [0, -0.275, 0.005], scale: [0.85, 1.15, 0.7] });
      B[en].add(G.capsule(0.02, 0.035), SK, { pos: [s * -0.014, -0.245, 0.045], rot: [0.4, 0, 0] });
    }
    const stick = new PM.Bag();
    stick.add(G.cyl(0.026, 0.023, 1.5, 9), LATHI, { rot: [PI / 2, 0, 0], pos: [0, 0, 0.3] });
    for (const z of [-0.4, -0.1, 0.25, 0.6, 0.95]) stick.add(G.torus(0.027, 0.007, 5, 12), LATHI_D, { pos: [0, 0, z], outline: false });
    rig.stick = stick.build(0.012);
    rig.stick.position.set(0, -0.275, 0.01);
    rig.j.elR.add(rig.stick);

    // legs: white shalwar + sandals
    for (const [h, k, a] of [['hipL', 'knL', 'anL'], ['hipR', 'knR', 'anR']]) {
      B[h].add(G.capsule(0.105, 0.24), WHITE, { pos: [0, -0.2, 0] });
      B[k].add(G.capsule(0.088, 0.28), WHITE, { pos: [0, -0.2, 0] });
      B[k].add(G.torus(0.07, 0.017, 6, 16), WHITE_D, { pos: [0, -0.39, 0], rot: [PI / 2, 0, 0], outline: false });
      B[a].add(G.sphere(0.062, 14, 10), SK, { pos: [0, -0.02, 0.05], scale: [1, 0.55, 1.75] });
      B[a].add(G.box(0.13, 0.028, 0.27), SANDAL, { pos: [0, -0.05, 0.05] });
      B[a].add(G.box(0.135, 0.022, 0.05), 0x7a4b2a, { pos: [0, 0.0, 0.08], outline: false });
    }
    // kurta skirt: two hinged panels that swing with the legs (with the classic side slits)
    const skirtPts = [[0.215, 0.0], [0.232, -0.14], [0.262, -0.32], [0.29, -0.5]];
    const skirtMat = new T.MeshToonMaterial({ color: KURTA, gradientMap: PM.grad, side: T.DoubleSide });
    rig.skirtF = new T.Mesh(G.lathe(skirtPts, 12, -PI / 2, PI).scale(1.2, 1, 0.92), skirtMat);
    rig.skirtB = new T.Mesh(G.lathe(skirtPts, 12, PI / 2, PI).scale(1.2, 1, 0.92), skirtMat);
    rig.j.pelvis.add(rig.skirtF, rig.skirtB);
    return finish(rig, 0.015);
  };

  // ============================================================================
  // procedural animation
  // ============================================================================
  const ZERO = [0, 0, 0];
  PM.newPose = () => ({ by: 0, bz: 0, j: {} });
  const S = (P, n, x = 0, y = 0, z = 0) => (P.j[n] = [x, y, z]);

  PM.applyPose = (rig, P, k, dt) => {
    const a = 1 - Math.exp(-k * dt);
    for (const n of JOINTS) {
      const t = P.j[n] || ZERO, r = rig.j[n].rotation;
      r.x += (t[0] - r.x) * a; r.y += (t[1] - r.y) * a; r.z += (t[2] - r.z) * a;
    }
    rig.body.position.y += (P.by - rig.body.position.y) * a;
    rig.body.position.z += ((P.bz || 0) - rig.body.position.z) * a;
    if (rig.skirtF) {
      const hl = rig.j.hipL.rotation.x, hr = rig.j.hipR.rotation.x;
      rig.skirtF.rotation.x = Math.min(0, hl, hr) * 0.85;
      rig.skirtB.rotation.x = Math.max(0, hl, hr) * 0.85;
    }
  };

  PM.poses = {
    run(P, ph, amp = 1) {
      const s = Math.sin(ph), c = Math.cos(ph);
      S(P, 'pelvis', 0, -s * 0.1, 0);
      S(P, 'spine', 0.2, s * 0.2, 0);
      S(P, 'neck', -0.12, 0, 0); S(P, 'head', -0.06, -s * 0.06, 0);
      S(P, 'hipL', -s * 0.95 * amp + 0.05); S(P, 'hipR', s * 0.95 * amp + 0.05);
      const kl = 0.25 + Math.max(0, c) * 1.55 * amp, kr = 0.25 + Math.max(0, -c) * 1.55 * amp;
      S(P, 'knL', kl); S(P, 'knR', kr);
      S(P, 'anL', -0.25 * Math.max(0, c) - 0.1); S(P, 'anR', -0.25 * Math.max(0, -c) - 0.1);
      S(P, 'shL', s * 0.95 * amp, 0, 0.12); S(P, 'shR', -s * 0.95 * amp, 0, -0.12);
      S(P, 'elL', -1.35 - Math.max(0, -s) * 0.35); S(P, 'elR', -1.35 - Math.max(0, s) * 0.35);
      P.by = -0.035 + 0.08 * Math.abs(s) * amp;
    },
    jump(P, vy, t) {
      const f = PM.clamp(1 - vy / 12, 0, 1.4);
      S(P, 'spine', 0.12, 0, 0); S(P, 'neck', -0.1); S(P, 'head', -0.1);
      S(P, 'hipL', -1.25 + f * 0.45); S(P, 'knL', 1.75 - f * 0.6);
      S(P, 'hipR', -0.15 + f * 0.2); S(P, 'knR', 0.7 + f * 0.1);
      S(P, 'anL', -0.3); S(P, 'anR', 0.2);
      S(P, 'shL', -2.5, 0, 0.25); S(P, 'elL', -0.5);
      S(P, 'shR', 0.8, 0, -0.3); S(P, 'elR', -0.9);
      P.by = 0;
    },
    tootJump(P, vy, t) {
      S(P, 'spine', 0.0); S(P, 'neck', -0.2); S(P, 'head', -0.15);
      S(P, 'hipL', -0.6, 0, 0.35); S(P, 'knL', 1.3); S(P, 'hipR', -0.6, 0, -0.35); S(P, 'knR', 1.3);
      S(P, 'shL', -0.4, 0, 2.3); S(P, 'elL', -0.3, 0, 0.6); S(P, 'shR', -0.4, 0, -2.3); S(P, 'elR', -0.3, 0, -0.6);
      P.by = 0;
    },
    slide(P, t) {
      const w = Math.sin(t * 14) * 0.12;
      S(P, 'pelvis', -1.3, 0, 0);
      S(P, 'spine', 0.45, 0, w * 0.5); S(P, 'neck', 0.35); S(P, 'head', 0.25);
      S(P, 'hipL', -0.12, 0, 0.1); S(P, 'knL', 0.35); S(P, 'hipR', 0.05, 0, -0.1); S(P, 'knR', 0.15);
      S(P, 'anL', -0.4); S(P, 'anR', -0.5);
      S(P, 'shL', 0.75, 0, 0.5); S(P, 'elL', -0.2);
      S(P, 'shR', -2.4 + w, 0, -0.5); S(P, 'elR', -0.5);
      P.by = -0.64;
    },
    fly(P, t) {
      const f = Math.sin(t * 9);
      S(P, 'pelvis', 1.2, 0, Math.sin(t * 2.3) * 0.08);
      S(P, 'spine', 0.05); S(P, 'neck', -0.75); S(P, 'head', -0.35);
      S(P, 'hipL', 0.12 + f * 0.14); S(P, 'knL', 0.3 + f * 0.15);
      S(P, 'hipR', 0.22 - f * 0.14); S(P, 'knR', 0.45 - f * 0.15);
      S(P, 'anL', 0.4); S(P, 'anR', 0.4);
      S(P, 'shR', -2.95, 0, -0.08); S(P, 'elR', -0.08);
      S(P, 'shL', 0.35, 0, 0.3); S(P, 'elL', -0.35);
      P.by = 0;
    },
    stumble(P, t, ph) {
      PM.poses.run(P, ph, 0.7);
      const w = Math.sin(t * 28) * Math.max(0, 1 - t * 1.6);
      S(P, 'spine', 0.05, 0, w * 0.35); S(P, 'head', 0, 0, -w * 0.3);
      S(P, 'shL', -1.4, 0, 1.2 + w); S(P, 'shR', -1.1, 0, -1.2 + w); S(P, 'elL', -0.6); S(P, 'elR', -0.6);
    },
    crash(P, t) {
      const k = Math.min(1, t * 4);
      S(P, 'pelvis', -0.25 * k); S(P, 'spine', -0.35 * k); S(P, 'neck', -0.3); S(P, 'head', -0.25);
      S(P, 'shL', -1.2, 0, 1.4); S(P, 'shR', -1.2, 0, -1.4); S(P, 'elL', -0.5); S(P, 'elR', -0.5);
      S(P, 'hipL', -0.5); S(P, 'knL', 0.4); S(P, 'hipR', 0.2); S(P, 'knR', 0.3);
      P.by = 0; P.bz = 0;
    },
    dazed(P, t) {
      const w = Math.sin(t * 3.2);
      S(P, 'pelvis', 0, 0, w * 0.04); S(P, 'spine', 0.05, 0, w * 0.1); S(P, 'neck', 0, 0, -w * 0.12); S(P, 'head', -0.05, 0, Math.sin(t * 3.2 + 1) * 0.16);
      S(P, 'shL', -0.1, 0, 0.18); S(P, 'shR', -0.1, 0, -0.18); S(P, 'elL', -0.3); S(P, 'elR', -0.3);
      S(P, 'hipL', 0, 0, 0.04); S(P, 'hipR', 0, 0, -0.04); S(P, 'knL', 0.12); S(P, 'knR', 0.12);
      P.by = -0.01; P.bz = 0;
    },
    // the boy as in the photo: relaxed, chin up, slightly pouting, leaning towards the guard
    photoBoy(P, t) {
      const b = Math.sin(t * 1.6) * 0.015;
      S(P, 'pelvis', 0, 0, 0); S(P, 'spine', -0.02 + b, 0, -0.05); S(P, 'neck', -0.06, 0, 0.02); S(P, 'head', -0.12, 0.05, -0.08);
      S(P, 'shL', -0.22, 0, 0.12); S(P, 'elL', -0.75, 0, 0); S(P, 'shR', -0.28, 0, -0.06); S(P, 'elR', -0.7, 0, 0);
      S(P, 'hipL', 0, 0, 0.03); S(P, 'hipR', 0, 0, -0.03); S(P, 'knL', 0.03); S(P, 'knR', 0.03);
      P.by = 0; P.bz = 0;
    },
    // the guard's arm around the boy's shoulders (the photo pose)
    photoGuard(P, t) {
      const b = Math.sin(t * 1.4) * 0.012;
      S(P, 'pelvis', 0, 0, 0); S(P, 'spine', b, 0.1, 0.05); S(P, 'neck', 0, 0, 0); S(P, 'head', 0.04, 0.1, 0.04);
      S(P, 'shR', -0.15, -0.35, -1.42); S(P, 'elR', -0.05, -0.55, -0.15);
      S(P, 'shL', -0.12, 0, 0.1); S(P, 'elL', -0.55);
      S(P, 'hipL', 0, 0, 0.04); S(P, 'hipR', 0, 0, -0.04);
      P.by = 0; P.bz = 0;
    },
    guardRun(P, ph, amp = 0.9, t = 0) {
      PM.poses.run(P, ph, amp);
      S(P, 'shR', -2.55 + Math.sin(ph) * 0.35, 0, -0.25); S(P, 'elR', -0.55);
      S(P, 'spine', 0.15, Math.sin(ph) * 0.12, 0);
    },
    guardWhistle(P, ph, t) {
      PM.poses.guardRun(P, ph, 0.85, t);
      S(P, 'shL', -2.05, 0.35, -0.35); S(P, 'elL', -2.25, 0, 0);
      S(P, 'head', 0.1, 0, 0);
    },
    guardStand(P, t) {
      S(P, 'spine', 0.02); S(P, 'shL', 0, 0, 0.12); S(P, 'elL', -0.3);
      S(P, 'shR', -0.7, 0, -0.15); S(P, 'elR', -0.9);
      P.by = 0; P.bz = 0;
    },
  };
})();
