/**
 * IRONBOUND: PROTOCOL ZERO v2.0 -- 3-Phase Match Loop, Unpredictable Black-Swan Anomaly Director,
 * Double-or-Nothing Protocol Omega Extraction Wager & VIP Vanguard Prime Reward Engine.
 */

import {
  GAME_CONFIG,
  ANOMALIES,
  ANOMALY_LIST,
  TEMP_WEAPONS,
  TEMP_WEAPON_LIST
} from './constants.js';
import { STAGES } from './stages.js';

const BLACKBOX_INSURANCE_RATE = (GAME_CONFIG && typeof GAME_CONFIG.blackboxInsuranceRate === 'number')
  ? GAME_CONFIG.blackboxInsuranceRate
  : 0.35;

const VIP_BLACKBOX_INSURANCE_RATE = (GAME_CONFIG && typeof GAME_CONFIG.vipBlackboxInsuranceRate === 'number')
  ? GAME_CONFIG.vipBlackboxInsuranceRate
  : 0.50;

const OMEGA_WAGER_MULTIPLIER = (GAME_CONFIG && typeof GAME_CONFIG.omegaWagerMultiplier === 'number')
  ? GAME_CONFIG.omegaWagerMultiplier
  : 2.5;

const WEEKLY_AC_CAP = (GAME_CONFIG && typeof GAME_CONFIG.weeklyAcCap === 'number')
  ? GAME_CONFIG.weeklyAcCap
  : 350;

export const PACE_CONFIGS = {
  TACTICAL_FAST: {
    id: 'TACTICAL_FAST',
    label: '6-Min Tactical Fast',
    phaseDurations: { 1: 90, 2: 150, 3: 120 },
    extractionHoldSec: 18,
    raidTargetDurationSec: 540,
    raidEscapeHoldSec: 6
  },
  SIMULATION_26M: {
    id: 'SIMULATION_26M',
    label: '26-Min Full GDD Simulation',
    phaseDurations: { 1: 420, 2: 720, 3: 420 },
    extractionHoldSec: 75,
    raidTargetDurationSec: 2400,
    raidEscapeHoldSec: 12
  }
};

export const PHASE_TITLES = {
  1: 'Phase 1: Recon & Orbital Insertion',
  2: 'Phase 2: Sector Control & Mechanized Escalation',
  3: 'Phase 3: Protocol Zero Collapse & Contested Extraction'
};

export const RAID_ENCOUNTER_TITLES = {
  1: 'Encounter 1: The Kessler Gauntlet',
  2: 'Encounter 2: Twin Conduit Synchronization',
  3: 'Encounter 3: ARCHON-ZERO -- Swarm Sovereign'
};

function emitDirectorEvent(events, payload) {
  if (!payload) return;
  if (Array.isArray(events)) events.push(payload);
  else if (typeof events === 'function') events(payload);
}

function normalizeSquadList(playerSquad) {
  if (!playerSquad) return [];
  if (Array.isArray(playerSquad)) return playerSquad.filter(Boolean);
  if (Array.isArray(playerSquad.members)) return playerSquad.members.filter(Boolean);
  if (Array.isArray(playerSquad.operators)) return playerSquad.operators.filter(Boolean);
  return [];
}

function isOperatorStanding(op) {
  if (!op) return false;
  if (op.alive === false) return false;
  if (typeof op.hp === 'number' && op.hp <= 0 && op.downed !== true) return false;
  if (op.downed === true) return false;
  return true;
}

export class MatchDirector {
  constructor(options = {}) {
    this.paceMode = options.paceMode === 'SIMULATION_26M' ? 'SIMULATION_26M' : 'TACTICAL_FAST';
    this.stageId = 'tartarus';
    this.mode = 'PVPVE';
    this.rankedMode = Boolean(options.rankedMode);
    this.isVipPrime = Boolean(options.isVipPrime || options.vipActive);
    this.currentRankSR = typeof options.currentRankSR === 'number' ? options.currentRankSR : 1200;
    this.weeklyEarnedAC = typeof options.weeklyEarnedAC === 'number' ? options.weeklyEarnedAC : 0;

    this.phase = 1;
    this.phaseName = PHASE_TITLES[1];
    this.raidEncounter = 1;
    this.escapeRunActive = false;
    this.escapeRemainingSec = 120;

    this.elapsedSec = 0;
    this.phaseElapsedSec = 0;
    this.phaseRemainingSec = PACE_CONFIGS[this.paceMode].phaseDurations[1];
    this.totalMatchDurationSec = 360;

    this.collapseCenter = { x: 1200, y: 1200 };
    this.collapseCenterX = 1200;
    this.collapseCenterY = 1200;
    this.initialCollapseRadius = 1900;
    this.minCollapseRadius = 260;
    this.collapseRadius = 1900;
    this.collapseDps = 0;

    this.activeObjectives = [];
    this.extractionTimer = 0;
    this.extractionElapsedSec = 0;
    this.extractionHoldDurationSec = PACE_CONFIGS[this.paceMode].extractionHoldSec;
    this.extractionProgress = 0;
    this.extractionActive = false;
    this.activeExtractionZoneId = null;

    // v2.0 Unpredictable Black-Swan Anomaly & Protocol Omega Wager state
    this.scheduledAnomalies = [];
    this.activeAnomalies = [];
    this.triggeredAnomalies = [];
    this.omegaWagerActive = false;
    this.omegaWagerAvailable = false;
    this.swarmFrenzyMultiplier = 1.0;

    this.heavyDropLaneGreen = false;
    this.bossSpawned = false;
    this.matchOutcome = null;
    this.lastRewards = null;

    this.stats = this._createFreshStats();
  }

  _createFreshStats() {
    return {
      kills: 0,
      assists: 0,
      revives: 0,
      mechKills: 0,
      bossKills: 0,
      relaysCaptured: 0,
      vaultsBreached: 0,
      bunkersOpened: 0,
      zpcCollected: 0,
      scrapCollected: 0,
      aegisCreditsFound: 0,
      warMedalsFound: 0,
      contrabandLooted: 0,
      relicsUnlocked: [],
      intactMechExtracted: false,
      combosTriggered: 0,
      raidEncountersCleared: 0,
      phaseReached: 1,
      omegaWagerWon: false
    };
  }

