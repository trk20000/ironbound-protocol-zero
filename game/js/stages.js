/**
 * IRONBOUND: PROTOCOL ZERO — World, Level Design & Dynamic Stage Architecture
 * Implements Chapter 02 Section 4:
 * - All 5 Launch Stages (4 PvPvE Contested Drop Sectors + Endgame Co-op Raid "The Zero Core")
 * - Three-Strata / 3-Lane Asymmetric Combined-Arms Layouts (Outer Mechanized Avenue,
 *   Mid Industrial Complex, Central <2.6m Infantry-Only ZPC Vault Interior)
 * - 4-Tier Server-Authoritative Destructible & Reinforced Cover Obstacles
 * - Circle-AABB Collision Resolution (with <2.6m Heavy Mech Vault Exclusion) & Slab Raycasting
 * - Dual-Key Encrypted Orbital Bunkers (25–50 AC respecting 350 AC/week cap), T-Watt Relays,
 *   Phase 3 Contested Extraction Pads, and Stage-Specific Dynamic Hazards & Raid Encounters.
 */

import { PALETTE, SCALE, GAME_CONFIG } from './constants.js';

const PX_PER_METER = typeof SCALE === 'number' && SCALE > 0 ? SCALE : 10;
const VAULT_MAX_MECH_HEIGHT_M = 2.6;
const WEEKLY_AC_CAP = (GAME_CONFIG && typeof GAME_CONFIG.weeklyAcCap === 'number')
  ? GAME_CONFIG.weeklyAcCap
  : 350;

const BASE_PALETTE = Object.assign({
  bg: '#0B0E14',
  card: '#131924',
  fg: '#E2E8F0',
  titanium: '#94A3B8',
  amber: '#F59E0B',
  cyan: '#06B6D4',
  crimson: '#EF4444',
  emerald: '#10B981'
}, PALETTE || {});

/**
 * Master Metadata Dictionary of all 5 Launch Stages + Endgame Raid
 */
export const STAGES = {
  tartarus: {
    id: 'tartarus',
    name: 'Sector 01: Foundry Tartarus',
    subtitle: 'Zero-Point Alloy Smelting Complex — Meridian Inner Girdle',
    mode: 'PVPVE',
    width: 2400,
    height: 2400,
    biomePalette: {
      bg: '#0B0E14',
      floor: '#12151C',
      grid: '#1E2430',
      laneOuter: '#171B24',
      laneMid: '#1A1E28',
      vaultFloor: '#141B26',
      vaultBorder: BASE_PALETTE.amber,
      wallTier1: '#475569',
      wallTier2: '#64748B',
      wallTier3: '#D97706',
      wallTier4: '#1E293B',
      accent: BASE_PALETTE.amber,
      hazardPrimary: '#F59E0B',
      hazardSecondary: '#EF4444',
      ambientGlow: 'rgba(245, 158, 11, 0.16)'
    },
    coolingModifier: 0.85,
    gravityModifier: 1.0,
    hazardsDesc: 'Interactive Molten Slag Valves flooding Crucible channels with 400 DPS thermal slag (+40% Heat/s) and Retractable Electromagnetic Ore Bridges.',
    bossName: 'Hephaestus-09 Furnace Titan'
  },

  cosmodrome: {
    id: 'cosmodrome',
    name: 'Sector 02: Glassed Cosmodrome',
    subtitle: 'Vitrified Equatorial Launch Silos & Orbital Crawlerway',
    mode: 'PVPVE',
    width: 2600,
    height: 2400,
    biomePalette: {
      bg: '#090D14',
      floor: '#101722',
      grid: '#1D283A',
      laneOuter: '#141D2B',
      laneMid: '#182232',
      vaultFloor: '#121C2B',
      vaultBorder: BASE_PALETTE.cyan,
      wallTier1: '#4B5563',
      wallTier2: '#64748B',
      wallTier3: '#38BDF8',
      wallTier4: '#1E293B',
      accent: BASE_PALETTE.cyan,
      hazardPrimary: '#38BDF8',
      hazardSecondary: '#F59E0B',
      ambientGlow: 'rgba(56, 189, 248, 0.14)'
    },
    coolingModifier: 1.0,
    gravityModifier: 1.0,
    hazardsDesc: 'Periodic Silica Lightning Squalls (45m visibility cap, radar/shield jamming, static arcs) and Static Booster Rocket Exhaust Trenches (1,500 DPS purge).',
    bossName: 'Swarm Valkyrie Carrier'
  },

  helios: {
    id: 'helios',
    name: 'Sector 03: Cryo-Vault Helios',
    subtitle: 'Sub-Zero Quantum AI Server Bank & Liquid-N2 Coolant Basin',
    mode: 'PVPVE',
    width: 2400,
    height: 2400,
    biomePalette: {
      bg: '#081119',
      floor: '#0F1D2A',
      grid: '#1A3044',
      laneOuter: '#132738',
      laneMid: '#152A3C',
      vaultFloor: '#0D2130',
      vaultBorder: '#06B6D4',
      wallTier1: '#67E8F9',
      wallTier2: '#38BDF8',
      wallTier3: '#06B6D4',
      wallTier4: '#1E3A5F',
      accent: BASE_PALETTE.cyan,
      hazardPrimary: '#06B6D4',
      hazardSecondary: '#E0F2FE',
      ambientGlow: 'rgba(6, 182, 212, 0.18)'
    },
    coolingModifier: 1.25,
    gravityModifier: 1.0,
    hazardsDesc: 'Breakable Liquid-N2 Ice Basin (cracks under heavy Vanguard Frames for 5s freeze + 250 Cold DPS), +25% faster Exo-Rig cooling (-25% heat buildup), and Cryo-Vent Whiteout cycles.',
    bossName: 'Cloaked Wendigo Pack'
  },

  aegis: {
    id: 'aegis',
    name: 'Sector 04: Orbital Tether Aegis',
    subtitle: 'Space Elevator Counterweight Dock & 0.35g Fracture Spine',
    mode: 'PVPVE',
    width: 2800,
    height: 2000,
    biomePalette: {
      bg: '#070A10',
      floor: '#111622',
      grid: '#1F293D',
      laneOuter: '#151C2C',
      laneMid: '#192234',
      vaultFloor: '#131A29',
      vaultBorder: '#A855F7',
      wallTier1: '#52525B',
      wallTier2: '#71717A',
      wallTier3: '#C084FC',
      wallTier4: '#18181B',
      accent: '#38BDF8',
      hazardPrimary: '#A855F7',
      hazardSecondary: '#EF4444',
      ambientGlow: 'rgba(168, 85, 247, 0.15)'
    },
    coolingModifier: 1.0,
    gravityModifier: 0.35,
    hazardsDesc: '0.35g Low-G Fracture Domes (boosted movement & jump-jets), Vacuum Decompression Airlock viewports (4.0s hull pull), and Moving Armored Mag-Lev Zero-Train objective.',
    bossName: 'Armored Mag-Lev Zero-Train'
  },

  zerocore: {
    id: 'zerocore',
    name: 'Endgame Raid: The Zero Core',
    subtitle: '4–8 Player Synchronized PvE Orbital Singularity Siege',
    mode: 'RAID',
    width: 3000,
    height: 2400,
    biomePalette: {
      bg: '#07080D',
      floor: '#11131D',
      grid: '#221E30',
      laneOuter: '#171624',
      laneMid: '#1B192B',
      vaultFloor: '#191326',
      vaultBorder: BASE_PALETTE.crimson,
      wallTier1: '#475569',
      wallTier2: '#64748B',
      wallTier3: '#EF4444',
      wallTier4: '#1E1B2E',
      accent: BASE_PALETTE.crimson,
      hazardPrimary: '#EF4444',
      hazardSecondary: '#F59E0B',
      ambientGlow: 'rgba(239, 68, 68, 0.18)'
    },
    coolingModifier: 0.95,
    gravityModifier: 1.0,
    hazardsDesc: 'Encounter 1: Kessler Debris Gauntlet & 3 Phase-Shield Pylons -> Encounter 2: Twin Conduit Split-Squad Sync Pads -> Encounter 3: 3-Phase Boss ARCHON-ZERO & 120s Reactor Collapse Escape Run.',
    bossName: 'ARCHON-ZERO'
  }
};

/**
 * Helper to emit structured world events into an array or callback
 */
function pushWorldEvent(events, payload) {
  if (!payload) return;
  if (Array.isArray(events)) {
    events.push(payload);
  } else if (typeof events === 'function') {
    events(payload);
  }
}

/**
 * Normalizes flexible entity collections (Array or Object dictionary of arrays)
 */
function normalizeEntityList(entities) {
  if (!entities) return [];
  if (Array.isArray(entities)) return entities.filter(Boolean);
  if (typeof entities === 'object') {
    const out = [];
    for (const key of ['operators', 'playerSquad', 'rivalOperators', 'enemies', 'mechs', 'frames', 'all']) {
      if (Array.isArray(entities[key])) {
        for (const item of entities[key]) {
          if (item && !out.includes(item)) out.push(item);
        }
      }
    }
    return out;
  }
  return [];
}

/**
 * Determines whether an entity/flag counts as a heavy vault-restricted mech (>= 2.6m)
 */
function resolveIsHeavyMech(entityOrFlag) {
  if (typeof entityOrFlag === 'boolean') return entityOrFlag;
  if (typeof entityOrFlag === 'number') return entityOrFlag >= VAULT_MAX_MECH_HEIGHT_M;
  if (entityOrFlag && typeof entityOrFlag === 'object') {
    if (typeof entityOrFlag.vaultRestricted === 'boolean') return entityOrFlag.vaultRestricted;
    if (typeof entityOrFlag.heightMeters === 'number') return entityOrFlag.heightMeters >= VAULT_MAX_MECH_HEIGHT_M;
    if (typeof entityOrFlag.frameType === 'string') {
      return entityOrFlag.frameType !== 'GOLIATH';
    }
    if (entityOrFlag.isMech) return true;
  }
  return Boolean(entityOrFlag);
}

function pointInRect(px, py, rx, ry, rw, rh) {
  return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
}

function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) < (r * r);
}

/**
 * Applies damage safely to an Operator, Enemy, or VanguardFrame instance
 */
function applyHazardDamage(entity, amount, apTier = 4, damageType = 'HAZARD') {
  if (!entity || amount <= 0) return;
  if (entity.alive === false) return;
  if (typeof entity.takeDamage === 'function') {
    entity.takeDamage(amount, apTier, 0, true, damageType);
  } else if (typeof entity.hp === 'number') {
    entity.hp = Math.max(0, entity.hp - amount);
    if (entity.hp <= 0 && 'alive' in entity) {
      entity.alive = false;
    }
  }
}

/**
 * Playable Stage WorldState Instance
 */
export class WorldState {
  constructor(meta) {
    this.id = meta.id;
    this.stageId = meta.id;
    this.name = meta.name;
    this.subtitle = meta.subtitle;
    this.mode = meta.mode;
    this.width = meta.width;
    this.height = meta.height;
    this.biomePalette = Object.assign({}, meta.biomePalette);
    this.coolingModifier = meta.coolingModifier;
    this.heatBuildupMultiplier = meta.coolingModifier > 0 ? Number((1 / meta.coolingModifier).toFixed(3)) : 1.0;
    this.gravityModifier = meta.gravityModifier;
    this.hazardsDesc = meta.hazardsDesc;
    this.bossName = meta.bossName;

    this.lanes = [];
    this.walls = [];
    this.zpcVaults = [];
    this.encryptedBunkers = [];
    this.tWattRelays = [];
    this.extractionZones = [];
    this.hazards = [];
    this.spawnPoints = {
      playerSquad: [],
      rivalSquads: [],
      swarmWaves: [],
      boss: null
    };
    this.bossSpawn = null;
    this.visibilityRangePx = 3000;
    this.whiteoutAlpha = 0;
    this.elapsedHazardSec = 0;
    this.raidState = null;
    this.recentEvents = [];
  }

