/**
 * IRONBOUND: PROTOCOL ZERO v2.0 -- 12-Stage World Architecture, 2D LOS Fog-of-War & Dynamic Hazards
 * - 12 Architecturally Distinct Playable Stages across 3 Acts (12 unique macro layout templates!)
 * - 4-Tier Server-Authoritative Destructible & Reinforced Cover Obstacles
 * - Circle-AABB Collision Resolution (with <2.6m Heavy Mech Vault Exclusion) & Slab Raycasting
 * - 2D Line-of-Sight Fog-of-War (`isPointVisibleToSquad`, `computeVisibilityRays`, LIDAR sweeps,
 *   and Acoustic Sonar signatures)
 * - Lootable Contraband Crates (`lootCrates`, `spawnContrabandCrate`, `pickupNearestCrate`),
 *   Secret Mythic Cipher Relic Vaults, Dual-Key Encrypted AC Bunkers, T-Watt Relays & Extraction Pads.
 */

import {
  PALETTE,
  SCALE,
  GAME_CONFIG,
  TEMP_WEAPONS,
  TEMP_WEAPON_LIST
} from './constants.js';

const VAULT_MAX_MECH_HEIGHT_M = (GAME_CONFIG && GAME_CONFIG.vaultClearanceMeters) || 2.6;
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
  emerald: '#10B981',
  mythic: '#A855F7'
}, PALETTE || {});

/**
 * Master Metadata Dictionary of all 12 Playable Stages across 3 Acts
 */
export const STAGES = {
  // =========================================================================
  // ACT I -- SURFACE SHATTER
  // =========================================================================
  tartarus: {
    id: 'tartarus',
    act: 1,
    actTitle: 'Act I: Surface Shatter',
    sectorCode: 'SECTOR 01',
    template: 'FOUNDRY_CRUCIBLE',
    name: 'Sector 01: Foundry Tartarus',
    subtitle: 'Zero-Point Alloy Smelting Complex -- Meridian Inner Girdle',
    mode: 'PVPVE',
    width: 2400,
    height: 2400,
    biomePalette: {
      bg: '#0B0E14', floor: '#12151C', grid: '#1E2430',
      laneOuter: '#171B24', laneMid: '#1A1E28', vaultFloor: '#141B26', vaultBorder: BASE_PALETTE.amber,
      wallTier1: '#475569', wallTier2: '#64748B', wallTier3: '#D97706', wallTier4: '#1E293B',
      accent: BASE_PALETTE.amber, hazardPrimary: '#F59E0B', hazardSecondary: '#EF4444',
      ambientGlow: 'rgba(245, 158, 11, 0.16)'
    },
    coolingModifier: 0.85,
    gravityModifier: 1.0,
    hazardsDesc: 'Interactive Molten Slag Valves flooding Crucible channels (400 DPS thermal + +40% Heat/s) & Retractable Ore Bridge.',
    bossName: 'Hephaestus-09 Furnace Titan',
    mythicRelicId: 'relic_tartarus_crucible_heart'
  },

  cosmodrome: {
    id: 'cosmodrome',
    act: 1,
    actTitle: 'Act I: Surface Shatter',
    sectorCode: 'SECTOR 02',
    template: 'OPEN_TARMAC_TRENCHES',
    name: 'Sector 02: Glassed Cosmodrome',
    subtitle: 'Vitrified Equatorial Launch Silos & Orbital Crawlerway',
    mode: 'PVPVE',
    width: 2600,
    height: 2400,
    biomePalette: {
      bg: '#090D14', floor: '#101722', grid: '#1D283A',
      laneOuter: '#141D2B', laneMid: '#182232', vaultFloor: '#121C2B', vaultBorder: BASE_PALETTE.cyan,
      wallTier1: '#4B5563', wallTier2: '#64748B', wallTier3: '#38BDF8', wallTier4: '#1E293B',
      accent: BASE_PALETTE.cyan, hazardPrimary: '#38BDF8', hazardSecondary: '#F59E0B',
      ambientGlow: 'rgba(56, 189, 248, 0.14)'
    },
    coolingModifier: 1.0,
    gravityModifier: 1.0,
    hazardsDesc: 'Periodic Silica Lightning Squalls (45m visibility cap, radar/shield jamming) & Static Booster Rocket Exhaust Trenches (1,500 DPS).',
    bossName: 'Swarm Valkyrie Carrier',
    mythicRelicId: 'relic_cosmodrome_valkyrie_gyro'
  },

  helios: {
    id: 'helios',
    act: 1,
    actTitle: 'Act I: Surface Shatter',
    sectorCode: 'SECTOR 03',
    template: 'CRYO_SHATTER_BASIN',
    name: 'Sector 03: Cryo-Vault Helios',
    subtitle: 'Sub-Zero Quantum AI Server Bank & Liquid-N2 Coolant Basin',
    mode: 'PVPVE',
    width: 2400,
    height: 2400,
    biomePalette: {
      bg: '#081119', floor: '#0F1D2A', grid: '#1A3044',
      laneOuter: '#132738', laneMid: '#152A3C', vaultFloor: '#0D2130', vaultBorder: '#06B6D4',
      wallTier1: '#67E8F9', wallTier2: '#38BDF8', wallTier3: '#06B6D4', wallTier4: '#1E3A5F',
      accent: BASE_PALETTE.cyan, hazardPrimary: '#06B6D4', hazardSecondary: '#E0F2FE',
      ambientGlow: 'rgba(6, 182, 212, 0.18)'
    },
    coolingModifier: 1.25,
    gravityModifier: 1.0,
    hazardsDesc: 'Breakable Liquid-N2 Ice Basin (heavy mech weight trap), +25% faster Exo-Rig cooling (-25% heat buildup) & Cryo-Vent Whiteout cycles.',
    bossName: 'Cloaked Wendigo Pack',
    mythicRelicId: 'relic_helios_wendigo_prism'
  },

  meridian_slums: {
    id: 'meridian_slums',
    act: 1,
    actTitle: 'Act I: Surface Shatter',
    sectorCode: 'SECTOR 04',
    template: 'URBAN_ALLEY_MAZE',
    name: 'Sector 04: Neon Black-Market Slums',
    subtitle: 'Dense Cyberpunk Hab-Blocks, Smuggler Alleys & Contraband Rooftops',
    mode: 'PVPVE',
    width: 2500,
    height: 2300,
    biomePalette: {
      bg: '#0A0814', floor: '#131022', grid: '#241E3D',
      laneOuter: '#1A162F', laneMid: '#1E1938', vaultFloor: '#18122E', vaultBorder: BASE_PALETTE.mythic,
      wallTier1: '#6D28D9', wallTier2: '#4C1D95', wallTier3: '#EC4899', wallTier4: '#1E1B4B',
      accent: BASE_PALETTE.mythic, hazardPrimary: '#A855F7', hazardSecondary: '#EC4899',
      ambientGlow: 'rgba(168, 85, 247, 0.18)'
    },
    coolingModifier: 1.0,
    gravityModifier: 1.0,
    hazardsDesc: 'EMP Neon Grid Surges short-circuiting shields in smuggler alleys, hackable rolling shutters & dense CQB sightlines.',
    bossName: 'Kestrel "Nyx-01" Cyber-Blade Enforcer',
    mythicRelicId: 'relic_slums_nyx_neuroblade'
  },

  // =========================================================================
  // ACT II -- HIGH-ORBIT KESSLER RING
  // =========================================================================
  aegis: {
    id: 'aegis',
    act: 2,
    actTitle: 'Act II: High-Orbit Kessler Ring',
    sectorCode: 'SECTOR 05',
    template: 'TETHER_TRAIN_CORRIDOR',
    name: 'Sector 05: Orbital Tether Aegis',
    subtitle: 'Space Elevator Counterweight Dock & 0.35g Fracture Spine',
    mode: 'PVPVE',
    width: 2800,
    height: 2000,
    biomePalette: {
      bg: '#070A10', floor: '#111622', grid: '#1F293D',
      laneOuter: '#151C2C', laneMid: '#192234', vaultFloor: '#131A29', vaultBorder: '#10B981',
      wallTier1: '#52525B', wallTier2: '#71717A', wallTier3: '#C084FC', wallTier4: '#18181B',
      accent: BASE_PALETTE.emerald, hazardPrimary: '#A855F7', hazardSecondary: '#EF4444',
      ambientGlow: 'rgba(16, 185, 129, 0.15)'
    },
    coolingModifier: 1.0,
    gravityModifier: 0.35,
    hazardsDesc: '0.35g Low-G Fracture Domes (boosted movement & jump-jets), Vacuum Decompression Airlocks (4s pull) & Moving Armored Mag-Lev Zero-Train.',
    bossName: 'Armored Mag-Lev Zero-Train',
    mythicRelicId: 'relic_aegis_maglev_coupler'
  },

  kestrel_citadel: {
    id: 'kestrel_citadel',
    act: 2,
    actTitle: 'Act II: High-Orbit Kessler Ring',
    sectorCode: 'SECTOR 06',
    template: 'TWIN_BRIDGE_CITADEL',
    name: 'Sector 06: Kestrel Sky-Citadel',
    subtitle: 'Twin Armored Suspension Choke-Bridges & Syndicate Command Bastion',
    mode: 'PVPVE',
    width: 2700,
    height: 2300,
    biomePalette: {
      bg: '#0D090C', floor: '#171118', grid: '#2B1F2E',
      laneOuter: '#1E1520', laneMid: '#241826', vaultFloor: '#1A111D', vaultBorder: BASE_PALETTE.crimson,
      wallTier1: '#64748B', wallTier2: '#991B1B', wallTier3: '#EF4444', wallTier4: '#1F1A24',
      accent: BASE_PALETTE.crimson, hazardPrimary: '#EF4444', hazardSecondary: '#F59E0B',
      ambientGlow: 'rgba(239, 68, 68, 0.16)'
    },
    coolingModifier: 1.05,
    gravityModifier: 0.9,
    hazardsDesc: 'Twin Void-Chasm Suspension Bridges with Retractable Drawbridge Seals & Sweeping Citadel Orbital AA Flak Curtains.',
    bossName: 'Commander Vane\'s Twin-Rail Gunship "Sovereign"',
    mythicRelicId: 'relic_citadel_sovereign_crest'
  },

  shipyard_void: {
    id: 'shipyard_void',
    act: 2,
    actTitle: 'Act II: High-Orbit Kessler Ring',
    sectorCode: 'SECTOR 07',
    template: 'ZERO_G_DERELICT_HULLS',
    name: 'Sector 07: Zero-G Dreadnought Graveyard',
    subtitle: 'Shattered Capital-Ship Hulls, 0.25g Drift Chasms & Ruptured Warp Cores',
    mode: 'PVPVE',
    width: 2800,
    height: 2400,
    biomePalette: {
      bg: '#05080F', floor: '#0B1220', grid: '#17253B',
      laneOuter: '#0F192B', laneMid: '#132036', vaultFloor: '#0E192A', vaultBorder: BASE_PALETTE.cyan,
      wallTier1: '#475569', wallTier2: '#334155', wallTier3: '#06B6D4', wallTier4: '#0F172A',
      accent: BASE_PALETTE.cyan, hazardPrimary: '#22D3EE', hazardSecondary: '#A855F7',
      ambientGlow: 'rgba(34, 211, 238, 0.15)'
    },
    coolingModifier: 1.15,
    gravityModifier: 0.25,
    hazardsDesc: '0.25g Micro-Gravity Drift Zones across three shattered Dreadnought hulls, Ruptured Warp-Core Radiation Leaks & Vacuum Airlocks.',
    bossName: 'Void-Reaper Derelict Salvage Leviathan',
    mythicRelicId: 'relic_shipyard_void_reaper_coil'
  },

  reactor_abyss: {
    id: 'reactor_abyss',
    act: 2,
    actTitle: 'Act II: High-Orbit Kessler Ring',
    sectorCode: 'SECTOR 08',
    template: 'VOLCANIC_CALDERA_RING',
    name: 'Sector 08: Geothermal Magma Core',
    subtitle: 'Concentric Caldera Causeways Around an Exposed Fusion Torus',
    mode: 'PVPVE',
    width: 2500,
    height: 2500,
    biomePalette: {
      bg: '#100807', floor: '#1B100E', grid: '#311B16',
      laneOuter: '#221410', laneMid: '#281712', vaultFloor: '#1F1310', vaultBorder: '#F97316',
      wallTier1: '#78350F', wallTier2: '#9A3412', wallTier3: '#F97316', wallTier4: '#291511',
      accent: '#F97316', hazardPrimary: '#F97316', hazardSecondary: '#EF4444',
      ambientGlow: 'rgba(249, 115, 22, 0.20)'
    },
    coolingModifier: 0.78,
    gravityModifier: 1.0,
    hazardsDesc: 'Exposed Central Fusion-Magma Caldera (+22% ambient heat load), Periodic Plasma Vent Eruptions & Radial Basalt Causeways.',
    bossName: 'Vulcan-XII Molten Core Colossus',
    mythicRelicId: 'relic_abyss_vulcan_torus'
  },

  // =========================================================================
  // ACT III -- DEEP-CORE & ENDGAME RAIDS
  // =========================================================================
  cryo_catacombs: {
    id: 'cryo_catacombs',
    act: 3,
    actTitle: 'Act III: Deep-Core & Endgame Raids',
    sectorCode: 'SECTOR 09',
    template: 'LABYRINTH_CATACOMBS',
    name: 'Sector 09: Sub-Glacial AI Catacombs',
    subtitle: 'Claustrophobic Pre-Collapse Server Vaults & Acoustic Echo Tunnels',
    mode: 'PVPVE',
    width: 2400,
    height: 2400,
    biomePalette: {
      bg: '#060E16', floor: '#0C1A28', grid: '#162C42',
      laneOuter: '#102234', laneMid: '#13283D', vaultFloor: '#0A1C2C', vaultBorder: '#38BDF8',
      wallTier1: '#7DD3FC', wallTier2: '#0284C7', wallTier3: '#22D3EE', wallTier4: '#0C243C',
      accent: '#38BDF8', hazardPrimary: '#22D3EE', hazardSecondary: '#818CF8',
      ambientGlow: 'rgba(56, 189, 248, 0.18)'
    },
    coolingModifier: 1.30,
    gravityModifier: 1.0,
    hazardsDesc: 'Breachable Ice-Crystal Labyrinth shortcuts, +30% supercooled rig dissipation, & Sub-Zero Stasis Pulse Obelisks.',
    bossName: 'Oracle-Frost Neural Hive Matriarch',
    mythicRelicId: 'relic_catacombs_oracle_matrix'
  },

  monolith_spire: {
    id: 'monolith_spire',
    act: 3,
    actTitle: 'Act III: Deep-Core & Endgame Raids',
    sectorCode: 'SECTOR 10',
    template: 'VERTICAL_ELEVATOR_SPIRE',
    name: 'Sector 10: Orbital Elevator Spire',
    subtitle: 'Three-Tier Ascension Mag-Platform Ring & Ion Discharge Gantries',
    mode: 'PVPVE',
    width: 2200,
    height: 2800,
    biomePalette: {
      bg: '#070E12', floor: '#0E1A20', grid: '#1B303A',
      laneOuter: '#12222A', laneMid: '#162932', vaultFloor: '#102028', vaultBorder: BASE_PALETTE.emerald,
      wallTier1: '#475569', wallTier2: '#334155', wallTier3: '#10B981', wallTier4: '#0F1F26',
      accent: BASE_PALETTE.emerald, hazardPrimary: '#10B981', hazardSecondary: '#38BDF8',
      ambientGlow: 'rgba(16, 185, 129, 0.16)'
    },
    coolingModifier: 1.0,
    gravityModifier: 0.65,
    hazardsDesc: '0.65g Spire Ascension Thruster Shafts & Rotating High-Altitude Ion-Tether Harvester Beams sweeping across vertical plazas.',
    bossName: 'Seraph-04 High-Altitude Rail Warden',
    mythicRelicId: 'relic_spire_seraph_halo'
  },

  syndicate_vault: {
    id: 'syndicate_vault',
    act: 3,
    actTitle: 'Act III: Deep-Core & Endgame Raids',
    sectorCode: 'SECTOR 11',
    template: 'HEIST_TREASURY_FORTRESS',
    name: 'Sector 11: Contested High-Stakes Syndicate Treasury',
    subtitle: 'Triple-Locked Bullion Citadel, Security Laser Grids & Contraband Caches',
    mode: 'PVPVE',
    width: 2600,
    height: 2600,
    biomePalette: {
      bg: '#0C0A0E', floor: '#15121B', grid: '#282133',
      laneOuter: '#1C1724', laneMid: '#211B2B', vaultFloor: '#1A1424', vaultBorder: '#F59E0B',
      wallTier1: '#78716C', wallTier2: '#B45309', wallTier3: '#A855F7', wallTier4: '#1C1917',
      accent: BASE_PALETTE.mythic, hazardPrimary: '#F59E0B', hazardSecondary: '#EF4444',
      ambientGlow: 'rgba(245, 158, 11, 0.18)'
    },
    coolingModifier: 0.95,
    gravityModifier: 1.0,
    hazardsDesc: 'Rotating Security Laser Curtains, 3 Dual-Key 50-AC Encrypted Bunkers, & Triple-Core Central Bullion Treasury (4 ZPCs).',
    bossName: 'Gilded Juggernaut "Midas-Prime"',
    mythicRelicId: 'relic_syndicate_midas_crown'
  },

  zerocore: {
    id: 'zerocore',
    act: 3,
    actTitle: 'Act III: Deep-Core & Endgame Raids',
    sectorCode: 'SECTOR 12 // RAID',
    template: 'ZEROCORE_RAID',
    name: 'Endgame Raid: The Zero Core',
    subtitle: '4-8 Player Synchronized PvE Orbital Singularity Siege',
    mode: 'RAID',
    width: 3000,
    height: 2400,
    biomePalette: {
      bg: '#07080D', floor: '#11131D', grid: '#221E30',
      laneOuter: '#171624', laneMid: '#1B192B', vaultFloor: '#191326', vaultBorder: BASE_PALETTE.crimson,
      wallTier1: '#475569', wallTier2: '#64748B', wallTier3: '#EF4444', wallTier4: '#1E1B2E',
      accent: BASE_PALETTE.crimson, hazardPrimary: '#EF4444', hazardSecondary: '#F59E0B',
      ambientGlow: 'rgba(239, 68, 68, 0.18)'
    },
    coolingModifier: 0.9,
    gravityModifier: 0.85,
    hazardsDesc: 'Encounter 1: Kessler Debris Gauntlet & 3 Phase-Shield Pylons -> Encounter 2: Twin Conduit Sync Pads -> Encounter 3: 3-Phase ARCHON-ZERO & 120s Escape Run.',
    bossName: 'ARCHON-ZERO',
    mythicRelicId: 'relic_zerocore_archon_singularity'
  }
};

