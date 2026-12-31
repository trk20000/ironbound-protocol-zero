/**
 * IRONBOUND: PROTOCOL ZERO
 * Zero-External-Asset WebAudio Procedural Tactical Synthesizer
 * Safe headless no-op when `typeof AudioContext === 'undefined'` (Node.js >= 20 ESM tests)
 */

const GUNSHOT_PROFILES = Object.freeze({
  ASSAULT_RIFLE: { freqStart: 195, freqEnd: 58, dur: 0.11, noiseDur: 0.08, filterFreq: 1850, gain: 0.34, wave: 'triangle' },
  BREACH_SHOTGUN: { freqStart: 140, freqEnd: 36, dur: 0.22, noiseDur: 0.19, filterFreq: 1150, gain: 0.48, wave: 'sawtooth' },
  PDW_SMG: { freqStart: 265, freqEnd: 88, dur: 0.075, noiseDur: 0.055, filterFreq: 2400, gain: 0.27, wave: 'triangle' },
  DMR_RIFLE: { freqStart: 230, freqEnd: 52, dur: 0.16, noiseDur: 0.13, filterFreq: 2600, gain: 0.42, wave: 'sawtooth' },
  LMG_SUPPRESSOR: { freqStart: 165, freqEnd: 46, dur: 0.14, noiseDur: 0.11, filterFreq: 1550, gain: 0.38, wave: 'sawtooth' },
  COIL_SNIPER: { freqStart: 980, freqEnd: 64, dur: 0.28, noiseDur: 0.18, filterFreq: 3600, gain: 0.50, wave: 'sawtooth', railHarmonic: true },
  ANTI_MECH_LAUNCHER: { freqStart: 135, freqEnd: 34, dur: 0.26, noiseDur: 0.22, filterFreq: 950, gain: 0.45, wave: 'sine', empChirp: true },
  ROTARY_35MM: { freqStart: 145, freqEnd: 42, dur: 0.15, noiseDur: 0.12, filterFreq: 1400, gain: 0.44, wave: 'sawtooth' }
});

export class TacticalAudioEngine {
  constructor() {
    this.muted = false;
    this.masterVolume = 0.72;
    this.combatIntensity = 0;
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this._noiseBuffer = null;
    this._supported =
      typeof globalThis !== 'undefined' &&
      (typeof globalThis.AudioContext !== 'undefined' ||
        typeof globalThis.webkitAudioContext !== 'undefined');
  }

  _ensureContext() {
    if (!this._supported || this.muted) return null;

    if (!this.ctx) {
      try {
        const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime);

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this._noiseBuffer = this._createNoiseBuffer(1.5);
      } catch {
        this._supported = false;
        this.ctx = null;
        return null;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  _createNoiseBuffer(durationSec = 1.5) {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate || 44100;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const channel = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Blend crisp white transient texture with warm tactical low-mid body
      lastOut = (lastOut + 0.14 * white) / 1.14;
      channel[i] = white * 0.65 + lastOut * 1.1;
    }
    return buffer;
  }

  _outputNode() {
    return this.compressor || this.masterGain || this.ctx?.destination;
  }

  /**
   * Synthesizes weapon-specific procedural ballistic gunfire.
   */
  playGunshot(weaponId = 'ASSAULT_RIFLE') {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const profile = GUNSHOT_PROFILES[weaponId] || GUNSHOT_PROFILES.ASSAULT_RIFLE;
    const now = ctx.currentTime;
    const out = this._outputNode();
    const intensityBoost = 1 + this.combatIntensity * 0.12;

    // 1. Punchy body punch oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = profile.wave;
    osc.frequency.setValueAtTime(profile.freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, profile.freqEnd), now + profile.dur);

    oscGain.gain.setValueAtTime(profile.gain * intensityBoost, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + profile.dur);

    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + profile.dur + 0.01);

    // 2. Supersonic propellant crack (filtered noise burst)
    if (this._noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(profile.filterFreq, now);
      filter.Q.setValueAtTime(0.85, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(profile.gain * 0.9, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + profile.noiseDur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + profile.noiseDur + 0.01);
    }

    // 3. Hyper-velocity rail harmonic ring for COIL_SNIPER
    if (profile.railHarmonic) {
      const ring = ctx.createOscillator();
      const rGain = ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(2150, now);
      ring.frequency.exponentialRampToValueAtTime(620, now + 0.26);
      rGain.gain.setValueAtTime(0.22, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      ring.connect(rGain);
      rGain.connect(out);
      ring.start(now);
      ring.stop(now + 0.27);
    }

    // 4. EMP arc chirp for ANTI_MECH_LAUNCHER
    if (profile.empChirp) {
      const emp = ctx.createOscillator();
      const eGain = ctx.createGain();
      emp.type = 'square';
      emp.frequency.setValueAtTime(520, now);
      emp.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
      eGain.gain.setValueAtTime(0.14, now);
      eGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      emp.connect(eGain);
      eGain.connect(out);
      emp.start(now);
      emp.stop(now + 0.16);
    }
  }

  /**
   * Unmistakable Chapter 02 >=62° glancing deflection metallic whine & spark ping.
   */
  playRicochet() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();
    const pitchJitter = 0.92 + Math.random() * 0.18;

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const gain = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(2650 * pitchJitter, now);
    carrier.frequency.exponentialRampToValueAtTime(1180 * pitchJitter, now + 0.08);
    carrier.frequency.exponentialRampToValueAtTime(1760 * pitchJitter, now + 0.22);

    mod.type = 'triangle';
    mod.frequency.setValueAtTime(380, now);
    modGain.gain.setValueAtTime(420, now);
    modGain.gain.exponentialRampToValueAtTime(20, now + 0.22);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(out);

    mod.start(now);
    carrier.start(now);
    mod.stop(now + 0.25);
    carrier.stop(now + 0.25);
  }