  /**
   * Adds a 4-tier cover/structural wall obstacle
   * Tier 1: Micro-cover (300 HP, destructible, waist-high -> blocksVision: false)
   * Tier 2: Breach Bulkhead (850 HP, destructible, blocksVision: true)
   * Tier 3: Dynamic Hazard / Reinforced Node (1500 HP or custom valve HP, destructible, blocksVision: true)
   * Tier 4: Orbital Spine Titanium Girder (Indestructible, blocksMechs: true, blocksVision: true)
   */
  addWall({
    id,
    x,
    y,
    w,
    h,
    tier = 4,
    hp,
    blocksMechs = true,
    blocksInfantry = true,
    blocksVision,
    destructible,
    overheadOnly = false,
    ceilingMeters = null,
    linkedHazardId = null,
    label = ''
  }) {
    const clampedTier = Math.max(1, Math.min(4, tier));
    const isDestructible = typeof destructible === 'boolean' ? destructible : clampedTier < 4;
    const defaultHpByTier = { 1: 320, 2: 880, 3: 1500, 4: 99999 };
    const resolvedHp = typeof hp === 'number' ? hp : defaultHpByTier[clampedTier];
    const resolvedVision = typeof blocksVision === 'boolean'
      ? blocksVision
      : (overheadOnly ? false : clampedTier >= 2);

    const wall = {
      id: id || `wall_${this.walls.length + 1}`,
      x,
      y,
      w,
      h,
      tier: clampedTier,
      armorTier: clampedTier,
      hp: resolvedHp,
      maxHp: resolvedHp,
      blocksMechs: Boolean(blocksMechs),
      blocksInfantry: overheadOnly ? false : Boolean(blocksInfantry),
      blocksProjectiles: !overheadOnly,
      blocksVision: resolvedVision,
      destructible: isDestructible,
      destroyed: false,
      _destructionFinalized: false,
      overheadOnly: Boolean(overheadOnly),
      ceilingMeters,
      linkedHazardId,
      label
    };
    this.walls.push(wall);
    return wall;
  }

  /**
   * Builds an Infantry-Only Zero-Point Core Vault (<2.6m ceiling rule -> ceilingMeters: 2.4)
   * Surrounded by Tier-4 titanium outer walls with 4 infantry doorways capped by 2.4m overhead lintels
   * and Tier-1/2 interior CQB tactical cover.
   */
  addZpcVaultCompound({
    id,
    name,
    x,
    y,
    w = 360,
    h = 360,
    cores = 2,
    breachDurationSec = 7.0
  }) {
    const wallThickness = 24;
    const doorWidth = 76; // 7.6m wide CQB doorway, but 2.4m vertical height clearance!
    const halfHorizSpan = Math.floor((w - doorWidth) / 2);
    const halfVertSpan = Math.floor((h - doorWidth) / 2);

    // Top walls (North 2.4m Infantry-Only Doorway gap enforced for mechs via zpcVaults <2.6m ceiling check)
    this.addWall({ id: `${id}_nw_top`, x, y, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_ne_top`, x: x + w - halfHorizSpan, y, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });

    // Bottom walls (South 2.4m Infantry-Only Doorway gap)
    this.addWall({ id: `${id}_sw_bot`, x, y: y + h - wallThickness, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_se_bot`, x: x + w - halfHorizSpan, y: y + h - wallThickness, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });

    // Left walls (West 2.4m Infantry-Only Doorway gap)
    this.addWall({ id: `${id}_nw_left`, x, y: y + wallThickness, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_sw_left`, x, y: y + h - halfVertSpan, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });

    // Right walls (East 2.4m Infantry-Only Doorway gap)
    this.addWall({ id: `${id}_ne_right`, x: x + w - wallThickness, y: y + wallThickness, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_se_right`, x: x + w - wallThickness, y: y + h - halfVertSpan, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });

    // Interior Tier-1 CQB server racks & Tier-2 security partition
    this.addWall({
      id: `${id}_cqb_rack_1`,
      x: x + 76,
      y: y + 84,
      w: 58,
      h: 22,
      tier: 1,
      blocksMechs: true,
      label: 'Vault Server Rack'
    });
    this.addWall({
      id: `${id}_cqb_rack_2`,
      x: x + w - 134,
      y: y + h - 106,
      w: 58,
      h: 22,
      tier: 1,
      blocksMechs: true,
      label: 'Vault Server Rack'
    });
    this.addWall({
      id: `${id}_breach_door_n`,
      x: x + halfHorizSpan + 4,
      y: y + wallThickness + 4,
      w: doorWidth - 8,
      h: 14,
      tier: 2,
      hp: 650,
      label: 'Tier-2 Vault Blast Shutter'
    });

    const vault = {
      id,
      name,
      x,
      y,
      w,
      h,
      centerX: x + w / 2,
      centerY: y + h / 2,
      ceilingMeters: 2.4,
      maxMechClearanceMeters: VAULT_MAX_MECH_HEIGHT_M,
      infantryOnly: true,
      blocksMechs: true,
      coresRemaining: cores,
      totalCores: cores,
      breachTimer: 0,
      breachProgress: 0,
      breachDurationSec,
      breached: false,
      unsealed: this.mode === 'RAID',
      interactRadius: 85
    };
    this.zpcVaults.push(vault);
    return vault;
  }

  /**
   * Returns true if point (x, y) lies inside an Infantry-Only (<2.6m) ZPC Vault interior
   */
  isInsideVault(x, y) {
    for (const vault of this.zpcVaults) {
      if (vault.ceilingMeters < VAULT_MAX_MECH_HEIGHT_M && pointInRect(x, y, vault.x, vault.y, vault.w, vault.h)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Returns effective gravity multiplier at world coordinates (x, y)
   */
  getGravityAt(x, y) {
    for (const h of this.hazards) {
      if (h.type === 'LOW_G_DOME' && h.active) {
        const dx = x - h.x;
        const dy = y - h.y;
        if (dx * dx + dy * dy <= h.radius * h.radius) {
          return h.gravity || 0.35;
        }
      }
    }
    return this.gravityModifier;
  }

  /**
   * Returns effective Exo-Rig / Mech passive cooling rate multiplier at (x, y)
   */
  getCoolingModifierAt(x, y) {
    let mod = this.coolingModifier;
    for (const h of this.hazards) {
      if (h.type === 'SLAG_CHANNEL' && h.active) {
        if (pointInRect(x, y, h.x - 30, h.y - 30, h.w + 60, h.h + 60)) {
          mod *= 0.55;
        }
      } else if (h.type === 'THERMAL_DOME' && h.active) {
        const dx = x - h.x;
        const dy = y - h.y;
        if (dx * dx + dy * dy <= h.radius * h.radius) {
          mod *= 0.92;
        }
      }
    }
    return mod;
  }

  /**
   * Applies damage to a destructible wall (Tiers 1..3), triggers linked Tier-3 hazard nodes on break
   */
  damageWall(wallOrId, rawDamage, weaponAP = 3, events = null) {
    const wall = typeof wallOrId === 'string'
      ? this.walls.find((w) => w.id === wallOrId)
      : wallOrId;
    if (!wall || wall.destroyed || !wall.destructible || rawDamage <= 0) {
      return { destroyed: false, damageApplied: 0, wall: wall || null };
    }

    // Tier-2/3 reinforced structures resist low-AP small arms slightly, encouraging Breacher/Mech/AP3+ breaching
    const tierDeficit = Math.max(0, wall.tier - weaponAP);
    const mitigation = Math.max(0.2, 1 - tierDeficit * 0.25);
    const finalDmg = rawDamage * mitigation;
    wall.hp = Math.max(0, wall.hp - finalDmg);

    if (wall.hp <= 0) {
      this._finalizeWallDestruction(wall, events);
      return { destroyed: true, damageApplied: finalDmg, wall };
    }
    return { destroyed: false, damageApplied: finalDmg, wall };
  }

  _finalizeWallDestruction(wall, events = null) {
    if (!wall || wall._destructionFinalized) return;
    wall._destructionFinalized = true;
    wall.destroyed = true;
    wall.hp = 0;
    pushWorldEvent(events, {
      type: 'WALL_DESTROYED',
      wallId: wall.id,
      tier: wall.tier,
      x: wall.x + wall.w / 2,
      y: wall.y + wall.h / 2,
      label: wall.label
    });

    if (wall.linkedHazardId) {
      this.triggerHazard(wall.linkedHazardId, events);
    }
  }

  /**
   * Manually triggers an interactive environmental hazard (via gunfire on Tier-3 valve, Recon Cyber-Deck hack, or switch)
   */
  triggerHazard(hazardId, events = null) {
    const hazard = this.hazards.find((h) => h.id === hazardId);
    if (!hazard) return false;

    if (hazard.type === 'SLAG_CHANNEL') {
      if (!hazard.active && !hazard.telegraphing) {
        hazard.telegraphing = true;
        hazard.telegraphRemaining = hazard.telegraphDurationSec || 2.5;
        pushWorldEvent(events, {
          type: 'HAZARD_TELEGRAPH',
          hazardId: hazard.id,
          hazardType: hazard.type,
          message: `WARNING: ${hazard.name} Crucible Valve ruptured! Molten slag flood imminent!`
        });
        return true;
      }
    } else if (hazard.type === 'ORE_BRIDGE') {
      hazard.retracted = !hazard.retracted;
      hazard.active = hazard.retracted;
      hazard.timerRemaining = 25.0;
      if (hazard.bridgeBlockWall) {
        hazard.bridgeBlockWall.destroyed = !hazard.retracted;
        hazard.bridgeBlockWall.hp = hazard.retracted ? 99999 : 0;
      }
      pushWorldEvent(events, {
        type: 'HAZARD_ACTIVATED',
        hazardId: hazard.id,
        hazardType: hazard.type,
        retracted: hazard.retracted
      });
      return true;
    } else if (hazard.type === 'EXHAUST_TRENCH') {
      if (!hazard.active && !hazard.telegraphing) {
        hazard.telegraphing = true;
        hazard.telegraphRemaining = hazard.telegraphDurationSec || 3.5;
        pushWorldEvent(events, {
          type: 'HAZARD_TELEGRAPH',
          hazardId: hazard.id,
          hazardType: hazard.type,
          message: `KLAXON: ${hazard.name} static booster test-fire sequence initiated!`
        });
        return true;
      }
    } else if (hazard.type === 'DECOMPRESSION_AIRLOCK') {
      if (!hazard.active && !hazard.sealed) {
        hazard.active = true;
        hazard.timerRemaining = hazard.durationSec || 4.0;
        pushWorldEvent(events, {
          type: 'HAZARD_ACTIVATED',
          hazardId: hazard.id,
          hazardType: hazard.type,
          message: `HULL BREACH: ${hazard.name} experiencing 4.0s Vacuum Decompression Pull!`
        });
        return true;
      }
    } else if (hazard.type === 'CRYO_PIPE_BURST') {
      hazard.active = true;
      hazard.timerRemaining = hazard.durationSec || 12.0;
      pushWorldEvent(events, {
        type: 'HAZARD_ACTIVATED',
        hazardId: hazard.id,
        hazardType: hazard.type,
        x: hazard.x,
        y: hazard.y,
        radius: hazard.radius,
        message: `${hazard.name} ruptured — liquid-N2 frost cloud coating cloaked threats!`
      });
      return true;
    } else if (hazard.type === 'RAID_SHIELD_PYLON' || hazard.type === 'RAID_CRYO_POD') {
      hazard.destroyed = true;
      hazard.active = false;
      pushWorldEvent(events, {
        type: 'RAID_MECHANIC_TRIGGERED',
        hazardId: hazard.id,
        hazardType: hazard.type
      });
      return true;
    }
    return false;
  }

  /**
   * Resolves circle collision against stage perimeter, active 4-tier walls,
   * and <2.6m Infantry-Only ZPC Vault Interiors when `isMech` is true.
   */
  resolveCircleCollision(x, y, radius = 14, isMech = false) {
    const r = Math.max(2, radius);
    const heavyMech = resolveIsHeavyMech(isMech);

    let cx = Math.max(r, Math.min(this.width - r, x));
    let cy = Math.max(r, Math.min(this.height - r, y));
    let collided = cx !== x || cy !== y;
    let blockedByVault = false;
    let hitWall = null;

    const pushOutRect = (rx, ry, rw, rh) => {
      const closestX = Math.max(rx, Math.min(cx, rx + rw));
      const closestY = Math.max(ry, Math.min(cy, ry + rh));
      const dx = cx - closestX;
      const dy = cy - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= r * r) return false;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const overlap = r - dist;
        cx += (dx / dist) * overlap;
        cy += (dy / dist) * overlap;
      } else {
        // Circle center is inside rectangle: push out along shallowest axis
        const leftPen = (cx - rx) + r;
        const rightPen = (rx + rw - cx) + r;
        const topPen = (cy - ry) + r;
        const botPen = (ry + rh - cy) + r;
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) cx = rx - r;
        else if (minPen === rightPen) cx = rx + rw + r;
        else if (minPen === topPen) cy = ry - r;
        else cy = ry + rh + r;
      }
      return true;
    };

    // Two resolution passes prevent corner pinch tunneling
    for (let pass = 0; pass < 2; pass++) {
      // 1. Enforce <2.6m Vault Threshold Exclusion for Heavy Mechs
      if (heavyMech) {
        for (const vault of this.zpcVaults) {
          if (vault.ceilingMeters < VAULT_MAX_MECH_HEIGHT_M) {
            if (pushOutRect(vault.x, vault.y, vault.w, vault.h)) {
              collided = true;
              blockedByVault = true;
            }
          }
        }
      }

      // 2. Enforce active 4-tier cover & structural walls
      for (const wall of this.walls) {
        if (wall.destroyed) continue;
        if (wall.overheadOnly && !heavyMech) continue;
        if (heavyMech && !wall.blocksMechs) continue;
        if (!heavyMech && !wall.overheadOnly && wall.blocksInfantry === false) continue;

        if (pushOutRect(wall.x, wall.y, wall.w, wall.h)) {
          collided = true;
          if (wall.overheadOnly && heavyMech) blockedByVault = true;
          if (!hitWall) hitWall = wall;
        }
      }

      // 3. Moving Mag-Lev Zero-Train physical hull collision on Sector 04 Aegis
      for (const h of this.hazards) {
        if (h.type === 'MAGLEV_TRAIN' && h.active && !h.destroyed) {
          if (pushOutRect(h.x, h.y, h.w, h.h)) {
            collided = true;
          }
        }
      }

      cx = Math.max(r, Math.min(this.width - r, cx));
      cy = Math.max(r, Math.min(this.height - r, cy));
    }

    return {
      x: cx,
      y: cy,
      collided,
      blockedByVault,
      hitWall
    };
  }