function pushWorldEvent(events, payload) {
  if (!payload) return;
  if (Array.isArray(events)) {
    events.push(payload);
  } else if (typeof events === 'function') {
    events(payload);
  }
}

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

function resolveIsHeavyMech(entityOrFlag) {
  if (typeof entityOrFlag === 'boolean') return entityOrFlag;
  if (typeof entityOrFlag === 'number') return entityOrFlag >= VAULT_MAX_MECH_HEIGHT_M;
  if (entityOrFlag && typeof entityOrFlag === 'object') {
    if (typeof entityOrFlag.vaultRestricted === 'boolean') return entityOrFlag.vaultRestricted;
    if (typeof entityOrFlag.heightMeters === 'number') return entityOrFlag.heightMeters >= VAULT_MAX_MECH_HEIGHT_M;
    if (typeof entityOrFlag.frameType === 'string') return entityOrFlag.frameType !== 'GOLIATH';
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

function applyHazardDamage(entity, amount, apTier = 4, damageType = 'HAZARD') {
  if (!entity || amount <= 0 || entity.alive === false) return;
  if (typeof entity.takeDamage === 'function') {
    entity.takeDamage(amount, apTier, 0, true, damageType);
  } else if (typeof entity.hp === 'number') {
    entity.hp = Math.max(0, entity.hp - amount);
    if (entity.hp <= 0 && 'alive' in entity) entity.alive = false;
  }
}

let nextCrateSeq = 1;

/**
 * Playable Stage WorldState Instance (v2.0)
 */
export class WorldState {
  constructor(meta) {
    this.id = meta.id;
    this.stageId = meta.id;
    this.act = meta.act || 1;
    this.actTitle = meta.actTitle || 'Act I: Surface Shatter';
    this.sectorCode = meta.sectorCode || 'SECTOR 01';
    this.template = meta.template || 'FOUNDRY_CRUCIBLE';
    this.name = meta.name;
    this.subtitle = meta.subtitle;
    this.mode = meta.mode;
    this.width = meta.width;
    this.height = meta.height;
    this.biomePalette = Object.assign({}, meta.biomePalette);
    this.coolingModifier = meta.coolingModifier;
    this.heatBuildupMultiplier = meta.coolingModifier > 0 ? Number((1 / meta.coolingModifier).toFixed(3)) : 1.0;
    this.gravityModifier = meta.gravityModifier;
    this.baseGravityModifier = meta.gravityModifier;
    this.hazardsDesc = meta.hazardsDesc;
    this.bossName = meta.bossName;
    this.mythicRelicId = meta.mythicRelicId || null;

    this.lanes = [];
    this.walls = [];
    this.zpcVaults = [];
    this.encryptedBunkers = [];
    this.tWattRelays = [];
    this.extractionZones = [];
    this.hazards = [];
    this.lootCrates = [];
    this.contrabandDropZones = [];
    this.secretCipherVault = null;
    this.activeLidarSweeps = [];

    this.spawnPoints = {
      playerSquad: [],
      rivalSquads: [],
      swarmWaves: [],
      boss: null
    };
    this.bossSpawn = null;
    this.visibilityRangePx = 3000;
    this.whiteoutAlpha = 0;
    this.blackoutAlpha = 0;
    this.anomalyVisibilityCapPx = 3000;
    this.elapsedHazardSec = 0;
    this.raidState = null;
    this.recentEvents = [];
  }

  /**
   * Adds a 4-tier cover/structural wall obstacle (Tier 1..4)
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
    const doorWidth = 76;
    const halfHorizSpan = Math.floor((w - doorWidth) / 2);
    const halfVertSpan = Math.floor((h - doorWidth) / 2);

    this.addWall({ id: `${id}_nw_top`, x, y, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_ne_top`, x: x + w - halfHorizSpan, y, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_sw_bot`, x, y: y + h - wallThickness, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_se_bot`, x: x + w - halfHorizSpan, y: y + h - wallThickness, w: halfHorizSpan, h: wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_nw_left`, x, y: y + wallThickness, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_sw_left`, x, y: y + h - halfVertSpan, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_ne_right`, x: x + w - wallThickness, y: y + wallThickness, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });
    this.addWall({ id: `${id}_se_right`, x: x + w - wallThickness, y: y + h - halfVertSpan, w: wallThickness, h: halfVertSpan - wallThickness, tier: 4, label: `${name} Outer Hull` });

    // Interior Tier-1 CQB cover & Tier-2 breach shutter
    this.addWall({ id: `${id}_cqb_rack_1`, x: x + 72, y: y + 80, w: 58, h: 22, tier: 1, label: 'Vault Server Rack' });
    this.addWall({ id: `${id}_cqb_rack_2`, x: x + w - 130, y: y + h - 102, w: 58, h: 22, tier: 1, label: 'Vault Server Rack' });
    this.addWall({ id: `${id}_breach_door_n`, x: x + halfHorizSpan + 4, y: y + wallThickness + 4, w: doorWidth - 8, h: 14, tier: 2, hp: 650, label: 'Tier-2 Vault Blast Shutter' });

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
   * Adds a hidden Secret Mythic Cipher Relic Vault (unsealed by MYTHIC_CIPHER_VAULT anomaly or AP5 breach)
   */
  addSecretCipherVault(x, y, w = 210, h = 190) {
    const t = 20;
    const sealWallId = `${this.id}_cipher_seal`;
    this.addWall({ id: `${this.id}_cipher_top`, x, y, w, h: t, tier: 4, label: 'Cipher Relic Vault Wall' });
    this.addWall({ id: `${this.id}_cipher_left`, x, y: y + t, w: t, h: h - t, tier: 4, label: 'Cipher Relic Vault Wall' });
    this.addWall({ id: `${this.id}_cipher_right`, x: x + w - t, y: y + t, w: t, h: h - t, tier: 4, label: 'Cipher Relic Vault Wall' });
    this.addWall({ id: `${this.id}_cipher_bot_l`, x, y: y + h - t, w: 62, h: t, tier: 4, label: 'Cipher Relic Vault Wall' });
    this.addWall({ id: `${this.id}_cipher_bot_r`, x: x + w - 62, y: y + h - t, w: 62, h: t, tier: 4, label: 'Cipher Relic Vault Wall' });
    this.addWall({
      id: sealWallId,
      x: x + 62,
      y: y + h - t,
      w: w - 124,
      h: t,
      tier: 3,
      hp: 1800,
      label: 'Encrypted Mythic Cipher Vault Seal'
    });

    this.secretCipherVault = {
      id: `${this.id}_secret_cipher_vault`,
      name: `${this.sectorCode} Secret Cipher Relic Vault`,
      x,
      y,
      w,
      h,
      centerX: x + w / 2,
      centerY: y + h / 2,
      sealed: true,
      sealWallId,
      relicId: this.mythicRelicId,
      acReward: 30,
      scrapReward: 420,
      warMedalsReward: 5,
      looted: false
    };
    return this.secretCipherVault;
  }

  /**
   * Unseals the stage's Secret Cipher Vault and spawns a Mythic Relic + Contraband Crate inside
   */
  unsealCipherVault(events = null) {
    const cv = this.secretCipherVault;
    if (!cv || !cv.sealed) return false;
    cv.sealed = false;
    const sealWall = this.walls.find((w) => w.id === cv.sealWallId);
    if (sealWall && !sealWall.destroyed) {
      sealWall.destroyed = true;
      sealWall._destructionFinalized = true;
      sealWall.hp = 0;
    }

    const crate = this.spawnContrabandCrate({
      x: cv.centerX,
      y: cv.centerY,
      type: 'MYTHIC_RELIC',
      relicId: cv.relicId,
      acBonus: cv.acReward,
      scrapBonus: cv.scrapReward,
      warMedalsBonus: cv.warMedalsReward,
      isMythic: true,
      source: 'MYTHIC_CIPHER_VAULT'
    });

    pushWorldEvent(events, {
      type: 'CIPHER_VAULT_UNSEALED',
      vaultId: cv.id,
      x: cv.centerX,
      y: cv.centerY,
      relicId: cv.relicId,
      crateId: crate.id,
      message: `SECRET CIPHER VAULT UNSEALED: Mythic Relic & Volatile Prototype Cache exposed!`
    });
    return true;
  }

  /**
   * Spawns a Lootable Contraband Prototype Weapon / Mythic Relic Crate into `world.lootCrates`
   */
  spawnContrabandCrate(crateSpec = {}) {
    const catalog = TEMP_WEAPON_LIST && TEMP_WEAPON_LIST.length > 0
      ? TEMP_WEAPON_LIST
      : Object.values(TEMP_WEAPONS || {});
    const chosenSpec = (crateSpec.weaponId && TEMP_WEAPONS && TEMP_WEAPONS[crateSpec.weaponId])
      || catalog[Math.floor((nextCrateSeq - 1) % Math.max(1, catalog.length))]
      || {
        id: 'XR99_SINGULARITY',
        name: 'XR-99 "Singularity" Vortex Cannon',
        durabilityShots: 14,
        burnInSeconds: 90,
        hvtGlowColor: '#A855F7'
      };

    const rawX = typeof crateSpec.x === 'number' ? crateSpec.x : this.width * 0.5;
    const rawY = typeof crateSpec.y === 'number' ? crateSpec.y : this.height * 0.5;
    const safePos = this.resolveCircleCollision(rawX, rawY, 20, false);

    const crate = {
      id: crateSpec.id || `contraband_${nextCrateSeq++}`,
      type: crateSpec.type || 'CONTRABAND_WEAPON',
      x: safePos.x,
      y: safePos.y,
      radius: crateSpec.radius || 26,
      weaponId: crateSpec.weaponId || chosenSpec.id,
      weaponName: crateSpec.weaponName || chosenSpec.name,
      remainingAmmo: typeof crateSpec.remainingAmmo === 'number'
        ? crateSpec.remainingAmmo
        : (chosenSpec.durabilityShots || 14),
      remainingTimer: typeof crateSpec.remainingTimer === 'number'
        ? crateSpec.remainingTimer
        : (chosenSpec.burnInSeconds || 90),
      relicId: crateSpec.relicId || null,
      acBonus: Number(crateSpec.acBonus || 0),
      scrapBonus: Number(crateSpec.scrapBonus || 120),
      warMedalsBonus: Number(crateSpec.warMedalsBonus || 0),
      hvtGlowColor: crateSpec.hvtGlowColor || chosenSpec.hvtGlowColor || '#A855F7',
      isMythic: crateSpec.isMythic !== false,
      source: crateSpec.source || 'ORBITAL_DROP',
      looted: false,
      ttl: typeof crateSpec.ttl === 'number' ? crateSpec.ttl : 120
    };

    this.lootCrates.push(crate);
    return crate;
  }

  /**
   * Picks up the nearest unlooted Contraband Prototype / Mythic Relic Crate within `maxDist` px
   */
  pickupNearestCrate(operator, maxDist = 55, events = null) {
    if (!operator || operator.alive === false || typeof operator.x !== 'number') return null;

    let bestCrate = null;
    let bestDist = maxDist;
    for (const crate of this.lootCrates) {
      if (!crate || crate.looted) continue;
      const d = Math.hypot(operator.x - crate.x, operator.y - crate.y);
      if (d <= bestDist) {
        bestDist = d;
        bestCrate = crate;
      }
    }

    if (!bestCrate) return null;

    bestCrate.looted = true;
    const idx = this.lootCrates.indexOf(bestCrate);
    if (idx !== -1) this.lootCrates.splice(idx, 1);

    // Equip temporary prototype weapon onto operator
    if (bestCrate.weaponId) {
      if (typeof operator.equipTempWeapon === 'function') {
        operator.equipTempWeapon(bestCrate.weaponId, bestCrate.remainingAmmo, bestCrate.remainingTimer);
      } else {
        const spec = (TEMP_WEAPONS && TEMP_WEAPONS[bestCrate.weaponId]) || { id: bestCrate.weaponId, name: bestCrate.weaponName };
        operator.tempWeapon = spec;
        operator.tempAmmo = bestCrate.remainingAmmo;
        operator.tempBurnTimer = bestCrate.remainingTimer;
        operator.useTempWeaponActive = true;
      }
    }

    if (bestCrate.scrapBonus > 0) {
      operator.scrapCarried = (operator.scrapCarried || 0) + bestCrate.scrapBonus;
    }

    pushWorldEvent(events, {
      type: 'CONTRABAND_LOOTED',
      operatorId: operator.id,
      team: operator.team || 'PLAYER',
      crateId: bestCrate.id,
      weaponId: bestCrate.weaponId,
      weaponName: bestCrate.weaponName,
      relicId: bestCrate.relicId,
      acBonus: bestCrate.acBonus,
      warMedalsBonus: bestCrate.warMedalsBonus,
      isMythic: bestCrate.isMythic,
      message: `${operator.name || 'Operator'} claimed ${bestCrate.weaponName || 'Mythic Contraband'}!`
    });

    return bestCrate;
  }

  /**
   * Registers a temporary Overwatch / A.E.G.I.S. LIDAR sweep revealing shrouded Fog-of-War zones
   */
  triggerLidarSweep(x, y, radiusPx = 850, durationSec = 6.0) {
    this.activeLidarSweeps.push({
      x,
      y,
      radiusPx,
      remainingSec: durationSec
    });
  }

  /**
   * 2D Line-of-Sight Fog-of-War Check:
   * Returns true if world point (x, y) is visible to ANY observer in `observers` without
   * being occluded by a `blocksVision: true` wall (or revealed by Recon Nightjar / LIDAR sweep).
   */
  isPointVisibleToSquad(x, y, observers = [], maxVisionPx = null) {
    const obsList = Array.isArray(observers)
      ? observers
      : (observers ? [observers] : []);
    if (obsList.length === 0) return true;

    const effectiveCap = Math.min(
      typeof maxVisionPx === 'number' && maxVisionPx > 0 ? maxVisionPx : 950,
      this.visibilityRangePx || 3000,
      this.anomalyVisibilityCapPx || 3000
    );

    // 1. Check active Overwatch / A.E.G.I.S. High-Altitude LIDAR sweeps (penetrates walls)
    for (const sweep of this.activeLidarSweeps) {
      if (sweep.remainingSec > 0 && Math.hypot(x - sweep.x, y - sweep.y) <= sweep.radiusPx) {
        return true;
      }
    }

    // 2. Check each living observer + Recon Nightjar Drone telemetry overrides
    for (const obs of obsList) {
      if (!obs || obs.alive === false || typeof obs.x !== 'number') continue;

      // Recon Nightjar Drone / Telemetry Sensor reveal override
      if (Array.isArray(obs.deployables)) {
        for (const dep of obs.deployables) {
          if (!dep || dep.alive === false || (typeof dep.hp === 'number' && dep.hp <= 0)) continue;
          const kind = String(dep.type || dep.kind || '').toUpperCase();
          if (kind.includes('NIGHTJAR') || kind.includes('DRONE') || kind.includes('LIDAR')) {
            if (Math.hypot(x - dep.x, y - dep.y) <= (dep.visionRadiusPx || 450)) {
              return true;
            }
          }
        }
      }

      const dist = Math.hypot(x - obs.x, y - obs.y);
      if (dist > effectiveCap) continue;
      if (dist <= 28) return true;

      const hit = this.raycast(obs.x, obs.y, x, y, { visionOnly: true });
      if (!hit) return true;
    }

    return false;
  }

  /**
   * Computes a 2D raycasted visibility polygon around (originX, originY) for Fog-of-War rendering
   */
  computeVisibilityRays(originX, originY, radiusPx = 750, rayCount = 72) {
    const count = Math.max(12, Math.min(360, Math.floor(rayCount || 72)));
    const effRadius = Math.max(
      80,
      Math.min(
        radiusPx || 750,
        this.visibilityRangePx || 3000,
        this.anomalyVisibilityCapPx || 3000
      )
    );
    const rays = new Array(count);
    const step = (Math.PI * 2) / count;

    for (let i = 0; i < count; i++) {
      const angle = i * step;
      const endX = originX + Math.cos(angle) * effRadius;
      const endY = originY + Math.sin(angle) * effRadius;
      const hit = this.raycast(originX, originY, endX, endY, { visionOnly: true });
      if (hit) {
        rays[i] = { x: hit.x, y: hit.y, angle, dist: hit.dist, hitWall: true };
      } else {
        rays[i] = { x: endX, y: endY, angle, dist: effRadius, hitWall: false };
      }
    }

    return rays;
  }

  /**
   * Computes Acoustic Sonar / EM Ping rings for non-visible hostiles (gunfire, footsteps, mechs, ZPC)
   */
  getAcousticSignatures(observers = [], hostiles = [], maxHearingPx = 950) {
    const pings = [];
    const obsList = Array.isArray(observers) ? observers : (observers ? [observers] : []);
    if (obsList.length === 0 || !Array.isArray(hostiles)) return pings;

    for (const h of hostiles) {
      if (!h || h.alive === false || typeof h.x !== 'number') continue;
      if (this.isPointVisibleToSquad(h.x, h.y, obsList, maxHearingPx)) continue;

      let minDist = Infinity;
      for (const obs of obsList) {
        if (!obs || obs.alive === false) continue;
        const d = Math.hypot(h.x - obs.x, h.y - obs.y);
        if (d < minDist) minDist = d;
      }

      const isMech = resolveIsHeavyMech(h) || h.isBoss;
      const isFiring = Boolean(h.isFiring || (h.fireCooldown && h.fireCooldown > 0.05));
      const hasZpc = (h.zpcCarried || 0) > 0 && !h.zpcPingMasked;
      const hearingRange = isMech ? 1400 : (isFiring || hasZpc ? maxHearingPx : 460);

      if (minDist <= hearingRange) {
        pings.push({
          id: h.id,
          x: h.x,
          y: h.y,
          kind: hasZpc ? 'ZPC_EM_PING' : (isMech ? 'MECH_SEISMIC' : (isFiring ? 'GUNFIRE' : 'FOOTSTEP')),
          radiusPx: isMech ? 54 : (isFiring ? 42 : 28),
          intensity: Math.max(0.25, 1 - minDist / hearingRange)
        });
      }
    }
    return pings;
  }

  isInsideVault(x, y) {
    for (const vault of this.zpcVaults) {
      if (vault.ceilingMeters < VAULT_MAX_MECH_HEIGHT_M && pointInRect(x, y, vault.x, vault.y, vault.w, vault.h)) {
        return true;
      }
    }
    return false;
  }

  getGravityAt(x, y) {
    for (const h of this.hazards) {
      if (h.type === 'LOW_G_DOME' && h.active) {
        const dx = x - h.x;
        const dy = y - h.y;
        if (dx * dx + dy * dy <= h.radius * h.radius) {
          return Math.min(this.gravityModifier, h.gravity || 0.35);
        }
      }
    }
    return this.gravityModifier;
  }

  getCoolingModifierAt(x, y) {
    let mod = this.coolingModifier;
    for (const h of this.hazards) {
      if ((h.type === 'SLAG_CHANNEL' || h.type === 'MAGMA_ERUPTION') && h.active) {
        if (h.w && h.h && pointInRect(x, y, h.x - 30, h.y - 30, h.w + 60, h.h + 60)) {
          mod *= 0.55;
        } else if (h.radius && Math.hypot(x - h.x, y - h.y) <= h.radius + 40) {
          mod *= 0.6;
        }
      } else if (h.type === 'THERMAL_DOME' && h.active) {
        if (Math.hypot(x - h.x, y - h.y) <= h.radius) mod *= 0.92;
      }
    }
    return mod;
  }

  damageWall(wallOrId, rawDamage, weaponAP = 3, events = null) {
    const wall = typeof wallOrId === 'string'
      ? this.walls.find((w) => w.id === wallOrId)
      : wallOrId;
    if (!wall || wall.destroyed || !wall.destructible || rawDamage <= 0) {
      return { destroyed: false, damageApplied: 0, wall: wall || null };
    }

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

    if (this.secretCipherVault && wall.id === this.secretCipherVault.sealWallId && this.secretCipherVault.sealed) {
      this.unsealCipherVault(events);
    }

    if (wall.linkedHazardId) {
      this.triggerHazard(wall.linkedHazardId, events);
    }
  }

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
      pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type, retracted: hazard.retracted });
      return true;
    } else if (hazard.type === 'EXHAUST_TRENCH' || hazard.type === 'MAGMA_ERUPTION') {
      if (!hazard.active && !hazard.telegraphing) {
        hazard.telegraphing = true;
        hazard.telegraphRemaining = hazard.telegraphDurationSec || 3.0;
        pushWorldEvent(events, { type: 'HAZARD_TELEGRAPH', hazardId: hazard.id, hazardType: hazard.type, message: `KLAXON: ${hazard.name} thermal surge inbound!` });
        return true;
      }
    } else if (hazard.type === 'DECOMPRESSION_AIRLOCK') {
      if (!hazard.active && !hazard.sealed) {
        hazard.active = true;
        hazard.timerRemaining = hazard.durationSec || 4.0;
        pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type, message: `HULL BREACH: ${hazard.name} 4.0s Vacuum Decompression Pull!` });
        return true;
      }
    } else if (hazard.type === 'CRYO_PIPE_BURST' || hazard.type === 'EMP_GRID_SURGE' || hazard.type === 'STASIS_PULSE_NODE') {
      hazard.active = true;
      hazard.timerRemaining = hazard.durationSec || 10.0;
      pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type, x: hazard.x, y: hazard.y, radius: hazard.radius });
      return true;
    } else if (hazard.type === 'SECURITY_LASER_GRID') {
      hazard.active = !hazard.active;
      hazard.timerRemaining = 18.0;
      pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type, active: hazard.active });
      return true;
    } else if (hazard.type === 'RAID_SHIELD_PYLON' || hazard.type === 'RAID_CRYO_POD') {
      hazard.destroyed = true;
      hazard.active = false;
      pushWorldEvent(events, { type: 'RAID_MECHANIC_TRIGGERED', hazardId: hazard.id, hazardType: hazard.type });
      return true;
    }
    return false;
  }

  /**
   * Resolves circle collision against stage bounds, active 4-tier walls, moving trains/convoys,
   * and <2.6m Infantry-Only ZPC Vaults when `isMech` is true.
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

    for (let pass = 0; pass < 2; pass++) {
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

      for (const h of this.hazards) {
        if ((h.type === 'MAGLEV_TRAIN' || h.type === 'ROGUE_CONVOY_RIG') && h.active && !h.destroyed) {
          if (pushOutRect(h.x, h.y, h.w, h.h)) collided = true;
        }
      }

      cx = Math.max(r, Math.min(this.width - r, cx));
      cy = Math.max(r, Math.min(this.height - r, cy));
    }

    return { x: cx, y: cy, collided, blockedByVault, hitWall };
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
        const enterNx = -Math.sign(dx);
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) { tMin = t1; nx = enterNx; ny = 0; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }

      if (Math.abs(dy) < 1e-9) {
        if (y1 < minY || y1 > maxY) continue;
      } else {
        const invDy = 1 / dy;
        let t1 = (minY - y1) * invDy;
        let t2 = (maxY - y1) * invDy;
        const enterNy = -Math.sign(dy);
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tMin) { tMin = t1; nx = 0; ny = enterNy; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) continue;
      }

      if (tMin >= 0 && tMin <= 1 && tMin < bestT) {
        bestT = tMin;
        bestWall = wall;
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

  hasLineOfSight(x1, y1, x2, y2) {
    const cap = Math.min(this.visibilityRangePx || 3000, this.anomalyVisibilityCapPx || 3000);
    if (Math.hypot(x2 - x1, y2 - y1) > cap) return false;
    return this.raycast(x1, y1, x2, y2, { visionOnly: true }) === null;
  }

  updateRelays(dt, operators = [], mechSystem = null, events = null) {
    const ops = normalizeEntityList(operators).filter(
      (op) => op && op.alive !== false && !op.downed && typeof op.x === 'number'
    );

    for (const relay of this.tWattRelays) {
      const teamsPresent = new Set();
      for (const op of ops) {
        if (Math.hypot(op.x - relay.x, op.y - relay.y) <= relay.radius) {
          teamsPresent.add(op.team || 'PLAYER');
        }
      }

      if (teamsPresent.size === 1) {
        const activeTeam = [...teamsPresent][0];
        if (relay.ownerTeam !== activeTeam) {
          relay.contestingTeam = activeTeam;
          relay.captureProgress = Math.min(relay.captureTimeSec, relay.captureProgress + dt);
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

  updateZpcVaults(dt, operators = [], currentPhase = 2, events = null) {
    const ops = normalizeEntityList(operators).filter(
      (op) => op && op.alive !== false && !op.downed && !op.inMechId
    );

    for (const vault of this.zpcVaults) {
      if (currentPhase >= 2 || this.mode === 'RAID') vault.unsealed = true;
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
          for (const op of insideInfantry) {
            if (vault.coresRemaining <= 0) break;
            if (Math.hypot(op.x - vault.centerX, op.y - vault.centerY) <= vault.interactRadius) {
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
   * Master Dynamic Stage Hazard, Loot Crate, LIDAR & Raid Simulation Tick
   */
  updateHazards(dt, entities = [], events = null) {
    if (dt <= 0) return;
    this.elapsedHazardSec += dt;
    const allEntities = normalizeEntityList(entities);

    // Tick LIDAR sweeps
    for (let i = this.activeLidarSweeps.length - 1; i >= 0; i--) {
      this.activeLidarSweeps[i].remainingSec -= dt;
      if (this.activeLidarSweeps[i].remainingSec <= 0) {
        this.activeLidarSweeps.splice(i, 1);
      }
    }

    // Tick lootable Contraband Crates TTL
    for (let i = this.lootCrates.length - 1; i >= 0; i--) {
      const c = this.lootCrates[i];
      if (!c || c.looted) {
        this.lootCrates.splice(i, 1);
        continue;
      }
      if (typeof c.ttl === 'number') {
        c.ttl -= dt;
        if (c.ttl <= 0) this.lootCrates.splice(i, 1);
      }
    }

    // Sync any wall destroyed directly by BallisticsSystem
    for (const wall of this.walls) {
      if (wall.destructible && !wall._destructionFinalized && (wall.destroyed || wall.hp <= 0)) {
        this._finalizeWallDestruction(wall, events);
      }
    }

    let activeVisibilityCap = Math.min(3200, this.anomalyVisibilityCapPx || 3200);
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
        case 'ROGUE_CONVOY_RIG':
          this._updateMagLevTrain(hazard, dt, allEntities, events);
          break;
        case 'EMP_GRID_SURGE':
          this._updateEmpGridSurge(hazard, dt, allEntities, events);
          break;
        case 'PLASMA_LEAK_ZONE':
        case 'MAGMA_ERUPTION':
          this._updateRadialThermalHazard(hazard, dt, allEntities, events);
          break;
        case 'STASIS_PULSE_NODE':
          this._updateStasisPulseNode(hazard, dt, allEntities, events);
          break;
        case 'CITADEL_TURRET_SWEEP':
        case 'ION_RING_SWEEP':
        case 'ARCHON_LASER_SWEEP':
          this._updateSweepingBeam(hazard, dt, allEntities);
          break;
        case 'SECURITY_LASER_GRID':
          this._updateSecurityLaserGrid(hazard, dt, allEntities);
          break;
        case 'KESSLER_DEBRIS_SHOWER':
          this._updateKesslerDebris(hazard, dt, allEntities, events);
          break;
        case 'TWIN_CONDUIT_SYNC':
          this._updateTwinConduitSync(hazard, dt, allEntities, events);
          break;
        default:
          break;
      }
    }

    // Supercooled cryo sectors (Helios +25%, Cryo Catacombs +30%) passively dissipate Exo-Rig heat faster
    if (this.coolingModifier > 1.1) {
      const bonusCool = (this.coolingModifier - 1.0) * 12.0;
      for (const ent of allEntities) {
        if (ent && typeof ent.heat === 'number' && ent.heat > 0) {
          ent.heat = Math.max(0, ent.heat - bonusCool * dt);
        }
      }
    }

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
        pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type, message: `${hazard.name} flooded with molten titanium slag!` });
      }
      return;
    }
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
        const dps = resolveIsHeavyMech(ent) ? (hazard.mechDps || 400) : (hazard.infantryDps || 45);
        applyHazardDamage(ent, dps * dt, 5, 'THERMAL_SLAG');
        if (typeof ent.heat === 'number') ent.heat = Math.min(100, ent.heat + 40 * dt);
      }
    }
    if (hazard.timerRemaining <= 0) hazard.active = false;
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
            ? 'A.E.G.I.S. ALERT: Silica Dry-Lightning Squall inbound in 6s!'
            : 'A.E.G.I.S. ALERT: Cryo-Vent Whiteout blizzard inbound in 6s!'
        });
      }
    } else if (hazard.telegraphing) {
      hazard.telegraphRemaining -= dt;
      if (hazard.telegraphRemaining <= 0) {
        hazard.telegraphing = false;
        hazard.active = true;
        hazard.activeRemaining = hazard.durationSec;
        pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type });
      }
    } else if (hazard.active) {
      hazard.activeRemaining -= dt;
      if (isSilicaLightning) {
        hazard.strikeAccumulator = (hazard.strikeAccumulator || 0) + dt;
        const doStrike = hazard.strikeAccumulator >= 3.0;
        if (doStrike) hazard.strikeAccumulator = 0;
        for (const ent of entities) {
          if (!ent || ent.alive === false || typeof ent.x !== 'number' || this.isInsideVault(ent.x, ent.y)) continue;
          if (ent.statusEffects && typeof ent.statusEffects === 'object') ent.statusEffects.radarJammed = 1.5;
          if (typeof ent.shieldHp === 'number' && ent.shieldHp > 0) ent.shieldHp = Math.max(0, ent.shieldHp - 18 * dt);
          if (doStrike && resolveIsHeavyMech(ent)) applyHazardDamage(ent, 110, 4, 'LIGHTNING_ARC');
        }
      } else {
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
        pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type });
      }
      return;
    }
    hazard.timerRemaining -= dt;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (pointInRect(ent.x, ent.y, hazard.x, hazard.y, hazard.w, hazard.h)) {
        applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 650 : 120) * dt, 5, 'ROCKET_EXHAUST');
        if (typeof ent.heat === 'number') ent.heat = Math.min(100, ent.heat + 65 * dt);
      }
    }
    if (hazard.timerRemaining <= 0) hazard.active = false;
  }

  _updateIceBasinTile(hazard, dt, entities, events) {
    if (!hazard.broken) {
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
      if (heavyWeightCount >= 2) hazard.hp = 0;
      if (hazard.hp <= 0) {
        hazard.broken = true;
        hazard.active = true;
        hazard.refreezeTimer = 28.0;
        pushWorldEvent(events, { type: 'ICE_BASIN_SHATTERED', hazardId: hazard.id, x: hazard.x + hazard.w / 2, y: hazard.y + hazard.h / 2 });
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
        if (typeof ent.cryoFrost === 'number' && ent.cryoFrost > 0) ent.cryoFrost = Math.max(0, ent.cryoFrost - 45 * dt);
        if (ent.statusEffects && ent.statusEffects.cryoSlow) ent.statusEffects.cryoSlow = 0;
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
        if (ent.statusEffects && typeof ent.statusEffects === 'object') ent.statusEffects.lowGravity = 0.25;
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
      pushWorldEvent(events, { type: 'AIRLOCK_EMERGENCY_SEALED', hazardId: hazard.id });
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
      if (hazard.type === 'ROGUE_CONVOY_RIG') {
        this.spawnContrabandCrate({ x: hazard.x + hazard.w / 2, y: hazard.y + hazard.h + 30, source: 'ROGUE_CONVOY' });
      }
      pushWorldEvent(events, {
        type: 'MAGLEV_TRAIN_DISABLED',
        hazardId: hazard.id,
        x: hazard.x + hazard.w / 2,
        y: hazard.y + hazard.h / 2,
        zpcDropped: 2
      });
    }
  }

  _updateEmpGridSurge(hazard, dt, entities, events) {
    hazard.cycleTimer = (hazard.cycleTimer || 0) + dt;
    if (!hazard.active && hazard.cycleTimer >= (hazard.periodSec || 26)) {
      hazard.active = true;
      hazard.timerRemaining = hazard.durationSec || 7.0;
      hazard.cycleTimer = 0;
      pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type });
    }
    if (!hazard.active) return;
    hazard.timerRemaining -= dt;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (Math.hypot(ent.x - hazard.x, ent.y - hazard.y) <= hazard.radius) {
        if (typeof ent.shieldHp === 'number' && ent.shieldHp > 0) ent.shieldHp = Math.max(0, ent.shieldHp - 40 * dt);
        if (ent.statusEffects && typeof ent.statusEffects === 'object') ent.statusEffects.empGlitch = 1.5;
      }
    }
    if (hazard.timerRemaining <= 0) hazard.active = false;
  }

  _updateRadialThermalHazard(hazard, dt, entities, events) {
    if (hazard.periodic) {
      hazard.cycleTimer = (hazard.cycleTimer || 0) + dt;
      if (!hazard.active && hazard.cycleTimer >= (hazard.periodSec || 24)) {
        hazard.active = true;
        hazard.timerRemaining = hazard.durationSec || 8.0;
        hazard.cycleTimer = 0;
        pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type });
      }
      if (hazard.active) {
        hazard.timerRemaining -= dt;
        if (hazard.timerRemaining <= 0) hazard.active = false;
      }
    }
    if (!hazard.active) return;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (Math.hypot(ent.x - hazard.x, ent.y - hazard.y) <= hazard.radius) {
        applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 160 : 32) * dt, 4, hazard.type);
        if (typeof ent.heat === 'number') ent.heat = Math.min(100, ent.heat + 28 * dt);
      }
    }
  }

  _updateStasisPulseNode(hazard, dt, entities, events) {
    hazard.cycleTimer = (hazard.cycleTimer || 0) + dt;
    if (!hazard.active && hazard.cycleTimer >= (hazard.periodSec || 28)) {
      hazard.active = true;
      hazard.timerRemaining = 6.0;
      hazard.cycleTimer = 0;
      pushWorldEvent(events, { type: 'HAZARD_ACTIVATED', hazardId: hazard.id, hazardType: hazard.type });
    }
    if (!hazard.active) return;
    hazard.timerRemaining -= dt;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (Math.hypot(ent.x - hazard.x, ent.y - hazard.y) <= hazard.radius) {
        if (ent.statusEffects && typeof ent.statusEffects === 'object') {
          ent.statusEffects.stasisSlow = 0.45;
          ent.statusEffects.stasisTimer = 1.5;
        }
      }
    }
    if (hazard.timerRemaining <= 0) hazard.active = false;
  }

  _updateSweepingBeam(hazard, dt, entities) {
    if (hazard.type === 'ARCHON_LASER_SWEEP') {
      if (!this.raidState || this.raidState.encounter < 3 || this.raidState.escapeRunActive) {
        hazard.active = false;
        return;
      }
      hazard.active = true;
    }
    if (!hazard.active) return;

    const bossPhase = (this.raidState && this.raidState.archonZero && this.raidState.archonZero.bossPhase) || 1;
    const angularSpeed = (hazard.baseAngularSpeed || 0.5) * (hazard.type === 'ARCHON_LASER_SWEEP' ? (1 + (bossPhase - 1) * 0.45) : 1);
    hazard.angle = (hazard.angle + angularSpeed * dt) % (Math.PI * 2);

    const bx = hazard.originX + Math.cos(hazard.angle) * hazard.lengthPx;
    const by = hazard.originY + Math.sin(hazard.angle) * hazard.lengthPx;

    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (hazard.type === 'ARCHON_LASER_SWEEP' && (ent.team === 'ENEMY' || ent.team === 'SWARM' || ent.isBoss)) continue;

      const vx = bx - hazard.originX;
      const vy = by - hazard.originY;
      const wx = ent.x - hazard.originX;
      const wy = ent.y - hazard.originY;
      const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / ((vx * vx + vy * vy) || 1)));
      const px = hazard.originX + t * vx;
      const py = hazard.originY + t * vy;
      if (Math.hypot(ent.x - px, ent.y - py) <= (hazard.beamWidthPx || 24) && t > 0.12) {
        applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 240 : 42) * dt, 5, hazard.type);
      }
    }
  }

  _updateSecurityLaserGrid(hazard, dt, entities) {
    hazard.cycleTimer = (hazard.cycleTimer || 0) + dt;
    if (hazard.cycleTimer >= (hazard.togglePeriodSec || 12)) {
      hazard.cycleTimer = 0;
      hazard.active = !hazard.active;
    }
    if (!hazard.active) return;
    for (const ent of entities) {
      if (!ent || ent.alive === false || typeof ent.x !== 'number') continue;
      if (pointInRect(ent.x, ent.y, hazard.x, hazard.y, hazard.w, hazard.h)) {
        applyHazardDamage(ent, 55 * dt, 4, 'SECURITY_LASER_GRID');
      }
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
      pushWorldEvent(events, { type: 'HAZARD_TELEGRAPH', hazardId: hazard.id, hazardType: 'KESSLER_DEBRIS_SHOWER' });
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
        if (!ent || ent.alive === false || typeof ent.x !== 'number' || ent.x > 1150) continue;
        const inShadowPocket = hazard.safeShadowZones.some((z) => pointInRect(ent.x, ent.y, z.x, z.y, z.w, z.h));
        if (!inShadowPocket) applyHazardDamage(ent, (resolveIsHeavyMech(ent) ? 180 : 35) * dt, 5, 'KESSLER_DEBRIS');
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

    if ((hazard.synced || hazard.syncProgress >= hazard.syncDurationSec) && !hazard.completed) {
      hazard.completed = true;
      hazard.synced = true;
      hazard.shutterOpenWindowSec = 12.0;
      this.raidState.conduitsSynced += 1;
      pushWorldEvent(events, { type: 'CONDUIT_NODE_SYNCED', hazardId: hazard.id, conduitsSynced: this.raidState.conduitsSynced, totalConduits: 3 });
      return;
    }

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
      pushWorldEvent(events, { type: 'CONDUIT_NODE_SYNCED', hazardId: hazard.id, conduitsSynced: this.raidState.conduitsSynced, totalConduits: 3 });
    }
  }

  _updateZeroCoreRaidState(dt, entities, events) {
    const rs = this.raidState;
    if (rs.encounter === 1) {
      rs.pylonsDestroyed = rs.phaseShieldPylons.filter((p) => {
        const w = this.walls.find((wall) => wall.id === p.wallId);
        return p.destroyed || (w && w.destroyed);
      }).length;

      const alliesNearConvoy = entities.some(
        (e) => e && e.alive !== false && (!e.team || String(e.team).toUpperCase() === 'PLAYER') &&
          Math.hypot(e.x - rs.convoyX, e.y - rs.convoyY) <= 260
      );
      if (alliesNearConvoy || rs.pylonsDestroyed > 0) {
        rs.convoyX = Math.min(980, rs.convoyX + 38 * dt);
        rs.convoyProgress = Math.min(1, (rs.convoyX - 180) / 800);
      }

      if (rs.pylonsDestroyed >= 3) {
        rs.encounter = 2;
        const gateWall = this.walls.find((w) => w.id === 'zc_gate_e1');
        if (gateWall && !gateWall.destroyed) { gateWall.destroyed = true; gateWall.hp = 0; }
        pushWorldEvent(events, { type: 'RAID_ENCOUNTER_CLEARED', encounter: 1, nextEncounter: 2 });
      }
    } else if (rs.encounter === 2) {
      if (rs.conduitsSynced >= 3) {
        rs.encounter = 3;
        rs.archonZero.active = true;
        const gateWall = this.walls.find((w) => w.id === 'zc_gate_e2');
        if (gateWall && !gateWall.destroyed) { gateWall.destroyed = true; gateWall.hp = 0; }
        pushWorldEvent(events, { type: 'RAID_ENCOUNTER_CLEARED', encounter: 2, nextEncounter: 3 });
      }
    } else if (rs.encounter === 3) {
      const boss = rs.archonZero;
      const liveBoss = entities.find((e) => e && (e.id === 'archon_zero' || e.bossId === 'archon_zero' || e.name === 'ARCHON-ZERO'));
      if (liveBoss && typeof liveBoss.hp === 'number') {
        boss.hp = Math.max(0, liveBoss.hp);
        if (typeof liveBoss.maxHp === 'number' && liveBoss.maxHp > 0) boss.maxHp = liveBoss.maxHp;
      }

      const brokenPods = boss.shieldPylons.filter((p) => {
        const w = this.walls.find((wall) => wall.id === p.wallId);
        return p.destroyed || (w && w.destroyed);
      }).length;
      boss.brokenShieldPylons = brokenPods;

      const hpRatio = boss.maxHp > 0 ? boss.hp / boss.maxHp : 0;
      const targetPhase = hpRatio <= 0.25 ? 3 : (hpRatio <= 0.65 ? 2 : 1);
      if (targetPhase !== boss.bossPhase && boss.hp > 0) {
        boss.bossPhase = targetPhase;
        boss.armorTier = targetPhase === 3 ? 2 : (brokenPods >= 2 ? 3 : 5);
        boss.weakPointMultiplier = targetPhase === 3 ? 2.5 : (targetPhase === 2 ? 1.8 : 1.3);
        if (liveBoss) liveBoss.armorTier = boss.armorTier;
        pushWorldEvent(events, { type: 'ARCHON_PHASE_SHIFT', bossPhase: targetPhase, hpRatio });
      } else {
        boss.armorTier = boss.bossPhase === 3 ? 2 : (brokenPods >= 2 ? 3 : 5);
      }

      if (boss.hp <= 0 && !boss.defeated) {
        boss.defeated = true;
        boss.active = false;
        rs.escapeRunActive = true;
        rs.escapeTimerSec = 120.0;
        for (const ez of this.extractionZones) ez.active = true;
        pushWorldEvent(events, { type: 'ARCHON_ZERO_DEFEATED', escapeTimerSec: 120 });
      }
      if (rs.escapeRunActive) rs.escapeTimerSec = Math.max(0, rs.escapeTimerSec - dt);
    }
  }
}

