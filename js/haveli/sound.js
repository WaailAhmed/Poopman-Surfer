/* Munawwar's Haveli — all sound is synthesised here: horror drones, a music box, chase music, heartbeat,
   positional footsteps / creaks / doors, and Munawwar's voice lines (device speech voice + subtitles). */
(function () {
  'use strict';
  const PM = window.PM, H = (PM.haveli = PM.haveli || {});
  const rand = (a, b) => a + Math.random() * (b - a);
  const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);

  class Sound {
    constructor() {
      this.ctx = null; this.vol = +(localStorage.getItem('hv-vol') || 0.9);
      this.chase = 0; this.danger = 0; this.nextEvent = 4; this.beatT = 0; this.hbT = 0;
    }
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = (this.ctx = new AC());
      this.master = c.createGain(); this.master.gain.value = this.vol;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(c.destination);
      // reverb (generated impulse response: a big empty haveli)
      const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      this.verb = c.createConvolver(); this.verb.buffer = ir;
      const vg = c.createGain(); vg.gain.value = 0.55; this.verb.connect(vg); vg.connect(this.master);
      this.bus = (wet) => { const g = c.createGain(), w = c.createGain(); w.gain.value = wet; g.connect(this.master); g.connect(w); w.connect(this.verb); return g; };
      this.music = this.bus(0.6); this.music.gain.value = 0.7;
      this.sfxBus = this.bus(0.25);
      this.amb = this.bus(0.4);
      this.chaseBus = this.bus(0.2); this.chaseBus.gain.value = 0;
      this.voiceBus = this.bus(0.3);
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      this.startAmbience();
      this.loadVoices();
      // iPhones only allow speech first started from a tap
      if (window.speechSynthesis) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* none */ } }
    }
    setVolume(v) { this.vol = v; localStorage.setItem('hv-vol', v); if (this.master) this.master.gain.value = v; }
    get t() { return this.ctx.currentTime; }

    // ------------------------------------------------------------ building blocks
    noise(dur, o = {}) {
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      s.playbackRate.value = o.rate || 1;
      let node = s;
      if (o.type) { const f = c.createBiquadFilter(); f.type = o.type; f.frequency.value = o.f || 1000; f.Q.value = o.q || 1; node.connect(f); node = f; o.filter = f; }
      const g = c.createGain(); g.gain.value = 0; node.connect(g); g.connect(o.out || this.sfxBus);
      const t = o.at || this.t;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + (o.a || 0.005));
      if (o.sus) g.gain.setValueAtTime(o.vol || 0.3, t + dur - o.sus); // hold, then release over the last `sus` seconds
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
      o.gain = g;
      return o;
    }
    tone(freq, dur, o = {}) {
      const c = this.ctx, osc = c.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.value = freq;
      const t = o.at || this.t;
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
      if (o.detune) osc.detune.value = o.detune;
      let node = osc;
      if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = o.q || 0.7; node.connect(f); node = f; }
      const g = c.createGain(); node.connect(g); g.connect(o.out || this.sfxBus);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib; lg.gain.value = o.vibAmt || freq * 0.02; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.1); }
      osc.start(t); osc.stop(t + dur + 0.05);
      return g;
    }
    /** a positional output at world position p (THREE.Vector3 / Object3D) */
    at(p, ref = 1.5, out) {
      const c = this.ctx, pn = c.createPanner();
      pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = ref; pn.maxDistance = 40; pn.rolloffFactor = 1.4;
      const v = p.isObject3D ? p.getWorldPosition(new THREE.Vector3()) : p;
      if (pn.positionX) { pn.positionX.value = v.x; pn.positionY.value = v.y; pn.positionZ.value = v.z; } else pn.setPosition(v.x, v.y, v.z);
      pn.connect(out || this.sfxBus);
      return pn;
    }
    listen(cam) {
      if (!this.ctx) return;
      const L = this.ctx.listener, p = cam.getWorldPosition(new THREE.Vector3()), f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
      if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    }

    // ------------------------------------------------------------ ambience & music
    startAmbience() {
      const c = this.ctx;
      // drone: detuned low saws through a slowly breathing lowpass
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; f.Q.value = 3;
      const dg = c.createGain(); dg.gain.value = 0.09; f.connect(dg); dg.connect(this.amb);
      for (const [fr, ty] of [[55, 'sawtooth'], [55.35, 'sawtooth'], [82.4, 'triangle'], [41.2, 'sine']]) { const o = c.createOscillator(); o.type = ty; o.frequency.value = fr; o.connect(f); o.start(); }
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 90; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      // wind through the broken windows
      const w = c.createBufferSource(); w.buffer = this.noiseBuf; w.loop = true;
      const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 2.5;
      const wg = c.createGain(); wg.gain.value = 0.05; w.connect(wf); wf.connect(wg); wg.connect(this.amb); w.start();
      const wl = c.createOscillator(), wlg = c.createGain(); wl.frequency.value = 0.11; wlg.gain.value = 220; wl.connect(wlg); wlg.connect(wf.frequency); wl.start();
      const wl2 = c.createOscillator(), wlg2 = c.createGain(); wl2.frequency.value = 0.05; wlg2.gain.value = 0.035; wl2.connect(wlg2); wlg2.connect(wg.gain); wl2.start();
      this.droneGain = dg;
    }
    musicBox(at) {
      // an original, slightly wrong lullaby in D minor (with a creeping tritone)
      const mel = [74, 77, 81, 80, 77, 74, 73, 74, 0, 70, 74, 77, 76, 73, 69, 68];
      const t0 = at || this.t, step = 0.36, det = rand(-30, -8);
      mel.forEach((m, i) => { if (!m) return; const t = t0 + i * step + rand(0, 0.03);
        this.tone(NOTE(m), 1.4, { at: t, vol: 0.05, a: 0.003, out: this.music, detune: det - i * 2 });
        this.tone(NOTE(m + 12), 0.5, { at: t, vol: 0.012, a: 0.002, out: this.music }); });
    }
    pad() {
      const roots = [[50, 51, 57], [46, 52, 53], [48, 49, 55, 61], [45, 51, 52]];
      const ch = roots[(Math.random() * roots.length) | 0], t = this.t;
      for (const m of ch) { const g = this.tone(NOTE(m), 7, { type: 'triangle', vol: 0.035, a: 3, out: this.music, vib: 4.5, vibAmt: 1.5 }); }
      this.tone(NOTE(ch[0] - 24), 7, { type: 'sine', vol: 0.08, a: 2.5, out: this.music });
    }
    whisper() {
      const o = this.noise(2.6, { type: 'bandpass', f: 1200, q: 9, vol: 0.05, a: 0.8, out: this.music });
      o.filter.frequency.setValueAtTime(900, this.t); o.filter.frequency.linearRampToValueAtTime(2200, this.t + 1.2); o.filter.frequency.linearRampToValueAtTime(700, this.t + 2.4);
    }
    distantBang() {
      const t = this.t; this.tone(48, 1.2, { vol: 0.25, to: 30, out: this.amb }); this.noise(0.6, { type: 'lowpass', f: 300, vol: 0.18, out: this.amb });
    }
    creak(pos, vol = 0.12) {
      if (!this.ctx) return;
      const out = pos ? this.at(pos, 2) : this.amb, f0 = rand(260, 520), d = rand(0.4, 0.9);
      this.tone(f0, d, { type: 'sawtooth', to: f0 * rand(0.7, 1.4), lp: 1400, q: 6, vol, a: 0.08, out, vib: rand(18, 35), vibAmt: f0 * 0.06 });
    }
    /** called every frame: random horror events, chase music & heartbeat scheduling */
    update(dt, st) {
      if (!this.ctx) return;
      this.nextEvent -= dt;
      if (this.nextEvent <= 0 && !st.cutscene) {
        this.nextEvent = rand(7, 15);
        const r = Math.random();
        if (r < 0.22) this.pad(); else if (r < 0.38) this.musicBox(); else if (r < 0.55) this.creak(null, 0.06); else if (r < 0.7) this.whisper(); else if (r < 0.8) this.distantBang(); else this.pad();
      }
      // chase layer
      const target = st.chase ? 1 : 0; this.chase += (target - this.chase) * Math.min(1, dt * (target ? 3 : 0.5));
      this.chaseBus.gain.value = this.chase * 0.9;
      this.music.gain.value = 0.7 * (1 - this.chase * 0.7);
      if (this.chase > 0.02) {
        this.beatT -= dt;
        while (this.beatT <= 0) {
          const spb = 0.2, t = this.t + 0.05; this.beatT += spb; this.beat = ((this.beat || 0) + 1) % 16;
          const b = this.beat;
          if (b % 4 === 0) { this.tone(58, 0.35, { vol: 0.5, to: 32, out: this.chaseBus, at: t }); this.noise(0.08, { type: 'lowpass', f: 600, vol: 0.12, out: this.chaseBus, at: t }); }
          if (b % 4 === 2) this.tone(52, 0.25, { vol: 0.32, to: 30, out: this.chaseBus, at: t });
          const m = [38, 38, 39, 38, 38, 44, 38, 39][b % 8];
          this.tone(NOTE(m), 0.17, { type: 'sawtooth', vol: b % 2 ? 0.05 : 0.08, lp: 900, out: this.chaseBus, at: t });
          if (b === 0) { this.tone(NOTE(86), 3.2, { vol: 0.03, vib: 11, vibAmt: 30, out: this.chaseBus, at: t, a: 0.6 }); this.tone(NOTE(87), 3.2, { vol: 0.025, vib: 13, vibAmt: 30, out: this.chaseBus, at: t, a: 0.6 }); }
        }
      }
      // heartbeat when he is close (and you are not already being chased)
      this.danger = st.danger || 0;
      if (this.danger > 0.05 && this.chase < 0.5) {
        this.hbT -= dt;
        if (this.hbT <= 0) { this.hbT = 1.25 - this.danger * 0.65; const t = this.t, v = 0.15 + this.danger * 0.35; this.tone(55, 0.18, { vol: v, to: 38, at: t, out: this.sfxBus }); this.tone(50, 0.2, { vol: v * 0.7, to: 35, at: t + 0.16, out: this.sfxBus }); }
      }
    }

    // ------------------------------------------------------------ one-shots (pos = world position / object for 3D sound)
    play(name, pos) {
      if (!this.ctx) return;
      const out = pos ? this.at(pos, 1.6) : this.sfxBus, t = this.t;
      switch (name) {
        case 'step-wood': this.noise(0.09, { type: 'bandpass', f: rand(250, 420), q: 1.4, vol: 0.12, out }); this.tone(rand(70, 90), 0.08, { vol: 0.08, out }); if (Math.random() < 0.12) this.creak(pos || null, 0.05); break;
        case 'step-tile': this.noise(0.05, { type: 'bandpass', f: rand(1800, 2600), q: 2, vol: 0.06, out }); this.tone(rand(90, 110), 0.05, { vol: 0.05, out }); break;
        case 'step-stone': this.noise(0.08, { type: 'bandpass', f: rand(700, 1100), q: 0.8, vol: 0.08, out }); break;
        case 'm-step': this.tone(rand(48, 60), 0.2, { vol: 0.5, to: 35, out }); this.noise(0.07, { type: 'highpass', f: 1200, vol: 0.09, out }); break;
        case 'm-hum': { const base = rand(98, 118); [0, 3, 0, -2, 0].forEach((iv, i) => this.tone(base * Math.pow(2, iv / 12), 0.55, { type: 'triangle', vol: 0.09, a: 0.12, lp: 600, out, at: t + i * 0.5, vib: 5, vibAmt: 2 })); break; }
        case 'm-laugh': { // "heh heh heh": low formant-filtered pulses
          for (let i = 0; i < 4; i++) { const at = t + i * 0.2, f0 = rand(95, 115) * (1 - i * 0.04);
            this.tone(f0, 0.16, { type: 'sawtooth', vol: 0.22, lp: 900, q: 5, at, a: 0.01, out });
            this.noise(0.12, { type: 'bandpass', f: 700, q: 3, vol: 0.06, at, out }); }
          break; }
        case 'm-scrape': { const o = this.noise(0.5, { type: 'bandpass', f: rand(2500, 3800), q: 4, vol: 0.05, a: 0.1, out }); break; }
        case 'doorOpen': this.creak(pos, 0.16); this.noise(0.05, { type: 'highpass', f: 2500, vol: 0.06, out }); break;
        case 'doorClose': this.tone(70, 0.35, { vol: 0.45, to: 45, out }); this.noise(0.15, { type: 'lowpass', f: 500, vol: 0.25, out }); break;
        case 'drawer': { const o = this.noise(0.32, { type: 'bandpass', f: 900, q: 3, vol: 0.14, a: 0.04, out }); o.filter.frequency.linearRampToValueAtTime(1500, t + 0.3); this.tone(120, 0.06, { vol: 0.1, at: t + 0.28, out }); break; }
        case 'cabinet': [311, 523, 811, 1240].forEach((f, i) => this.tone(f, 0.5 - i * 0.08, { vol: 0.05, out })); this.creak(pos, 0.1); break;
        case 'fridge': this.tone(80, 0.3, { vol: 0.3, to: 55, out }); this.tone(120, 1.4, { type: 'sawtooth', vol: 0.02, lp: 300, out, a: 0.2 }); break;
        case 'lid': this.creak(pos, 0.12); this.tone(90, 0.2, { vol: 0.2, at: t + 0.3, out }); break;
        case 'unlock': this.tone(2400, 0.06, { vol: 0.12, out }); this.tone(1800, 0.08, { vol: 0.12, at: t + 0.12, out }); this.noise(0.1, { type: 'highpass', f: 3000, vol: 0.08, at: t + 0.12, out }); break;
        case 'locked': for (let i = 0; i < 3; i++) { this.tone(rand(1500, 2200), 0.05, { vol: 0.08, at: t + i * 0.09, out }); this.noise(0.04, { type: 'highpass', f: 2000, vol: 0.06, at: t + i * 0.09, out }); } break;
        case 'ber': [84, 88, 91, 96].forEach((m, i) => this.tone(NOTE(m), 0.6, { vol: 0.09, at: t + i * 0.07, a: 0.005 })); this.tone(600, 0.08, { vol: 0.1, to: 1400 }); break;
        case 'item': [76, 83].forEach((m, i) => this.tone(NOTE(m), 0.35, { vol: 0.08, at: t + i * 0.08 })); this.noise(0.1, { type: 'highpass', f: 4000, vol: 0.06 }); break;
        case 'jump': this.noise(0.12, { type: 'bandpass', f: 900, q: 0.8, vol: 0.05, out }); break;
        case 'land': this.tone(95, 0.12, { vol: 0.22, to: 55, out }); this.noise(0.1, { type: 'lowpass', f: 600, vol: 0.12, out }); break;
        case 'drop': this.tone(140, 0.18, { vol: 0.3, to: 70, out }); this.noise(0.08, { type: 'bandpass', f: 1500, vol: 0.12, out }); break;
        case 'poop': this.tone(190, 0.25, { vol: 0.35, to: 55, out }); this.noise(0.25, { type: 'lowpass', f: 700, vol: 0.2, at: t + 0.05, out });
          { const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), l = this.ctx.createOscillator(), lg = this.ctx.createGain();
            o.type = 'sawtooth'; o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.6); l.frequency.value = 26; lg.gain.value = 28; l.connect(lg); lg.connect(o.frequency);
            f.type = 'lowpass'; f.frequency.value = 650; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
            o.connect(f); f.connect(g); g.connect(out); o.start(t); l.start(t); o.stop(t + 0.65); l.stop(t + 0.65); }
          break;
        case 'flush': { const o = this.noise(2.2, { type: 'bandpass', f: 1800, q: 0.8, vol: 0.25, a: 0.15, out }); o.filter.frequency.exponentialRampToValueAtTime(300, t + 2.1); break; }
        case 'slip': this.tone(1300, 0.6, { vol: 0.12, to: 260, out }); this.tone(55, 0.5, { vol: 0.6, to: 30, at: t + 0.55, out }); this.noise(0.25, { type: 'lowpass', f: 500, vol: 0.35, at: t + 0.55, out }); break;
        case 'squish': this.noise(0.2, { type: 'lowpass', f: 900, vol: 0.25, out }); this.tone(150, 0.15, { vol: 0.15, to: 80, out }); break;
        case 'swing': { const o = this.noise(0.4, { type: 'bandpass', f: 400, q: 1.5, vol: 0.3, a: 0.15, out }); o.filter.frequency.exponentialRampToValueAtTime(2400, t + 0.3); break; }
        case 'hit': this.tone(62, 0.6, { vol: 0.9, to: 28 }); this.noise(0.25, { type: 'lowpass', f: 1800, vol: 0.7 }); this.noise(0.08, { type: 'highpass', f: 3000, vol: 0.4 }); this.tone(3600, 3.5, { vol: 0.05, a: 0.3, at: t + 0.2 }); break;
        case 'hammer': [520, 880, 1310].forEach((f) => this.tone(f, 0.3, { vol: 0.1, out })); this.noise(0.15, { type: 'bandpass', f: 600, vol: 0.4, out }); break;
        case 'crack': this.noise(0.3, { type: 'bandpass', f: 900, q: 0.7, vol: 0.4, out }); this.tone(80, 0.3, { vol: 0.4, to: 40, out }); break;
        case 'sting': [110, 116.5, 164.8, 233.1, 246.9].forEach((f) => this.tone(f, 1.6, { type: 'sawtooth', vol: 0.06, lp: 1600, a: 0.01, out: this.music }));
          this.tone(2800, 1.6, { vol: 0.04, vib: 14, vibAmt: 90, out: this.music }); this.tone(41, 1.6, { vol: 0.4, to: 30, out: this.music }); break;
        case 'tick': this.noise(0.02, { type: 'highpass', f: 3500, vol: 0.05, out }); this.tone(1900, 0.02, { vol: 0.03, out }); break;
        case 'splash': for (let i = 0; i < 3; i++) { const o = this.noise(0.6, { type: 'lowpass', f: 4000, vol: 0.35, at: t + i * 0.08, out }); o.filter.frequency.exponentialRampToValueAtTime(500, t + i * 0.08 + 0.5); }
          for (let i = 0; i < 10; i++) this.tone(rand(700, 1800), 0.05, { vol: 0.04, at: t + 0.2 + Math.random() * 0.6, to: rand(1800, 3000), out }); break;
        case 'scrub': for (let i = 0; i < 8; i++) this.noise(0.11, { type: 'bandpass', f: rand(2200, 3800), q: 2, vol: 0.2, at: t + i * 0.15, out }); break;
        // ---- the washroom "dhulai" behind the door: running tap, bucket pours, soapy brushing, a rubber duck
        case 'tap-water': { const d = 6.5, o = this.noise(d, { type: 'bandpass', f: 1500, q: 0.7, vol: 0.13, a: 0.4, sus: 0.6, out });
          for (let i = 0; i < d * 7; i++) o.filter.frequency.setTargetAtTime(rand(1000, 2300), t + i / 7, 0.05);
          this.noise(d, { type: 'lowpass', f: 420, vol: 0.1, a: 0.4, sus: 0.6, out });
          for (let i = 0; i < 26; i++) this.tone(rand(500, 1100), 0.05, { vol: 0.03, at: t + Math.random() * d, to: rand(1200, 1900), out }); break; }
        case 'pour': for (let i = 0; i < 7; i++) this.tone(rand(170, 300), 0.1, { vol: 0.13, at: t + i * 0.1, to: rand(360, 520), out });
          { const o = this.noise(1.3, { type: 'lowpass', f: 5000, vol: 0.4, a: 0.03, at: t + 0.72, out }); o.filter.frequency.exponentialRampToValueAtTime(350, t + 2.0); }
          for (let i = 0; i < 12; i++) this.tone(rand(700, 1800), 0.05, { vol: 0.035, at: t + 0.9 + Math.random() * 0.8, to: rand(1800, 3000), out }); break;
        case 'brush': for (let i = 0; i < 4; i++) { const at = t + i * 0.55, o = this.noise(0.6, { type: 'bandpass', f: i % 2 ? 2600 : 1300, q: 1.1, vol: 0.09, a: 0.28, at, out }); o.filter.frequency.linearRampToValueAtTime(i % 2 ? 1300 : 2600, at + 0.55); }
          for (let i = 0; i < 18; i++) this.tone(rand(2500, 4200), 0.03, { vol: 0.02, at: t + Math.random() * 2.2, out }); break; // foam bubbles
        case 'cloth': { const o = this.noise(0.35, { type: 'bandpass', f: 2200, q: 0.9, vol: 0.18, a: 0.04, out }); o.filter.frequency.exponentialRampToValueAtTime(900, t + 0.3); this.tone(120, 0.15, { vol: 0.12, to: 70, out }); break; }
        case 'duck': this.tone(1150, 0.16, { type: 'square', lp: 2600, vol: 0.06, to: 1600, out }); this.tone(1550, 0.2, { type: 'square', lp: 2600, vol: 0.06, to: 980, at: t + 0.2, out }); break;
        case 'clang': [400, 670, 1050, 1620].forEach((f) => this.tone(f, 1.2, { vol: 0.07, out })); break;
        case 'boom': this.tone(40, 2.5, { vol: 0.7, to: 25 }); this.noise(1.2, { type: 'lowpass', f: 200, vol: 0.4 }); break;
        case 'win': [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => this.tone(NOTE(m), 0.8, { type: 'triangle', vol: 0.12, at: t + i * 0.09, out: this.music })); break;
        case 'tv-on': this.noise(0.3, { type: 'highpass', f: 2000, vol: 0.15, out }); break;
      }
    }
    /** looping positional sound (tv static); returns stop() */
    loopNoise(pos, o) {
      if (!this.ctx) return () => {};
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = o.type || 'highpass'; f.frequency.value = o.f || 1500;
      const g = c.createGain(); g.gain.value = o.vol || 0.12; s.connect(f); f.connect(g); g.connect(this.at(pos, o.ref || 1.2)); s.start();
      return () => { g.gain.setTargetAtTime(0, this.t, 0.05); s.stop(this.t + 0.3); };
    }

    // ------------------------------------------------------------ Munawwar's voice
    pickVoice() {
      if (!window.speechSynthesis) return null;
      if (this._voice !== undefined && this._voicesN === speechSynthesis.getVoices().length) return this._voice;
      let best = null, bs = -1e9;
      for (const v of speechSynthesis.getVoices()) {
        const lang = (v.lang || '').replace('_', '-').toLowerCase(), name = v.name || '';
        let s = -100;
        if (lang.startsWith('hi')) s = 10; else if (lang.startsWith('ur')) s = 9; else if (/en-(in|pk)/.test(lang)) s = 5; else if (lang.startsWith('en')) s = 1;
        if (s < 0) continue;
        if (/google|natural|neural|online/i.test(name)) s += 3;
        if (/madhur|hemant|asad|male|rishi/i.test(name)) s += 1.5;
        if (/zira|david|mark/i.test(name)) s -= 2;
        if (s > bs) { bs = s; best = v; }
      }
      this._voicesN = speechSynthesis.getVoices().length;
      return (this._voice = best);
    }
    // recorded AI voice clips (assets/haveli/voice/<id>.mp3, listed in index.json); device speech is the fallback
    loadVoices() {
      if (this.voiceList) return;
      this.voiceList = new Set(); this.clips = {};
      fetch('assets/haveli/voice/index.json').then((r) => (r.ok ? r.json() : [])).then((ids) => {
        ids.forEach((id) => this.voiceList.add(id));
        const next = () => { const id = ids.shift(); if (!id) return; fetch(`assets/haveli/voice/${id}.mp3`).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).then((buf) => { this.clips[id] = buf; }).catch(() => {}).finally(next); };
        for (let k = 0; k < 4; k++) next();
      }).catch(() => {});
    }
    hasClip(id) { return !!(this.clips && this.clips[id]); }
    /** stop one speaker's line (who), or everyone's */
    stopVoice(who) {
      this.voiceSrcs = this.voiceSrcs || {};
      for (const k of who ? [who] : Object.keys(this.voiceSrcs)) { const s = this.voiceSrcs[k]; if (s) { try { s.stop(); } catch (e) { /* done */ } this.voiceSrcs[k] = null; } }
      if (!who && window.speechSynthesis) speechSynthesis.cancel();
    }
    /** speak a line ([roman, devanagari] with .id). o.pos: Object3D/Vector3 for 3D sound, o.who: mun | pm | nar */
    say(line, vol = 1, o = {}) {
      const id = line.id, who = o.who || (id && id.slice(0, 2) === 'pm' ? 'pm' : 'mun');
      if (this.ctx && id && this.clips && this.clips[id]) {
        this.stopVoice(who); // a speaker never talks over himself; different speakers may overlap
        const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
        src.buffer = this.clips[id]; g.gain.value = 1.6 * vol;
        src.connect(g); g.connect(o.pos ? this.at(o.pos, 3, this.voiceBus) : this.voiceBus); src.start();
        this.voiceSrcs[who] = src; return src.buffer.duration;
      }
      // no recorded clip: a creepy laugh / grunt instead of a robotic device voice (?tts forces device speech)
      if (!/[?&]tts/.test(location.search)) {
        if (this.ctx && who === 'mun') this.play(/caught|end|spot|rage|lost|pulled/.test(id || '') ? 'm-laugh' : 'm-hum', o.pos || null);
        return 0;
      }
      if (!window.speechSynthesis) return;
      const v = this.pickVoice(); if (!v) return;
      const hi = /^(hi|ur)/i.test(v.lang);
      const u = new SpeechSynthesisUtterance(hi ? line[1] : line[0]);
      u.voice = v; u.lang = v.lang; u.pitch = who === 'pm' ? 1.45 : who === 'nar' ? 0.8 : 0.5; u.rate = who === 'pm' ? 1.05 : 0.9;
      u.volume = Math.max(0.05, Math.min(1, vol * this.vol));
      try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* ignore */ }
    }
  }
  H.sound = new Sound();
  if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }

  // [roman urdu (subtitle + english voices), devanagari (hindi / urdu voices)]
  H.LINES = {
    idle: [
      ['Poopman ne 4th class mein poop kyun kari?', 'पूपमैन ने फ़ोर्थ क्लास में पूप क्यों करी?'],
      ['Aao Poopman, main tumhe ber ke darakht dikhata hoon.', 'आओ पूपमैन, मैं तुम्हें बेर के दरख़्त दिखाता हूँ।'],
      ['Mmhmm... kitni badboo hai, Poopman.', 'म्म्म्म... कितनी बदबू है, पूपमैन।'],
      ['Mere ber kahan hain, Poopman?', 'मेरे बेर कहाँ हैं, पूपमैन?'],
      ['Chhupne se kuch nahi hoga, beta.', 'छुपने से कुछ नहीं होगा, बेटा।'],
      ['Yeh ghar mera hai... aur yeh ber bhi mere hain!', 'ये घर मेरा है... और ये बेर भी मेरे हैं!'],
      ['Poopman... bahar aa jao... chai pilaoonga.', 'पूपमैन... बाहर आ जाओ... चाय पिलाऊँगा।'],
      ['Main tumhe dhoond hi loonga.', 'मैं तुम्हें ढूँढ ही लूँगा।'],
      ['Itni raat ko ber kaun khaata hai?', 'इतनी रात को बेर कौन खाता है?'],
      ['Toilet wahan hai Poopman, farsh pe kyun?', 'टॉयलेट वहाँ है पूपमैन, फ़र्श पे क्यों?'],
      ['Beta, haath dho ke aaye ho?', 'बेटा, हाथ धो के आए हो?'],
      ['Is ghar ki deewaron ke bhi kaan hain.', 'इस घर की दीवारों के भी कान हैं।'],
      ['Ek ber bhi gaya, toh tumhari shamat!', 'एक बेर भी गया, तो तुम्हारी शामत!'],
      ['Aaj tumhari dhulai pakki hai.', 'आज तुम्हारी धुलाई पक्की है।'],
      ['Hmm hmm hmm... ber chor... ber chor...', 'हम्म हम्म हम्म... बेर चोर... बेर चोर...'],
      ['Tumhari ammi ko phone karoon?', 'तुम्हारी अम्मी को फ़ोन करूँ?'],
      ['Poopman, school ka homework kiya?', 'पूपमैन, स्कूल का होमवर्क किया?'],
      ['Mujhe tumhari khushboo aa rahi hai... matlab badboo.', 'मुझे तुम्हारी ख़ुशबू आ रही है... मतलब बदबू।'],
    ],
    hear: [['Kaun hai wahan?!', 'कौन है वहाँ?!'], ['Yeh awaaz kahan se aayi?', 'ये आवाज़ कहाँ से आई?'], ['Poopman? Tum ho?', 'पूपमैन? तुम हो?'], ['Kisne darwaza khola?', 'किसने दरवाज़ा खोला?']],
    spot: [['Wahan ho tum! Ruk ja Poopman!', 'वहाँ हो तुम! रुक जा पूपमैन!'], ['Pakdo ber chor ko!', 'पकड़ो बेर चोर को!'], ['Bhaag kahan raha hai?!', 'भाग कहाँ रहा है?!'], ['Aaja beta, aaja!', 'आजा बेटा, आजा!']],
    lost: [['Kahan gaya... abhi yahin tha.', 'कहाँ गया... अभी यहीं था।'], ['Chhup gaya? Koi baat nahi...', 'छुप गया? कोई बात नहीं...']],
    sniff: [['Mmhmm... kitni badboo hai Poopman.', 'म्म्म्म... कितनी बदबू है पूपमैन।'], ['Uff! Phir se farsh pe?!', 'उफ़! फिर से फ़र्श पे?!'], ['Yeh kya hai... chocolate? Nahi!', 'ये क्या है... चॉकलेट? नहीं!']],
    slip: [['Arrey! Meri kamar!', 'अरे! मेरी कमर!'], ['Haaye! Mera kurta!', 'हाय! मेरा कुर्ता!'], ['Poopmaaan!!', 'पूपमैन!!']],
    caught: [['Mil gaya! Chalo bathroom!', 'मिल गया! चलो बाथरूम!'], ['Pakad liya ber chor!', 'पकड़ लिया बेर चोर!']],
    tv: [['Kisne TV chalaya?!', 'किसने टीवी चलाया?!']],
    rage: [['Mere ber wapas karo!', 'मेरे बेर वापस करो!'], ['Poopmaaan! Ruk jaaa!', 'पूपमैन! रुक जा!']],
    pulled: [['Bahar niklo! Mujhe pata hai tum andar ho!', 'बाहर निकलो! मुझे पता है तुम अंदर हो!']],
    end: [['Ab tumhari dhulai hogi!', 'अब तुम्हारी धुलाई होगी!'], ['Ragar ragar ke nahlaoonga!', 'रगड़ रगड़ के नहलाऊँगा!']],
  };
  for (const k in H.LINES) H.LINES[k].forEach((l, i) => (l.id = `${k}-${i}`));
  // cutscene lines: mun- Munawwar, pm- Poop Man
  H.SCRIPT = {
    'mun-intro': ['Aao Poopman, main tumhe ber ke darakht dikhata hoon.', 'आओ पूपमैन, मैं तुम्हें बेर के दरख़्त दिखाता हूँ।'],
    'pm-sukoon': ['Aahhh... sukoon.', 'आह्ह... सुकून।'],
    'pm-ber': ['Ber...? Ber! Main aa raha hoon!', 'बेर...? बेर! मैं आ रहा हूँ!'],
    'pm-nahi': ['Nahiiin! Mujhe chhor do!', 'नहीं! मुझे छोड़ दो!'],
    'pm-bachao': ['Bachaaaooo!', 'बचाओ!'],
    'pm-win': ['Hehe! Ab yeh ber mere hain!', 'हेहे! अब ये बेर मेरे हैं!'],
    'pm-kaun': ['K... kaun hai wahan?', 'क... कौन है वहाँ?'],
    'pm-wake': ['Yeh... yeh main kahan hoon?', 'ये... ये मैं कहाँ हूँ?'],
    // narrator (shown as the story caption at the top)
    'nar-class': ['Class 4 · chhutti ke baad', 'क्लास चार... छुट्टी के बाद।'],
    'nar-alone': ['Poopman akela tha... aur woh poop kar raha tha. 💩', 'पूपमैन अकेला था... और वो पूप कर रहा था।'],
    'nar-nobody': ['Koi nahi aaya...', 'कोई नहीं आया...'],
    'nar-end': ['Aur phir... Poopman ki aankh khuli MUNAWWAR KI HAVELI mein.', 'और फिर... पूपमैन की आँख खुली... मुनव्वर की हवेली में।'],
  };
  for (const k in H.SCRIPT) H.SCRIPT[k].id = k;
  H.SCRIPT['mun-intro'].id = 'idle-1'; // same line, same recording
})();
