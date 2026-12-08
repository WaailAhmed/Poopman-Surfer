/* Poopman Surfer — main game: state machine, input, runner physics, collisions, guard chase,
   power-ups, camera, effects and HUD. */
(function () {
  'use strict';
  const PM = window.PM, T = THREE, C = PM.C, A = PM.audio;
  const $ = (id) => document.getElementById(id);

  const GRAV = 40, JUMP_V = 12.8, TOOT_V = 19.8, SLIDE_T = 0.78, STEP = 0.5, HALF = 1.45;
  const BASE_SPEED = 16, MAX_SPEED = 34;
  const GUARD_LINES = ['OYE! RUK JA!', 'PAKRO ISAY!', 'MERE BER WAPIS KARO!', 'RUK JA, POOP MAN!', 'BHAAG KAHAN RAHE HO?'];

  class Game {
    constructor() {
      // ---------- renderer / scene ----------
      const r = (this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
      this.touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.touch ? 1.5 : 1.75));
      r.setSize(window.innerWidth, window.innerHeight);
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFShadowMap;
      $('stage').appendChild(r.domElement);
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 420);
      this.scene.add(new T.HemisphereLight(0xd6ecff, 0x9a7b55, 1.35));
      const sun = (this.sun = new T.DirectionalLight(0xfff0d6, 2.5));
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 22, bottom: -22, near: 1, far: 80 });
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      this.scene.add(sun, sun.target);

      // ---------- world & actors ----------
      this.world = new PM.World(this.scene);
      this.spawner = new PM.Spawner(this.scene);
      this.boy = PM.buildPoopMan();
      this.guard = PM.buildGuard();
      this.scene.add(this.boy.root, this.guard.root);
      this.boy.butt = new T.Object3D(); this.boy.butt.position.set(0, -0.06, -0.2); this.boy.j.pelvis.add(this.boy.butt);
      this.guard.headTop = new T.Object3D(); this.guard.headTop.position.set(0, 0.5, 0); this.guard.j.head.add(this.guard.headTop);
      this.boy.headTop = new T.Object3D(); this.boy.headTop.position.set(0, 0.42, 0); this.boy.j.head.add(this.boy.headTop);
      this.puffs = new PM.SpritePool(this.scene, PM.puffTex, 150);
      this.stars = new PM.SpritePool(this.scene, PM.starTex, 70, T.AdditiveBlending);
      this.drops = new PM.Droplets(this.scene, 200);
      this.splats = new PM.Splats(this.scene, 100);
      this.flies = PM.makeFlies(); this.scene.add(this.flies);
      this.dazed = [0, 1, 2].map(() => { const s = new T.Sprite(new T.SpriteMaterial({ map: PM.starTex, color: 0xffd54a, transparent: true, depthWrite: false })); s.scale.setScalar(0.22); s.visible = false; this.scene.add(s); return s; });
      this.tmp = new T.Vector3(); this.tmp2 = new T.Vector3();
      this.camPos = new T.Vector3(); this.camLook = new T.Vector3();

      this.best = +(localStorage.getItem('pm-best') || 0);
      this.totalPoop = +(localStorage.getItem('pm-total') || 0);
      this.setupInput();
      this.setupUI();
      this.toMenu();
      this.warmup();
      window.addEventListener('resize', () => this.resize());
      document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'run') this.pause(true); });
      window.addEventListener('blur', () => { if (this.state === 'run') this.pause(true); });
      this.last = performance.now();
      this.renderer.setAnimationLoop((t) => this.frame(t));
    }

    get canCollect() { return this.state === 'run'; }

    /** Compile every shader and upload every texture up front, so the run never stutters. */
    warmup() {
      const sp = this.spawner;
      for (const t of Object.keys(PM.POWERS)) sp.addBer(1, -40, 0, t);
      for (const k of ['ramp', 'hurdle', 'over', 'lights']) sp._get(k, { ramp: PM.makeRamp, hurdle: PM.makeHurdle, over: PM.makeOverhead, lights: PM.makeHeadlights }[k]);
      for (let i = 0; i < PM.schemeCount; i++) { const car = sp._get('car', PM.makeCar); car.userData.setScheme(i, true); }
      this.puffs.emit(this.tmp.set(0, -50, 0), this.tmp2.set(0, 0, 0), { life: 0.01 });
      this.stars.emit(this.tmp.set(0, -50, 0), this.tmp2.set(0, 0, 0), { life: 0.01 });
      this.flies.visible = true; this.dazed.forEach((s) => (s.visible = true));
      this.guard.cap.visible = true; this.guard.stick.visible = true;
      const seen = new Set();
      this.scene.traverse((o) => {
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) if (m.map && !seen.has(m.map)) { seen.add(m.map); this.renderer.initTexture(m.map); }
      });
      if (this.scene.background && this.scene.background.isTexture) this.renderer.initTexture(this.scene.background);
      this.renderer.compile(this.scene, this.camera);
      this.resetRun();
    }

    resize() {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    // =========================================================== states
    resetRun() {
      this.player = { lane: 1, prevLane: 1, x: -0.36, y: 0, z: 0, vy: 0, grounded: true, slide: 0, slideQueued: false, height: 1.8,
        lastGround: 0, flying: false, invuln: 0, stumble: 0, coyote: 0, splatAcc: 0, airT: 0 };
      this.power = { fly: 0, magnet: 0, jump: 0, double: 0 };
      this.score = 0; this.poops = 0; this.dist = 0; this.runTime = 0; this.speed = 0; this.streak = 0; this.lastPlop = 0;
      this.guardS = { gap: 0, target: 0, mode: 'start', timer: 0, x: 0.36, y: 0, z: 0, whistle: 0, turn: 0 };
      this.shake = 0; this.stateT = 0;
      clearTimeout(this.sayT); clearTimeout(this.sayT2); $('bubble').classList.remove('show');
      clearTimeout(this.whistleT); clearTimeout(this.chaseT);
      this.world.reset(0);
      this.spawner.reset(0);
      this.puffs.clear(); this.stars.clear(); this.drops.clear(); this.splats.clear();
      this.flies.visible = false;
      this.dazed.forEach((s) => (s.visible = false));
      this.boy.root.position.set(-0.36, 0, 0); this.boy.root.rotation.set(0, 0, 0); this.boy.root.visible = true;
      this.guard.root.position.set(0.36, 0, 0); this.guard.root.rotation.set(0, 0, 0); this.guard.root.visible = true;
      this.guard.cap.visible = false; this.guard.stick.visible = false;
      this.camY = 0;
      this.spawner.fill(0, BASE_SPEED, 0, false);
      A.fartEngine(false);
    }
    toMenu() {
      this.state = 'menu';
      $('startBanner').classList.remove('show');
      this.resetRun();
      this.ui('menu');
      $('best').textContent = Math.floor(this.best).toLocaleString();
      $('total').textContent = this.totalPoop.toLocaleString();
      if (A.ctx) A.setMusicLevel(1);
    }
    start() {
      A.unlock(); A.startMusic(); A.setMusicLevel(1); A.click();
      if (this.touch && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }
      if (this.state !== 'menu') this.resetRun();
      this.state = 'run'; this.stateT = 0;
      this.ui('hud');
      $('poops').textContent = '0'; $('score').textContent = '000000';
      this.guard.cap.visible = true; this.guard.cap.scale.setScalar(0.01);
      this.guard.stick.visible = true;
      this.guardS.whistle = 1.4;
      // every run opens with the line "Munawwar on the chase!"
      const sb = $('startBanner');
      sb.classList.remove('show'); void sb.offsetWidth; sb.classList.add('show');
      clearTimeout(this.startBannerT); this.startBannerT = setTimeout(() => sb.classList.remove('show'), 2600);
      A.chaseVoice(); // spoken straight from the tap so phones allow it
      clearTimeout(this.whistleT); this.whistleT = setTimeout(() => { if (this.state === 'run') { A.whistle(true); this.say('RUK JA, POOP MAN!', 2.2); } }, 2300);
      $('hint').classList.add('show');
      clearTimeout(this.hintTimer); this.hintTimer = setTimeout(() => $('hint').classList.remove('show'), 4800);
    }
    pause(on) {
      if (on && this.state === 'run') { this.state = 'paused'; this.ui('pause'); A.fartEngine(false); A.setMusicLevel(0.35); }
      else if (!on && this.state === 'paused') { this.state = 'run'; this.ui('hud'); A.unlock(); A.setMusicLevel(1); if (this.player.flying) A.fartEngine(true); this.last = performance.now(); }
    }
    caught(reason) {
      if (this.state !== 'run') return;
      this.state = 'caught'; this.stateT = 0;
      this.caughtReason = reason;
      A.fartEngine(false); this.spawner.stopSky();
      const p = this.player;
      p.flying = false; p.slide = 0;
      if (reason === 'crash') { A.crash(); this.shake = 0.6; } else { A.bonk(); this.shake = 0.3; }
      setTimeout(() => A.whistle(true), 350);
      // make sure the camera has room in front for the final shot
      let room = 0;
      for (const o of this.spawner.obstacles) {
        if (Math.abs(o.x - p.x) > 1.4 || o.zb > p.z + 0.5) continue;
        if (o.type === 'train' || o.type === 'ramp') { if (p.y < C.ROOF - STEP || o.type === 'ramp') room = Math.max(room, 3.9 - (p.z - o.zf)); }
        else if (o.zf < p.z + 0.5 && p.z - o.zf < 3.9) room = Math.max(room, 3.9 - (p.z - o.zf));
      }
      this.knock = { from: p.z, to: p.z + Math.max(reason === 'crash' ? 1.2 : 0, room) };
      const g = this.guardS;
      g.mode = 'catch'; this.guard.root.visible = true; this.guard.cap.visible = true; this.guard.cap.scale.setScalar(1);
      if (g.gap > 14) g.gap = 14;
      this.say(PM.pick(['PAKAR LIYA!', 'AB KAHAN JAOGE?', 'CHALO GHAR!']), 3, 0.9);
      // persist stats
      this.totalPoop += this.poops;
      localStorage.setItem('pm-total', this.totalPoop);
      this.newBest = this.score > this.best;
      if (this.newBest) { this.best = Math.floor(this.score); localStorage.setItem('pm-best', this.best); }
    }
    showOver() {
      this.state = 'over';
      this.ui('over');
      $('ovScore').textContent = Math.floor(this.score).toLocaleString();
      $('ovPoops').textContent = this.poops.toLocaleString();
      $('ovDist').textContent = Math.floor(this.dist).toLocaleString() + ' m';
      $('ovBest').textContent = Math.floor(this.best).toLocaleString();
      $('newBest').style.display = this.newBest ? 'block' : 'none';
      $('ovReason').textContent = this.caughtReason === 'crash' ? 'Poop Man ran into trouble... and Munawwar got him!' : 'Stumbled twice — Munawwar caught up!';
      A.setMusicLevel(0.55);
    }

    // =========================================================== input
    setupInput() {
      window.addEventListener('keydown', (e) => {
        const k = e.code;
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) e.preventDefault();
        if (e.repeat) return;
        if (this.state === 'menu') { if (k === 'Space' || k === 'Enter' || k === 'ArrowUp') this.start(); return; }
        if (this.state === 'over') { if (k === 'Space' || k === 'Enter') this.start(); return; }
        if (k === 'Escape' || k === 'KeyP') { this.pause(this.state === 'run'); return; }
        if (this.state !== 'run') return;
        if (k === 'ArrowLeft' || k === 'KeyA') this.act('left');
        else if (k === 'ArrowRight' || k === 'KeyD') this.act('right');
        else if (k === 'ArrowUp' || k === 'KeyW' || k === 'Space') this.act('jump');
        else if (k === 'ArrowDown' || k === 'KeyS') this.act('slide');
      });
      const el = $('stage');
      let sx = 0, sy = 0, used = false, tracking = false;
      const down = (x, y) => { sx = x; sy = y; used = false; tracking = true; };
      const move = (x, y) => {
        if (!tracking || used || this.state !== 'run') return;
        const dx = x - sx, dy = y - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
        used = true;
        if (Math.abs(dx) > Math.abs(dy)) this.act(dx > 0 ? 'right' : 'left');
        else this.act(dy > 0 ? 'slide' : 'jump');
      };
      el.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; down(t.clientX, t.clientY); }, { passive: true });
      el.addEventListener('touchmove', (e) => { const t = e.changedTouches[0]; move(t.clientX, t.clientY); e.preventDefault(); }, { passive: false });
      el.addEventListener('touchend', () => (tracking = false));
      el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') down(e.clientX, e.clientY); });
      el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && e.buttons) move(e.clientX, e.clientY); });
      el.addEventListener('pointerup', () => (tracking = false));
    }
    act(a) {
      const p = this.player;
      if (a === 'left' || a === 'right') {
        const nl = PM.clamp(p.lane + (a === 'left' ? -1 : 1), 0, 2);
        if (nl === p.lane) { A.bonk(); this.shake = Math.max(this.shake, 0.12); return; }
        p.prevLane = p.lane; p.lane = nl;
        A.jump();
      } else if (a === 'jump') {
        if (p.flying) return;
        if (p.grounded || p.coyote > 0) {
          const toot = this.power.jump > 0;
          p.vy = toot ? TOOT_V : JUMP_V; p.grounded = false; p.coyote = 0; p.slide = 0; p.slideQueued = false; p.airT = 0;
          if (toot) { A.toot(1.2); this.fartBurst(14, 1.3); } else A.jump();
        }
      } else if (a === 'slide') {
        if (p.flying) return;
        if (p.grounded) this.startSlide();
        else { p.vy = Math.min(p.vy, -26); p.slideQueued = true; }
      }
    }
    startSlide() {
      const p = this.player;
      p.slide = SLIDE_T; p.slideQueued = false; p.splatAcc = 0;
      A.splash();
      const y = this.surfaceY();
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * Math.PI * 2, s = PM.rand(1.5, 4.5);
        this.drops.emit(p.x + Math.cos(a) * 0.3, y + 0.2, p.z + Math.sin(a) * 0.3, Math.cos(a) * s, PM.rand(3.5, 8), -this.speed * 0.8 + Math.sin(a) * s, PM.rand(0.05, 0.12));
      }
      if (y !== null) this.splats.add(p.x, y, p.z + 0.2, PM.rand(1.6, 2.0));
    }
    surfaceY() {
      const p = this.player, g = this.spawner.groundAt(p.x, p.z);
      if (Math.abs(p.y - g) > 0.15) return null;
      if (g === 0) return 0.15;
      if (g >= C.ROOF - 0.01) return C.ROOF + 0.02;
      return null; // on a ramp slope
    }

    // =========================================================== power-ups
    onPoop(s) {
      const mult = this.power.double > 0 ? 2 : 1;
      this.poops++; this.score += 5 * mult;
      const now = this.runTime;
      this.streak = now - this.lastPlop < 0.55 ? this.streak + 1 : 0;
      this.lastPlop = now;
      A.plop(this.streak % 12);
      for (let i = 0; i < 2; i++) this.stars.emit(this.tmp.set(s.x, s.y, s.z), this.tmp2.set(PM.rand(-2, 2), PM.rand(1, 3), -this.speed * 0.7), { life: 0.35, s0: 0.35, s1: 0.1, alpha: 1, color: 0xffd166, drag: 3 });
      $('poops').textContent = this.poops;
      $('poopPill').classList.remove('pop'); void $('poopPill').offsetWidth; $('poopPill').classList.add('pop');
    }
    onBer(b) {
      const P = PM.POWERS[b.type];
      A.gulp(); A.powerUp();
      setTimeout(() => A.berVoice(), 220);
      const col = new T.Color(P.color);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        this.stars.emit(this.tmp.set(b.x, b.y, b.z), this.tmp2.set(Math.cos(a) * 5, PM.rand(1, 6), Math.sin(a) * 5 - this.speed * 0.8), { life: 0.7, s0: 0.5, s1: 0.15, alpha: 1, color: col, drag: 2.5 });
      }
      this.banner(P);
      this.startPower(b.type);
    }
    startPower(type) {
      const P = PM.POWERS[type];
      this.power[type] = P.dur;
      if (type === 'fly' && !this.player.flying) {
        const p = this.player;
        p.flying = true; p.slide = 0; p.grounded = false; p.vy = 0;
        this.spawner.startSky(p.z);
        A.fartEngine(true); A.toot(1.5);
        this.fartBurst(24, 1.6);
        this.guardS.mode = 'leave';
      }
      if (type === 'magnet') this.flies.visible = true;
    }
    endPower(type) {
      this.power[type] = 0;
      A.powerDown();
      if (type === 'fly') {
        const p = this.player;
        p.flying = false; p.vy = 2; p.grounded = false; p.invuln = 1.8;
        this.spawner.stopSky(); A.fartEngine(false); A.toot(0.7);
      }
      if (type === 'magnet') this.flies.visible = false;
    }
    fartBurst(n, size) {
      const p = this.player;
      this.boy.butt.getWorldPosition(this.tmp);
      for (let i = 0; i < n; i++) {
        this.puffs.emit(this.tmp, this.tmp2.set(PM.rand(-3, 3), PM.rand(-4, 1), PM.rand(-2, 4) - this.speed * 0.2),
          { life: PM.rand(0.7, 1.2), s0: 0.3 * size, s1: PM.rand(1.4, 2.4) * size, alpha: 0.8, color: PM.pick([0xa8d64f, 0xc6e27a, 0x8fbf3f, 0xd8e8a0]), drag: 3, grav: 0.6 });
      }
    }

    // =========================================================== physics
    update(dt) {
      const p = this.player, g = this.guardS;
      this.stateT += dt;
      if (this.state === 'run') {
        this.runTime += dt;
        const intro = PM.clamp(this.stateT / 0.9, 0, 1);
        const target = (BASE_SPEED + (MAX_SPEED - BASE_SPEED) * (1 - Math.exp(-this.runTime / 160))) * (p.stumble > 0 ? 0.72 : 1);
        this.speed = intro < 1 ? target * PM.smooth(intro) : PM.damp(this.speed, target, 3, dt);
        for (const k in this.power) if (this.power[k] > 0) { this.power[k] -= dt; if (this.power[k] <= 0) this.endPower(k); }
        p.invuln = Math.max(0, p.invuln - dt);
        p.stumble = Math.max(0, p.stumble - dt);
        const steps = Math.max(1, Math.ceil((this.speed * dt) / 0.25)), h = dt / steps;
        for (let i = 0; i < steps && this.state === 'run'; i++) this.step(h);
        this.dist += this.speed * dt;
        this.score += this.speed * dt * 0.5 * (this.power.double > 0 ? 2 : 1);
        this.spawner.fill(p.z, this.speed, this.dist, p.flying);
        if (p.flying) this.spawner.fillSky(p.z, this.speed, this.power.fly);
        this.updateGuard(dt);
      } else if (this.state === 'caught') {
        this.speed = PM.damp(this.speed, 0, 9, dt);
        const k = PM.smooth(this.stateT / 0.45);
        p.z = PM.lerp(this.knock.from, this.knock.to, k);
        if (!p.grounded || p.y > 0) {
          const gnd = this.spawner.groundAt(p.x, p.z);
          p.vy -= GRAV * dt; p.y = Math.max(gnd, p.y + p.vy * dt);
          if (p.y <= gnd) { p.vy = 0; p.grounded = true; }
        }
        p.x = PM.damp(p.x, PM.laneX(p.lane), 10, dt);
        this.updateGuard(dt);
        if (this.stateT > 2.6) this.showOver();
      }
      this.spawner.update(dt, this);
      this.world.update(dt, p.z, this.state === 'run' || this.state === 'caught');
    }

    step(h) {
      const p = this.player, sp = this.spawner;
      const prevX = p.x;
      p.z -= this.speed * h;
      p.x = PM.damp(p.x, PM.laneX(p.lane), 15, h);
      p.slide = Math.max(0, p.slide - h);
      p.coyote = Math.max(0, p.coyote - h);
      p.height = p.slide > 0 ? 0.9 : 1.8;
      const gnd = sp.groundAt(p.x, p.z);
      if (p.flying) {
        p.y = PM.damp(p.y, C.FLY_H, 3.2, h);
        p.vy = 0;
      } else {
        if (p.grounded) {
          if (gnd < p.y - 0.06) { p.grounded = false; p.vy = 0; p.coyote = 0.1; }
          else if (gnd <= p.y + STEP) p.y = gnd;
        }
        if (!p.grounded) {
          p.vy -= GRAV * h; p.y += p.vy * h; p.airT += h;
          if (p.vy <= 0 && p.y <= gnd && p.y > gnd - STEP - 0.4) {
            p.y = gnd; p.grounded = true;
            if (p.airT > 0.35) { A.land(); if (this.power.jump > 0) this.fartBurst(6, 0.8); }
            p.airT = 0;
            if (p.slideQueued) this.startSlide();
          }
        }
        if (p.grounded) p.lastGround = p.y;
      }
      this.collide(prevX);
      if (p.slide > 0 && p.grounded) {
        p.splatAcc += this.speed * h;
        if (p.splatAcc > 0.55) {
          p.splatAcc = 0;
          const y = this.surfaceY();
          if (y !== null) this.splats.add(p.x + PM.rand(-0.15, 0.15), y, p.z + 0.35, PM.rand(0.75, 1.15));
        }
      }
    }

    collide(prevX) {
      const p = this.player;
      if (p.flying) return;
      for (const o of this.spawner.obstacles) {
        if (o.zb > p.z + 0.3 || o.zf < p.z - 0.3) continue;
        const half = o.type === 'train' || o.type === 'ramp' ? HALF : HALF - 0.2; // a little forgiving on barriers
        if (Math.abs(p.x - o.x) >= half) continue;
        let blocked = false, top = 0;
        if (o.type === 'train') { top = C.ROOF; blocked = p.y < C.ROOF - STEP; }
        else if (o.type === 'ramp') { top = (C.ROOF * PM.clamp(o.zf - p.z, 0, C.RAMP)) / C.RAMP; blocked = p.y < top - STEP; }
        else if (o.type === 'hurdle') blocked = p.y < C.HURDLE_H - 0.12;
        else if (o.type === 'over') blocked = p.y + p.height > C.OVER_BOT && p.y < C.OVER_TOP;
        if (!blocked) continue;
        if (p.invuln > 0) {
          if (o.type === 'train' || o.type === 'ramp') { p.y = top; p.vy = 0; p.grounded = true; }
          continue;
        }
        const fromSide = Math.abs(prevX - o.x) >= half - 0.02;
        if (fromSide) this.stumble(prevX);
        else this.caught('crash');
        return;
      }
    }
    stumble(prevX) {
      const p = this.player, g = this.guardS;
      p.lane = p.prevLane; p.x = prevX;
      A.bonk(); this.shake = 0.35;
      if (p.stumble > 0) return; // already stumbling from this bump
      if (g.mode === 'chase' && g.gap < 6) { this.caught('stumble'); return; }
      p.stumble = 0.55;
      g.mode = 'chase'; g.timer = 7; g.whistle = 1.1;
      if (g.gap > 10) g.gap = 10;
      this.guard.root.visible = true;
      A.whistle(false);
      this.say(PM.pick(GUARD_LINES), 1.8);
    }

    updateGuard(dt) {
      const g = this.guardS, p = this.player, rig = this.guard;
      g.whistle = Math.max(0, g.whistle - dt);
      if (this.state === 'run') {
        if (g.mode === 'start') { g.target = 3.2; if (this.stateT > 3.8) g.mode = 'leave'; }
        else if (g.mode === 'chase') { g.target = 3.0; g.timer -= dt; if (g.timer <= 0) g.mode = 'leave'; }
        if (g.mode === 'leave') { g.target = 34; if (g.gap > 30) { g.mode = 'away'; rig.root.visible = false; } }
        if (p.flying && g.mode !== 'away') g.mode = 'leave';
        const delay = this.stateT < 0.45 && g.mode === 'start';
        g.gap = delay ? g.gap + this.speed * dt : PM.damp(g.gap, g.target, g.mode === 'leave' ? 0.6 : 2.2, dt);
        g.z = p.z + g.gap;
        const side = p.lane === 2 ? -0.85 : 0.85;
        g.x = PM.damp(g.x, p.x + side, 5, dt);
        g.y = PM.damp(g.y, p.flying ? 0 : p.lastGround, 6, dt);
        g.turn = PM.damp(g.turn, this.stateT > 0.3 ? Math.PI : 0, 9, dt);
      } else if (this.state === 'caught') {
        g.gap = PM.damp(g.gap, 0, 3.2, dt);
        g.z = p.z + g.gap;
        g.x = PM.damp(g.x, p.x - 0.72, 6, dt);
        g.y = PM.damp(g.y, p.y, 8, dt);
        g.turn = Math.PI;
      }
      rig.root.position.set(g.x, g.y, g.z);
      rig.root.rotation.y = g.turn;
      if (rig.cap.scale.x < 1) rig.cap.scale.setScalar(Math.min(1, rig.cap.scale.x + dt * 4));
    }

    // =========================================================== animation & effects
    animate(dt) {
      const p = this.player, boy = this.boy, P = PM.newPose(), Pg = PM.newPose(), t = performance.now() / 1000;
      boy.phase = (boy.phase || 0) + dt * Math.PI * 2 * (1.45 + this.speed * 0.05);
      let k = 18;
      if (this.state === 'menu') { PM.poses.photoBoy(P, t); PM.poses.photoGuard(Pg, t); k = 6; }
      else if (this.state === 'run' || this.state === 'paused') {
        if (p.flying) PM.poses.fly(P, t);
        else if (p.slide > 0) { PM.poses.slide(P, t); k = 24; }
        else if (!p.grounded) { if (this.power.jump > 0) PM.poses.tootJump(P, p.vy, t); else PM.poses.jump(P, p.vy, t); k = 16; }
        else if (p.stumble > 0) PM.poses.stumble(P, 0.55 - p.stumble, boy.phase);
        else { PM.poses.run(P, boy.phase, PM.clamp(this.speed / 16, 0.3, 1.1)); k = 24; }
        if (this.guardS.whistle > 0) PM.poses.guardWhistle(Pg, boy.phase * 0.95, t); else PM.poses.guardRun(Pg, boy.phase * 0.95, 0.9, t);
      } else {
        const st = this.stateT;
        if (st < 0.9) PM.poses.crash(P, st); else PM.poses.photoBoy(P, t);
        if (this.guardS.gap > 0.6) PM.poses.guardRun(Pg, boy.phase, 0.9, t); else { PM.poses.photoGuard(Pg, t); this.guard.stick.visible = false; }
        k = st < 0.9 ? 14 : 7;
      }
      if (this.state !== 'paused') { PM.applyPose(boy, P, k, dt); PM.applyPose(this.guard, Pg, this.state === 'menu' ? 6 : 16, dt); }

      // place the boy
      if (this.state !== 'menu') {
        const turn = this.state === 'run' ? PM.clamp(this.stateT / 0.3, 0, 1) : 1;
        boy.root.position.set(p.x, p.y, p.z);
        boy.root.rotation.y = Math.PI * PM.smooth(turn);
        boy.root.rotation.z = this.state === 'run' ? (PM.laneX(p.lane) - p.x) * 0.1 : 0;
        boy.root.visible = !(p.invuln > 0 && !p.flying && Math.floor(p.invuln * 12) % 2 === 0);
      }
      // continuous effects
      if (this.state === 'run') {
        if (p.flying) {
          boy.butt.getWorldPosition(this.tmp);
          const n = Math.floor(dt * 45 + Math.random());
          for (let i = 0; i < n; i++) this.puffs.emit(this.tmp, this.tmp2.set(PM.rand(-1.2, 1.2), PM.rand(-2.5, 0), PM.rand(2, 5)),
            { life: PM.rand(0.8, 1.2), s0: 0.35, s1: PM.rand(1.6, 2.6), alpha: 0.75, color: PM.pick([0xa8d64f, 0xc6e27a, 0x8fbf3f, 0xd8e8a0]), drag: 2, grav: 0.4 });
        }
        if (p.slide > 0 && p.grounded && Math.random() < 0.8) {
          const y = p.y + 0.15;
          this.drops.emit(p.x + PM.rand(-0.35, 0.35), y, p.z - 0.4, PM.rand(-2, 2), PM.rand(2, 4.5), -this.speed * 0.9, PM.rand(0.04, 0.08));
        }
        if (this.power.magnet > 0) {
          const t2 = t * 6;
          this.flies.position.set(p.x, p.y + 1.25, p.z);
          this.flies.children.forEach((f, i) => {
            const a = t2 + (i * Math.PI) / 2, r = 0.7 + Math.sin(t2 * 0.7 + i) * 0.15;
            f.position.set(Math.cos(a) * r, Math.sin(t2 * 1.3 + i * 2) * 0.35, Math.sin(a) * r);
            f.rotation.y = -a;
            f.children.forEach((w) => { if (w.userData.s) w.rotation.z = w.userData.s * Math.sin(t * 90) * 0.8; });
          });
          if (Math.random() < dt * 6) this.puffs.emit(this.tmp.set(p.x + PM.rand(-0.5, 0.5), p.y + PM.rand(0.4, 1.6), p.z + 0.3), this.tmp2.set(0, 1.2, -this.speed * 0.85), { life: 0.9, s0: 0.25, s1: 0.8, alpha: 0.35, color: 0x9ccf4a, drag: 1 });
        }
        if (this.power.double > 0 && Math.random() < dt * 8) {
          this.stars.emit(this.tmp.set(p.x + PM.rand(-0.5, 0.5), p.y + PM.rand(0.2, 1.8), p.z), this.tmp2.set(0, 1, -this.speed * 0.9), { life: 0.5, s0: 0.25, s1: 0.05, alpha: 1, color: 0xffc400, drag: 1 });
        }
      }
      // dazed stars after a crash
      const showDazed = this.state === 'caught' || this.state === 'over';
      this.boy.headTop.getWorldPosition(this.tmp);
      this.dazed.forEach((s, i) => {
        s.visible = showDazed && this.stateT < 99;
        const a = t * 4 + (i * Math.PI * 2) / 3;
        s.position.set(this.tmp.x + Math.cos(a) * 0.32, this.tmp.y + 0.05 + Math.sin(t * 6 + i) * 0.04, this.tmp.z + Math.sin(a) * 0.32);
      });
      this.puffs.update(dt); this.stars.update(dt); this.drops.update(dt); this.splats.update(dt, p.z);
    }

    // =========================================================== camera
    updateCamera(dt) {
      const p = this.player, cam = this.camera, t = performance.now() / 1000;
      const sway = Math.sin(t * 0.3) * 0.1, menuPos = this.tmp, menuLook = this.tmp2;
      if (cam.aspect > 1.15) { // landscape: menu on the left, the two characters on the right
        const dist = 3.7, off = -dist * Math.tan((25 * Math.PI) / 180) * cam.aspect * 0.4;
        menuPos.set(off + sway, 1.68, dist); menuLook.set(off, 1.42, 0);
      } else { menuPos.set(sway, 1.5, 5.4); menuLook.set(0, 1.5, 0); }
      this.camY = PM.damp(this.camY, p.flying ? p.y - 1.2 : p.lastGround, p.flying ? 3 : 5, dt);
      // tall portrait phones: pull the camera back/up and follow the lanes less so all 3 lanes stay in view
      const pk = PM.clamp((1 - cam.aspect) / 0.55, 0, 1);
      const chasePos = new T.Vector3(p.x * (0.82 - 0.35 * pk), this.camY + 4.3 + 1.6 * pk, p.z + 7.4 + 2.6 * pk);
      const chaseLook = new T.Vector3(p.x * (0.9 - 0.3 * pk), this.camY + 1.5 - 0.2 * pk, p.z - 9);
      this.portraitFov = 13 * pk;
      if (this.state === 'menu') { this.camPos.copy(menuPos); this.camLook.copy(menuLook); }
      else if (this.state === 'run' || this.state === 'paused') {
        const k = PM.smooth(this.stateT / 1.3);
        this.camPos.lerpVectors(menuPos, chasePos, k);
        this.camLook.lerpVectors(menuLook, chaseLook, k);
      } else {
        const k = PM.smooth((this.stateT - 0.5) / 1.4);
        const cx = p.x - 0.36;
        const front = new T.Vector3(cx + 0.1, p.y + 1.75, p.z - 2.95), frontLook = new T.Vector3(cx, p.y + 1.35, p.z);
        this.camPos.lerpVectors(chasePos, front, k);
        this.camLook.lerpVectors(chaseLook, frontLook, k);
      }
      this.shake = Math.max(0, this.shake - dt * 1.6);
      const s = this.shake * this.shake;
      cam.position.set(this.camPos.x + (Math.random() - 0.5) * s, this.camPos.y + (Math.random() - 0.5) * s, this.camPos.z);
      cam.lookAt(this.camLook);
      const fov = (this.state === 'run' ? 60 + (this.speed - BASE_SPEED) * 0.32 + (p.flying ? 4 : 0) : this.state === 'menu' ? 50 : 56) + (this.state === 'menu' ? 0 : this.portraitFov || 0);
      if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = PM.damp(cam.fov, fov, 3, dt); cam.updateProjectionMatrix(); }
      // shadow-casting sun follows the action
      this.sun.position.set(p.x - 10, p.y + 24, p.z + 12);
      this.sun.target.position.set(p.x, p.y, p.z - 10);
    }

    // =========================================================== HUD / UI
    setupUI() {
      $('play').addEventListener('click', () => this.start());
      $('again').addEventListener('click', () => this.start());
      $('toMenu').addEventListener('click', () => { A.click(); this.toMenu(); });
      $('pauseBtn').addEventListener('click', () => { A.click(); this.pause(true); });
      $('resume').addEventListener('click', () => this.pause(false));
      $('quit').addEventListener('click', () => { A.fartEngine(false); this.toMenu(); });
      document.querySelectorAll('[data-opt]').forEach((b) => {
        const key = b.dataset.opt;
        const sync = () => b.classList.toggle('off', !A.opts[key]);
        sync();
        b.addEventListener('click', () => { A.unlock(); A.setOpt(key, !A.opts[key]); if (key === 'music' && A.opts.music) A.startMusic(); sync(); A.click(); });
      });
      // first interaction anywhere unlocks audio and starts the music on the title screen
      const unlock = () => { A.unlock(); A.startMusic(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
      window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
      this.powerRows = {};
      for (const k in PM.POWERS) {
        const P = PM.POWERS[k], row = document.createElement('div');
        row.className = 'pw'; row.style.setProperty('--c', P.color);
        row.innerHTML = `<span class="ic">${P.icon === '✖2' ? 'x2' : P.icon}</span><span class="nm">${P.name}</span><span class="bar"><i></i></span>`;
        $('powers').appendChild(row);
        this.powerRows[k] = row;
      }
    }
    ui(mode) {
      document.body.dataset.mode = mode;
    }
    banner(P) {
      const b = $('banner');
      $('bannerSub').textContent = `${P.icon === '✖2' ? 'x2' : P.icon}  ${P.name}!`;
      $('bannerSub').style.color = P.color;
      b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
      clearTimeout(this.bannerT); this.bannerT = setTimeout(() => b.classList.remove('show'), 2700);
    }
    say(text, secs, delay = 0) {
      clearTimeout(this.sayT); clearTimeout(this.sayT2);
      this.sayT2 = setTimeout(() => {
        const el = $('bubble'); el.textContent = text; el.classList.add('show');
        this.sayT = setTimeout(() => el.classList.remove('show'), secs * 1000);
      }, delay * 1000);
    }
    updateHUD() {
      if (this.state === 'run' || this.state === 'caught') {
        $('score').textContent = String(Math.floor(this.score)).padStart(6, '0');
        $('mult').classList.toggle('on', this.power.double > 0);
        for (const k in this.powerRows) {
          const on = this.power[k] > 0, row = this.powerRows[k];
          row.classList.toggle('on', on);
          if (on) { row.querySelector('i').style.width = (100 * this.power[k]) / PM.POWERS[k].dur + '%'; row.classList.toggle('ending', this.power[k] < 2); }
        }
      }
      // speech bubble follows the guard's head
      const el = $('bubble');
      if (el.classList.contains('show')) {
        this.guard.headTop.getWorldPosition(this.tmp).project(this.camera);
        const vis = this.guard.root.visible && this.tmp.z < 1;
        el.style.opacity = vis ? '' : '0';
        el.style.transform = `translate(${(this.tmp.x * 0.5 + 0.5) * window.innerWidth}px, ${(-this.tmp.y * 0.5 + 0.5) * window.innerHeight}px) translate(-50%, -100%)`;
      }
    }

    // =========================================================== loop
    frame(now) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.state !== 'paused') this.update(dt);
      this.animate(this.state === 'paused' ? 0 : dt);
      this.updateCamera(dt);
      this.updateHUD();
      this.renderer.render(this.scene, this.camera);
    }
  }

  PM.Game = Game;
})();