/**
 * Helper to wire standard spawn points, relays, bunkers, extraction pads, cipher vault & contraband drop zones
 * using stage-specific coordinates so every one of the 12 stages has a unique spatial footprint.
 */
function configureStageObjectives(world, cfg) {
  const W = world.width;
  const H = world.height;

  world.tWattRelays = cfg.relays.map((r, i) => ({
    id: `${world.id}_relay_${i + 1}`,
    name: r.name,
    x: r.x,
    y: r.y,
    radius: 85,
    ownerTeam: r.ownerTeam || null,
    owner: r.ownerTeam || null,
    captured: r.ownerTeam === 'PLAYER',
    contestingTeam: null,
    captureProgress: r.ownerTeam ? 4.5 : 0,
    captureTimeSec: 4.5,
    initialGrantTWatts: r.grant || 180,
    passiveTWattsPerSec: r.passive || 2.5
  }));

  world.encryptedBunkers = cfg.bunkers.map((b, i) => ({
    id: `${world.id}_bunker_${i + 1}`,
    name: b.name || `Encrypted Orbital Bunker 0${i + 1}`,
    x: b.x,
    y: b.y,
    radius: 80,
    dualKeySeparationPx: 120,
    keyPadA: { x: b.x, y: b.y - 60, active: false },
    keyPadB: { x: b.x, y: b.y + 60, active: false },
    unlockProgress: 0,
    unlockDurationSec: 3.5,
    opened: false,
    acReward: b.ac || 35,
    warMedalsReward: b.medals || 3,
    scrapReward: b.scrap || 180
  }));

  world.extractionZones = cfg.extractions.map((ex, i) => ({
    id: `${world.id}_extract_${i + 1}`,
    name: ex.name,
    x: ex.x,
    y: ex.y,
    radius: ex.radius || 125,
    active: false,
    beaconCalled: false,
    holdDurationSec: ex.holdSec || 75,
    scaledHoldDurationSec: ex.fastHoldSec || 18,
    holdTimer: 0,
    mechClampReady: true
  }));

  world.contrabandDropZones = cfg.contrabandZones || [
    { id: `${world.id}_drop_1`, x: Math.round(W * 0.30), y: Math.round(H * 0.32), label: 'Contraband Drop Sector Alpha' },
    { id: `${world.id}_drop_2`, x: Math.round(W * 0.70), y: Math.round(H * 0.68), label: 'Contraband Drop Sector Bravo' },
    { id: `${world.id}_drop_3`, x: Math.round(W * 0.50), y: Math.round(H * 0.25), label: 'Contraband Drop Sector Gamma' }
  ];

  world.addSecretCipherVault(cfg.cipherVault.x, cfg.cipherVault.y, cfg.cipherVault.w || 200, cfg.cipherVault.h || 180);

  world.spawnPoints = {
    playerSquad: cfg.playerSpawn || [
      { x: 220, y: H - 220 }, { x: 265, y: H - 220 }, { x: 220, y: H - 175 }, { x: 265, y: H - 175 }
    ],
    rivalSquads: cfg.rivalSpawns || [
      [{ x: W - 240, y: 220 }, { x: W - 200, y: 220 }, { x: W - 240, y: 260 }, { x: W - 200, y: 260 }],
      [{ x: 220, y: 220 }, { x: 260, y: 220 }, { x: 220, y: 260 }, { x: 260, y: 260 }],
      [{ x: W - 240, y: H - 220 }, { x: W - 200, y: H - 220 }, { x: W - 240, y: H - 180 }, { x: W - 200, y: H - 180 }]
    ],
    swarmWaves: cfg.swarmWaves || [
      { x: Math.round(W * 0.5), y: 580, lane: 'NORTH' },
      { x: 700, y: Math.round(H * 0.5), lane: 'WEST' },
      { x: W - 700, y: Math.round(H * 0.5), lane: 'EAST' }
    ],
    boss: cfg.bossSpawn
  };
  world.bossSpawn = cfg.bossSpawn;
}

