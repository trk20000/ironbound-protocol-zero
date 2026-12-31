/**
 * IRONBOUND: PROTOCOL ZERO (v2.0 Top-5 Global Tier)
 * Progression, Authentic ~1.08M XP Curve, Zero-Sum Ballistics Bench, Hangar Engineering,
 * Mythic Boss/Anomaly Relics, Daily Tactical Contracts, Volatile Contraband Weapon Locker & Ranked Ladder.
 * Runs cleanly in both Browser ES Modules (localStorage) and Node.js >=20 ESM tests (in-memory fallback).
 */

import * as CONSTANTS from './constants.js';
import { GAME_CONFIG, ROLES, FRAMES, WEAPONS } from './constants.js';

const STORAGE_KEY_DEFAULT = 'ironbound_protocol_zero_profile_v1';
const memoryStorageMap = new Map();

const memoryStorageAdapter = {
  getItem(key) {
    return memoryStorageMap.has(key) ? memoryStorageMap.get(key) : null;
  },
  setItem(key, value) {
    memoryStorageMap.set(key, String(value));
  },
  removeItem(key) {
    memoryStorageMap.delete(key);
  }
};

function resolveStorageAdapter(customStorage = null) {
  if (customStorage && typeof customStorage.getItem === 'function' && typeof customStorage.setItem === 'function') {
    return customStorage;
  }
  try {
    if (
      typeof globalThis !== 'undefined' &&
      globalThis.localStorage &&
      typeof globalThis.localStorage.getItem === 'function' &&
      typeof globalThis.localStorage.setItem === 'function'
    ) {
      const probeKey = '__ibpz_storage_probe__';
      globalThis.localStorage.setItem(probeKey, '1');
      globalThis.localStorage.removeItem(probeKey);
      return globalThis.localStorage;
    }
  } catch (_err) {
    // Fallback cleanly in Node.js or restricted browser contexts
  }
  return memoryStorageAdapter;
}

/**
 * Fallback canonical specs for the 6 Temporary / Volatile Burn-In Prototype Weapons
 * Dynamically prefers CONSTANTS.TEMP_WEAPONS when loaded from constants.js.
 */
const FALLBACK_TEMP_WEAPONS = Object.freeze({
  XR99_SINGULARITY: Object.freeze({
    id: 'XR99_SINGULARITY',
    name: 'XR-99 "Singularity" Vortex Cannon',
    isTemporary: true,
    durabilityShots: 14,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    specialBehavior: 'vortex_pull'
  }),
  M404_HELLBORE: Object.freeze({
    id: 'M404_HELLBORE',
    name: 'M-404 "Hellbore" Thermite Plasma Lance',
    isTemporary: true,
    durabilityShots: 45,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    specialBehavior: 'thermite_pierce_pool'
  }),
  ARC7_TEMPEST: Object.freeze({
    id: 'ARC7_TEMPEST',
    name: 'ARC-7 "Chain-Tempest" Tesla Caster',
    isTemporary: true,
    durabilityShots: 32,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    specialBehavior: 'chain_lightning_arc'
  }),
  V12_WIDOWMAKER: Object.freeze({
    id: 'V12_WIDOWMAKER',
    name: 'V-12 "Widowmaker" Smart-Lock Micro-Missile Pod',
    isTemporary: true,
    durabilityShots: 24,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    specialBehavior: 'homing_missile'
  }),
  KV0_CHRONOSHEAR: Object.freeze({
    id: 'KV0_CHRONOSHEAR',
    name: 'KV-0 "Chrono-Shear" Stasis Railgun',
    isTemporary: true,
    durabilityShots: 10,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    specialBehavior: 'stasis_rail_shatter'
  }),
  OMEGA1_GODHAMMER: Object.freeze({
    id: 'OMEGA1_GODHAMMER',
    name: 'OMEGA-1 "Godhammer" Orbital Beacon Rifle',
    isTemporary: true,
    durabilityShots: 8,
    burnInSeconds: 75,
    dropOnDeathLootable: true,
    specialBehavior: 'micro_orbital_lance'
  })
});

export function getTempWeaponsCatalog() {
  const src = CONSTANTS.TEMP_WEAPONS;
  if (Array.isArray(src) && src.length > 0) {
    return src;
  }
  if (src && typeof src === 'object' && Object.keys(src).length > 0) {
    return Object.values(src);
  }
  return Object.values(FALLBACK_TEMP_WEAPONS);
}

function resolveTempWeaponSpec(weaponId) {
  const list = getTempWeaponsCatalog();
  if (!weaponId || String(weaponId).toUpperCase() === 'RANDOM') {
    return list[0];
  }
  const upper = String(weaponId).toUpperCase();
  return (
    list.find((w) => String(w.id).toUpperCase() === upper || String(w.name).toUpperCase() === upper) ||
    FALLBACK_TEMP_WEAPONS[upper] ||
    null
  );
}

/**
 * Currency wallet caps from GDD Chapter 03 Section 2.1
 */
export const CURRENCY_CAPS = Object.freeze({
  salvageScrap: 100000,
  zeroPointCores: 150,
  warMedals: 250,
  weeklyEarnedAC: 350
});

/**
 * All 8 Protocol Trials Competitive Ranked Tiers (0 SR -> 4,000+ SR)
 */
export const RANK_TIERS = Object.freeze([
  Object.freeze({
    id: 'IRON_INITIATE',
    tier: 1,
    name: 'Iron Initiate',
    minSR: 0,
    maxSR: 999,
    entryCostSR: 0,
    decayPerWeekSR: 0,
    color: '#94A3B8',
    seasonalReward: 'Iron Initiate Tier Emblem & 1,500 Salvage Scrap'
  }),
  Object.freeze({
    id: 'BRONZE_VANGUARD',
    tier: 2,
    name: 'Bronze Vanguard',
    minSR: 1000,
    maxSR: 1499,
    entryCostSR: 10,
    decayPerWeekSR: 0,
    color: '#D97706',
    seasonalReward: 'Bronze Vanguard Weapon Charm & Emblem'
  }),
  Object.freeze({
    id: 'SILVER_STRIKER',
    tier: 3,
    name: 'Silver Striker',
    minSR: 1500,
    maxSR: 1999,
    entryCostSR: 20,
    decayPerWeekSR: 0,
    color: '#CBD5E1',
    seasonalReward: 'Silver Striker Drop-Pod Decal & 50 War Medals'
  }),
  Object.freeze({
    id: 'GOLD_TACTICIAN',
    tier: 4,
    name: 'Gold Tactician',
    minSR: 2000,
    maxSR: 2499,
    entryCostSR: 32,
    decayPerWeekSR: 0,
    color: '#F59E0B',
    seasonalReward: 'Seasonal Tactician Weapon Skin & 75 War Medals'
  }),
  Object.freeze({
    id: 'PLATINUM_CENTURION',
    tier: 5,
    name: 'Platinum Centurion',
    minSR: 2500,
    maxSR: 2999,
    entryCostSR: 45,
    decayPerWeekSR: 25,
    color: '#06B6D4',
    seasonalReward: 'Platinum Centurion Visor Glow & VF-04 Ranked Decal'
  }),
  Object.freeze({
    id: 'DIAMOND_OVERWATCH',
    tier: 6,
    name: 'Diamond Overwatch',
    minSR: 3000,
    maxSR: 3499,
    entryCostSR: 60,
    decayPerWeekSR: 50,
    color: '#38BDF8',
    seasonalReward: 'Diamond Overwatch Drop-Pod Plasma Wake & 125 War Medals'
  }),
  Object.freeze({
    id: 'MASTER_MERIDIAN',
    tier: 7,
    name: 'Master Meridian',
    minSR: 3500,
    maxSR: 3999,
    entryCostSR: 75,
    decayPerWeekSR: 75,
    color: '#A855F7',
    seasonalReward: 'Animated Master Meridian Mech Chassis Coating'
  }),
  Object.freeze({
    id: 'APEX_ARCHON',
    tier: 8,
    name: 'Apex Archon',
    minSR: 4000,
    maxSR: Infinity,
    entryCostSR: 95,
    decayPerWeekSR: 100,
    color: '#EF4444',
    seasonalReward: 'Live Leaderboard Rank Stencil on Mech Hull & Archon Title'
  })
]);

/**
 * Zero-Sum Ballistic Weapon Attachments Bench
 * Strictly 0% P2W raw DPS inflation: base damage, RPM, and AP tier remain 1.0x invariant.
 */
