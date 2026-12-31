/**
 * IRONBOUND: PROTOCOL ZERO — 3-Phase Match Loop & Endgame Raid Director
 * Implements Chapter 02 Section 1.7 & Chapter 03 Sections 1.1–1.4:
 * - Pacing Modes:
 *   - 'TACTICAL_FAST': 6-minute (360s) full 3-phase run default for instant intense action
 *   - 'SIMULATION_26M': Authentic 26-minute (1,560s) GDD 3-Phase Contested Drop clock
 * - Phase Lifecycle:
 *   - Phase 1: Recon & Orbital Insertion (light drones/Goliath only; sub-relay decryption)
 *   - Phase 2: Sector Control & Mechanized Escalation (Heavy Drop Lane Green; ZPC Vaults & Apex Boss)
 *   - Phase 3: Protocol Zero Collapse & Contested Extraction (shrinking orbital storm + extraction hold)
 *   - Raid Mode ('zerocore'): Encounter 1 (Kessler Gauntlet) -> Encounter 2 (Twin Conduit Sync) ->
 *     Encounter 3 (3-Phase Boss ARCHON-ZERO + 120s Reactor Collapse Escape Run)
 * - Reward & Insurance Economy:
 *   - Victory ('EXTRACTED' / 'RAID_CLEARED'): 100% extracted ZPC + Salvage Scrap (+35% intact mech bonus)
 *     + Aegis Credits (respecting 350 AC/week cap) + War Medals + Match XP + Protocol Trials Ranked SR delta
 *   - Defeat ('SQUAD_WIPED'): 35% Blackbox Scrap Insurance on Salvage Scrap, 0 physical ZPC, Match XP & AC uplink.
 */

import { GAME_CONFIG } from './constants.js';
import { STAGES } from './stages.js';

const BLACKBOX_INSURANCE_RATE = (GAME_CONFIG && typeof GAME_CONFIG.blackboxInsuranceRate === 'number')
  ? GAME_CONFIG.blackboxInsuranceRate
  : 0.35;

const WEEKLY_AC_CAP = (GAME_CONFIG && typeof GAME_CONFIG.weeklyAcCap === 'number')
  ? GAME_CONFIG.weeklyAcCap
  : 350;