  /**
   * Deterministic Slab Raycast from (x1, y1) to (x2, y2) against active walls.
   * Returns `null` if unobstructed, or `{ hit: true, x, y, dist, distance, t, wall, wallId, normalX, normalY, normalAngle }`.
   */
  raycast(x1, y1, x2, y2, options = {}) {
    const visionOnly = Boolean(options && options.visionOnly);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1e-6) return null;

    let bestT = 1.000001;
    let bestWall = null;
    let bestNx = 0;
    let bestNy = 0;

    for (const wall of this.walls) {
      if (wall.destroyed || wall.overheadOnly) continue;
      if (visionOnly && !wall.blocksVision) continue;

      const minX = wall.x;
      const maxX = wall.x + wall.w;
      const minY = wall.y;
      const maxY = wall.y + wall.h;

      let tMin = 0;
      let tMax = 1;
      let nx = 0;
      let ny = 0;

      if (Math.abs(dx) < 1e-9) {
        if (x1 < minX || x1 > maxX) continue;
      } else {
        const invDx = 1 / dx;
        let t1 = (minX - x1) * invDx;
        let t2 = (maxX - x1) * invDx;
        let enterNx = -Math.sign(dx);
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        if (t1 > tMin) {
          tMin = t1;
          nx = enterNx;
          ny = 0;
        }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }

      if (Math.abs(dy) < 1e-9) {
        if (y1 < minY || y1 > maxY) continue;
      } else {
        const invDy = 1 / dy;
        let t1 = (minY - y1) * invDy;
        let t2 = (maxY - y1) * invDy;
        let enterNy = -Math.sign(dy);
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        if (t1 > tMin) {
          tMin = t1;
          nx = 0;
          ny = enterNy;
        }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }

      if (tMin >= 0 && tMin <= 1 && tMin < bestT) {
        bestT = tMin;
        bestWall = wall;
        // Fallback normal if ray started inside wall
        if (nx === 0 && ny === 0) {
          nx = -dx / segLen;
          ny = -dy / segLen;
        }
        bestNx = nx;
        bestNy = ny;
      }
    }

    if (!bestWall) return null;

    const hitX = x1 + dx * bestT;
    const hitY = y1 + dy * bestT;
    const dist = segLen * bestT;

