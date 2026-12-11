/* Munawwar's Haveli — the game: renderer & lights, loading, menus, input (mouse/keys + touch), items, poop,
   catching, the 3 nights, the bathroom ending and the escape ending. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, PI = Math.PI;
  const H = PM.haveli;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const $ = (id) => document.getElementById(id);
  const S = H.sound;
  const TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const LOW = TOUCH || /[?&]low/.test(location.search);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  class Game {
    constructor() {
      this.settings = Object.assign({ diff: 'normal', sens: 1, vol: 0.9 }, JSON.parse(localStorage.getItem('hv-settings') || '{}'));
      this.settings.model = 'uncle'; // the approved Munawwar
      // ---------------- renderer
      const R = (this.R = new T.WebGLRenderer({ antialias: !LOW, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shots/.test(location.search) }));
      R.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.25 : 1.75));
      R.setSize(innerWidth, innerHeight);
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
      R.autoClear = false;
      $('stage').appendChild(R.domElement);
      this.scene = new T.Scene();
      this.scene.background = new T.Color(0x05070d);
      this.scene.fog = new T.FogExp2(0x06070b, 0.065);
      this.cam = new T.PerspectiveCamera(72, innerWidth / innerHeight, 0.04, 90);
      this.handScene = new T.Scene(); this.handCam = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 5);
      this.handHemi = new T.HemisphereLight(0xc8d4ff, 0x2a1c12, 0.6); this.handScene.add(this.handHemi);
      this.handKey = new T.DirectionalLight(0xffe0b0, 0.6); this.handKey.position.set(0.3, 1, 0.4); this.handScene.add(this.handKey);
      this.handTorch = new T.PointLight(0xfff2dd, 0, 2, 1); this.handScene.add(this.handTorch);
      addEventListener('resize', () => this.resize());
      // ---------------- lights
      const sc = this.scene;
      this.hemi = new T.HemisphereLight(0x4a5878, 0x1c140e, 0.42); sc.add(this.hemi);
      // moonlight: a narrow spot from high above that only falls through the open courtyard (no light leaking into rooms)
      const moon = (this.moon = new T.SpotLight(0x9ab0f0, 120, 60, 0.26, 0.35, 1.2));
      moon.position.set(7.5, 28, 5.5); moon.target.position.set(12.2, 0, 10.4); sc.add(moon, moon.target);
      moon.castShadow = true; moon.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
      moon.shadow.camera.near = 15; moon.shadow.camera.far = 45; moon.shadow.bias = -0.0008; moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true;
      this.pool = [];
      for (let i = 0; i < (LOW ? 3 : 5); i++) { const l = new T.PointLight(0xffb36a, 0, 8, 2); sc.add(l); this.pool.push(l); }
      this.eyeLight = new T.PointLight(0x9aa8d0, 0.55, 4.5, 2); sc.add(this.eyeLight);
      this.torch = new T.SpotLight(0xfff2dd, 0, 16, 0.5, 0.55, 1.4); sc.add(this.torch, this.torch.target);
      if (!LOW) { this.torch.castShadow = true; this.torch.shadow.mapSize.set(512, 512); this.torch.shadow.bias = -0.002; this.torch.shadow.autoUpdate = true; }
      this.poops = []; this.items = []; this.input = { moveX: 0, moveZ: 0, lookX: 0, lookY: 0, run: false };
      this.state = 'loading'; this.t = 0; this.cutscene = false; this.frozen = false;
      this.load();
    }
    resize() {
      this.R.setSize(innerWidth, innerHeight);
      for (const c of [this.cam, this.handCam]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
    }
    progress(k, msg) { $('loadbar').style.width = Math.round(k * 100) + '%'; if (msg) $('loadmsg').textContent = msg; }
    async load() {
      const tick = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      this.progress(0.05, 'Purani haveli ki safai ho rahi hai...'); await tick();
      this.M = H.buildMaterials();
      this.progress(0.2, 'Deewaron pe khoon laga rahe hain...'); await tick();
      const img = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
      const [mPhoto, pFace] = await Promise.all([H.loadPhoto().catch(() => null), img('assets/faces/real-face.png')]);
      const images = { munawwar: mPhoto ? this.portraitCanvas(mPhoto) : null, wanted: this.wantedTex(pFace) };
      this.world = H.buildWorld(this.scene, this.M, images);
      this.buildOutside();
      this.progress(0.55, 'Munawwar uncle ka chehra bana rahe hain...'); await tick();
      try { this.headTex = await H.headTextures(); } catch (e) { console.warn('head photo failed', e); }
      this.progress(0.8, 'Ber chhupa rahe hain...'); await tick();
      this.player = new H.Player(this.M, this.cam, this.handScene, this.handCam);
      this.makeMunawwar(this.settings.model);
      this.boy = PM.buildPoopMan(); this.boy.setSuit(localStorage.getItem('pm-suit') || 'classic'); this.boy.setFace(localStorage.getItem('pm-face') === 'real');
      this.boy.root.visible = false; this.scene.add(this.boy.root);
      this.tvTex = PM.tex(PM.canvas(64, 48, () => {}), { wrap: false });
      this.progress(1, 'Tayyar!');
      this.bindInput();
      this.menu();
      this.last = performance.now();
      requestAnimationFrame((t) => this.frame(t));
      if (/[?&]autostart/.test(location.search) || sessionStorage.getItem('hv-auto')) {
        sessionStorage.removeItem('hv-auto'); this.start();
        // audio needs a tap / key after a reload
        const wake = () => { S.init(); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
        addEventListener('pointerdown', wake); addEventListener('keydown', wake);
      }
    }
    makeMunawwar(kind) {
      if (this.mun) this.scene.remove(this.mun.rig.root);
      const rig = this.headTex ? H.buildMunawwar(kind, this.headTex) : PM.buildGuard();
      rig.root.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      this.scene.add(rig.root);
      const ai = new H.Munawwar(rig, this);
      ai.diff = H.DIFF[this.settings.diff] || H.DIFF.normal;
      this.mun = ai;
    }
    portraitCanvas(photo) {
      const cv = PM.canvas(360, 560, (g, w, h) => {
        g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h);
        g.drawImage(photo, 0, 0, 600, 940, -20, 0, w + 40, h * 1.02);
        const id = g.getImageData(0, 0, w, h), d = id.data;
        for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; d[i] = l * 1.05 + 18; d[i + 1] = l * 0.9 + 8; d[i + 2] = l * 0.7; }
        g.putImageData(id, 0, 0);
        const v = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,10,0,0.75)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(240,220,180,0.85)'; g.font = 'italic 24px Georgia'; g.textAlign = 'center'; g.fillText('Munawwar — 1998', w / 2, h - 22);
        for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.moveTo(Math.random() * w, 0); g.lineTo(Math.random() * w, h); g.stroke(); }
      });
      return PM.tex(cv, { wrap: false });
    }
    wantedTex(face) {
      return PM.tex(PM.canvas(400, 560, (g, w, h) => {
        g.fillStyle = '#d8c49a'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,80,30,${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 60, 0, PI * 2); g.fill(); }
        g.fillStyle = '#3a1a0a'; g.textAlign = 'center'; g.font = '900 72px Impact, Arial Black, sans-serif'; g.fillText('WANTED', w / 2, 82);
        if (face) { g.save(); g.beginPath(); g.rect(70, 105, 260, 300); g.clip(); g.fillStyle = '#6a4a2a'; g.fillRect(70, 105, 260, 300); g.drawImage(face, 0, 60, 512, 640, 70, 100, 260, 325); g.restore(); }
        else { g.font = '160px serif'; g.fillText('💩', w / 2, 330); }
        g.strokeStyle = '#3a1a0a'; g.lineWidth = 6; g.strokeRect(70, 105, 260, 300);
        g.font = '900 52px Impact, Arial Black, sans-serif'; g.fillStyle = '#8a1010'; g.fillText('BER CHOR', w / 2, 465);
        g.font = 'bold 26px Georgia'; g.fillStyle = '#3a1a0a'; g.fillText('Inaam: 5 ber', w / 2, 510);
        g.fillStyle = 'rgba(120,0,0,0.7)'; g.beginPath(); g.arc(330, 470, 18, 0, PI * 2); g.fill();
      }), { wrap: false });
    }
    /** sky, stars, moon, the street outside the front door, and the front facade (seen in the escape scene) */
    buildOutside() {
      const sc = this.scene;
      const starG = new T.BufferGeometry(), sp = [];
      for (let i = 0; i < 700; i++) { const a = Math.random() * PI * 2, e = 0.15 + Math.random() * 1.3, r = 70; sp.push(12 + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, 10 + Math.sin(a) * Math.cos(e) * r); }
      starG.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
      sc.add(new T.Points(starG, new T.PointsMaterial({ color: 0xc8d4ff, size: 0.25, fog: false })));
      const moonS = new T.Sprite(new T.SpriteMaterial({ map: PM.radialTex([[0, 'rgba(255,255,240,1)'], [0.35, 'rgba(230,235,255,0.95)'], [0.42, 'rgba(150,170,230,0.35)'], [1, 'rgba(80,100,180,0)']], 128), fog: false, depthWrite: false }));
      moonS.scale.setScalar(14); moonS.position.set(-14, 50, 40); sc.add(moonS);
      // street
      const street = new T.Mesh(new T.PlaneGeometry(60, 30), this.M.concrete.clone()); street.material.map = street.material.map.clone(); street.material.map.repeat.set(12, 6); street.material.map.needsUpdate = true;
      street.rotation.x = -PI / 2; street.position.set(12, -0.01, 35); street.receiveShadow = true; sc.add(street);
      // front facade (outside face of the front wall), with the door hole
      const B = new H.Batch(), z = 20.1, M = this.M;
      const q = (x0, x1, y0, y1) => B.quad('brick', [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
      q(0, 12.05, 0, 7); q(13.95, 24, 0, 7); q(12.05, 13.95, 2.6, 7);
      B.build(M, sc);
      // a few dark windows + a street light pole
      for (const x of [3, 7, 17, 21]) for (const y of [1.2, 4.4]) { const w = new T.Mesh(new T.PlaneGeometry(1, 1.3), new T.MeshBasicMaterial({ color: x === 17 && y > 4 ? 0x4a3010 : 0x0a0c12 })); w.position.set(x, y + 0.6, z + 0.02); sc.add(w); }
      const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 6, 8), new T.MeshLambertMaterial({ color: 0x3a3a3a })); pole.position.set(18, 3, 25); sc.add(pole);
      const lamp = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), new T.MeshBasicMaterial({ color: 0xffd28a })); lamp.position.set(17.5, 5.8, 25); sc.add(lamp);
      this.streetLight = new T.PointLight(0xffb060, 0, 14, 1.6); this.streetLight.position.set(17.5, 5.5, 25); sc.add(this.streetLight);
      // the house's back/side outer walls are never seen; a dark box hides the void beyond them
      const shell = new T.Mesh(new T.BoxGeometry(24.4, 9.8, 20.2), new T.MeshBasicMaterial({ color: 0x030304, side: T.BackSide, fog: false }));
      shell.position.set(12, 1.7, 10); this.shell = shell;
    }

    // ================================================================= menus
    menu() {
      this.state = 'menu'; this.cutscene = false;
      $('menu').hidden = false; $('hud').hidden = true; $('over').hidden = true; $('pause').hidden = true; $('loading').hidden = true;
      this.syncMenu();
      // menu camera: slow drift through the courtyard
      this.menuT = 0;
      if (this.mun) { this.mun.rig.root.visible = true; this.mun.spawn(V(11, 0, 8.5)); this.mun.setState('idle'); }
    }
    syncMenu() {
      for (const b of document.querySelectorAll('[data-diff]')) b.classList.toggle('on', b.dataset.diff === this.settings.diff);
      for (const b of document.querySelectorAll('[data-model]')) b.classList.toggle('on', b.dataset.model === this.settings.model);
      $('sens').value = this.settings.sens; $('vol').value = this.settings.vol;
      $('sens2').value = this.settings.sens; $('vol2').value = this.settings.vol;
    }
    saveSettings() { localStorage.setItem('hv-settings', JSON.stringify(this.settings)); }
    /** phones: go full screen (and landscape where allowed) — must run inside the tap that starts the game */
    goFullscreen() {
      if (!TOUCH) return;
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req || document.fullscreenElement || document.webkitFullscreenElement) return;
      try {
        const p = req.call(el, { navigationUI: 'hide' });
        const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not supported */ } };
        if (p && p.then) p.then(lock).catch(() => {}); else lock();
      } catch (e) { /* iPhone Safari: no page fullscreen (use Add to Home Screen) */ }
    }
    start() {
      this.goFullscreen();
      S.init(); S.setVolume(this.settings.vol);
      this.practice = this.settings.diff === 'practice';
      this.makeMunawwar(this.settings.model);
      this.mun.diff = H.DIFF[this.practice ? 'easy' : this.settings.diff] || H.DIFF.normal;
      $('menu').hidden = true; $('over').hidden = true; $('hud').hidden = false; $('pause').hidden = true;
      document.body.classList.toggle('touch', TOUCH);
      this.reset();
      this.state = 'play';
      if (!/[?&]nointro/.test(location.search)) this.intro(); else this.lockPointer();
    }
    reset() {
      // world state
      for (const d of this.world.doors) { if (d.t === 'door' || d.t === 'locked') H.setDoor(d, false); }
      for (const p of this.poops) this.scene.remove(p); this.poops = [];
      for (const it of this.items) { if (it.mesh.parent) it.mesh.parent.remove(it.mesh); this.removeProxy(it.ia); }
      this.items = [];
      this.ber = 0; this.night = 1; this.caughtN = 0; this.poopN = 0; this.time = 0; this.poopCd = 0;
      this.player.setHeld(null); this.held = null; this.player.torchOn = false;
      this.placeItems();
      this.wake(true);
      this.mun.rage = false;
      this.updateHud();
      this.toast('Raat 1 — 5 ber dhoondo aur main darwaze se bhaag niklo!', 4.5);
      clearTimeout(this.tipT); this.tipT = setTimeout(() => { if (this.state === 'play' && this.ber === 0) this.toast('✨ Ber andhere mein chamakte hain. Daraazein, almari aur fridge bhi kholo!', 5); }, 6500);
    }
    placeItems() {
      const spots = shuffle(this.world.spots.slice());
      // nothing spawns under beds or other places you can only hide in (you'd aim at "hide" instead of the item)
      // ...or inside things that don't open (bucket, matka, flush tank, cooking pot, plant pot, between books), or drawers
      // you can't see into even when they're pulled out (checked with a visibility test from every standing spot)
      const NOPE = /pateeli|tanki|balti|matke|kitabon|gamle|drum ke peeche|jooton/i;
      const BLIND = ['Sideboard ki daraaz 1', 'Sideboard ki daraaz 2', 'Singhaar mez ki daraaz 1', 'Munawwar ki singhaar mez ki daraaz 1', 'Purani almari ki daraaz 1', 'Rasoi ki almari ki daraaz 1'];
      const usable = spots.filter((s) => !s.under && !s.bad && !NOPE.test(s.name) && !BLIND.includes(s.name)); spots.length = 0; spots.push(...usable);
      // what a spot is behind: the tehkhana (and its stairwell) needs the tehkhana key, the store needs the hammer
      for (const s of spots) if (!s.lock) {
        const w = s.parent === this.scene ? s.pos : s.parent.localToWorld(s.pos.clone()), l = H.levelOf(w.y + 0.3), room = H.roomOf(l, w.x, w.z);
        s.lock = l === 0 || (room && room.n === 'Tehkhane ki seerhi') ? 'basement' : room && room.n === 'Store' ? 'store' : null;
      }
      const take = (ok) => { const i = spots.findIndex(ok); return i < 0 ? spots.pop() : spots.splice(i, 1)[0]; };
      const plan = [['tkey', (s) => !s.lock], ['hammer', (s) => !s.lock || s.lock === 'basement'], ['akey', (s) => s.lock !== 'almari']];
      for (const [kind, ok] of plan) this.spawnItem(kind, take(ok));
      const levelOf = (s) => H.levelOf((s.parent === this.scene ? s.pos.y : s.parent.getWorldPosition(V()).y) + 0.3);
      // 2 in plain sight (upstairs + ground floor), 1 tucked inside something, 1 in the tehkhana, 1 behind a lock
      const open = (s) => !s.lock && s.parent === this.scene && / par$|bathtub|jadon|jhoole/i.test(s.name);
      const hidden = (s) => !s.lock && !open(s);
      this.spawnItem('ber', take((s) => open(s) && levelOf(s) === 2)); this.spawnItem('ber', take((s) => open(s) && levelOf(s) === 1));
      this.spawnItem('ber', take((s) => hidden(s) && levelOf(s) !== 0)); this.spawnItem('ber', take((s) => !s.lock && levelOf(s) === 0));
      this.spawnItem('ber', take((s) => !!s.lock));
      if (/[?&]debug/.test(location.search)) console.table(this.items.map((i) => ({ kind: i.kind, spot: i.spot.name, lock: i.spot.lock })));
    }
    spawnItem(kind, spot, at) {
      const m = H.makeItem(this.M, kind);
      const parent = at ? this.scene : spot.parent;
      m.position.copy(at || spot.pos);
      if (kind !== 'ber') { m.rotation.y = Math.random() * PI * 2; if (kind === 'hammer') { m.rotation.z = PI / 2; m.position.y += 0.02; } else { m.rotation.x = -PI / 2; m.position.y += 0.012; } }
      else m.position.y += 0.01;
      parent.add(m);
      const it = { kind, mesh: m, spot: spot || { name: 'Farsh par', lock: null } };
      if (kind === 'ber') { // a twinkle so it can be found in the dark (walls still hide it)
        const gl = new T.Sprite(new T.SpriteMaterial({ map: H.sparkTex, color: 0xfff0b0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.0 }));
        gl.scale.setScalar(0.42); gl.position.y = parent === this.scene ? 0.22 : 0.08; m.add(gl); it.glint = gl; // in the open it floats a bit higher, over tub rims etc.
        const halo = new T.Sprite(new T.SpriteMaterial({ map: H.glowTex, color: 0xffc860, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.0 }));
        halo.scale.setScalar(0.5); halo.position.y = 0.07; m.add(halo); it.halo = halo;
      }
      const p = new T.Mesh(new T.BoxGeometry(0.26, 0.2, 0.26), new T.MeshBasicMaterial({ visible: false }));
      p.position.copy(m.position); p.position.y += 0.03; parent.add(p);
      it.ia = { kind: 'pickup', item: it, proxy: p, prompt: () => `Uthao: ${H.ITEM_NAMES[kind]}${kind === 'ber' ? ' 🍒' : ''}`, use: () => this.pickup(it) };
      p.userData.ia = it.ia; this.world.proxies.push(p); this.world.interact.push(it.ia);
      this.items.push(it);
      return it;
    }
    removeProxy(ia) {
      if (!ia || !ia.proxy) return;
      const i = this.world.proxies.indexOf(ia.proxy); if (i >= 0) this.world.proxies.splice(i, 1);
      if (ia.proxy.parent) ia.proxy.parent.remove(ia.proxy);
    }
    pickup(it) {
      this.player.play('grab');
      it.mesh.parent.remove(it.mesh); this.removeProxy(it.ia);
      this.items.splice(this.items.indexOf(it), 1);
      if (it.kind === 'ber') {
        this.ber++; S.play('ber'); this.toast(this.ber >= 5 ? '5/5 ber! Ab main darwaze se BHAAGO! 🚪' : `Ber mila! ${this.ber}/5 🍒`, 3);
        this.updateHud(true);
        if (this.ber >= 5 && !this.practice) { this.mun.rage = true; this.mun.speak('rage', true); }
        return;
      }
      if (this.held) this.drop(true);
      this.held = it; this.player.setHeld(it); S.play('item');
      this.toast(`${H.ITEM_NAMES[it.kind]} mil gaya!`, 2.5);
      this.updateHud();
    }
    drop(silent) {
      if (!this.held) return;
      const p = this.player, f = V(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      let at = p.pos.clone().addScaledVector(f, 0.45);
      const g = H.groundAt(at.x, at.z, p.pos.y + 0.3, 0.6); at.y = g !== null ? g : p.pos.y;
      if (g === null) at = p.pos.clone();
      this.spawnItem(this.held.kind, this.held.spot, at);
      this.held = null; p.setHeld(null); p.play('drop');
      if (!silent) { S.play('drop', at); this.noise(at, 9); }
      this.updateHud();
    }
    consumeHeld() { this.held = null; this.player.setHeld(null); this.updateHud(); }
    get held() { return this._held; }
    set held(v) { this._held = v; }

    // ================================================================= player actions
    wake(first) {
      const sp = this.world.spawn;
      this.player.place(sp.pos, sp.yaw);
      this.player.crouching = false;
      this.wakeT = 0; this.frozen = true; this.cutscene = false;
      // Munawwar starts far away
      if (this.mun) {
        const far = this.world.poi.filter((p) => p.distanceTo(sp.pos) > 14);
        this.mun.spawn((far.length ? far[(Math.random() * far.length) | 0] : this.world.poi[0]).clone());
        this.mun.rig.root.visible = !this.practice;
        this.mun.patrolNext();
      }
      this.chase = false; S.chase = 0;
    }
    noise(p, r) {
      const v = p.isObject3D ? p.getWorldPosition(V()) : p;
      if (this.mun && this.state === 'play' && !this.practice) this.mun.hear(v, r);
    }
    sfx(name, pos) { S.play(name, pos); }
    jump() {
      if (this.state !== 'play' || !this.player.jump(this)) return;
      S.play('jump'); this.updateHud();
    }
    land(pl, vy) {
      pl.landDip = 0.35; S.play('land');
      this.noise(pl.pos.clone(), vy < -6 ? 7 : 4.5); // a thud he can hear
    }
    footstep(pl) {
      const room = H.roomOf(H.levelOf(pl.pos.y + 0.3), pl.pos.x, pl.pos.z);
      const st = H.stairAt(H.levelOf(pl.pos.y + 0.3), Math.floor(pl.pos.x), Math.floor(pl.pos.z)) || H.stairAt(H.levelOf(pl.pos.y - 0.3), Math.floor(pl.pos.x), Math.floor(pl.pos.z));
      const f = st ? 'planks' : room ? room.f : 'terrazzo';
      const kind = f === 'planks' ? 'wood' : f === 'concrete' ? 'stone' : 'tile';
      const foot = pl.pos.clone(); foot.y += 0.05;
      if (pl.crouching) { if (Math.random() < 0.5) S.play('step-' + kind); return; }
      S.play('step-' + kind);
      this.noise(foot, pl.running ? 9.5 : 3.2);
      if (kind === 'wood' && Math.random() < 0.09) { S.creak(foot, 0.14); this.noise(foot, 7); }
    }
    doPoop() {
      if (this.state !== 'play' || this.frozen || this.player.hidden || this.poopCd > 0) return;
      this.poopCd = 4.5; this.poopN++;
      const p = this.player; p.play('poop'); this.squatT = 0;
      const toilet = this.world.toilets.find((t) => t.distanceTo(p.pos) < 1.3 && Math.abs(t.y - p.pos.y) < 0.5);
      if (toilet) { setTimeout(() => { S.play('flush', toilet); this.noise(toilet, 6); this.toast('Shabash! Toilet mein kiya 🚽👏', 3); }, 900); return; }
      setTimeout(() => {
        if (this.state !== 'play') return;
        const f = V(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
        let at = p.pos.clone().addScaledVector(f, 0.4);
        const g = H.groundAt(at.x, at.z, p.pos.y + 0.3, 0.6); if (g === null) at = p.pos.clone(); else at.y = g;
        const q = { x: at.x, z: at.z }; H.collide(q, 0.12, at.y + 0.05, at.y + 0.3); at.x = q.x; at.z = q.z;
        const poop = H.makePoop(this.M); poop.position.copy(at); poop.rotation.y = Math.random() * PI * 2; poop.scale.setScalar(0.01);
        this.scene.add(poop); this.poops.push(poop);
        H.tween(poop.scale, 'x', 1, 12); H.tween(poop.scale, 'y', 1, 12); H.tween(poop.scale, 'z', 1, 12);
        if (this.poops.length > 30) this.scene.remove(this.poops.shift());
        S.play('poop', at); this.noise(at, 7);
      }, 650);
    }
    squashPoop(pp) { pp.scale.y = 0.28; pp.scale.x = pp.scale.z = 1.5; pp.userData.stink.visible = false; S.play('squish', pp.position); }
    toggleTorch() { if (this.state !== 'play') return; this.player.torchOn = !this.player.torchOn; S.play('unlock'); this.updateHud(); }
    toggleTV(ia) {
      ia.on = !ia.on; S.play('tv-on', ia.pos);
      if (ia.on) { ia.screen.material = new T.MeshBasicMaterial({ map: this.tvTex }); ia.stop = S.loopNoise(ia.pos, { f: 1800, vol: 0.14 }); this.noise(ia.pos, 22); }
      else { ia.screen.material = new T.MeshBasicMaterial({ color: 0x0a0c0a }); if (ia.stop) ia.stop(); }
    }
    hide(rec) {
      if (this.player.hidden) return;
      const m = this.mun;
      if (m && m.state === 'chase' && m.seeT > 0) m.sawHide = true; else if (m) m.sawHide = false;
      this.player.hide(rec);
      if (rec.kind === 'almirah' && rec.ia.open) rec.ia.use(this);
      if (rec.kind === 'almirah') rec.ia.leaves.forEach((lf, i) => H.tween(lf.rotation, 'y', (i === 0 ? -1 : 1) * 0.13, 6)); // doors left ajar: a crack to peek through
      S.play(rec.kind === 'almirah' ? 'cabinet' : 'drawer', rec.pos);
      document.body.classList.add(rec.kind === 'almirah' ? 'in-almirah' : 'under-bed');
      this.updateHud();
    }
    unhide() {
      const rec = this.player.hidden; if (!rec) return;
      if (rec.kind === 'almirah' && !rec.ia.open) rec.ia.use(this);
      this.player.unhide(); document.body.classList.remove('in-almirah', 'under-bed');
      if (this.mun) this.mun.sawHide = false;
      this.updateHud();
    }
    use() {
      if (this.state !== 'play' || this.frozen) return;
      if (this.player.hidden) return this.unhide();
      const ia = this.aim;
      if (!ia) return;
      if (ia.kind !== 'pickup' && ia.kind !== 'bed' && ia.kind !== 'almirah') this.player.play('reach');
      if (ia.kind === 'almirah') { // open the doors first; when they're open a second option hides you
        if (ia.open) { const rec = this.world.hides.find((h) => h.ia === ia); if (rec) return this.hide(rec); }
      }
      ia.use(this);
      this.updateHud();
    }

    // ================================================================= catching, nights, endings
    chaseStart() { if (!this.chase) { this.chase = true; S.play('sting'); document.body.classList.add('chased'); } }
    chaseEnd() { this.chase = false; document.body.classList.remove('chased'); }
    caught(m) {
      if (this.state !== 'play' || this.frozen) return;
      this.frozen = true; this.caughtN++;
      const pl = this.player;
      if (pl.hidden) { pl.unhide(); document.body.classList.remove('in-almirah', 'under-bed'); }
      // snap to face him, flinch, the bat lands, and you go down
      pl.play('caught'); pl.ko = 0; pl.koPitch = PM.clamp(Math.atan2(m.pos.y + 1.7 - (pl.pos.y + 1.56), Math.max(0.5, m.pos.distanceTo(pl.pos))), -0.3, 0.5);
      pl.koYaw = Math.atan2(-(m.pos.x - pl.pos.x), -(m.pos.z - pl.pos.z));
      pl.koPitchEnd = PM.clamp(Math.atan2(m.pos.y + 1.85 - (pl.pos.y + 0.22), Math.max(0.7, m.pos.distanceTo(pl.pos))), 0.3, 1.05);
      m.speak('caught', true);
      const at = pl.pos.clone();
      S.play('hit'); $('flash').className = 'hit'; setTimeout(() => ($('flash').className = 'dim'), 140);
      setTimeout(() => {
        if (this.held) { const h = this.held; this.held = null; this.player.setHeld(null); const g = H.groundAt(at.x, at.z, at.y + 0.3, 0.6); this.spawnItem(h.kind, h.spot, V(at.x, g !== null ? g : at.y, at.z)); }
        this.chaseEnd();
        if (this.caughtN >= 3) { this.loseScene(); return; }
        this.night++;
        $('flash').className = 'black';
        this.showNight();
        setTimeout(() => { this.wake(false); $('flash').className = ''; this.updateHud(); }, 2600);
      }, 1500);
    }
    showNight() {
      const el = $('nightcard'); el.innerHTML = `<b>Raat ${this.night}</b><span>${this.night === 3 ? 'Aakhri raat... ab pakde gaye toh dhulai!' : 'Munawwar ne pakad liya... phir se koshish karo'}</span>`;
      el.className = 'show'; setTimeout(() => (el.className = ''), 2400);
    }
    escape(d) {
      if (this.state !== 'play') return;
      this.state = 'cut'; this.cutscene = true; this.frozen = true;
      document.exitPointerLock && document.exitPointerLock();
      $('hud').hidden = true;
      for (const dd of this.world.doors) if (dd.t === 'front') { dd.open = true; dd.blk.on = false; H.tween(dd.pivot.rotation, 'y', dd.half === 0 ? -1.9 : 1.9, 2.5); }
      if (this.world.frontDoor.chains) this.world.frontDoor.chains.visible = false;
      S.play('doorOpen', d.pivot); S.play('crack', d.pivot);
      this.streetLight.intensity = 25;
      this.scene.fog.density = 0.03;
      const mun = this.mun;
      this.cut = { kind: 'win', t: 0, from: this.cam.position.clone(), yaw: this.player.yaw };
      mun.rig.root.visible = !this.practice;
      mun.spawn(V(12.9, 0, 15.5)); mun.setState('idle'); mun.yaw = PI;
    }
    loseScene() {
      this.state = 'cut'; this.cutscene = true;
      document.exitPointerLock && document.exitPointerLock();
      $('hud').hidden = true; $('flash').className = 'black';
      setTimeout(() => {
        $('flash').className = '';
        const bath = this.world.bathroom.door;
        H.setDoor(bath, false);
        this.mun.rig.root.visible = true;
        this.cut = { kind: 'lose', t: 0, said: 0 };
        this.boy.root.visible = true;
        this.cam.position.set(19.0, 1.5, 11.2); this.cam.lookAt(21.3, 1.0, 6.2);
        this.player.hands.visible = false;
      }, 1400);
    }
    gameOver(win) {
      this.state = 'over'; this.cutscene = false;
      const t = Math.round(this.time), mm = Math.floor(t / 60), ss = String(t % 60).padStart(2, '0');
      $('over').hidden = false;
      $('overTitle').textContent = win ? 'BACH GAYE! 🎉' : 'POOPMAN KI DHULAI HO GAYI 🧽';
      $('overSub').textContent = win ? 'Munawwar ke 5 ber le ke haveli se bhaag nikle!' : 'Munawwar ne 3 baar pakda... aur bathroom le gaya. 🚿';
      $('overStats').innerHTML = `<span>🍒 ${this.ber}/5 ber</span><span>🌙 ${this.night} raat</span><span>💩 ${this.poopN} poop</span><span>⏱ ${mm}:${ss}</span>`;
      $('over').className = 'panel ' + (win ? 'win' : 'lose');
      if (win) S.play('win');
    }
    updateCut(dt) {
      const c = this.cut; if (!c) return;
      c.t += dt;
      const mun = this.mun, boy = this.boy, cam = this.cam, P = PM.newPose(), Pb = PM.newPose();
      if (c.kind === 'intro') { this.introCut(dt, c); return; }
      if (c.kind === 'lose') {
        // Munawwar drags Poop Man by the ankle from the stair hall into the washroom; the door shuts; the "dhulai" begins
        const door = this.world.bathroom.door, path = [V(20.4, 0, 11.6), V(21.5, 0, 8.0), V(21.5, 0, 6.6), V(21.5, 0, 4.4)];
        const k = Math.min(1, c.t / 6.5), seg = k * (path.length - 1), i = Math.min(path.length - 2, Math.floor(seg)), f = seg - i;
        const p = path[i].clone().lerp(path[i + 1], f);
        if (c.t > 3.2 && !door.open && c.t < 6.6) H.setDoor(door, true, this);
        if (c.t > 7.4 && door.open) H.setDoor(door, false, this);
        mun.pos.copy(p); mun.yaw = Math.atan2(-(path[i + 1].x - path[i].x), -(path[i + 1].z - path[i].z));
        mun.rig.root.position.copy(p); mun.rig.root.rotation.y = mun.yaw + PI;
        H.mposes.drag(P, mun.rig, c.t * 4);
        P.j.spine = [0.35, 0.25, 0]; P.j.shL = [0.55, 0, 0.15]; P.j.elL = [-0.15, 0, 0]; // left hand reaching back and down to the ankle
        H.applyM(mun.rig, P, 12, dt);
        mun.rig.root.updateMatrixWorld(true);
        const hand = mun.rig.j.elL.localToWorld(V(0, -0.3, 0));
        // Poop Man on his back, feet first, one leg up in Munawwar's fist, arms flailing over his head
        const fwd = V(-Math.sin(mun.yaw), 0, -Math.cos(mun.yaw)), w = c.t * 7;
        boy.root.rotation.set(0, mun.yaw + PI, 0); boy.spin.rotation.set(-1.4, 0, Math.sin(c.t * 5) * 0.08);
        PM.poses.crash(Pb, 1);
        Pb.j.hipL = [-1.05, 0, 0.05]; Pb.j.knL = [0.1, 0, 0]; Pb.j.hipR = [-0.25 + Math.sin(w) * 0.35, 0, -0.2]; Pb.j.knR = [0.6 + Math.cos(w) * 0.4, 0, 0];
        Pb.j.shL = [-2.7 + Math.sin(w * 1.3) * 0.4, 0, 0.5]; Pb.j.shR = [-2.7 - Math.sin(w * 1.3) * 0.4, 0, -0.5]; Pb.j.elL = [-0.4, 0, 0]; Pb.j.elR = [-0.4, 0, 0];
        Pb.j.head = [-0.2, Math.sin(c.t * 3) * 0.4, 0];
        PM.applyPose(boy, Pb, 14, dt); PM.liveliness(boy, dt, 0); boy.updateCloth(c.t, 0.3, 0);
        if (!c.placed) { c.placed = true; boy.root.position.copy(p).addScaledVector(fwd, -1.3); boy.root.position.y = -0.74; }
        boy.root.updateMatrixWorld(true);
        const ankle = boy.j.anL.getWorldPosition(V()), dlt = hand.sub(ankle); // pin his ankle to the hand (sliding along the floor)
        boy.root.position.x += dlt.x; boy.root.position.z += dlt.z; boy.root.position.y = PM.clamp(boy.root.position.y + dlt.y, -0.82, -0.6);
        if (c.t > 7.3) { mun.rig.root.visible = false; boy.root.visible = false; }
        // camera creeps toward the closed door
        const ck = PM.smooth((c.t - 6) / 6);
        cam.position.set(19.0 + ck * 1.8, 1.5 - ck * 0.2, 11.2 - ck * 3.2); cam.lookAt(21.5, 1.0 - ck * 0.1, 6.0);
        const W_ = V(21.5, 1, 4);
        const ev = [[1.0, () => mun.speak('end', true)], [2.2, () => S.play('cloth')], [3.0, () => this.voice('pm', 'nahi')], [7.6, () => S.play('doorClose', door.pivot)],
          [8.0, () => S.play('tap-water', W_)], [8.5, () => S.play('m-hum', W_)], [8.9, () => S.play('pour', W_)],
          [9.7, () => { const l = H.LINES.end[1]; this.subtitle(l[0]); S.say(l, 1, { who: 'mun', pos: V(21.5, 1.6, 4) }); }],
          [10.8, () => S.play('brush', W_)], [11.6, () => this.voice('pm', 'bachao')], [12.7, () => S.play('pour', W_)], [13.8, () => S.play('duck', W_)],
          [14.3, () => S.play('brush', W_)], [15.3, () => S.play('flush', W_)]];
        while (c.said < ev.length && c.t > ev[c.said][0]) ev[c.said++][1]();
        if (c.t > 8) { this.doorGlow.visible = true; this.doorGlow.material.opacity = 0.5 + Math.random() * 0.4; }
        if (c.t > 17) { this.doorGlow.visible = false; this.cut = null; this.gameOver(false); }
      } else if (c.kind === 'win') {
        const fd = this.world.frontDoor.center;
        if (c.t < 2.2) { // walk out of the door
          const k = PM.smooth(c.t / 2.2), tgt = V(13, 1.5, 23.5);
          cam.position.lerpVectors(c.from, tgt, k); cam.rotation.set(0, PM.lerp(c.yaw, PI, k), 0, 'YXZ');
        } else {
          if (!c.shot) { c.shot = true; this.boy.root.visible = true; }
          const k2 = c.t - 2.2;
          cam.position.set(17.5, 1.6, 28.5); cam.lookAt(12.5, 1.3, 21.5);
          // Poop Man runs off munching a ber
          boy.root.position.set(13 - k2 * 2.2, 0, 21.5 + k2 * 1.6); boy.root.rotation.set(0, -2.2, 0); boy.spin.rotation.x = 0;
          PM.poses.run(Pb, c.t * 11, 1); if (k2 > 0.8) { Pb.j.shR = [-2.4, 0, -0.3]; Pb.j.elR = [-2.2, 0, 0]; }
          PM.applyPose(boy, Pb, 16, dt); boy.updateCloth(c.t, 0.6, 0);
          // Munawwar reaches the door, shouting
          const mk = Math.min(1, k2 / 1.8); mun.pos.set(12.9, 0, 15.5 + mk * 4.2); mun.yaw = PI;
          if (mk < 1) H.mposes.chase(P, mun.rig, c.t * 9); else H.mposes.swing(P, mun.rig, 0.45 + Math.sin(c.t * 7) * 0.08);
          H.applyM(mun.rig, P, 12, dt); mun.rig.root.position.copy(mun.pos); mun.rig.root.rotation.y = mun.yaw + PI;
          if (k2 > 0.9 && !c.munch) { c.munch = true; this.voice('pm', 'win'); }
          if (mk >= 1 && !c.yelled && k2 > 2.6) { c.yelled = true; mun.speak('rage', true); }
          if (k2 > 6) { this.cut = null; this.gameOver(true); }
        }
      }
    }

    // ================================================================= intro: Class 4, after school
    buildSchool() {
      if (this.school) return this.school;
      const X = 60, Z = 0, M = this.M, B = new H.Batch(), sc = this.scene;
      const q = (mat, a, b, c, d, uv) => B.quad(mat, a, b, c, d, uv);
      const W = 8, D = 7, Hh = 3.2;
      q('terrazzo', [X, 0, Z + D], [X + W, 0, Z + D], [X + W, 0, Z], [X, 0, Z], [[0, 0], [W, 0], [W, D], [0, D]]);
      q('ceiling', [X, Hh, Z], [X + W, Hh, Z], [X + W, Hh, Z + D], [X, Hh, Z + D], [[0, 0], [W, 0], [W, D], [0, D]]);
      const wall = (x0, z0, x1, z1, y0, y1, mat) => { const L = Math.hypot(x1 - x0, z1 - z0); q(mat, [x1, y0, z1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z1], [[0, y0], [L, y0], [L, y1], [0, y1]]); };
      // walls facing inward (counter-clockwise from inside); green dado below 1.2 m like every sarkari school
      const walls = [[X + W, Z, X, Z], [X, Z, X, Z + D], [X, Z + D, X + W, Z + D]];
      for (const [x0, z0, x1, z1] of walls) { wall(x0, z0, x1, z1, 0, 1.2, 'plasterGreen'); wall(x0, z0, x1, z1, 1.2, Hh, 'plasterCream'); }
      // east wall with the door opening at z 5.0..6.0
      for (const [z0, z1] of [[Z + D, Z + 6.0], [Z + 5.0, Z]]) { wall(X + W, z0, X + W, z1, 0, 1.2, 'plasterGreen'); wall(X + W, z0, X + W, z1, 1.2, Hh, 'plasterCream'); }
      wall(X + W, Z + 6.0, X + W, Z + 5.0, 2.15, Hh, 'plasterCream');
      // corridor behind the door (lit, so Munawwar stands in silhouette)
      q('terrazzo', [X + W, 0, Z + 7], [X + W + 2.5, 0, Z + 7], [X + W + 2.5, 0, Z + 4], [X + W, 0, Z + 4], [[0, 0], [2.5, 0], [2.5, 3], [0, 3]]);
      wall(X + W + 2.5, Z + 7, X + W + 2.5, Z + 4, 0, Hh, 'plasterGreen');
      const P = (mat, w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); if (typeof mat === 'number') B.add(M.vc, PM.bake(g, { color: mat })); else B.add(mat, g.toNonIndexed()); };
      // desks: 3 rows x 2 columns of two-seater benches facing the blackboard
      for (let r = 0; r < 3; r++) for (const cx of [2.0, 5.2]) {
        const z = Z + 2.3 + r * 1.45, x = X + cx;
        P('wood', 1.5, 0.05, 0.5, x, 0.75, z); P('woodDark', 1.5, 0.35, 0.04, x, 0.55, z + 0.23);
        for (const sx of [-0.7, 0.7]) { P('woodDark', 0.05, 0.75, 0.05, x + sx, 0.375, z - 0.2); P('woodDark', 0.05, 0.75, 0.05, x + sx, 0.375, z + 0.2); }
        P('wood', 1.5, 0.05, 0.32, x, 0.45, z + 0.55); for (const sx of [-0.7, 0.7]) P('woodDark', 0.05, 0.45, 0.05, x + sx, 0.225, z + 0.55);
        if ((r + cx) % 2 < 1) P(0x2a5a8a, 0.3, 0.06, 0.22, x - 0.3, 0.81, z); // a left-behind copy
      }
      P('woodDark', 1.4, 0.75, 0.7, X + 1.6, 0.375, Z + 1.1); // teacher's table
      // blackboard
      const bb = PM.tex(PM.canvas(1024, 384, (g, w, h) => {
        g.fillStyle = '#1e2c24'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(200,210,200,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 80 + Math.random() * 200, 20 + Math.random() * 60); }
        g.fillStyle = 'rgba(235,235,225,0.92)'; g.font = 'bold 54px "Comic Sans MS", "Segoe Print", cursive';
        g.fillText('Class 4-B', 40, 80); g.font = '38px "Comic Sans MS", "Segoe Print", cursive';
        g.fillText('Aaj ka sabaq: TOILET kahan hai?', 40, 160); g.fillText('Homework: Ber ka darakht banao 🌳', 40, 230);
        g.fillText('Date: 13 — Jumeraat', 640, 80);
        g.strokeStyle = 'rgba(235,235,225,0.85)'; g.lineWidth = 4; g.beginPath(); g.arc(860, 270, 40, 0, Math.PI * 2); g.stroke(); g.fillText('ber', 830, 340);
      }), { wrap: false });
      const board = new T.Mesh(new T.PlaneGeometry(4.2, 1.5), new T.MeshLambertMaterial({ map: bb })); board.position.set(X + 4, 1.75, Z + 0.03); sc.add(board);
      P('woodDark', 4.4, 0.08, 0.08, X + 4, 0.98, Z + 0.06); P('woodDark', 4.4, 0.08, 0.08, X + 4, 2.52, Z + 0.06);
      // windows (night)
      for (const z of [Z + 2, Z + 4.6]) { const w = new T.Mesh(new T.PlaneGeometry(1.3, 1.2), M.glass); w.position.set(X + 0.02, 1.7, z); w.rotation.y = PI / 2; sc.add(w); for (let k = -2; k <= 2; k++) P(0x1e1e1e, 0.03, 1.2, 0.025, X + 0.05, 1.7, z + k * 0.25); }
      B.build(M, sc);
      // door
      const piv = new T.Group(); piv.position.set(X + W, 0, Z + 5.0); sc.add(piv);
      const leaf = new T.Mesh(new T.BoxGeometry(0.06, 2.12, 0.98), M.wood); leaf.position.set(0, 1.06, 0.49); piv.add(leaf);
      const knob = new T.Mesh(new T.BoxGeometry(0.1, 0.12, 0.04), new T.MeshLambertMaterial({ color: 0xb08a3a })); knob.position.set(0, -0.05, 0.38); leaf.add(knob);
      // lights: a flickery tube light in class, a warm bulb in the corridor
      const tube = new T.Mesh(new T.BoxGeometry(1.2, 0.05, 0.08), new T.MeshBasicMaterial({ color: 0xeaffef })); tube.position.set(X + 4, Hh - 0.05, Z + 3.5); sc.add(tube);
      this.world.lights.push({ pos: V(X + 4, Hh - 0.1, Z + 3.5), color: 0xd8ffe4, power: 1.6, flicker: 0.35, level: 1, glow: tube, sprite: new T.Sprite(), range: 9 });
      const cl = { pos: V(X + W + 1.3, 2.7, Z + 5.5), color: 0xffc070, power: 2.2, flicker: 0, level: 1, glow: new T.Object3D(), sprite: new T.Sprite(), range: 7 };
      this.world.lights.push(cl);
      // ceiling fan
      const fan = new T.Group(); fan.position.set(X + 4, Hh - 0.4, Z + 4.6); sc.add(fan);
      for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.BoxGeometry(0.62, 0.012, 0.13), M.metalGrey); b.position.x = 0.38; const h2 = new T.Group(); h2.rotation.y = (i * 2 * PI) / 3; h2.add(b); fan.add(h2); }
      this.world.spinners.push({ obj: fan, speed: 2.2 });
      // a ber for Munawwar's hand
      const ber = H.makeBer(M, 2.2); ber.visible = false; sc.add(ber);
      const glint = new T.Sprite(new T.SpriteMaterial({ map: H.glowTex, color: 0xfff0a0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.8 })); glint.scale.setScalar(0.35); ber.add(glint);
      return (this.school = { X, Z, door: piv, ber });
    }
    intro() {
      const s = this.buildSchool();
      this.state = 'cut'; this.cutscene = true; this.frozen = true;
      $('hud').hidden = true; document.body.classList.add('letterbox');
      this.cut = { kind: 'intro', t: 0, said: 0 };
      this.boy.root.visible = true; this.mun.rig.root.visible = true;
      if (this.mun.rig.bat) this.mun.rig.bat.visible = false;
      s.door.rotation.y = 0; s.ber.visible = false;
      if (s.poop) { this.scene.remove(s.poop); s.poop = null; }
      this.scene.fog.density = 0.04;
    }
    endIntro() {
      if (!this.cut || this.cut.kind !== 'intro') return;
      this.cut = null; this.cutscene = false; document.body.classList.remove('letterbox'); $('story').className = '';
      this.boy.root.visible = false; this.school.ber.visible = false;
      if (this.mun.rig.bat) this.mun.rig.bat.visible = true;
      this.scene.fog.density = 0.065;
      if (window.speechSynthesis) speechSynthesis.cancel(); S.stopVoice && S.stopVoice();
      $('hud').hidden = false; this.state = 'play';
      this.wake(true); this.updateHud();
      $('flash').className = 'black'; requestAnimationFrame(() => ($('flash').className = ''));
      this.toast('Raat 1 — 5 ber dhoondo aur main darwaze se bhaag niklo!', 4.5);
      clearTimeout(this.tipT); this.tipT = setTimeout(() => { if (this.state === 'play' && this.ber === 0) this.toast('✨ Ber andhere mein chamakte hain. Daraazein, almari aur fridge bhi kholo!', 5); }, 6500);
      setTimeout(() => { if (this.state === 'play') this.voice('pm', 'wake'); }, 2000);
      this.lockPointer();
    }
    story(text, dur = 3) { const el = $('story'); el.textContent = text; el.className = 'show'; clearTimeout(this.storyT); this.storyT = setTimeout(() => (el.className = ''), dur * 1000); }
    introCut(dt, c) {
      const s = this.school, X = s.X, Z = s.Z, mun = this.mun, boy = this.boy, cam = this.cam, P = PM.newPose(), Pb = PM.newPose(), t = c.t;
      const look = (px, py, pz, tx, ty, tz) => { cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz); };
      const BX = X + 1.25, BZ = Z + 6.15; // Poop Man's corner, behind the last bench
      // ---- Poop Man
      if (t < 13.6) { // squatting, then getting up
        const up = PM.smooth((t - 12.6) / 1.0);
        boy.root.position.set(BX, 0, BZ); boy.root.rotation.set(0, t < 12.6 ? -0.4 : 0.2 + up * 1.1, 0); boy.spin.rotation.x = 0;
        const sq = 1 - up, wob = Math.sin(t * 2.2) * 0.03;
        Pb.j = { spine: [0.32 * sq + wob, 0, 0], neck: [-0.1, 0, 0], head: [t > 9 ? -0.2 : 0.1, t > 9 ? 0.9 * sq : Math.sin(t * 0.7) * 0.25, 0],
          hipL: [-1.85 * sq, 0, 0.3 * sq], knL: [2.35 * sq, 0, 0], anL: [-0.55 * sq, 0, 0], hipR: [-1.85 * sq, 0, -0.3 * sq], knR: [2.35 * sq, 0, 0], anR: [-0.55 * sq, 0, 0],
          shL: [-0.8 * sq, 0, 0.25], elL: [-0.7 * sq, 0, 0], shR: [-0.8 * sq, 0, -0.25], elR: [-0.7 * sq, 0, 0] };
        Pb.by = -0.5 * sq;
        if (t > 3.4 && t < 4.8) { Pb.j.head = [-0.35, 0, Math.sin(t * 5) * 0.1]; Pb.j.spine = [0.1, 0, 0]; } // "aah, sukoon"
      } else { // hypnotised walk toward the ber, arms out
        const k = Math.min(1, (t - 13.6) / 4.2), path = [V(BX, 0, BZ), V(X + 4.6, 0, Z + 6.0), V(X + 7.4, 0, Z + 5.55), V(X + 9.6, 0, Z + 5.5)];
        const seg = k * (path.length - 1), i = Math.min(path.length - 2, Math.floor(seg)), f = seg - i, p = path[i].clone().lerp(path[i + 1], f);
        boy.root.position.copy(p); boy.root.rotation.set(0, Math.atan2(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z), 0);
        PM.poses.run(Pb, t * 7, 0.45); Pb.j.shL = [-1.45, 0, 0.1]; Pb.j.shR = [-1.45, 0, -0.1]; Pb.j.elL = [-0.15, 0, 0]; Pb.j.elR = [-0.15, 0, 0]; Pb.j.head = [-0.15, 0, Math.sin(t * 3) * 0.1];
      }
      PM.applyPose(boy, Pb, 10, dt); PM.liveliness(boy, dt, 0); boy.updateCloth(t, 0.2, 0);
      // poop appears
      if (t > 2.0 && !s.poop) { const pp = H.makePoop(this.M); pp.position.set(BX - 0.05, 0, BZ + 0.08); pp.scale.setScalar(0.01); this.scene.add(pp); s.poop = pp; H.tween(pp.scale, 'x', 1, 10); H.tween(pp.scale, 'y', 1, 10); H.tween(pp.scale, 'z', 1, 10); this.poops.push(pp); pp.userData.sniffed = true; }
      // ---- Munawwar: door opens at 7, steps in, offers the ber, backs out the door
      let mp, myaw = PI / 2;
      if (t < 7.2) mp = V(X + 9.9, 0, Z + 5.5);
      else if (t < 9.2) mp = V(X + 9.9 - PM.smooth((t - 7.2) / 2) * 2.5, 0, Z + 5.5);
      else if (t < 14.2) mp = V(X + 7.4, 0, Z + 5.5);
      else { const k = PM.smooth((t - 14.2) / 3.2); mp = V(X + 7.4 + k * 3.0, 0, Z + 5.5); }
      mun.rig.root.position.copy(mp); mun.rig.root.rotation.y = myaw + PI;
      const offer = t > 9.0 && t < 17.5;
      if (t < 9.2 && t > 7.2) H.mposes.walk(P, mun.rig, t * 5, 0.5); else if (t >= 14.2 && t < 17.5) { H.mposes.walk(P, mun.rig, -t * 5, 0.4); } else H.mposes.stand(P, mun.rig, t);
      if (offer) { P.j.shL = [-1.35, 0.25, 0.15]; P.j.elL = [-0.35, 0, 0]; P.j.head = [0.12, 0.15, 0.08]; }
      H.applyM(mun.rig, P, 8, dt); PM.liveliness(mun.rig, dt, 0);
      const e = mun.rig.photoHead && mun.rig.photoHead.userData; if (e) e.glow(t > 11 && t < 13 ? 0.6 : 0);
      s.ber.visible = offer;
      if (offer) { mun.rig.j.elL.updateWorldMatrix(true, false); s.ber.position.set(0, -0.36, 0.1).applyMatrix4(mun.rig.j.elL.matrixWorld); }
      // door
      const dOpen = t > 6.8 && t < 17.6 ? 1.6 : 0; s.door.rotation.y += (dOpen - s.door.rotation.y) * Math.min(1, dt * (dOpen ? 1.6 : 9));
      // ---- camera shots
      if (t < 4.6) { const k = t / 4.6; look(X + 6.8 - k * 0.8, 2.5 - k * 0.3, Z + 1.0 + k * 0.4, BX + 0.2, 0.6, BZ - 0.2); }
      else if (t < 7.0) { const k = (t - 4.6) / 2.4; look(BX + 1.5 + k * 0.2, 0.75, BZ - 1.1 + k * 0.1, BX, 0.62, BZ); }
      else if (t < 11.6) { const k = PM.smooth((t - 7) / 4.6); look(X + 0.3, 1.5 + k * 0.05, Z + 6.85, X + 8.2 - k * 0.6, 1.25, Z + 5.5); }
      else if (t < 13.6) { const k = (t - 11.6) / 2; look(X + 5.7 + k * 0.35, 1.5, Z + 5.15, X + 7.4, 1.5 - k * 0.08, Z + 5.5); }
      else { const k = (t - 13.6) / 5; look(X + 3.4 - k * 0.4, 1.9, Z + 2.2, X + 7.0 + k, 1.1, Z + 5.5); }
      // ---- story beats
      const beat = [[0.3, () => this.voice('nar', 'class', 2.6)], [2.0, () => S.play('poop', V(BX, 0.3, BZ))], [2.5, () => this.voice('pm', 'sukoon')],
        [4.0, () => this.voice('nar', 'alone', 3.2)], [6.9, () => this.voice('nar', 'nobody', 1.8)], [7.0, () => { S.play('doorOpen', s.door); S.play('sting'); }],
        [8.3, () => this.voice('pm', 'kaun')], [9.6, () => this.voice('mun', 'intro')], [15.2, () => this.voice('pm', 'ber')],
        [17.6, () => { S.play('doorClose', s.door); $('flash').className = 'black'; }],
        [18.4, () => this.voice('nar', 'end', 3.6)]];
      while (c.said < beat.length && t > beat[c.said][0]) beat[c.said++][1]();
      if (t > 22) { $('flash').className = ''; this.endIntro(); }
    }
    // ================================================================= HUD
    /** speak a scripted line: who = 'mun' | 'pm' | 'nar'; id = key in H.SCRIPT */
    voice(who, id, storyDur = 3) {
      const line = H.SCRIPT[who + '-' + id]; if (!line) return;
      if (who === 'nar') this.story(line[0], storyDur); else this.subtitle((who === 'pm' ? 'Poopman: ' : '') + line[0]);
      S.say(line, 1, { who, pos: who === 'mun' && this.mun ? this.mun.rig.j.head : null });
    }
    toast(msg, dur = 2.5) { const el = $('toast'); el.textContent = msg; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(this.toastT); this.toastT = setTimeout(() => el.classList.remove('show'), dur * 1000); }
    subtitle(text) { const el = $('subs'); el.innerHTML = `<b>${text.startsWith('Poopman:') ? '' : 'Munawwar: '}</b>${text}`; el.classList.add('show'); clearTimeout(this.subT); this.subT = setTimeout(() => el.classList.remove('show'), 3800); }
    updateHud(bump) {
      const bers = $('bers'); bers.innerHTML = '';
      for (let i = 0; i < 5; i++) { const s = document.createElement('i'); s.className = i < this.ber ? 'got' + (bump && i === this.ber - 1 ? ' pop' : '') : ''; bers.appendChild(s); }
      $('nights').innerHTML = [1, 2, 3].map((n) => `<i class="${n < this.night ? 'used' : n === this.night ? 'now' : ''}">🌙</i>`).join('');
      const h = this.held; $('held').innerHTML = h ? `<span>${h.kind === 'hammer' ? '🔨' : '🔑'}</span>${H.ITEM_NAMES[h.kind]}` : '';
      $('held').classList.toggle('on', !!h);
      $('bDrop').hidden = !h;
      $('bTorch').classList.toggle('on', this.player.torchOn);
      $('bCrouch').classList.toggle('on', this.player.crouching);
      $('bUse').classList.toggle('hidden-mode', !!this.player.hidden);
    }

    // ================================================================= input
    lockPointer() { if (!TOUCH && this.R.domElement.requestPointerLock) try { const r = this.R.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } }
    bindInput() {
      const inp = this.input, keys = (this.keys = {});
      const sens = () => 0.0022 * this.settings.sens;
      addEventListener('keydown', (e) => {
        if (e.repeat) return;
        keys[e.code] = true;
        if (this.cut && this.cut.kind === 'intro' && (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter')) { this.endIntro(); return; }
        if (this.state !== 'play') { if (e.code === 'Escape' && this.state === 'pause') this.resume(); return; }
        if (e.code === 'KeyE' || e.code === 'Enter') this.use();
        if (e.code === 'Space') { e.preventDefault(); this.jump(); }
        if (e.code === 'KeyX' || e.code === 'KeyP') { e.preventDefault(); this.doPoop(); }
        if (e.code === 'KeyC' || e.code === 'ControlLeft') { this.player.crouching = !this.player.crouching; this.updateHud(); }
        if (e.code === 'KeyF') this.toggleTorch();
        if (e.code === 'KeyH') $('keyhint').classList.toggle('off'); // show / hide the controls strip
        if (e.code === 'KeyG' || e.code === 'KeyQ') this.drop();
      });
      addEventListener('keyup', (e) => { keys[e.code] = false; });
      this.R.domElement.addEventListener('click', () => { if (this.state === 'play' && !TOUCH) { if (document.pointerLockElement !== this.R.domElement) this.lockPointer(); else this.use(); } });
      document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.state === 'play' && !TOUCH && !this.frozen) this.pause(); });
      addEventListener('mousemove', (e) => { if (document.pointerLockElement === this.R.domElement && this.state === 'play') { inp.lookX += e.movementX * sens(); inp.lookY += e.movementY * sens(); } });
      addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
      // touch: left = joystick, right = look; buttons
      const joy = $('joy'), knob = $('knob');
      let jId = null, jx = 0, jy = 0, lId = null, lx = 0, ly = 0;
      const stage = $('touch');
      stage.addEventListener('touchstart', (e) => {
        for (const t of e.changedTouches) {
          if (t.clientX < innerWidth * 0.42 && jId === null) { jId = t.identifier; jx = t.clientX; jy = t.clientY; joy.style.left = jx - 60 + 'px'; joy.style.top = jy - 60 + 'px'; joy.classList.add('on'); }
          else if (lId === null) { lId = t.identifier; lx = t.clientX; ly = t.clientY; }
        }
        e.preventDefault();
      }, { passive: false });
      stage.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === jId) { let dx = (t.clientX - jx) / 55, dy = (t.clientY - jy) / 55; const l = Math.hypot(dx, dy); if (l > 1.25) { dx *= 1.25 / l; dy *= 1.25 / l; } inp.moveX = Math.max(-1, Math.min(1, dx)); inp.moveZ = Math.max(-1, Math.min(1, -dy)); inp.run = l > 1.15; knob.style.transform = `translate(${dx * 44}px,${dy * 44}px)`; }
          else if (t.identifier === lId) { inp.lookX += (t.clientX - lx) * 0.0055 * this.settings.sens; inp.lookY += (t.clientY - ly) * 0.0055 * this.settings.sens; lx = t.clientX; ly = t.clientY; }
        }
        e.preventDefault();
      }, { passive: false });
      const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === jId) { jId = null; inp.moveX = inp.moveZ = 0; inp.run = false; knob.style.transform = ''; joy.classList.remove('on'); } if (t.identifier === lId) lId = null; } };
      stage.addEventListener('touchend', end); stage.addEventListener('touchcancel', end);
      const btn = (id, fn) => { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); fn(); b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 150); }, { passive: false }); b.addEventListener('click', (e) => { e.stopPropagation(); if (!TOUCH) fn(); }); };
      btn('bUse', () => this.use()); btn('bPoop', () => this.doPoop()); btn('bJump', () => this.jump()); btn('bCrouch', () => { this.player.crouching = !this.player.crouching; this.updateHud(); });
      btn('bTorch', () => this.toggleTorch()); btn('bDrop', () => this.drop()); btn('bPause', () => this.pause());
      // menus
      $('play').addEventListener('click', () => this.start());
      // after Restart / Menu (a page reload) or leaving full screen: the next tap in the game goes full screen again
      if (TOUCH) addEventListener('pointerdown', () => { if (this.state === 'play' || this.state === 'cut') this.goFullscreen(); }, true);
      for (const b of document.querySelectorAll('[data-diff]')) b.addEventListener('click', () => { this.settings.diff = b.dataset.diff; this.saveSettings(); this.syncMenu(); });
      for (const b of document.querySelectorAll('[data-model]')) b.addEventListener('click', () => { this.settings.model = b.dataset.model; this.saveSettings(); this.syncMenu(); this.makeMunawwar(this.settings.model); this.mun.spawn(V(11, 0, 8.5)); this.mun.setState('idle'); });
      for (const [a, b] of [['sens', 'sens2'], ['vol', 'vol2']]) for (const id of [a, b]) $(id).addEventListener('input', (e) => { this.settings[a] = +e.target.value; this.saveSettings(); this.syncMenu(); if (a === 'vol') S.setVolume(this.settings.vol); });
      $('resume').addEventListener('click', () => this.resume());
      const reload = (auto) => { if (auto) sessionStorage.setItem('hv-auto', '1'); location.reload(); };
      $('restart').addEventListener('click', () => reload(true));
      $('toMenu').addEventListener('click', () => reload(false));
      $('again').addEventListener('click', () => reload(true));
      $('overMenu').addEventListener('click', () => reload(false));
      $('skip').addEventListener('click', (e) => { e.stopPropagation(); this.endIntro(); });
    }
    pause() { if (this.state !== 'play') return; this.state = 'pause'; $('pause').hidden = false; if (S.ctx) S.ctx.suspend(); if (window.speechSynthesis) speechSynthesis.cancel(); }
    resume() { if (this.state !== 'pause') return; this.state = 'play'; $('pause').hidden = true; if (S.ctx) S.ctx.resume(); this.lockPointer(); this.last = performance.now(); }

    // ================================================================= per-frame
    lightAt(p) {
      let s = 0;
      for (const l of this.pool) { if (l.intensity <= 0) continue; const d2 = l.position.distanceToSquared(p) + 0.5; if (Math.abs(l.position.y - p.y) < 3.2) s += l.intensity / d2; }
      const room = H.roomOf(H.levelOf(p.y + 0.3), p.x, p.z); if (room && (room.sky || room.n === 'Baramda')) s += 1.2;
      if (this.player.torchOn) s += 2;
      return PM.clamp(s / 2.2, 0, 1);
    }
    updateLights(dt) {
      const cam = this.cam.position, lights = this.world.lights, t = this.t;
      // flicker every fixture (glow mesh + sprite), assign the light pool to the nearest ones
      for (const L of lights) {
        let k = 1;
        if (L.flicker) { const n = Math.sin(t * 13.1 + L.pos.x * 7) * Math.sin(t * 7.3 + L.pos.z * 3) * Math.sin(t * 23 + L.pos.y); k = 1 - L.flicker * 0.35 * Math.max(0, n); if (L.flicker > 0.5 && Math.sin(t * 2.1 + L.pos.x) > 0.93) k = 0.05; }
        L.k = k; L.glow.visible = k > 0.2; L.sprite.material.opacity = 0.55 * k;
        L.d = L.pos.distanceToSquared(cam) + (Math.abs(L.pos.y - cam.y) > 2.6 ? 60 : 0);
      }
      this.lt = (this.lt || 0) - dt;
      if (this.lt <= 0) { this.lt = 0.25; this.near = lights.slice().sort((a, b) => a.d - b.d).slice(0, this.pool.length); }
      this.pool.forEach((l, i) => {
        const L = this.near && this.near[i];
        if (!L) { l.intensity = 0; return; }
        l.position.copy(L.pos); l.position.y -= 0.35; l.color.setHex(L.color); l.distance = L.range;
        const target = 3.2 * L.power * L.k;
        l.intensity = PM.damp(l.intensity, target, 20, dt);
      });
      // the player's torch
      const p = this.player, on = p.torchOn && !p.hidden && !this.cutscene;
      this.torch.intensity = on ? 32 : 0;
      if (on) { this.torch.position.copy(this.cam.position); const f = V(0, 0, -1).applyQuaternion(this.cam.quaternion); this.torch.position.addScaledVector(f, 0.2).add(V(0, -0.12, 0)); this.torch.target.position.copy(this.cam.position).addScaledVector(f, 6); }
      this.eyeLight.position.copy(this.cam.position); this.eyeLight.position.y += 0.3;
      // hands are lit like the room around you
      const lit = this.lightAt(this.player.pos);
      this.handHemi.intensity = 0.28 + lit * 0.9; this.handKey.intensity = 0.25 + lit * 0.6; this.handTorch.intensity = on ? 1.2 : 0; this.handTorch.position.set(-0.2, -0.1, -0.35);
    }
    updateWorld(dt) {
      const w = this.world, t = this.t;
      for (let i = w.anim.length - 1; i >= 0; i--) {
        const a = w.anim[i];
        if (a.fallPlank) { const pl = a.fallPlank, u = pl.userData.fall; u.v -= 9.8 * dt; pl.position.y += u.v * dt; pl.rotation.z += u.spin * dt; if (pl.position.y < 0.05) { pl.position.y = 0.05; pl.rotation.x = PI / 2; w.anim.splice(i, 1); } continue; }
        const cur = a.obj[a.prop]; const nv = cur + (a.to - cur) * (1 - Math.exp(-a.k * dt)); a.obj[a.prop] = nv;
        if (Math.abs(nv - a.to) < 0.001) { a.obj[a.prop] = a.to; w.anim.splice(i, 1); }
      }
      for (const s of w.spinners) s.obj.rotation.y += s.speed * dt;
      for (const r of w.rockers) r.obj.rotation[r.ax] = Math.sin(t * r.speed) * r.amp;
      for (const s of w.swayers) s.obj.rotation.x = Math.sin(t * s.speed + s.ph) * s.amp + Math.sin(t * 2.3 + s.ph) * 0.04;
      for (const pp of this.poops) {
        const u = pp.userData;
        for (const f of u.flies) { f.ph += dt * f.s; f.m.position.set(Math.cos(f.ph) * f.r, 0.18 + Math.sin(f.ph * 1.7) * 0.07, Math.sin(f.ph * 1.3) * f.r); }
        u.stink.material.opacity = 0.35 + Math.sin(t * 3 + pp.position.x) * 0.25; u.stink.position.y = 0.36 + ((t * 0.3 + pp.position.z) % 0.2);
      }
      let nearBer = 99;
      for (const it of this.items) if (it.glint) {
        const wp = it.mesh.getWorldPosition(V()), d = wp.distanceTo(this.cam.position);
        const tw = Math.pow(0.5 + 0.5 * Math.sin(t * 3.1 + wp.x * 7), 3), fade = PM.clamp((11 - d) / 5, 0, 1);
        it.glint.material.opacity = (0.25 + tw * 0.75) * fade; it.glint.material.rotation = t * 0.4 + wp.z; it.glint.scale.setScalar(0.32 + tw * 0.3 + d * 0.035);
        it.halo.material.opacity = 0.35 * fade; it.mesh.rotation.y += dt * 0.6;
        if (Math.abs(wp.y - this.player.pos.y) < 2) nearBer = Math.min(nearBer, d);
      }
      // "ber ki khushboo": the empty ber slots pulse when one is close
      const near = this.state === 'play' && nearBer < 5; if (near !== this.berNear) { this.berNear = near; $('bers').classList.toggle('near', near); }
      // TV static
      if (w.tvs.some((tv) => tv.on)) { const g = this.tvTex.image.getContext('2d'), id = g.createImageData(64, 48); for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } g.putImageData(id, 0, 0); this.tvTex.needsUpdate = true; }
      // clock ticking
      this.tickT = (this.tickT || 0) - dt; if (this.tickT <= 0) { this.tickT = 1; for (const c of w.clocks) if (c.distanceTo(this.cam.position) < 9) S.play('tick', c); }
      // Munawwar switches off a noisy TV when he gets there
      if (this.mun && this.state === 'play') for (const tv of w.tvs) if (tv.on && this.mun.pos.distanceTo(tv.pos) < 1.6) { this.toggleTV(tv); this.mun.speak('tv', true); }
    }
    aimCheck() {
      this.aim = null;
      if (this.player.hidden || this.frozen) return;
      const rc = (this.rc = this.rc || new T.Raycaster()); rc.far = 2.3;
      rc.setFromCamera({ x: 0, y: 0 }, this.cam);
      const o = rc.ray.origin, d = rc.ray.direction;
      const clear = (ia, dist) => { // no wall / closed door between you and it
        const n = Math.ceil(dist / 0.1);
        for (let i = 1; i < n - 1; i++) {
          const p = o.clone().addScaledVector(d, i * 0.1), nb = H.nearBlockers(p.x, p.z, p.y - 0.01, p.y + 0.01, []);
          for (const b of nb) if ((b.kind === 'wall' || (b.kind === 'door' && b !== (ia.door && ia.door.blk))) && p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) return false;
        }
        return true;
      };
      // an item inside a closed drawer / almirah / chest can't be reached until you open it
      const shut = (ia) => ia.kind === 'pickup' && ia.item && ['drawer', 'cab', 'lid'].some((k) => ia.item.spot[k] && !ia.item.spot[k].open);
      const hits = rc.intersectObjects(this.world.proxies, false).filter((h) => h.object.userData.ia && !shut(h.object.userData.ia));
      // an item lying under / behind something you could hide in or open wins over that bigger target
      const first = hits[0], item = hits.find((h) => h.object.userData.ia.kind === 'pickup');
      const pick = item && (!first || item.distance - first.distance < 1.0) ? item : first;
      if (pick) { if (clear(pick.object.userData.ia, pick.distance)) this.aim = pick.object.userData.ia; return; }
      // small-item aim assist: an item just off the crosshair
      let best = null, bd = 0.2;
      for (const it of this.items) {
        if (!it.ia || !it.ia.proxy || shut(it.ia)) continue;
        const c = it.ia.proxy.getWorldPosition(V()), t = c.clone().sub(o).dot(d);
        if (t < 0.2 || t > 2.2) continue;
        const off = o.clone().addScaledVector(d, t).distanceTo(c);
        if (off < bd && clear(it.ia, t)) { bd = off; best = it.ia; }
      }
      this.aim = best;
    }
    frame(now) {
      requestAnimationFrame((t) => this.frame(t));
      const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000)); this.last = now;
      this.tick(dt);
    }
    /** test hook: run n frames of dt seconds synchronously */
    step(n = 1, dt = 1 / 30) { for (let i = 0; i < n; i++) this.tick(dt); }
    tick(dt) {
      if (this.state === 'pause' || this.state === 'loading') { this.render(); return; }
      this.t += dt;
      const inp = this.input, k = this.keys || {};
      if (!TOUCH) {
        inp.moveX = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
        inp.moveZ = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
        inp.run = !!(k.ShiftLeft || k.ShiftRight);
      }
      if (this.state === 'menu') {
        this.menuT += dt;
        const a = this.menuT * 0.05;
        this.cam.position.set(12 + Math.cos(a) * 3.2, 1.7 + Math.sin(this.menuT * 0.3) * 0.2, 10 + Math.sin(a) * 3.2);
        this.cam.lookAt(11.6, 2.0, 9.6);
        if (this.mun) { const P = PM.newPose(); H.mposes.stand(P, this.mun.rig, this.t); H.applyM(this.mun.rig, P, 10, dt); this.mun.rig.root.position.set(13.5, 0, 11.5); this.mun.rig.root.rotation.y = Math.atan2(this.cam.position.x - 13.5, this.cam.position.z - 11.5); const e = this.mun.rig.photoHead && this.mun.rig.photoHead.userData; if (e) e.glow(this.mun.rig.kind === 'raat' ? 0.9 : 0.4); }
        this.updateWorld(dt); this.updateLights(dt);
        if (S.ctx) { S.listen(this.cam); S.update(dt, {}); }
        this.render(); return;
      }
      if (this.state === 'play') {
        this.time += dt; this.poopCd = Math.max(0, this.poopCd - dt);
        // waking up in bed
        if (this.frozen && this.wakeT !== undefined && this.wakeT < 2) {
          this.wakeT += dt; const kk = PM.smooth(this.wakeT / 1.8);
          if (this.wakeT >= 1.8) { this.frozen = false; this.wakeT = 9; }
          this.player.pitch = PM.lerp(1.2, 0, kk);
        }
        this.player.squat = this.player.anim === 'poop' ? Math.sin(Math.min(1, this.player.animT / 1.6) * PI) : 0;
        this.player.update(dt, inp, this);
        if (this.mun && !this.practice) this.mun.update(dt);
        this.aimCheck();
        const pr = $('prompt');
        // a fallen beam in front of you: tell them to jump
        const pl = this.player, fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
        const rub = !pl.hidden && (this.world.rubble || []).some((r) => { const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, dx = cx - pl.pos.x, dz = cz - pl.pos.z, d = Math.hypot(dx, dz);
          return Math.abs(r.y0 - pl.pos.y) < 0.6 && d < 1.4 && (dx * fx + dz * fz) / Math.max(d, 0.01) > 0.3; });
        const txt = pl.hidden ? (TOUCH ? 'Bahar niklo ✋' : '[E] Bahar niklo') : this.aim ? (TOUCH ? '' : '[E] ') + this.aim.prompt(this) + (this.aim.kind === 'almirah' && this.aim.open ? ' · andar chhupo' : '') : rub ? (TOUCH ? '⬆ Koodo!' : '[Space] Koodo!') : '';
        if (pr.textContent !== txt) pr.textContent = txt;
        $('bJump').classList.toggle('ready', rub);
        $('cross').classList.toggle('on', !!this.aim);
        $('bUse').classList.toggle('ready', !!this.aim || !!this.player.hidden);
        const a = this.mun && !this.practice ? this.mun.alert : 0; $('eye').style.opacity = a > 0.15 && !this.chase ? Math.min(1, a * 1.4) : 0;
        $('poopCd').style.setProperty('--cd', this.poopCd / 4.5);
        // danger: heartbeat + vignette when he's near
        const dd = this.mun && !this.practice && this.mun.rig.root.visible ? this.mun.pos.distanceTo(this.player.pos) : 99;
        this.danger = PM.clamp(1 - (dd - 2) / 9, 0, 1);
        $('vig').style.opacity = this.chase ? 0.85 : this.danger * 0.6;
      }
      if (this.state === 'cut') this.updateCut(dt);
      else {
        this.player.applyCamera(dt, this.t);
        if (this.state === 'play' && this.wakeT < 1.8) { // getting up out of bed
          const k = PM.smooth(this.wakeT / 1.8), bed = this.world.spawn.bed;
          this.cam.position.lerpVectors(bed, this.cam.position.clone(), k);
        }
      }
      this.player.updateHands(0, this, 0);
      this.updateWorld(dt); this.updateLights(dt);
      if (S.ctx) { S.listen(this.cam); S.update(dt, { chase: this.chase && this.state === 'play', danger: this.state === 'play' ? this.danger : 0, cutscene: this.cutscene }); }
      this.render();
    }
    render() {
      const R = this.R;
      R.clear();
      R.render(this.scene, this.cam);
      if (this.state === 'play' || this.state === 'pause') { R.clearDepth(); R.render(this.handScene, this.handCam); }
    }
  }

  // door glow (light leaking under the bathroom door in the ending)
  const boot = () => {
    if (!window.THREE) { $('loadmsg').textContent = '3D engine load nahi hua. Internet check karke reload karein.'; return; }
    const g = new Game();
    window.HV = g;
    const orig = g.loseScene.bind(g);
    g.loseScene = () => {
      if (!g.doorGlow) {
        const d = g.world.bathroom.door.geo;
        g.doorGlow = new T.Mesh(new T.PlaneGeometry(0.9, 0.05), new T.MeshBasicMaterial({ color: 0xbfffd8, transparent: true, opacity: 0.8, blending: T.AdditiveBlending }));
        g.doorGlow.position.set((d.a + d.b) / 2, 0.03, d.line + 0.1); g.doorGlow.visible = false; g.scene.add(g.doorGlow);
      }
      orig();
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