export const ATTACHMENT_BENCH = Object.freeze([
  // BARREL / MUZZLE SLOT
  Object.freeze({
    id: 'att_subsonic_whisper',
    name: 'Subsonic Whisper Barrel',
    slot: 'barrel',
    unlockRank: 3,
    scrapCost: 450,
    purchasableWithRealMoney: false,
    synergyRole: 'RECON',
    upside: 'Eliminates acoustic signature beyond 22m (-75% noise radius) & suppresses muzzle flash',
    downside: '-20% projectile velocity & -12% effective range falloff',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 0.80,
      rangePxMultiplier: 0.88,
      acousticRadiusMultiplier: 0.25,
      heatPerShotMultiplier: 1.0,
      reloadSecMultiplier: 1.0,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 0.96,
      adsSpeedMultiplier: 1.0
    })
  }),
  Object.freeze({
    id: 'att_ported_compensator',
    name: 'Ported Recoil Compensator',
    slot: 'barrel',
    unlockRank: 8,
    scrapCost: 600,
    purchasableWithRealMoney: false,
    synergyRole: 'ENGINEER',
    upside: '-22% sustained ballistic dispersion & vertical recoil kick',
    downside: '+16% weapon heat per shot & +25% acoustic blast signature',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.05,
      acousticRadiusMultiplier: 1.25,
      heatPerShotMultiplier: 1.16,
      reloadSecMultiplier: 1.0,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 0.78,
      adsSpeedMultiplier: 0.95
    })
  }),
  Object.freeze({
    id: 'att_cqb_short_stroke',
    name: 'CQB Breaching Short-Stroke',
    slot: 'barrel',
    unlockRank: 5,
    scrapCost: 500,
    purchasableWithRealMoney: false,
    synergyRole: 'BREACHER',
    upside: '+18% ADS & sprint-to-fire transition speed in tight vault corridors',
    downside: '+26% long-range horizontal dispersion & -14% effective range',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 0.92,
      rangePxMultiplier: 0.86,
      acousticRadiusMultiplier: 1.10,
      heatPerShotMultiplier: 1.0,
      reloadSecMultiplier: 0.96,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 1.26,
      adsSpeedMultiplier: 1.18
    })
  }),

  // OPTIC SLOT
  Object.freeze({
    id: 'att_telemetry_smart_link',
    name: 'Telemetry Smart-Link Optic',
    slot: 'optic',
    unlockRank: 6,
    scrapCost: 550,
    purchasableWithRealMoney: false,
    synergyRole: 'COMMANDER',
    upside: 'Auto-tags spotted hostiles into A.E.G.I.S. HUD feed & +15% effective range',
    downside: '-14% ADS transition speed & projects faint cyan optic glint when aiming',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.15,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 1.05,
      reloadSecMultiplier: 1.0,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 0.90,
      adsSpeedMultiplier: 0.86,
      autoSpotTelemetry: true
    })
  }),
  Object.freeze({
    id: 'att_reflex_holo_1x',
    name: 'Aegis Micro-Reflex 1x',
    slot: 'optic',
    unlockRank: 2,
    scrapCost: 350,
    purchasableWithRealMoney: false,
    synergyRole: 'BREACHER',
    upside: '+16% ADS acquisition speed & unobstructed peripheral sight picture',
    downside: '-12% far-field effective range precision',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 0.88,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 1.0,
      reloadSecMultiplier: 1.0,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 1.06,
      adsSpeedMultiplier: 1.16
    })
  }),
  Object.freeze({
    id: 'att_cryo_thermal_scope',
    name: 'Cryo-Thermal IR 3.5x Scope',
    slot: 'optic',
    unlockRank: 18,
    scrapCost: 850,
    purchasableWithRealMoney: false,
    synergyRole: 'RECON',
    upside: 'Highlights heat signatures through smoke/blizzards & +20% engagement range',
    downside: '-20% ADS speed & +10% Exo-Rig thermal draw per shot',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.05,
      rangePxMultiplier: 1.20,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 1.10,
      reloadSecMultiplier: 1.0,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 0.88,
      adsSpeedMultiplier: 0.80,
      thermalVision: true
    })
  }),

  // MAGAZINE / RECEIVER SLOT
  Object.freeze({
    id: 'att_tungsten_sabot',
    name: 'Tungsten Sabot Receiver Mag',
    slot: 'magazine',
    unlockRank: 12,
    scrapCost: 750,
    purchasableWithRealMoney: false,
    synergyRole: 'ENGINEER',
    upside: '+24% structural damage vs. exposed mech joints & +15% muzzle velocity (0% infantry base DPS boost)',
    downside: '-20% magazine capacity & +22% recoil dispersion',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.15,
      rangePxMultiplier: 1.08,
      acousticRadiusMultiplier: 1.08,
      heatPerShotMultiplier: 1.08,
      reloadSecMultiplier: 1.05,
      magSizeMultiplier: 0.80,
      spreadMultiplier: 1.22,
      adsSpeedMultiplier: 0.96,
      mechWeakPointBonus: 0.24
    })
  }),
  Object.freeze({
    id: 'att_cryo_capacitor',
    name: 'Overclocked Cryo-Capacitor Mag',
    slot: 'magazine',
    unlockRank: 15,
    scrapCost: 800,
    purchasableWithRealMoney: false,
    synergyRole: 'COMMANDER',
    upside: '+25% EMP shield/drone disruption against Iron Swarm & energy barriers',
    downside: '+18% weapon heat accumulation & +18% reload thermal vent duration',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.0,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 1.18,
      reloadSecMultiplier: 1.18,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 1.0,
      adsSpeedMultiplier: 1.0,
      empDisruptionBonus: 0.25
    })
  }),
  Object.freeze({
    id: 'att_quick_eject_mag',
    name: 'Dual-Latch Quick-Eject Mag',
    slot: 'magazine',
    unlockRank: 4,
    scrapCost: 450,
    purchasableWithRealMoney: false,
    synergyRole: 'BREACHER',
    upside: '-22% tactical reload duration during CQB breaches',
    downside: '-18% magazine round capacity',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.0,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 1.0,
      reloadSecMultiplier: 0.78,
      magSizeMultiplier: 0.82,
      spreadMultiplier: 1.0,
      adsSpeedMultiplier: 1.04
    })
  }),

  // UNDERBARREL / TECH SLOT
  Object.freeze({
    id: 'att_mag_bipod_brace',
    name: 'Mag-Lock Cover Bipod',
    slot: 'underbarrel',
    unlockRank: 10,
    scrapCost: 650,
    purchasableWithRealMoney: false,
    synergyRole: 'ENGINEER',
    upside: '-24% sustained spread & -12% heat per shot during suppressive volleys',
    downside: '-15% ADS transition speed & +14% reload duration',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.06,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 0.88,
      reloadSecMultiplier: 1.14,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 0.76,
      adsSpeedMultiplier: 0.85
    })
  }),
  Object.freeze({
    id: 'att_angled_ergo_grip',
    name: 'Skeletonized Angled Foregrip',
    slot: 'underbarrel',
    unlockRank: 7,
    scrapCost: 500,
    purchasableWithRealMoney: false,
    synergyRole: 'RECON',
    upside: '+14% ADS handling speed & -8% reload time',
    downside: '+18% sustained thermal barrel drift',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.0,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 1.05,
      reloadSecMultiplier: 0.92,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 1.18,
      adsSpeedMultiplier: 1.14
    })
  }),
  Object.freeze({
    id: 'att_graphene_heatsink',
    name: 'Graphene Heatsink Shroud',
    slot: 'underbarrel',
    unlockRank: 20,
    scrapCost: 900,
    purchasableWithRealMoney: false,
    synergyRole: 'COMMANDER',
    upside: '-20% weapon thermal load per shot for extended firefights',
    downside: '+15% reload time & -12% ADS speed due to front-end shroud mass',
    modifiers: Object.freeze({
      damageMultiplier: 1.0,
      rpmMultiplier: 1.0,
      apDelta: 0,
      projectileSpeedMultiplier: 1.0,
      rangePxMultiplier: 1.0,
      acousticRadiusMultiplier: 1.0,
      heatPerShotMultiplier: 0.80,
      reloadSecMultiplier: 1.15,
      magSizeMultiplier: 1.0,
      spreadMultiplier: 0.98,
      adsSpeedMultiplier: 0.88
    })
  })
]);

/**
 * Persistent Battle-Scar & Prestige Patina Milestones per Vanguard Frame (GDD Section 1.2)
 */
export const BATTLE_SCAR_PATINAS = Object.freeze([
  Object.freeze({ level: 0, minStreak: 0, name: 'Factory Fresh', description: 'Pristine orbital foundry primer & crisp tactical stencils.' }),
  Object.freeze({ level: 1, minStreak: 1, name: 'Re-Entry Soot & Micro-Ricochets', description: 'Atmospheric burn marks, hydraulic grease streaks & frontal kinetic dents.' }),
  Object.freeze({ level: 2, minStreak: 6, name: 'Field-Welded Titanium', description: 'Emergency titanium patch plates, carbonized railgun scorch & canopy kill tallies.' }),
  Object.freeze({ level: 3, minStreak: 16, name: 'Meridian Siege Veteran', description: 'Deep reactive-armor gouges, exposed heat-blue exhaust manifolds & squad markings.' }),
  Object.freeze({ level: 4, minStreak: 25, name: 'Tempered Damascus Titanium', description: 'Combat-forged prestige layered grain unlocked permanently at 25 extractions.' }),
  Object.freeze({ level: 5, minStreak: 50, name: 'Kessler Glassed Carbon', description: 'Vitrified orbital carbon weave finish unlocked permanently at 50 extractions.' }),
  Object.freeze({ level: 6, minStreak: 100, name: 'Sovereign Gold-Tungsten Weld', description: 'Apex masterwork gold-brazed battle welds unlocked permanently at 100 extractions.' })
]);

export function getBattleScarPatinaForStreak(streak = 0) {
  let chosen = BATTLE_SCAR_PATINAS[0];
  for (const tier of BATTLE_SCAR_PATINAS) {
    if (streak >= tier.minStreak) {
      chosen = tier;
    }
  }
  return chosen;
}

/**
 * Modular Vanguard Frame Hangar Engineering Bays for all 4 Signature Machines:
 * BULWARK (VF-01), STRIDER (VF-04), ANVIL (MCV-9), GOLIATH (Mk.IV & HIVE-12).
 * Crafted EXCLUSIVELY from earned Salvage Scrap (costScrap) & extracted Zero-Point Cores (costZPC).
 */
