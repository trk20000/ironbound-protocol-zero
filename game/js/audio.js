/**
 * IRONBOUND: PROTOCOL ZERO (v2.0 Top-5 Global Tier Expansion)
 * Zero-External-Asset WebAudio Procedural Tactical Synthesizer with:
 *   - True Spatial Stereo Panning (`StereoPannerNode`), `1/r` Distance Attenuation & Wall-Occlusion Low-Pass DSP
 *   - Distinct Exotic Temporary Prototype Weapon Synths (`playTempWeaponFire`)
 *   - Black-Swan Anomaly Sirens (`playAnomalyAlert`), Contraband Mythic Loot Chimes (`playContrabandLoot`),
 *     & Protocol Omega Wager War-Horns (`playOmegaWager`)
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

const TEMP_WEAPON_PROFILES = Object.freeze({
  XR99_SINGULARITY: { carrierStart: 420, carrierEnd: 38, modFreq: 28, modDepth: 140, dur: 0.42, filterFreq: 880, gain: 0.46, wave: 'sine' },
  M404_HELLBORE: { carrierStart: 640, carrierEnd: 120, modFreq: 95, modDepth: 180, dur: 0.24, filterFreq: 2900, gain: 0.40, wave: 'sawtooth' },
  ARC7_TEMPEST: { carrierStart: 1680, carrierEnd: 320, modFreq: 420, modDepth: 650, dur: 0.19, filterFreq: 4200, gain: 0.38, wave: 'square' },
  V12_WIDOWMAKER: { carrierStart: 310, carrierEnd: 780, modFreq: 60, modDepth: 85, dur: 0.21, filterFreq: 2200, gain: 0.36, wave: 'triangle' },
  KV0_CHRONOSHEAR: { carrierStart: 2400, carrierEnd: 88, modFreq: 540, modDepth: 360, dur: 0.34, filterFreq: 4800, gain: 0.50, wave: 'sawtooth' },
  OMEGA1_GODHAMMER: { carrierStart: 1320, carrierEnd: 54, modFreq: 180, modDepth: 290, dur: 0.38, filterFreq: 3400, gain: 0.52, wave: 'sawtooth' }
});

/**
 * Pure deterministic spatial audio math helper (used by both live WebAudio graph and headless Node tests).
 */
export function computeSpatialAudioParams(
  sourceX = 0,
  sourceY = 0,
  listenerX = 0,
  listenerY = 0,
  occluded = false
) {
  const dx = (Number(sourceX) || 0) - (Number(listenerX) || 0);
  const dy = (Number(sourceY) || 0) - (Number(listenerY) || 0);
  const distance = Math.hypot(dx, dy);

  // Stereo pan (-0.95 left .. +0.95 right across 540px half-screen)
  const pan = Number(Math.max(-0.95, Math.min(0.95, dx / 540)).toFixed(4));

  // 1/r inverse-distance attenuation curve (reference 180px, audible out to 1900px)
  const refDist = 180;
  const maxDist = 1900;
  let gain =
    distance >= maxDist
      ? 0.025
      : Math.max(0.03, Math.min(1.0, refDist / (refDist + Math.max(0, distance - 80) * 0.85)));

  if (occluded) {
    gain *= 0.56;
  }
  gain = Number(gain.toFixed(4));

  // Biquad low-pass wall-occlusion & atmospheric HF roll-off cutoff
  const cutoffHz = occluded
    ? Math.max(380, Math.round(680 - Math.min(240, distance * 0.15)))
    : Math.max(2200, Math.round(14500 - Math.min(11500, distance * 5.8)));

  return {
    pan,
    distance: Number(distance.toFixed(2)),
    gain,
    occluded: Boolean(occluded),
    cutoffHz
  };
}