    return {
      hit: true,
      x: hitX,
      y: hitY,
      dist,
      distance: dist,
      t: bestT,
      wall: bestWall,
      wallId: bestWall.id,
      normalX: bestNx,
      normalY: bestNy,
      normalAngle: Math.atan2(bestNy, bestNx)
    };
  }

  /**
   * Checks unobstructed optical line of sight between two points
   */
  hasLineOfSight(x1, y1, x2, y2) {
    if (Math.hypot(x2 - x1, y2 - y1) > this.visibilityRangePx) return false;
    return this.raycast(x1, y1, x2, y2, { visionOnly: true }) === null;
  }

  /**
   * Updates capturable Sector Power Relays generating squad T-Watts
   */
  updateRelays(dt, operators = [], mechSystem = null, events = null) {
    const ops = normalizeEntityList(operators).filter(
      (op) => op && op.alive !== false && !op.downed && typeof op.x === 'number'
    );

    for (const relay of this.tWattRelays) {
      const teamsPresent = new Set();
      for (const op of ops) {
        const dist = Math.hypot(op.x - relay.x, op.y - relay.y);
        if (dist <= relay.radius) {
          teamsPresent.add(op.team || 'PLAYER');
        }
      }

      if (teamsPresent.size === 1) {
        const activeTeam = [...teamsPresent][0];
        if (relay.ownerTeam !== activeTeam) {
          relay.contestingTeam = activeTeam;
          relay.captureProgress = Math.min(
            relay.captureTimeSec,
            relay.captureProgress + dt
          );
          if (relay.captureProgress >= relay.captureTimeSec) {
            relay.ownerTeam = activeTeam;
            relay.owner = activeTeam;
            relay.captured = String(activeTeam).toUpperCase() === 'PLAYER';
            relay.contestingTeam = null;
            relay.captureProgress = relay.captureTimeSec;
            if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
              mechSystem.earnTWatts(activeTeam, relay.initialGrantTWatts);
            }
            pushWorldEvent(events, {
              type: 'RELAY_CAPTURED',
              relayId: relay.id,
              relayName: relay.name,
              team: activeTeam,
              tWattsGranted: relay.initialGrantTWatts
            });
          }
        }
      } else if (teamsPresent.size === 0 && !relay.ownerTeam) {
        relay.captureProgress = Math.max(0, relay.captureProgress - dt * 0.5);
      }

      if (relay.ownerTeam && mechSystem && typeof mechSystem.earnTWatts === 'function') {
        mechSystem.earnTWatts(relay.ownerTeam, relay.passiveTWattsPerSec * dt);
      }
    }
  }

  /**
   * Updates Dual-Key Encrypted Orbital Bunkers (25–50 AC respecting 350 AC/week cap)
   */
  updateEncryptedBunkers(dt, operators = [], currentWeeklyEarnedAC = 0, events = null) {
    let newlyAwardedAC = 0;
    const playerOps = normalizeEntityList(operators).filter(
      (op) => op && op.alive !== false && !op.downed &&
        (!op.team || String(op.team).toUpperCase() === 'PLAYER' || op.team === 'alpha')
    );

    for (const bunker of this.encryptedBunkers) {
      if (bunker.opened) continue;

      const onPadA = playerOps.some((op) => Math.hypot(op.x - bunker.keyPadA.x, op.y - bunker.keyPadA.y) <= 68);
      const onPadB = playerOps.some((op) => Math.hypot(op.x - bunker.keyPadB.x, op.y - bunker.keyPadB.y) <= 68);
      const reconOverride = playerOps.some(
        (op) => op.roleId === 'RECON' && Math.hypot(op.x - bunker.x, op.y - bunker.y) <= bunker.radius + 25
      );

      bunker.keyPadA.active = onPadA;
      bunker.keyPadB.active = onPadB || (onPadA && reconOverride);

      if ((onPadA && onPadB) || (onPadA && reconOverride) || (onPadB && reconOverride)) {
        bunker.unlockProgress = Math.min(bunker.unlockDurationSec, bunker.unlockProgress + dt);
        if (bunker.unlockProgress >= bunker.unlockDurationSec) {
          bunker.opened = true;
          const remainingCap = Math.max(0, WEEKLY_AC_CAP - (currentWeeklyEarnedAC + newlyAwardedAC));
          const grantedAC = Math.min(bunker.acReward, remainingCap);
          bunker.grantedAC = grantedAC;
          newlyAwardedAC += grantedAC;

          if (playerOps[0]) {
            playerOps[0].scrapCarried = (playerOps[0].scrapCarried || 0) + bunker.scrapReward;
          }

          pushWorldEvent(events, {
            type: 'BUNKER_OPENED',
            bunkerId: bunker.id,
            bunkerName: bunker.name,
            acAwarded: grantedAC,
            warMedalsAwarded: bunker.warMedalsReward,
            scrapAwarded: bunker.scrapReward,
            weeklyCapReached: grantedAC < bunker.acReward
          });
        }
      } else {
        bunker.unlockProgress = Math.max(0, bunker.unlockProgress - dt * 0.35);
      }
    }

    return newlyAwardedAC;
  }

  /**
   * Updates Infantry-Only (<2.6m) Zero-Point Core Vault breaching & core pickup
   */
  updateZpcVaults(dt, operators = [], currentPhase = 2, events = null) {
    const ops = normalizeEntityList(operators).filter(
      (op) => op && op.alive !== false && !op.downed && !op.inMechId
    );

    for (const vault of this.zpcVaults) {
      if (currentPhase >= 2 || this.mode === 'RAID') {
        vault.unsealed = true;
      }
      if (!vault.unsealed || vault.coresRemaining <= 0) continue;

      const insideInfantry = ops.filter((op) =>
        pointInRect(op.x, op.y, vault.x + 18, vault.y + 18, vault.w - 36, vault.h - 36)
      );

      if (insideInfantry.length > 0) {
        if (!vault.breached) {
          vault.breachTimer = Math.min(vault.breachDurationSec, vault.breachTimer + dt * insideInfantry.length);
          vault.breachProgress = vault.breachTimer / vault.breachDurationSec;
          if (vault.breachTimer >= vault.breachDurationSec) {
            vault.breached = true;
            pushWorldEvent(events, {
              type: 'VAULT_BREACHED',
              vaultId: vault.id,
              vaultName: vault.name,
              coresAvailable: vault.coresRemaining
            });
          }
        }

        if (vault.breached && vault.coresRemaining > 0) {
          // Award extractable Zero-Point Core to infantry inside the vault center pedestal
          for (const op of insideInfantry) {
            if (vault.coresRemaining <= 0) break;
            const distCenter = Math.hypot(op.x - vault.centerX, op.y - vault.centerY);
            if (distCenter <= vault.interactRadius) {
              vault.coresRemaining -= 1;
              op.zpcCarried = (op.zpcCarried || 0) + 1;
              pushWorldEvent(events, {
                type: 'ZPC_EXTRACTED_FROM_VAULT',
                vaultId: vault.id,
                operatorId: op.id,
                team: op.team || 'PLAYER',
                coresRemaining: vault.coresRemaining
              });
            }
          }
        }
      }
    }
  }

  /**
   * Master Dynamic Stage Hazard & Raid Mechanics Simulation Tick
   */
  updateHazards(dt, entities = [], events = null) {
    if (dt <= 0) return;
    this.elapsedHazardSec += dt;
    const allEntities = normalizeEntityList(entities);

    // Sync any wall whose HP/destroyed state was mutated directly by external weapon/explosive systems
    for (const wall of this.walls) {
      if (wall.destructible && !wall._destructionFinalized && (wall.destroyed || wall.hp <= 0)) {
        this._finalizeWallDestruction(wall, events);
      }
    }

    let activeVisibilityCap = 3200;
    let targetWhiteoutAlpha = 0;

    for (const hazard of this.hazards) {
      switch (hazard.type) {
        case 'SLAG_CHANNEL':
          this._updateSlagChannel(hazard, dt, allEntities, events);
          break;

        case 'ORE_BRIDGE':
          if (hazard.retracted) {
            hazard.timerRemaining -= dt;
            if (hazard.timerRemaining <= 0) {
              hazard.retracted = false;
              hazard.active = false;
              if (hazard.bridgeBlockWall) {
                hazard.bridgeBlockWall.destroyed = true;
                hazard.bridgeBlockWall.hp = 0;
              }
            }
          }
          break;

        case 'SILICA_SQUALL':
          this._updateWeatherCycle(hazard, dt, allEntities, events, true);
          if (hazard.active) {
            activeVisibilityCap = Math.min(activeVisibilityCap, hazard.visibilityPx || 450);
            targetWhiteoutAlpha = Math.max(targetWhiteoutAlpha, 0.24);
          }
          break;

        case 'EXHAUST_TRENCH':
          this._updateExhaustTrench(hazard, dt, allEntities, events);
          break;

        case 'ICE_BASIN_TILE':
          this._updateIceBasinTile(hazard, dt, allEntities, events);
          break;

        case 'WHITEOUT_CYCLE':
          this._updateWeatherCycle(hazard, dt, allEntities, events, false);
          if (hazard.active) {
            activeVisibilityCap = Math.min(activeVisibilityCap, hazard.visibilityPx || 500);
            targetWhiteoutAlpha = Math.max(targetWhiteoutAlpha, 0.36);
          }
          break;

        case 'THERMAL_DOME':
          this._updateThermalDome(hazard, dt, allEntities);
          break;

        case 'CRYO_PIPE_BURST':
          if (hazard.active) {
            hazard.timerRemaining -= dt;
            for (const ent of allEntities) {
              if (!ent || typeof ent.x !== 'number') continue;
              if (Math.hypot(ent.x - hazard.x, ent.y - hazard.y) <= hazard.radius) {
                if (ent.cloaked) ent.cloaked = false;
                if (ent.statusEffects && typeof ent.statusEffects === 'object') {
                  ent.statusEffects.frostRevealed = 6.0;
                }
              }
            }
            if (hazard.timerRemaining <= 0) hazard.active = false;
          }
          break;

        case 'LOW_G_DOME':
          this._updateLowGDome(hazard, dt, allEntities);
          break;

        case 'DECOMPRESSION_AIRLOCK':
          this._updateDecompressionAirlock(hazard, dt, allEntities, events);
          break;

        case 'MAGLEV_TRAIN':
          this._updateMagLevTrain(hazard, dt, allEntities, events);
          break;

        case 'KESSLER_DEBRIS_SHOWER':
          this._updateKesslerDebris(hazard, dt, allEntities, events);
          break;

        case 'TWIN_CONDUIT_SYNC':
          this._updateTwinConduitSync(hazard, dt, allEntities, events);
          break;

        case 'ARCHON_LASER_SWEEP':
          this._updateArchonLaserSweep(hazard, dt, allEntities, events);
          break;

        default:
          break;
      }
    }

    // Helios Global Cryo-Thermodynamics: +25% faster passive Exo-Rig heat dissipation
    if (this.stageId === 'helios') {
      for (const ent of allEntities) {
        if (ent && typeof ent.heat === 'number' && ent.heat > 0) {
          ent.heat = Math.max(0, ent.heat - 3.0 * dt);
        }
      }
    }

    // Zero Core Raid state synchronization
    if (this.raidState) {
      this._updateZeroCoreRaidState(dt, allEntities, events);
    }

    this.visibilityRangePx = activeVisibilityCap;
    this.whiteoutAlpha += (targetWhiteoutAlpha - this.whiteoutAlpha) * Math.min(1, dt * 3.0);
  }

  _updateSlagChannel(hazard, dt, entities, events) {
    if (hazard.telegraphing) {
      hazard.telegraphRemaining -= dt;
      if (hazard.telegraphRemaining <= 0) {
        hazard.telegraphing = false;
        hazard.active = true;
        hazard.timerRemaining = hazard.durationSec || 20.0;
        pushWorldEvent(events, {
          type: 'HAZARD_ACTIVATED',
          hazardId: hazard.id,
          hazardType: hazard.type,
          message: `${hazard.name} flooded with 1,600°C molten titanium slag!`
        });
      }
      return;
    }

    // Periodic ambient auto-vent cycle if untouched for long stretches
    if (!hazard.active) {
      hazard.autoCycleTimer = (hazard.autoCycleTimer || 0) + dt;
      if (hazard.autoCycleTimer >= (hazard.autoCyclePeriodSec || 52)) {
        hazard.autoCycleTimer = 0;
        this.triggerHazard(hazard.id, events);
      }
      return;
    }

    hazard.timerRemaining -= dt;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (pointInRect(ent.x, ent.y, hazard.x, hazard.y, hazard.w, hazard.h)) {
        const isMech = resolveIsHeavyMech(ent);
        const dps = isMech ? (hazard.mechDps || 400) : (hazard.infantryDps || 45);
        applyHazardDamage(ent, dps * dt, 5, 'THERMAL_SLAG');
        if (typeof ent.heat === 'number') {
          ent.heat = Math.min(100, ent.heat + 40 * dt);
        }
      }
    }

    if (hazard.timerRemaining <= 0) {
      hazard.active = false;
    }
  }

  _updateWeatherCycle(hazard, dt, entities, events, isSilicaLightning) {
    hazard.cycleTimer = (hazard.cycleTimer || 0) + dt;
    if (!hazard.active && !hazard.telegraphing) {
      if (hazard.cycleTimer >= hazard.periodSec) {
        hazard.telegraphing = true;
        hazard.telegraphRemaining = 6.0;
        pushWorldEvent(events, {
          type: 'HAZARD_TELEGRAPH',
          hazardId: hazard.id,
          hazardType: hazard.type,
          message: isSilicaLightning
            ? 'A.E.G.I.S. ALERT: Silica Dry-Lightning Squall inbound in 6 seconds!'
            : 'A.E.G.I.S. ALERT: Cryo-Vent Whiteout blizzard inbound in 6 seconds!'
        });
      }
    } else if (hazard.telegraphing) {
      hazard.telegraphRemaining -= dt;
      if (hazard.telegraphRemaining <= 0) {
        hazard.telegraphing = false;
        hazard.active = true;
        hazard.activeRemaining = hazard.durationSec;
        pushWorldEvent(events, {
          type: 'HAZARD_ACTIVATED',
          hazardId: hazard.id,
          hazardType: hazard.type
        });
      }
    } else if (hazard.active) {
      hazard.activeRemaining -= dt;

      if (isSilicaLightning) {
        // Jam radar & drain active shields; strike exposed units far from arrestor pylons
        hazard.strikeAccumulator = (hazard.strikeAccumulator || 0) + dt;
        const doStrike = hazard.strikeAccumulator >= 3.0;
        if (doStrike) hazard.strikeAccumulator = 0;

        for (const ent of entities) {
          if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
          if (this.isInsideVault(ent.x, ent.y)) continue;

          if (ent.statusEffects && typeof ent.statusEffects === 'object') {
            ent.statusEffects.radarJammed = 1.5;
          }
          if (typeof ent.shieldHp === 'number' && ent.shieldHp > 0) {
            ent.shieldHp = Math.max(0, ent.shieldHp - 18 * dt);
          }
          if (doStrike && resolveIsHeavyMech(ent)) {
            applyHazardDamage(ent, 110, 4, 'LIGHTNING_ARC');
          }
        }
      } else {
        // Helios Cryo-Vent Whiteout: accumulate cryoFrost slow outside Thermal Exchange Domes
        const thermalDomes = this.hazards.filter((h) => h.type === 'THERMAL_DOME' && h.active);
        for (const ent of entities) {
          if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
          const sheltered = this.isInsideVault(ent.x, ent.y) || thermalDomes.some(
            (dome) => Math.hypot(ent.x - dome.x, ent.y - dome.y) <= dome.radius
          );
          if (!sheltered) {
            ent.cryoFrost = Math.min(100, (ent.cryoFrost || 0) + 18 * dt);
            if (ent.statusEffects && typeof ent.statusEffects === 'object') {
              ent.statusEffects.cryoSlow = Number(((ent.cryoFrost / 100) * 0.3).toFixed(3));
            }
          }
        }
      }

      if (hazard.activeRemaining <= 0) {
        hazard.active = false;
        hazard.cycleTimer = 0;
      }
    }
  }

  _updateExhaustTrench(hazard, dt, entities, events) {
    if (!hazard.active && !hazard.telegraphing) {
      hazard.autoTimer = (hazard.autoTimer || 0) + dt;
      if (hazard.autoTimer >= (hazard.periodSec || 44)) {
        hazard.autoTimer = 0;
        this.triggerHazard(hazard.id, events);
      }
      return;
    }

    if (hazard.telegraphing) {
      hazard.telegraphRemaining -= dt;
      if (hazard.telegraphRemaining <= 0) {
        hazard.telegraphing = false;
        hazard.active = true;
        hazard.timerRemaining = hazard.durationSec || 8.0;
        pushWorldEvent(events, {
          type: 'HAZARD_ACTIVATED',
          hazardId: hazard.id,
          hazardType: hazard.type,
          message: `${hazard.name} firing 1,500 DPS orbital booster exhaust plume!`
        });
      }
      return;
    }

    hazard.timerRemaining -= dt;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (pointInRect(ent.x, ent.y, hazard.x, hazard.y, hazard.w, hazard.h)) {
        const isMech = resolveIsHeavyMech(ent);
        applyHazardDamage(ent, (isMech ? 650 : 120) * dt, 5, 'ROCKET_EXHAUST');
        if (typeof ent.heat === 'number') ent.heat = Math.min(100, ent.heat + 65 * dt);
      }
    }

    if (hazard.timerRemaining <= 0) {
      hazard.active = false;
    }
  }

  _updateIceBasinTile(hazard, dt, entities, events) {
    if (!hazard.broken) {
      // Check heavy mech weight stress on structural blue-ice tile (2,500 Tile HP)
      let heavyWeightCount = 0;
      for (const ent of entities) {
        if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
        if (!pointInRect(ent.x, ent.y, hazard.x, hazard.y, hazard.w, hazard.h)) continue;

        const isHeavy = ent.frameType === 'BULWARK' || ent.frameType === 'ANVIL' ||
          (resolveIsHeavyMech(ent) && ent.frameType !== 'STRIDER');
        if (isHeavy) {
          heavyWeightCount += 1;
          hazard.hp -= 1400 * dt;
        }
      }
      if (heavyWeightCount >= 2) {
        hazard.hp = 0;
      }
      if (hazard.hp <= 0) {
        hazard.broken = true;
        hazard.active = true;
        hazard.refreezeTimer = 28.0;
        pushWorldEvent(events, {
          type: 'ICE_BASIN_SHATTERED',
          hazardId: hazard.id,
          x: hazard.x + hazard.w / 2,
          y: hazard.y + hazard.h / 2,
          message: 'Liquid-N2 Ice Basin shattered under heavy chassis load (-196°C plunge)!'
        });
      }
    } else {
      hazard.refreezeTimer -= dt;
      for (const ent of entities) {
        if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
        if (pointInRect(ent.x, ent.y, hazard.x, hazard.y, hazard.w, hazard.h)) {
          applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 250 : 38) * dt, 4, 'LIQUID_N2');
          if (ent.statusEffects && typeof ent.statusEffects === 'object') {
            ent.statusEffects.mobilityFrozen = Math.max(ent.statusEffects.mobilityFrozen || 0, 2.5);
          }
        }
      }
      if (hazard.refreezeTimer <= 0) {
        hazard.broken = false;
        hazard.active = false;
        hazard.hp = hazard.maxHp;
      }
    }
  }

  _updateThermalDome(hazard, dt, entities) {
    if (!hazard.active) return;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (Math.hypot(ent.x - hazard.x, ent.y - hazard.y) <= hazard.radius) {
        if (typeof ent.cryoFrost === 'number' && ent.cryoFrost > 0) {
          ent.cryoFrost = Math.max(0, ent.cryoFrost - 45 * dt);
        }
        if (ent.statusEffects && ent.statusEffects.cryoSlow) {
          ent.statusEffects.cryoSlow = 0;
        }
      }
    }
  }

  _updateLowGDome(hazard, dt, entities) {
    if (!hazard.active) return;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      const inside = Math.hypot(ent.x - hazard.x, ent.y - hazard.y) <= hazard.radius;
      if (inside) {
        ent.inLowG = true;
        ent.gravityScale = hazard.gravity || 0.35;
        ent.lowGSpeedBoost = hazard.speedMultiplier || 1.25;
        if (ent.statusEffects && typeof ent.statusEffects === 'object') {
          ent.statusEffects.lowGravity = 0.25;
        }
      } else if (ent.inLowG && this.getGravityAt(ent.x, ent.y) >= 0.99) {
        ent.inLowG = false;
        ent.gravityScale = 1.0;
        ent.lowGSpeedBoost = 1.0;
      }
    }
  }

  _updateDecompressionAirlock(hazard, dt, entities, events) {
    if (!hazard.active) return;
    hazard.timerRemaining -= dt;

    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      // Heavy Mechs and Mag-Planted Breachers anchor immune to Vacuum Decompression Pull
      if (resolveIsHeavyMech(ent) || ent.shieldMagPlanted) continue;

      const dx = hazard.breachX - ent.x;
      const dy = hazard.breachY - ent.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4 && dist <= hazard.radius) {
        const pullStep = (hazard.pullSpeedPx || 175) * dt;
        const resolved = this.resolveCircleCollision(
          ent.x + (dx / dist) * pullStep,
          ent.y + (dy / dist) * pullStep,
          ent.radius || 14,
          false
        );
        ent.x = resolved.x;
        ent.y = resolved.y;
        applyHazardDamage(ent, 14 * dt, 3, 'VACUUM_DECOMPRESSION');
      }
    }

    if (hazard.timerRemaining <= 0) {
      hazard.active = false;
      hazard.sealed = true;
      pushWorldEvent(events, {
        type: 'AIRLOCK_EMERGENCY_SEALED',
        hazardId: hazard.id,
        message: `${hazard.name} emergency hard-light hull shutter sealed.`
      });
    }
  }

  _updateMagLevTrain(hazard, dt, entities, events) {
    if (!hazard.active || hazard.destroyed) return;

    hazard.x += hazard.vx * dt;
    if (hazard.x > this.width - hazard.w - 80) {
      hazard.x = this.width - hazard.w - 80;
      hazard.vx = -Math.abs(hazard.vx);
    } else if (hazard.x < 80) {
      hazard.x = 80;
      hazard.vx = Math.abs(hazard.vx);
    }

    // Push or damage careless entities standing directly in front of the locomotive plow
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      const r = ent.radius || 15;
      if (circleIntersectsRect(ent.x, ent.y, r, hazard.x, hazard.y, hazard.w, hazard.h)) {
        const resolved = this.resolveCircleCollision(
          ent.x + Math.sign(hazard.vx || 1) * 28,
          ent.y + (ent.y < hazard.y + hazard.h / 2 ? -24 : 24),
          r,
          resolveIsHeavyMech(ent)
        );
        ent.x = resolved.x;
        ent.y = resolved.y;
        applyHazardDamage(ent, 35, 4, 'MAGLEV_IMPACT');
      }
    }

    if (hazard.hp <= 0 && !hazard.couplersLooted) {
      hazard.couplersLooted = true;
      hazard.vx = 0;
      pushWorldEvent(events, {
        type: 'MAGLEV_TRAIN_DISABLED',
        hazardId: hazard.id,
        x: hazard.x + hazard.w / 2,
        y: hazard.y + hazard.h / 2,
        zpcDropped: 2
      });
    }
  }

  _updateKesslerDebris(hazard, dt, entities, events) {
    if (!this.raidState || this.raidState.encounter !== 1) {
      hazard.active = false;
      hazard.telegraphing = false;
      return;
    }

    hazard.timer = (hazard.timer || 0) + dt;
    if (!hazard.telegraphing && !hazard.active && hazard.timer >= hazard.periodSec) {
      hazard.telegraphing = true;
      hazard.telegraphRemaining = 6.0;
      pushWorldEvent(events, {
        type: 'HAZARD_TELEGRAPH',
        hazardId: hazard.id,
        hazardType: 'KESSLER_DEBRIS_SHOWER',
        message: 'A.E.G.I.S. LIDAR: Hyper-velocity Kessler Orbital Debris Shower in 6s — take cover in monolith shadows!'
      });
    } else if (hazard.telegraphing) {
      hazard.telegraphRemaining -= dt;
      if (hazard.telegraphRemaining <= 0) {
        hazard.telegraphing = false;
        hazard.active = true;
        hazard.activeRemaining = 3.5;
      }
    } else if (hazard.active) {
      hazard.activeRemaining -= dt;
      for (const ent of entities) {
        if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
        if (ent.x > 1150) continue; // Past Encounter 1 gauntlet causeway
        const inShadowPocket = hazard.safeShadowZones.some(
          (z) => pointInRect(ent.x, ent.y, z.x, z.y, z.w, z.h)
        );
        if (!inShadowPocket) {
          applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 180 : 35) * dt, 5, 'KESSLER_DEBRIS');
        }
      }
      if (hazard.activeRemaining <= 0) {
        hazard.active = false;
        hazard.timer = 0;
      }
    }
  }

  _updateTwinConduitSync(hazard, dt, entities, events) {
    if (!this.raidState || this.raidState.encounter !== 2 || hazard.completed) return;

    const allies = entities.filter(
      (e) => e && e.alive !== false && !e.downed &&
        (!e.team || String(e.team).toUpperCase() === 'PLAYER' || e.team === 'alpha')
    );

    const onInterior = allies.some((e) => Math.hypot(e.x - hazard.padAlpha.x, e.y - hazard.padAlpha.y) <= hazard.padRadius);
    const onExterior = allies.some((e) => Math.hypot(e.x - hazard.padBravo.x, e.y - hazard.padBravo.y) <= hazard.padRadius);

    hazard.padAlpha.occupied = onInterior;
    hazard.padBravo.occupied = onExterior;
    hazard.occupied = onInterior || onExterior;

    // Complete immediately if already at full harmonic threshold or externally flagged synced
    if ((hazard.synced || hazard.syncProgress >= hazard.syncDurationSec) && !hazard.completed) {
      hazard.completed = true;
      hazard.synced = true;
      hazard.shutterOpenWindowSec = 12.0;
      this.raidState.conduitsSynced += 1;
      pushWorldEvent(events, {
        type: 'CONDUIT_NODE_SYNCED',
        hazardId: hazard.id,
        conduitsSynced: this.raidState.conduitsSynced,
        totalConduits: 3,
        message: `${hazard.name} Harmonic Lock synchronized! Exterior Zero-Point Rod shattered!`
      });
      return;
    }

    // Allow synchronized dual-pad hold OR sequential harmonic override for solo+AI playability
    if (onInterior && onExterior) {
      hazard.syncProgress = Math.min(hazard.syncDurationSec, hazard.syncProgress + dt * 1.35);
    } else if (onInterior || onExterior) {
      hazard.syncProgress = Math.min(hazard.syncDurationSec, hazard.syncProgress + dt * 0.55);
    } else {
      hazard.syncProgress = Math.max(0, hazard.syncProgress - dt * 0.25);
    }

    if (hazard.syncProgress >= hazard.syncDurationSec && !hazard.completed) {
      hazard.completed = true;
      hazard.synced = true;
      hazard.shutterOpenWindowSec = 12.0;
      this.raidState.conduitsSynced += 1;
      pushWorldEvent(events, {
        type: 'CONDUIT_NODE_SYNCED',
        hazardId: hazard.id,
        conduitsSynced: this.raidState.conduitsSynced,
        totalConduits: 3,
        message: `${hazard.name} Harmonic Lock synchronized! Exterior Zero-Point Rod shattered!`
      });
    }
  }

  _updateArchonLaserSweep(hazard, dt, entities) {
    if (!this.raidState || this.raidState.encounter < 3 || this.raidState.escapeRunActive) {
      hazard.active = false;
      return;
    }
    hazard.active = true;
    const bossPhase = this.raidState.archonZero.bossPhase || 1;
    const angularSpeed = hazard.baseAngularSpeed * (1 + (bossPhase - 1) * 0.45);
    hazard.angle = (hazard.angle + angularSpeed * dt) % (Math.PI * 2);

    const bx = hazard.originX + Math.cos(hazard.angle) * hazard.lengthPx;
    const by = hazard.originY + Math.sin(hazard.angle) * hazard.lengthPx;

    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (ent.team === 'ENEMY' || ent.team === 'SWARM' || ent.isBoss) continue;

      // Distance from entity to sweeping orbital convergence laser segment
      const vx = bx - hazard.originX;
      const vy = by - hazard.originY;
      const wx = ent.x - hazard.originX;
      const wy = ent.y - hazard.originY;
      const lenSq = vx * vx + vy * vy;
      const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (lenSq || 1)));
      const px = hazard.originX + t * vx;
      const py = hazard.originY + t * vy;
      const dist = Math.hypot(ent.x - px, ent.y - py);

      if (dist <= (hazard.beamWidthPx || 26) && t > 0.12) {
        applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 260 : 48) * dt, 5, 'ARCHON_SINGULARITY_LASER');
      }
    }
  }

  _updateZeroCoreRaidState(dt, entities, events) {
    const rs = this.raidState;

    if (rs.encounter === 1) {
      // Count destroyed Phase-Shield Pylons (either via linked Tier-3 wall destruction or pylon object)
      const brokenPylons = rs.phaseShieldPylons.filter((p) => {
        const w = this.walls.find((wall) => wall.id === p.wallId);
        return p.destroyed || (w && w.destroyed);
      }).length;
      rs.pylonsDestroyed = brokenPylons;

      // Advance armored Siege Ram convoy along causeway
      const alliesNearConvoy = entities.some(
        (e) => e && e.alive !== false && (!e.team || e.team === 'PLAYER') &&
          Math.hypot(e.x - rs.convoyX, e.y - rs.convoyY) <= 260
      );
      if (alliesNearConvoy || rs.pylonsDestroyed > 0) {
        rs.convoyX = Math.min(980, rs.convoyX + 38 * dt);
        rs.convoyProgress = Math.min(1, (rs.convoyX - 180) / 800);
      }

      if (rs.pylonsDestroyed >= 3) {
        rs.encounter = 2;
        const gateWall = this.walls.find((w) => w.id === 'zc_gate_e1');
        if (gateWall && !gateWall.destroyed) {
          gateWall.destroyed = true;
          gateWall.hp = 0;
        }
        pushWorldEvent(events, {
          type: 'RAID_ENCOUNTER_CLEARED',
          encounter: 1,
          nextEncounter: 2,
          message: 'ENCOUNTER 1 CLEARED: Singularity Bulkhead shattered! Proceed to Twin Conduit Synchronization.'
        });
      }
    } else if (rs.encounter === 2) {
      if (rs.conduitsSynced >= 3) {
        rs.encounter = 3;
        rs.archonZero.active = true;
        const gateWall = this.walls.find((w) => w.id === 'zc_gate_e2');
        if (gateWall && !gateWall.destroyed) {
          gateWall.destroyed = true;
          gateWall.hp = 0;
        }
        pushWorldEvent(events, {
          type: 'RAID_ENCOUNTER_CLEARED',
          encounter: 2,
          nextEncounter: 3,
          message: 'ENCOUNTER 2 CLEARED: Harmonic Conduits aligned! Entering Spherical Singularity Chamber — ARCHON-ZERO AWAKENS!'
        });
      }
    } else if (rs.encounter === 3) {
      const boss = rs.archonZero;
      // Sync with live boss entity if spawned in entities list
      const liveBoss = entities.find(
        (e) => e && (e.id === 'archon_zero' || e.bossId === 'archon_zero' || e.name === 'ARCHON-ZERO')
      );
      if (liveBoss && typeof liveBoss.hp === 'number') {
        boss.hp = Math.max(0, liveBoss.hp);
        if (typeof liveBoss.maxHp === 'number' && liveBoss.maxHp > 0) {
          boss.maxHp = liveBoss.maxHp;
        }
      }

      // Check overhead Cryo-Coolant Pods / Shield Pylons thermal-shocking Tier-5 Carapace -> AP3
      const brokenPods = boss.shieldPylons.filter((p) => {
        const w = this.walls.find((wall) => wall.id === p.wallId);
        return p.destroyed || (w && w.destroyed);
      }).length;
      boss.brokenShieldPylons = brokenPods;

      const hpRatio = boss.maxHp > 0 ? boss.hp / boss.maxHp : 0;
      let targetPhase = 1;
      if (hpRatio <= 0.25) targetPhase = 3;
      else if (hpRatio <= 0.65) targetPhase = 2;

      if (targetPhase !== boss.bossPhase && boss.hp > 0) {
        boss.bossPhase = targetPhase;
        boss.armorTier = targetPhase === 3 ? 2 : (brokenPods >= 2 ? 3 : 5);
        boss.weakPointMultiplier = targetPhase === 3 ? 2.5 : (targetPhase === 2 ? 1.8 : 1.3);
        if (liveBoss) {
          liveBoss.armorTier = boss.armorTier;
        }
        pushWorldEvent(events, {
          type: 'ARCHON_PHASE_SHIFT',
          bossPhase: targetPhase,
          hpRatio,
          message: targetPhase === 2
            ? 'ARCHON-ZERO PHASE 2: Umbilical detached — Swarm Singularity & HUD Blackout Wave!'
            : 'ARCHON-ZERO PHASE 3: Red-Giant Singularity Core EXPOSED (2.5x Crit) — Slag rising!'
        });
      } else {
        boss.armorTier = boss.bossPhase === 3 ? 2 : (brokenPods >= 2 ? 3 : 5);
      }

      if (boss.hp <= 0 && !boss.defeated) {
        boss.defeated = true;
        boss.active = false;
        rs.escapeRunActive = true;
        rs.escapeTimerSec = 120.0;
        for (const ez of this.extractionZones) {
          ez.active = true;
        }
        pushWorldEvent(events, {
          type: 'ARCHON_ZERO_DEFEATED',
          escapeTimerSec: 120,
          message: 'ARCHON-ZERO SHATTERED! PROTOCOL ZERO REACTOR COLLAPSE — 120 SECONDS TO REACH ORBITAL LAUNCH TUBE!'
        });
      }

      if (rs.escapeRunActive) {
        rs.escapeTimerSec = Math.max(0, rs.escapeTimerSec - dt);
      }
    }
  }
}