// =============================================================================
// 12 DISTINCT ARCHITECTURAL STAGE BUILDERS
// =============================================================================

function buildFoundryCrucible(world) {
  world.lanes = [
    { id: 'SLAG_RAIL_YARD', name: 'West Slag Rail Yard (Heavy Armor Lane)', bounds: { x: 80, y: 80, w: 680, h: 2240 } },
    { id: 'CRUCIBLE_SPINE', name: 'Central <2.6m Crucible ZPC Vault', bounds: { x: 1010, y: 1010, w: 380, h: 380 } },
    { id: 'TURBINE_COOLING_STACKS', name: 'East Turbine Cooling Stack Labyrinth', bounds: { x: 1640, y: 80, w: 680, h: 2240 } }
  ];
  world.addZpcVaultCompound({ id: 'tartarus_vault_prime', name: 'Crucible Spine ZPC Vault Alpha', x: 1010, y: 1010, w: 380, h: 380, cores: 2 });
  world.addZpcVaultCompound({ id: 'tartarus_vault_aux', name: 'Cooling Stack Sub-Vault', x: 1780, y: 1740, w: 280, h: 280, cores: 1 });

  // Ore-hauler rail flatcars (West) + Turbine cooling stacks (East)
  world.addWall({ id: 'tar_flatcar_1', x: 320, y: 620, w: 74, h: 220, tier: 4, label: 'Armored Ore Flatcar' });
  world.addWall({ id: 'tar_flatcar_2', x: 320, y: 1220, w: 74, h: 220, tier: 4, label: 'Armored Ore Flatcar' });
  world.addWall({ id: 'tar_slag_brick_1', x: 540, y: 900, w: 120, h: 30, tier: 1, label: 'Slag-Brick Barrier' });
  world.addWall({ id: 'tar_slag_brick_2', x: 540, y: 1460, w: 120, h: 30, tier: 2, label: 'Foundry Blast Bulkhead' });
  world.addWall({ id: 'tar_turbine_1', x: 1840, y: 640, w: 140, h: 140, tier: 4, label: 'Turbine Cooling Stack 01' });
  world.addWall({ id: 'tar_turbine_2', x: 1840, y: 1120, w: 140, h: 140, tier: 4, label: 'Turbine Cooling Stack 02' });
  world.addWall({ id: 'tar_gantry_n', x: 960, y: 310, w: 480, h: 34, tier: 2, label: 'North Crucible Bulkhead' });
  world.addWall({ id: 'tar_crate_s', x: 1080, y: 1840, w: 140, h: 28, tier: 1, label: 'Alloy Ingot Stack' });

  world.hazards.push(
    { id: 'tartarus_slag_west', type: 'SLAG_CHANNEL', name: 'West Slag Rail Trench', x: 780, y: 760, w: 160, h: 880, preview: true, active: false, telegraphing: false, telegraphDurationSec: 2.5, durationSec: 20.0, infantryDps: 45, mechDps: 400, autoCyclePeriodSec: 48 },
    { id: 'tartarus_slag_east', type: 'SLAG_CHANNEL', name: 'Crucible East Underpass Channel', x: 1460, y: 760, w: 160, h: 880, preview: true, active: false, telegraphing: false, telegraphDurationSec: 2.5, durationSec: 20.0, infantryDps: 45, mechDps: 400, autoCyclePeriodSec: 60 }
  );
  world.addWall({ id: 'tartarus_valve_west', x: 840, y: 715, w: 38, h: 38, tier: 3, hp: 350, linkedHazardId: 'tartarus_slag_west', label: 'Crucible Slag Pour Valve (West)' });
  world.addWall({ id: 'tartarus_valve_east', x: 1520, y: 715, w: 38, h: 38, tier: 3, hp: 350, linkedHazardId: 'tartarus_slag_east', label: 'Crucible Slag Pour Valve (East)' });

  const bridgeChasmWall = world.addWall({ id: 'tartarus_ore_bridge_chasm', x: 1120, y: 470, w: 160, h: 40, tier: 4, blocksVision: false, destructible: false, label: 'Retracted Electromagnetic Ore Bridge' });
  bridgeChasmWall.destroyed = true; bridgeChasmWall._destructionFinalized = true; bridgeChasmWall.hp = 0;
  world.hazards.push({ id: 'tartarus_ore_bridge', type: 'ORE_BRIDGE', name: 'North Electromagnetic Ore Bridge', x: 1120, y: 470, w: 160, h: 40, retracted: false, active: false, timerRemaining: 0, bridgeBlockWall: bridgeChasmWall });

  configureStageObjectives(world, {
    relays: [
      { name: 'Foundry Relay Alpha', x: 360, y: 480 },
      { name: 'Turbine Relay Bravo', x: 2060, y: 500 },
      { name: 'Slag Yard Relay Charlie', x: 420, y: 1960 },
      { name: 'Crucible Core Relay Delta', x: 1200, y: 1620, grant: 200, passive: 3.0 }
    ],
    bunkers: [{ x: 220, y: 1180, ac: 35 }, { x: 2140, y: 980, ac: 40 }],
    extractions: [
      { name: 'Landing Pad Meridian-North', x: 1200, y: 185 },
      { name: 'Landing Pad Slag-South', x: 820, y: 2190 }
    ],
    cipherVault: { x: 1980, y: 180 },
    bossSpawn: { bossId: 'hephaestus_09', name: 'Hephaestus-09 Furnace Titan', x: 1200, y: 740, hp: 14000, maxHp: 14000, armorTier: 5, zpcDrop: 2 }
  });
}