export class TacticalAudioEngine {
  constructor() {
    this.muted = false;
    this.masterVolume = 0.72;
    this.combatIntensity = 0;
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this._noiseBuffer = null;
    this._activeSpatialBus = null;
    this.lastSpatialParams = null;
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
      lastOut = (lastOut + 0.14 * white) / 1.14;
      channel[i] = white * 0.65 + lastOut * 1.1;
    }
    return buffer;
  }

  _outputNode() {
    if (this._activeSpatialBus) return this._activeSpatialBus;
    return this.compressor || this.masterGain || this.ctx?.destination;
  }

  /**
   * Routes any sound callback (or method name) through a 2D spatialized WebAudio sub-chain:
   *   Source -> BiquadFilterNode (low-pass wall occlusion) -> StereoPannerNode -> 1/r Distance Gain -> Compressor
   * Fully backward-compatible & safe in headless Node tests (returns computed spatial telemetry).
   */
  playSpatial(
    fn,
    sourceX = 0,
    sourceY = 0,
    listenerX = 0,
    listenerY = 0,
    occluded = false,
    ...extraArgs
  ) {
    const spatial = computeSpatialAudioParams(sourceX, sourceY, listenerX, listenerY, occluded);
    this.lastSpatialParams = spatial;

    const invokeCallback = () => {
      if (typeof fn === 'function') {
        fn(this);
      } else if (typeof fn === 'string') {
        if (typeof this[fn] === 'function') {
          this[fn](...extraArgs);
        } else if (TEMP_WEAPON_PROFILES[fn]) {
          this.playTempWeaponFire(fn);
        } else {
          this.playGunshot(fn);
        }
      }
    };

    const ctx = this._ensureContext();
    if (!ctx) {
      // Safe headless execution so method arguments & side-effect checks still validate
      invokeCallback();
      return spatial;
    }

    const now = ctx.currentTime;
    const baseOut = this.compressor || this.masterGain || ctx.destination;

    const occlusionFilter = ctx.createBiquadFilter();
    occlusionFilter.type = 'lowpass';
    occlusionFilter.frequency.setValueAtTime(spatial.cutoffHz, now);
    occlusionFilter.Q.setValueAtTime(occluded ? 0.9 : 0.5, now);

    const distGain = ctx.createGain();
    distGain.gain.setValueAtTime(spatial.gain, now);

    let pannerNode = null;
    if (typeof ctx.createStereoPanner === 'function') {
      pannerNode = ctx.createStereoPanner();
      pannerNode.pan.setValueAtTime(spatial.pan, now);
      occlusionFilter.connect(pannerNode);
      pannerNode.connect(distGain);
    } else {
      occlusionFilter.connect(distGain);
    }
    distGain.connect(baseOut);

    const prevBus = this._activeSpatialBus;
    this._activeSpatialBus = occlusionFilter;
    try {
      invokeCallback();
    } finally {
      this._activeSpatialBus = prevBus;
    }

    if (typeof setTimeout === 'function') {
      const timer = setTimeout(() => {
        try {
          occlusionFilter.disconnect();
          if (pannerNode) pannerNode.disconnect();
          distGain.disconnect();
        } catch {
          // Ignore teardown errors
        }
      }, 1500);
      if (timer && typeof timer.unref === 'function') timer.unref();
    }

    return spatial;
  }

  /**
   * Synthesizes weapon-specific procedural ballistic gunfire (delegates exotic prototypes to `playTempWeaponFire`).
   */
  playGunshot(weaponId = 'ASSAULT_RIFLE') {
    if (TEMP_WEAPON_PROFILES[weaponId]) {
      return this.playTempWeaponFire(weaponId);
    }

    const ctx = this._ensureContext();
    if (!ctx) return;

    const profile = GUNSHOT_PROFILES[weaponId] || GUNSHOT_PROFILES.ASSAULT_RIFLE;
    const now = ctx.currentTime;
    const out = this._outputNode();
    const intensityBoost = 1 + this.combatIntensity * 0.12;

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
   * Exotic FM + resonant filter synthesis for all 6 Volatile Temporary Prototype Weapons.
   */
  playTempWeaponFire(weaponId = 'XR99_SINGULARITY') {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const p = TEMP_WEAPON_PROFILES[weaponId] || TEMP_WEAPON_PROFILES.XR99_SINGULARITY;
    const now = ctx.currentTime;
    const out = this._outputNode();

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    carrier.type = p.wave;
    carrier.frequency.setValueAtTime(p.carrierStart, now);
    carrier.frequency.exponentialRampToValueAtTime(Math.max(24, p.carrierEnd), now + p.dur);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(p.modFreq, now);
    modGain.gain.setValueAtTime(p.modDepth, now);
    modGain.gain.exponentialRampToValueAtTime(8, now + p.dur);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(p.filterFreq, now);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(p.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    mod.start(now);
    carrier.start(now);
    mod.stop(now + p.dur + 0.02);
    carrier.stop(now + p.dur + 0.02);

    if (this._noiseBuffer) {
      const burst = ctx.createBufferSource();
      burst.buffer = this._noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(p.filterFreq * 0.75, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(p.gain * 0.55, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur * 0.75);
      burst.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      burst.start(now);
      burst.stop(now + p.dur * 0.75 + 0.01);
    }
  }

  /**
   * Unmistakable Chapter 02 >=62 deg glancing deflection metallic whine & spark ping.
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
   * Black-Swan Mid-Match Anomaly tritone warp siren.
   */
  playAnomalyAlert() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();
    const notes = [311.13, 440.0, 622.25];

    for (let i = 0; i < notes.length; i++) {
      const start = now + i * 0.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(notes[i], start);
      osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.18, start + 0.22);

      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.26);
    }
  }

  /**
   * Shimmering Mythic Contraband Crate / Relic pickup arpeggio chime.
   */
  playContrabandLoot(isMythic = true) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();
    const chord = isMythic ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];

    for (let i = 0; i < chord.length; i++) {
      const start = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(chord[i], start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.29);
    }
  }

  /**
   * Double-or-Nothing Protocol Omega Extraction Wager sub-brass lock horn.
   */
  playOmegaWager() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const out = this._outputNode();

    const horn = ctx.createOscillator();
    const gain = ctx.createGain();
    horn.type = 'sawtooth';
    horn.frequency.setValueAtTime(110, now);
    horn.frequency.linearRampToValueAtTime(220, now + 0.45);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    horn.connect(gain);
    gain.connect(out);
    horn.start(now);
    horn.stop(now + 0.56);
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

  setCombatIntensity(level = 0) {
    this.combatIntensity = Math.max(0, Math.min(1, Number(level) || 0));
    return this.combatIntensity;
  }

  setMuted(bool) {
    this.muted = Boolean(bool);
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.015);
    }
    return this.muted;
  }
}