/**
 * Populates shared 3-Lane tactical infrastructure (Outer Mechanized Avenue,
 * Mid Industrial Complex, Central <2.6m Infantry-Only ZPC Vault Interior)
 */
function populateBasePvPvEArena(world, config) {
  const W = world.width;
  const H = world.height;

  world.lanes = [
    {
      id: 'OUTER_MECHANIZED_AVENUE',
      name: 'Outer Mechanized Avenue',
      role: 'Long-range 75m–160m sightlines for VF-01 Bulwark, VF-04 Strider & MCV-9 Anvil clashes',
      bounds: { x: 80, y: 80, w: W - 160, h: 460 }
    },
    {
      id: 'MID_INDUSTRIAL_COMPLEX',
      name: 'Mid Industrial Complex',
      role: 'Combined-arms 25m–75m courtyards with destructible Tier-1/2 cover, T-Watt Relays & Encrypted Bunkers',
      bounds: { x: 220, y: 540, w: W - 440, h: H - 1080 }
    },
    {
      id: 'CENTRAL_ZPC_VAULT_INTERIOR',
      name: 'Central <2.6m Infantry-Only ZPC Vault Interior',
      role: '0m–25m CQB Vault capped at 2.4m ceiling height — heavy Vanguard Frames blocked at threshold!',
      bounds: { x: W / 2 - 190, y: H / 2 - 190, w: 380, h: 380 }
    }
  ];

  // Central <2.6m Infantry-Only ZPC Vault
  world.addZpcVaultCompound({
    id: `${world.id}_vault_prime`,
    name: config.primaryVaultName,
    x: Math.round(W / 2 - 190),
    y: Math.round(H / 2 - 190),
    w: 380,
    h: 380,
    cores: 2,
    breachDurationSec: 6.5
  });

  // Secondary Vault Pocket in South-East Mid Industrial lane
  world.addZpcVaultCompound({
    id: `${world.id}_vault_aux`,
    name: config.secondaryVaultName,
    x: Math.round(W - 620),
    y: Math.round(H - 640),
    w: 280,
    h: 280,
    cores: 1,
    breachDurationSec: 5.0
  });

  // Outer Mechanized Avenue Tier-4 Monoliths & Tier-1/2 Tactical Cover
  world.addWall({ id: `${world.id}_ave_girder_w`, x: 420, y: 210, w: 180, h: 44, tier: 4, label: 'Orbital Spine Girder' });
  world.addWall({ id: `${world.id}_ave_girder_e`, x: W - 600, y: 210, w: 180, h: 44, tier: 4, label: 'Orbital Spine Girder' });
  world.addWall({ id: `${world.id}_ave_cover_1`, x: 760, y: 310, w: 110, h: 26, tier: 1, label: 'Jersey Barrier' });
  world.addWall({ id: `${world.id}_ave_cover_2`, x: W - 870, y: 310, w: 110, h: 26, tier: 1, label: 'Jersey Barrier' });
  world.addWall({ id: `${world.id}_ave_bulkhead_c`, x: Math.round(W / 2 - 80), y: 380, w: 160, h: 30, tier: 2, label: 'Breachable Convoy Bulkhead' });

  // Mid Industrial Complex symmetric/asymmetric combined-arms cover
  world.addWall({ id: `${world.id}_mid_block_nw`, x: 480, y: 760, w: 140, h: 120, tier: 4, label: 'Industrial Anchor Pillar' });
  world.addWall({ id: `${world.id}_mid_block_ne`, x: W - 620, y: 760, w: 140, h: 120, tier: 4, label: 'Industrial Anchor Pillar' });
  world.addWall({ id: `${world.id}_mid_breach_w`, x: 640, y: Math.round(H / 2 - 70), w: 28, h: 140, tier: 2, label: 'Cross-Cut Blast Bulkhead' });
  world.addWall({ id: `${world.id}_mid_breach_e`, x: W - 668, y: Math.round(H / 2 - 70), w: 28, h: 140, tier: 2, label: 'Cross-Cut Blast Bulkhead' });
  world.addWall({ id: `${world.id}_mid_crate_sw`, x: 520, y: H - 760, w: 96, h: 32, tier: 1, label: 'Alloy Crate Stack' });
  world.addWall({ id: `${world.id}_mid_crate_s`, x: Math.round(W / 2 - 60), y: H - 520, w: 120, h: 28, tier: 1, label: 'Field Barricade' });
  world.addWall({ id: `${world.id}_mid_reinforced_sw`, x: 340, y: H - 560, w: 130, h: 36, tier: 3, hp: 1400, label: 'Reinforced Substation Wall' });

  // 4 Capturable Sector T-Watt Power Relays
  world.tWattRelays = [
    {
      id: `${world.id}_relay_nw`,
      name: 'Relay Alpha (North-West Uplink)',
      x: 360,
      y: 520,
      radius: 85,
      ownerTeam: null,
      contestingTeam: null,
      captureProgress: 0,
      captureTimeSec: 4.5,
      initialGrantTWatts: 180,
      passiveTWattsPerSec: 2.5
    },
    {
      id: `${world.id}_relay_ne`,
      name: 'Relay Bravo (North-East Gantry)',
      x: W - 360,
      y: 520,
      radius: 85,
      ownerTeam: null,
      contestingTeam: null,
      captureProgress: 0,
      captureTimeSec: 4.5,
      initialGrantTWatts: 180,
      passiveTWattsPerSec: 2.5
    },
    {
      id: `${world.id}_relay_sw`,
      name: 'Relay Charlie (South-West Grid)',
      x: 420,
      y: H - 380,
      radius: 85,
      ownerTeam: null,
      contestingTeam: null,
      captureProgress: 0,
      captureTimeSec: 4.5,
      initialGrantTWatts: 180,
      passiveTWattsPerSec: 2.5
    },
    {
      id: `${world.id}_relay_se`,
      name: 'Relay Delta (Core Perimeter)',
      x: Math.round(W / 2),
      y: Math.round(H / 2 + 340),
      radius: 85,
      ownerTeam: null,
      contestingTeam: null,
      captureProgress: 0,
      captureTimeSec: 4.5,
      initialGrantTWatts: 200,
      passiveTWattsPerSec: 3.0
    }
  ];

  // 2 Dual-Key Encrypted Orbital Bunkers (25–50 AC earnable cache respecting 350 AC/week cap)
  world.encryptedBunkers = [
    {
      id: `${world.id}_bunker_west`,
      name: 'Encrypted Orbital Bunker 01',
      x: 250,
      y: Math.round(H / 2),
      radius: 80,
      dualKeySeparationPx: 120,
      keyPadA: { x: 250, y: Math.round(H / 2 - 60), active: false },
      keyPadB: { x: 250, y: Math.round(H / 2 + 60), active: false },
      unlockProgress: 0,
      unlockDurationSec: 3.5,
      opened: false,
      acReward: 35,
      warMedalsReward: 3,
      scrapReward: 180
    },
    {
      id: `${world.id}_bunker_east`,
      name: 'Encrypted Orbital Bunker 02',
      x: W - 250,
      y: Math.round(H / 2 - 180),
      radius: 80,
      dualKeySeparationPx: 120,
      keyPadA: { x: W - 250, y: Math.round(H / 2 - 240), active: false },
      keyPadB: { x: W - 250, y: Math.round(H / 2 - 120), active: false },
      unlockProgress: 0,
      unlockDurationSec: 3.5,
      opened: false,
      acReward: 40,
      warMedalsReward: 4,
      scrapReward: 210
    }
  ];

  // Phase 3 Heavy Drop-Ship Extraction Zones (75s GDD / scaled fast hold timer)
  world.extractionZones = [
    {
      id: `${world.id}_extract_north`,
      name: 'Landing Pad Meridian-North',
      x: Math.round(W / 2),
      y: 190,
      radius: 125,
      active: false,
      beaconCalled: false,
      holdDurationSec: 75,
      scaledHoldDurationSec: 18,
      holdTimer: 0,
      mechClampReady: true
    },
    {
      id: `${world.id}_extract_south`,
      name: 'Landing Pad Meridian-South',
      x: Math.round(W / 2 - 380),
      y: H - 200,
      radius: 125,
      active: false,
      beaconCalled: false,
      holdDurationSec: 75,
      scaledHoldDurationSec: 18,
      holdTimer: 0,
      mechClampReady: true
    }
  ];

  // 4-Squad Tactical Spawn Points (Player Squad + 3 Rival Kestrel PMC Squads) & Iron Swarm Anchors
  world.spawnPoints = {
    playerSquad: [
      { x: 220, y: H - 220 },
      { x: 265, y: H - 220 },
      { x: 220, y: H - 175 },
      { x: 265, y: H - 175 }
    ],
    rivalSquads: [
      [
        { x: W - 240, y: 220 },
        { x: W - 200, y: 220 },
        { x: W - 240, y: 260 },
        { x: W - 200, y: 260 }
      ],
      [
        { x: 220, y: 220 },
        { x: 260, y: 220 },
        { x: 220, y: 260 },
        { x: 260, y: 260 }
      ],
      [
        { x: W - 240, y: H - 220 },
        { x: W - 200, y: H - 220 },
        { x: W - 240, y: H - 180 },
        { x: W - 200, y: H - 180 }
      ]
    ],
    swarmWaves: [
      { x: Math.round(W / 2), y: 620, lane: 'OUTER_MECHANIZED_AVENUE' },
      { x: 740, y: Math.round(H / 2), lane: 'MID_INDUSTRIAL_COMPLEX' },
      { x: W - 740, y: Math.round(H / 2), lane: 'MID_INDUSTRIAL_COMPLEX' },
      { x: Math.round(W / 2), y: H - 640, lane: 'MID_INDUSTRIAL_COMPLEX' }
    ],
    boss: config.bossSpawn
  };
  world.bossSpawn = config.bossSpawn;
}