function buildOpenTarmacTrenches(world) {
  world.lanes = [
    { id: 'COLLAPSED_GANTRY_NORTH', name: 'Collapsed Super-Gantry North Ridge', bounds: { x: 120, y: 100, w: 2360, h: 520 } },
    { id: 'SILO_COMPLEX_OMEGA', name: 'Subterranean Silo Complex Omega (<2.6m)', bounds: { x: 840, y: 880, w: 420, h: 360 } },
    { id: 'VITRIFIED_CRAWLERWAY', name: 'Vitrified South-East Open Crawlerway (180m+ Sightlines)', bounds: { x: 120, y: 1480, w: 2360, h: 800 } }
  ];
  world.addZpcVaultCompound({ id: 'cosmo_vault_silo', name: 'Silo Complex Omega ZPC Vault', x: 860, y: 900, w: 380, h: 340, cores: 2 });
  world.addZpcVaultCompound({ id: 'cosmo_vault_tower', name: 'Launch Control Sub-Vault', x: 1840, y: 540, w: 290, h: 280, cores: 1 });

  // Diagonal fallen super-truss girder segments & glassed crater cover
  world.addWall({ id: 'cos_truss_1', x: 420, y: 340, w: 320, h: 42, tier: 4, label: 'Fallen Gantry Truss Alpha' });
  world.addWall({ id: 'cos_truss_2', x: 1120, y: 300, w: 340, h: 42, tier: 4, label: 'Fallen Gantry Truss Beta' });
  world.addWall({ id: 'cos_silo_ring_w', x: 480, y: 960, w: 150, h: 150, tier: 4, label: 'Launch Silo 01 Collar' });
  world.addWall({ id: 'cos_silo_ring_e', x: 1520, y: 1120, w: 150, h: 150, tier: 4, label: 'Launch Silo 02 Collar' });
  world.addWall({ id: 'cos_bunker_wall', x: 1380, y: 1560, w: 220, h: 30, tier: 2, label: 'Crawlerway Blast Deflector' });
  world.addWall({ id: 'cos_glass_berm_1', x: 760, y: 1760, w: 140, h: 26, tier: 1, label: 'Vitrified Glass Berm' });
  world.addWall({ id: 'cos_glass_berm_2', x: 1820, y: 1860, w: 140, h: 26, tier: 1, label: 'Vitrified Glass Berm' });

  world.hazards.push(
    { id: 'cosmo_silica_squall', type: 'SILICA_SQUALL', name: 'Silica Dry-Lightning Squall', x: 0, y: 0, w: world.width, h: world.height, visibilityPx: 450, periodSec: 38, durationSec: 22, cycleTimer: 16, active: false, telegraphing: false },
    { id: 'cosmo_exhaust_alpha', type: 'EXHAUST_TRENCH', name: 'Silo Alpha Flame-Deflector Trench', x: 560, y: 620, w: 660, h: 110, preview: true, active: false, telegraphing: false, telegraphDurationSec: 3.5, durationSec: 8.0, periodSec: 42 },
    { id: 'cosmo_exhaust_omega', type: 'EXHAUST_TRENCH', name: 'Silo Omega Booster Trench', x: 1420, y: 1660, w: 700, h: 110, preview: true, active: false, telegraphing: false, telegraphDurationSec: 3.5, durationSec: 8.0, periodSec: 50 }
  );
  world.addWall({ id: 'cosmo_purge_terminal_alpha', x: 515, y: 655, w: 36, h: 36, tier: 3, hp: 350, linkedHazardId: 'cosmo_exhaust_alpha', label: 'Static Engine Purge Relay' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Gantry Radar Uplink', x: 960, y: 210 },
      { name: 'East Silo Telemetry', x: 2280, y: 680 },
      { name: 'Crawlerway South Beacon', x: 1180, y: 2040 },
      { name: 'West Ignition Relay', x: 340, y: 1320 }
    ],
    bunkers: [{ x: 240, y: 740, ac: 35 }, { x: 2320, y: 1420, ac: 45 }],
    extractions: [
      { name: 'Crawlerway Pad Alpha', x: 2160, y: 2060 },
      { name: 'North Gantry Helipad', x: 1560, y: 200 }
    ],
    cipherVault: { x: 2240, y: 160 },
    bossSpawn: { bossId: 'swarm_valkyrie', name: 'Swarm Valkyrie Carrier', x: 1400, y: 1360, hp: 9500, maxHp: 9500, armorTier: 4, zpcDrop: 2 }
  });
}

function buildCryoShatterBasin(world) {
  world.lanes = [
    { id: 'FROZEN_COOLANT_BASIN', name: 'North Breakable Liquid-N2 Ice Basin', bounds: { x: 200, y: 160, w: 2000, h: 520 } },
    { id: 'QUANTUM_CORE_ATRIUM', name: 'Quantum Core Cleanroom Atrium (<2.6m)', bounds: { x: 980, y: 1080, w: 420, h: 380 } },
    { id: 'THERMAL_EXCHANGE_SOUTH', name: 'Geothermal Sanctuary Exchange Towers', bounds: { x: 200, y: 1620, w: 2000, h: 660 } }
  ];
  world.addZpcVaultCompound({ id: 'helios_vault_atrium', name: 'Quantum Core Atrium ZPC Vault', x: 1000, y: 1100, w: 380, h: 360, cores: 2 });
  world.addZpcVaultCompound({ id: 'helios_vault_cryo', name: 'Sub-Zero Server Sub-Vault', x: 340, y: 1080, w: 280, h: 280, cores: 1 });

  // Cleanroom frosted glass partitions (Tier 1) & Cryo-Manifold Anchor Pillars (Tier 4)
  world.addWall({ id: 'hel_glass_1', x: 760, y: 980, w: 22, h: 220, tier: 1, blocksVision: false, label: 'Frosted Cleanroom Glass' });
  world.addWall({ id: 'hel_glass_2', x: 1620, y: 980, w: 22, h: 220, tier: 1, blocksVision: false, label: 'Frosted Cleanroom Glass' });
  world.addWall({ id: 'hel_ice_wall_w', x: 640, y: 720, w: 180, h: 32, tier: 2, label: 'Structural Ice Bulkhead' });
  world.addWall({ id: 'hel_ice_wall_e', x: 1580, y: 720, w: 180, h: 32, tier: 2, label: 'Structural Ice Bulkhead' });
  world.addWall({ id: 'hel_manifold_w', x: 460, y: 340, w: 120, h: 120, tier: 4, label: 'Nitrogen Intake Manifold' });
  world.addWall({ id: 'hel_manifold_e', x: 1820, y: 340, w: 120, h: 120, tier: 4, label: 'Nitrogen Intake Manifold' });
  world.addWall({ id: 'hel_exchanger_s', x: 1080, y: 1840, w: 240, h: 48, tier: 4, label: 'Geothermal Exchanger Spine' });

  for (let col = 0; col < 3; col++) {
    world.hazards.push({
      id: `helios_ice_tile_${col + 1}`, type: 'ICE_BASIN_TILE', name: `Frozen Coolant Basin Sheet 0${col + 1}`,
      x: 780 + col * 280, y: 260, w: 265, h: 240, hp: 2500, maxHp: 2500, broken: false, preview: true, active: false
    });
  }
  world.hazards.push(
    { id: 'helios_whiteout', type: 'WHITEOUT_CYCLE', name: 'Cryo-Vent Whiteout Blizzard', x: 0, y: 0, w: world.width, h: world.height, visibilityPx: 500, periodSec: 36, durationSec: 24, cycleTimer: 18, active: false, telegraphing: false },
    { id: 'helios_thermal_dome_sw', type: 'THERMAL_DOME', name: 'South-West Geothermal Sanctuary', x: 520, y: 1760, radius: 220, active: true },
    { id: 'helios_thermal_dome_se', type: 'THERMAL_DOME', name: 'East Geothermal Sanctuary', x: 1880, y: 1520, radius: 220, active: true },
    { id: 'helios_cryo_pipe_n', type: 'CRYO_PIPE_BURST', name: 'Pressurized Liquid-N2 Manifold', x: 1200, y: 660, radius: 180, durationSec: 12.0, active: false }
  );
  world.addWall({ id: 'helios_n2_pipe_valve', x: 1182, y: 642, w: 36, h: 36, tier: 3, hp: 350, linkedHazardId: 'helios_cryo_pipe_n', label: 'Pressurized Liquid-N2 Pipe Valve' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Basin North Intake', x: 1200, y: 170 },
      { name: 'Cleanroom East Uplink', x: 2040, y: 1020 },
      { name: 'Thermal Tower South', x: 520, y: 1760 },
      { name: 'Atrium South Node', x: 1200, y: 1620 }
    ],
    bunkers: [{ x: 2060, y: 2040, ac: 40 }, { x: 240, y: 640, ac: 35 }],
    extractions: [
      { name: 'Helios Basin Landing Pad', x: 1200, y: 160 },
      { name: 'Thermal Sanctuary Pad', x: 1880, y: 2120 }
    ],
    cipherVault: { x: 180, y: 160 },
    bossSpawn: { bossId: 'wendigo_pack', name: 'Cloaked Wendigo Pack', x: 1200, y: 620, count: 3, hp: 3200, maxHp: 3200, armorTier: 3, cloaked: true, zpcDrop: 2 }
  });
}