export const PACE_CONFIGS = {
  TACTICAL_FAST: {
    id: 'TACTICAL_FAST',
    label: '6-Min Tactical Fast',
    phaseDurations: { 1: 90, 2: 150, 3: 120 }, // 360s = 6:00 total
    extractionHoldSec: 18,
    raidTargetDurationSec: 540,
    raidEscapeHoldSec: 6
  },
  SIMULATION_26M: {
    id: 'SIMULATION_26M',
    label: '26-Min Full GDD Simulation',
    phaseDurations: { 1: 420, 2: 720, 3: 420 }, // 1560s = 26:00 (00-07, 07-19, 19-26)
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
  3: 'Encounter 3: ARCHON-ZERO — Swarm Sovereign'
};

function emitDirectorEvent(events, payload) {
  if (!payload) return;
  if (Array.isArray(events)) {
    events.push(payload);
  } else if (typeof events === 'function') {
    events(payload);
  }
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
      intactMechExtracted: false,
      combosTriggered: 0,
      raidEncountersCleared: 0,
      phaseReached: 1
    };
  }

  /**
   * Initializes or restarts a match on `stageId` ('tartarus' | 'cosmodrome' | 'helios' | 'aegis' | 'zerocore')
   */
  startMatch(stageId = 'tartarus', options = {}) {
    const cleanId = String(stageId || 'tartarus').toLowerCase();
    const stageMeta = STAGES[cleanId] || STAGES.tartarus;

    if (options.paceMode === 'SIMULATION_26M' || options.paceMode === 'TACTICAL_FAST') {
      this.paceMode = options.paceMode;
    }
    if (typeof options.rankedMode === 'boolean') {
      this.rankedMode = options.rankedMode;
    }
    if (typeof options.currentRankSR === 'number') {
      this.currentRankSR = options.currentRankSR;
    }
    if (typeof options.weeklyEarnedAC === 'number') {
      this.weeklyEarnedAC = options.weeklyEarnedAC;
    }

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
      this.heavyDropLaneGreen = true; // Combined-arms convoy active from Encounter 1 in Zero Core Raid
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

    this.bossSpawned = false;
    this.matchOutcome = null;
    this.lastRewards = null;
    this.stats = this._createFreshStats();

    this.activeObjectives = this._buildObjectives(options.world || null);
    return this;
  }

  /**
   * Advances the 3-Phase Match Loop / 3-Encounter Raid State Machine
   */
  update(dt, world, playerSquad, enemyDirector = null, mechSystem = null, events = null) {
    if (this.matchOutcome !== null || dt <= 0) {
      return this.matchOutcome;
    }

    const squad = normalizeSquadList(playerSquad);
    const localEvents = [];
    const relayEvent = (evt) => {
      localEvents.push(evt);
      emitDirectorEvent(events, evt);
    };

    this.elapsedSec += dt;
    this.phaseElapsedSec += dt;

    // Gather all active entities for world hazard / relay / bunker simulation
    const enemies = (enemyDirector && Array.isArray(enemyDirector.enemies))
      ? enemyDirector.enemies
      : [];
    const rivalOps = (enemyDirector && Array.isArray(enemyDirector.rivalOperators))
      ? enemyDirector.rivalOperators
      : [];
    const activeFrames = (mechSystem && Array.isArray(mechSystem.frames))
      ? mechSystem.frames
      : [];
    const allEntities = [...squad, ...rivalOps, ...enemies, ...activeFrames];

    // 1. Update World Dynamic Hazards, Sector T-Watt Relays, Encrypted AC Bunkers & ZPC Vaults
    if (world) {
      if (typeof world.updateHazards === 'function') {
        world.updateHazards(dt, allEntities, relayEvent);
      }
      if (typeof world.updateRelays === 'function') {
        world.updateRelays(dt, [...squad, ...rivalOps], mechSystem, relayEvent);
      }
      if (typeof world.updateEncryptedBunkers === 'function') {
        world.updateEncryptedBunkers(
          dt,
          squad,
          this.weeklyEarnedAC + this.stats.aegisCreditsFound,
          relayEvent
        );
      }
      if (typeof world.updateZpcVaults === 'function') {
        world.updateZpcVaults(dt, squad, this.phase, relayEvent);
      }
    }

    // 2. Passive Orbital Collector T-Watt Generation (+25/min base, +40/min when holding relays)
    if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
      const heldRelays = world && Array.isArray(world.tWattRelays)
        ? world.tWattRelays.filter((r) => String(r.ownerTeam || '').toUpperCase() === 'PLAYER').length
        : 0;
      const perMinRate = heldRelays > 0 ? 40 : 25;
      mechSystem.earnTWatts('PLAYER', (perMinRate / 60) * dt);
    }

    // 3. Digest world events into live match telemetry
    for (const evt of localEvents) {
      if (evt.type === 'RELAY_CAPTURED' && (!evt.team || String(evt.team).toUpperCase() === 'PLAYER')) {
        this.stats.relaysCaptured += 1;
        this.stats.scrapCollected += 75;
      } else if (evt.type === 'VAULT_BREACHED') {
        this.stats.vaultsBreached += 1;
        this.stats.scrapCollected += 140;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
          mechSystem.earnTWatts('PLAYER', 300);
        }
      } else if (evt.type === 'ZPC_EXTRACTED_FROM_VAULT' && (!evt.team || String(evt.team).toUpperCase() === 'PLAYER')) {
        this.stats.zpcCollected += 1;
      } else if (evt.type === 'BUNKER_OPENED') {
        this.stats.bunkersOpened += 1;
        this.stats.aegisCreditsFound += evt.acAwarded || 0;
        this.stats.warMedalsFound += evt.warMedalsAwarded || 0;
        this.stats.scrapCollected += evt.scrapAwarded || 0;
      } else if (evt.type === 'ARCHON_ZERO_DEFEATED' || evt.type === 'MAGLEV_TRAIN_DISABLED') {
        this.stats.bossKills += 1;
        this.stats.zpcCollected += evt.zpcDropped || 2;
      }
    }

    // 4. Mode-Specific Lifecycle Updates
    if (this.mode === 'RAID') {
      this._updateRaidLoop(dt, world, squad, enemyDirector, mechSystem, relayEvent);
    } else {
      this._updatePvPvELoop(dt, world, squad, enemyDirector, mechSystem, relayEvent);
    }

    // 5. Squad Wipe Check (only when squad array is populated and zero members remain standing)
    if (this.matchOutcome === null && squad.length > 0) {
      const anyStanding = squad.some((op) => isOperatorStanding(op));
      if (!anyStanding) {
        this._concludeMatch('SQUAD_WIPED', squad, mechSystem, relayEvent);
      }
    }

    this.activeObjectives = this._buildObjectives(world);
    return this.matchOutcome;
  }

  _updatePvPvELoop(dt, world, squad, enemyDirector, mechSystem, relayEvent) {
    const pace = PACE_CONFIGS[this.paceMode];
    this.phaseRemainingSec = Math.max(0, this.phaseRemainingSec - dt);

    // Phase Transitions: 1 -> 2 -> 3
    if (this.phase === 1 && this.phaseRemainingSec <= 0) {
      this._enterPvPvEPhase2(world, enemyDirector, relayEvent);
    } else if (this.phase === 2 && this.phaseRemainingSec <= 0) {
      this._enterPvPvEPhase3(world, relayEvent);
    }

    // Phase 3 Protocol Zero Collapse Storm & Contested Extraction Hold
    if (this.phase === 3) {
      const p3Duration = pace.phaseDurations[3];
      const progress = Math.min(1, this.phaseElapsedSec / Math.max(1, p3Duration));

      this.collapseRadius = Math.max(
        this.minCollapseRadius,
        this.initialCollapseRadius - (this.initialCollapseRadius - this.minCollapseRadius) * progress
      );
      // GDD 15 True DPS escalating to 40 True DPS outside collapse perimeter
      this.collapseDps = 15 + 25 * progress;

      for (const op of squad) {
        if (!op || op.alive === false || typeof op.x !== 'number') continue;
        const distFromSafeCenter = Math.hypot(
          op.x - this.collapseCenter.x,
          op.y - this.collapseCenter.y
        );
        if (distFromSafeCenter > this.collapseRadius) {
          if (typeof op.takeDamage === 'function') {
            op.takeDamage(this.collapseDps * dt, 5, 0, true, 'PROTOCOL_ZERO_COLLAPSE');
          } else if (typeof op.hp === 'number') {
            op.hp = Math.max(0, op.hp - this.collapseDps * dt);
            if (op.hp <= 0) op.alive = false;
          }
        }
      }

      this._updateExtractionZones(dt, world, squad, mechSystem, 'EXTRACTED', relayEvent);

      // Ring Termination if Phase 3 expires (allow short overtime only if actively boarding shuttle >75%)
      if (this.matchOutcome === null && this.phaseRemainingSec <= 0) {
        const inOvertimeWindow = this.extractionActive && this.extractionProgress >= 0.75 &&
          this.phaseElapsedSec < p3Duration + 12;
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
      message: 'PHASE 2 — HEAVY DROP LANE GREEN: Vanguard Frames unlocked, Zero-Point Core Vaults unsealed, Apex Boss active!'
    });
  }

  _enterPvPvEPhase3(world, relayEvent) {
    const pace = PACE_CONFIGS[this.paceMode];
    this.phase = 3;
    this.stats.phaseReached = 3;
    this.phaseName = PHASE_TITLES[3];
    this.phaseElapsedSec = 0;
    this.phaseRemainingSec = pace.phaseDurations[3];

    if (world && Array.isArray(world.extractionZones) && world.extractionZones.length > 0) {
      for (const ez of world.extractionZones) {
        ez.active = true;
      }
      // Center shrinking Protocol Zero safe eye on primary extraction pad
      this.collapseCenter = {
        x: world.extractionZones[0].x,
        y: world.extractionZones[0].y
      };
      this.collapseCenterX = this.collapseCenter.x;
      this.collapseCenterY = this.collapseCenter.y;
    }

    relayEvent({
      type: 'PHASE_CHANGED',
      phase: 3,
      phaseName: this.phaseName,
      collapseRadius: this.collapseRadius,
      extractionHoldDurationSec: this.extractionHoldDurationSec,
      message: 'PHASE 3 — PROTOCOL ZERO COLLAPSE: Outer sectors purging! Secure an Extraction Shuttle Pad!'
    });
  }

  _updateRaidLoop(dt, world, squad, enemyDirector, mechSystem, relayEvent) {
    const rs = world && world.raidState ? world.raidState : null;

    if (rs) {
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

        relayEvent({
          type: 'PHASE_CHANGED',
          phase: this.phase,
          raidEncounter: this.raidEncounter,
          phaseName: this.phaseName
        });
      }

      if (rs.escapeRunActive) {
        if (!this.escapeRunActive) {
          this.escapeRunActive = true;
          this.stats.raidEncountersCleared = 3;
          this.phaseName = 'PROTOCOL ZERO ESCAPE RUN — 120s REACTOR COLLAPSE';
          if (world.extractionZones && world.extractionZones[0]) {
            this.collapseCenter = {
              x: world.extractionZones[0].x,
              y: world.extractionZones[0].y
            };
            this.collapseCenterX = this.collapseCenter.x;
            this.collapseCenterY = this.collapseCenter.y;
          }
        }

        this.escapeRemainingSec = rs.escapeTimerSec;
        this.phaseRemainingSec = rs.escapeTimerSec;

        // Shrinking singularity implosion chasing squad toward West Launch Tube
        const collapseProgress = 1 - Math.max(0, Math.min(1, this.escapeRemainingSec / 120));
        this.collapseRadius = Math.max(
          220,
          this.initialCollapseRadius * (1 - collapseProgress * 0.85)
        );
        this.collapseDps = 25 + 30 * collapseProgress;

        for (const op of squad) {
          if (!op || op.alive === false || typeof op.x !== 'number') continue;
          const dist = Math.hypot(op.x - this.collapseCenter.x, op.y - this.collapseCenter.y);
          if (dist > this.collapseRadius) {
            if (typeof op.takeDamage === 'function') {
              op.takeDamage(this.collapseDps * dt, 5, 0, true, 'SINGULARITY_IMPLOSION');
            } else if (typeof op.hp === 'number') {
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
  }

  _updateExtractionZones(dt, world, squad, mechSystem, successOutcome, relayEvent) {
    if (!world || !Array.isArray(world.extractionZones)) return;
    const standingSquad = squad.filter((op) => isOperatorStanding(op) && typeof op.x === 'number');

    let holdingZone = null;
    for (const ez of world.extractionZones) {
      if (!ez.active) continue;
      const operatorsInside = standingSquad.filter(
        (op) => Math.hypot(op.x - ez.x, op.y - ez.y) <= ez.radius
      );
      if (operatorsInside.length > 0) {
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
          message: `CRIMSON ALERT: Extraction Shuttle inbound to ${holdingZone.name} — hold perimeter for ${this.extractionHoldDurationSec}s!`
        });
      }

      this.extractionActive = true;
      this.activeExtractionZoneId = holdingZone.id;
      this.extractionElapsedSec = Math.min(
        this.extractionHoldDurationSec,
        this.extractionElapsedSec + dt
      );
      this.extractionTimer = Math.max(
        0,
        Number((this.extractionHoldDurationSec - this.extractionElapsedSec).toFixed(2))
      );
      this.extractionProgress = Math.min(
        1,
        this.extractionElapsedSec / Math.max(1, this.extractionHoldDurationSec)
      );
      holdingZone.holdTimer = this.extractionTimer;

      // Check if an intact allied Vanguard Frame is docked inside the extraction pad (+35% Engineering Bonus)
      if (mechSystem && Array.isArray(mechSystem.frames)) {
        const mechInZone = mechSystem.frames.some(
          (f) => f && f.hp > 0 && (f.team === 'PLAYER' || !f.team) &&
            Math.hypot(f.x - holdingZone.x, f.y - holdingZone.y) <= holdingZone.radius + 45
        );
        if (mechInZone) this.stats.intactMechExtracted = true;
      }

      if (this.extractionElapsedSec >= this.extractionHoldDurationSec) {
        holdingZone.completed = true;
        this._concludeMatch(successOutcome, squad, mechSystem, relayEvent);
      }
    } else if (this.extractionActive) {
      // Decay hold progress slowly if pushed off pad, rather than instant hard reset
      this.extractionElapsedSec = Math.max(0, this.extractionElapsedSec - dt * 0.5);
      this.extractionTimer = Number(
        (this.extractionHoldDurationSec - this.extractionElapsedSec).toFixed(2)
      );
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
    this.lastRewards = this.computeMatchRewards(outcome, aggregatedStats);

    relayEvent({
      type: 'MATCH_ENDED',
      outcome,
      stageId: this.stageId,
      elapsedSec: this.elapsedSec,
      rewards: this.lastRewards
    });
  }

  /**
   * Collects physical ZPC, Salvage Scrap, Kills & Mech Extraction status across the 4-operator squad
   */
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

    // Include Zero-Point Cores stored inside anchored MCV-9 Anvil internal shielded cargo racks
    if (mechSystem && Array.isArray(mechSystem.frames)) {
      for (const frame of mechSystem.frames) {
        if (frame && frame.hp > 0 && (frame.team === 'PLAYER' || !frame.team)) {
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
      raidEncountersCleared: this.stats.raidEncountersCleared,
      intactMechExtracted: this.stats.intactMechExtracted,
      fullSquadExtracted: squad.length >= 4 && standingCount === squad.length,
      elapsedSec: this.elapsedSec,
      weeklyEarnedAC: this.weeklyEarnedAC,
      currentRankSR: this.currentRankSR
    };
  }

  /**
   * Computes deterministic post-match rewards:
   * - On Victory ('EXTRACTED' | 'RAID_CLEARED'):
   *   100% extracted Zero-Point Cores + 100% Salvage Scrap (+35% intact Vanguard Frame clamp bonus)
   *   + earnable Aegis Credits (capped against 350 AC/week) + War Medals + Match XP + positive Ranked SR delta.
   * - On Defeat ('SQUAD_WIPED'):
   *   35% Blackbox Scrap Insurance on collected Salvage Scrap, 0 physical Zero-Point Cores,
   *   100% earned Match XP & uplinked bunker Aegis Credits (within 350 AC/week cap), negative Ranked SR delta.
   */
  computeMatchRewards(outcome, stats = {}) {
    const resolvedOutcome = outcome || this.matchOutcome || 'SQUAD_WIPED';
    const isVictory = resolvedOutcome === 'EXTRACTED' || resolvedOutcome === 'RAID_CLEARED';
    const isRaid = resolvedOutcome === 'RAID_CLEARED' || stats.mode === 'RAID' || this.mode === 'RAID';

    const rawZpc = Math.max(
      0,
      Number(stats.zeroPointCores ?? stats.zpc ?? stats.zpcCarried ?? stats.zpcCollected ?? 0)
    );
    const rawScrap = Math.max(
      0,
      Number(stats.salvageScrap ?? stats.scrap ?? stats.scrapCarried ?? stats.scrapCollected ?? 0)
    );
    const rawAC = Math.max(
      0,
      Number(stats.aegisCredits ?? stats.ac ?? stats.aegisCreditsFound ?? 0)
    );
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

    // 1. Physical Zero-Point Cores (100% on live extraction/raid clear; 0 on squad wipe!)
    const zeroPointCores = isVictory ? Math.floor(rawZpc) : 0;

    // 2. Salvage Scrap (100% on victory, +35% Engineering Bonus if docking intact mech;
    //    35% Blackbox Scrap Insurance on SQUAD_WIPED, avoiding IEEE-754 float precision drift)
    let salvageScrap = 0;
    if (isVictory) {
      const mechMultiplier = intactMech ? 1.35 : 1.0;
      salvageScrap = Math.floor(Math.round(rawScrap * mechMultiplier * 10000) / 10000);
    } else {
      salvageScrap = Math.floor(Math.round(rawScrap * BLACKBOX_INSURANCE_RATE * 10000) / 10000);
    }

    // 3. Aegis Credits (Earnable Encrypted Bunker caches respecting 350 AC/week account cap)
    const aegisCredits = Math.min(Math.floor(rawAC), remainingWeeklyAcAllowance);

    // 4. War Medals (100% extracted on victory; reduced consolation on wipe)
    let warMedals = 0;
    if (explicitMedals !== undefined && explicitMedals !== null) {
      warMedals = isVictory
        ? Math.floor(Number(explicitMedals))
        : Math.floor(Math.round(Number(explicitMedals) * BLACKBOX_INSURANCE_RATE * 10000) / 10000);
    } else {
      const baseVictoryMedals = isRaid ? 14 : 7 + Math.min(7, zeroPointCores * 2);
      warMedals = isVictory ? baseVictoryMedals : 2;
    }

    // 5. Account & Role Mastery XP (100% retained even on wipe via Blackbox Telemetry Pod)
    const combatXp = kills * 85 + mechKills * 220 + bossKills * 550 + objectives * 160;
    const extractionXp = isVictory
      ? (isRaid ? 1800 : 850) + zeroPointCores * 320 + (intactMech ? 300 : 0)
      : 300;
    const xp = Math.max(250, Math.round(combatXp + extractionXp));
    const roleXp = Math.round(xp * 0.65);

    // 6. Protocol Trials Ranked Skill Rating (SR) Delta (Chapter 03 Section 1.4 Formula)
    const currentSR = Number(stats.currentRankSR ?? this.currentRankSR ?? 1200);
    const entryCost = this._computeRankedEntryCost(currentSR);
    const placementAndExtractScore = isVictory
      ? Math.round((42 + Math.min(24, zeroPointCores * 8)) * (fullSquadExtracted ? 1.15 : 1.0))
      : 6;
    const combatScore = Math.min(28, kills * 3 + mechKills * 8 + bossKills * 12);
    const objectiveScore = Math.min(22, objectives * 5);
    let srDelta = Math.round(placementAndExtractScore + combatScore + objectiveScore - entryCost);
    if (isVictory && srDelta < 15) srDelta = 15;
    if (!isVictory && srDelta > -8) srDelta = -12;

    // 7. Meridian Orbital War Map Regiment Sector Contribution Points
    const regimentContribution = isVictory
      ? (isRaid ? 45 : 18 + zeroPointCores * 6)
      : 4;

    return {
      outcome: resolvedOutcome,
      victory: isVictory,
      stageId: stats.stageId || this.stageId,
      mode: isRaid ? 'RAID' : 'PVPVE',
      roleId: stats.roleId || 'COMMANDER',

      // Canonical currency rewards + shorthand aliases for seamless peer integration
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

      blackboxInsuranceApplied: !isVictory,
      insuranceRate: !isVictory ? BLACKBOX_INSURANCE_RATE : 1.0,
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

    // PvPvE 3-Phase Objectives
    if (this.phase === 1) {
      const captured = world && Array.isArray(world.tWattRelays)
        ? world.tWattRelays.filter((r) => r.ownerTeam === 'PLAYER').length
        : this.stats.relaysCaptured;
      objectives.push({
        id: 'p1_relays',
        title: 'Capture Sector T-Watt Relays',
        description: 'Decrypt Sub-Relays to bank 600–950 Squad T-Watts before Heavy Drop Lane opens.',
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
        description: 'Destroy the sector Apex Iron Swarm threat for high-purity ZPC & chassis salvage.',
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
        title: this.extractionActive
          ? `Hold Extraction Perimeter (${Math.ceil(this.extractionTimer)}s)`
          : 'Call & Hold Extraction Drop-Ship',
        description: 'Stay inside the safe Protocol Zero eye and hold the landing pad to extract 100% ZPC & Scrap.',
        progress: Number(this.extractionProgress.toFixed(2)),
        target: 1,
        completed: this.matchOutcome === 'EXTRACTED',
        x: ez ? ez.x : 1200,
        y: ez ? ez.y : 190,
        priority: 'CRITICAL'
      });
    }

    // Optional Dual-Key Encrypted Orbital Bunker side objective across Phases 1–3
    if (world && Array.isArray(world.encryptedBunkers)) {
      const unopened = world.encryptedBunkers.find((b) => !b.opened);
      if (unopened) {
        objectives.push({
          id: 'opt_encrypted_bunker',
          title: 'Unseal Dual-Key Encrypted Orbital Bunker',
          description: `Synchronize dual pads for +${unopened.acReward} earnable Aegis Credits (350 AC/week cap).`,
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
