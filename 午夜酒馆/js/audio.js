// WebAudio soundtrack, procedural SFX & ambience engine
// Features: Master DynamicsCompressor Bus, Voice Limiting, Pre-generated Noise Buffer Pool
// (white/pink/brown), Pitch Randomization, Pentatonic Musical Escalation, Layered Combat Impacts,
// Scene Ambient Beds (Rain / Tavern Hearth / Mirror-Lake Wind) + Automatic Audio Ducking.
(function () {
  window.MT = window.MT || {};

  // Pentatonic scale ratios (C major pentatonic across 2.5 octaves) for musical combo escalation
  const PENTA_RATIOS = [
    1.000, 1.122, 1.260, 1.498, 1.682,
    2.000, 2.245, 2.520, 2.997, 3.364,
    4.000
  ];

  // Each MP3 has half a second of the opposite end on either side of the 80s loop.
  // Keep both loop points inside the compressed audio, away from codec padding.
  const BGM_FILES = {
    camp: './assets/audio/skyward.mp3',
    battle: './assets/audio/daybreak.mp3?v=2'
  };
  const BGM_START = 0.5;
  const BGM_LENGTH = 80;

  // Ambient audio intentionally silent (no rain/wind static noise).
  const AMBIENT_PRESETS = {
    silent:   { rain: 0, wind: 0, hearth: false },
    title:    { rain: 0, wind: 0, hearth: false },
    porch:    { rain: 0, wind: 0, hearth: false },
    tavern:   { rain: 0, wind: 0, hearth: false },
    ceremony: { rain: 0, wind: 0, hearth: false },
    battle: {
      drizzle:   { rain: 0, wind: 0, hearth: false },
      mist:      { rain: 0, wind: 0, hearth: false },
      fireflies: { rain: 0, wind: 0, hearth: false }
    }
  };

  // Device preferences stay out of expedition progress and cloud saves.
  const audioKey = 'mt_audio_v1';
  function audioPreferences() {
    try { return JSON.parse(localStorage.getItem(audioKey)) || {}; }
    catch { return {}; }
  }

  class TavernAudio {
    constructor() {
      this.ctx = null;
      const prefs = audioPreferences();
      this.muted = prefs.muted === true;
      this.bgmMuted = prefs.bgmMuted === true;
      this.impactMode = prefs.impactMode === 'heavy' ? 'heavy' : 'classic';
      this.bgmVolume = 0.28;
      this.externalMuted = false; // Muted while native rewarded video ad plays
      this._unlocked = false;

      // Bus graph
      this.masterGain = null;
      this.compressor = null;
      this.sfxBus = null;
      this.ambientBus = null;
      this.bgmBus = null;
      this.ambientDuckGain = null;

      // Pre-generated noise buffer pool (zero per-hit allocation)
      this.noisePool = null;

      // Voice limiter & per-tag cooldown throttling
      this.activeVoices = 0;
      this.maxVoices = 30;
      this.lastTagTs = Object.create(null);
      this._acquireUntil = 0;
      this._unlockUntil = 0;

      // Each track loads once on demand and keeps its position across scene changes.
      this.ambienceMode = 'silent';
      this.ambienceSub = 'drizzle';
      this._ambNodes = null;
      this._bgmTrack = null;
      this._bgmLoads = {};
      this._bgmOffsets = { camp: 0, battle: 0 };
      this._bgmPlayer = null;
      this._bgmRevision = 0;
      this._backgrounded = false;
      this._bgmTimer = null;
      this._bgmStep = 0;
      this._hearthTimer = null;
      this._rainSwellTimer = null;
      this._rainDropTimer = null;
      this._rainDensity = 0.7; // dynamically drifts between sparse lull (0.24) & passing gust (1.35)

      this._bindLifecycle();
    }

    _bindLifecycle() {
      if (typeof window === 'undefined' || this._lifecycleBound) return;
      this._lifecycleBound = true;

      // Unlock WebAudio cleanly on first user gesture (including iOS WKWebView touchend/click)
      const finishUnlock = () => {
        if (this.ctx.state !== 'running' || this._unlocked) return;
        this._unlocked = true;
        this.ctx.removeEventListener('statechange', finishUnlock);
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchend', unlock);
        window.removeEventListener('click', unlock);
        window.removeEventListener('keydown', unlock);
        this._applyAmbiencePreset(0.45);
        this._syncBgmState();
      };
      const unlock = () => {
        if (this.muted || this.externalMuted) return;
        const ctx = this.ensure();
        if (!ctx) return;
        if (!this._unlocked) {
          try {
            const buf = ctx.createBuffer(1, 1, 22050);
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.start(0);
          } catch (_) {}
        }
        if (ctx.state === 'running') finishUnlock();
        else ctx.addEventListener('statechange', finishUnlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('touchend', unlock, { passive: true });
      window.addEventListener('click', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });

      const suspendAudio = () => {
        this._backgrounded = true;
        this._stopBgmLoop();
        if (!this.ctx) return;
        if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
        if (this._ambNodes && this._ambNodes.rainEl) this._ambNodes.rainEl.pause();
      };
      const resumeAudio = () => {
        if (typeof document !== 'undefined' && document.hidden) return;
        this._backgrounded = false;
        if (!this.ctx || this.muted || this.externalMuted) return;
        if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
          this.ctx.resume().catch(() => {});
        }
        if (this._ambNodes && this._ambNodes.rainEl && this.ambienceMode !== 'silent') {
          this._ambNodes.rainEl.play().catch(() => {});
        }
        this._syncBgmState();
      };

      // Pause cleanly when mobile tab/host backgrounds or locks, and recover from iOS 'interrupted'
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) suspendAudio();
          else resumeAudio();
        });
      }
      window.addEventListener('pagehide', suspendAudio);
      window.addEventListener('blur', suspendAudio);
      window.addEventListener('pageshow', resumeAudio);
      window.addEventListener('focus', resumeAudio);
    }

    _initGraph(ctx) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0.0001 : 0.92, ctx.currentTime);

      // Master bus DynamicsCompressor prevents clipping during rapid multi-hit combos
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      this.compressor.release.setValueAtTime(0.14, ctx.currentTime);

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);

      this.ambientDuckGain = ctx.createGain();
      this.ambientDuckGain.gain.setValueAtTime(1.0, ctx.currentTime);

      this.ambientBus = ctx.createGain();
      this.ambientBus.gain.setValueAtTime(1.0, ctx.currentTime);

      this.bgmBus = ctx.createGain();
      this.bgmBus.gain.setValueAtTime(this.bgmMuted ? 0.0001 : this.bgmVolume, ctx.currentTime);

      this.sfxBus.connect(this.compressor);
      this.ambientBus.connect(this.ambientDuckGain);
      this.bgmBus.connect(this.ambientDuckGain);
      this.ambientDuckGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      this._sweeps = [];
      this._impacts = null;
      this._impactLoad = null;
      if (this.impactMode === 'heavy') this._impactLoad = this._loadImpacts(ctx);
      this.noisePool = Object.create(null);
      // Never delay gesture unlock for unused effects. A first sound can warm its own buffer.
      const pending = ['white', 'pink', 'brown', 'knife_g0', 'poison_g0', 'knife_g1', 'poison_g1',
        'knife_g2', 'poison_g2', 'knife_g3', 'poison_g3'];
      const schedule = () => {
        if (window.requestIdleCallback) window.requestIdleCallback(warm);
        else window.setTimeout(warm, 40);
      };
      const warm = () => {
        if (this.ctx !== ctx || ctx.state === 'closed') return;
        const kind = pending.shift();
        if (kind.includes('_g')) this._getStackFxBuffer(ctx, kind);
        else if (!this.noisePool[kind]) this._buildNoisePool(ctx, kind);
        if (pending.length) schedule();
      };
      schedule();
      this._initAmbientNodes(ctx);
    }

    _buildNoisePool(ctx, kind) {
      const sr = ctx.sampleRate || 44100;
      const len = Math.floor(sr * 4.5); // 4.5-second seamless loop buffers (eliminates audible loop rhythm)

      const buffer = ctx.createBuffer(1, len, sr);
      const data = buffer.getChannelData(0);
      if (kind === 'white') {
        // 1. White noise (crisp transients, slashes, shatters, rain hiss)
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } else if (kind === 'pink') {
        // 2. Pink noise (Paul Kellet's filter — natural rain & fire texture)
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
          b6 = w * 0.115926;
        }
      } else {
        // 3. Brown noise (deep nocturnal lake wind, distant thunder, hearth warmth)
        let lastOut = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * w) / 1.02;
          data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
        }
      }
      const fadeN = Math.min(2048, Math.floor(len * 0.1));
      for (let i = 0; i < fadeN; i++) {
        const t = i / fadeN;
        data[len - fadeN + i] = data[len - fadeN + i] * (1 - t) + data[i] * t;
      }
      this.noisePool[kind] = buffer;
      return buffer;
    }

    _initAmbientNodes() {
      // Rain & background ambient noise completely disabled per design direction (pure crisp SFX!)
      this._ambNodes = null;
    }

    ensure() {
      if (this.muted || this.externalMuted || this._backgrounded) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this._initGraph(this.ctx);
      }
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setExternalMute(flag) {
      this.externalMuted = Boolean(flag);
      if (this.externalMuted) this._stopBgmLoop();
      if (!this.ctx) return;
      if (this.externalMuted) {
        if (this.masterGain) this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else if (!this.muted) {
        if (this.masterGain) this.masterGain.gain.setValueAtTime(0.92, this.ctx.currentTime);
        if (!this._backgrounded && (typeof document === 'undefined' || !document.hidden)) {
          if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
            this.ctx.resume().catch(() => {});
          }
          this._syncBgmState();
        }
      }
    }

    _savePreferences() {
      const { muted, bgmMuted, impactMode } = this;
      try {
        localStorage.setItem(audioKey, JSON.stringify({ muted, bgmMuted, impactMode }));
        this.sessionOnly = false;
      } catch { this.sessionOnly = true; }
    }

    setImpactMode(mode) {
      if (mode !== 'classic' && mode !== 'heavy') return;
      if (mode !== this.impactMode) {
        for (const tag of ['battle_hit','dagger_hit','dagger_throw','whoosh','heat_2','heat_3','heat_4']) {
          delete this.lastTagTs[tag];
        }
      }
      this.impactMode = mode;
      this._savePreferences();
      if (mode === 'heavy' && this.ctx && !this._impactLoad) {
        this._impactLoad = this._loadImpacts(this.ctx);
      }
    }

    toggleBgm() {
      this.bgmMuted = !this.bgmMuted;
      this._savePreferences();
      if (this.ctx && this.bgmBus) {
        const now = this.ctx.currentTime;
        this.bgmBus.gain.cancelScheduledValues(now);
        this.bgmBus.gain.setTargetAtTime(this.bgmMuted ? 0.0001 : this.bgmVolume, now, 0.08);
      }
      if (this.bgmMuted) this._stopBgmLoop(0.08);
      else this._syncBgmState();
      return this.bgmMuted;
    }

    toggleMute() {
      this.muted = !this.muted;
      this._savePreferences();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.92, now, 0.04);
      }
      if (this.muted) {
        this._stopBgmLoop(0.08);
        this._stopHearthCrackle();
        this._stopRainAtmosphere();
        if (this._ambNodes && this._ambNodes.rainEl) this._ambNodes.rainEl.pause();
      } else if (this.ambienceMode && this.ambienceMode !== 'silent') {
        const ctx = this.ensure();
        if (ctx) {
          this._applyAmbiencePreset(0.35);
          this._syncBgmState();
        }
      }
      return this.muted;
    }

    // Switch ambient & BGM soundscape smoothly ('title' | 'porch' | 'tavern' | 'battle' | 'ceremony' | 'silent')
    setAmbience(mode, sub = null) {
      this.ambienceMode = mode || 'silent';
      if (sub) this.ambienceSub = sub;
      this._syncBgmState();
      if (this.muted || !this.ctx || !this._ambNodes) return;
      this._applyAmbiencePreset(0.55);
    }

    // ─── Scene music ───
    _bgmTrackForMode(mode) {
      if (!mode || mode === 'silent') return null;
      if (mode === 'battle') return 'battle';
      return 'camp';
    }

    async _loadBgm(target) {
      const response = await fetch(BGM_FILES[target]);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.arrayBuffer();
      const buffer = await new Promise((resolve, reject) => this.ctx.decodeAudioData(data, resolve, reject));
      if (buffer.duration < BGM_START + BGM_LENGTH) throw new Error('Incomplete BGM loop');
      return buffer;
    }

    async _syncBgmState() {
      const target = this._bgmTrackForMode(this.ambienceMode);
      if (!target || this.muted || this.bgmMuted || this.externalMuted || !this.ctx || !this._unlocked || this._backgrounded) {
        this._stopBgmLoop(0.12);
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) {
        this._stopBgmLoop();
        return;
      }
      if (this._bgmTrack === target) return;
      this._stopBgmLoop(0.35);
      this._bgmTrack = target;
      // A -> B -> A can reuse a pending decode. Only the newest request may play.
      const revision = this._bgmRevision;
      try {
        if (!this._bgmLoads[target]) this._bgmLoads[target] = this._loadBgm(target);
        const buffer = await this._bgmLoads[target];
        if (revision !== this._bgmRevision) return;
        const ctx = this.ctx;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = BGM_START;
        source.loopEnd = BGM_START + BGM_LENGTH;
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(1, now + 0.32);
        source.connect(gain);
        gain.connect(this.bgmBus);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
        };
        const offset = this._bgmOffsets[target];
        source.start(now, BGM_START + offset);
        this._bgmPlayer = { source, gain, startedAt: now, offset };
      } catch (error) {
        delete this._bgmLoads[target];
        if (revision !== this._bgmRevision) return;
        console.warn('[audio] Using synth fallback for ' + target, error);
        this._startBgmFallback(target);
      }
    }

    // Lightweight procedural fallback if a game package is missing a track or decoding fails.
    _startBgmFallback(target) {
      this._bgmStep = 0;
      const stepMs = target === 'battle' ? 129 : 170; // battle ~116 BPM, camp ~88 BPM
      const tick = () => {
        if (this.muted || this.bgmMuted || this.externalMuted || !this.ctx || this.ctx.state !== 'running') return;
        if (typeof document !== 'undefined' && document.hidden) return;
        if (this._bgmTrack === 'battle') this._playBgmBattleStep(this._bgmStep);
        else this._playBgmCampStep(this._bgmStep);
        this._bgmStep = (this._bgmStep + 1) % 64;
      };
      tick();
      this._bgmTimer = setInterval(tick, stepMs);
    }

    _stopBgmLoop(fade = 0) {
      this._bgmRevision++;
      if (this._bgmPlayer) {
        const { source, gain, startedAt, offset } = this._bgmPlayer;
        const now = this.ctx.currentTime;
        this._bgmOffsets[this._bgmTrack] = (offset + now - startedAt) % BGM_LENGTH;
        const level = gain.gain.value;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(level, now);
        gain.gain.linearRampToValueAtTime(0, now + fade);
        source.stop(now + fade);
        this._bgmPlayer = null;
      }
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
      this._bgmTrack = null;
    }

    _bgmNote(freq, dur, type, gainVal, filterFreq = 1200, attack = 0.015) {
      const ctx = this.ctx;
      if (!ctx || !this.bgmBus || !freq) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterFreq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(attack + 0.02, dur));
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.bgmBus);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    }

    // Camp / Tavern / Title: warm dark-fantasy Dorian lounge groove (Dm9 -> G13 -> Bbmaj7 -> A7sus4)
    _playBgmCampStep(step) {
      const bar = Math.floor(step / 16);
      const s = step % 16;
      const bassRoots = [73.42, 98.00, 58.27, 55.00]; // D2, G2, Bb1, A1
      const chords = [
        [174.61, 220.00, 261.63, 329.63], // F3 A3 C4 E4 (Dm9)
        [174.61, 220.00, 246.94, 329.63], // F3 A3 B3 E4 (G13)
        [146.83, 174.61, 220.00, 293.66], // D3 F3 A3 D4 (Bbmaj7)
        [146.83, 196.00, 220.00, 277.18]  // D3 G3 A3 C#4 (A7sus4)
      ];
      const motif = [
        587.33, 0, 0, 523.25, 0, 0, 440.00, 0, 392.00, 0, 440.00, 0, 0, 0, 329.63, 0,
        440.00, 0, 0, 392.00, 0, 0, 329.63, 0, 293.66, 0, 0, 0, 329.63, 0, 0, 0,
        587.33, 0, 0, 659.25, 0, 0, 587.33, 0, 523.25, 0, 440.00, 0, 0, 0, 0, 0,
        440.00, 0, 0, 392.00, 0, 0, 329.63, 0, 277.18, 0, 0, 0, 293.66, 0, 0, 0
      ];
      // Warm upright-style bass on beats 1 & 3.5
      if (s === 0) this._bgmNote(bassRoots[bar], 0.85, 'triangle', 0.24, 340, 0.02);
      else if (s === 10) this._bgmNote(bassRoots[bar] * 1.5, 0.42, 'triangle', 0.14, 320, 0.02);
      // Soft Rhodes pad chord on beat 1 & gentle echo on beat 3
      if (s === 0) {
        const ch = chords[bar];
        for (let i = 0; i < ch.length; i++) this._bgmNote(ch[i], 1.55, 'sine', 0.062, 950, 0.05);
      } else if (s === 8) {
        const ch = chords[bar];
        this._bgmNote(ch[1], 0.72, 'triangle', 0.045, 780, 0.03);
        this._bgmNote(ch[3], 0.72, 'sine', 0.04, 880, 0.03);
      }
      // Sparse music-box / harp melody
      const m = motif[step];
      if (m) this._bgmNote(m, 0.48, 'triangle', 0.058, 1650, 0.01);
    }

    // Battle: rhythmic tactical pixel-RPG groove (Dm -> Bb -> Gm -> A7)
    _playBgmBattleStep(step) {
      const bar = Math.floor(step / 16);
      const s = step % 16;
      const bassRoots = [73.42, 58.27, 49.00, 55.00]; // D2, Bb1, G1, A1
      const arps = [
        [293.66, 349.23, 440.00, 523.25], // D4 F4 A4 C5
        [233.08, 293.66, 349.23, 440.00], // Bb3 D4 F4 A4
        [196.00, 233.08, 293.66, 349.23], // G3 Bb3 D4 F4
        [220.00, 277.18, 329.63, 392.00]  // A3 C#4 E4 G4
      ];
      const lead = [
        587.33, 0, 0, 0, 659.25, 0, 587.33, 0, 523.25, 0, 0, 0, 440.00, 0, 0, 0,
        587.33, 0, 0, 0, 523.25, 0, 440.00, 0, 349.23, 0, 0, 0, 0, 0, 0, 0,
        392.00, 0, 0, 0, 440.00, 0, 466.16, 0, 523.25, 0, 466.16, 0, 440.00, 0, 0, 0,
        440.00, 0, 0, 0, 554.37, 0, 0, 0, 659.25, 0, 0, 0, 587.33, 0, 0, 0
      ];
      // Driving muted synth bass (8th-note pulse)
      if (s % 4 === 0) this._bgmNote(bassRoots[bar], 0.24, 'sawtooth', 0.13, 320, 0.008);
      else if (s % 4 === 2) this._bgmNote(bassRoots[bar] * 2, 0.16, 'triangle', 0.10, 420, 0.008);
      // Crisp lowpass pixel arpeggio on 8th notes
      if (s % 2 === 0) {
        const arp = arps[bar];
        this._bgmNote(arp[(s >> 1) % 4], 0.15, 'triangle', 0.052, 1350, 0.008);
      }
      // Soft rhythmic pulse (sub kick on 0/8, light hat on 4/12)
      if (s === 0 || s === 8) this._bgmNote(58, 0.11, 'sine', 0.16, 160, 0.004);
      if (s === 4 || s === 12) {
        this.noise(0.032, 0.022, 4200, 0, { kind: 'white', filterType: 'highpass', bus: 'ambient', bypassThrottle: true });
      }
      // Subtle heroic lead accent
      const l = lead[step];
      if (l) this._bgmNote(l, 0.34, 'triangle', 0.068, 1900, 0.012);
    }

    _getAmbiencePreset() {
      if (this.ambienceMode === 'battle') {
        return AMBIENT_PRESETS.battle[this.ambienceSub] || AMBIENT_PRESETS.battle.drizzle;
      }
      return AMBIENT_PRESETS[this.ambienceMode] || AMBIENT_PRESETS.silent;
    }

    _applyAmbiencePreset(tc = 0.5) {
      if (!this.ctx || !this._ambNodes) return;
      const preset = this._getAmbiencePreset();
      const now = this.ctx.currentTime;
      const { rainEl, rainSrc, rainFilter, rainGain, windFilter, windGain } = this._ambNodes;

      if (rainEl) {
        if (!this.muted && preset.rain > 0.005) {
          if (rainEl.paused) rainEl.play().catch(() => {});
          if (!rainSrc) rainEl.volume = Math.min(1, preset.rain);
        } else {
          if (!rainSrc) rainEl.volume = 0;
        }
      }

      rainFilter.frequency.setTargetAtTime(preset.rainFreq || 4200, now, tc);
      rainGain.gain.setTargetAtTime(this.muted ? 0.0001 : Math.max(0.0001, preset.rain), now, tc);

      windFilter.frequency.setTargetAtTime(preset.windFreq, now, tc);
      windGain.gain.setTargetAtTime(this.muted ? 0.0001 : Math.max(0.0001, preset.wind), now, tc);

      if (preset.hearth && !this.muted) {
        this._startHearthCrackle();
      } else {
        this._stopHearthCrackle();
      }
      this._stopRainAtmosphere();
    }

    _startRainAtmosphere() {
      // 1. Organic Rain Swell / Lull Scheduler: smoothly ebbs between hushed drizzle & soft passing gusts
      if (!this._rainSwellTimer) {
        const scheduleSwell = () => {
          const waitMs = 2200 + Math.random() * 4400;
          this._rainSwellTimer = setTimeout(() => {
            this._rainSwellTimer = null;
            const preset = this._getAmbiencePreset();
            if (this.muted || !preset || preset.drops <= 0.05) return;
            if (this.ctx && this.ctx.state === 'running' && this._ambNodes && !document.hidden) {
              // Skewed random: spends more time in tranquil sparse drizzle, with occasional gentle gusts
              const roll = Math.random();
              const targetDens = roll < 0.42
                ? 0.24 + Math.random() * 0.26   // quiet sparse lull
                : roll < 0.80
                ? 0.55 + Math.random() * 0.38   // moderate patter
                : 0.98 + Math.random() * 0.42;  // passing shower gust
              this._rainDensity = targetDens;
              const glide = 1.2 + Math.random() * 2.0;
              const now = this.ctx.currentTime;
              const { rainFilter, rainGain, windFilter, windGain } = this._ambNodes;
              rainGain.gain.setTargetAtTime(Math.max(0.0001, preset.rain * targetDens), now, glide);
              rainFilter.frequency.setTargetAtTime(Math.max(300, preset.rainFreq * (0.68 + targetDens * 0.42)), now, glide);
              windGain.gain.setTargetAtTime(Math.max(0.0001, preset.wind * (0.68 + targetDens * 0.45)), now, glide * 1.15);
              windFilter.frequency.setTargetAtTime(preset.windFreq * (0.82 + targetDens * 0.28), now, glide * 1.15);
            }
            scheduleSwell();
          }, waitMs);
        };
        scheduleSwell();
      }

      // 2. Poisson-spaced Individual Raindrop Patter & Eaves Plinks (gives real spatial rain texture!)
      if (!this._rainDropTimer) {
        const spawnDrop = (delaySec = 0, volScale = 1) => {
          // 密集齐射优先保留打击声，环境雨滴不挤占最后几个声部。
          if (this.activeVoices >= this.maxVoices - 3) return;
          const preset = this._getAmbiencePreset();
          const indoorDamp = this.ambienceMode === 'tavern' ? 0.55 : 1.0;
          const r = Math.random();
          if (r < 0.54) {
            // Soft water/puddle plink (micro upward sine chirp — soothing nocturnal droplet)
            const baseHz = 680 + Math.random() * 980;
            const dur = 0.013 + Math.random() * 0.016;
            const g = (0.0045 + Math.random() * 0.0085) * volScale * indoorDamp;
            this.tone(baseHz, dur, 'sine', g, delaySec, baseHz * (1.32 + Math.random() * 0.35), {
              attack: 0.002,
              bus: 'ambient',
              bypassLimit: true
            });
          } else {
            // Subtle raindrop tap on stone courtyard / wet leaves (short high-Q micro-transient)
            const freq = 1400 + Math.random() * 2200;
            const dur = 0.009 + Math.random() * 0.014;
            const g = (0.006 + Math.random() * 0.010) * volScale * indoorDamp;
            this.noise(dur, g, freq, delaySec, {
              kind: 'pink',
              filterType: 'bandpass',
              Q: 3.2 + Math.random() * 2.4,
              attack: 0.0015,
              bus: 'ambient',
              bypassThrottle: true
            });
          }
        };

        const scheduleDrop = () => {
          const preset = this._getAmbiencePreset();
          const rate = Math.max(0.12, (preset.drops || 0.5) * (0.35 + (this._rainDensity || 0.7) * 0.95));
          // Exponential inter-arrival time (-ln(U)/lambda) produces authentic organic raindrop clustering!
          const u = Math.max(0.02, Math.random());
          const meanMs = 210 / rate;
          const waitMs = Math.max(48, Math.min(920, Math.round(-Math.log(u) * meanMs)));

          this._rainDropTimer = setTimeout(() => {
            this._rainDropTimer = null;
            const cur = this._getAmbiencePreset();
            if (this.muted || !cur || cur.drops <= 0.05) return;
            if (this.ctx && this.ctx.state === 'running' && !document.hidden) {
              const volScale = 0.55 + (this._rainDensity || 0.7) * 0.45;
              spawnDrop(0, volScale);
              // 16% chance of a tiny eaves-drip double/triple trickle
              if (Math.random() < 0.16) {
                spawnDrop(0.065 + Math.random() * 0.075, volScale * 0.78);
                if (Math.random() < 0.38) {
                  spawnDrop(0.16 + Math.random() * 0.09, volScale * 0.56);
                }
              }
            }
            scheduleDrop();
          }, waitMs);
        };
        scheduleDrop();
      }
    }

    _stopRainAtmosphere() {
      if (this._rainSwellTimer) {
        clearTimeout(this._rainSwellTimer);
        this._rainSwellTimer = null;
      }
      if (this._rainDropTimer) {
        clearTimeout(this._rainDropTimer);
        this._rainDropTimer = null;
      }
    }

    _startHearthCrackle() {
      if (this._hearthTimer) return;
      const scheduleNext = () => {
        this._hearthTimer = setTimeout(() => {
          this._hearthTimer = null;
          if (this.muted || this.ambienceMode !== 'tavern') return;
          if (this.ctx && this.ctx.state === 'running' && !document.hidden) {
            // Subtle warm firewood pop in tavern interior
            const freq = 1800 + Math.random() * 2400;
            this.noise(0.022 + Math.random() * 0.018, 0.014 + Math.random() * 0.014, freq, 0, {
              kind: 'white',
              filterType: 'bandpass',
              Q: 3.5,
              bus: 'ambient',
              bypassThrottle: true
            });
          }
          scheduleNext();
        }, 420 + Math.random() * 1450);
      };
      scheduleNext();
    }

    _stopHearthCrackle() {
      if (this._hearthTimer) {
        clearTimeout(this._hearthTimer);
        this._hearthTimer = null;
      }
    }

    // Sidechain-style ducking: briefly dips ambient bed so big impacts / ults punch through cleanly
    duckAmbience(targetGain = 0.25, holdSec = 0.16, releaseSec = 0.38) {
      if (!this.ctx || !this.ambientDuckGain || this.muted) return;
      const now = this.ctx.currentTime;
      const g = this.ambientDuckGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.05, g.value), now);
      g.linearRampToValueAtTime(Math.max(0.05, targetGain), now + 0.018);
      g.setValueAtTime(Math.max(0.05, targetGain), now + 0.018 + holdSec);
      g.linearRampToValueAtTime(1.0, now + 0.018 + holdSec + releaseSec);
    }

    // Voice limiter + per-tag cooldown check
    _canTrigger(tag = null, minGapMs = 0) {
      if (this.activeVoices >= this.maxVoices) return false;
      if (tag && minGapMs > 0) {
        const nowMs = performance.now();
        const prev = this.lastTagTs[tag] || 0;
        if (nowMs - prev < minGapMs) return false;
        this.lastTagTs[tag] = nowMs;
      }
      return true;
    }

    _trackVoice(node) {
      this.activeVoices += 1;
      node.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
    }

    // Slight natural pitch jitter (±pct) to eliminate the robotic "machine-gun effect"
    _jitter(freq, pct = 0.04) {
      return freq * (1 + (Math.random() * 2 - 1) * pct);
    }

    // Map combo step (0..10+) to pleasant pentatonic frequency multiplier
    _pentaFreq(baseHz, step = 0) {
      const idx = Math.max(0, Math.min(PENTA_RATIOS.length - 1, Math.floor(step)));
      return baseHz * PENTA_RATIOS[idx];
    }

    tone(freq, dur, type = 'triangle', gainVal = 0.12, delay = 0, endFreq = null, opts = {}) {
      const ctx = this.ensure();
      if (!ctx) return;
      if (!opts.bypassLimit && !this._canTrigger(opts.tag || null, opts.minGapMs || 0)) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const f0 = opts.jitter ? this._jitter(freq, opts.jitter) : freq;
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, f0), now);
      if (endFreq !== null) {
        const f1 = opts.jitter ? this._jitter(endFreq, opts.jitter) : endFreq;
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + Math.max(0.01, dur));
      }

      const atk = opts.attack !== undefined ? opts.attack : Math.min(0.012, dur * 0.22);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.015, dur));

      let tail = osc;
      if (opts.filterFreq) {
        const flt = ctx.createBiquadFilter();
        flt.type = opts.filterType || 'lowpass';
        flt.frequency.setValueAtTime(opts.filterFreq, now);
        if (opts.filterEndFreq) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndFreq), now + dur);
        }
        osc.connect(flt);
        tail = flt;
      }

      tail.connect(g);
      g.connect(opts.bus === 'ambient' ? this.ambientBus : this.sfxBus);
      this._trackVoice(osc);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    noise(dur, gainVal = 0.08, filterFreq = 900, delay = 0, opts = {}) {
      const ctx = this.ensure();
      if (!ctx || !this.noisePool) return;
      if (!opts.bypassThrottle && !this._canTrigger(opts.tag || null, opts.minGapMs || 0)) return;

      const kind = opts.kind === 'pink' || opts.kind === 'brown' ? opts.kind : 'white';
      const buf = this.noisePool[kind] || this._buildNoisePool(ctx, kind);
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      // Start at a random offset in the pooled buffer so rapid hits never sound identical
      const offset = Math.random() * Math.max(0.1, buf.duration - 0.05);

      const filter = ctx.createBiquadFilter();
      filter.type = opts.filterType || 'bandpass';
      const f0 = opts.jitter ? this._jitter(filterFreq, opts.jitter) : filterFreq;
      filter.frequency.setValueAtTime(Math.max(40, f0), now);
      if (opts.endFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + Math.max(0.015, dur));
      }
      if (opts.Q) filter.Q.setValueAtTime(opts.Q, now);

      const g = ctx.createGain();
      const atk = opts.attack !== undefined ? opts.attack : Math.min(0.008, dur * 0.2);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.018, dur));

      src.connect(filter);
      filter.connect(g);
      g.connect(opts.bus === 'ambient' ? this.ambientBus : this.sfxBus);
      this._trackVoice(src);
      src.start(now, offset, dur + 0.03);
    }

    // =========================================================================
    // v15.6 LAYERED COMBAT & CEREMONY SFX SUITE
    // =========================================================================

    // One local mono clip bank. A missed or slow download never delays a hit.
    async _loadImpacts(ctx) {
      try {
        const r = await fetch('./assets/audio/combat-hits.wav?v=1');
        if (!r.ok) return;
        const bytes = await r.arrayBuffer();
        const buffer = await new Promise((yes, no) => ctx.decodeAudioData(bytes, yes, no));
        if (this.ctx === ctx && buffer.duration >= 3.14) this._impacts = buffer;
      } catch {
        // Keep procedural playback for offline, unsupported or interrupted loads.
      }
    }

    _playSample(buffer, offset, length, gain, rate = 1, limit = Infinity, delay = 0) {
      const ctx = this.ctx;
      if (!ctx || !buffer || this.activeVoices >= this.maxVoices) return;
      const at = ctx.currentTime + delay;
      const duration = Math.min(length / rate, limit);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.setValueAtTime(rate, at);
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, at);
      g.gain.linearRampToValueAtTime(gain, at + .0006);
      g.gain.setValueAtTime(gain, at + duration * .88);
      g.gain.exponentialRampToValueAtTime(.0001, at + Math.min(duration + .008, length/rate));
      src.connect(g);
      g.connect(this.sfxBus);
      this._trackVoice(src);
      src.start(at, offset);
      src.stop(at + Math.min(duration + .018, length / rate));
    }

    // Cache the three approved air sweeps. Use a private seed to keep combat RNG untouched.
    _knifeSweep(ctx, kind) {
      if (this._sweeps[kind]) return this._sweeps[kind];
      const alt = kind === 1, last = kind === 2;
      let seed = last ? 0x45dd : alt ? 0x9317 : 0x7931;
      const rand = () => {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        return (seed >>> 0) / 2147483648 - 1;
      };
      const sr = ctx.sampleRate, tau = 2 * Math.PI;
      const len = Math.floor(sr * (last ? .158 : alt ? .117 : .134));
      const buffer = ctx.createBuffer(1, len, sr);
      const data = buffer.getChannelData(0);
      const pass = alt ? .32 : last ? .37 : .33;
      const sweep = (center, width, peakAt, level, q) => {
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b = 0, a1 = 0, a2 = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const z = (t - peakAt) / (t < peakAt ? peakAt : 1 - peakAt);
          const bell = 1 - Math.abs(z);
          if (!(i & 15)) {
            const hz = center * (.18 + width * bell) * (1 - .65*z);
            const w = tau * Math.min(sr * .43, hz) / sr;
            const alpha = Math.sin(w) / (2*q);
            b = alpha / (1 + alpha);
            a1 = 2 * Math.cos(w) / (1 + alpha);
            a2 = (1 - alpha) / (1 + alpha);
          }
          const x = rand();
          const y = b * (x - x2) + a1*y1 - a2*y2;
          x2=x1; x1=x; y2=y1; y1=y;
          data[i] += y * level * bell * bell * (3 - 2*bell);
        }
      };
      sweep(alt ? 2900 : last ? 2450 : 3160, .81, pass, .96, 2.7);
      sweep(alt ? 1030 : 870, .90, pass+.11, 2.36, 2.0);
      sweep(last ? 470 : 640, .80, pass+.07, 1.12, .88);
      let peak = 0;
      for (let i = 0; i < len; i++) {
        const x = data[i] * .85;
        const v = x / (1 + Math.abs(x) * .42);
        data[i] = v;
        peak = Math.max(peak, Math.abs(v));
      }
      const scale = .86 / Math.max(.001, peak);
      for (let i = 0; i < len; i++) data[i] *= scale;
      const fade = Math.floor(sr * .0035);
      for (let i = 0; i < fade; i++) data[len - 1 - i] *= i / fade;
      this._sweeps[kind] = buffer;
      return buffer;
    }

    playDashWhoosh(step = 0) {
      if (this.impactMode === 'classic') {
        if (!this._canTrigger('whoosh', 35)) return;
        const f0 = Math.min(1800, 620 + step * 75);
        this.noise(0.11, 0.085, f0, 0, { kind: 'pink', filterType: 'bandpass', endFreq: f0 * 2.1, Q: 1.6, jitter: 0.05 });
        this.tone(this._pentaFreq(220, step % 5), 0.075, 'triangle', 0.055, 0, this._pentaFreq(330, step % 5), { jitter: 0.03 });
        return;
      }
      if (!this.ensure() || !this._canTrigger('whoosh', 32)) return;
      this.noise(.092, .112, 780, 0, {kind:'pink', attack:.023, endFreq:2180, Q:1.1});
    }

    playDaggerThrow(step = 0, { speed = 1, isFinal = false } = {}) {
      if (this.impactMode === 'classic') {
        if (!this._canTrigger('dagger_throw', 30)) return;
        const hi = this._pentaFreq(740, step % 7);
        this.noise(0.075, 0.08, 3400, 0, { kind: 'white', filterType: 'highpass', endFreq: 1600, jitter: 0.07 });
        this.tone(hi, 0.06, 'triangle', 0.065, 0, hi * 1.42, { jitter: 0.04 });
        return;
      }
      const ctx = this.ensure();
      if (!ctx) return;
      const i = Math.min(6, Math.max(0, step | 0));
      const end = isFinal || i === 6;
      const fast = speed >= 2;
      if (!this._canTrigger('dagger_throw', end ? 8 : fast ? 14 : 20)) return;
      const sweep = this._knifeSweep(ctx, end ? 2 : i & 1);
      const gain = [.241,.213,.245,.228,.237,.209,.275][i];
      const rate = [.96,.99,1.02,.99,1.075,1.19,.93][i] * (fast ? 1.34 : 1);
      const limit = [136,103,105,89,88,70,143][i] * .001 * (fast ? .58 : 1);
      this._playSample(sweep, 0, sweep.duration, gain, rate, limit);
    }

    playDaggerHit(step = 0, { speed = 1, magnitude = 0, isFinal = false, finisher = false } = {}) {
      if (this.impactMode === 'classic') {
        if (!this._canTrigger('dagger_hit', 30)) return;
        const note = this._pentaFreq(440, step % 8);
        // Crisp metallic pierce + subtle punch
        this.noise(0.065, 0.10, 2600, 0, { kind: 'white', filterType: 'bandpass', Q: 1.8, jitter: 0.06 });
        this.tone(150, 0.065, 'sine', 0.11, 0, 58, { jitter: 0.05 });
        this.tone(note, 0.085, 'triangle', 0.075, 0.008, note * 1.04, { jitter: 0.02 });
        return;
      }
      const ctx = this.ensure();
      const end = isFinal || finisher || step >= 6;
      if (!ctx || !this._canTrigger('dagger_hit', end ? 8 : speed >= 2 ? 12 : 16)) return;
      const tier = Math.max(0, Math.min(5, magnitude | 0));
      const gain = (.066 + .012*tier) * (end ? 1.12 : step & 1 ? .84 : 1);
      if (this._impacts) {
        this._playSample(this._impacts, 3.077, .064, gain, step & 1 ? 1.1 : .99, speed >= 2 ? .03 : .052);
      } else {
        this.noise(.052, gain, 1550, 0, { attack:.001, endFreq:580 });
      }
    }

    _sampleHit(tier, fast, heavy, blocked, finisher, retrigger, ghost, knife) {
      const now = this.ctx.currentTime;
      if (blocked) {
        this._playSample(this._impacts, 2.952, .119, heavy ? .24 : .18, heavy ? .92 : 1);
        return;
      }
      const beat = now - this._lastPunch < .85 ? this._punchIndex + 1 : 0;
      this._punchIndex = beat;
      this._lastPunch = now;
      // Each 984 ms block contains one take of all six tiers, separated by silence.
      const offset = (beat % 3) * .984 + [0, .084, .192, .336, .507, .717][tier];
      const length = [.078, .102, .138, .165, .204, .261][tier];
      const weight = knife ? .45 : finisher ? 1.18 : heavy ? 1.09 : [1, .84, 1.02, .88, 1.12][beat % 5];
      const gain = [.156,.192,.23,.265,.282,.314][tier] * weight;
      const rate = ghost ? 1.09 : finisher ? .91 : beat & 1 ? 1.025 : .98;
      const limit = knife ? .104 : fast && !finisher ? .13 : .30;
      this._playSample(this._impacts, offset, length, gain, rate, limit);
      if (retrigger && !knife) this._playSample(this._impacts, 3.077, .064, gain * .52, 1.06, .051, fast ? .041 : .066);
      if (tier >= 3 || finisher) this.duckAmbience(.35, .12, .22);
    }

    playGhostAppear() {
      this.noise(0.18, 0.08, 1200, 0, { kind: 'pink', filterType: 'bandpass', endFreq: 420, Q: 2.2 });
      this.tone(320, 0.14, 'sine', 0.08, 0, 640, { jitter: 0.04 });
      this.tone(480, 0.16, 'triangle', 0.05, 0.03, 290, { jitter: 0.04 });
    }

    // Play the contact first so a busy mix sheds harmonics before it loses the hit.
    playBattleHit(opts) {
      if (this.muted || this.externalMuted || this._backgrounded) return;
      if (this.impactMode === 'classic') return this._classicHit(opts);
      return this._heavyHit(opts);
    }

    _classicHit({ step = 1, isHeavy = false, isMega = false, isRetrigger = false, isGhost = false,
                    heatLevel = 0, speed = 1, blocked = false, finisher = false, magnitude = 0 } = {}) {
      const fast = speed >= 2;
      if (!this._canTrigger('battle_hit', fast ? 16 : 26)) return;
      const speedTail = fast ? 0.71 : 1;
      if (blocked) {
        // A dry shield click and a short, descending metal ring.
        this.noise(0.042 * speedTail, 0.088, 3100, 0, { attack: 0.001, Q: 1.3, endFreq: 1350 });
        this.tone(880, 0.105 * speedTail, 'triangle', 0.058, 0.003, 660, { attack: 0.002 });
        return;
      }

      const big = isMega || finisher;
      const heavy = isHeavy || big;
      const heat = Math.min(4, heatLevel);
      const note = this._pentaFreq(261.63, step - 1 + Math.min(2, heat));
      // 普通、千、万、百万、亿、万亿。拉宽起音与落音的音程，亿级起快速收尾。
      const tier = Math.min(5, Math.max(0, magnitude | 0));
      const snap = tier >= 4;
      const tail = speedTail * (snap ? (tier === 4 ? 0.68 : 0.61) : 1 - tier * 0.035);

      // Separate the blade edge, body and bass by a few ms to keep the attack clear.
      const edge = (isGhost ? 1480 : (big ? 2950 : heavy ? 2350 : 1850) + heat * 95) + tier * 185;
      this.noise((big ? 0.125 : heavy ? 0.098 : 0.076) * tail, big ? 0.21 : heavy ? 0.17 : 0.135, edge, 0,
        { attack: 0.001, endFreq: 590 - tier * 48, Q: snap ? 1.35 : 0.95, jitter: 0.07 });
      // The filtered middle carries the impact on small phone speakers.
      this.tone((isGhost ? 225 : big ? 310 : 265) + tier * 32, (heavy ? 0.116 : 0.078) * tail,
        'sawtooth', heavy ? 0.094 : 0.068, 0.002, (heavy ? 85 : 108) - tier * 4,
        { attack: snap ? 0.002 : 0.003, filterFreq: (big ? 1650 : 1160) + tier * 145, filterEndFreq: 280, jitter: 0.04 });
      this.tone((big ? 155 : heavy ? 140 : 122) + tier * 9, (big ? 0.22 : heavy ? 0.16 : 0.11) * tail,
        'sine', (big ? 0.23 : heavy ? 0.18 : 0.136) + heat * 0.007, 0.004,
        big ? 38 : heavy ? 44 : 52, { attack: 0.006, jitter: 0.035 });

      // Resolve the last strike to C–G, leaving the victory flourish to playBossKill.
      const ring = (finisher ? 523.25 : note) * (tier >= 3 ? 0.5 : 1);
      this.tone(ring, (big ? 0.18 : 0.105) * tail, 'triangle', big ? 0.078 : 0.056,
        0.013, ring * 1.012, { attack: 0.004 });
      if (isRetrigger || heavy || heat >= 2) {
        this.tone(ring * 1.5, 0.14 * tail, 'sine', big ? 0.061 : 0.047, 0.025 * tail, ring * 1.5);
      }
      if (big) {
        // Late low crunch instead of another high chime.
        this.noise(0.135 * tail, 0.105, 1050, 0.034 * tail,
          { kind: 'pink', attack: 0.004, endFreq: 290, Q: 0.85 });
        this.duckAmbience(finisher ? 0.28 : 0.40, 0.13 * tail, 0.30 * tail);
      }
    }

    _heavyHit({ step = 1, isHeavy = false, isMega = false, isRetrigger = false, isGhost = false,
                    heatLevel = 0, speed = 1, blocked = false, finisher = false, magnitude = 0, knife = false } = {}) {
      const fast = speed >= 2;
      if (!this._canTrigger('battle_hit', fast ? 16 : 26)) return;

      const tier = Math.min(5, Math.max(0, magnitude | 0));
      const big = isMega || finisher;
      const heavy = isHeavy || big;
      if (this._impacts) {
        this._sampleHit(tier, fast, heavy, blocked, finisher, isRetrigger, isGhost, knife);
        return;
      }
      const heat = Math.min(4, Math.max(0, heatLevel | 0));
      const sp = fast ? 0.76 : 1;

      // 1. Blocked hit: crisp metallic shield deflection (heavier muted thump when blocking big hits).
      if (blocked) {
        const bTail = fast ? 0.72 : 1;
        this.noise(0.044 * bTail, 0.092, 3250, 0, {
          kind: 'white', filterType: 'bandpass', attack: 0.001, Q: 1.6, endFreq: 1300
        });
        this.tone(920, 0.115 * bTail, 'triangle', 0.062, 0.002, 650, { attack: 0.002, jitter: 0.02 });
        if ((heavy || tier >= 3) && (this.maxVoices - this.activeVoices) >= 4) {
          // Solid damped shield absorption thud so blocking a massive hit still carries weight.
          this.tone(185, 0.085 * bTail, 'sine', 0.115, 0.003, 78, { attack: 0.003 });
        }
        return;
      }

      const note = this._pentaFreq(261.63, Math.max(0, step - 1) + Math.min(2, heat));
      const room0 = this.maxVoices - this.activeVoices;

      // Rapid back-to-back T4/T5 overlap guard: tighten sub sustain slightly so consecutive nukes stay articulate.
      const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const denseHigh = tier >= 4 && this._lastHighHitTs && (nowMs - this._lastHighHitTs) < 135;
      if (tier >= 4) this._lastHighHitTs = nowMs;
      const subTrim = denseHigh ? 0.74 : 1;

      // Distinct 6-tier sonic archetypes (blind-distinguishable + mobile-speaker 180-600Hz midrange weight).
      // All layers obey maxVoices=30 strictly (no bypassLimit/bypassThrottle); core contact fires first.
      if (tier === 0) {
        // T0 普通: Dry crisp tap / light nick (~85ms; crisp punch on low-number finisher).
        const edgeHz = isGhost ? 1500 : (finisher ? 2650 : 2100) + heat * 80;
        this.noise((finisher ? 0.072 : 0.044) * sp, finisher ? 0.145 : 0.105, edgeHz, 0, {
          kind: 'white', filterType: 'bandpass', attack: 0.001, Q: 1.2, endFreq: 760, jitter: 0.06
        });
        // Midrange crisp body (clearly audible on small phone speakers)
        this.tone(isGhost ? 210 : (finisher ? 245 : 185), (finisher ? 0.095 : 0.068) * sp, 'triangle',
          finisher ? 0.145 : 0.105, 0.002, finisher ? 72 : 80, { attack: 0.002, jitter: 0.04 });
        if (room0 >= 5) {
          const pNote = finisher ? 523.25 : note;
          this.tone(pNote, (finisher ? 0.12 : 0.068) * sp, 'triangle', finisher ? 0.066 : 0.042,
            0.008, pNote * 1.015, { attack: 0.003 });
        }
      } else if (tier === 1) {
        // T1 千: Sharp steel blade slice + focused kick (~135ms).
        const edgeHz = isGhost ? 1680 : (heavy ? 2950 : 2650) + heat * 90;
        this.noise(0.084 * sp, heavy ? 0.165 : 0.135, edgeHz, 0, {
          kind: 'white', filterType: 'bandpass', attack: 0.001, Q: 1.15, endFreq: 860, jitter: 0.06
        });
        // Steel blade midrange bite (290 -> 115Hz)
        this.tone(isGhost ? 235 : 300, 0.092 * sp, 'sawtooth', heavy ? 0.086 : 0.072, 0.002, 112, {
          attack: 0.002, filterFreq: 1550, filterEndFreq: 360, jitter: 0.04
        });
        // Focused kick thump
        this.tone(152, 0.12 * sp, 'sine', heavy ? 0.175 : 0.145, 0.004, 52, {
          attack: 0.004, jitter: 0.035
        });
        if (room0 >= 5) {
          const ring = finisher ? 523.25 : note;
          this.tone(ring, 0.115 * sp, 'triangle', 0.056, 0.011, ring * 1.015, { attack: 0.003 });
        }
      } else if (tier === 2) {
        // T2 万: Blazing heavy cleave + warm fifth + ember crackle (~205ms).
        this.noise(0.115 * sp, heavy ? 0.195 : 0.168, (isGhost ? 1820 : 3100) + heat * 95, 0, {
          kind: 'white', filterType: 'bandpass', attack: 0.001, Q: 0.95, endFreq: 660, jitter: 0.06
        });
        // Gritty midrange ember cleave (phone-speaker weight!)
        this.tone(isGhost ? 245 : 330, 0.132 * sp, 'sawtooth', heavy ? 0.105 : 0.092, 0.002, 92, {
          attack: 0.002, filterFreq: 1850, filterEndFreq: 360, jitter: 0.04
        });
        // Chest-heavy sub thump
        this.tone(162, 0.175 * sp, 'sine', (heavy ? 0.21 : 0.18) + heat * 0.005, 0.004, 42, {
          attack: 0.005, jitter: 0.03
        });
        if (room0 >= 6) {
          const ring = finisher ? 523.25 : note;
          this.tone(ring, 0.155 * sp, 'triangle', 0.066, 0.012, ring * 1.012, { attack: 0.004 });
        }
        if (room0 >= 8) {
          // Warm fifth + short ember crackle bloom
          const fifth = (finisher ? 523.25 : note) * 1.5;
          this.tone(fifth, 0.145 * sp, 'sine', 0.052, 0.022 * sp, fifth, { attack: 0.004 });
          this.noise(0.115 * sp, 0.088, 1280, 0.026 * sp, {
            kind: 'pink', filterType: 'bandpass', attack: 0.004, Q: 0.9, endFreq: 340
          });
        }
      } else if (tier === 3) {
        // T3 百万 (Crimson Nova): Iconic two-stage "CRACK -> DELAYED BLOOM" + brassy mid-punch (~295ms).
        // Stage 1 (0ms): Razor incandescent crack + brassy midrange roar (mobile speaker punch!)
        this.noise(0.125 * sp, 0.215, isGhost ? 2150 : 3850, 0, {
          kind: 'white', filterType: 'bandpass', attack: 0.001, Q: 1.1, endFreq: 780, jitter: 0.05
        });
        this.tone(isGhost ? 230 : 275, 0.175 * sp, 'sawtooth', 0.115, 0.002, 82, {
          attack: 0.002, filterFreq: 2250, filterEndFreq: 380, jitter: 0.035
        });
        // Deep sub-bass drop
        this.tone(172, 0.26 * sp, 'sine', 0.235 + heat * 0.006, 0.004, 34, {
          attack: 0.005, jitter: 0.025
        });
        // Stage 2 (+28ms): Delayed Crimson Nova secondary fiery bloom (unmistakable two-stage signature!)
        if (room0 >= 5) {
          this.noise(0.205 * sp, 0.135, 1380, 0.028 * sp, {
            kind: 'pink', filterType: 'bandpass', attack: 0.006, Q: 0.85, endFreq: 250
          });
        }
        if (room0 >= 7) {
          // Warm crimson power octave + fifth chord
          const root = (finisher ? 523.25 : note) * 0.5;
          this.tone(root * 2, 0.22 * sp, 'triangle', 0.072, 0.016, root * 2.02, { attack: 0.004 });
          if (room0 >= 9) {
            this.tone(root * 3, 0.23 * sp, 'sine', 0.062, 0.034 * sp, root * 3.015, { attack: 0.005 });
          }
        }
        this.duckAmbience(0.42, 0.12 * sp, 0.28 * sp);
      } else if (tier === 4) {
        // T4 亿 (Astral Rift): "SHING-ZAP (0ms) ... +9ms SEISMIC THUNDER + CRYSTALLINE ELECTRIC SHIMMER" (~390ms).
        // Voice priority: 1) razor crack contact, 2) midrange phone-speaker thunder, 3) seismic sub, 4) space-tear zap.
        this.noise(0.135 * sp, 0.215, 4550, 0, {
          kind: 'white', filterType: 'bandpass', attack: 0.001, Q: 1.25, endFreq: 1050, jitter: 0.05
        });
        const gap = 0.009 * sp;
        this.tone(315, 0.20 * sp, 'sawtooth', 0.115, gap, 102, {
          attack: 0.003, filterFreq: 2550, filterEndFreq: 420, jitter: 0.03
        });
        this.tone(190, 0.35 * sp * subTrim, 'sine', 0.255, gap, 28, {
          attack: 0.004, jitter: 0.02
        });
        this.tone(isGhost ? 1950 : 2750, 0.062 * sp, 'sawtooth', 0.088, 0, 420, {
          attack: 0.001, filterFreq: 5200, filterEndFreq: 880, jitter: 0.03
        });
        // +24ms: Electric rift crackle
        if (room0 >= 6) {
          this.noise(0.22 * sp, 0.12, 2350, 0.024 * sp, {
            kind: 'pink', filterType: 'bandpass', attack: 0.004, Q: 2.1, endFreq: 440
          });
        }
        // High crystalline astral shimmer (sits cleanly above midrange so rapid hits never turn muddy!)
        const crystalRoot = finisher ? 523.25 : this._pentaFreq(392, Math.max(0, step - 1) % 6);
        if (room0 >= 7) {
          this.tone(crystalRoot * 2, 0.31 * sp, 'triangle', 0.068, 0.018 * sp, crystalRoot * 2.012, { attack: 0.004 });
        }
        if (room0 >= 10) {
          this.tone(crystalRoot * 3, 0.34 * sp, 'sine', 0.058, 0.046 * sp, crystalRoot * 3.01, { attack: 0.006 });
        }
        this.duckAmbience(0.28, 0.17 * sp, 0.38 * sp);
      } else {
        // T5 万亿 (Sovereign Cataclysm): "REALITY-SPLIT FLASH (0ms) ... +15ms TECTONIC QUAKE + IMPERIAL WAR-BELL + CELESTIAL SHIMMER" (~520ms).
        // Voice priority: 1) reality-split transient, 2) midrange phone-speaker punch, 3) tectonic sub, 4) celestial sword shriek.
        this.noise(0.125 * sp, 0.225, 5300, 0, {
          kind: 'white', filterType: 'highpass', attack: 0.001, endFreq: 1350, jitter: 0.04
        });
        const gap = 0.015 * sp;
        // Saturated low-mid punch (265 -> 86Hz) ensures huge authority on phone speakers even under tight voice budgets!
        this.tone(265, 0.24 * sp, 'sawtooth', 0.122, gap, 86, {
          attack: 0.003, filterFreq: 2450, filterEndFreq: 420, jitter: 0.025
        });
        this.tone(215, 0.47 * sp * subTrim, 'sine', 0.275, gap, 24, {
          attack: 0.004, jitter: 0.018
        });
        this.tone(isGhost ? 2350 : 3550, 0.068 * sp, 'sawtooth', 0.086, 0, 660, {
          attack: 0.001, filterFreq: 6200, filterEndFreq: 1150, jitter: 0.025
        });
        // Rumbling brown-noise earthquake tail
        if (room0 >= 6) {
          this.noise(0.35 * sp * subTrim, 0.165, 520, gap + 0.005, {
            kind: 'brown', filterType: 'lowpass', attack: 0.006, endFreq: 105
          });
        }
        // Imperial Cathedral War-Bell (metallic inharmonic strike + majestic pure sovereign fundamental!)
        const bellBase = finisher ? 261.63 : 293.66; // C4 or D4 — rich midrange bell fundamental audible on ANY speaker!
        if (room0 >= 7) {
          this.tone(bellBase, 0.46 * sp, 'triangle', 0.095, gap + 0.004, bellBase * 0.996, {
            attack: 0.003, filterFreq: 2200, filterEndFreq: 680
          });
        }
        if (room0 >= 9) {
          // Short inharmonic bronze bell clang (2.756x partial) that gives unmistakable royal gong timbre!
          this.tone(bellBase * 2.756, 0.17 * sp, 'sine', 0.056, gap + 0.004, bellBase * 2.74, { attack: 0.002 });
        }
        // Celestial golden crown shimmer arpeggio (sparkling high harmonics that stay crystal clear!)
        if (room0 >= 11) {
          this.tone(bellBase * 4, 0.36 * sp, 'sine', 0.056, 0.044 * sp, bellBase * 4.01, { attack: 0.005 });
          this.tone(bellBase * 6, 0.40 * sp, 'sine', 0.048, 0.084 * sp, bellBase * 6.015, { attack: 0.006 });
        }
        this.duckAmbience(0.18, 0.22 * sp, 0.48 * sp);
      }

      // Low-number finisher crisp extra flourish (T0-T2): decisive C-G resolution + subtle ducking.
      if (finisher && tier <= 2) {
        const roomNow = this.maxVoices - this.activeVoices;
        if (roomNow >= 5) {
          this.tone(783.99, 0.145 * sp, 'sine', 0.068, 0.020 * sp, 783.99, { attack: 0.003 });
        }
        if (roomNow >= 7) {
          this.noise(0.105 * sp, 0.095, 1450, 0.022 * sp, {
            kind: 'pink', filterType: 'bandpass', attack: 0.003, endFreq: 380, Q: 1.0
          });
        }
        this.duckAmbience(0.36, 0.10 * sp, 0.24 * sp);
      }

      // Signature Retrigger (追打) audible cue: crisp delayed harmonic snap so follow-up hits pop out in the mix.
      if (isRetrigger && (this.maxVoices - this.activeVoices) >= 5) {
        const rtNote = (finisher ? 523.25 : note) * (tier >= 4 ? 2 : 1.5);
        this.tone(rtNote, 0.105 * sp, 'triangle', 0.062, 0.026 * sp, rtNote * 1.08, { attack: 0.002, jitter: 0.015 });
      }

      // Ghost (幽灵/影袭) ethereal hollow overtone signature.
      if (isGhost && (this.maxVoices - this.activeVoices) >= 6) {
        this.tone(note * 1.498, 0.13 * sp, 'sine', 0.045, 0.014, note * 1.25, { attack: 0.008 });
      }
    }

    playRelicTick({ step = 0, isMult = false, heatLevel = 0, speed = 1, final = false, isGrowth = false } = {}) {
      // Budget for a full hit even at 2x. Growth events often arrive in a single frame.
      const room = this.maxVoices - this.activeVoices - 6;
      const fast = speed >= 2;
      const tail = fast ? 0.64 : 1;
      if (isGrowth) {
        if (room < 2 || !this._canTrigger('relic_growth', 85)) return;
        this.tone(523.25, 0.074 * tail, 'sine', 0.057, 0, 659.25, { attack: 0.004 });
        this.tone(783.99, 0.103 * tail, 'sine', 0.049, 0.035 * tail, 783.99, { attack: 0.004 });
        return;
      }
      if (room < 1 || !this._canTrigger('relic_tick', fast ? 12 : 24)) return;

      // Long chains repeat the upper part of the scale instead of pinning the top note.
      const degree = step < 8 ? step : 5 + (step - 8) % 4;
      const base = this._pentaFreq(392, degree);
      const gain = 0.069 + Math.min(4, heatLevel) * 0.003 + (final ? 0.012 : 0);
      this.tone(base, (final ? 0.118 : 0.074) * tail, 'triangle', gain, 0,
        base * (isMult ? 1.045 : 1.012), { attack: 0.002, jitter: 0.006 });
      if (room >= 2) {
        if (isMult) {
          this.tone(base * 1.5, 0.098 * tail, 'sine', 0.057, 0.009 * tail, base * 1.5, { attack: 0.003 });
        } else {
          this.noise(0.031 * tail, 0.06, 2450 + degree * 85, 0, { attack: 0.001, Q: 1.5, endFreq: 1200 });
        }
      }
      if (final && room >= 3) {
        this.tone(base * 0.5, 0.114 * tail, 'triangle', 0.067, 0.01 * tail, base * 0.5, { attack: 0.003 });
      }
    }

    // Iconic flame-ignition whoosh when scoring crosses Heat Lv.2 (Orange Flame), Lv.3 (Blue Overkill), Lv.4 (Eclipse)
    playHeatIgnite(level = 2) {
      if (!this._canTrigger(`heat_${level}`, 260)) return;
      const isBlue = level >= 3;
      const isSuper = level >= 4;
      // Rising fire rush whoosh
      this.noise(isSuper ? 0.42 : 0.30, isSuper ? 0.16 : 0.12, isBlue ? 900 : 620, 0, {
        kind: 'pink',
        filterType: 'bandpass',
        endFreq: isSuper ? 3600 : isBlue ? 2900 : 1900,
        Q: 1.3
      });
      if (this.impactMode === 'classic') {
        this.tone(isBlue ? 128 : 105, 0.22, 'sine', 0.18, 0, 48);
        // Bright ignition chord
        const notes = isSuper
          ? [587.33, 880, 1174.66, 1760]
          : isBlue
            ? [523.25, 783.99, 1046.5]
            : [440, 659.25];
        notes.forEach((f, idx) => {
          this.tone(f, 0.24, 'triangle', 0.075, 0.02 + idx * 0.035, f * 1.03);
        });
      }
      if (isBlue) this.duckAmbience(0.26, 0.22, 0.42);
    }

    playAmpCast() {
      this.tone(440, 0.12, 'sine', 0.075, 0, 659.25, { jitter: 0.02 });
      this.tone(659.25, 0.18, 'triangle', 0.08, 0.045, 880, { jitter: 0.02 });
      this.noise(0.14, 0.045, 2800, 0.02, { kind: 'white', filterType: 'bandpass', Q: 2.5 });
    }

    playShieldGain() {
      this.tone(523.25, 0.10, 'sine', 0.075, 0, 659.25, { jitter: 0.03 });
      this.tone(783.99, 0.16, 'triangle', 0.065, 0.04, 1046.5, { jitter: 0.02 });
    }

    playShieldBash() {
      this.tone(140, 0.16, 'sine', 0.18, 0, 44, { jitter: 0.04 });
      this.tone(310, 0.12, 'triangle', 0.10, 0, 185, { jitter: 0.04 });
      this.noise(0.11, 0.11, 1200, 0, { kind: 'pink', filterType: 'bandpass', endFreq: 380, Q: 1.5 });
    }

    // Lazily cached short deterministic PCM buffers for 4-tier knife-stack & poison-stack cues.
    // Flat hold playback avoids -18dB/25ms fade collapse, cuts cleanly over BGM, stays short (<200ms),
    // uses only 1 core voice (+ optional crisp accent when room permits), strictly obeys maxVoices = 30.
    _getStackFxBuffer(ctx, kind) {
      if (this._stackFxCtx !== ctx) {
        this._stackFxCtx = ctx;
        this._stackFxPool = Object.create(null);
      }
      if (this._stackFxPool[kind]) return this._stackFxPool[kind];

      const sr = ctx.sampleRate || 44100;
      const tau = Math.PI * 2;
      const specs = {
        knife_g0:  { dur: 0.090, seed: 0x3119 },
        knife_g1:  { dur: 0.122, seed: 0x322b },
        knife_g2:  { dur: 0.156, seed: 0x333d },
        knife_g3:  { dur: 0.194, seed: 0x344f },
        poison_g0: { dur: 0.094, seed: 0x4119 },
        poison_g1: { dur: 0.126, seed: 0x422b },
        poison_g2: { dur: 0.160, seed: 0x433d },
        poison_g3: { dur: 0.198, seed: 0x444f }
      };
      const spec = specs[kind] || specs.knife_g0;
      const len = Math.max(64, Math.floor(sr * spec.dur));
      const buf = ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let sx = spec.seed | 0;
      const rand = () => {
        sx ^= sx << 13; sx ^= sx >>> 17; sx ^= sx << 5;
        return ((sx >>> 0) / 4294967296) * 2 - 1;
      };

      // Crisp metallic blade flick + steel lock snap (zero muddy sub, zero long bell)
      const addBladeDraw = (t0, dur, fAir, fSteel, amp, ringDec = 36) => {
        const i0 = Math.max(0, Math.floor(t0 * sr));
        const i1 = Math.min(len, Math.floor((t0 + dur) * sr));
        const nTot = Math.max(16, i1 - i0);
        const aHp = Math.exp(-tau * (fAir * 0.45) / sr);
        const aLp = Math.exp(-tau * Math.min(sr * 0.44, fAir * 1.6) / sr);
        const airDec = Math.exp(-4.2 / Math.max(16, nTot * 0.42));
        const stDec = Math.exp(-ringDec / sr);
        const stDec2 = Math.exp(-(ringDec * 1.45) / sr);
        let lp = 0, hpP = 0, hpY = 0, eAir = 1, eSt = 1, eSt2 = 1;
        let ph1 = 0, ph2 = 0;
        const dPh1 = (tau * fSteel) / sr;
        const dPh2 = (tau * fSteel * 1.54) / sr;
        for (let i = i0; i < i1; i++) {
          const k = i - i0;
          const n = rand();
          lp = lp * aLp + n * (1 - aLp);
          hpY = aHp * (hpY + lp - hpP);
          hpP = lp;
          const atk = k < 18 ? k / 18 : 1;
          // Razor blade scrape + crisp 2-partial steel glint ("嚓铮!")
          const glint = (Math.sin(ph1) * 0.62 * eSt + Math.sin(ph2) * 0.38 * eSt2);
          ph1 += dPh1 * (1 + 0.08 * eAir);
          ph2 += dPh2;
          data[i] += (hpY * 2.2 * eAir + glint * 0.82) * atk * amp;
          eAir *= airDec;
          eSt *= stDec;
          eSt2 *= stDec2;
        }
      };

      // Tight dry physical lock-in snap for G2/G3 (gives tactile weight without booming!)
      const addLockSnap = (t0, f0, amp) => {
        const i0 = Math.max(0, Math.floor(t0 * sr));
        const i1 = Math.min(len, Math.floor((t0 + 0.028) * sr));
        const dec = Math.exp(-135 / sr);
        let e = 1, ph = 0;
        for (let i = i0; i < i1; i++) {
          const k = i - i0;
          const atk = k < 10 ? k / 10 : 1;
          const f = f0 * (0.58 + 0.42 * e);
          ph += (tau * f) / sr;
          data[i] += (Math.sin(ph) * 0.75 + rand() * 0.25 * e) * e * atk * amp;
          e *= dec;
        }
      };

      // Pressurized venom sizzle + crisp corrosive bubble-pop bursts ("滋啦啵!")
      const addVenomSpray = (t0, dur, fLo, fHi, amp) => {
        const i0 = Math.max(0, Math.floor(t0 * sr));
        const i1 = Math.min(len, Math.floor((t0 + dur) * sr));
        const nTot = Math.max(16, i1 - i0);
        const aHp = Math.exp(-tau * fLo / sr);
        const aLp = Math.exp(-tau * fHi / sr);
        let lp = 0, hpP = 0, hpY = 0;
        for (let i = i0; i < i1; i++) {
          const u = (i - i0) / nTot;
          const n = rand();
          lp = lp * aLp + n * (1 - aLp);
          hpY = aHp * (hpY + lp - hpP);
          hpP = lp;
          const r = u < 0.14 ? (u / 0.14) : (1 - (u - 0.14) / 0.86);
          const env = u < 0.14 ? r : r * Math.sqrt(r);
          data[i] += hpY * 2.5 * env * amp;
        }
      };

      const addAcidPop = (t0, fStart, fEnd, dur, amp) => {
        const i0 = Math.max(0, Math.floor(t0 * sr));
        const i1 = Math.min(len, Math.floor((t0 + dur) * sr));
        const nTot = Math.max(12, i1 - i0);
        const dec = Math.exp(-4.4 / nTot);
        let e = 1, ph = 0;
        for (let i = i0; i < i1; i++) {
          const u = (i - i0) / nTot;
          const f = fStart + (fEnd - fStart) * u;
          ph += (tau * f) / sr;
          const atk = (i - i0) < 8 ? (i - i0) / 8 : 1;
          data[i] += Math.sin(ph) * e * atk * amp;
          e *= dec;
        }
      };

      if (kind === 'knife_g0') {
        // G0 (1-3): single dry crisp steel flick
        addBladeDraw(0, 0.082, 3400, 1520, 1.0, 48);
      } else if (kind === 'knife_g1') {
        // G1 (4-9): quick 2-blade draw & lock ("嚓—铮!")
        addBladeDraw(0, 0.068, 3600, 1420, 0.92, 42);
        addBladeDraw(0.024, 0.092, 4100, 1840, 1.05, 34);
      } else if (kind === 'knife_g2') {
        // G2 (10-49): rapid 3-blade fan draw + tight forged lock ("嚓嚓—锵!")
        addBladeDraw(0, 0.058, 3800, 1380, 0.88, 44);
        addBladeDraw(0.020, 0.068, 4200, 1740, 0.96, 38);
        addBladeDraw(0.040, 0.110, 4700, 2180, 1.12, 26);
        addLockSnap(0.039, 240, 0.72);
      } else if (kind === 'knife_g3') {
        // G3 (>=50): 5-blade razor fan rush slamming into decisive golden-steel clinch (<195ms!)
        addBladeDraw(0, 0.048, 4000, 1320, 0.82, 46);
        addBladeDraw(0.015, 0.052, 4400, 1620, 0.88, 42);
        addBladeDraw(0.030, 0.056, 4800, 1980, 0.94, 38);
        addBladeDraw(0.046, 0.064, 5200, 2360, 1.00, 32);
        addBladeDraw(0.060, 0.128, 5600, 2720, 1.18, 22);
        addLockSnap(0.058, 215, 0.95);
      } else if (kind === 'poison_g0') {
        // G0 (1-9): tight crisp venom squirt + 2 tiny pops
        addVenomSpray(0, 0.072, 1300, 3400, 0.95);
        addAcidPop(0.002, 340, 620, 0.034, 0.78);
        addAcidPop(0.028, 520, 860, 0.026, 0.54);
      } else if (kind === 'poison_g1') {
        // G1 (10-49): brisk corrosive splash + 4 ascending bubble pops
        addVenomSpray(0, 0.105, 1100, 3800, 1.05);
        addAcidPop(0.002, 310, 580, 0.038, 0.86);
        addAcidPop(0.022, 460, 790, 0.032, 0.72);
        addAcidPop(0.046, 640, 1040, 0.028, 0.62);
        addAcidPop(0.070, 820, 1260, 0.026, 0.48);
      } else if (kind === 'poison_g2') {
        // G2 (50-199 / x2): twin acid surge + dense corrosive sizzle + 5 pops
        addVenomSpray(0, 0.088, 950, 4100, 1.02);
        addVenomSpray(0.026, 0.124, 1450, 4800, 1.12);
        addLockSnap(0.024, 210, 0.65);
        addAcidPop(0.002, 290, 560, 0.040, 0.88);
        addAcidPop(0.026, 420, 780, 0.038, 0.82);
        addAcidPop(0.052, 620, 1080, 0.032, 0.70);
        addAcidPop(0.078, 860, 1380, 0.030, 0.56);
        addAcidPop(0.106, 1080, 1620, 0.026, 0.42);
      } else {
        // G3 (>=200): high-pressure toxic rupture + boiling acid cascade (still <200ms!)
        addVenomSpray(0, 0.085, 850, 4400, 1.10);
        addVenomSpray(0.022, 0.165, 1350, 5400, 1.20);
        addLockSnap(0.018, 185, 0.92);
        addLockSnap(0.048, 250, 0.62);
        const freqs = [280, 390, 540, 720, 940, 1180, 1440];
        for (let k = 0; k < freqs.length; k++) {
          const f = freqs[k];
          addAcidPop(0.004 + k * 0.021, f, f * 1.55, 0.030, 0.84 - k * 0.07);
        }
      }

      // Soft headroom + clean peak normalize to 0.88
      let peak = 0;
      for (let i = 0; i < len; i++) {
        const x = data[i] * 0.88;
        const ax = x < 0 ? -x : x;
        const v = x / (1 + ax * 0.40);
        data[i] = v;
        const a = v < 0 ? -v : v;
        if (a > peak) peak = a;
      }
      if (peak > 0.001) {
        const sc = 0.88 / peak;
        for (let i = 0; i < len; i++) data[i] *= sc;
      }
      const fadeN = Math.min(len, Math.floor(sr * 0.004));
      for (let i = 0; i < fadeN; i++) data[len - 1 - i] *= i / fadeN;

      this._stackFxPool[kind] = buf;
      return buf;
    }

    _playStackBuffer(kind, gain) {
      const ctx = this.ensure();
      if (!ctx || !this._canTrigger()) return;
      const buf = this._getStackFxBuffer(ctx, kind);
      this._playSample(buf, 0, buf.duration, gain);
    }

    playKnifeGain(grade = 0) {
      if (this.muted || this.externalMuted || this._backgrounded) return;
      const g = Math.max(0, Math.min(3, grade | 0));
      this._playStackBuffer('knife_g' + g, .165 + g * .04);
      // G3 adds a short crisp golden steel-flash upper ping when voice headroom permits (still <=185ms, <=2 voices!).
      if (g >= 2 && (this.maxVoices - this.activeVoices) >= 6) {
        const hi = g === 3 ? 1760 : 1480;
        this.tone(hi, g === 3 ? 0.115 : 0.085, 'triangle', g === 3 ? 0.056 : 0.042,
          g === 3 ? 0.056 : 0.038, hi * 1.18, { attack: 0.0015 });
      }
    }

    playPoisonApply(grade = 0) {
      if (this.muted || this.externalMuted || this._backgrounded) return;
      const g = Math.max(0, Math.min(3, grade | 0));
      this._playStackBuffer('poison_g' + g, g === 0 ? .16 : .155 + g * .04);
      // G3 adds a tight low-mid corrosive thump accent when headroom permits (keeps total <=2 voices & <200ms).
      if (g === 3 && (this.maxVoices - this.activeVoices) >= 6) {
        this.tone(175, 0.095, 'triangle', 0.072, 0.016, 82, { attack: 0.002 });
      }
    }

    playPoisonDetonate() {
      this.tone(128, 0.22, 'sine', 0.20, 0, 38, { jitter: 0.04 });
      this.tone(240, 0.18, 'sawtooth', 0.085, 0, 92, { filterFreq: 950, filterEndFreq: 220, jitter: 0.05 });
      this.noise(0.22, 0.13, 1800, 0.01, { kind: 'white', filterType: 'bandpass', endFreq: 480, Q: 1.4 });
      this.duckAmbience(0.35, 0.14, 0.30);
    }

    playBreakStun() {
      // Armor shatter + triumphant major chord
      this.noise(0.22, 0.18, 3600, 0, { kind: 'white', filterType: 'highpass', endFreq: 900, bypassThrottle: true });
      this.tone(150, 0.24, 'sine', 0.22, 0, 36, { bypassLimit: true });
      this.tone(523.25, 0.16, 'triangle', 0.10, 0.02, 523.25, { bypassLimit: true });
      this.tone(659.25, 0.18, 'triangle', 0.095, 0.055, 659.25, { bypassLimit: true });
      this.tone(783.99, 0.26, 'sine', 0.11, 0.09, 1046.5, { bypassLimit: true });
      this.duckAmbience(0.22, 0.22, 0.42);
    }

    playThornsHit() {
      this.noise(0.07, 0.085, 2900, 0, { kind: 'white', filterType: 'bandpass', Q: 2.2, jitter: 0.06 });
      this.tone(240, 0.08, 'sawtooth', 0.075, 0, 125, { filterFreq: 1100, jitter: 0.05 });
    }

    playBossWindup(isUlt = false) {
      const f0 = isUlt ? 86 : 108;
      const f1 = isUlt ? 168 : 155;
      this.tone(f0, isUlt ? 0.24 : 0.15, 'sawtooth', isUlt ? 0.11 : 0.08, 0, f1, { filterFreq: 520, filterEndFreq: 1200 });
      this.noise(isUlt ? 0.24 : 0.14, isUlt ? 0.09 : 0.06, 480, 0, { kind: 'brown', filterType: 'lowpass', endFreq: 900 });
      if (isUlt) {
        this.tone(124, 0.22, 'sine', 0.10, 0.04, 210);
        this.duckAmbience(0.22, 0.30, 0.45);
      }
    }

    playBossSlam(isUlt = false, fullBlocked = false) {
      if (fullBlocked) {
        // Resonant arcane hex-shield deflection chime + solid thud
        this.tone(135, 0.14, 'sine', 0.16, 0, 62);
        this.tone(587.33, 0.16, 'triangle', 0.11, 0, 783.99, { jitter: 0.02 });
        this.tone(880, 0.22, 'sine', 0.09, 0.025, 1174.66, { jitter: 0.02 });
        this.noise(0.11, 0.08, 2200, 0, { kind: 'white', filterType: 'bandpass', Q: 2.4 });
        return;
      }
      // Heavy flesh/ground impact
      this.tone(isUlt ? 118 : 105, isUlt ? 0.32 : 0.22, 'sine', isUlt ? 0.26 : 0.21, 0, 28, { bypassLimit: true });
      this.tone(isUlt ? 165 : 145, isUlt ? 0.24 : 0.18, 'sawtooth', isUlt ? 0.12 : 0.095, 0, 44, {
        filterFreq: 850,
        filterEndFreq: 160,
        bypassLimit: true
      });
      this.noise(isUlt ? 0.26 : 0.18, isUlt ? 0.18 : 0.13, 720, 0, {
        kind: 'brown',
        filterType: 'lowpass',
        endFreq: 180,
        bypassThrottle: true
      });
      this.duckAmbience(isUlt ? 0.18 : 0.30, isUlt ? 0.26 : 0.16, 0.40);
    }

    playRevengeHit() {
      this.tone(145, 0.22, 'sine', 0.21, 0, 38);
      this.tone(420, 0.16, 'triangle', 0.10, 0, 680);
      this.noise(0.18, 0.13, 1900, 0, { kind: 'white', filterType: 'bandpass', endFreq: 450 });
      this.duckAmbience(0.30, 0.16, 0.32);
    }

    // Finisher Kill Confirm: massive final impact + shimmering dissolution + coin scatter
    playBossKill() {
      this.duckAmbience(0.15, 0.42, 0.65);
      // Heavy finisher impact boom
      this.tone(132, 0.38, 'sine', 0.26, 0, 26, { bypassLimit: true });
      this.noise(0.28, 0.19, 2400, 0, { kind: 'white', filterType: 'bandpass', endFreq: 320, Q: 0.9, bypassThrottle: true });
      // Ethereal rising victory resonance
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, idx) => {
        this.tone(f, 0.34, 'triangle', 0.075, 0.06 + idx * 0.055, f * 1.015, { bypassLimit: true });
      });
      // Distant dissolving wind & gold coin clink
      this.noise(0.45, 0.07, 1500, 0.12, { kind: 'pink', filterType: 'bandpass', endFreq: 520, Q: 1.8, bypassThrottle: true });
      this.tone(1318.5, 0.11, 'sine', 0.06, 0.30, 1567.98, { bypassLimit: true });
      this.tone(1567.98, 0.16, 'sine', 0.065, 0.37, 2093.0, { bypassLimit: true });
    }

    // Triumphant Settlement Vault Fanfare (plays when the Victory Vault unveils after Boss dissolution)
    playVictoryFanfare(isFinalClear = false) {
      this.duckAmbience(0.28, 0.35, 0.7);
      const notes = isFinalClear
        ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        const delay = idx * 0.068;
        this.tone(f, isFinalClear ? 0.42 : 0.30, 'triangle', 0.078, delay, f * 1.008, { bypassLimit: true });
        this.tone(f * 0.5, 0.28, 'sine', 0.042, delay, f * 0.5, { bypassLimit: true });
      });
    }

    // Staggered Loot Line Reveal Chime (Balatro-style ascending coin clink)
    playLootRowTick(step = 0, isTotal = false) {
      const f = this._pentaFreq(783.99, step);
      if (isTotal) {
        this.tone(1046.5, 0.14, 'triangle', 0.085, 0, 1318.5, { bypassLimit: true });
        this.tone(1318.5, 0.22, 'sine', 0.09, 0.055, 1567.98, { bypassLimit: true });
        this.tone(1567.98, 0.28, 'sine', 0.075, 0.11, 2093.0, { bypassLimit: true });
      } else {
        this.tone(f, 0.09, 'sine', 0.062, 0, f * 1.12, { jitter: 0.015, bypassLimit: true });
        this.tone(f * 1.5, 0.11, 'triangle', 0.042, 0.03, f * 1.52, { jitter: 0.01, bypassLimit: true });
      }
    }

    // Victory Rank Seal Stamp ('S' / 'A' / 'B')
    playRankStamp(rank = 'S') {
      this.tone(118, 0.18, 'sine', 0.18, 0, 44, { bypassLimit: true });
      this.noise(0.11, 0.09, 1100, 0, { kind: 'pink', filterType: 'bandpass', Q: 1.5, bypassThrottle: true });
      const hi = rank === 'S' ? 1567.98 : rank === 'A' ? 1318.5 : 1046.5;
      this.tone(hi, 0.26, 'triangle', 0.075, 0.04, hi * 1.015, { bypassLimit: true });
    }

    // Pack Ceremony SFX
    playPackCharge() {
      this.tone(160, 0.28, 'sine', 0.08, 0, 320);
      this.tone(240, 0.28, 'triangle', 0.05, 0.04, 480);
      this.noise(0.24, 0.05, 900, 0, { kind: 'pink', filterType: 'bandpass', endFreq: 2400, Q: 2.0 });
    }

    playPackTear(hasJackpot = false) {
      this.duckAmbience(0.24, 0.28, 0.45);
      // Crisp foil rip + energy burst
      this.noise(0.18, 0.16, 3200, 0, { kind: 'white', filterType: 'bandpass', endFreq: 1100, Q: 1.2, bypassThrottle: true });
      this.tone(138, 0.24, 'sine', 0.20, 0.04, 42, { bypassLimit: true });
      this.tone(523.25, 0.18, 'triangle', 0.09, 0.06, 783.99, { bypassLimit: true });
      if (hasJackpot) {
        this.tone(783.99, 0.26, 'sine', 0.095, 0.10, 1046.5, { bypassLimit: true });
        this.tone(1046.5, 0.32, 'triangle', 0.08, 0.16, 1318.5, { bypassLimit: true });
      }
    }

    playCardReveal(tier = 'B', index = 0) {
      const base = this._pentaFreq(329.63, index);
      if (tier === 'SSS') {
        this.duckAmbience(.22, .32, .6);
        this.tone(146, .43, 'sine', .22, 0, 46, { bypassLimit: true });
        [196, 293.66, 392].forEach(f => this.tone(f, .92, 'sine', .055, .025, f, { attack: .075 }));
        [392, 493.88, 587.33, 783.99, 1174.66].forEach((f, i) => {
          this.tone(f, .54, 'triangle', .075, i * .047, f * 1.003, { bypassLimit: true });
        });
        this.noise(0.18, 0.08, 3400, 0.02, { kind: 'white', filterType: 'highpass', bypassThrottle: true });
      } else if (tier === 'S') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, 0.20, 'triangle', 0.08, i * 0.045, f * 1.02, { bypassLimit: true });
        });
      } else if (tier === 'A') {
        this.tone(base, 0.13, 'triangle', 0.085, 0, base * 1.06);
        this.tone(base * 1.5, 0.17, 'sine', 0.075, 0.04, base * 1.52);
      } else {
        this.tone(base, 0.10, 'triangle', 0.075, 0, base * 1.05, { jitter: 0.02 });
      }
    }

    // =========================================================================
    // LEGACY & SHARED UI SFX (upgraded with jitter & cleaner envelopes, 100% compatible)
    // =========================================================================

    playPickup() {
      this.tone(310, 0.08, 'triangle', 0.08, 0, 520, { jitter: 0.04 });
      this.tone(580, 0.06, 'sine', 0.065, 0.025, 720, { jitter: 0.03 });
    }

    playDrop() {
      this.tone(175, 0.10, 'sine', 0.14, 0, 82, { jitter: 0.04 });
      this.noise(0.055, 0.065, 580, 0, { kind: 'pink', jitter: 0.06 });
    }

    playCardToss(index = 0) {
      const step = Math.min(4, Math.max(0, index));
      const mul = Math.pow(1.06, step);
      this.noise(0.11, 0.095, 2200 * mul, 0, {
        kind: 'white',
        filterType: 'bandpass',
        endFreq: 640 * mul,
        Q: 1.35,
        bypassThrottle: true
      });
      this.tone(320 * mul, 0.085, 'triangle', 0.075, 0, 135 * mul, { bypassLimit: true });
    }

    playCardFlipDeal(tier = 'C', index = 0) {
      const base = this._pentaFreq(392, index % 5);
      this.noise(0.065, 0.08, 2600, 0, {
        kind: 'white',
        filterType: 'bandpass',
        endFreq: 1150,
        Q: 1.5,
        bypassThrottle: true
      });
      this.tone(base * 0.75, 0.07, 'triangle', 0.07, 0, base, { bypassLimit: true });
      if (tier === 'S' || tier === 'SSS') {
        this.tone(base * 1.5, 0.14, 'sine', 0.075, 0.03, base * 1.54, { bypassLimit: true });
      } else if (tier === 'A') {
        this.tone(base * 1.25, 0.10, 'sine', 0.055, 0.025, base * 1.28, { bypassLimit: true });
      }
    }

    playSlotSnap() {
      this.tone(330, 0.065, 'triangle', 0.075, 0, 440, { jitter: 0.03 });
      this.tone(587.33, 0.13, 'triangle', 0.11, 0.035, 659.25, { jitter: 0.02 });
      this.noise(0.04, 0.045, 1800, 0, { kind: 'white', jitter: 0.06 });
    }

    playSynergy() {
      this.tone(523.25, 0.12, 'triangle', 0.075, 0);
      this.tone(659.25, 0.13, 'triangle', 0.08, 0.06);
      this.tone(783.99, 0.22, 'sine', 0.11, 0.12, 810);
    }

    playDrinkServe() {
      this.tone(1480, 0.11, 'sine', 0.07, 0, 1760, { jitter: 0.03 });
      this.tone(1980, 0.15, 'sine', 0.055, 0.03, 1850, { jitter: 0.03 });
      this.noise(0.20, 0.055, 1800, 0.04, { kind: 'pink' });
      this.tone(420, 0.14, 'triangle', 0.085, 0.11, 620);
    }

    playStampCharge() {
      this.playPackCharge();
    }

    playWaxSlam() {
      this.tone(120, 0.22, 'sine', 0.20, 0, 38);
      this.noise(0.16, 0.14, 480, 0, { kind: 'brown', filterType: 'lowpass' });
      this.tone(240, 0.15, 'triangle', 0.11, 0.04, 160);
      this.tone(523.25, 0.22, 'triangle', 0.08, 0.11, 659.25);
    }

    playSlash() {
      this.noise(0.13, 0.11, 2300, 0, { kind: 'white', filterType: 'bandpass', endFreq: 750, jitter: 0.06 });
      this.tone(440, 0.095, 'sawtooth', 0.08, 0, 145, { filterFreq: 1400, jitter: 0.05 });
    }

    playHit() {
      this.tone(125, 0.13, 'sine', 0.16, 0, 48, { jitter: 0.05 });
      this.noise(0.085, 0.10, 950, 0, { kind: 'white', jitter: 0.06 });
    }

    playCrit() {
      this.tone(145, 0.18, 'sine', 0.20, 0, 40, { jitter: 0.04 });
      this.tone(587.33, 0.10, 'triangle', 0.095, 0, 880, { jitter: 0.02 });
      this.tone(880, 0.20, 'sine', 0.11, 0.05, 1174.66, { jitter: 0.02 });
      this.noise(0.14, 0.12, 2600, 0.015, { kind: 'white', endFreq: 900 });
    }

    playSackBurst() {
      this.tone(115, 0.18, 'sine', 0.18, 0, 48);
      for (let i = 0; i < 6; i++) {
        const f = this._pentaFreq(659.25, i);
        this.tone(f, 0.12, 'triangle', 0.065, 0.05 + i * 0.042, f * 1.15, { jitter: 0.02 });
      }
    }

    playCoin() {
      if (!this._canTrigger('coin', 40)) return;
      this.tone(1174.66, 0.08, 'sine', 0.07, 0, 1567.98, { jitter: 0.025, bypassLimit: true });
      this.tone(1567.98, 0.14, 'triangle', 0.075, 0.045, 1760, { jitter: 0.02, bypassLimit: true });
    }

    playSliderTick(ratio) {
      if (!this._canTrigger('slider', 28)) return;
      this.tone(260 + ratio * 420, 0.032, 'triangle', 0.045, 0, null, { bypassLimit: true });
    }

    playGrumpy() {
      this.tone(180, 0.12, 'sawtooth', 0.07, 0, 120, { filterFreq: 680 });
      this.tone(140, 0.16, 'sawtooth', 0.07, 0.1, 95, { filterFreq: 560 });
    }

    playCheer() {
      this.tone(440, 0.10, 'triangle', 0.07, 0);
      this.tone(554.37, 0.11, 'triangle', 0.075, 0.075);
      this.tone(659.25, 0.22, 'sine', 0.11, 0.15);
    }

    // One short cue per grant. A permanent unlock can follow a simultaneous
    // achievement, but additional drops never mask the unlock's final note.
    playAcquired(kind, tier) {
      const ctx = this.ensure();
      if (!ctx || !this._canTrigger()) return;
      const now = ctx.currentTime;
      const permanent = kind === 'unlock' || kind === 'ascension';
      if (now < this._unlockUntil || (!permanent && now < this._acquireUntil)) return;
      const rare = tier === 'S' || tier === 'SSS';
      if (permanent) {
        // D major: shared opening fifth; rise into a higher register for ascension.
        this.tone(293.66, .23, 'triangle', .078);
        this.tone(440, .22, 'sine', .073, .067);
        this.tone(587.33, .30, 'triangle', .078, .145);
        this.tone(739.99, .36, 'sine', .072, .228);
        this.tone(kind === 'ascension' ? 1174.66 : 880, .46, 'sine', .078, .335);
        this._unlockUntil = now + .52;
      } else if (kind === 'achievement') {
        this.tone(739.99, .14, 'sine', .05);
        this.tone(1108.73, .26, 'sine', .046, .072);
      } else if (kind === 'upgrade') {
        this.tone(293.66, .091, 'triangle', .065, 0, 440);
        this.tone(587.33, .22, 'triangle', .069, .052);
      } else if (kind === 'relic' || kind === 'recruit') {
        const relic = kind === 'relic';
        this.tone(relic ? 880 : 369.99, .13, 'triangle', .061);
        this.tone(relic ? 1318.51 : 587.33, .21, 'sine', .068, .06);
        if (rare) this.tone(relic ? 1760 : 880, .28, 'sine', .046, .123);
      } else {
        return;
      }
      this._acquireUntil = now + (kind === 'achievement' ? .26 : .145);
    }

    playSplash() {
      this.noise(0.18, 0.12, 1400, 0, { kind: 'pink', endFreq: 620 });
      this.tone(360, 0.12, 'triangle', 0.10, 0, 740);
      this.tone(740, 0.16, 'sine', 0.08, 0.05, 520);
    }

    // Iconic Balatro-style pentatonic pitch-rising chime as each Relic slot lights up left-to-right!
    playChainDing(step = 0, isMult = false) {
      const base = this._pentaFreq(523.25, step);
      if (isMult) {
        this.tone(base, 0.14, 'triangle', 0.09, 0, base * 1.06, { jitter: 0.01 });
        this.tone(base * 1.5, 0.19, 'sine', 0.10, 0.028, base * 1.53);
      } else {
        this.tone(base, 0.11, 'triangle', 0.085, 0, base * 1.04, { jitter: 0.01 });
      }
    }

    playError() {
      this.tone(175, 0.12, 'sawtooth', 0.065, 0, 125, { filterFreq: 620 });
    }
  }

  window.MT.sfx = new TavernAudio();
  window.MT.audio = window.MT.sfx;
})();