export const HANGAR_MODULES = Object.freeze({
  BULWARK: Object.freeze([
    Object.freeze({
      id: 'mod_bulwark_vortex_capacitor',
      frameId: 'BULWARK',
      hardpoint: 'COUNTERMEASURE',
      tier: 2,
      name: 'Directional Vortex Capacitor',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '+25% Vortex Shield deflection arc & +15% captured projectile return velocity',
      downside: '-12% chassis walk speed while Vortex Shield is active',
      modifiers: Object.freeze({ shieldArcMultiplier: 1.25, activeShieldMoveMultiplier: 0.88, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_bulwark_siege_mortar',
      frameId: 'BULWARK',
      hardpoint: 'ARMATURE',
      tier: 2,
      name: 'Thermal Siege Mortar Refit',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: 'Replaces direct canister pod with lobbed anti-fortification slag mortar',
      downside: '+18% dorsal reactor thermal load per salvo',
      modifiers: Object.freeze({ indirectMortarMode: true, reactorHeatMultiplier: 1.18, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_bulwark_myomer_skirts',
      frameId: 'BULWARK',
      hardpoint: 'LOCOMOTION',
      tier: 3,
      name: 'Reinforced Myomer Knee Skirts',
      costScrap: 4500,
      costZPC: 6,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '-35% knee actuator stagger duration from anti-mech rail hits',
      downside: '-10% top forward cruise speed',
      modifiers: Object.freeze({ legStaggerMultiplier: 0.65, moveSpeedMultiplier: 0.90, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_bulwark_mastery_overhaul',
      frameId: 'BULWARK',
      hardpoint: 'REACTOR',
      tier: 4,
      name: 'Zero-Point Exposed Reactor Masterwork',
      costScrap: 10000,
      costZPC: 15,
      costAC: 0,
      purchasableWithRealMoney: false,
      isCosmeticMasterwork: true,
      upside: 'Purely cosmetic masterwork: glowing Zero-Point core housing & heavy hydraulic audio',
      downside: 'None (100% cosmetic prestige overhaul)',
      modifiers: Object.freeze({ cosmeticReactorGlow: true, rawDpsMultiplier: 1.0 })
    })
  ]),

  STRIDER: Object.freeze([
    Object.freeze({
      id: 'mod_strider_ecm_stealth',
      frameId: 'STRIDER',
      hardpoint: 'COUNTERMEASURE',
      tier: 2,
      name: 'Spectre ECM Stealth Pod',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '-50% seismic & EM radar signature radius for flanking maneuvers',
      downside: '-25% regenerating adaptive shield capacity',
      modifiers: Object.freeze({ radarSignatureMultiplier: 0.50, shieldCapacityMultiplier: 0.75, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_strider_high_g_jets',
      frameId: 'STRIDER',
      hardpoint: 'LOCOMOTION',
      tier: 2,
      name: 'High-G Vector Jump-Jets',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '+28% jump-jet dash impulse & lateral air-strafe control',
      downside: '+22% jump thruster thermal buildup',
      modifiers: Object.freeze({ dashDistanceMultiplier: 1.28, dashCooldownMultiplier: 0.82, dashHeatMultiplier: 1.22, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_strider_nightjar_uplink',
      frameId: 'STRIDER',
      hardpoint: 'ARMATURE',
      tier: 3,
      name: 'Nightjar Seeker-Pod Uplink',
      costScrap: 4500,
      costZPC: 6,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: 'Enables seeker micro-pod lock-on to Recon laser-painted targets behind cover',
      downside: '+16% secondary missile pod reload cooldown',
      modifiers: Object.freeze({ laserPaintAutoLock: true, secondaryCooldownMultiplier: 1.16, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_strider_mastery_overhaul',
      frameId: 'STRIDER',
      hardpoint: 'REACTOR',
      tier: 4,
      name: 'Kessler Aero-Vane Masterwork',
      costScrap: 10000,
      costZPC: 15,
      costAC: 0,
      purchasableWithRealMoney: false,
      isCosmeticMasterwork: true,
      upside: 'Purely cosmetic masterwork: exposed titanium aero-fins & cyan plasma thruster wake',
      downside: 'None (100% cosmetic prestige overhaul)',
      modifiers: Object.freeze({ cosmeticThrusterWake: true, rawDpsMultiplier: 1.0 })
    })
  ]),

  ANVIL: Object.freeze([
    Object.freeze({
      id: 'mod_anvil_trophy_dome',
      frameId: 'ANVIL',
      hardpoint: 'COUNTERMEASURE',
      tier: 2,
      name: '360 deg Trophy-APS Siege Array',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '+2 projectile interceptions while deployed in Siege Anchor FOB mode',
      downside: '-10% mobile wheeled/tracked transport top speed',
      modifiers: Object.freeze({ bonusTrophyCharges: 2, moveSpeedMultiplier: 0.90, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_anvil_weld_crane',
      frameId: 'ANVIL',
      hardpoint: 'ARMATURE',
      tier: 3,
      name: 'Dorsal Engineer Remote-Weld Crane',
      costScrap: 4500,
      costZPC: 6,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: 'Projects 10m co-op weld tether restoring structural HP to adjacent friendly mechs',
      downside: '-15% dorsal defensive turret capacitor recharge rate',
      modifiers: Object.freeze({ auraMechRepairPerSec: 65, turretCoolingMultiplier: 0.85, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_anvil_blackbox_relay',
      frameId: 'ANVIL',
      hardpoint: 'REACTOR',
      tier: 3,
      name: 'Overclocked Blackbox Reboot Transceiver',
      costScrap: 4500,
      costZPC: 6,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '-25% squad Blackbox orbital reboot upload time when anchored',
      downside: '+25% EM beacon broadcast radius visible to rival Recon sensors',
      modifiers: Object.freeze({ rebootChannelMultiplier: 0.75, emSignatureMultiplier: 1.25, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_anvil_mastery_overhaul',
      frameId: 'ANVIL',
      hardpoint: 'LOCOMOTION',
      tier: 4,
      name: 'Regiment Command Mast Masterwork',
      costScrap: 10000,
      costZPC: 15,
      costAC: 0,
      purchasableWithRealMoney: false,
      isCosmeticMasterwork: true,
      upside: 'Purely cosmetic masterwork: holographic Regiment command mast & armored mudguards',
      downside: 'None (100% cosmetic prestige overhaul)',
      modifiers: Object.freeze({ cosmeticCommandMast: true, rawDpsMultiplier: 1.0 })
    })
  ]),

  GOLIATH: Object.freeze([
    Object.freeze({
      id: 'mod_goliath_thermite_plow',
      frameId: 'GOLIATH',
      hardpoint: 'ARMATURE',
      tier: 2,
      name: 'Thermite Demolition Plow',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '+35% structural breach force against Tier-2 reinforced bulkheads',
      downside: '-15% crawler rotational traverse speed',
      modifiers: Object.freeze({ wallBreachBonus: 0.35, turnRateMultiplier: 0.85, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_goliath_armored_cradle',
      frameId: 'GOLIATH',
      hardpoint: 'COUNTERMEASURE',
      tier: 2,
      name: 'Shielded ZPC Extraction Cradle',
      costScrap: 1800,
      costZPC: 2,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: 'Protects stowed Zero-Point Core from AoE splash knock-loose',
      downside: '-12% crawler track speed while hauling a core',
      modifiers: Object.freeze({ zpcSplashShield: true, loadedSpeedMultiplier: 0.88, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_goliath_hive_telemetry',
      frameId: 'GOLIATH',
      hardpoint: 'REACTOR',
      tier: 3,
      name: 'HIVE-12 Wide-Band Telemetry Bus',
      costScrap: 4500,
      costZPC: 6,
      costAC: 0,
      purchasableWithRealMoney: false,
      upside: '+30% autonomous micro-drone acoustic perimeter detection cone',
      downside: '-15% active drone battery hover duration',
      modifiers: Object.freeze({ scanConeMultiplier: 1.30, batteryDurationMultiplier: 0.85, rawDpsMultiplier: 1.0 })
    }),
    Object.freeze({
      id: 'mod_goliath_mastery_overhaul',
      frameId: 'GOLIATH',
      hardpoint: 'LOCOMOTION',
      tier: 4,
      name: 'Tartarus Caution Chevron Masterwork',
      costScrap: 10000,
      costZPC: 15,
      costAC: 0,
      purchasableWithRealMoney: false,
      isCosmeticMasterwork: true,
      upside: 'Purely cosmetic masterwork: hazard-amber chevron plating & rotary warning beacon',
      downside: 'None (100% cosmetic prestige overhaul)',
      modifiers: Object.freeze({ cosmeticHazardBeacon: true, rawDpsMultiplier: 1.0 })
    })
  ])
});

/**
 * 12 Exclusive Mythic Boss & Anomaly Relics across Acts I-III (v2.0 Special Rewards)
 */
export const MYTHIC_RELICS = Object.freeze([
  Object.freeze({
    id: 'relic_tartarus_crucible_heart',
    name: 'Crucible Heart of Hephaestus-09',
    act: 1,
    stageId: 'tartarus',
    source: 'Defeat Hephaestus-09 Furnace Titan in Sector 01: Foundry Tartarus',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Crucible Breaker',
    trophyDesc: 'Molten Zero-Point regulator mounted in Hangar Trophy Alcove 01.'
  }),
  Object.freeze({
    id: 'relic_cosmodrome_valkyrie_blackbox',
    name: 'Vitrified Valkyrie Flight Blackbox',
    act: 1,
    stageId: 'cosmodrome',
    source: 'Down the Swarm Valkyrie Carrier in Sector 02: Glassed Cosmodrome',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Sky-Shatter Ace',
    trophyDesc: 'Silica-fused airborne carrier core emitting dry-lightning sparks.'
  }),
  Object.freeze({
    id: 'relic_helios_wendigo_fang',
    name: 'Sub-Zero Wendigo Cryo-Fang',
    act: 1,
    stageId: 'helios',
    source: 'Eliminate the Cloaked Wendigo Pack in Sector 03: Cryo-Vault Helios',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Frost-Stalker',
    trophyDesc: 'Supercooled stealth blade locked inside a liquid-N2 containment cylinder.'
  }),
  Object.freeze({
    id: 'relic_slums_syndicate_cipher',
    name: 'Neon Black-Market Kingpin Cipher',
    act: 1,
    stageId: 'meridian_slums',
    source: 'Intercept Double-Agent HVT or Boss in Sector 04: Neon Black-Market Slums',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Underworld Broker',
    trophyDesc: 'Holographic contraband ledger projecting encrypted Kestrel smuggling routes.'
  }),
  Object.freeze({
    id: 'relic_aegis_zero_train_gyro',
    name: 'Mag-Lev Zero-Train Quantum Gyro',
    act: 2,
    stageId: 'aegis',
    source: 'Disable the Armored Mag-Lev Zero-Train in Sector 05: Orbital Tether Aegis',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Tether Warden',
    trophyDesc: 'Frictionless 0.35g levitating gyroscope ring.'
  }),
  Object.freeze({
    id: 'relic_citadel_sovereign_talon',
    name: 'Kestrel Sky-Citadel Sovereign Talon',
    act: 2,
    stageId: 'kestrel_citadel',
    source: 'Conquer Kestrel High Command in Sector 06: Kestrel Sky-Citadel',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Citadel Usurper',
    trophyDesc: ' ceremonial titanium war-crest stripped from Kestrel flagship command.'
  }),
  Object.freeze({
    id: 'relic_shipyard_dreadnought_key',
    name: 'Void Dreadnought Ignition Key',
    act: 2,
    stageId: 'shipyard_void',
    source: 'Salvage Derelict Apex Core in Sector 07: Zero-G Dreadnought Graveyard',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Void Salvager',
    trophyDesc: 'Pre-Shatter orbital battleship master firing key.'
  }),
  Object.freeze({
    id: 'relic_abyss_mantle_singularity',
    name: 'Geothermal Magma Mantle Conduit',
    act: 2,
    stageId: 'reactor_abyss',
    source: 'Survive Caldera Meltdown Boss in Sector 08: Geothermal Magma Core',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Abyssal Ironwright',
    trophyDesc: 'Radiant tungsten containment coil pulsing with planetary core heat.'
  }),
  Object.freeze({
    id: 'relic_catacombs_cortex_lattice',
    name: 'Sub-Glacial AI Cortex Lattice',
    act: 3,
    stageId: 'cryo_catacombs',
    source: 'Purge Rogue Neural Node in Sector 09: Sub-Glacial AI Catacombs',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Cortex Exorcist',
    trophyDesc: 'Crystalline quantum neural matrix preserved at -210 degC.'
  }),
  Object.freeze({
    id: 'relic_spire_elevator_capstone',
    name: 'Orbital Spire Monolith Capstone',
    act: 3,
    stageId: 'monolith_spire',
    source: 'Ascend & Clear Sector 10: Orbital Elevator Spire',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Spire Ascendant',
    trophyDesc: 'Carbon-nanotube orbital anchor fragment engraved with First Drop coordinates.'
  }),
  Object.freeze({
    id: 'relic_treasury_omega_seal',
    name: 'Protocol Omega High-Stakes Seal',
    act: 3,
    stageId: 'syndicate_vault',
    source: 'Win a Phase 3 Double-or-Nothing Omega Wager or Raid Sector 11: Syndicate Treasury',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Omega High-Roller',
    trophyDesc: 'Solid iridium-gold wager medallion awarded only to 2.5x Omega survivors.'
  }),
  Object.freeze({
    id: 'relic_zerocore_archon_crown',
    name: 'Singularity Crown of ARCHON-ZERO',
    act: 3,
    stageId: 'zerocore',
    source: 'Defeat 3-Phase ARCHON-ZERO & Complete the 120s Escape Run in Sector 12: The Zero Core',
    rarity: 'MYTHIC',
    shardCost: 3,
    prestigeTitle: 'Archon Bane',
    trophyDesc: 'Floating crown horn of the Swarm Sovereign warping ambient light in the Hangar.'
  })
]);

/**
 * 6 Rotating High-Skill Procedural Daily Tactical Contracts (v2.0)
 */
export const DAILY_TACTICAL_CONTRACTS = Object.freeze([
  Object.freeze({
    id: 'contract_coolant_virtuoso',
    name: 'Thermal Virtuoso',
    description: 'Execute 3 Active Coolant Purges (90-99% precision heat vent) in a single match.',
    metric: 'coolantPurges',
    target: 3,
    singleMatch: true,
    rewards: Object.freeze({ warMedals: 20, contrabandTokens: 1, relicShards: 1, xp: 1800 })
  }),
  Object.freeze({
    id: 'contract_contraband_heist',
    name: 'Contraband Heist',
    description: 'Steal a dropped Temporary Prototype Weapon from a slain enemy or extract holding Contraband.',
    metric: 'contrabandAcquired',
    target: 1,
    singleMatch: false,
    rewards: Object.freeze({ warMedals: 25, contrabandTokens: 1, relicShards: 1, xp: 2200 })
  }),
  Object.freeze({
    id: 'contract_omega_gambler',
    name: 'Protocol Omega High-Roller',
    description: 'Survive and win a Phase 3 Double-or-Nothing Protocol Omega Extraction Wager (2.5x haul).',
    metric: 'omegaWagerWon',
    target: 1,
    singleMatch: false,
    rewards: Object.freeze({ warMedals: 35, contrabandTokens: 2, relicShards: 2, xp: 3200 })
  }),
  Object.freeze({
    id: 'contract_rodeo_corsair',
    name: 'Rodeo Hatch Corsair',
    description: 'Execute an Infantry Enemy-Mech Rodeo Hatch Breach or destroy a hostile Vanguard Frame.',
    metric: 'mechBreachesOrKills',
    target: 1,
    singleMatch: false,
    rewards: Object.freeze({ warMedals: 22, contrabandTokens: 1, relicShards: 1, xp: 2000 })
  }),
  Object.freeze({
    id: 'contract_synergy_architect',
    name: 'Cross-Role Architect',
    description: 'Trigger 2 Cross-Role Tactical Combos (Painted Sky, Shock & Shatter, Hot-Swap Pitstop).',
    metric: 'combosTriggered',
    target: 2,
    singleMatch: false,
    rewards: Object.freeze({ warMedals: 18, contrabandTokens: 1, relicShards: 1, xp: 1700 })
  }),
  Object.freeze({
    id: 'contract_apex_harvester',
    name: 'Apex Core Harvester',
    description: 'Extract 3 Zero-Point Cores or eliminate a Sector Apex Boss across Act I-III deployments.',
    metric: 'zpcOrBossScore',
    target: 3,
    singleMatch: false,
    rewards: Object.freeze({ warMedals: 30, contrabandTokens: 1, relicShards: 2, xp: 2600 })
  })
]);

/**
 * 18 Contested Sectors of the Meridian Orbital Ring War Map mapped across all 12 playable stages
 */
export const MERIDIAN_RING_SECTORS = Object.freeze([
  Object.freeze({ id: 1, code: 'SEC-01', stageKey: 'tartarus', name: 'Foundry Tartarus Prime', initialProgress: 64 }),
  Object.freeze({ id: 2, code: 'SEC-02', stageKey: 'tartarus', name: 'Slag Conduit Delta', initialProgress: 52 }),
  Object.freeze({ id: 3, code: 'SEC-03', stageKey: 'cosmodrome', name: 'Glassed Cosmodrome Gantry', initialProgress: 58 }),
  Object.freeze({ id: 4, code: 'SEC-04', stageKey: 'cosmodrome', name: 'Silica Storm Trench', initialProgress: 41 }),
  Object.freeze({ id: 5, code: 'SEC-05', stageKey: 'helios', name: 'Cryo-Vault Helios Core', initialProgress: 61 }),
  Object.freeze({ id: 6, code: 'SEC-06', stageKey: 'helios', name: 'Liquid-N2 Coolant Basin', initialProgress: 45 }),
  Object.freeze({ id: 7, code: 'SEC-07', stageKey: 'meridian_slums', name: 'Neon Black-Market District', initialProgress: 38 }),
  Object.freeze({ id: 8, code: 'SEC-08', stageKey: 'meridian_slums', name: 'Smuggler Transit Undercroft', initialProgress: 33 }),
  Object.freeze({ id: 9, code: 'SEC-09', stageKey: 'aegis', name: 'Orbital Tether Aegis Hub', initialProgress: 70 }),
  Object.freeze({ id: 10, code: 'SEC-10', stageKey: 'aegis', name: 'Mag-Lev Zero-Train Spine', initialProgress: 54 }),
  Object.freeze({ id: 11, code: 'SEC-11', stageKey: 'kestrel_citadel', name: 'Kestrel Sky-Citadel Bastion', initialProgress: 36 }),
  Object.freeze({ id: 12, code: 'SEC-12', stageKey: 'shipyard_void', name: 'Zero-G Dreadnought Graveyard', initialProgress: 29 }),
  Object.freeze({ id: 13, code: 'SEC-13', stageKey: 'reactor_abyss', name: 'Geothermal Magma Caldera', initialProgress: 31 }),
  Object.freeze({ id: 14, code: 'SEC-14', stageKey: 'cryo_catacombs', name: 'Sub-Glacial AI Catacombs', initialProgress: 26 }),
  Object.freeze({ id: 15, code: 'SEC-15', stageKey: 'monolith_spire', name: 'Orbital Elevator Spire Lower', initialProgress: 24 }),
  Object.freeze({ id: 16, code: 'SEC-16', stageKey: 'syndicate_vault', name: 'Syndicate High-Table Treasury', initialProgress: 21 }),
  Object.freeze({ id: 17, code: 'SEC-17', stageKey: 'zerocore', name: 'Archon Outer Spindle', initialProgress: 19 }),
  Object.freeze({ id: 18, code: 'SEC-18', stageKey: 'zerocore', name: 'The Zero Core Citadel', initialProgress: 12 })
]);

/**
 * Calibrated Quadratic Account XP Curve (Ranks 1..100 + Prestige I..X)
 * Calibrated so Rank 1 -> 100 totals ~1,080,296 XP (~1.08M cumulative XP / ~105 hours authentic GDD curve):
 * Step(L) = Math.round(1500 + 110*(L - 1) + 1.25*(L - 1)^2)
 */
export function getXpRequiredForRankStep(level) {
  const clamped = Math.max(1, Math.min(100, Math.floor(level)));
  const n = clamped - 1;
  return Math.round(1500 + 110 * n + 1.25 * n * n);
}

export function getCumulativeXpForRank(targetRank = 100) {
  const clamped = Math.max(1, Math.min(100, Math.floor(targetRank)));
  let total = 0;
  for (let lvl = 1; lvl < clamped; lvl++) {
    total += getXpRequiredForRankStep(lvl);
  }
  return total;
}

export function computeRankStateFromXp(totalXp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let rank = 1;
  let remaining = safeXp;
  while (rank < 100) {
    const stepReq = getXpRequiredForRankStep(rank);
    if (remaining < stepReq) {
      return {
        rank,
        prestige: 0,
        xpIntoRank: remaining,
        xpForNextRank: stepReq,
        progress: Number((remaining / stepReq).toFixed(4))
      };
    }
    remaining -= stepReq;
    rank += 1;
  }
  const prestigeStep = 250000;
  const prestige = Math.min(10, Math.floor(remaining / prestigeStep));
  const xpIntoPrestige = remaining % prestigeStep;
  return {
    rank: 100,
    prestige,
    xpIntoRank: xpIntoPrestige,
    xpForNextRank: prestigeStep,
    progress: Number((xpIntoPrestige / prestigeStep).toFixed(4))
  };
}

export function getRoleXpRequiredForStep(level) {
  const clamped = Math.max(1, Math.min(25, Math.floor(level)));
  const n = clamped - 1;
  return 800 + 220 * n + 15 * n * n;
}

export function computeRoleLevelFromXp(roleXp = 0) {
  let level = 1;
  let remaining = Math.max(0, Math.floor(Number(roleXp) || 0));
  while (level < 25) {
    const req = getRoleXpRequiredForStep(level);
    if (remaining < req) break;
    remaining -= req;
    level += 1;
  }
  return level;
}

function normalizeSlotName(slot) {
  const s = String(slot || '').toLowerCase().trim();
  if (s === 'muzzle') return 'barrel';
  if (s === 'receiver' || s === 'ammo') return 'magazine';
  if (s === 'grip' || s === 'tech') return 'underbarrel';
  return s;
}

const COSMETIC_DISPLAY_NAME_TO_ID = Object.freeze({
  'obsidian bastion': 'qm_obsidian_bastion',
  'kestrel ghost': 'qm_kestrel_ghost',
  'meridian gold': 'qm_meridian_gold',
  'a.e.g.i.s. tactical': 'qm_aegis_tactical_hud',
  'tartarus slag-breaker': 'qm_tartarus_slag_breaker',
  'command overwatch': 'qm_command_overwatch_voice',
  'tartarus slag-corps': 'sm_p3_bulwark_foundry',
  'orbital grey': 'pi_p2_bulwark_primer',
  'aegis centurion': 'pi_p8_bulwark_centurion',
  'sovereign archon': 'vip_sovereign_archon_aura',
  'a.e.g.i.s. prime': 'vip_aegis_prime_voice'
});

function createInitialBattleScars() {
  const base = {};
  for (const frameId of ['BULWARK', 'STRIDER', 'ANVIL', 'GOLIATH']) {
    base[frameId] = {
      streak: 0,
      maxStreak: 0,
      totalExtractions: 0,
      patinaLevel: 0,
      unlockedPatinaLevel: 0,
      patinaName: BATTLE_SCAR_PATINAS[0].name,
      displayMode: 'LIVE_SCARRED'
    };
  }
  return base;
}

function createInitialContractProgress() {
  const map = {};
  for (const c of DAILY_TACTICAL_CONTRACTS) {
    map[c.id] = {
      id: c.id,
      progress: 0,
      target: c.target,
      completed: false,
      completions: 0
    };
  }
  return map;
}

function normalizeBattleScarsMap(rawScars) {
  const base = createInitialBattleScars();
  if (!rawScars || typeof rawScars !== 'object') return base;
  for (const frameId of ['BULWARK', 'STRIDER', 'ANVIL', 'GOLIATH']) {
    const val = rawScars[frameId];
    if (typeof val === 'number') {
      const patina = getBattleScarPatinaForStreak(val);
      base[frameId] = {
        ...base[frameId],
        streak: val,
        maxStreak: val,
        totalExtractions: val,
        patinaLevel: patina.level,
        unlockedPatinaLevel: patina.level,
        patinaName: patina.name
      };
    } else if (val && typeof val === 'object') {
      base[frameId] = { ...base[frameId], ...val };
    }
  }
  return base;
}

function normalizeRegimentContribution(rawRegiment, baseRegiment) {
  if (typeof rawRegiment === 'number') {
    return { ...baseRegiment, totalPoints: rawRegiment };
  }
  if (!rawRegiment || typeof rawRegiment !== 'object') {
    return baseRegiment;
  }
  return {
    ...baseRegiment,
    ...rawRegiment,
    sectors:
      Array.isArray(rawRegiment.sectors) && rawRegiment.sectors.length === 18
        ? rawRegiment.sectors
        : baseRegiment.sectors
  };
}

function normalizeClaimedWarbondNodes(rawClaimed, baseClaimed) {
  if (Array.isArray(rawClaimed)) {
    return { ...baseClaimed };
  }
  if (!rawClaimed || typeof rawClaimed !== 'object') {
    return baseClaimed;
  }
  return { ...baseClaimed, ...rawClaimed };
}

export function createDefaultProfile(overrides = {}) {
  const defaultRoles = ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER'];
  const roleLevels = {};
  const roleXp = {};
  for (const r of defaultRoles) {
    roleLevels[r] = 1;
    roleXp[r] = 0;
  }

  const profile = {
    operatorName: 'VANGUARD-01',
    xp: 0,
    rank: 1,
    prestige: 0,
    roleLevels,
    roleXp,
    currencies: {
      salvageScrap: 2400,
      zeroPointCores: 4,
      aegisCredits: 300,
      warMedals: 50
    },
    weeklyEarnedAC: 0,
    selectedRole: 'BREACHER',
    equippedAttachments: {},
    equippedFrame: 'BULWARK',
    unlockedHangarModules: {
      BULWARK: [],
      STRIDER: [],
      ANVIL: [],
      GOLIATH: []
    },
    equippedHangarModules: {
      BULWARK: {},
      STRIDER: {},
      ANVIL: {},
      GOLIATH: {}
    },
    equippedSkins: {
      operator: 'default',
      BULWARK: 'default',
      STRIDER: 'default',
      ANVIL: 'default',
      GOLIATH: 'default',
      podTrail: 'default',
      hudTheme: 'default',
      voicePack: 'default',
      title: 'Orbital Initiate'
    },
    ownedCosmetics: ['default', 'Standard Issue'],
    unlockedWarbonds: ['wb_protocol_initiate'],
    claimedWarbondNodes: {
      wb_protocol_initiate: [],
      wb_shattered_meridian: [],
      wb_kestrel_uprising: [],
      wb_iron_eclipse: []
    },
    // v2.0 VIP Pass, Temporary Contraband Locker, Mythic Relics & Contracts
    vipActive: false,
    vipActivatedAt: null,
    customAnomalyUnlocked: false,
    mutatorKeys: 0,
    contrabandTokens: 1,
    contrabandLocker: [],
    equippedContrabandId: null,
    unlockedRelics: [],
    relicShards: 0,
    contractProgress: createInitialContractProgress(),
    battleScars: createInitialBattleScars(),
    rankedSR: 0,
    regimentContribution: {
      regimentName: '1st Meridian Strike Regiment',
      cruiserTier: 1,
      donatedScrap: 0,
      donatedCores: 0,
      totalPoints: 0,
      activeDirective: 'Operation Cinder Lock: Dominate all 12 Sectors & 18 Meridian Ring Nodes',
      sectors: MERIDIAN_RING_SECTORS.map((sec) => ({
        id: sec.id,
        code: sec.code,
        stageKey: sec.stageKey,
        name: sec.name,
        progress: sec.initialProgress,
        liberated: sec.initialProgress >= 100
      }))
    },
    matchHistory: [],
    achievements: []
  };

  if (overrides && typeof overrides === 'object') {
    Object.assign(profile, overrides);
    if (overrides.currencies) {
      profile.currencies = {
        salvageScrap: 2400,
        zeroPointCores: 4,
        aegisCredits: 300,
        warMedals: 50,
        ...overrides.currencies
      };
    }
  }

  const rankState = computeRankStateFromXp(profile.xp);
  profile.rank = rankState.rank;
  profile.prestige = rankState.prestige;
  return profile;
}

/**
 * Player Save Profile, Zero-Sum Loadouts, Hangar Crafting, Contraband Locker,
 * Mythic Relics, Daily Tactical Contracts & Post-Match Economy Manager
 */
export class ProfileManager {
  constructor(options = {}) {
    this.storageKey = options.storageKey || STORAGE_KEY_DEFAULT;
    this.storage = resolveStorageAdapter(options.storage || null);
    this.profile = createDefaultProfile(options.initialProfile || {});
    if (options.autoLoad !== false) {
      this.load();
    }
  }

  load() {
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = createDefaultProfile();
        this.profile = {
          ...base,
          ...parsed,
          roleLevels: { ...base.roleLevels, ...(parsed.roleLevels || {}) },
          roleXp: { ...base.roleXp, ...(parsed.roleXp || {}) },
          currencies: { ...base.currencies, ...(parsed.currencies || {}) },
          unlockedHangarModules: {
            ...base.unlockedHangarModules,
            ...(parsed.unlockedHangarModules || {})
          },
          equippedHangarModules: {
            ...base.equippedHangarModules,
            ...(parsed.equippedHangarModules || {})
          },
          equippedSkins: { ...base.equippedSkins, ...(parsed.equippedSkins || {}) },
          ownedCosmetics: Array.isArray(parsed.ownedCosmetics)
            ? [...new Set(['default', 'Standard Issue', ...parsed.ownedCosmetics])]
            : base.ownedCosmetics,
          claimedWarbondNodes: normalizeClaimedWarbondNodes(parsed.claimedWarbondNodes, base.claimedWarbondNodes),
          contrabandLocker: Array.isArray(parsed.contrabandLocker) ? parsed.contrabandLocker : [],
          unlockedRelics: Array.isArray(parsed.unlockedRelics) ? parsed.unlockedRelics : [],
          contractProgress: {
            ...base.contractProgress,
            ...(parsed.contractProgress || {})
          },
          battleScars: normalizeBattleScarsMap(parsed.battleScars),
          regimentContribution: normalizeRegimentContribution(parsed.regimentContribution, base.regimentContribution),
          matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
          achievements: Array.isArray(parsed.achievements) ? parsed.achievements : []
        };
      }
    } catch (_err) {
      this.profile = createDefaultProfile();
    }

    const rankState = computeRankStateFromXp(this.profile.xp);
    this.profile.rank = rankState.rank;
    this.profile.prestige = rankState.prestige;
    return this.profile;
  }

  save() {
    const rankState = computeRankStateFromXp(this.profile.xp);
    this.profile.rank = rankState.rank;
    this.profile.prestige = rankState.prestige;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.profile));
    } catch (_err) {
      memoryStorageAdapter.setItem(this.storageKey, JSON.stringify(this.profile));
    }
    return this.profile;
  }

  reset(overrides = {}) {
    this.profile = createDefaultProfile(overrides);
    return this.save();
  }

  isVipActive() {
    return Boolean(this.profile.vipActive);
  }

  ownsCosmetic(cosmeticId) {
    if (!cosmeticId) return true;
    const raw = String(cosmeticId).trim();
    const lower = raw.toLowerCase();
    if (lower === 'default' || lower === 'standard issue' || lower === 'none') {
      return true;
    }
    const owned = Array.isArray(this.profile.ownedCosmetics) ? this.profile.ownedCosmetics : [];
    if (owned.some((id) => String(id).toLowerCase() === lower)) {
      return true;
    }
    const mappedId = COSMETIC_DISPLAY_NAME_TO_ID[lower];
    if (mappedId && owned.some((id) => String(id).toLowerCase() === mappedId.toLowerCase())) {
      return true;
    }
    return false;
  }

  /**
   * Requisition a 1-Sortie Temporary Contraband Prototype Weapon into contrabandLocker.
   * Spends 1 earned Contraband Token (preferred) or 150 AC Black-Market Requisition.
   */
  requisitionContrabandWeapon(weaponId = 'RANDOM', options = {}) {
    const spec = resolveTempWeaponSpec(weaponId);
    if (!spec) {
      return { ok: false, reason: 'UNKNOWN_CONTRABAND_WEAPON', weaponId };
    }

    const tokenCost = 1;
    const acCost = 150;
    let paymentUsed = null;

    if (options.payWithAC !== true && (this.profile.contrabandTokens || 0) >= tokenCost) {
      this.profile.contrabandTokens -= tokenCost;
      paymentUsed = 'CONTRABAND_TOKEN';
    } else if (this.profile.currencies.aegisCredits >= acCost) {
      this.profile.currencies.aegisCredits -= acCost;
      paymentUsed = 'AEGIS_CREDITS';
    } else {
      return {
        ok: false,
        reason: 'INSUFFICIENT_TOKENS_OR_AC',
        requiredTokens: tokenCost,
        requiredAC: acCost,
        availableTokens: this.profile.contrabandTokens || 0,
        availableAC: this.profile.currencies.aegisCredits
      };
    }

    const instanceId = `cb_${spec.id.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const entry = {
      instanceId,
      weaponId: spec.id,
      name: spec.name,
      durabilityShots: Number(spec.durabilityShots || 14),
      burnInSeconds: Number(spec.burnInSeconds || 90),
      source: paymentUsed,
      isTemporary: true,
      dropOnDeathLootable: true,
      acquiredAt: new Date().toISOString()
    };

    if (!Array.isArray(this.profile.contrabandLocker)) {
      this.profile.contrabandLocker = [];
    }
    this.profile.contrabandLocker.push(entry);
    if (!this.profile.equippedContrabandId) {
      this.profile.equippedContrabandId = entry.instanceId;
    }
    this.save();

    return {
      ok: true,
      entry,
      paymentUsed,
      remainingTokens: this.profile.contrabandTokens,
      remainingAC: this.profile.currencies.aegisCredits
    };
  }

  /**
   * Select a 1-sortie Temporary Prototype Weapon from contrabandLocker for next deployment.
   */
  equipContrabandForSortie(instanceIdOrWeaponId) {
    if (!instanceIdOrWeaponId || instanceIdOrWeaponId === 'none') {
      this.profile.equippedContrabandId = null;
      this.save();
      return { ok: true, equippedContrabandId: null, entry: null };
    }

    const locker = Array.isArray(this.profile.contrabandLocker) ? this.profile.contrabandLocker : [];
    const target = String(instanceIdOrWeaponId);
    const entry = locker.find(
      (item) => item.instanceId === target || String(item.weaponId).toUpperCase() === target.toUpperCase()
    );
    if (!entry) {
      return { ok: false, reason: 'CONTRABAND_NOT_IN_LOCKER', requested: instanceIdOrWeaponId };
    }

    this.profile.equippedContrabandId = entry.instanceId;
    this.save();
    return { ok: true, equippedContrabandId: entry.instanceId, entry };
  }

  /**
   * Consumes the equipped 1-sortie Temporary Contraband Weapon upon match deployment.
   * Full-Loot Competitive Rule: If killed in-match, enemies can loot & steal it from the corpse crate!
   */
  consumeEquippedContrabandOnDeploy() {
    const equippedId = this.profile.equippedContrabandId;
    if (!equippedId || !Array.isArray(this.profile.contrabandLocker)) {
      return null;
    }
    const idx = this.profile.contrabandLocker.findIndex((item) => item.instanceId === equippedId);
    if (idx === -1) {
      this.profile.equippedContrabandId = null;
      this.save();
      return null;
    }
    const [removed] = this.profile.contrabandLocker.splice(idx, 1);
    this.profile.equippedContrabandId = null;
    this.save();
    return {
      ...removed,
      consumed: true
    };
  }

  /**
   * Banks a stolen, scavenged, or surviving Temporary Prototype Weapon back into contrabandLocker on extraction!
   */
  bankExtractedTempWeapon(weaponId, remainingShots = null) {
    const spec = resolveTempWeaponSpec(weaponId);
    if (!spec) {
      return { ok: false, reason: 'UNKNOWN_TEMP_WEAPON', weaponId };
    }
    const shots = Math.max(1, Math.floor(Number(remainingShots ?? spec.durabilityShots) || spec.durabilityShots));
    const entry = {
      instanceId: `cb_loot_${spec.id.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      weaponId: spec.id,
      name: spec.name,
      durabilityShots: Math.min(spec.durabilityShots, shots),
      burnInSeconds: Number(spec.burnInSeconds || 90),
      source: 'EXTRACTED_CONTRABAND',
      isTemporary: true,
      dropOnDeathLootable: true,
      acquiredAt: new Date().toISOString()
    };
    if (!Array.isArray(this.profile.contrabandLocker)) {
      this.profile.contrabandLocker = [];
    }
    this.profile.contrabandLocker.push(entry);
    this._unlockAchievement('ACH_CONTRABAND_KINGPIN');
    this.save();
    return { ok: true, entry, lockerSize: this.profile.contrabandLocker.length };
  }

  /**
   * Unlocks one of the 12 Mythic Boss & Anomaly Relics (via Boss drop, Omega Wager, or spending 3 Relic Shards).
   */
  unlockMythicRelic(relicId, options = {}) {
    if (!Array.isArray(this.profile.unlockedRelics)) {
      this.profile.unlockedRelics = [];
    }
    let relic = MYTHIC_RELICS.find((r) => r.id === relicId || r.stageId === relicId);
    if (!relic && (!relicId || relicId === 'NEXT')) {
      relic = MYTHIC_RELICS.find((r) => !this.profile.unlockedRelics.includes(r.id)) || MYTHIC_RELICS[0];
    }
    if (!relic) {
      return { ok: false, reason: 'UNKNOWN_MYTHIC_RELIC', relicId };
    }

    if (this.profile.unlockedRelics.includes(relic.id)) {
      return {
        ok: true,
        alreadyUnlocked: true,
        relicId: relic.id,
        relic,
        totalUnlocked: this.profile.unlockedRelics.length
      };
    }

    if (options.spendShards === true) {
      if ((this.profile.relicShards || 0) < relic.shardCost) {
        return {
          ok: false,
          reason: 'INSUFFICIENT_RELIC_SHARDS',
          requiredShards: relic.shardCost,
          availableShards: this.profile.relicShards || 0
        };
      }
      this.profile.relicShards -= relic.shardCost;
    }

    this.profile.unlockedRelics.push(relic.id);
    if (relic.prestigeTitle && !this.profile.ownedCosmetics.includes(relic.prestigeTitle)) {
      this.profile.ownedCosmetics.push(relic.prestigeTitle);
    }
    this._unlockAchievement('ACH_MYTHIC_RELIC_HUNTER');
    if (this.profile.unlockedRelics.length >= 12) {
      this._unlockAchievement('ACH_ALL_12_SECTORS_DOMINATED');
    }
    this.save();

    return {
      ok: true,
      alreadyUnlocked: false,
      relicId: relic.id,
      relic,
      remainingShards: this.profile.relicShards,
      totalUnlocked: this.profile.unlockedRelics.length
    };
  }

  /**
   * Evaluates all 6 rotating Daily Tactical Contracts against match telemetry and grants bonus rewards.
   */
  evaluateContracts(matchStats = {}) {
    if (!this.profile.contractProgress || typeof this.profile.contractProgress !== 'object') {
      this.profile.contractProgress = createInitialContractProgress();
    }

    const vipMult = this.isVipActive() ? 1.25 : 1.0;
    const completedContracts = [];
    let totalMedalsAwarded = 0;
    let totalTokensAwarded = 0;
    let totalShardsAwarded = 0;
    let totalXpAwarded = 0;

    const metricValues = {
      coolantPurges: Math.max(0, Math.floor(Number(matchStats.coolantPurges ?? matchStats.purges ?? 0))),
      contrabandAcquired: Math.max(
        0,
        Math.floor(
          Number(
            matchStats.contrabandAcquired ??
              matchStats.contrabandStolen ??
              matchStats.contrabandExtracted ??
              (matchStats.extractedTempWeaponId ? 1 : 0)
          )
        )
      ),
      omegaWagerWon: matchStats.omegaWagerWon ? 1 : 0,
      mechBreachesOrKills: Math.max(
        0,
        Math.floor(Number((matchStats.rodeoBreaches ?? 0) + (matchStats.mechKills ?? 0)))
      ),
      combosTriggered: Math.max(0, Math.floor(Number(matchStats.combosTriggered ?? matchStats.combos ?? 0))),
      zpcOrBossScore:
        Math.max(0, Math.floor(Number(matchStats.zeroPointCores ?? matchStats.zpc ?? 0))) +
        (matchStats.bossDefeated ? 3 : 0)
    };

    for (const contract of DAILY_TACTICAL_CONTRACTS) {
      if (!this.profile.contractProgress[contract.id]) {
        this.profile.contractProgress[contract.id] = {
          id: contract.id,
          progress: 0,
          target: contract.target,
          completed: false,
          completions: 0
        };
      }
      const state = this.profile.contractProgress[contract.id];
      const delta = metricValues[contract.metric] || 0;
      if (delta <= 0 || state.completed) continue;

      state.progress = contract.singleMatch
        ? Math.max(state.progress, Math.min(contract.target, delta))
        : Math.min(contract.target, state.progress + delta);

      if (state.progress >= contract.target && !state.completed) {
        state.completed = true;
        state.completions = (state.completions || 0) + 1;

        const medals = Math.round(contract.rewards.warMedals * vipMult);
        const xp = Math.round(contract.rewards.xp * vipMult);
        const tokens = contract.rewards.contrabandTokens || 0;
        const shards = contract.rewards.relicShards || 0;

        this.profile.currencies.warMedals = Math.min(
          CURRENCY_CAPS.warMedals,
          this.profile.currencies.warMedals + medals
        );
        this.profile.contrabandTokens = (this.profile.contrabandTokens || 0) + tokens;
        this.profile.relicShards = (this.profile.relicShards || 0) + shards;
        this.profile.xp += xp;

        totalMedalsAwarded += medals;
        totalTokensAwarded += tokens;
        totalShardsAwarded += shards;
        totalXpAwarded += xp;
        completedContracts.push({
          id: contract.id,
          name: contract.name,
          rewardsGranted: { warMedals: medals, contrabandTokens: tokens, relicShards: shards, xp }
        });
      }
    }

    if (completedContracts.length > 0) {
      this.save();
    }

    return {
      completedContracts,
      totalMedalsAwarded,
      totalTokensAwarded,
      totalShardsAwarded,
      totalXpAwarded,
      contractProgress: { ...this.profile.contractProgress }
    };
  }

  async syncWithServer(baseUrl = '') {
    if (typeof fetch !== 'function') {
      return { synced: false, offline: true, reason: 'fetch_unavailable', profile: this.profile };
    }
    const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
    const endpoint = `${cleanBase}/api/profile`;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operatorName: this.profile.operatorName,
          profile: this.profile
        })
      });
      if (!response.ok) {
        return { synced: false, status: response.status, profile: this.profile };
      }
      const data = await response.json();
      if (data && data.profile && typeof data.profile === 'object' && (data.profile.xp || 0) > this.profile.xp) {
        this.profile = { ...this.profile, ...data.profile };
        this.save();
      }
      return { synced: true, profile: this.profile, serverResponse: data };
    } catch (err) {
      return {
        synced: false,
        offline: true,
        reason: err?.message || 'network_unavailable',
        profile: this.profile
      };
    }
  }

  applyMatchRewards(rewardBundle = {}) {
    const outcome = String(rewardBundle.outcome || (rewardBundle.extracted === false ? 'SQUAD_WIPED' : 'EXTRACTED')).toUpperCase();
    const isSuccess = outcome === 'EXTRACTED' || outcome === 'RAID_CLEARED' || outcome === 'VICTORY';
    const isWiped = outcome === 'SQUAD_WIPED' || outcome === 'DEFEAT';

    const vipActive = this.isVipActive() || rewardBundle.isVipPrime === true;
    const baseInsuranceRate = GAME_CONFIG?.blackboxInsuranceRate ?? 0.35;
    const insuranceRate = vipActive ? 0.50 : baseInsuranceRate;
    const vipAccelerator = vipActive && rewardBundle.vipMultiplierAlreadyApplied !== true ? 1.25 : 1.0;
    const weeklyCap = GAME_CONFIG?.weeklyAcCap ?? CURRENCY_CAPS.weeklyEarnedAC;

    const rawXp = Math.max(0, Math.round(Number(rewardBundle.xp ?? rewardBundle.xpEarned ?? 0) * vipAccelerator));
    const roleKey = String(rewardBundle.roleId || rewardBundle.role || this.profile.selectedRole || 'BREACHER').toUpperCase();
    const rawRoleXp = Math.max(0, Math.round(Number(rewardBundle.roleXp ?? Math.round(rawXp * 0.65))));

    let rawScrap = Math.max(0, Math.floor(Number(rewardBundle.salvageScrap ?? rewardBundle.scrap ?? 0)));
    let rawZPC = Math.max(0, Math.floor(Number(rewardBundle.zeroPointCores ?? rewardBundle.zpc ?? 0)));

    if (isWiped && rewardBundle.applyBlackboxInsurance === true) {
      rawScrap = Math.round(rawScrap * insuranceRate);
      rawZPC = 0;
    } else if (isWiped && rewardBundle.forceKeepZPC !== true && rewardBundle.zeroPointCores === undefined) {
      rawZPC = 0;
    }

    const requestedAC = Math.max(0, Math.floor(Number(rewardBundle.aegisCredits ?? rewardBundle.ac ?? 0)));
    const remainingWeeklyAC = Math.max(0, weeklyCap - (this.profile.weeklyEarnedAC || 0));
    const grantedAC = Math.min(requestedAC, remainingWeeklyAC);
    const acCappedByWeeklyLimit = requestedAC > grantedAC;

    const rawMedals = Math.max(
      0,
      Math.round(Number(rewardBundle.warMedals ?? rewardBundle.medals ?? 0) * vipAccelerator)
    );
    const srDelta = Math.trunc(Number(rewardBundle.srDelta ?? rewardBundle.rankedSRDelta ?? 0));

    // v2.0 Contraband Tokens, Relic Shards & Extracted Temp Weapon banking
    const bonusTokens = Math.max(
      0,
      Math.floor(Number(rewardBundle.contrabandTokens ?? (rewardBundle.omegaWagerWon ? 1 : 0)))
    );
    const bonusShards = Math.max(
      0,
      Math.floor(Number(rewardBundle.relicShards ?? (rewardBundle.omegaWagerWon ? 1 : 0)))
    );

    // 1. Update XP & Calibrated ~1.08M Quadratic Account Rank (1..100)
    const previousRank = this.profile.rank;
    this.profile.xp += rawXp;
    const rankState = computeRankStateFromXp(this.profile.xp);
    this.profile.rank = rankState.rank;
    this.profile.prestige = rankState.prestige;

    // 2. Update Squad Role Mastery (1..25)
    if (!this.profile.roleXp[roleKey] && this.profile.roleXp[roleKey] !== 0) {
      this.profile.roleXp[roleKey] = 0;
      this.profile.roleLevels[roleKey] = 1;
    }
    this.profile.roleXp[roleKey] += rawRoleXp;
    this.profile.roleLevels[roleKey] = computeRoleLevelFromXp(this.profile.roleXp[roleKey]);

    // 3. Update Currencies with Anti-Inflation Wallet Caps & 350 AC/week Field Scavenge Cap
    this.profile.currencies.salvageScrap = Math.min(
      CURRENCY_CAPS.salvageScrap,
      this.profile.currencies.salvageScrap + rawScrap
    );
    this.profile.currencies.zeroPointCores = Math.min(
      CURRENCY_CAPS.zeroPointCores,
      this.profile.currencies.zeroPointCores + rawZPC
    );
    this.profile.currencies.warMedals = Math.min(
      CURRENCY_CAPS.warMedals,
      this.profile.currencies.warMedals + rawMedals
    );
    this.profile.weeklyEarnedAC = (this.profile.weeklyEarnedAC || 0) + grantedAC;
    this.profile.currencies.aegisCredits += grantedAC;
    this.profile.contrabandTokens = (this.profile.contrabandTokens || 0) + bonusTokens;
    this.profile.relicShards = (this.profile.relicShards || 0) + bonusShards;

    if (isSuccess && rewardBundle.extractedTempWeaponId) {
      this.bankExtractedTempWeapon(
        rewardBundle.extractedTempWeaponId,
        rewardBundle.extractedTempWeaponShots ?? null
      );
    }
    if (isSuccess && rewardBundle.bossDefeated && rewardBundle.stageId) {
      this.unlockMythicRelic(String(rewardBundle.stageId).toLowerCase());
    }
    if (rewardBundle.omegaWagerWon) {
      this._unlockAchievement('ACH_PROTOCOL_OMEGA_GAMBLER');
      this.unlockMythicRelic('relic_treasury_omega_seal');
    }

    // 4. Update Protocol Trials Ranked SR
    this.profile.rankedSR = Math.max(0, (this.profile.rankedSR || 0) + srDelta);
    const currentRankTier = this.getRankTier();

    // 5. Update Regiment & 18-Sector Meridian Orbital Ring War Map Progress
    const stageKey = String(rewardBundle.stageId || 'tartarus').toLowerCase();
    const sectorPoints = isSuccess ? Math.max(2, 2 + rawZPC * 2) : 1;
    this.profile.regimentContribution.totalPoints += sectorPoints;
    this.profile.regimentContribution.cruiserTier = Math.min(
      5,
      1 + Math.floor(this.profile.regimentContribution.totalPoints / 50)
    );

    const matchingSectors = this.profile.regimentContribution.sectors.filter(
      (s) => s.stageKey === stageKey && s.progress < 100
    );
    const targetSector =
      matchingSectors[0] ||
      this.profile.regimentContribution.sectors.find((s) => s.progress < 100) ||
      this.profile.regimentContribution.sectors[0];

    if (targetSector) {
      targetSector.progress = Math.min(100, targetSector.progress + sectorPoints);
      targetSector.liberated = targetSector.progress >= 100;
    }

    // 6. Update Vanguard Frame Persistent Hull Survival Streak & Battle-Scar Patina
    const frameKey = String(rewardBundle.frameId || this.profile.equippedFrame || 'BULWARK').toUpperCase();
    if (!this.profile.battleScars[frameKey]) {
      this.profile.battleScars[frameKey] = createInitialBattleScars().BULWARK;
    }
    const scarState = this.profile.battleScars[frameKey];
    if (isSuccess) {
      scarState.streak += 1;
      scarState.totalExtractions += 1;
      scarState.maxStreak = Math.max(scarState.maxStreak || 0, scarState.streak);
    } else if (isWiped) {
      scarState.streak = 0;
    }
    const livePatina = getBattleScarPatinaForStreak(scarState.streak);
    const milestonePatina = getBattleScarPatinaForStreak(scarState.totalExtractions);
    scarState.patinaLevel = livePatina.level;
    scarState.unlockedPatinaLevel = Math.max(scarState.unlockedPatinaLevel || 0, milestonePatina.level);
    scarState.patinaName =
      scarState.displayMode === 'FACTORY_FRESH'
        ? BATTLE_SCAR_PATINAS[0].name
        : livePatina.name;

    // 7. Evaluate Daily Tactical Contracts & Achievements
    const contractEval =
      rewardBundle.evaluateContracts === false
        ? null
        : this.evaluateContracts({ ...rewardBundle, zeroPointCores: rawZPC });

    this._evaluateAchievements({ isSuccess, rawZPC, currentRankTier });

    const historyEntry = {
      timestamp: new Date().toISOString(),
      stageId: stageKey,
      outcome,
      roleId: roleKey,
      frameId: frameKey,
      vipActive,
      omegaWagerWon: Boolean(rewardBundle.omegaWagerWon),
      xpGranted: rawXp,
      scrapGranted: rawScrap,
      zpcGranted: rawZPC,
      acGranted: grantedAC,
      warMedalsGranted: rawMedals,
      contrabandTokensGranted: bonusTokens,
      relicShardsGranted: bonusShards,
      srDelta,
      rankedSR: this.profile.rankedSR
    };
    this.profile.matchHistory.unshift(historyEntry);
    if (this.profile.matchHistory.length > 50) {
      this.profile.matchHistory.length = 50;
    }

    this.save();

    return {
      outcome,
      vipActive,
      blackboxInsuranceRate: insuranceRate,
      xpGranted: rawXp,
      previousRank,
      newRank: this.profile.rank,
      leveledUp: this.profile.rank > previousRank,
      roleId: roleKey,
      newRoleLevel: this.profile.roleLevels[roleKey],
      scrapGranted: rawScrap,
      zpcGranted: rawZPC,
      acGranted: grantedAC,
      acCappedByWeeklyLimit,
      weeklyEarnedAC: this.profile.weeklyEarnedAC,
      warMedalsGranted: rawMedals,
      contrabandTokensGranted: bonusTokens,
      relicShardsGranted: bonusShards,
      completedContracts: contractEval ? contractEval.completedContracts : [],
      srDelta,
      newRankedSR: this.profile.rankedSR,
      rankTier: currentRankTier,
      battleScars: { ...scarState },
      sectorUpdated: targetSector ? { ...targetSector } : null
    };
  }

  equipAttachment(weaponId, slot, attachmentId) {
    if (!weaponId) {
      return { ok: false, reason: 'MISSING_WEAPON_ID' };
    }
    const normalizedSlot = normalizeSlotName(slot);

    if (!attachmentId || attachmentId === 'none') {
      if (this.profile.equippedAttachments[weaponId] && normalizedSlot) {
        delete this.profile.equippedAttachments[weaponId][normalizedSlot];
        this.save();
      }
      return { ok: true, weaponId, slot: normalizedSlot, attachmentId: null };
    }

    const attachment = ATTACHMENT_BENCH.find((item) => item.id === attachmentId);
    if (!attachment) {
      return { ok: false, reason: 'UNKNOWN_ATTACHMENT', attachmentId };
    }

    const targetSlot = normalizedSlot || attachment.slot;
    if (normalizedSlot && normalizeSlotName(attachment.slot) !== normalizedSlot) {
      return {
        ok: false,
        reason: 'SLOT_MISMATCH',
        expectedSlot: attachment.slot,
        providedSlot: slot
      };
    }

    if (!this.profile.equippedAttachments[weaponId]) {
      this.profile.equippedAttachments[weaponId] = {};
    }
    this.profile.equippedAttachments[weaponId][targetSlot] = attachment.id;
    this.save();

    return {
      ok: true,
      weaponId,
      slot: targetSlot,
      attachmentId: attachment.id,
      attachment
    };
  }

  craftHangarModule(frameId, moduleId) {
    const frameKey = String(frameId || '').toUpperCase();
    const frameModules = HANGAR_MODULES[frameKey];
    if (!frameModules) {
      return { ok: false, reason: 'UNKNOWN_FRAME', frameId };
    }

    const mod = frameModules.find((m) => m.id === moduleId);
    if (!mod) {
      return { ok: false, reason: 'UNKNOWN_MODULE', frameId: frameKey, moduleId };
    }

    if (!Array.isArray(this.profile.unlockedHangarModules[frameKey])) {
      this.profile.unlockedHangarModules[frameKey] = [];
    }
    if (!this.profile.equippedHangarModules[frameKey]) {
      this.profile.equippedHangarModules[frameKey] = {};
    }

    if (this.profile.unlockedHangarModules[frameKey].includes(mod.id)) {
      this.profile.equippedHangarModules[frameKey][mod.hardpoint] = mod.id;
      this.save();
      return {
        ok: true,
        alreadyUnlocked: true,
        frameId: frameKey,
        moduleId: mod.id,
        module: mod
      };
    }

    if (
      this.profile.currencies.salvageScrap < mod.costScrap ||
      this.profile.currencies.zeroPointCores < mod.costZPC
    ) {
      return {
        ok: false,
        reason: 'INSUFFICIENT_RESOURCES',
        requiredScrap: mod.costScrap,
        requiredZPC: mod.costZPC,
        availableScrap: this.profile.currencies.salvageScrap,
        availableZPC: this.profile.currencies.zeroPointCores
      };
    }

    this.profile.currencies.salvageScrap -= mod.costScrap;
    this.profile.currencies.zeroPointCores -= mod.costZPC;
    this.profile.unlockedHangarModules[frameKey].push(mod.id);
    this.profile.equippedHangarModules[frameKey][mod.hardpoint] = mod.id;

    this._unlockAchievement('ACH_HANGAR_IRONWRIGHT');
    this.save();

    return {
      ok: true,
      alreadyUnlocked: false,
      frameId: frameKey,
      moduleId: mod.id,
      module: mod,
      remainingCurrencies: { ...this.profile.currencies }
    };
  }

  getEffectiveWeaponStats(baseWeapon) {
    let resolvedBase = baseWeapon;
    if (typeof baseWeapon === 'string') {
      resolvedBase = WEAPONS?.[baseWeapon] ||
        (Array.isArray(WEAPONS) ? WEAPONS.find((w) => w.id === baseWeapon) : null);
    }
    if (!resolvedBase || typeof resolvedBase !== 'object') {
      return null;
    }

    const weaponId = resolvedBase.id;
    const equippedMap = (weaponId && this.profile.equippedAttachments?.[weaponId]) || {};
    const activeAttachments = [];

    let rangeMult = 1.0;
    let speedMult = 1.0;
    let heatMult = 1.0;
    let reloadMult = 1.0;
    let magMult = 1.0;
    let spreadMult = 1.0;
    let adsSpeedMult = 1.0;
    let acousticMult = 1.0;
    let mechWeakPointBonus = 0;
    let empDisruptionBonus = 0;
    let autoSpotTelemetry = false;
    let thermalVision = false;

    for (const attId of Object.values(equippedMap)) {
      const att = ATTACHMENT_BENCH.find((a) => a.id === attId);
      if (!att) continue;
      activeAttachments.push(att);
      const m = att.modifiers;
      rangeMult *= m.rangePxMultiplier ?? 1.0;
      speedMult *= m.projectileSpeedMultiplier ?? 1.0;
      heatMult *= m.heatPerShotMultiplier ?? 1.0;
      reloadMult *= m.reloadSecMultiplier ?? 1.0;
      magMult *= m.magSizeMultiplier ?? 1.0;
      spreadMult *= m.spreadMultiplier ?? 1.0;
      adsSpeedMult *= m.adsSpeedMultiplier ?? 1.0;
      acousticMult *= m.acousticRadiusMultiplier ?? 1.0;
      mechWeakPointBonus += m.mechWeakPointBonus ?? 0;
      empDisruptionBonus += m.empDisruptionBonus ?? 0;
      if (m.autoSpotTelemetry) autoSpotTelemetry = true;
      if (m.thermalVision) thermalVision = true;
    }

    // Strict Zero-Sum Permanent Weapon Invariant: damage, RPM, and AP tier never inflate!
    const baseDamage = Number(resolvedBase.damage ?? 28);
    const baseRpm = Number(resolvedBase.rpm ?? 600);
    const baseAp = Number(resolvedBase.ap ?? 2);
    const baseDps = Number(((baseDamage * baseRpm) / 60).toFixed(2));

    const baseMag = Number(resolvedBase.magSize ?? 30);
    const baseReload = Number(resolvedBase.reloadSec ?? 2.1);
    const baseRange = Number(resolvedBase.rangePx ?? 650);
    const baseOptimalRange = Number(resolvedBase.optimalRangePx ?? Math.round(baseRange * 0.6));
    const baseProjSpeed = Number(resolvedBase.projectileSpeed ?? 780);
    const baseHeat = Number(resolvedBase.heatPerShot ?? 2.5);
    const baseSpread = Number(resolvedBase.spreadDeg ?? resolvedBase.spread ?? 1.4);
    const baseAdsMs = Number(resolvedBase.adsMs ?? 210);
    const baseAcousticM = Number(resolvedBase.acousticRadiusMeters ?? 95);

    return {
      ...resolvedBase,
      damage: baseDamage,
      rpm: baseRpm,
      ap: baseAp,
      baseDps,
      effectiveDps: baseDps,
      dpsInflationPercent: 0,
      optimalRangePx: Math.round(baseOptimalRange * rangeMult),
      rangePx: Math.round(baseRange * rangeMult),
      projectileSpeed: Math.round(baseProjSpeed * speedMult),
      heatPerShot: Number((baseHeat * heatMult).toFixed(3)),
      magSize: Math.max(1, Math.round(baseMag * magMult)),
      reloadSec: Number((baseReload * reloadMult).toFixed(2)),
      spreadDeg: Number((baseSpread * spreadMult).toFixed(3)),
      adsMs: Math.round(baseAdsMs / adsSpeedMult),
      acousticRadiusMeters: Math.round(baseAcousticM * acousticMult),
      mechWeakPointBonus: Number(mechWeakPointBonus.toFixed(2)),
      empDisruptionBonus: Number(empDisruptionBonus.toFixed(2)),
      autoSpotTelemetry,
      thermalVision,
      activeAttachments
    };
  }

  getRankTier(srOverride = undefined) {
    const sr = Math.max(
      0,
      Math.floor(Number(srOverride !== undefined ? srOverride : this.profile.rankedSR) || 0)
    );
    let current = RANK_TIERS[0];
    for (const tier of RANK_TIERS) {
      if (sr >= tier.minSR) {
        current = tier;
      }
    }
    const nextTier = RANK_TIERS.find((t) => t.tier === current.tier + 1) || null;
    const progressToNext = nextTier
      ? Number(((sr - current.minSR) / (nextTier.minSR - current.minSR)).toFixed(4))
      : 1;

    return {
      ...current,
      currentSR: sr,
      nextTierName: nextTier ? nextTier.name : null,
      nextTierMinSR: nextTier ? nextTier.minSR : null,
      progressToNext
    };
  }

  donateToRegiment({ scrap = 0, cores = 0 } = {}) {
    const cleanScrap = Math.max(0, Math.floor(Number(scrap) || 0));
    const cleanCores = Math.max(0, Math.floor(Number(cores) || 0));
    if (
      cleanScrap > this.profile.currencies.salvageScrap ||
      cleanCores > this.profile.currencies.zeroPointCores
    ) {
      return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
    }
    this.profile.currencies.salvageScrap -= cleanScrap;
    this.profile.currencies.zeroPointCores -= cleanCores;
    this.profile.regimentContribution.donatedScrap += cleanScrap;
    this.profile.regimentContribution.donatedCores += cleanCores;
    const pts = Math.floor(cleanScrap / 500) + cleanCores * 3;
    this.profile.regimentContribution.totalPoints += pts;
    this.profile.regimentContribution.cruiserTier = Math.min(
      5,
      1 + Math.floor(this.profile.regimentContribution.totalPoints / 50)
    );
    this._unlockAchievement('ACH_REGIMENT_PATRON');
    this.save();
    return {
      ok: true,
      pointsAdded: pts,
      regimentContribution: { ...this.profile.regimentContribution }
    };
  }

  _unlockAchievement(achievementId) {
    if (!this.profile.achievements.includes(achievementId)) {
      this.profile.achievements.push(achievementId);
    }
  }

  _evaluateAchievements({ isSuccess, rawZPC, currentRankTier }) {
    if (isSuccess) {
      this._unlockAchievement('ACH_FIRST_EXTRACTION');
    }
    if (isSuccess && rawZPC > 0) {
      this._unlockAchievement('ACH_ZERO_POINT_EXTRACTOR');
    }
    if (this.profile.rank >= 20) {
      this._unlockAchievement('ACH_PROTOCOL_TRIALS_READY');
    }
    if (currentRankTier && currentRankTier.tier >= 4) {
      this._unlockAchievement('ACH_GOLD_TACTICIAN');
    }
    if (currentRankTier && currentRankTier.id === 'APEX_ARCHON') {
      this._unlockAchievement('ACH_APEX_ARCHON');
    }
  }
}

export const PROGRESSION_CONSTANTS_LINK = Object.freeze({
  rolesCount: ROLES ? Object.keys(ROLES).length : 4,
  framesCount: FRAMES ? Object.keys(FRAMES).length : 4,
  rank100CumulativeXp: getCumulativeXpForRank(100)
});