  /**
   * Rolls 2 non-repeating Mid-Match Black-Swan Anomalies (or applies VIP Custom Lobby overrides)
   */
  _rollMatchAnomalies(options = {}) {
    const midMatchPool = (ANOMALY_LIST || Object.values(ANOMALIES || {}))
      .map((a) => a.id)
      .filter((id) => id !== 'OMEGA_EXTRACTION_WAGER');

    const picked = [];
    const forced = Array.isArray(options.forcedAnomalies)
      ? options.forcedAnomalies
      : (options.customAnomaly && options.customAnomaly !== 'RANDOM' ? [options.customAnomaly] : []);

    for (const id of forced) {
      if (id && ANOMALIES && ANOMALIES[id] && !picked.includes(id)) {
        picked.push(id);
      }
    }

    const available = midMatchPool.filter((id) => !picked.includes(id));
    while (picked.length < 2 && available.length > 0) {
      const idx = Math.floor(Math.random() * available.length);
      picked.push(available.splice(idx, 1)[0]);
    }

    const t1 = Math.round(this.totalMatchDurationSec * 0.28);
    const t2 = Math.round(this.totalMatchDurationSec * 0.58);

    return picked.slice(0, 2).map((id, i) => ({
      id,
      triggerAtSec: i === 0 ? t1 : t2,
      triggered: false
    }));
  }

  /**
   * Initializes or restarts a match on any of the 12 stages
   */
  startMatch(stageId = 'tartarus', options = {}) {
    const cleanId = String(stageId || 'tartarus').toLowerCase();
    const stageMeta = STAGES[cleanId] || STAGES.tartarus;

    if (options.paceMode === 'SIMULATION_26M' || options.paceMode === 'TACTICAL_FAST') {
      this.paceMode = options.paceMode;
    }
    if (typeof options.rankedMode === 'boolean') this.rankedMode = options.rankedMode;
    if (typeof options.isVipPrime === 'boolean') this.isVipPrime = options.isVipPrime;
    else if (typeof options.vipActive === 'boolean') this.isVipPrime = options.vipActive;
    if (typeof options.currentRankSR === 'number') this.currentRankSR = options.currentRankSR;
    if (typeof options.weeklyEarnedAC === 'number') this.weeklyEarnedAC = options.weeklyEarnedAC;

    const pace = PACE_CONFIGS[this.paceMode];
    this.stageId = stageMeta.id;
    this.mode = stageMeta.mode;

    this.phase = 1;
    this.raidEncounter = 1;
    this.escapeRunActive = false;
    this.escapeRemainingSec = 120;

    this.elapsedSec = 0;
    this.phaseElapsedSec = 0;

    if (this.mode === 'RAID') {
      this.phaseName = RAID_ENCOUNTER_TITLES[1];
      this.totalMatchDurationSec = pace.raidTargetDurationSec;
      this.phaseRemainingSec = Math.round(pace.raidTargetDurationSec / 3);
      this.heavyDropLaneGreen = true;
      this.extractionHoldDurationSec = pace.raidEscapeHoldSec;
    } else {
      this.phaseName = PHASE_TITLES[1];
      this.phaseRemainingSec = pace.phaseDurations[1];
      this.totalMatchDurationSec =
        pace.phaseDurations[1] + pace.phaseDurations[2] + pace.phaseDurations[3];
      this.heavyDropLaneGreen = false;
      this.extractionHoldDurationSec = pace.extractionHoldSec;
    }

    const worldWidth = (options.world && options.world.width) || stageMeta.width || 2400;
    const worldHeight = (options.world && options.world.height) || stageMeta.height || 2400;

    this.collapseCenter = { x: Math.round(worldWidth / 2), y: Math.round(worldHeight / 2) };
    this.collapseCenterX = this.collapseCenter.x;
    this.collapseCenterY = this.collapseCenter.y;
    this.initialCollapseRadius = Math.round(Math.hypot(worldWidth, worldHeight) * 0.62);
    this.minCollapseRadius = 240;
    this.collapseRadius = this.initialCollapseRadius;
    this.collapseDps = 0;

    this.extractionTimer = 0;
    this.extractionElapsedSec = 0;
    this.extractionProgress = 0;
    this.extractionActive = false;
    this.activeExtractionZoneId = null;

    this.omegaWagerActive = false;
    this.omegaWagerAvailable = false;
    this.swarmFrenzyMultiplier = 1.0;
    this.activeAnomalies = [];
    this.triggeredAnomalies = [];
    this.scheduledAnomalies = this._rollMatchAnomalies(options);

    this.bossSpawned = false;
    this.matchOutcome = null;
    this.lastRewards = null;
    this.stats = this._createFreshStats();

    this.activeObjectives = this._buildObjectives(options.world || null);
    return this;
  }

  /**
   * Triggers one of the 8 Mid-Match Black-Swan Twist Anomalies immediately
   */
  triggerAnomaly(anomalyId, world, playerSquad = [], enemyDirector = null, mechSystem = null, events = null) {
    const spec = ANOMALIES && ANOMALIES[anomalyId];
    if (!spec) return null;

    const entry = {
      id: spec.id,
      code: spec.code,
      name: spec.name,
      headline: spec.headline,
      accentColor: spec.accentColor,
      durationSec: spec.durationSec || 45,
      remainingSec: spec.durationSec || 45,
      startedAtSec: this.elapsedSec,
      active: true
    };
    this.activeAnomalies.push(entry);
    if (!this.triggeredAnomalies.includes(spec.id)) {
      this.triggeredAnomalies.push(spec.id);
    }

    const squad = normalizeSquadList(playerSquad);

    switch (spec.id) {
      case 'CONTRABAND_DROP': {
        if (world && typeof world.spawnContrabandCrate === 'function') {
          const zones = world.contrabandDropZones || [];
          const zone = zones[this.triggeredAnomalies.length % Math.max(1, zones.length)]
            || { x: world.width * 0.5, y: world.height * 0.35 };
          const weapons = TEMP_WEAPON_LIST && TEMP_WEAPON_LIST.length > 0
            ? TEMP_WEAPON_LIST
            : Object.values(TEMP_WEAPONS || {});
          const pick = weapons[Math.floor(Math.random() * Math.max(1, weapons.length))];
          const crate = world.spawnContrabandCrate({
            x: zone.x,
            y: zone.y,
            weaponId: pick ? pick.id : 'XR99_SINGULARITY',
            scrapBonus: 150,
            source: 'CONTRABAND_DROP'
          });
          entry.crateId = crate.id;
          entry.x = crate.x;
          entry.y = crate.y;
        }
        break;
      }

      case 'DOUBLE_AGENT_HVT': {
        const sx = world ? Math.round(world.width * 0.72) : 1600;
        const sy = world ? Math.round(world.height * 0.34) : 720;
        if (enemyDirector && typeof enemyDirector.spawnKestrelSquad === 'function') {
          enemyDirector.spawnKestrelSquad(99, sx, sy);
        }
        if (world && typeof world.spawnContrabandCrate === 'function') {
          world.spawnContrabandCrate({
            x: sx + 32,
            y: sy,
            type: 'MYTHIC_RELIC',
            relicId: world.mythicRelicId || 'relic_double_agent_blueprint',
            acBonus: 50,
            scrapBonus: 200,
            source: 'DOUBLE_AGENT_HVT'
          });
        }
        entry.x = sx;
        entry.y = sy;
        break;
      }

      case 'GRAVITY_INVERSION': {
        if (world) world.gravityModifier = 0.25;
        for (const op of squad) {
          if (op) {
            op.inLowG = true;
            op.gravityScale = 0.25;
            op.lowGSpeedBoost = 1.32;
          }
        }
        break;
      }

      case 'BLACKOUT_HUNT': {
        if (world) {
          world.anomalyVisibilityCapPx = 340;
          world.blackoutAlpha = 0.52;
        }
        break;
      }

      case 'SWARM_FRENZY': {
        this.swarmFrenzyMultiplier = 2.0;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
          mechSystem.earnTWatts('PLAYER', 150);
        }
        if (enemyDirector && typeof enemyDirector.spawnSwarmWave === 'function' && world) {
          const anchor = (world.spawnPoints && world.spawnPoints.swarmWaves && world.spawnPoints.swarmWaves[0])
            || { x: world.width * 0.5, y: 500 };
          enemyDirector.spawnSwarmWave(anchor.x, anchor.y, Math.max(2, this.phase));
        }
        break;
      }

      case 'ROGUE_CONVOY': {
        if (world && Array.isArray(world.hazards)) {
          world.hazards.push({
            id: `rogue_convoy_${Date.now()}`,
            type: 'ROGUE_CONVOY_RIG',
            name: 'Armored Syndicate Treasury Convoy',
            x: 160,
            y: Math.round(world.height * 0.26),
            w: 240,
            h: 64,
            vx: 105,
            hp: 6500,
            maxHp: 6500,
            armorTier: 4,
            active: true,
            destroyed: false
          });
        }
        break;
      }

      case 'MYTHIC_CIPHER_VAULT': {
        if (world && typeof world.unsealCipherVault === 'function') {
          world.unsealCipherVault(events);
        }
        break;
      }

      case 'OMEGA_EXTRACTION_WAGER': {
        this.omegaWagerAvailable = true;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
          mechSystem.earnTWatts('PLAYER', 100);
        }
        break;
      }