/**
 * Builds a complete playable WorldState instance for any of the 5 stages
 */
export function buildStage(stageId = 'tartarus') {
  const normalizedId = String(stageId || 'tartarus').toLowerCase();
  const meta = STAGES[normalizedId] || STAGES.tartarus;
  const world = new WorldState(meta);

  if (meta.id === 'tartarus') {
    populateBasePvPvEArena(world, {
      primaryVaultName: 'Crucible Spine ZPC Vault Alpha',
      secondaryVaultName: 'Cooling Stack Sub-Vault',
      bossSpawn: {
        bossId: 'hephaestus_09',
        name: 'Hephaestus-09 Furnace Titan',
        x: 1200,
        y: 740,
        hp: 14000,
        maxHp: 14000,
        armorTier: 5,
        brittleArmorTier: 2,
        zpcDrop: 2,
        mechanic: 'Lure under Cooling Stack cryo-pipe or crack dorsal Slag Hoppers (AP4+) to brittle-fracture Tier-5 plow to Tier-2.'
      }
    });

    // Interactive Molten Slag Channels + Destructible Tier-3 Crucible Pour Valves (350 HP)
    world.hazards.push(
      {
        id: 'tartarus_slag_west',
        type: 'SLAG_CHANNEL',
        name: 'West Slag Rail Trench',
        x: 780,
        y: 760,
        w: 160,
        h: 880,
        preview: true,
        active: false,
        telegraphing: false,
        telegraphDurationSec: 2.5,
        durationSec: 20.0,
        infantryDps: 45,
        mechDps: 400,
        autoCyclePeriodSec: 48
      },
      {
        id: 'tartarus_slag_east',
        type: 'SLAG_CHANNEL',
        name: 'Crucible East Underpass Channel',
        x: 1460,
        y: 760,
        w: 160,
        h: 880,
        preview: true,
        active: false,
        telegraphing: false,
        telegraphDurationSec: 2.5,
        durationSec: 20.0,
        infantryDps: 45,
        mechDps: 400,
        autoCyclePeriodSec: 60
      }
    );

    world.addWall({
      id: 'tartarus_valve_west',
      x: 840,
      y: 715,
      w: 38,
      h: 38,
      tier: 3,
      hp: 350,
      linkedHazardId: 'tartarus_slag_west',
      label: 'Crucible Slag Pour Valve (West)'
    });
    world.addWall({
      id: 'tartarus_valve_east',
      x: 1520,
      y: 715,
      w: 38,
      h: 38,
      tier: 3,
      hp: 350,
      linkedHazardId: 'tartarus_slag_east',
      label: 'Crucible Slag Pour Valve (East)'
    });

    const bridgeChasmWall = world.addWall({
      id: 'tartarus_ore_bridge_chasm',
      x: 1120,
      y: 470,
      w: 160,
      h: 40,
      tier: 4,
      blocksVision: false,
      destructible: false,
      label: 'Retracted Electromagnetic Ore Bridge Chasm'
    });
    // Bridge starts extended (passable) until retracted
    bridgeChasmWall.destroyed = true;
    bridgeChasmWall._destructionFinalized = true;
    bridgeChasmWall.hp = 0;

    world.hazards.push({
      id: 'tartarus_ore_bridge',
      type: 'ORE_BRIDGE',
      name: 'North Electromagnetic Ore Bridge',
      x: 1120,
      y: 470,
      w: 160,
      h: 40,
      retracted: false,
      active: false,
      timerRemaining: 0,
      bridgeBlockWall: bridgeChasmWall
    });
  } else if (meta.id === 'cosmodrome') {
    populateBasePvPvEArena(world, {
      primaryVaultName: 'Silo Complex Omega ZPC Core',
      secondaryVaultName: 'Launch Control Telemetry Vault',
      bossSpawn: {
        bossId: 'swarm_valkyrie',
        name: 'Swarm Valkyrie Carrier',
        x: 1300,
        y: 440,
        hp: 9500,
        maxHp: 9500,
        armorTier: 4,
        zpcDrop: 2,
        mechanic: 'Capture Cosmodrome Flak-SAM Batteries or fire AP5 rail-shots into twin tilt-rotors to crash-land gunship.'
      }
    });

    world.hazards.push(
      {
        id: 'cosmo_silica_squall',
        type: 'SILICA_SQUALL',
        name: 'Silica Dry-Lightning Squall',
        x: 0,
        y: 0,
        w: world.width,
        h: world.height,
        visibilityPx: 450,
        periodSec: 38,
        durationSec: 22,
        cycleTimer: 16,
        active: false,
        telegraphing: false
      },
      {
        id: 'cosmo_exhaust_alpha',
        type: 'EXHAUST_TRENCH',
        name: 'Silo Alpha Flame-Deflector Trench',
        x: 560,
        y: 620,
        w: 620,
        h: 110,
        preview: true,
        active: false,
        telegraphing: false,
        telegraphDurationSec: 3.5,
        durationSec: 8.0,
        periodSec: 42
      },
      {
        id: 'cosmo_exhaust_omega',
        type: 'EXHAUST_TRENCH',
        name: 'Silo Omega Booster Trench',
        x: 1420,
        y: 1660,
        w: 640,
        h: 110,
        preview: true,
        active: false,
        telegraphing: false,
        telegraphDurationSec: 3.5,
        durationSec: 8.0,
        periodSec: 50
      }
    );

    world.addWall({
      id: 'cosmo_purge_terminal_alpha',
      x: 515,
      y: 655,
      w: 36,
      h: 36,
      tier: 3,
      hp: 350,
      linkedHazardId: 'cosmo_exhaust_alpha',
      label: 'Static Engine Purge Relay'
    });
  } else if (meta.id === 'helios') {
    populateBasePvPvEArena(world, {
      primaryVaultName: 'Quantum Core Atrium ZPC Vault',
      secondaryVaultName: 'Cryo-Server Sub-Vault',
      bossSpawn: {
        bossId: 'wendigo_pack',
        name: 'Cloaked Wendigo Pack',
        x: 1200,
        y: 520,
        count: 3,
        hp: 3200,
        maxHp: 3200,
        armorTier: 3,
        cloaked: true,
        zpcDrop: 2,
        mechanic: 'Rupture pressurized N2 pipes, Recon Blackout EMP, or Overwatch Chaff coats Wendigos in frost rime, stripping cloak.'
      }
    });

    // Breakable Liquid-N2 Ice Basin Grid in North Mechanized Arena (2,500 HP per ice sheet)
    for (let col = 0; col < 3; col++) {
      world.hazards.push({
        id: `helios_ice_tile_${col + 1}`,
        type: 'ICE_BASIN_TILE',
        name: `Frozen Coolant Basin Sheet 0${col + 1}`,
        x: 780 + col * 280,
        y: 260,
        w: 265,
        h: 240,
        hp: 2500,
        maxHp: 2500,
        broken: false,
        preview: true,
        active: false
      });
    }

    // Heated Geothermal Exchange Sanctuary Domes + Cryo-Vent Whiteout Cycle + Pressurized N2 Pipes
    world.hazards.push(
      {
        id: 'helios_whiteout',
        type: 'WHITEOUT_CYCLE',
        name: 'Cryo-Vent Whiteout Blizzard',
        x: 0,
        y: 0,
        w: world.width,
        h: world.height,
        visibilityPx: 500,
        periodSec: 36,
        durationSec: 24,
        cycleTimer: 18,
        active: false,
        telegraphing: false
      },
      {
        id: 'helios_thermal_dome_sw',
        type: 'THERMAL_DOME',
        name: 'South-West Geothermal Exchange Tower',
        x: 520,
        y: 1740,
        radius: 220,
        active: true
      },
      {
        id: 'helios_thermal_dome_se',
        type: 'THERMAL_DOME',
        name: 'East Geothermal Exchange Tower',
        x: 1880,
        y: 1420,
        radius: 220,
        active: true
      },
      {
        id: 'helios_cryo_pipe_n',
        type: 'CRYO_PIPE_BURST',
        name: 'Pressurized Liquid-N2 Manifold',
        x: 1200,
        y: 660,
        radius: 180,
        durationSec: 12.0,
        active: false
      }
    );

    world.addWall({
      id: 'helios_n2_pipe_valve',
      x: 1182,
      y: 642,
      w: 36,
      h: 36,
      tier: 3,
      hp: 350,
      linkedHazardId: 'helios_cryo_pipe_n',
      label: 'Pressurized Liquid-N2 Pipe Valve'
    });
  } else if (meta.id === 'aegis') {
    populateBasePvPvEArena(world, {
      primaryVaultName: 'Tether Counterweight ZPC Vault',
      secondaryVaultName: 'Promenade Airlock Sub-Vault',
      bossSpawn: {
        bossId: 'maglev_zero_train',
        name: 'Armored Mag-Lev Zero-Train',
        x: 420,
        y: 620,
        hp: 15000,
        maxHp: 15000,
        armorTier: 4,
        zpcDrop: 2,
        mechanic: 'Intercept 3-car Armored Mag-Lev Supply Train along Central Transit Spine and breach Vault Couplers.'
      }
    });

    // 0.35g Low-Gravity Fracture Domes
    world.hazards.push(
      {
        id: 'aegis_lowg_west',
        type: 'LOW_G_DOME',
        name: 'Docking Ring 0.35g Fracture Dome West',
        x: 760,
        y: 1460,
        radius: 290,
        gravity: 0.35,
        speedMultiplier: 1.28,
        jumpJetBoost: 1.75,
        active: true
      },
      {
        id: 'aegis_lowg_east',
        type: 'LOW_G_DOME',
        name: 'Promenade 0.35g Fracture Dome East',
        x: 2040,
        y: 1380,
        radius: 290,
        gravity: 0.35,
        speedMultiplier: 1.28,
        jumpJetBoost: 1.75,
        active: true
      },
      // Vacuum Decompression Airlocks linked to Tier-3 Viewport Glass (800 HP)
      {
        id: 'aegis_airlock_south',
        type: 'DECOMPRESSION_AIRLOCK',
        name: 'South Observation Hull Viewport',
        x: 1400,
        y: 1760,
        breachX: 1400,
        breachY: 1940,
        radius: 320,
        pullSpeedPx: 185,
        durationSec: 4.0,
        active: false,
        sealed: false
      },
      // Moving Armored Mag-Lev Zero-Train Objective
      {
        id: 'aegis_maglev_train',
        type: 'MAGLEV_TRAIN',
        name: 'Armored Mag-Lev Zero-Train (3 Cars)',
        x: 340,
        y: 590,
        w: 420,
        h: 74,
        vx: 120,
        hp: 15000,
        maxHp: 15000,
        armorTier: 4,
        cars: 3,
        couplersIntact: 2,
        active: true,
        destroyed: false
      }
    );

    world.addWall({
      id: 'aegis_viewport_glass_south',
      x: 1330,
      y: 1930,
      w: 140,
      h: 24,
      tier: 3,
      hp: 800,
      blocksVision: false,
      linkedHazardId: 'aegis_airlock_south',
      label: 'Reinforced Orbital Viewport Glass (800 HP)'
    });
  } else if (meta.id === 'zerocore') {
    buildZeroCoreRaidStage(world);
  }

  return world;
}