function buildUrbanAlleyMaze(world) {
  world.lanes = [
    { id: 'NEON_MAG_BOULEVARD', name: 'North Neon Mag-Boulevard (Mech Arterial)', bounds: { x: 100, y: 100, w: 2300, h: 420 } },
    { id: 'SMUGGLER_HAB_GRID', name: 'Dense Cyberpunk Hab-Block Alley Maze (CQB)', bounds: { x: 160, y: 560, w: 2180, h: 1200 } },
    { id: 'UNDERMARKET_BAZAAR', name: 'South Black-Market Bazaar & Contraband Yard', bounds: { x: 160, y: 1800, w: 2180, h: 400 } }
  ];
  world.addZpcVaultCompound({ id: 'slums_vault_syndicate', name: 'Black-Market Neon Exchange Vault', x: 1060, y: 940, w: 360, h: 340, cores: 2 });
  world.addZpcVaultCompound({ id: 'slums_vault_smuggler', name: 'Smuggler Alley Stash Vault', x: 340, y: 1480, w: 270, h: 270, cores: 1 });

  // 8 Asymmetric Cyberpunk Hab-Blocks separated by tight CQB alleyways
  const blocks = [
    { x: 320, y: 600, w: 260, h: 190 }, { x: 700, y: 580, w: 240, h: 210 },
    { x: 1540, y: 600, w: 250, h: 190 }, { x: 1920, y: 620, w: 260, h: 220 },
    { x: 360, y: 960, w: 240, h: 260 }, { x: 1560, y: 1020, w: 240, h: 260 },
    { x: 1920, y: 1120, w: 240, h: 240 }, { x: 820, y: 1520, w: 310, h: 180 }
  ];
  blocks.forEach((b, idx) => {
    world.addWall({ id: `slum_hab_${idx + 1}`, x: b.x, y: b.y, w: b.w, h: b.h, tier: 4, label: `Hab-Block 0${idx + 1}` });
  });

  // Destructible bazaar stalls (Tier 1) & Syndicate rolling shutters (Tier 2)
  world.addWall({ id: 'slum_stall_1', x: 640, y: 1100, w: 96, h: 26, tier: 1, label: 'Neon Market Stall' });
  world.addWall({ id: 'slum_stall_2', x: 1380, y: 1560, w: 110, h: 26, tier: 1, label: 'Contraband Crate Stack' });
  world.addWall({ id: 'slum_shutter_w', x: 600, y: 860, w: 100, h: 22, tier: 2, label: 'Hackable Alley Rolling Shutter' });
  world.addWall({ id: 'slum_shutter_e', x: 1790, y: 920, w: 120, h: 22, tier: 2, label: 'Hackable Alley Rolling Shutter' });

  world.hazards.push(
    { id: 'slums_emp_grid_1', type: 'EMP_GRID_SURGE', name: 'West Neon Substation EMP Surge', x: 760, y: 1120, radius: 190, periodSec: 24, durationSec: 7.0, preview: true, active: false },
    { id: 'slums_emp_grid_2', type: 'EMP_GRID_SURGE', name: 'East Alley Transformer Surge', x: 1780, y: 1460, radius: 190, periodSec: 30, durationSec: 7.0, preview: true, active: false }
  );
  world.addWall({ id: 'slums_transformer_node', x: 742, y: 1102, w: 36, h: 36, tier: 3, hp: 400, linkedHazardId: 'slums_emp_grid_1', label: 'High-Voltage Neon Transformer' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Boulevard Holo-Uplink', x: 1240, y: 260 },
      { name: 'West Alley Relay', x: 220, y: 980 },
      { name: 'East Hab-Deck Relay', x: 2280, y: 980 },
      { name: 'Bazaar Central Relay', x: 1580, y: 1940 }
    ],
    bunkers: [{ x: 2220, y: 1720, ac: 45 }, { x: 240, y: 1880, ac: 40 }],
    extractions: [
      { name: 'Neon Boulevard Sky-Pad', x: 1980, y: 210 },
      { name: 'Bazaar Rooftop Extract', x: 1240, y: 2080 }
    ],
    cipherVault: { x: 2180, y: 190 },
    bossSpawn: { bossId: 'nyx_01', name: 'Kestrel "Nyx-01" Cyber-Blade Enforcer', x: 1240, y: 1440, hp: 11500, maxHp: 11500, armorTier: 3, zpcDrop: 2 }
  });
}

function buildTetherTrainCorridor(world) {
  world.lanes = [
    { id: 'COUNTERWEIGHT_HANGAR', name: 'North Counterweight Heavy Hangar', bounds: { x: 100, y: 80, w: 2600, h: 440 } },
    { id: 'MAGLEV_TRANSIT_SPINE', name: 'Central Armored Mag-Lev Transit Spine', bounds: { x: 100, y: 540, w: 2600, h: 240 } },
    { id: 'DOCKING_PROMENADE_LOWG', name: 'South 0.35g Fracture Promenade & Airlocks', bounds: { x: 100, y: 820, w: 2600, h: 1100 } }
  ];
  world.addZpcVaultCompound({ id: 'aegis_vault_prime', name: 'Tether Counterweight ZPC Vault', x: 1210, y: 920, w: 380, h: 350, cores: 2 });
  world.addZpcVaultCompound({ id: 'aegis_vault_dock', name: 'Docking Ring Airlock Sub-Vault', x: 2160, y: 1420, w: 280, h: 270, cores: 1 });

  world.addWall({ id: 'aeg_hangar_p1', x: 520, y: 220, w: 210, h: 52, tier: 4, label: 'Counterweight Gantry Pillar' });
  world.addWall({ id: 'aeg_hangar_p2', x: 2040, y: 220, w: 210, h: 52, tier: 4, label: 'Counterweight Gantry Pillar' });
  world.addWall({ id: 'aeg_track_guard_w', x: 460, y: 810, w: 180, h: 28, tier: 2, label: 'Mag-Track Blast Barrier' });
  world.addWall({ id: 'aeg_track_guard_e', x: 2080, y: 810, w: 180, h: 28, tier: 2, label: 'Mag-Track Blast Barrier' });
  world.addWall({ id: 'aeg_prom_cover_1', x: 860, y: 1260, w: 110, h: 28, tier: 1, label: 'Promenade Cargo Pod' });
  world.addWall({ id: 'aeg_prom_cover_2', x: 1820, y: 1260, w: 110, h: 28, tier: 1, label: 'Promenade Cargo Pod' });

  world.hazards.push(
    { id: 'aegis_lowg_west', type: 'LOW_G_DOME', name: 'Docking Ring 0.35g Fracture Dome West', x: 760, y: 1460, radius: 290, gravity: 0.35, speedMultiplier: 1.28, jumpJetBoost: 1.75, active: true },
    { id: 'aegis_lowg_east', type: 'LOW_G_DOME', name: 'Promenade 0.35g Fracture Dome East', x: 1960, y: 1380, radius: 270, gravity: 0.35, speedMultiplier: 1.28, jumpJetBoost: 1.75, active: true },
    { id: 'aegis_airlock_south', type: 'DECOMPRESSION_AIRLOCK', name: 'South Observation Hull Viewport', x: 1400, y: 1760, breachX: 1400, breachY: 1940, radius: 320, pullSpeedPx: 185, durationSec: 4.0, active: false, sealed: false },
    { id: 'aegis_maglev_train', type: 'MAGLEV_TRAIN', name: 'Armored Mag-Lev Zero-Train (3 Cars)', x: 340, y: 600, w: 420, h: 74, vx: 120, hp: 15000, maxHp: 15000, armorTier: 4, cars: 3, couplersIntact: 2, active: true, destroyed: false }
  );
  world.addWall({ id: 'aegis_viewport_glass_south', x: 1330, y: 1930, w: 140, h: 24, tier: 3, hp: 800, blocksVision: false, linkedHazardId: 'aegis_airlock_south', label: 'Reinforced Orbital Viewport Glass' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Hangar North Tether', x: 1400, y: 240 },
      { name: 'West Rail Switch', x: 320, y: 1080 },
      { name: 'East Rail Switch', x: 2480, y: 1080 },
      { name: 'Promenade Gravity Relay', x: 1400, y: 1540 }
    ],
    bunkers: [{ x: 260, y: 1620, ac: 40 }, { x: 2520, y: 340, ac: 40 }],
    extractions: [
      { name: 'Counterweight Dock Pad', x: 1400, y: 170 },
      { name: 'South Tether Tether-Pad', x: 640, y: 1790 }
    ],
    cipherVault: { x: 2420, y: 1720 },
    bossSpawn: { bossId: 'maglev_zero_train', name: 'Armored Mag-Lev Zero-Train', x: 420, y: 620, hp: 15000, maxHp: 15000, armorTier: 4, zpcDrop: 2 }
  });
}

function buildTwinBridgeCitadel(world) {
  world.lanes = [
    { id: 'WEST_STAGING_DECK', name: 'West Orbital Staging Deck', bounds: { x: 80, y: 100, w: 860, h: 2100 } },
    { id: 'TWIN_VOID_BRIDGES', name: 'Twin Armored Suspension Choke-Bridges', bounds: { x: 960, y: 100, w: 780, h: 2100 } },
    { id: 'EAST_COMMAND_BASTION', name: 'East Syndicate Command Bastion', bounds: { x: 1760, y: 100, w: 860, h: 2100 } }
  ];
  world.addZpcVaultCompound({ id: 'citadel_vault_spire', name: 'Central Sky-Spire Bridge Vault', x: 1170, y: 970, w: 360, h: 360, cores: 2 });
  world.addZpcVaultCompound({ id: 'citadel_vault_bastion', name: 'Bastion Command Vault', x: 2040, y: 1520, w: 280, h: 280, cores: 1 });

  // Void chasm walls carving two dramatic suspension bridge crossings (North Heavy Bridge & South Catwalk)
  world.addWall({ id: 'cit_chasm_n', x: 1040, y: 0, w: 120, h: 320, tier: 4, label: 'Void Chasm Abyss Rail' });
  world.addWall({ id: 'cit_chasm_mid_w', x: 1020, y: 640, w: 120, h: 300, tier: 4, label: 'Void Chasm Pier' });
  world.addWall({ id: 'cit_chasm_mid_e', x: 1560, y: 640, w: 120, h: 300, tier: 4, label: 'Void Chasm Pier' });
  world.addWall({ id: 'cit_chasm_s', x: 1040, y: 1420, w: 120, h: 320, tier: 4, label: 'Void Chasm Pier' });
  world.addWall({ id: 'cit_bridge_barricade_n', x: 1280, y: 440, w: 34, h: 150, tier: 2, label: 'North Bridge Blast Gate' });
  world.addWall({ id: 'cit_bridge_barricade_s', x: 1280, y: 1840, w: 34, h: 150, tier: 2, label: 'South Bridge Blast Gate' });
  world.addWall({ id: 'cit_bastion_cov1', x: 1960, y: 680, w: 130, h: 30, tier: 1, label: 'Bastion Sandbag Cover' });
  world.addWall({ id: 'cit_bastion_cov2', x: 640, y: 1240, w: 130, h: 30, tier: 1, label: 'Staging Deck Crates' });

  world.hazards.push(
    { id: 'citadel_flak_n', type: 'CITADEL_TURRET_SWEEP', name: 'North Bridge AA Flak Laser', originX: 1350, originY: 480, angle: 0, baseAngularSpeed: 0.48, lengthPx: 340, beamWidthPx: 22, active: true },
    { id: 'citadel_flak_s', type: 'CITADEL_TURRET_SWEEP', name: 'Bastion Defense Laser', originX: 2120, originY: 1120, angle: 1.5, baseAngularSpeed: -0.42, lengthPx: 340, beamWidthPx: 22, active: true }
  );
  world.addWall({ id: 'citadel_aa_control', x: 1860, y: 460, w: 40, h: 40, tier: 3, hp: 650, label: 'Citadel AA Targeting Node' });

  configureStageObjectives(world, {
    relays: [
      { name: 'West Staging Relay', x: 480, y: 520 },
      { name: 'North Bridge Relay', x: 1350, y: 240 },
      { name: 'East Bastion Relay', x: 2260, y: 660 },
      { name: 'South Catwalk Relay', x: 1350, y: 2040 }
    ],
    bunkers: [{ x: 340, y: 1580, ac: 40 }, { x: 2380, y: 1140, ac: 45 }],
    extractions: [
      { name: 'Citadel Command Sky-Pad', x: 2320, y: 260 },
      { name: 'West Staging Drop-Pad', x: 360, y: 2040 }
    ],
    cipherVault: { x: 2340, y: 1960 },
    bossSpawn: { bossId: 'sovereign_gunship', name: 'Commander Vane\'s Twin-Rail Gunship "Sovereign"', x: 2020, y: 1080, hp: 13500, maxHp: 13500, armorTier: 4, zpcDrop: 2 }
  });
}