  /**
   * Multi-layered concussion pressure wave + low-pass debris rumble.
   */
  playExplosion(intensity = 1.0) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const clamped = Math.max(0.2, Math.min(2.0, Number(intensity) || 1.0));
    const now = ctx.currentTime;
    const out = this._outputNode();
    const dur = 0.45 + clamped * 0.35;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + dur);
    subGain.gain.setValueAtTime(0.52 * Math.min(1.25, clamped), now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + dur + 0.02);

    if (this._noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuffer;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(920 * clamped, now);
      lowpass.frequency.exponentialRampToValueAtTime(140, now + dur);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.46 * Math.min(1.25, clamped), now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      noise.connect(lowpass);
      lowpass.connect(nGain);
      nGain.connect(out);
      noise.start(now);
      noise.stop(now + dur + 0.02);
    }
  }

  /**
   * Heavy Vanguard Frame hydraulic myomer servo whine + 45-ton steel deck impact.
   */
  playMechStep() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();

    // Servo actuator pre-whine
    const servo = ctx.createOscillator();
    const sGain = ctx.createGain();
    servo.type = 'triangle';
    servo.frequency.setValueAtTime(260, now);
    servo.frequency.linearRampToValueAtTime(340, now + 0.05);
    sGain.gain.setValueAtTime(0.08, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    servo.connect(sGain);
    sGain.connect(out);
    servo.start(now);
    servo.stop(now + 0.08);

    // Footfall impact thud
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(76, now + 0.04);
    thud.frequency.exponentialRampToValueAtTime(26, now + 0.22);
    tGain.gain.setValueAtTime(0.32, now + 0.04);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    thud.connect(tGain);
    tGain.connect(out);
    thud.start(now + 0.04);
    thud.stop(now + 0.24);
  }

  /**
   * Exo-Rig 90-99% Redline Active Coolant Purge steam vent (or missed-bracket lockout buzz).
   */
  playCoolantPurge(success = true) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();

    if (success) {
      if (this._noiseBuffer) {
        const steam = ctx.createBufferSource();
        steam.buffer = this._noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400, now);
        bp.frequency.exponentialRampToValueAtTime(680, now + 0.38);
        bp.Q.setValueAtTime(1.4, now);

        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.34, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.40);

        steam.connect(bp);
        bp.connect(sGain);
        sGain.connect(out);
        steam.start(now);
        steam.stop(now + 0.42);
      }

      // Confirmation harmonic double-chime
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(660, now);
      chime.frequency.setValueAtTime(990, now + 0.07);
      cGain.gain.setValueAtTime(0.18, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      chime.connect(cGain);
      cGain.connect(out);
      chime.start(now);
      chime.stop(now + 0.23);
    } else {
      // Thermal vent lockout fault buzz
      const buzz = ctx.createOscillator();
      const bGain = ctx.createGain();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime(175, now);
      buzz.frequency.setValueAtTime(130, now + 0.09);
      bGain.gain.setValueAtTime(0.22, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      buzz.connect(bGain);
      bGain.connect(out);
      buzz.start(now);
      buzz.stop(now + 0.21);
    }
  }

  /**
   * Meridian Defense Array atmospheric laser telegraph descending into kinetic tungsten impact.
   */
  playOrbitalStrike() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();

    // Descending orbital reentry whistle
    const beam = ctx.createOscillator();
    const bGain = ctx.createGain();
    beam.type = 'sawtooth';
    beam.frequency.setValueAtTime(1550, now);
    beam.frequency.exponentialRampToValueAtTime(95, now + 0.55);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, now);

    bGain.gain.setValueAtTime(0.24, now);
    bGain.gain.linearRampToValueAtTime(0.36, now + 0.50);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    beam.connect(lp);
    lp.connect(bGain);
    bGain.connect(out);
    beam.start(now);
    beam.stop(now + 0.60);

    // Follow-up hyper-kinetic impact boom
    this.playExplosion(1.65);
  }

  /**
   * Match Phase Escalation / Protocol Zero Ring Purge brassy klaxon alert.
   */
  playPhaseAlert() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();

    for (let pulse = 0; pulse < 2; pulse++) {
      const start = now + pulse * 0.34;
      const horn = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      horn.type = 'sawtooth';
      horn.frequency.setValueAtTime(220, start);
      horn.frequency.linearRampToValueAtTime(440, start + 0.14);
      horn.frequency.linearRampToValueAtTime(330, start + 0.28);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, start);

      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.30);

      horn.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      horn.start(start);
      horn.stop(start + 0.31);
    }
  }

  /**
   * Cassette-futurist titanium tactical switch blip.
   */
  playUiClick() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1280, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.028);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /**
   * Adjusts dynamic combat audio intensity scalar (0..1).
   */
  setCombatIntensity(level = 0) {
    this.combatIntensity = Math.max(0, Math.min(1, Number(level) || 0));
    return this.combatIntensity;
  }

  /**
   * Toggles mute cleanly without tearing down the WebAudio graph.
   */
  setMuted(bool) {
    this.muted = Boolean(bool);
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.015);
    }
    return this.muted;
  }
}