/**
 * Builds Stage 5 — Endgame Co-op Raid: THE ZERO CORE (3-Encounter PvE Siege + 120s Escape Run)
 */
function buildZeroCoreRaidStage(world) {
  const W = world.width;  // 3000
  const H = world.height; // 2400

  world.lanes = [
    {
      id: 'ENCOUNTER_1_KESSLER_GAUNTLET',
      name: 'Encounter 1: The Kessler Gauntlet (West Causeway)',
      role: 'Escort MCV-9 Siege Convoy through Kessler Orbital Debris Showers & shatter 3 Phase-Shield Pylons',
      bounds: { x: 60, y: 120, w: 940, h: H - 240 }
    },
    {
      id: 'ENCOUNTER_2_TWIN_CONDUITS',
      name: 'Encounter 2: Twin Conduit Synchronization (Mid Hull Split)',
      role: 'Asymmetric Split-Squad Puzzle: <2.4m Interior Coolant Conduits + 0.35g Exterior Hull Sync Pads',
      bounds: { x: 1000, y: 120, w: 960, h: H - 240 }
    },
    {
      id: 'ENCOUNTER_3_SINGULARITY_CHAMBER',
      name: 'Encounter 3: Spherical Singularity Chamber — ARCHON-ZERO',
      role: '3-Phase Swarm Sovereign Boss Arena (46,000 / 85,000 Raid HP) + 120s Reactor Collapse Escape Run',
      bounds: { x: 1960, y: 120, w: 980, h: H - 240 }
    }
  ];

  // Encounter 1 Orbital Shield Monoliths casting safe debris shadow pockets + Tier-1/2 cover
  const monolith1 = world.addWall({ id: 'zc_monolith_1', x: 360, y: 680, w: 90, h: 180, tier: 4, label: 'Orbital Shield Monolith 01' });
  const monolith2 = world.addWall({ id: 'zc_monolith_2', x: 640, y: 1420, w: 90, h: 180, tier: 4, label: 'Orbital Shield Monolith 02' });
  world.addWall({ id: 'zc_e1_cover_a', x: 480, y: 1140, w: 90, h: 28, tier: 1, label: 'Causeway Blast Barrier' });
  world.addWall({ id: 'zc_e1_cover_b', x: 760, y: 980, w: 90, h: 28, tier: 1, label: 'Causeway Blast Barrier' });

  // 3 Phase-Shield Pylons guarding Singularity Bulkhead Gate 1
  const pylonCoords = [
    { id: 'zc_pylon_1', x: 840, y: 420, label: 'Phase-Shield Pylon Alpha' },
    { id: 'zc_pylon_2', x: 860, y: 1180, label: 'Phase-Shield Pylon Beta' },
    { id: 'zc_pylon_3', x: 840, y: 1920, label: 'Phase-Shield Pylon Gamma' }
  ];
  for (const p of pylonCoords) {
    world.addWall({
      id: p.id,
      x: p.x,
      y: p.y,
      w: 48,
      h: 48,
      tier: 3,
      hp: 950,
      linkedHazardId: `${p.id}_node`,
      label: p.label
    });
    world.hazards.push({
      id: `${p.id}_node`,
      type: 'RAID_SHIELD_PYLON',
      name: p.label,
      x: p.x + 24,
      y: p.y + 24,
      wallId: p.id,
      active: true,
      destroyed: false
    });
  }

  // Singularity Bulkhead Gate between Encounter 1 & Encounter 2 (opens when 3 pylons fall or breached)
  world.addWall({ id: 'zc_gate_e1_top', x: 980, y: 0, w: 36, h: 980, tier: 4, label: 'Singularity Bulkhead Wall' });
  world.addWall({ id: 'zc_gate_e1', x: 980, y: 980, w: 36, h: 440, tier: 2, hp: 2400, label: 'Singularity Bulkhead Gate' });
  world.addWall({ id: 'zc_gate_e1_bot', x: 980, y: 1420, w: 36, h: 980, tier: 4, label: 'Singularity Bulkhead Wall' });

  // Encounter 2: Interior <2.4m Infantry-Only Reactor Coolant Conduit Vault + Exterior 0.35g Hull Deck
  world.addZpcVaultCompound({
    id: 'zc_vault_conduit_core',
    name: 'Interior Reactor Coolant Conduit (<2.4m Infantry-Only)',
    x: 1290,
    y: 440,
    w: 380,
    h: 360,
    cores: 3,
    breachDurationSec: 5.5
  });

  world.hazards.push(
    {
      id: 'zc_kessler_debris',
      type: 'KESSLER_DEBRIS_SHOWER',
      name: 'Kessler Orbital Debris Bombardment',
      periodSec: 22,
      timer: 10,
      active: false,
      telegraphing: false,
      safeShadowZones: [
        { x: monolith1.x - 130, y: monolith1.y - 30, w: 240, h: 240 },
        { x: monolith2.x - 130, y: monolith2.y - 30, w: 240, h: 240 }
      ]
    },
    {
      id: 'zc_exterior_lowg_deck',
      type: 'LOW_G_DOME',
      name: 'Exterior Magnetized 0.35g Hull Deck',
      x: 1480,
      y: 1760,
      radius: 360,
      gravity: 0.35,
      speedMultiplier: 1.25,
      active: true
    }
  );

  // 3 Twin Conduit Split-Squad Harmonic Sync Pad Pairs
  const syncPairs = [
    { id: 'zc_sync_1', name: 'Harmonic Conduit Node 01', ax: 1220, ay: 620, bx: 1220, by: 1680 },
    { id: 'zc_sync_2', name: 'Harmonic Conduit Node 02', ax: 1480, ay: 620, bx: 1480, by: 1840 },
    { id: 'zc_sync_3', name: 'Harmonic Conduit Node 03', ax: 1740, ay: 620, bx: 1740, by: 1680 }
  ];
  for (const sp of syncPairs) {
    world.hazards.push({
      id: sp.id,
      type: 'TWIN_CONDUIT_SYNC',
      name: sp.name,
      x: sp.ax,
      y: sp.ay,
      radius: 90,
      padAlpha: { x: sp.ax, y: sp.ay, label: 'Interior CQB Terminal', occupied: false },
      padBravo: { x: sp.bx, y: sp.by, label: 'Exterior 0.35g Hull Pad', occupied: false },
      padRadius: 90,
      syncProgress: 0,
      syncDurationSec: 3.5,
      completed: false,
      synced: false,
      preview: true,
      active: true
    });
  }

  // Gate between Encounter 2 & Encounter 3 Boss Chamber
  world.addWall({ id: 'zc_gate_e2_top', x: 1940, y: 0, w: 36, h: 960, tier: 4, label: 'Singularity Chamber Bulkhead' });
  world.addWall({ id: 'zc_gate_e2', x: 1940, y: 960, w: 36, h: 480, tier: 2, hp: 2600, label: 'Singularity Chamber Seal' });
  world.addWall({ id: 'zc_gate_e2_bot', x: 1940, y: 1440, w: 36, h: 960, tier: 4, label: 'Singularity Chamber Bulkhead' });

  // Encounter 3: ARCHON-ZERO Spherical Singularity Chamber — Cryo-Coolant Pods / Shield Pylons & Catwalk Cover
  const archonPylons = [
    { id: 'zc_archon_pod_1', x: 2220, y: 740, label: 'Archon Cryo-Coolant Shield Pylon NW' },
    { id: 'zc_archon_pod_2', x: 2720, y: 740, label: 'Archon Cryo-Coolant Shield Pylon NE' },
    { id: 'zc_archon_pod_3', x: 2220, y: 1620, label: 'Archon Cryo-Coolant Shield Pylon SW' },
    { id: 'zc_archon_pod_4', x: 2720, y: 1620, label: 'Archon Cryo-Coolant Shield Pylon SE' }
  ];
  for (const pod of archonPylons) {
    world.addWall({
      id: pod.id,
      x: pod.x,
      y: pod.y,
      w: 44,
      h: 44,
      tier: 3,
      hp: 750,
      linkedHazardId: `${pod.id}_hazard`,
      label: pod.label
    });
    world.hazards.push({
      id: `${pod.id}_hazard`,
      type: 'RAID_CRYO_POD',
      name: pod.label,
      x: pod.x + 22,
      y: pod.y + 22,
      wallId: pod.id,
      active: true,
      destroyed: false
    });
  }

  world.addWall({ id: 'zc_boss_trench_n', x: 2410, y: 860, w: 140, h: 26, tier: 1, label: 'Hydraulic Trench Shield' });
  world.addWall({ id: 'zc_boss_trench_s', x: 2410, y: 1510, w: 140, h: 26, tier: 1, label: 'Hydraulic Trench Shield' });

  // Rotating Singularity Cutters / Orbital Convergence Laser Sweeps
  world.hazards.push(
    {
      id: 'zc_archon_laser_a',
      type: 'ARCHON_LASER_SWEEP',
      name: 'Archon Rotating Singularity Cutter Alpha',
      originX: 2480,
      originY: 1200,
      angle: 0,
      baseAngularSpeed: 0.55,
      lengthPx: 460,
      beamWidthPx: 26,
      active: false
    },
    {
      id: 'zc_archon_laser_b',
      type: 'ARCHON_LASER_SWEEP',
      name: 'Archon Rotating Singularity Cutter Beta',
      originX: 2480,
      originY: 1200,
      angle: Math.PI,
      baseAngularSpeed: 0.55,
      lengthPx: 460,
      beamWidthPx: 26,
      active: false
    }
  );

  // Raid T-Watt Relays, Dual-Key Encrypted Bunker, and Orbital Launch Tube Escape Bay
  world.tWattRelays = [
    {
      id: 'zc_relay_gauntlet',
      name: 'Causeway Overwatch Uplink',
      x: 520,
      y: 1200,
      radius: 90,
      ownerTeam: 'PLAYER',
      owner: 'PLAYER',
      captured: true,
      contestingTeam: null,
      captureProgress: 4,
      captureTimeSec: 4,
      initialGrantTWatts: 250,
      passiveTWattsPerSec: 3.5
    },
    {
      id: 'zc_relay_conduit',
      name: 'Conduit Recharge Gantry',
      x: 1480,
      y: 1200,
      radius: 90,
      ownerTeam: null,
      contestingTeam: null,
      captureProgress: 0,
      captureTimeSec: 4,
      initialGrantTWatts: 300,
      passiveTWattsPerSec: 4.0
    },
    {
      id: 'zc_relay_singularity',
      name: 'Singularity Chamber Capacitor',
      x: 2120,
      y: 1200,
      radius: 90,
      ownerTeam: null,
      contestingTeam: null,
      captureProgress: 0,
      captureTimeSec: 4,
      initialGrantTWatts: 350,
      passiveTWattsPerSec: 4.5
    }
  ];

  world.encryptedBunkers = [
    {
      id: 'zc_bunker_raid',
      name: 'Zero-Core Sovereign Blackbox Vault',
      x: 1480,
      y: 260,
      radius: 85,
      dualKeySeparationPx: 120,
      keyPadA: { x: 1420, y: 260, active: false },
      keyPadB: { x: 1540, y: 260, active: false },
      unlockProgress: 0,
      unlockDurationSec: 3.5,
      opened: false,
      acReward: 50,
      warMedalsReward: 6,
      scrapReward: 320
    }
  ];

  // Orbital Dropship Launch Tube at West/North Escape Run Terminus
  world.extractionZones = [
    {
      id: 'zc_escape_launch_tube',
      name: 'Orbital Launch Tube Dropship Bay',
      x: 240,
      y: 1200,
      radius: 145,
      active: false,
      beaconCalled: false,
      holdDurationSec: 12,
      scaledHoldDurationSec: 8,
      holdTimer: 0,
      mechClampReady: true
    }
  ];

  const archonSpawn = {
    bossId: 'archon_zero',
    id: 'archon_zero',
    name: 'ARCHON-ZERO',
    x: 2480,
    y: 1200,
    hp: 46000,
    maxHp: 46000,
    raid8pHp: 85000,
    armorTier: 5,
    phases: 3,
    zpcDrop: 4
  };

  world.spawnPoints = {
    playerSquad: [
      { x: 180, y: 1160 },
      { x: 220, y: 1160 },
      { x: 180, y: 1240 },
      { x: 220, y: 1240 }
    ],
    rivalSquads: [],
    swarmWaves: [
      { x: 760, y: 860, lane: 'ENCOUNTER_1_KESSLER_GAUNTLET' },
      { x: 760, y: 1540, lane: 'ENCOUNTER_1_KESSLER_GAUNTLET' },
      { x: 1520, y: 980, lane: 'ENCOUNTER_2_TWIN_CONDUITS' },
      { x: 1520, y: 1560, lane: 'ENCOUNTER_2_TWIN_CONDUITS' },
      { x: 2380, y: 940, lane: 'ENCOUNTER_3_SINGULARITY_CHAMBER' },
      { x: 2380, y: 1460, lane: 'ENCOUNTER_3_SINGULARITY_CHAMBER' }
    ],
    boss: archonSpawn
  };
  world.bossSpawn = archonSpawn;

  world.raidState = {
    encounter: 1,
    totalEncounters: 3,
    convoyX: 220,
    convoyY: 1200,
    convoyProgress: 0,
    pylonsDestroyed: 0,
    phaseShieldPylons: pylonCoords.map((p) => ({ wallId: p.id, destroyed: false })),
    conduitsSynced: 0,
    totalConduits: 3,
    escapeRunActive: false,
    escapeTimerSec: 120.0,
    archonZero: {
      id: 'archon_zero',
      name: 'ARCHON-ZERO',
      x: 2480,
      y: 1200,
      hp: 46000,
      maxHp: 46000,
      raid8pHp: 85000,
      bossPhase: 1,
      armorTier: 5,
      weakPointMultiplier: 1.3,
      brokenShieldPylons: 0,
      shieldPylons: archonPylons.map((p) => ({ wallId: p.id, destroyed: false })),
      active: false,
      defeated: false
    }
  };
}