function buildZeroGDerelictHulls(world) {
  world.lanes = [
    { id: 'DERELICT_BOW_WEST', name: 'Shattered Dreadnought Bow (0.25g Drift)', bounds: { x: 120, y: 160, w: 860, h: 2080 } },
    { id: 'REACTOR_SPINE_CENTER', name: 'Breached Capital-Ship Bridge Vault (<2.6m)', bounds: { x: 1180, y: 980, w: 400, h: 380 } },
    { id: 'STERN_SCRAPYARD_EAST', name: 'Zero-G Stern Graveyard & Warp Leaks', bounds: { x: 1840, y: 160, w: 840, h: 2080 } }
  ];
  world.addZpcVaultCompound({ id: 'shipyard_vault_bridge', name: 'Dreadnought Command Bridge ZPC Vault', x: 1200, y: 1000, w: 380, h: 360, cores: 2 });
  world.addZpcVaultCompound({ id: 'shipyard_vault_armory', name: 'Stern Torpedo Room Sub-Vault', x: 2120, y: 420, w: 280, h: 270, cores: 1 });

  // Three staggered derelict capital-ship hull plates
  world.addWall({ id: 'ship_hull_1', x: 420, y: 420, w: 340, h: 64, tier: 4, label: 'Dreadnought Bow Armor Plate' });
  world.addWall({ id: 'ship_hull_2', x: 540, y: 1460, w: 340, h: 64, tier: 4, label: 'Fractured Keel Bulkhead' });
  world.addWall({ id: 'ship_hull_3', x: 1880, y: 1320, w: 340, h: 64, tier: 4, label: 'Stern Engine Cowling' });
  world.addWall({ id: 'ship_rib_1', x: 860, y: 820, w: 36, h: 240, tier: 2, label: 'Breachable Hull Rib' });
  world.addWall({ id: 'ship_rib_2', x: 1840, y: 780, w: 36, h: 240, tier: 2, label: 'Breachable Hull Rib' });
  world.addWall({ id: 'ship_debris_1', x: 1020, y: 1640, w: 120, h: 30, tier: 1, label: 'Floating Armor Scrap' });
  world.addWall({ id: 'ship_debris_2', x: 1620, y: 580, w: 120, h: 30, tier: 1, label: 'Floating Armor Scrap' });

  world.hazards.push(
    { id: 'ship_lowg_1', type: 'LOW_G_DOME', name: 'Bow 0.25g Drift Field', x: 640, y: 980, radius: 340, gravity: 0.25, speedMultiplier: 1.32, active: true },
    { id: 'ship_lowg_2', type: 'LOW_G_DOME', name: 'Stern 0.25g Drift Field', x: 2140, y: 1580, radius: 340, gravity: 0.25, speedMultiplier: 1.32, active: true },
    { id: 'ship_warp_leak', type: 'PLASMA_LEAK_ZONE', name: 'Ruptured Warp-Core Radiation Leak', x: 1400, y: 560, radius: 170, periodic: true, periodSec: 22, durationSec: 8.0, preview: true, active: false },
    { id: 'ship_airlock', type: 'DECOMPRESSION_AIRLOCK', name: 'Dreadnought Cargo Airlock', x: 1400, y: 2060, breachX: 1400, breachY: 2340, radius: 300, pullSpeedPx: 190, durationSec: 4.0, active: false, sealed: false }
  );
  world.addWall({ id: 'ship_airlock_glass', x: 1330, y: 2320, w: 140, h: 24, tier: 3, hp: 700, linkedHazardId: 'ship_airlock', label: 'Fractured Cargo Bay Seal' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Bow Beacon Alpha', x: 340, y: 300 },
      { name: 'Stern Beacon Bravo', x: 2460, y: 920 },
      { name: 'Keel Beacon Charlie', x: 520, y: 1960 },
      { name: 'Mid-Ship Transponder', x: 1400, y: 1620 }
    ],
    bunkers: [{ x: 280, y: 1180, ac: 40 }, { x: 2520, y: 1920, ac: 45 }],
    extractions: [
      { name: 'Bow Salvage Tether', x: 1400, y: 220 },
      { name: 'Stern Evac Dock', x: 2380, y: 2140 }
    ],
    cipherVault: { x: 180, y: 180 },
    bossSpawn: { bossId: 'void_reaper', name: 'Void-Reaper Derelict Salvage Leviathan', x: 1960, y: 1080, hp: 14500, maxHp: 14500, armorTier: 4, zpcDrop: 2 }
  });
}

function buildVolcanicCalderaRing(world) {
  world.lanes = [
    { id: 'OUTER_BASALT_RING', name: 'Outer Caldera Basalt Highway', bounds: { x: 100, y: 100, w: 2300, h: 2300 } },
    { id: 'TWIN_SUBCRUST_VAULTS', name: 'Twin Flank <2.6m Sub-Crust ZPC Vaults', bounds: { x: 460, y: 1060, w: 1580, h: 380 } },
    { id: 'CENTRAL_FUSION_TORUS', name: 'Exposed Central Fusion-Magma Pit', bounds: { x: 1040, y: 1040, w: 420, h: 420 } }
  ];
  // Twin flanking ZPC Vaults around the central exposed Magma Caldera!
  world.addZpcVaultCompound({ id: 'abyss_vault_west', name: 'West Sub-Crust ZPC Vault', x: 460, y: 1070, w: 320, h: 340, cores: 2 });
  world.addZpcVaultCompound({ id: 'abyss_vault_east', name: 'East Sub-Crust ZPC Vault', x: 1720, y: 1070, w: 320, h: 340, cores: 2 });

  // Concentric caldera cooling shield walls radiating around the central magma core
  world.addWall({ id: 'aby_shield_n', x: 1060, y: 740, w: 380, h: 44, tier: 4, label: 'North Torus Heat Shield' });
  world.addWall({ id: 'aby_shield_s', x: 1060, y: 1720, w: 380, h: 44, tier: 4, label: 'South Torus Heat Shield' });
  world.addWall({ id: 'aby_spoke_nw', x: 660, y: 560, w: 180, h: 36, tier: 2, label: 'Basalt Blast Wall NW' });
  world.addWall({ id: 'aby_spoke_ne', x: 1660, y: 560, w: 180, h: 36, tier: 2, label: 'Basalt Blast Wall NE' });
  world.addWall({ id: 'aby_spoke_sw', x: 660, y: 1920, w: 180, h: 36, tier: 2, label: 'Basalt Blast Wall SW' });
  world.addWall({ id: 'aby_spoke_se', x: 1660, y: 1920, w: 180, h: 36, tier: 2, label: 'Basalt Blast Wall SE' });
  world.addWall({ id: 'aby_crate_1', x: 1180, y: 420, w: 140, h: 28, tier: 1, label: 'Thermal Cooling Crates' });
  world.addWall({ id: 'aby_crate_2', x: 1180, y: 2040, w: 140, h: 28, tier: 1, label: 'Thermal Cooling Crates' });

  world.hazards.push(
    { id: 'abyss_central_caldera', type: 'MAGMA_ERUPTION', name: 'Central Fusion-Magma Torus', x: 1250, y: 1250, radius: 220, periodic: false, preview: true, active: true },
    { id: 'abyss_geyser_n', type: 'MAGMA_ERUPTION', name: 'North Plasma Vent Geyser', x: 1250, y: 600, radius: 145, periodic: true, periodSec: 20, durationSec: 7.0, preview: true, active: false },
    { id: 'abyss_geyser_s', type: 'MAGMA_ERUPTION', name: 'South Plasma Vent Geyser', x: 1250, y: 1900, radius: 145, periodic: true, periodSec: 24, durationSec: 7.0, preview: true, active: false }
  );
  world.addWall({ id: 'abyss_vent_valve', x: 1230, y: 810, w: 40, h: 40, tier: 3, hp: 450, linkedHazardId: 'abyss_geyser_n', label: 'Geothermal Pressure Valve' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Caldera Rim North', x: 1250, y: 240 },
      { name: 'Caldera Rim South', x: 1250, y: 2260 },
      { name: 'Caldera Rim West', x: 240, y: 1250 },
      { name: 'Caldera Rim East', x: 2260, y: 1250 }
    ],
    bunkers: [{ x: 340, y: 420, ac: 40 }, { x: 2160, y: 2080, ac: 45 }],
    extractions: [
      { name: 'North Caldera Helipad', x: 1250, y: 170 },
      { name: 'South Caldera Helipad', x: 1250, y: 2330 }
    ],
    cipherVault: { x: 2120, y: 200 },
    bossSpawn: { bossId: 'vulcan_xii', name: 'Vulcan-XII Molten Core Colossus', x: 1250, y: 920, hp: 16500, maxHp: 16500, armorTier: 5, zpcDrop: 2 }
  });
}

function buildLabyrinthCatacombs(world) {
  world.lanes = [
    { id: 'OUTER_GLACIAL_RING', name: 'Outer Sub-Glacial Access Ring', bounds: { x: 80, y: 80, w: 2240, h: 2240 } },
    { id: 'ECHO_TUNNEL_MAZE', name: 'Acoustic Echo Labyrinth (Breachable Ice Shortcuts)', bounds: { x: 380, y: 380, w: 1640, h: 1640 } },
    { id: 'DEEP_NEURAL_ARCHIVE', name: 'Deep Neural Archive <2.6m Vault', bounds: { x: 1010, y: 1010, w: 380, h: 380 } }
  ];
  world.addZpcVaultCompound({ id: 'catacombs_vault_archive', name: 'Deep Neural Archive ZPC Vault', x: 1010, y: 1010, w: 380, h: 380, cores: 2 });
  world.addZpcVaultCompound({ id: 'catacombs_vault_crypt', name: 'Cryo-Crypt Sub-Vault', x: 1760, y: 360, w: 280, h: 270, cores: 1 });

  // Concentric labyrinth corridors with Tier-2 destructible ice-crystal shortcut walls!
  world.addWall({ id: 'cat_ring_nw_h', x: 460, y: 540, w: 480, h: 34, tier: 4, label: 'Glacial Catacomb Wall' });
  world.addWall({ id: 'cat_ring_ne_h', x: 1460, y: 540, w: 260, h: 34, tier: 4, label: 'Glacial Catacomb Wall' });
  world.addWall({ id: 'cat_ring_sw_h', x: 460, y: 1820, w: 480, h: 34, tier: 4, label: 'Glacial Catacomb Wall' });
  world.addWall({ id: 'cat_ring_se_h', x: 1460, y: 1820, w: 480, h: 34, tier: 4, label: 'Glacial Catacomb Wall' });
  world.addWall({ id: 'cat_ring_w_v', x: 540, y: 740, w: 34, h: 420, tier: 4, label: 'Glacial Catacomb Wall' });
  world.addWall({ id: 'cat_ring_e_v', x: 1820, y: 1240, w: 34, h: 420, tier: 4, label: 'Glacial Catacomb Wall' });

  // Breachable Ice-Crystal Shortcut Walls (Tier 2) & Server Cryo-Racks (Tier 1)
  world.addWall({ id: 'cat_ice_short_1', x: 940, y: 540, w: 200, h: 30, tier: 2, hp: 700, label: 'Breachable Ice-Crystal Wall' });
  world.addWall({ id: 'cat_ice_short_2', x: 540, y: 1160, w: 30, h: 240, tier: 2, hp: 700, label: 'Breachable Ice-Crystal Wall' });
  world.addWall({ id: 'cat_ice_short_3', x: 1820, y: 840, w: 30, h: 240, tier: 2, hp: 700, label: 'Breachable Ice-Crystal Wall' });
  world.addWall({ id: 'cat_rack_1', x: 760, y: 1160, w: 90, h: 28, tier: 1, label: 'Frozen Data Monolith' });
  world.addWall({ id: 'cat_rack_2', x: 1540, y: 1160, w: 90, h: 28, tier: 1, label: 'Frozen Data Monolith' });

  world.hazards.push(
    { id: 'cat_stasis_nw', type: 'STASIS_PULSE_NODE', name: 'Sub-Zero Stasis Obelisk NW', x: 780, y: 800, radius: 180, periodSec: 22, preview: true, active: false },
    { id: 'cat_stasis_se', type: 'STASIS_PULSE_NODE', name: 'Sub-Zero Stasis Obelisk SE', x: 1620, y: 1580, radius: 180, periodSec: 26, preview: true, active: false },
    { id: 'cat_ice_trap', type: 'ICE_BASIN_TILE', name: 'Catacomb Thin-Ice Chasm', x: 1080, y: 1540, w: 240, h: 180, hp: 2000, maxHp: 2000, broken: false, preview: true, active: false }
  );
  world.addWall({ id: 'cat_obelisk_core', x: 762, y: 782, w: 36, h: 36, tier: 3, hp: 500, linkedHazardId: 'cat_stasis_nw', label: 'Cryo-Stasis Capacitor' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Catacomb North Node', x: 1200, y: 260 },
      { name: 'Echo Tunnel West', x: 280, y: 1200 },
      { name: 'Echo Tunnel East', x: 2120, y: 1200 },
      { name: 'South Crypt Uplink', x: 1200, y: 2120 }
    ],
    bunkers: [{ x: 340, y: 1980, ac: 45 }, { x: 2080, y: 1980, ac: 45 }],
    extractions: [
      { name: 'Glacial Shaft North', x: 1200, y: 170 },
      { name: 'Glacial Shaft South', x: 1200, y: 2230 }
    ],
    cipherVault: { x: 220, y: 200 },
    bossSpawn: { bossId: 'oracle_frost', name: 'Oracle-Frost Neural Hive Matriarch', x: 1200, y: 720, hp: 15500, maxHp: 15500, armorTier: 4, zpcDrop: 2 }
  });
}

function buildVerticalElevatorSpire(world) {
  world.lanes = [
    { id: 'BASE_HANGAR_SOUTH', name: 'South Base Hangar Plaza', bounds: { x: 120, y: 1900, w: 1960, h: 800 } },
    { id: 'MID_ASCENSION_RING', name: 'Mid Ascension Mag-Platform Ring', bounds: { x: 120, y: 980, w: 1960, h: 880 } },
    { id: 'APEX_CROWN_NORTH', name: 'North Apex Crown <2.6m ZPC Vault', bounds: { x: 120, y: 120, w: 1960, h: 820 } }
  ];
  world.addZpcVaultCompound({ id: 'spire_vault_crown', name: 'Apex Crown ZPC Vault', x: 910, y: 380, w: 380, h: 350, cores: 2 });
  world.addZpcVaultCompound({ id: 'spire_vault_mid', name: 'Mid-Ring Telemetry Vault', x: 340, y: 1280, w: 290, h: 280, cores: 1 });

  // Horizontal choke dividers separating the 3 vertical ascent tiers
  world.addWall({ id: 'spi_tier1_w', x: 160, y: 1860, w: 680, h: 42, tier: 4, label: 'Lower Ascension Blast Wall' });
  world.addWall({ id: 'spi_tier1_e', x: 1360, y: 1860, w: 680, h: 42, tier: 4, label: 'Lower Ascension Blast Wall' });
  world.addWall({ id: 'spi_tier1_gate', x: 920, y: 1860, w: 360, h: 28, tier: 2, label: 'Lower Choke Security Gate' });

  world.addWall({ id: 'spi_tier2_w', x: 160, y: 940, w: 640, h: 42, tier: 4, label: 'Upper Ascension Blast Wall' });
  world.addWall({ id: 'spi_tier2_e', x: 1400, y: 940, w: 640, h: 42, tier: 4, label: 'Upper Ascension Blast Wall' });
  world.addWall({ id: 'spi_tier2_gate', x: 920, y: 940, w: 360, h: 28, tier: 2, label: 'Upper Crown Bulkhead' });

  world.addWall({ id: 'spi_cover_1', x: 1020, y: 1420, w: 160, h: 28, tier: 1, label: 'Mag-Lift Guardrail' });
  world.addWall({ id: 'spi_cover_2', x: 1460, y: 1320, w: 130, h: 28, tier: 1, label: 'Sniper Gantry Cover' });

  world.hazards.push(
    { id: 'spire_ion_beam_mid', type: 'ION_RING_SWEEP', name: 'Mid-Spire Ion Harvester Beam', originX: 1100, originY: 1400, angle: 0, baseAngularSpeed: 0.52, lengthPx: 420, beamWidthPx: 24, active: true },
    { id: 'spire_lowg_shaft', type: 'LOW_G_DOME', name: 'Ascension Thruster 0.45g Shaft', x: 1100, y: 1400, radius: 280, gravity: 0.45, speedMultiplier: 1.25, active: true }
  );
  world.addWall({ id: 'spire_ion_regulator', x: 1640, y: 1380, w: 40, h: 40, tier: 3, hp: 600, label: 'Ion Ring Regulator Node' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Base Hangar Uplink', x: 1100, y: 2240 },
      { name: 'West Thruster Uplink', x: 260, y: 1580 },
      { name: 'East Gantry Uplink', x: 1880, y: 1400 },
      { name: 'Apex Crown Uplink', x: 1100, y: 820 }
    ],
    bunkers: [{ x: 1860, y: 2260, ac: 45 }, { x: 280, y: 460, ac: 45 }],
    extractions: [
      { name: 'Apex Crown Orbital Pad', x: 1100, y: 170 },
      { name: 'Base Hangar Evac Pad', x: 1100, y: 2600 }
    ],
    cipherVault: { x: 1840, y: 180 },
    playerSpawn: [{ x: 460, y: 2560 }, { x: 505, y: 2560 }, { x: 460, y: 2605 }, { x: 505, y: 2605 }],
    bossSpawn: { bossId: 'seraph_04', name: 'Seraph-04 High-Altitude Rail Warden', x: 1100, y: 1140, hp: 16000, maxHp: 16000, armorTier: 4, zpcDrop: 2 }
  });
}