      default:
        break;
    }

    emitDirectorEvent(events, {
      type: 'ANOMALY_TRIGGERED',
      anomalyId: spec.id,
      code: spec.code,
      name: spec.name,
      headline: spec.headline,
      durationSec: entry.durationSec,
      accentColor: spec.accentColor,
      message: `[BLACK-SWAN ANOMALY ${spec.code}]: ${spec.headline}`
    });

    return entry;
  }

  _tickAnomalies(dt, world, playerSquad, enemyDirector, mechSystem, events) {
    // Check scheduled triggers
    for (const sched of this.scheduledAnomalies) {
      if (!sched.triggered && this.elapsedSec >= sched.triggerAtSec) {
        sched.triggered = true;
        this.triggerAnomaly(sched.id, world, playerSquad, enemyDirector, mechSystem, events);
      }
    }

    // Tick active anomaly durations & restore world modifiers upon expiry
    for (let i = this.activeAnomalies.length - 1; i >= 0; i--) {
      const a = this.activeAnomalies[i];
      a.remainingSec -= dt;
      if (a.remainingSec <= 0) {
        a.active = false;
        this.activeAnomalies.splice(i, 1);

        if (a.id === 'GRAVITY_INVERSION' && world) {
          world.gravityModifier = world.baseGravityModifier ?? 1.0;
        } else if (a.id === 'BLACKOUT_HUNT' && world) {
          world.anomalyVisibilityCapPx = 3000;
          world.blackoutAlpha = 0;
        } else if (a.id === 'SWARM_FRENZY') {
          this.swarmFrenzyMultiplier = 1.0;
        }

        emitDirectorEvent(events, {
          type: 'ANOMALY_ENDED',
          anomalyId: a.id,
          name: a.name
        });
      }
    }
  }

  /**
   * Phase 3 "Double-or-Nothing Protocol Omega Extraction Wager" ([B] key)
   * Resets extraction hold to 30s under Elite Hunter assault for 2.5x Scrap & War Medals,
   * +1 Mythic Relic Shard, +1 Contraband Token, and +45 Ranked SR!
   */
  triggerOmegaWager(world = null, enemyDirector = null, events = null) {
    if (this.matchOutcome !== null) {
      return { ok: false, reason: 'MATCH_ALREADY_ENDED' };
    }
    if (this.omegaWagerActive) {
      return { ok: false, reason: 'WAGER_ALREADY_ACTIVE' };
    }
    if (this.phase < 3 && !this.escapeRunActive) {
      return { ok: false, reason: 'PHASE_3_REQUIRED' };
    }

    this.omegaWagerActive = true;
    this.omegaWagerAvailable = false;
    this.extractionHoldDurationSec = 30;
    this.extractionElapsedSec = 0;
    this.extractionTimer = 30;
    this.extractionProgress = 0;
    this.extractionActive = true;

    if (world && Array.isArray(world.extractionZones)) {
      for (const ez of world.extractionZones) {
        ez.active = true;
        ez.omegaWager = true;
      }
    }

    // Spawn intense Elite Hunter assault wave around active extraction pad
    if (enemyDirector && world && Array.isArray(world.extractionZones) && world.extractionZones[0]) {
      const ez = world.extractionZones[0];
      if (typeof enemyDirector.spawnSwarmWave === 'function') {
        enemyDirector.spawnSwarmWave(ez.x + 220, ez.y + 120, 3);
      }
      if (typeof enemyDirector.spawnKestrelSquad === 'function') {
        enemyDirector.spawnKestrelSquad(88, Math.max(120, ez.x - 240), Math.min(world.height - 120, ez.y + 160));
      }
    }

    emitDirectorEvent(events, {
      type: 'OMEGA_WAGER_TRIGGERED',
      holdDurationSec: 30,
      multiplier: OMEGA_WAGER_MULTIPLIER,
      bonusSR: 45,
      message: 'PROTOCOL OMEGA DOUBLE-OR-NOTHING WAGER ARMED! Survive 30s Elite Hunter siege for 2.5x Haul + Mythic Relic Shard!'
    });

    return {
      ok: true,
      holdDurationSec: 30,
      multiplier: OMEGA_WAGER_MULTIPLIER,
      bonusSR: 45
    };
  }

  /**
   * Advances the 3-Phase Match Loop / 3-Encounter Raid State Machine + Black-Swan Anomalies
   */
  update(dt, world, playerSquad, enemyDirector = null, mechSystem = null, events = null) {
    if (this.matchOutcome !== null || dt <= 0) return this.matchOutcome;

    const squad = normalizeSquadList(playerSquad);
    const localEvents = [];
    const relayEvent = (evt) => {
      localEvents.push(evt);
      emitDirectorEvent(events, evt);
    };

    this.elapsedSec += dt;
    this.phaseElapsedSec += dt;

    const enemies = (enemyDirector && Array.isArray(enemyDirector.enemies)) ? enemyDirector.enemies : [];
    const rivalOps = (enemyDirector && Array.isArray(enemyDirector.rivalOperators)) ? enemyDirector.rivalOperators : [];
    const activeFrames = (mechSystem && Array.isArray(mechSystem.frames)) ? mechSystem.frames : [];
    const allEntities = [...squad, ...rivalOps, ...enemies, ...activeFrames];

    // 1. Update World Dynamic Hazards, Relays, Encrypted Bunkers & ZPC Vaults
    if (world) {
      if (typeof world.updateHazards === 'function') world.updateHazards(dt, allEntities, relayEvent);
      if (typeof world.updateRelays === 'function') world.updateRelays(dt, [...squad, ...rivalOps], mechSystem, relayEvent);
      if (typeof world.updateEncryptedBunkers === 'function') {
        world.updateEncryptedBunkers(dt, squad, this.weeklyEarnedAC + this.stats.aegisCreditsFound, relayEvent);
      }
      if (typeof world.updateZpcVaults === 'function') world.updateZpcVaults(dt, squad, this.phase, relayEvent);
    }

    // 2. Tick Mid-Match Unpredictable Black-Swan Anomalies
    this._tickAnomalies(dt, world, squad, enemyDirector, mechSystem, relayEvent);

    // 3. Passive Orbital Collector T-Watt Generation
    if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
      const heldRelays = world && Array.isArray(world.tWattRelays)
        ? world.tWattRelays.filter((r) => String(r.ownerTeam || '').toUpperCase() === 'PLAYER').length
        : 0;
      const perMinRate = (heldRelays > 0 ? 40 : 25) * this.swarmFrenzyMultiplier;
      mechSystem.earnTWatts('PLAYER', (perMinRate / 60) * dt);
    }

    // 4. Digest world events into live match telemetry
    for (const evt of localEvents) {
      if (evt.type === 'RELAY_CAPTURED' && (!evt.team || String(evt.team).toUpperCase() === 'PLAYER')) {
        this.stats.relaysCaptured += 1;
        this.stats.scrapCollected += 75;
      } else if (evt.type === 'VAULT_BREACHED') {
        this.stats.vaultsBreached += 1;
        this.stats.scrapCollected += 140;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') mechSystem.earnTWatts('PLAYER', 300);
      } else if (evt.type === 'ZPC_EXTRACTED_FROM_VAULT' && (!evt.team || String(evt.team).toUpperCase() === 'PLAYER')) {
        this.stats.zpcCollected += 1;
      } else if (evt.type === 'BUNKER_OPENED') {
        this.stats.bunkersOpened += 1;
        this.stats.aegisCreditsFound += evt.acAwarded || 0;
        this.stats.warMedalsFound += evt.warMedalsAwarded || 0;
        this.stats.scrapCollected += evt.scrapAwarded || 0;
      } else if (evt.type === 'CONTRABAND_LOOTED' && (!evt.team || String(evt.team).toUpperCase() === 'PLAYER')) {
        this.stats.contrabandLooted += 1;
        if (evt.acBonus) this.stats.aegisCreditsFound += evt.acBonus;
        if (evt.warMedalsBonus) this.stats.warMedalsFound += evt.warMedalsBonus;
        if (evt.relicId && !this.stats.relicsUnlocked.includes(evt.relicId)) {
          this.stats.relicsUnlocked.push(evt.relicId);
        }
      } else if (evt.type === 'ARCHON_ZERO_DEFEATED' || evt.type === 'MAGLEV_TRAIN_DISABLED') {
        this.stats.bossKills += 1;
        this.stats.zpcCollected += evt.zpcDropped || 2;
      }
    }

    // 5. Mode-Specific Lifecycle Updates
    if (this.mode === 'RAID') {
      this._updateRaidLoop(dt, world, squad, enemyDirector, mechSystem, relayEvent);
    } else {
      this._updatePvPvELoop(dt, world, squad, enemyDirector, mechSystem, relayEvent);
    }

    // 6. Squad Wipe Check
    if (this.matchOutcome === null && squad.length > 0) {
      if (!squad.some((op) => isOperatorStanding(op))) {
        this._concludeMatch('SQUAD_WIPED', squad, mechSystem, relayEvent);
      }
    }

    this.activeObjectives = this._buildObjectives(world);
    return this.matchOutcome;
  }

  _updatePvPvELoop(dt, world, squad, enemyDirector, mechSystem, relayEvent) {
    const pace = PACE_CONFIGS[this.paceMode];
    this.phaseRemainingSec = Math.max(0, this.phaseRemainingSec - dt);

    if (this.phase === 1 && this.phaseRemainingSec <= 0) {
      this._enterPvPvEPhase2(world, enemyDirector, relayEvent);
    } else if (this.phase === 2 && this.phaseRemainingSec <= 0) {
      this._enterPvPvEPhase3(world, relayEvent);
    }

    if (this.phase === 3) {
      const p3Duration = pace.phaseDurations[3];
      const progress = Math.min(1, this.phaseElapsedSec / Math.max(1, p3Duration));

      this.collapseRadius = Math.max(
        this.minCollapseRadius,
        this.initialCollapseRadius - (this.initialCollapseRadius - this.minCollapseRadius) * progress
      );
      this.collapseDps = 15 + 25 * progress;

      for (const op of squad) {
        if (!op || op.alive === false || typeof op.x !== 'number') continue;
        if (Math.hypot(op.x - this.collapseCenter.x, op.y - this.collapseCenter.y) > this.collapseRadius) {
          if (typeof op.takeDamage === 'function') {
            op.takeDamage(this.collapseDps * dt, 5, 0, true, 'PROTOCOL_ZERO_COLLAPSE');
          } else if (typeof op.hp === 'number') {
            op.hp = Math.max(0, op.hp - this.collapseDps * dt);
            if (op.hp <= 0) op.alive = false;
          }
        }
      }

      this._updateExtractionZones(dt, world, squad, mechSystem, 'EXTRACTED', relayEvent);

      if (this.matchOutcome === null && this.phaseRemainingSec <= 0) {
        const inOvertimeWindow = (this.extractionActive && this.extractionProgress >= 0.75 || this.omegaWagerActive)
          && this.phaseElapsedSec < p3Duration + 35;
        if (!inOvertimeWindow) {
          this._concludeMatch('SQUAD_WIPED', squad, mechSystem, relayEvent);
        }
      }
    }
  }

  _enterPvPvEPhase2(world, enemyDirector, relayEvent) {
    const pace = PACE_CONFIGS[this.paceMode];
    this.phase = 2;
    this.stats.phaseReached = 2;
    this.phaseName = PHASE_TITLES[2];
    this.phaseElapsedSec = 0;
    this.phaseRemainingSec = pace.phaseDurations[2];
    this.heavyDropLaneGreen = true;

    if (world && Array.isArray(world.zpcVaults)) {
      for (const v of world.zpcVaults) v.unsealed = true;
    }

    if (!this.bossSpawned) {
      this.bossSpawned = true;
      if (enemyDirector && typeof enemyDirector.spawnBoss === 'function') {
        enemyDirector.spawnBoss(this.stageId, world ? world.bossSpawn : null);
      } else if (enemyDirector && typeof enemyDirector.onPhaseChange === 'function') {
        enemyDirector.onPhaseChange(2, this.stageId, world);
      }
    }

    relayEvent({
      type: 'PHASE_CHANGED',
      phase: 2,
      phaseName: this.phaseName,
      heavyDropLaneGreen: true,
      bossName: (STAGES[this.stageId] && STAGES[this.stageId].bossName) || 'Apex Mechanized Boss',
      message: 'PHASE 2 -- HEAVY DROP LANE GREEN: Vanguard Frames unlocked, ZPC Vaults unsealed, Apex Boss active!'
    });
  }

  _enterPvPvEPhase3(world, relayEvent) {
    const pace = PACE_CONFIGS[this.paceMode];
    this.phase = 3;
    this.stats.phaseReached = 3;
    this.phaseName = PHASE_TITLES[3];
    this.phaseElapsedSec = 0;
    this.phaseRemainingSec = pace.phaseDurations[3];
    this.omegaWagerAvailable = true;

    if (world && Array.isArray(world.extractionZones) && world.extractionZones.length > 0) {
      for (const ez of world.extractionZones) ez.active = true;
      this.collapseCenter = { x: world.extractionZones[0].x, y: world.extractionZones[0].y };
      this.collapseCenterX = this.collapseCenter.x;
      this.collapseCenterY = this.collapseCenter.y;
    }

    relayEvent({
      type: 'PHASE_CHANGED',
      phase: 3,
      phaseName: this.phaseName,
      collapseRadius: this.collapseRadius,
      extractionHoldDurationSec: this.extractionHoldDurationSec,
      omegaWagerAvailable: true,
      message: 'PHASE 3 -- PROTOCOL ZERO COLLAPSE: Secure Extraction Pad! Press [B] for 2.5x Protocol Omega Wager!'
    });
  }

  _updateRaidLoop(dt, world, squad, enemyDirector, mechSystem, relayEvent) {
    const rs = world && world.raidState ? world.raidState : null;
    if (!rs) return;

    if (rs.encounter !== this.raidEncounter) {
      this.stats.raidEncountersCleared = Math.max(this.stats.raidEncountersCleared, rs.encounter - 1);
      this.raidEncounter = rs.encounter;
      this.phase = rs.encounter;
      this.stats.phaseReached = rs.encounter;
      this.phaseName = RAID_ENCOUNTER_TITLES[this.raidEncounter] || PHASE_TITLES[3];
      this.phaseElapsedSec = 0;

      if (this.raidEncounter === 3 && !this.bossSpawned) {
        this.bossSpawned = true;
        if (enemyDirector && typeof enemyDirector.spawnBoss === 'function') {
          enemyDirector.spawnBoss('zerocore', world.bossSpawn);
        }
      }
      relayEvent({ type: 'PHASE_CHANGED', phase: this.phase, raidEncounter: this.raidEncounter, phaseName: this.phaseName });
    }

    if (rs.escapeRunActive) {
      if (!this.escapeRunActive) {
        this.escapeRunActive = true;
        this.omegaWagerAvailable = true;
        this.stats.raidEncountersCleared = 3;
        this.phaseName = 'PROTOCOL ZERO ESCAPE RUN -- 120s REACTOR COLLAPSE';
        if (world.extractionZones && world.extractionZones[0]) {
          this.collapseCenter = { x: world.extractionZones[0].x, y: world.extractionZones[0].y };
          this.collapseCenterX = this.collapseCenter.x;
          this.collapseCenterY = this.collapseCenter.y;
        }
      }

      this.escapeRemainingSec = rs.escapeTimerSec;
      this.phaseRemainingSec = rs.escapeTimerSec;

      const collapseProgress = 1 - Math.max(0, Math.min(1, this.escapeRemainingSec / 120));
      this.collapseRadius = Math.max(220, this.initialCollapseRadius * (1 - collapseProgress * 0.85));
      this.collapseDps = 25 + 30 * collapseProgress;

      for (const op of squad) {
        if (!op || op.alive === false || typeof op.x !== 'number') continue;
        if (Math.hypot(op.x - this.collapseCenter.x, op.y - this.collapseCenter.y) > this.collapseRadius) {
          if (typeof op.takeDamage === 'function') op.takeDamage(this.collapseDps * dt, 5, 0, true, 'SINGULARITY_IMPLOSION');
          else if (typeof op.hp === 'number') {
            op.hp = Math.max(0, op.hp - this.collapseDps * dt);
            if (op.hp <= 0) op.alive = false;
          }
        }
      }

      this._updateExtractionZones(dt, world, squad, mechSystem, 'RAID_CLEARED', relayEvent);
      if (this.matchOutcome === null && this.escapeRemainingSec <= 0) {
        this._concludeMatch('SQUAD_WIPED', squad, mechSystem, relayEvent);
      }
    } else {
      const perEncounterClock = Math.round(this.totalMatchDurationSec / 3);
      this.phaseRemainingSec = Math.max(0, perEncounterClock - this.phaseElapsedSec);
    }
  }

  _updateExtractionZones(dt, world, squad, mechSystem, successOutcome, relayEvent) {
    if (!world || !Array.isArray(world.extractionZones)) return;
    const standingSquad = squad.filter((op) => isOperatorStanding(op) && typeof op.x === 'number');

    let holdingZone = null;
    for (const ez of world.extractionZones) {
      if (!ez.active) continue;
      if (standingSquad.some((op) => Math.hypot(op.x - ez.x, op.y - ez.y) <= ez.radius)) {
        holdingZone = ez;
        break;
      }
    }

    if (holdingZone) {
      if (!holdingZone.beaconCalled) {
        holdingZone.beaconCalled = true;
        relayEvent({
          type: 'EXTRACTION_BEACON_CALLED',
          zoneId: holdingZone.id,
          zoneName: holdingZone.name,
          holdDurationSec: this.extractionHoldDurationSec,
          omegaWagerActive: this.omegaWagerActive
        });
      }

      this.extractionActive = true;
      this.activeExtractionZoneId = holdingZone.id;
      this.extractionElapsedSec = Math.min(this.extractionHoldDurationSec, this.extractionElapsedSec + dt);
      this.extractionTimer = Math.max(0, Number((this.extractionHoldDurationSec - this.extractionElapsedSec).toFixed(2)));
      this.extractionProgress = Math.min(1, this.extractionElapsedSec / Math.max(1, this.extractionHoldDurationSec));
      holdingZone.holdTimer = this.extractionTimer;

      if (mechSystem && Array.isArray(mechSystem.frames)) {
        const mechInZone = mechSystem.frames.some(
          (f) => f && f.hp > 0 && (!f.team || String(f.team).toUpperCase() === 'PLAYER') &&
            Math.hypot(f.x - holdingZone.x, f.y - holdingZone.y) <= holdingZone.radius + 45
        );
        if (mechInZone) this.stats.intactMechExtracted = true;
      }

      if (this.extractionElapsedSec >= this.extractionHoldDurationSec) {
        holdingZone.completed = true;
        if (this.omegaWagerActive) this.stats.omegaWagerWon = true;
        this._concludeMatch(successOutcome, squad, mechSystem, relayEvent);
      }
    } else if (this.extractionActive) {
      this.extractionElapsedSec = Math.max(0, this.extractionElapsedSec - dt * 0.5);
      this.extractionTimer = Number((this.extractionHoldDurationSec - this.extractionElapsedSec).toFixed(2));
      this.extractionProgress = this.extractionElapsedSec / Math.max(1, this.extractionHoldDurationSec);
      if (this.extractionElapsedSec <= 0) {
        this.extractionActive = false;
        this.extractionTimer = 0;
        this.activeExtractionZoneId = null;
      }
    }
  }

  _concludeMatch(outcome, squad, mechSystem, relayEvent) {
    this.matchOutcome = outcome;
    const aggregatedStats = this.collectSquadStats(squad, mechSystem);
    this.lastRewards = this.computeMatchRewards(outcome, aggregatedStats, {
      isVipPrime: this.isVipPrime,
      omegaWagerActive: this.omegaWagerActive
    });

    emitDirectorEvent(relayEvent, {
      type: 'MATCH_ENDED',
      outcome,
      stageId: this.stageId,
      elapsedSec: this.elapsedSec,
      omegaWagerWon: Boolean(this.omegaWagerActive && outcome !== 'SQUAD_WIPED'),
      rewards: this.lastRewards
    });
  }

  collectSquadStats(playerSquad = [], mechSystem = null) {
    const squad = normalizeSquadList(playerSquad);
    let carriedZpc = 0;
    let carriedScrap = 0;
    let squadKills = 0;
    let standingCount = 0;
    let primaryRole = 'COMMANDER';

    for (const op of squad) {
      if (op.roleId && standingCount === 0) primaryRole = op.roleId;
      if (isOperatorStanding(op)) standingCount += 1;
      carriedZpc += op.zpcCarried || 0;
      carriedScrap += op.scrapCarried || 0;
      squadKills += op.kills || 0;
    }

    if (mechSystem && Array.isArray(mechSystem.frames)) {
      for (const frame of mechSystem.frames) {
        if (frame && frame.hp > 0 && (!frame.team || String(frame.team).toUpperCase() === 'PLAYER')) {
          carriedZpc += frame.zpcStored || frame.cargoZpc || 0;
        }
      }
    }

    return {
      stageId: this.stageId,
      mode: this.mode,
      roleId: primaryRole,
      zeroPointCores: Math.max(carriedZpc, this.stats.zpcCollected),
      salvageScrap: carriedScrap + this.stats.scrapCollected + Math.max(squadKills, this.stats.kills) * 45,
      aegisCredits: this.stats.aegisCreditsFound,
      warMedals: this.stats.warMedalsFound + (this.mode === 'RAID' ? 10 : 6),
      kills: Math.max(squadKills, this.stats.kills),
      mechKills: this.stats.mechKills,
      bossKills: this.stats.bossKills,
      relaysCaptured: this.stats.relaysCaptured,
      vaultsBreached: this.stats.vaultsBreached,
      bunkersOpened: this.stats.bunkersOpened,
      contrabandLooted: this.stats.contrabandLooted,
      relicsUnlocked: [...this.stats.relicsUnlocked],
      raidEncountersCleared: this.stats.raidEncountersCleared,
      intactMechExtracted: this.stats.intactMechExtracted,
      omegaWagerActive: this.omegaWagerActive,
      fullSquadExtracted: squad.length >= 4 && standingCount === squad.length,
      elapsedSec: this.elapsedSec,
      weeklyEarnedAC: this.weeklyEarnedAC,
      currentRankSR: this.currentRankSR,
      isVipPrime: this.isVipPrime
    };
  }

  /**
   * Computes deterministic post-match rewards supporting:
   * - 100% Extracted ZPC / Scrap / AC (350/wk cap) / War Medals / XP / SR on Victory
   * - 35% Blackbox Scrap Insurance on SQUAD_WIPED (upgraded to 50% with `options.isVipPrime`)
   * - VIP Vanguard Prime Pass: +25% XP & War Medals, 50% Blackbox Insurance (0 combat stat boost!)
   * - Phase 3 Double-or-Nothing Protocol Omega Extraction Wager: 2.5x Scrap & War Medals,
   *   +1 Mythic Relic Shard, +1 Contraband Token, +45 Ranked SR on victory (forfeits haul on wipe!)
   */
  computeMatchRewards(outcome, stats = {}, options = {}) {
    const resolvedOutcome = outcome || this.matchOutcome || 'SQUAD_WIPED';
    const isVictory = resolvedOutcome === 'EXTRACTED' || resolvedOutcome === 'RAID_CLEARED';
    const isRaid = resolvedOutcome === 'RAID_CLEARED' || stats.mode === 'RAID' || this.mode === 'RAID';

    const isVipPrime = Boolean(
      options.isVipPrime ?? options.vipActive ?? stats.isVipPrime ?? stats.vipActive ?? this.isVipPrime
    );
    const omegaWagerActive = Boolean(
      options.omegaWagerActive ?? stats.omegaWagerActive ?? stats.omegaWagerWon ?? this.omegaWagerActive
    );

    const insuranceRate = isVipPrime ? VIP_BLACKBOX_INSURANCE_RATE : BLACKBOX_INSURANCE_RATE;

    const rawZpc = Math.max(0, Number(stats.zeroPointCores ?? stats.zpc ?? stats.zpcCarried ?? stats.zpcCollected ?? 0));
    const rawScrap = Math.max(0, Number(stats.salvageScrap ?? stats.scrap ?? stats.scrapCarried ?? stats.scrapCollected ?? 0));
    const rawAC = Math.max(0, Number(stats.aegisCredits ?? stats.ac ?? stats.aegisCreditsFound ?? 0));
    const explicitMedals = stats.warMedals ?? stats.medals ?? stats.warMedalsFound;
    const kills = Math.max(0, Number(stats.kills ?? 0));
    const mechKills = Math.max(0, Number(stats.mechKills ?? 0));
    const bossKills = Math.max(0, Number(stats.bossKills ?? 0));
    const objectives = Math.max(
      0,
      Number(
        stats.objectivesCompleted ??
        ((stats.relaysCaptured || 0) + (stats.vaultsBreached || 0) + (stats.raidEncountersCleared || 0))
      )
    );
    const intactMech = Boolean(stats.intactMechExtracted ?? stats.mechDocked);
    const fullSquadExtracted = Boolean(stats.fullSquadExtracted);

    const priorWeeklyAC = Math.max(0, Number(stats.weeklyEarnedAC ?? this.weeklyEarnedAC ?? 0));
    const remainingWeeklyAcAllowance = Math.max(0, WEEKLY_AC_CAP - priorWeeklyAC);

    // 1. Physical Zero-Point Cores (100% on live extraction/raid clear; 0 on squad wipe)
    const zeroPointCores = isVictory ? Math.floor(rawZpc) : 0;

    // 2. Salvage Scrap (100% victory, +35% intact mech, 2.5x Omega Wager; 35% base / 50% VIP Blackbox Insurance on wipe; 0 if lost Omega Double-or-Nothing)
    let salvageScrap = 0;
    if (isVictory) {
      const mechMult = intactMech ? 1.35 : 1.0;
      const wagerMult = omegaWagerActive ? OMEGA_WAGER_MULTIPLIER : 1.0;
      salvageScrap = Math.floor(Math.round(rawScrap * mechMult * wagerMult * 10000) / 10000);
    } else if (omegaWagerActive) {
      salvageScrap = 0; // Double-or-Nothing wager lost!
    } else {
      salvageScrap = Math.floor(Math.round(rawScrap * insuranceRate * 10000) / 10000);
    }

    // 3. Earnable Aegis Credits (capped against 350 AC/week)
    const aegisCredits = Math.min(Math.floor(rawAC), remainingWeeklyAcAllowance);

    // 4. War Medals (2.5x Omega Wager + +25% VIP Prime Accelerator)
    let baseMedals = 0;
    if (explicitMedals !== undefined && explicitMedals !== null) {
      baseMedals = isVictory
        ? Math.floor(Number(explicitMedals))
        : (omegaWagerActive ? 0 : Math.floor(Math.round(Number(explicitMedals) * insuranceRate * 10000) / 10000));
    } else {
      const baseVictoryMedals = isRaid ? 14 : 7 + Math.min(7, zeroPointCores * 2);
      baseMedals = isVictory ? baseVictoryMedals : (omegaWagerActive ? 0 : 2);
    }
    const wagerMedalMult = isVictory && omegaWagerActive ? OMEGA_WAGER_MULTIPLIER : 1.0;
    const vipMedalMult = isVipPrime ? 1.25 : 1.0;
    const warMedals = Math.floor(Math.round(baseMedals * wagerMedalMult * vipMedalMult * 10000) / 10000);

    // 5. Account & Role Mastery XP (+25% VIP Prime Accelerator)
    const combatXp = kills * 85 + mechKills * 220 + bossKills * 550 + objectives * 160;
    const extractionXp = isVictory
      ? (isRaid ? 1800 : 850) + zeroPointCores * 320 + (intactMech ? 300 : 0)
      : 300;
    const baseXp = Math.max(250, Math.round(combatXp + extractionXp));
    const xp = Math.round(baseXp * (isVipPrime ? 1.25 : 1.0));
    const roleXp = Math.round(xp * 0.65);

    // 6. Protocol Trials Ranked SR Delta (+45 bonus SR on won Protocol Omega Wager)
    const currentSR = Number(stats.currentRankSR ?? this.currentRankSR ?? 1200);
    const entryCost = this._computeRankedEntryCost(currentSR);
    const placementAndExtractScore = isVictory
      ? Math.round((42 + Math.min(24, zeroPointCores * 8)) * (fullSquadExtracted ? 1.15 : 1.0))
      : 6;
    const combatScore = Math.min(28, kills * 3 + mechKills * 8 + bossKills * 12);
    const objectiveScore = Math.min(22, objectives * 5);
    let srDelta = Math.round(placementAndExtractScore + combatScore + objectiveScore - entryCost);
    if (isVictory && srDelta < 15) srDelta = 15;
    if (isVictory && omegaWagerActive) srDelta += 45;
    if (!isVictory && srDelta > -8) srDelta = -12;

    // 7. Special v2.0 Rewards: Mythic Relic Shards & Contraband Prototype Requisition Tokens
    const mythicRelicShards = (isVictory && omegaWagerActive ? 1 : 0) + (isVictory && bossKills > 0 ? 1 : 0);
    const contrabandTokens = (isVictory && omegaWagerActive ? 1 : 0) + (isVictory && isRaid ? 1 : 0);
    const regimentContribution = isVictory ? (isRaid ? 45 : 18 + zeroPointCores * 6) : 4;

    return {
      outcome: resolvedOutcome,
      victory: isVictory,
      stageId: stats.stageId || this.stageId,
      mode: isRaid ? 'RAID' : 'PVPVE',
      roleId: stats.roleId || 'COMMANDER',

      zeroPointCores,
      zpc: zeroPointCores,
      salvageScrap,
      scrap: salvageScrap,
      aegisCredits,
      ac: aegisCredits,
      warMedals,
      medals: warMedals,

      xp,
      roleXp,
      srDelta,
      rankedSRDelta: srDelta,
      regimentContribution,

      mythicRelicShards,
      contrabandTokens,
      relicsUnlocked: Array.isArray(stats.relicsUnlocked) ? [...stats.relicsUnlocked] : [],

      blackboxInsuranceApplied: !isVictory && !omegaWagerActive,
      insuranceRate: !isVictory ? (omegaWagerActive ? 0 : insuranceRate) : 1.0,
      isVipPrime,
      vipCombatStatBoost: 0,
      omegaWagerActive,
      omegaWagerWon: Boolean(isVictory && omegaWagerActive),
      omegaWagerLost: Boolean(!isVictory && omegaWagerActive),
      lostZpcOnWipe: !isVictory ? Math.floor(rawZpc) : 0,
      intactMechBonusApplied: Boolean(isVictory && intactMech),
      weeklyAcCapRemaining: Math.max(0, remainingWeeklyAcAllowance - aegisCredits),
      weeklyAcCapped: Math.floor(rawAC) > aegisCredits
    };
  }

  _computeRankedEntryCost(sr) {
    if (sr >= 4000) return 95;
    if (sr >= 3500) return 75;
    if (sr >= 3000) return 60;
    if (sr >= 2500) return 45;
    if (sr >= 2000) return 32;
    if (sr >= 1500) return 20;
    if (sr >= 1000) return 10;
    return 0;
  }

  _buildObjectives(world) {
    const objectives = [];

    // Surface active Black-Swan Anomalies at the top of objective HUD
    for (const anom of this.activeAnomalies) {
      objectives.push({
        id: `anom_${anom.id}`,
        title: `[ANOMALY] ${anom.name} (${Math.ceil(anom.remainingSec)}s)`,
        description: anom.headline,
        progress: 0,
        target: 1,
        completed: false,
        x: anom.x || (world ? world.width * 0.5 : 1200),
        y: anom.y || (world ? world.height * 0.5 : 1200),
        priority: 'ANOMALY'
      });
    }

    if (this.mode === 'RAID') {
      const rs = world && world.raidState;
      if (!rs || rs.encounter === 1) {
        objectives.push({
          id: 'raid_e1_gauntlet',
          title: 'Kessler Gauntlet: Shatter 3 Phase-Shield Pylons',
          description: 'Use monolith debris shadows and drop all 3 Phase-Shield Pylons to breach Singularity Bulkhead.',
          progress: rs ? rs.pylonsDestroyed : 0,
          target: 3,
          completed: Boolean(rs && rs.pylonsDestroyed >= 3),
          x: 850,
          y: 1200,
          priority: 'PRIMARY'
        });
      } else if (rs.encounter === 2) {
        objectives.push({
          id: 'raid_e2_conduits',
          title: 'Twin Conduits: Synchronize 3 Harmonic Nodes',
          description: 'Align <2.4m Interior Coolant Terminals with 0.35g Exterior Hull Pads to expose Zero-Point Rods.',
          progress: rs.conduitsSynced,
          target: 3,
          completed: rs.conduitsSynced >= 3,
          x: 1480,
          y: 1200,
          priority: 'PRIMARY'
        });
      } else if (rs.encounter === 3 && !rs.escapeRunActive) {
        const boss = rs.archonZero;
        objectives.push({
          id: 'raid_e3_archon',
          title: `Destroy ARCHON-ZERO (Phase ${boss.bossPhase}/3)`,
          description: 'Thermal-shock Cryo-Coolant Shield Pylons, evade Rotating Singularity Cutters & shatter Red-Giant Core.',
          progress: Math.max(0, boss.maxHp - boss.hp),
          target: boss.maxHp,
          completed: boss.defeated,
          x: boss.x,
          y: boss.y,
          priority: 'PRIMARY'
        });
      } else if (rs && rs.escapeRunActive) {
        const ez = world.extractionZones && world.extractionZones[0];
        objectives.push({
          id: 'raid_escape_run',
          title: `REACTOR COLLAPSE: Escape to Orbital Launch Tube (${Math.ceil(rs.escapeTimerSec)}s)`,
          description: 'Outrun the collapsing singularity ring to the West Orbital Dropship Bay!',
          progress: Number(this.extractionProgress.toFixed(2)),
          target: 1,
          completed: this.matchOutcome === 'RAID_CLEARED',
          x: ez ? ez.x : 240,
          y: ez ? ez.y : 1200,
          priority: 'CRITICAL'
        });
      }
      return objectives;
    }

    if (this.phase === 1) {
      const captured = world && Array.isArray(world.tWattRelays)
        ? world.tWattRelays.filter((r) => String(r.ownerTeam || '').toUpperCase() === 'PLAYER').length
        : this.stats.relaysCaptured;
      objectives.push({
        id: 'p1_relays',
        title: 'Capture Sector T-Watt Relays',
        description: 'Decrypt Sub-Relays to bank Squad T-Watts before Heavy Drop Lane opens.',
        progress: captured,
        target: 2,
        completed: captured >= 2,
        x: world && world.tWattRelays[0] ? world.tWattRelays[0].x : 360,
        y: world && world.tWattRelays[0] ? world.tWattRelays[0].y : 520,
        priority: 'PRIMARY'
      });
    } else if (this.phase === 2) {
      const vault = world && world.zpcVaults && world.zpcVaults[0];
      objectives.push({
        id: 'p2_zpc_vault',
        title: 'Breach <2.6m Infantry-Only ZPC Vault',
        description: 'Dismount heavy Vanguard Frames outside and extract physical Zero-Point Cores.',
        progress: this.stats.zpcCollected,
        target: 2,
        completed: this.stats.zpcCollected >= 2,
        x: vault ? vault.centerX : 1200,
        y: vault ? vault.centerY : 1200,
        priority: 'PRIMARY'
      });
      objectives.push({
        id: 'p2_apex_boss',
        title: `Eliminate ${STAGES[this.stageId] ? STAGES[this.stageId].bossName : 'Apex Boss'}`,
        description: 'Destroy the sector Apex Boss for high-purity ZPC & Mythic Relic progress.',
        progress: this.stats.bossKills,
        target: 1,
        completed: this.stats.bossKills >= 1,
        x: world && world.bossSpawn ? world.bossSpawn.x : 1200,
        y: world && world.bossSpawn ? world.bossSpawn.y : 700,
        priority: 'SECONDARY'
      });
    } else if (this.phase === 3) {
      const ez = world && world.extractionZones && world.extractionZones[0];
      objectives.push({
        id: 'p3_extract',
        title: this.omegaWagerActive
          ? `OMEGA WAGER (2.5x): Hold Extraction (${Math.ceil(this.extractionTimer)}s)`
          : (this.extractionActive
            ? `Hold Extraction Perimeter (${Math.ceil(this.extractionTimer)}s)`
            : 'Call Extraction Drop-Ship ([B] Omega Wager)'),
        description: this.omegaWagerActive
          ? 'Double-or-Nothing active! Survive 30s Elite Hunter siege for 2.5x Scrap & Medals + Mythic Shard!'
          : 'Hold the landing pad inside the safe eye -- or press [B] to wager haul for 2.5x rewards!',
        progress: Number(this.extractionProgress.toFixed(2)),
        target: 1,
        completed: this.matchOutcome === 'EXTRACTED',
        x: ez ? ez.x : 1200,
        y: ez ? ez.y : 190,
        priority: 'CRITICAL'
      });
    }

    if (world && Array.isArray(world.encryptedBunkers)) {
      const unopened = world.encryptedBunkers.find((b) => !b.opened);
      if (unopened) {
        objectives.push({
          id: 'opt_encrypted_bunker',
          title: 'Unseal Dual-Key Encrypted Orbital Bunker',
          description: `Synchronize dual pads for +${unopened.acReward} earnable Aegis Credits (350 AC/wk cap).`,
          progress: this.stats.bunkersOpened,
          target: world.encryptedBunkers.length,
          completed: false,
          x: unopened.x,
          y: unopened.y,
          priority: 'BONUS'
        });
      }
    }

    return objectives;
  }
}