function buildHeistTreasuryFortress(world) {
  world.lanes = [
    { id: 'OUTER_COURTYARD_PERIMETER', name: 'Outer Armored Courtyard Perimeter', bounds: { x: 80, y: 80, w: 2440, h: 2440 } },
    { id: 'LASER_SECURITY_RING', name: 'Mid Security Laser Ring & 3 Encrypted AC Bunkers', bounds: { x: 480, y: 480, w: 1640, h: 1640 } },
    { id: 'BULLION_CITADEL_CORE', name: 'Central Triple-Locked Bullion Treasury (<2.6m, 4 ZPCs!)', bounds: { x: 1060, y: 1060, w: 480, h: 480 } }
  ];
  // Massive Central Bullion Treasury holding 3 ZPCs + North-West VIP Vault holding 1 ZPC = 4 ZPCs!
  world.addZpcVaultCompound({ id: 'treasury_vault_bullion', name: 'Central Syndicate Bullion Treasury', x: 1090, y: 1090, w: 420, h: 420, cores: 3, breachDurationSec: 8.0 });
  world.addZpcVaultCompound({ id: 'treasury_vault_reserve', name: 'Reserve Bearer-Bond Vault', x: 460, y: 460, w: 280, h: 270, cores: 1 });

  // Concentric fortress perimeter walls with 4 breachable blast gates
  world.addWall({ id: 'tre_wall_n_l', x: 740, y: 760, w: 380, h: 36, tier: 4, label: 'Treasury Bastion Wall' });
  world.addWall({ id: 'tre_wall_n_r', x: 1480, y: 760, w: 380, h: 36, tier: 4, label: 'Treasury Bastion Wall' });
  world.addWall({ id: 'tre_wall_s_l', x: 740, y: 1804, w: 380, h: 36, tier: 4, label: 'Treasury Bastion Wall' });
  world.addWall({ id: 'tre_wall_s_r', x: 1480, y: 1804, w: 380, h: 36, tier: 4, label: 'Treasury Bastion Wall' });
  world.addWall({ id: 'tre_gate_n', x: 1120, y: 760, w: 360, h: 26, tier: 2, hp: 950, label: 'North Bullion Lockdown Gate' });
  world.addWall({ id: 'tre_gate_s', x: 1120, y: 1804, w: 360, h: 26, tier: 2, hp: 950, label: 'South Bullion Lockdown Gate' });
  world.addWall({ id: 'tre_cov_1', x: 860, y: 1260, w: 30, h: 140, tier: 1, label: 'Gold-Bullion Pallet' });
  world.addWall({ id: 'tre_cov_2', x: 1710, y: 1260, w: 30, h: 140, tier: 1, label: 'Gold-Bullion Pallet' });

  world.hazards.push(
    { id: 'tre_laser_w', type: 'SECURITY_LASER_GRID', name: 'West Vault Laser Curtain', x: 760, y: 980, w: 28, h: 640, togglePeriodSec: 10, preview: true, active: true },
    { id: 'tre_laser_e', type: 'SECURITY_LASER_GRID', name: 'East Vault Laser Curtain', x: 1812, y: 980, w: 28, h: 640, togglePeriodSec: 10, preview: true, active: false }
  );
  world.addWall({ id: 'tre_laser_breaker', x: 720, y: 930, w: 38, h: 38, tier: 3, hp: 500, linkedHazardId: 'tre_laser_w', label: 'Security Laser Breaker Box' });

  configureStageObjectives(world, {
    relays: [
      { name: 'Treasury North Security', x: 1300, y: 320, grant: 200 },
      { name: 'Treasury West Security', x: 320, y: 1300, grant: 200 },
      { name: 'Treasury East Security', x: 2280, y: 1300, grant: 200 },
      { name: 'Treasury South Security', x: 1300, y: 2280, grant: 200 }
    ],
    // High-stakes heist stage features THREE 50-AC Encrypted Bunkers!
    bunkers: [
      { x: 1980, y: 520, ac: 50, medals: 4, scrap: 260 },
      { x: 520, y: 2020, ac: 50, medals: 4, scrap: 260 },
      { x: 2080, y: 2020, ac: 50, medals: 4, scrap: 260 }
    ],
    extractions: [
      { name: 'High-Stakes Omega Helipad', x: 1300, y: 190 },
      { name: 'South Escape Tunnel Pad', x: 1300, y: 2410 }
    ],
    cipherVault: { x: 2240, y: 200 },
    bossSpawn: { bossId: 'midas_prime', name: 'Gilded Juggernaut "Midas-Prime"', x: 1300, y: 940, hp: 18000, maxHp: 18000, armorTier: 5, zpcDrop: 3 }
  });
}

function buildZeroCoreRaidStage(world) {
  const W = world.width;
  const H = world.height;

  world.lanes = [
    { id: 'ENCOUNTER_1_KESSLER_GAUNTLET', name: 'Encounter 1: The Kessler Gauntlet (West Causeway)', bounds: { x: 60, y: 120, w: 940, h: H - 240 } },
    { id: 'ENCOUNTER_2_TWIN_CONDUITS', name: 'Encounter 2: Twin Conduit Synchronization (Mid Hull Split)', bounds: { x: 1000, y: 120, w: 960, h: H - 240 } },
    { id: 'ENCOUNTER_3_SINGULARITY_CHAMBER', name: 'Encounter 3: Spherical Singularity Chamber -- ARCHON-ZERO', bounds: { x: 1960, y: 120, w: 980, h: H - 240 } }
  ];

  const monolith1 = world.addWall({ id: 'zc_monolith_1', x: 360, y: 680, w: 90, h: 180, tier: 4, label: 'Orbital Shield Monolith 01' });
  const monolith2 = world.addWall({ id: 'zc_monolith_2', x: 640, y: 1420, w: 90, h: 180, tier: 4, label: 'Orbital Shield Monolith 02' });
  world.addWall({ id: 'zc_e1_cover_a', x: 480, y: 1140, w: 90, h: 28, tier: 1, label: 'Causeway Blast Barrier' });
  world.addWall({ id: 'zc_e1_cover_b', x: 760, y: 980, w: 90, h: 28, tier: 1, label: 'Causeway Blast Barrier' });

  const pylonCoords = [
    { id: 'zc_pylon_1', x: 840, y: 420, label: 'Phase-Shield Pylon Alpha' },
    { id: 'zc_pylon_2', x: 860, y: 1180, label: 'Phase-Shield Pylon Beta' },
    { id: 'zc_pylon_3', x: 840, y: 1920, label: 'Phase-Shield Pylon Gamma' }
  ];
  for (const p of pylonCoords) {
    world.addWall({ id: p.id, x: p.x, y: p.y, w: 48, h: 48, tier: 3, hp: 950, linkedHazardId: `${p.id}_node`, label: p.label });
    world.hazards.push({ id: `${p.id}_node`, type: 'RAID_SHIELD_PYLON', name: p.label, x: p.x + 24, y: p.y + 24, wallId: p.id, active: true, destroyed: false });
  }

  world.addWall({ id: 'zc_gate_e1_top', x: 980, y: 0, w: 36, h: 980, tier: 4, label: 'Singularity Bulkhead Wall' });
  world.addWall({ id: 'zc_gate_e1', x: 980, y: 980, w: 36, h: 440, tier: 2, hp: 2400, label: 'Singularity Bulkhead Gate' });
  world.addWall({ id: 'zc_gate_e1_bot', x: 980, y: 1420, w: 36, h: 980, tier: 4, label: 'Singularity Bulkhead Wall' });

  world.addZpcVaultCompound({ id: 'zc_vault_conduit_core', name: 'Interior Reactor Coolant Conduit (<2.4m)', x: 1290, y: 440, w: 380, h: 360, cores: 3, breachDurationSec: 5.5 });

  world.hazards.push(
    {
      id: 'zc_kessler_debris', type: 'KESSLER_DEBRIS_SHOWER', name: 'Kessler Orbital Debris Bombardment',
      periodSec: 22, timer: 10, active: false, telegraphing: false,
      safeShadowZones: [
        { x: monolith1.x - 130, y: monolith1.y - 30, w: 240, h: 240 },
        { x: monolith2.x - 130, y: monolith2.y - 30, w: 240, h: 240 }
      ]
    },
    { id: 'zc_exterior_lowg_deck', type: 'LOW_G_DOME', name: 'Exterior Magnetized 0.35g Hull Deck', x: 1480, y: 1760, radius: 360, gravity: 0.35, speedMultiplier: 1.25, active: true }
  );

  const syncPairs = [
    { id: 'zc_sync_1', name: 'Harmonic Conduit Node 01', ax: 1220, ay: 620, bx: 1220, by: 1680 },
    { id: 'zc_sync_2', name: 'Harmonic Conduit Node 02', ax: 1480, ay: 620, bx: 1480, by: 1840 },
    { id: 'zc_sync_3', name: 'Harmonic Conduit Node 03', ax: 1740, ay: 620, bx: 1740, by: 1680 }
  ];
  for (const sp of syncPairs) {
    world.hazards.push({
      id: sp.id, type: 'TWIN_CONDUIT_SYNC', name: sp.name, x: sp.ax, y: sp.ay, radius: 90,
      padAlpha: { x: sp.ax, y: sp.ay, label: 'Interior CQB Terminal', occupied: false },
      padBravo: { x: sp.bx, y: sp.by, label: 'Exterior 0.35g Hull Pad', occupied: false },
      padRadius: 90, syncProgress: 0, syncDurationSec: 3.5, completed: false, synced: false, preview: true, active: true
    });
  }

  world.addWall({ id: 'zc_gate_e2_top', x: 1940, y: 0, w: 36, h: 960, tier: 4, label: 'Singularity Chamber Bulkhead' });
  world.addWall({ id: 'zc_gate_e2', x: 1940, y: 960, w: 36, h: 480, tier: 2, hp: 2600, label: 'Singularity Chamber Seal' });
  world.addWall({ id: 'zc_gate_e2_bot', x: 1940, y: 1440, w: 36, h: 960, tier: 4, label: 'Singularity Chamber Bulkhead' });

  const archonPylons = [
    { id: 'zc_archon_pod_1', x: 2220, y: 740, label: 'Archon Cryo-Coolant Shield Pylon NW' },
    { id: 'zc_archon_pod_2', x: 2720, y: 740, label: 'Archon Cryo-Coolant Shield Pylon NE' },
    { id: 'zc_archon_pod_3', x: 2220, y: 1620, label: 'Archon Cryo-Coolant Shield Pylon SW' },
    { id: 'zc_archon_pod_4', x: 2720, y: 1620, label: 'Archon Cryo-Coolant Shield Pylon SE' }
  ];
  for (const pod of archonPylons) {
    world.addWall({ id: pod.id, x: pod.x, y: pod.y, w: 44, h: 44, tier: 3, hp: 750, linkedHazardId: `${pod.id}_hazard`, label: pod.label });
    world.hazards.push({ id: `${pod.id}_hazard`, type: 'RAID_CRYO_POD', name: pod.label, x: pod.x + 22, y: pod.y + 22, wallId: pod.id, active: true, destroyed: false });
  }

  world.addWall({ id: 'zc_boss_trench_n', x: 2410, y: 860, w: 140, h: 26, tier: 1, label: 'Hydraulic Trench Shield' });
  world.addWall({ id: 'zc_boss_trench_s', x: 2410, y: 1510, w: 140, h: 26, tier: 1, label: 'Hydraulic Trench Shield' });

  world.hazards.push(
    { id: 'zc_archon_laser_a', type: 'ARCHON_LASER_SWEEP', name: 'Archon Singularity Cutter Alpha', originX: 2480, originY: 1200, angle: 0, baseAngularSpeed: 0.55, lengthPx: 460, beamWidthPx: 26, active: false },
    { id: 'zc_archon_laser_b', type: 'ARCHON_LASER_SWEEP', name: 'Archon Singularity Cutter Beta', originX: 2480, originY: 1200, angle: Math.PI, baseAngularSpeed: 0.55, lengthPx: 460, beamWidthPx: 26, active: false }
  );

  const archonSpawn = { bossId: 'archon_zero', id: 'archon_zero', name: 'ARCHON-ZERO', x: 2480, y: 1200, hp: 46000, maxHp: 46000, raid8pHp: 85000, armorTier: 5, phases: 3, zpcDrop: 4 };

  configureStageObjectives(world, {
    relays: [
      { name: 'Causeway Overwatch Uplink', x: 520, y: 1200, ownerTeam: 'PLAYER', grant: 250, passive: 3.5 },
      { name: 'Conduit Recharge Gantry', x: 1480, y: 1200, grant: 300, passive: 4.0 },
      { name: 'Singularity Chamber Capacitor', x: 2120, y: 1200, grant: 350, passive: 4.5 }
    ],
    bunkers: [{ name: 'Zero-Core Sovereign Blackbox Vault', x: 1480, y: 240, ac: 50, medals: 6, scrap: 320 }],
    extractions: [{ name: 'Orbital Launch Tube Dropship Bay', x: 240, y: 1200, radius: 145, holdSec: 12, fastHoldSec: 8 }],
    cipherVault: { x: 1080, y: 2040 },
    contrabandZones: [
      { id: 'zc_drop_1', x: 580, y: 1200, label: 'Gauntlet Contraband Pod' },
      { id: 'zc_drop_2', x: 1480, y: 1080, label: 'Conduit Contraband Pod' },
      { id: 'zc_drop_3', x: 2240, y: 1200, label: 'Singularity Contraband Pod' }
    ],
    playerSpawn: [{ x: 180, y: 1160 }, { x: 220, y: 1160 }, { x: 180, y: 1240 }, { x: 220, y: 1240 }],
    rivalSpawns: [],
    swarmWaves: [
      { x: 760, y: 860, lane: 'ENCOUNTER_1' }, { x: 760, y: 1540, lane: 'ENCOUNTER_1' },
      { x: 1520, y: 980, lane: 'ENCOUNTER_2' }, { x: 1520, y: 1560, lane: 'ENCOUNTER_2' },
      { x: 2380, y: 940, lane: 'ENCOUNTER_3' }, { x: 2380, y: 1460, lane: 'ENCOUNTER_3' }
    ],
    bossSpawn: archonSpawn
  });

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

const TEMPLATE_BUILDERS = {
  FOUNDRY_CRUCIBLE: buildFoundryCrucible,
  OPEN_TARMAC_TRENCHES: buildOpenTarmacTrenches,
  CRYO_SHATTER_BASIN: buildCryoShatterBasin,
  URBAN_ALLEY_MAZE: buildUrbanAlleyMaze,
  TETHER_TRAIN_CORRIDOR: buildTetherTrainCorridor,
  TWIN_BRIDGE_CITADEL: buildTwinBridgeCitadel,
  ZERO_G_DERELICT_HULLS: buildZeroGDerelictHulls,
  VOLCANIC_CALDERA_RING: buildVolcanicCalderaRing,
  LABYRINTH_CATACOMBS: buildLabyrinthCatacombs,
  VERTICAL_ELEVATOR_SPIRE: buildVerticalElevatorSpire,
  HEIST_TREASURY_FORTRESS: buildHeistTreasuryFortress,
  ZEROCORE_RAID: buildZeroCoreRaidStage
};

/**
 * Builds a complete playable WorldState instance for any of the 12 Launch/Act I-III Stages
 */
export function buildStage(stageId = 'tartarus') {
  const normalizedId = String(stageId || 'tartarus').toLowerCase();
  const meta = STAGES[normalizedId] || STAGES.tartarus;
  const world = new WorldState(meta);
  const builder = TEMPLATE_BUILDERS[meta.template] || buildFoundryCrucible;
  builder(world);
  return world;
}
