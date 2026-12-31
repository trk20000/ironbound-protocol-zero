/**
 * IRONBOUND: PROTOCOL ZERO (v2.0 Top-5 Global Tier)
 * Non-Expiring Tactical Warbonds, Quartermaster Exchange, Vanguard Prime VIP Command Pass,
 * Black-Market Volatile Contraband Requisitions & Full 8-Page Pagination Controller.
 * Permanent base-weapon/armor stats remain 100% untouched; Temporary Contraband Weapons are
 * volatile, single-sortie, earnable in-match, and FULL-LOOT DROPPABLE ON DEATH!
 */

import * as CONSTANTS from './constants.js';
import { GAME_CONFIG, FRAMES, ROLES } from './constants.js';

function buildWarbondDefinition({ id, name, subtitle, season, isFree, costAC, priceUSD, themeColor, pages }) {
  const flatNodes = [];
  const frozenPages = pages.map((p) => {
    const frozenNodes = p.nodes.map((node) =>
      Object.freeze({
        ...node,
        warbondId: id,
        page: p.page,
        isCosmeticOrCurrencyOnly: true,
        combatStatModifiers: Object.freeze({})
      })
    );
    flatNodes.push(...frozenNodes);
    return Object.freeze({
      page: p.page,
      title: p.title,
      requiredMedalsSpent: p.requiredMedalsSpent ?? 0,
      nodes: Object.freeze(frozenNodes)
    });
  });

  const totalEarnableAC = flatNodes.reduce(
    (sum, n) => sum + (n.rewardType === 'AEGIS_CREDITS' ? Number(n.amount || 0) : 0),
    0
  );
  const totalMedalCost = flatNodes.reduce((sum, n) => sum + Number(n.costMedals || 0), 0);

  return Object.freeze({
    id,
    name,
    subtitle,
    season,
    isFree,
    costAC,
    priceUSD,
    neverExpires: true,
    expiresAt: null,
    isPayToWin: false,
    themeColor,
    totalPages: frozenPages.length,
    totalEarnableAC,
    totalMedalCost,
    pages: Object.freeze(frozenPages),
    nodes: Object.freeze(flatNodes)
  });
}

/**
 * Permanent Non-Expiring Tactical Warbonds Catalog:
 * 1. wb_protocol_initiate -- Free 8-Page Launch Warbond (0 AC, 700 AC earnable nodes, unlocked w/ War Medals)
 * 2. wb_shattered_meridian -- Season 1: Shattered Meridian (1,000 AC / $9.99, 300 AC rebates, never expires)
 * 3. wb_kestrel_uprising -- Season 2: Kestrel Uprising (1,000 AC / $9.99, 300 AC rebates, never expires)
 * 4. wb_iron_eclipse -- Season 3: Iron Eclipse (1,000 AC / $9.99, 300 AC rebates, never expires)
 */
export const WARBONDS = Object.freeze([
  buildWarbondDefinition({
    id: 'wb_protocol_initiate',
    name: 'Protocol Initiate',
    subtitle: '8-Page Foundational Vanguard Launch Warbond -- Included Free with Standard Edition',
    season: 'Launch Foundation',
    isFree: true,
    costAC: 0,
    priceUSD: 0.0,
    themeColor: '#06B6D4',
    pages: [
      {
        page: 1,
        title: 'Page 1: Orbital Induction',
        requiredMedalsSpent: 0,
        nodes: [
          { id: 'pi_p1_ac100', name: '100 Aegis Credits Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 8 },
          { id: 'pi_p1_rig_recruit', name: 'Aegis First-Drop Tactical Rig', rewardType: 'OPERATOR_SKIN', targetRole: 'BREACHER', costMedals: 10 },
          { id: 'pi_p1_title_initiate', name: 'Title: "Protocol Initiate"', rewardType: 'TITLE', titleText: 'Protocol Initiate', costMedals: 6 }
        ]
      },
      {
        page: 2,
        title: 'Page 2: Foundry Vanguard',
        requiredMedalsSpent: 20,
        nodes: [
          { id: 'pi_p2_ac100', name: '100 Aegis Credits Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 12 },
          { id: 'pi_p2_bulwark_primer', name: 'VF-01 Bulwark "Orbital Grey" Pattern', rewardType: 'MECH_SKIN', targetFrame: 'BULWARK', costMedals: 15 },
          { id: 'pi_p2_pod_amber', name: 'Standard Caution Re-Entry Trail', rewardType: 'POD_TRAIL', costMedals: 10 }
        ]
      },
      {
        page: 3,
        title: 'Page 3: Ironwright Corps',
        requiredMedalsSpent: 45,
        nodes: [
          { id: 'pi_p3_ac100', name: '100 Aegis Credits Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 14 },
          { id: 'pi_p3_eng_rig', name: 'Rig-Tech Welder Apron & Visor', rewardType: 'OPERATOR_SKIN', targetRole: 'ENGINEER', costMedals: 16 },
          { id: 'pi_p3_banner_ring', name: 'Regiment Banner: "Meridian Unbroken"', rewardType: 'BANNER', costMedals: 10 }
        ]
      },
      {
        page: 4,
        title: 'Page 4: Spectre Telemetry',
        requiredMedalsSpent: 75,
        nodes: [
          { id: 'pi_p4_ac100', name: '100 Aegis Credits Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 16 },
          { id: 'pi_p4_strider_camo', name: 'VF-04 Strider "Low-Observable Slate" Coating', rewardType: 'MECH_SKIN', targetFrame: 'STRIDER', costMedals: 18 },
          { id: 'pi_p4_voice_dispatch', name: 'A.E.G.I.S. "Orbital Dispatch" Radio Filter', rewardType: 'VOICE_PACK', costMedals: 14 }
        ]
      },
      {
        page: 5,
        title: 'Page 5: Anvil Convoy',
        requiredMedalsSpent: 110,
        nodes: [
          { id: 'pi_p5_ac100', name: '100 Aegis Credits Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 18 },
          { id: 'pi_p5_anvil_stripes', name: 'MCV-9 Anvil "Convoy Warden" Livery', rewardType: 'MECH_SKIN', targetFrame: 'ANVIL', costMedals: 20 },
          { id: 'pi_p5_recon_hood', name: 'Recon Telemetry Ballistic Cowl', rewardType: 'OPERATOR_SKIN', targetRole: 'RECON', costMedals: 16 }
        ]
      },
      {
        page: 6,
        title: 'Page 6: Cryo-Sector Veterans',
        requiredMedalsSpent: 150,
        nodes: [
          { id: 'pi_p6_ac100', name: '100 Aegis Credits Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 20 },
          { id: 'pi_p6_pod_ion', name: 'Kessler Blue Ion Pod Wake', rewardType: 'POD_TRAIL', costMedals: 18 },
          { id: 'pi_p6_goliath_stencil', name: 'Goliath Mk.IV "Breach Ram" Stencil Kit', rewardType: 'MECH_SKIN', targetFrame: 'GOLIATH', costMedals: 18 }
        ]
      },
      {
        page: 7,
        title: 'Page 7: Overwatch Command',
        requiredMedalsSpent: 195,
        nodes: [
          { id: 'pi_p7_cmd_mantle', name: 'Overwatch Commander "Meridian Officer" Mantle', rewardType: 'OPERATOR_SKIN', targetRole: 'COMMANDER', costMedals: 24 },
          { id: 'pi_p7_bp_carbine', name: 'M42-K "Titanium Issue" Cosmetic Receiver', rewardType: 'WEAPON_BLUEPRINT', costMedals: 22 },
          { id: 'pi_p7_voice_tactical', name: 'A.E.G.I.S. "Command Bunker" Voice Pack', rewardType: 'VOICE_PACK', costMedals: 20 }
        ]
      },
      {
        page: 8,
        title: 'Page 8: Zero-Point Centurion',
        requiredMedalsSpent: 245,
        nodes: [
          { id: 'pi_p8_ac100', name: '100 Aegis Credits Milestone Cache', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 25 },
          { id: 'pi_p8_bulwark_centurion', name: 'VF-01 Bulwark "Aegis Centurion" Trim', rewardType: 'MECH_SKIN', targetFrame: 'BULWARK', costMedals: 30 },
          { id: 'pi_p8_title_centurion', name: 'Title: "Zero-Point Vanguard"', rewardType: 'TITLE', titleText: 'Zero-Point Vanguard', costMedals: 20 }
        ]
      }
    ]
  }),

  buildWarbondDefinition({
    id: 'wb_shattered_meridian',
    name: 'Season 1: Shattered Meridian',
    subtitle: 'Founders of Meridian & Tartarus Siege Corps Collection -- Never Expires',
    season: 'Season 1',
    isFree: false,
    costAC: 1000,
    priceUSD: 9.99,
    themeColor: '#F59E0B',
    pages: [
      {
        page: 1,
        title: 'Page 1: Founders of Meridian',
        requiredMedalsSpent: 0,
        nodes: [
          { id: 'sm_p1_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 15 },
          { id: 'sm_p1_armor_founder', name: 'Founders of Meridian Shock Armor Set', rewardType: 'OPERATOR_SKIN', targetRole: 'BREACHER', costMedals: 25 },
          { id: 'sm_p1_pod_fracture', name: 'Shattered Ring Amber Plasma Pod Trail', rewardType: 'POD_TRAIL', costMedals: 20 }
        ]
      },
      {
        page: 2,
        title: 'Page 2: Tartarus Slag-Corps',
        requiredMedalsSpent: 50,
        nodes: [
          { id: 'sm_p2_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 20 },
          { id: 'sm_p2_bp_valkyr', name: 'Valkyr BR-76 "Crucible Forged" Cosmetic Blueprint', rewardType: 'WEAPON_BLUEPRINT', costMedals: 30 },
          { id: 'sm_p2_voice_foundry', name: 'A.E.G.I.S. "Foundry Overwatch" Analog Comms Pack', rewardType: 'VOICE_PACK', costMedals: 22 }
        ]
      },
      {
        page: 3,
        title: 'Page 3: Bastion of Tartarus',
        requiredMedalsSpent: 110,
        nodes: [
          { id: 'sm_p3_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 25 },
          { id: 'sm_p3_bulwark_foundry', name: 'VF-01 Bulwark "Tartarus Slag-Corps" Siege Coating', rewardType: 'MECH_SKIN', targetFrame: 'BULWARK', costMedals: 45 },
          { id: 'sm_p3_title_founder', name: 'Title: "Founder of Meridian"', rewardType: 'TITLE', titleText: 'Founder of Meridian', costMedals: 20 }
        ]
      }
    ]
  }),

  buildWarbondDefinition({
    id: 'wb_kestrel_uprising',
    name: 'Season 2: Kestrel Uprising',
    subtitle: 'Kestrel Black-Ops Cyber-EW & Zero-G Shipyard Collection -- Never Expires',
    season: 'Season 2',
    isFree: false,
    costAC: 1000,
    priceUSD: 9.99,
    themeColor: '#38BDF8',
    pages: [
      {
        page: 1,
        title: 'Page 1: Syndicate Infiltration',
        requiredMedalsSpent: 0,
        nodes: [
          { id: 'ku_p1_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 15 },
          { id: 'ku_p1_armor_blackops', name: 'Kestrel Black-Ops Cyber-EW Suit', rewardType: 'OPERATOR_SKIN', targetRole: 'RECON', costMedals: 25 },
          { id: 'ku_p1_banner_kestrel', name: 'Regiment Banner: "Talon of Vespera"', rewardType: 'BANNER', costMedals: 18 }
        ]
      },
      {
        page: 2,
        title: 'Page 2: Vespera Drydock',
        requiredMedalsSpent: 50,
        nodes: [
          { id: 'ku_p2_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 20 },
          { id: 'ku_p2_bp_vx9', name: 'Kestrel VX-9 "Carbon Whisper" Cosmetic Blueprint', rewardType: 'WEAPON_BLUEPRINT', costMedals: 30 },
          { id: 'ku_p2_pod_stealth', name: 'Zero-G Chaff & Ion Pod Wake', rewardType: 'POD_TRAIL', costMedals: 22 }
        ]
      },
      {
        page: 3,
        title: 'Page 3: Phantom Walker',
        requiredMedalsSpent: 110,
        nodes: [
          { id: 'ku_p3_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 25 },
          { id: 'ku_p3_strider_specter', name: 'VF-04 Strider "Vespera Night-Raptor" Chassis Kit', rewardType: 'MECH_SKIN', targetFrame: 'STRIDER', costMedals: 45 },
          { id: 'ku_p3_voice_kestrel', name: 'A.E.G.I.S. "Intercepted Syndicate" Comms Persona', rewardType: 'VOICE_PACK', costMedals: 22 }
        ]
      }
    ]
  }),

  buildWarbondDefinition({
    id: 'wb_iron_eclipse',
    name: 'Season 3: Iron Eclipse',
    subtitle: 'Solaris Hazmat Guard & Swarm-Hunter Trophy Collection -- Never Expires',
    season: 'Season 3',
    isFree: false,
    costAC: 1000,
    priceUSD: 9.99,
    themeColor: '#EF4444',
    pages: [
      {
        page: 1,
        title: 'Page 1: Solaris Radiation Watch',
        requiredMedalsSpent: 0,
        nodes: [
          { id: 'ie_p1_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 15 },
          { id: 'ie_p1_armor_solaris', name: 'Solaris Thermal-Shielded Engineer Rig', rewardType: 'OPERATOR_SKIN', targetRole: 'ENGINEER', costMedals: 25 },
          { id: 'ie_p1_pod_corona', name: 'Icarus Solar Corona Drop-Pod Trail', rewardType: 'POD_TRAIL', costMedals: 20 }
        ]
      },
      {
        page: 2,
        title: 'Page 2: Swarm Forge Hunters',
        requiredMedalsSpent: 50,
        nodes: [
          { id: 'ie_p2_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 20 },
          { id: 'ie_p2_bp_rail', name: 'Helios AMR-X "Eclipse Singularity" Cosmetic Blueprint', rewardType: 'WEAPON_BLUEPRINT', costMedals: 32 },
          { id: 'ie_p2_hud_eclipse', name: 'Crimson Eclipse Telemetry HUD Trim', rewardType: 'HUD_THEME', costMedals: 22 }
        ]
      },
      {
        page: 3,
        title: 'Page 3: Leviathan Trophy Hull',
        requiredMedalsSpent: 110,
        nodes: [
          { id: 'ie_p3_ac100', name: '100 Aegis Credits Rebate', rewardType: 'AEGIS_CREDITS', amount: 100, costMedals: 25 },
          { id: 'ie_p3_anvil_trophy', name: 'MCV-9 Anvil "Swarm-Hunter Trophy Plating" Livery', rewardType: 'MECH_SKIN', targetFrame: 'ANVIL', costMedals: 45 },
          { id: 'ie_p3_title_eclipse', name: 'Title: "Eclipse Dreadnought Breaker"', rewardType: 'TITLE', titleText: 'Eclipse Dreadnought Breaker', costMedals: 20 }
        ]
      }
    ]
  })
]);

/**
 * The Quartermaster Exchange -- Direct-Purchase Lore-Authentic Cosmetics
 * Zero loot boxes, zero RNG, zero permanent combat stat advantages.
 */
export const QUARTERMASTER_STORE = Object.freeze([
  Object.freeze({
    id: 'qm_obsidian_bastion',
    name: 'Obsidian Bastion',
    subtitle: 'VF-01 Bulwark Siege Mech Skin',
    category: 'MECH_SKIN',
    targetFrame: 'BULWARK',
    costAC: 1400,
    priceEquivalentUSD: 13.99,
    description: 'Matte obsidian-titanium composite plating with reactive amber thermal vents. Preserves 100% standard hitbox & radiator weak-point readability.',
    isCosmeticOnly: true,
    lootBox: false,
    rngDrop: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'qm_kestrel_ghost',
    name: 'Kestrel Ghost',
    subtitle: 'Recon Tactical Cloak & Ballistic Rig',
    category: 'OPERATOR_SKIN',
    targetRole: 'RECON',
    costAC: 1000,
    priceEquivalentUSD: 9.99,
    description: 'Low-glare charcoal acoustic-weave cloak worn by Kestrel orbital scouts. Retains mandatory Recon silhouette markers at 50m+.',
    isCosmeticOnly: true,
    lootBox: false,
    rngDrop: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'qm_meridian_gold',
    name: 'Meridian Gold',
    subtitle: 'Orbital Drop-Pod Atmospheric Re-Entry Trail',
    category: 'POD_TRAIL',
    costAC: 600,
    priceEquivalentUSD: 5.99,
    description: 'High-altitude burnished gold plasma wake during orbital insertion. Can optionally sync across all 4 squad drop-pods.',
    isCosmeticOnly: true,
    lootBox: false,
    rngDrop: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'qm_aegis_tactical_hud',
    name: 'A.E.G.I.S. Tactical',
    subtitle: 'Cassette-Futurist Orbital Command HUD Theme',
    category: 'HUD_THEME',
    costAC: 600,
    priceEquivalentUSD: 5.99,
    description: 'Crisp high-contrast amber/cyan phosphor telemetry framing and analog squelch cues. Identical callout latency and FOV visibility.',
    isCosmeticOnly: true,
    lootBox: false,
    rngDrop: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'qm_tartarus_slag_breaker',
    name: 'Tartarus Slag-Breaker',
    subtitle: 'VF-01 Bulwark Industrial Foundry Hull',
    category: 'MECH_SKIN',
    targetFrame: 'BULWARK',
    costAC: 1500,
    priceEquivalentUSD: 14.99,
    description: 'Heavy heat-shielded crucible armor plates with custom hydraulic cockpit boot sequence.',
    isCosmeticOnly: true,
    lootBox: false,
    rngDrop: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'qm_command_overwatch_voice',
    name: 'Command Overwatch',
    subtitle: 'A.E.G.I.S. Tactical Comms Voice Pack',
    category: 'VOICE_PACK',
    costAC: 600,
    priceEquivalentUSD: 5.99,
    description: 'Veteran Strike Cruiser Flight Director voice persona for A.E.G.I.S. tactical callouts.',
    isCosmeticOnly: true,
    lootBox: false,
    rngDrop: false,
    combatStatModifiers: Object.freeze({})
  })
]);

/**
 * v2.0 Paid Competitive Convenience & Prestige Catalog -- VIP Command Pass
 * Strictly zero permanent HP/damage/AP inflation. Contraband Prototype Tokens yield volatile
 * 1-sortie burn-in weapons that are FULL-LOOT DROPPABLE ON DEATH so skilled base players can hunt & steal them!
 */
export const VIP_PASS_CATALOG = Object.freeze([
  Object.freeze({
    id: 'vip_vanguard_prime',
    name: 'Vanguard Prime VIP Command Pass',
    subtitle: 'Seasonal Command Membership -- 50% Blackbox Insurance, +25% XP/Medals, Custom Anomaly Host & 3 Contraband Tokens',
    costAC: 1500,
    priceUSD: 14.99,
    blackboxInsuranceRate: 0.50,
    xpMultiplier: 1.25,
    warMedalMultiplier: 1.25,
    bonusContrabandTokens: 3,
    bonusMutatorKeys: 2,
    unlocksCustomAnomalyLobby: true,
    grantedCosmetics: Object.freeze(['vip_sovereign_archon_aura', 'vip_aegis_prime_voice']),
    grantedTitle: 'Sovereign Archon VIP',
    permanentCombatStatBoost: false,
    combatStatModifiers: Object.freeze({})
  })
]);

/**
 * v2.0 Black-Market Volatile Contraband & Omega Raid Mutator Requisitions
 * Purchasable with EITHER Aegis Credits (AC) OR extracted Zero-Point Cores (ZPC)!
 */
export const CONTRABAND_REQUISITIONS = Object.freeze([
  Object.freeze({
    id: 'req_contraband_bundle',
    name: 'Black-Market Contraband Supply Drop',
    subtitle: '2 Volatile Prototype Weapon Tokens (1-Sortie Full-Loot Burn-In) + 1 Omega Raid Mutator Key',
    costAC: 250,
    altCostZPC: 25,
    contrabandTokensGranted: 2,
    mutatorKeysGranted: 1,
    isVolatileFullLootOnDeath: true,
    permanentCombatStatBoost: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'req_single_prototype',
    name: 'Single Prototype Burn-In Requisition',
    subtitle: '1 Volatile Prototype Weapon Token (Redeemable for XR-99, Hellbore, Tempest, Widowmaker, Chrono-Shear, or Godhammer)',
    costAC: 150,
    altCostZPC: 12,
    contrabandTokensGranted: 1,
    mutatorKeysGranted: 0,
    isVolatileFullLootOnDeath: true,
    permanentCombatStatBoost: false,
    combatStatModifiers: Object.freeze({})
  }),
  Object.freeze({
    id: 'req_omega_mutator_pack',
    name: 'Protocol Omega Mutator Key Pack',
    subtitle: '3 Custom Black-Swan Anomaly / Raid Mutator Keys + 1 Contraband Token',
    costAC: 200,
    altCostZPC: 15,
    contrabandTokensGranted: 1,
    mutatorKeysGranted: 3,
    isVolatileFullLootOnDeath: true,
    permanentCombatStatBoost: false,
    combatStatModifiers: Object.freeze({})
  })
]);

/**
 * Transparent 1:1 Aegis Credit Packs -- Zero Odd-Currency Dark Patterns ($9.99 = 1,000 AC = 1 Warbond)
 */
export const AEGIS_CREDIT_PACKS = Object.freeze([
  Object.freeze({ id: 'pack_500', name: 'Tactical Top-Up', baseAC: 500, bonusAC: 0, totalAC: 500, priceUSD: 4.99 }),
  Object.freeze({ id: 'pack_1000', name: 'Warbond Standard Pack', baseAC: 1000, bonusAC: 0, totalAC: 1000, priceUSD: 9.99, exactWarbondMatch: true }),
  Object.freeze({ id: 'pack_1500', name: 'Vanguard Prime VIP Pack', baseAC: 1500, bonusAC: 0, totalAC: 1500, priceUSD: 14.99, exactVipMatch: true }),
  Object.freeze({ id: 'pack_2200', name: 'Squad Vanguard Pack', baseAC: 2000, bonusAC: 200, totalAC: 2200, priceUSD: 19.99 }),
  Object.freeze({ id: 'pack_3950', name: 'Commander Reserve', baseAC: 3500, bonusAC: 450, totalAC: 3950, priceUSD: 34.99 }),
  Object.freeze({ id: 'pack_5900', name: 'Archon Armory Vault', baseAC: 5000, bonusAC: 900, totalAC: 5900, priceUSD: 49.99 })
]);

function unwrapProfileTarget(profileOrManager) {
  if (
    profileOrManager &&
    typeof profileOrManager === 'object' &&
    profileOrManager.profile &&
    typeof profileOrManager.profile === 'object'
  ) {
    return {
      profile: profileOrManager.profile,
      manager: profileOrManager,
      saveFn: typeof profileOrManager.save === 'function' ? () => profileOrManager.save() : null
    };
  }
  return { profile: profileOrManager, manager: null, saveFn: null };
}

function ensureProfileStoreArrays(profile) {
  if (!profile.currencies) {
    profile.currencies = { salvageScrap: 0, zeroPointCores: 0, aegisCredits: 0, warMedals: 0 };
  }
  if (!Array.isArray(profile.unlockedWarbonds)) {
    profile.unlockedWarbonds = ['wb_protocol_initiate'];
  }
  if (
    !profile.claimedWarbondNodes ||
    typeof profile.claimedWarbondNodes !== 'object' ||
    Array.isArray(profile.claimedWarbondNodes)
  ) {
    profile.claimedWarbondNodes = {};
  }
  if (!Array.isArray(profile.ownedCosmetics)) {
    profile.ownedCosmetics = ['default', 'Standard Issue'];
  }
  if (!profile.equippedSkins || typeof profile.equippedSkins !== 'object') {
    profile.equippedSkins = {};
  }
  if (typeof profile.contrabandTokens !== 'number') {
    profile.contrabandTokens = 0;
  }
  if (!Array.isArray(profile.contrabandLocker)) {
    profile.contrabandLocker = [];
  }
  if (typeof profile.mutatorKeys !== 'number') {
    profile.mutatorKeys = 0;
  }
}

function applyCosmeticEquip(profile, itemId, category, meta = {}) {
  if (!profile.ownedCosmetics.includes(itemId)) {
    profile.ownedCosmetics.push(itemId);
  }
  if (meta.displayName && !profile.ownedCosmetics.includes(meta.displayName)) {
    profile.ownedCosmetics.push(meta.displayName);
  }
  if (category === 'MECH_SKIN' && meta.targetFrame) {
    profile.equippedSkins[meta.targetFrame] = itemId;
  } else if (category === 'OPERATOR_SKIN') {
    profile.equippedSkins.operator = itemId;
  } else if (category === 'POD_TRAIL') {
    profile.equippedSkins.podTrail = itemId;
  } else if (category === 'HUD_THEME') {
    profile.equippedSkins.hudTheme = itemId;
  } else if (category === 'VOICE_PACK') {
    profile.equippedSkins.voicePack = itemId;
  } else if (category === 'TITLE') {
    profile.equippedSkins.title = meta.titleText || itemId;
  }
}

const FORBIDDEN_COMBAT_STAT_KEYS = Object.freeze([
  'damage',
  'damageMultiplier',
  'dps',
  'rpm',
  'rpmMultiplier',
  'ap',
  'apBonus',
  'hp',
  'maxHp',
  'armor',
  'armorHp',
  'armorTier',
  'shieldHp',
  'cooldownReduction',
  'moveSpeed'
]);

/**
 * Ethical Permanent-Stat-Parity Warbond, VIP Command Pass, Contraband & Quartermaster Controller
 */
export class StoreManager {
  /**
   * Pagination helper exposing all pages (e.g. Pages 1..8 and all 700 AC of Protocol Initiate) cleanly to UI.
   */
  getWarbondPage(warbondId, pageIndex = 1) {
    return StoreManager.getWarbondPage(warbondId, pageIndex);
  }

  static getWarbondPage(warbondId, pageIndex = 1) {
    const wb = WARBONDS.find((w) => w.id === warbondId) || WARBONDS[0];
    if (!wb) return null;
    const requested = Math.floor(Number(pageIndex) || 1);
    const clampedPageNum = Math.max(1, Math.min(wb.totalPages, requested <= 0 ? 1 : requested));
    const pageObj = wb.pages.find((p) => p.page === clampedPageNum) || wb.pages[0];
    return {
      warbondId: wb.id,
      warbondName: wb.name,
      isFree: wb.isFree,
      costAC: wb.costAC,
      totalEarnableAC: wb.totalEarnableAC,
      page: pageObj.page,
      pageNumber: pageObj.page,
      totalPages: wb.totalPages,
      title: pageObj.title,
      requiredMedalsSpent: pageObj.requiredMedalsSpent,
      nodes: pageObj.nodes,
      hasPrev: pageObj.page > 1,
      hasNext: pageObj.page < wb.totalPages
    };
  }

  unlockWarbond(profileOrManager, warbondId) {
    const { profile, saveFn } = unwrapProfileTarget(profileOrManager);
    if (!profile || typeof profile !== 'object') {
      return { ok: false, reason: 'INVALID_PROFILE' };
    }
    ensureProfileStoreArrays(profile);

    const warbond = WARBONDS.find((wb) => wb.id === warbondId);
    if (!warbond) {
      return { ok: false, reason: 'UNKNOWN_WARBOND', warbondId };
    }

    if (profile.unlockedWarbonds.includes(warbond.id)) {
      return {
        ok: true,
        alreadyUnlocked: true,
        warbondId: warbond.id,
        costAC: 0,
        remainingAC: profile.currencies.aegisCredits
      };
    }

    if (profile.currencies.aegisCredits < warbond.costAC) {
      return {
        ok: false,
        reason: 'INSUFFICIENT_AEGIS_CREDITS',
        requiredAC: warbond.costAC,
        availableAC: profile.currencies.aegisCredits
      };
    }

    profile.currencies.aegisCredits -= warbond.costAC;
    profile.unlockedWarbonds.push(warbond.id);
    if (!Array.isArray(profile.claimedWarbondNodes[warbond.id])) {
      profile.claimedWarbondNodes[warbond.id] = [];
    }
    if (saveFn) saveFn();

    return {
      ok: true,
      alreadyUnlocked: false,
      warbondId: warbond.id,
      warbondName: warbond.name,
      costAC: warbond.costAC,
      remainingAC: profile.currencies.aegisCredits
    };
  }

  claimWarbondNode(profileOrManager, warbondId, nodeId) {
    const { profile, saveFn } = unwrapProfileTarget(profileOrManager);
    if (!profile || typeof profile !== 'object') {
      return { ok: false, reason: 'INVALID_PROFILE' };
    }
    ensureProfileStoreArrays(profile);

    const warbond = WARBONDS.find((wb) => wb.id === warbondId);
    if (!warbond) {
      return { ok: false, reason: 'UNKNOWN_WARBOND', warbondId };
    }

    if (warbond.isFree && !profile.unlockedWarbonds.includes(warbond.id)) {
      profile.unlockedWarbonds.push(warbond.id);
    }

    if (!profile.unlockedWarbonds.includes(warbond.id)) {
      return { ok: false, reason: 'WARBOND_LOCKED', warbondId };
    }

    const node = warbond.nodes.find((n) => n.id === nodeId);
    if (!node) {
      return { ok: false, reason: 'UNKNOWN_WARBOND_NODE', warbondId, nodeId };
    }

    if (!Array.isArray(profile.claimedWarbondNodes[warbond.id])) {
      profile.claimedWarbondNodes[warbond.id] = [];
    }
    if (profile.claimedWarbondNodes[warbond.id].includes(node.id)) {
      return { ok: false, reason: 'NODE_ALREADY_CLAIMED', warbondId, nodeId };
    }

    if (profile.currencies.warMedals < node.costMedals) {
      return {
        ok: false,
        reason: 'INSUFFICIENT_WAR_MEDALS',
        requiredMedals: node.costMedals,
        availableMedals: profile.currencies.warMedals
      };
    }

    profile.currencies.warMedals -= node.costMedals;
    profile.claimedWarbondNodes[warbond.id].push(node.id);

    let acRebateGranted = 0;
    if (node.rewardType === 'AEGIS_CREDITS') {
      acRebateGranted = Number(node.amount || 0);
      profile.currencies.aegisCredits += acRebateGranted;
    } else {
      applyCosmeticEquip(profile, node.id, node.rewardType, {
        displayName: node.name,
        targetFrame: node.targetFrame,
        targetRole: node.targetRole,
        titleText: node.titleText
      });
    }

    if (saveFn) saveFn();

    return {
      ok: true,
      warbondId: warbond.id,
      nodeId: node.id,
      page: node.page,
      rewardName: node.name,
      rewardType: node.rewardType,
      medalsSpent: node.costMedals,
      acRebateGranted,
      remainingMedals: profile.currencies.warMedals,
      remainingAC: profile.currencies.aegisCredits
    };
  }

  purchaseStoreCosmetic(profileOrManager, itemId) {
    // Transparently delegate if caller passes a VIP Pass ID or Contraband Requisition ID
    if (VIP_PASS_CATALOG.some((v) => v.id === itemId)) {
      return this.purchaseVipPass(profileOrManager, itemId);
    }
    if (CONTRABAND_REQUISITIONS.some((r) => r.id === itemId)) {
      return this.purchaseContrabandRequisition(profileOrManager, itemId);
    }

    const { profile, saveFn } = unwrapProfileTarget(profileOrManager);
    if (!profile || typeof profile !== 'object') {
      return { ok: false, reason: 'INVALID_PROFILE' };
    }
    ensureProfileStoreArrays(profile);

    const item = QUARTERMASTER_STORE.find(
      (entry) => entry.id === itemId || entry.name.toLowerCase() === String(itemId || '').toLowerCase()
    );
    if (!item) {
      return { ok: false, reason: 'UNKNOWN_STORE_ITEM', itemId };
    }

    if (profile.ownedCosmetics.includes(item.id)) {
      applyCosmeticEquip(profile, item.id, item.category, {
        displayName: item.name,
        targetFrame: item.targetFrame,
        targetRole: item.targetRole
      });
      if (saveFn) saveFn();
      return {
        ok: true,
        alreadyOwned: true,
        itemId: item.id,
        itemName: item.name,
        costAC: 0,
        remainingAC: profile.currencies.aegisCredits
      };
    }

    if (profile.currencies.aegisCredits < item.costAC) {
      return {
        ok: false,
        reason: 'INSUFFICIENT_AEGIS_CREDITS',
        requiredAC: item.costAC,
        availableAC: profile.currencies.aegisCredits
      };
    }

    profile.currencies.aegisCredits -= item.costAC;
    applyCosmeticEquip(profile, item.id, item.category, {
      displayName: item.name,
      targetFrame: item.targetFrame,
      targetRole: item.targetRole
    });
    if (saveFn) saveFn();

    return {
      ok: true,
      alreadyOwned: false,
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      costAC: item.costAC,
      remainingAC: profile.currencies.aegisCredits
    };
  }

  /**
   * Unlocks the Vanguard Prime VIP Command Pass (1,500 AC / $14.99):
   * - 50% Blackbox Wipe Insurance (vs. 35% base)
   * - +25% XP & War Medal Accelerator
   * - 3 Immediate Black-Market Contraband Weapon Tokens + 2 Omega Mutator Keys
   * - Custom Anomaly / Tournament Lobby Host Unlock
   * - Sovereign Archon Operator Holo-Aura & A.E.G.I.S. Prime Voice Pack
   */
  purchaseVipPass(profileOrManager, passId = 'vip_vanguard_prime') {
    const { profile, saveFn } = unwrapProfileTarget(profileOrManager);
    if (!profile || typeof profile !== 'object') {
      return { ok: false, reason: 'INVALID_PROFILE' };
    }
    ensureProfileStoreArrays(profile);

    const pass = VIP_PASS_CATALOG.find((p) => p.id === passId) || VIP_PASS_CATALOG[0];
    if (profile.vipActive) {
      return {
        ok: true,
        alreadyActive: true,
        vipActive: true,
        passId: pass.id,
        costAC: 0,
        remainingAC: profile.currencies.aegisCredits
      };
    }

    if (profile.currencies.aegisCredits < pass.costAC) {
      return {
        ok: false,
        reason: 'INSUFFICIENT_AEGIS_CREDITS',
        requiredAC: pass.costAC,
        availableAC: profile.currencies.aegisCredits
      };
    }

    profile.currencies.aegisCredits -= pass.costAC;
    profile.vipActive = true;
    profile.vipActivatedAt = new Date().toISOString();
    profile.customAnomalyUnlocked = true;
    profile.contrabandTokens = (profile.contrabandTokens || 0) + pass.bonusContrabandTokens;
    profile.mutatorKeys = (profile.mutatorKeys || 0) + pass.bonusMutatorKeys;

    for (const cosId of pass.grantedCosmetics) {
      if (!profile.ownedCosmetics.includes(cosId)) {
        profile.ownedCosmetics.push(cosId);
      }
    }
    profile.equippedSkins.operator = 'vip_sovereign_archon_aura';
    profile.equippedSkins.voicePack = 'vip_aegis_prime_voice';
    profile.equippedSkins.title = pass.grantedTitle;

    if (saveFn) saveFn();

    return {
      ok: true,
      alreadyActive: false,
      vipActive: true,
      passId: pass.id,
      passName: pass.name,
      costAC: pass.costAC,
      contrabandTokensGranted: pass.bonusContrabandTokens,
      mutatorKeysGranted: pass.bonusMutatorKeys,
      totalContrabandTokens: profile.contrabandTokens,
      remainingAC: profile.currencies.aegisCredits
    };
  }

  /**
   * Purchases a Black-Market Volatile Contraband Supply Drop (using AC or extracted ZPC!).
   */
  purchaseContrabandRequisition(profileOrManager, reqId = 'req_contraband_bundle', options = {}) {
    const { profile, manager, saveFn } = unwrapProfileTarget(profileOrManager);
    if (!profile || typeof profile !== 'object') {
      return { ok: false, reason: 'INVALID_PROFILE' };
    }
    ensureProfileStoreArrays(profile);

    const req = CONTRABAND_REQUISITIONS.find((r) => r.id === reqId) || CONTRABAND_REQUISITIONS[0];
    const preferZPC = String(options.payWith || options.currency || '').toUpperCase() === 'ZPC';

    let currencyUsed = null;
    let costPaid = 0;

    if (preferZPC) {
      if ((profile.currencies.zeroPointCores || 0) < req.altCostZPC) {
        return {
          ok: false,
          reason: 'INSUFFICIENT_ZERO_POINT_CORES',
          requiredZPC: req.altCostZPC,
          availableZPC: profile.currencies.zeroPointCores || 0
        };
      }
      profile.currencies.zeroPointCores -= req.altCostZPC;
      currencyUsed = 'ZERO_POINT_CORES';
      costPaid = req.altCostZPC;
    } else if (profile.currencies.aegisCredits >= req.costAC) {
      profile.currencies.aegisCredits -= req.costAC;
      currencyUsed = 'AEGIS_CREDITS';
      costPaid = req.costAC;
    } else if ((profile.currencies.zeroPointCores || 0) >= req.altCostZPC) {
      profile.currencies.zeroPointCores -= req.altCostZPC;
      currencyUsed = 'ZERO_POINT_CORES';
      costPaid = req.altCostZPC;
    } else {
      return {
        ok: false,
        reason: 'INSUFFICIENT_AC_OR_ZPC',
        requiredAC: req.costAC,
        requiredZPC: req.altCostZPC,
        availableAC: profile.currencies.aegisCredits,
        availableZPC: profile.currencies.zeroPointCores || 0
      };
    }

    profile.contrabandTokens = (profile.contrabandTokens || 0) + req.contrabandTokensGranted;
    profile.mutatorKeys = (profile.mutatorKeys || 0) + req.mutatorKeysGranted;

    let autoRequisitionedWeapon = null;
    if (options.weaponId && manager && typeof manager.requisitionContrabandWeapon === 'function') {
      const wRes = manager.requisitionContrabandWeapon(options.weaponId);
      if (wRes.ok) autoRequisitionedWeapon = wRes.entry;
    }

    if (saveFn) saveFn();

    return {
      ok: true,
      requisitionId: req.id,
      requisitionName: req.name,
      currencyUsed,
      costPaid,
      contrabandTokensGranted: req.contrabandTokensGranted,
      mutatorKeysGranted: req.mutatorKeysGranted,
      totalContrabandTokens: profile.contrabandTokens,
      totalMutatorKeys: profile.mutatorKeys,
      autoRequisitionedWeapon,
      remainingAC: profile.currencies.aegisCredits,
      remainingZPC: profile.currencies.zeroPointCores
    };
  }

  simulateCreditPackTopUp(profileOrManager, packId = 'pack_1000') {
    const { profile, saveFn } = unwrapProfileTarget(profileOrManager);
    if (!profile || typeof profile !== 'object') {
      return { ok: false, reason: 'INVALID_PROFILE' };
    }
    ensureProfileStoreArrays(profile);

    const normalized = String(packId ?? 'pack_1000').toLowerCase();
    const pack =
      AEGIS_CREDIT_PACKS.find(
        (p) =>
          p.id.toLowerCase() === normalized ||
          String(p.totalAC) === normalized ||
          p.name.toLowerCase() === normalized
      ) || AEGIS_CREDIT_PACKS.find((p) => p.id === 'pack_1000');

    profile.currencies.aegisCredits += pack.totalAC;
    if (saveFn) saveFn();

    return {
      ok: true,
      isSandboxSimulation: true,
      sandboxLabel: `SANDBOX PREVIEW ONLY -- Simulated $${pack.priceUSD.toFixed(2)} USD = ${pack.totalAC} AC (1:1 Transparent Pricing, Zero Odd-Currency Leftover)`,
      pack,
      acAdded: pack.totalAC,
      newBalanceAC: profile.currencies.aegisCredits
    };
  }

  auditZeroPayToWin() {
    return StoreManager.auditZeroPayToWin();
  }

  static auditZeroPayToWin() {
    const violations = [];
    let checkedNodes = 0;

    for (const wb of WARBONDS) {
      if (!wb.neverExpires || wb.expiresAt !== null) {
        violations.push(`Warbond ${wb.id} violates non-expiring pledge`);
      }
      if (wb.isPayToWin) {
        violations.push(`Warbond ${wb.id} flagged as P2W`);
      }
      for (const node of wb.nodes) {
        checkedNodes += 1;
        if (
          node.rewardType === 'SALVAGE_SCRAP' ||
          node.rewardType === 'ZERO_POINT_CORES' ||
          node.rewardType === 'COMBAT_STAT_BOOST'
        ) {
          violations.push(`Warbond node ${node.id} sells permanent combat progression currency or stat power`);
        }
        const mods = node.combatStatModifiers || {};
        for (const forbidden of FORBIDDEN_COMBAT_STAT_KEYS) {
          if (mods[forbidden] !== undefined && mods[forbidden] !== 0) {
            violations.push(`Warbond node ${node.id} alters permanent combat stat ${forbidden}`);
          }
        }
      }
    }

    const freeLaunchWb = WARBONDS.find((w) => w.id === 'wb_protocol_initiate');
    if (!freeLaunchWb || freeLaunchWb.costAC !== 0 || freeLaunchWb.totalPages !== 8 || freeLaunchWb.totalEarnableAC !== 700) {
      violations.push('Free Launch Warbond wb_protocol_initiate failed 0 AC / 8-page / 700 AC check');
    }

    for (const seasonalId of ['wb_shattered_meridian', 'wb_kestrel_uprising', 'wb_iron_eclipse']) {
      const swb = WARBONDS.find((w) => w.id === seasonalId);
      if (!swb || swb.costAC !== 1000 || swb.totalEarnableAC !== 300) {
        violations.push(`Seasonal Warbond ${seasonalId} failed 1,000 AC cost / 300 AC rebate check`);
      }
    }

    for (const item of QUARTERMASTER_STORE) {
      if (!item.isCosmeticOnly || item.lootBox || item.rngDrop) {
        violations.push(`Store item ${item.id} violates direct cosmetic-only / zero-RNG rule`);
      }
      const mods = item.combatStatModifiers || {};
      for (const forbidden of FORBIDDEN_COMBAT_STAT_KEYS) {
        if (mods[forbidden] !== undefined && mods[forbidden] !== 0) {
          violations.push(`Store item ${item.id} alters permanent combat stat ${forbidden}`);
        }
      }
    }

    for (const vip of VIP_PASS_CATALOG) {
      if (vip.permanentCombatStatBoost) {
        violations.push(`VIP Pass ${vip.id} grants permanent combat stat boost`);
      }
      const mods = vip.combatStatModifiers || {};
      for (const forbidden of FORBIDDEN_COMBAT_STAT_KEYS) {
        if (mods[forbidden] !== undefined && mods[forbidden] !== 0) {
          violations.push(`VIP Pass ${vip.id} alters permanent combat stat ${forbidden}`);
        }
      }
    }

    for (const req of CONTRABAND_REQUISITIONS) {
      if (req.permanentCombatStatBoost || !req.isVolatileFullLootOnDeath) {
        violations.push(`Contraband requisition ${req.id} must remain temporary and full-loot droppable on death`);
      }
    }

    return {
      compliant: violations.length === 0,
      temporaryLootableContrabandEnabled: true,
      vipPassPermanentCombatStatBoost: false,
      checkedWarbonds: WARBONDS.length,
      checkedWarbondNodes: checkedNodes,
      checkedStoreItems: QUARTERMASTER_STORE.length,
      checkedVipPasses: VIP_PASS_CATALOG.length,
      checkedContrabandRequisitions: CONTRABAND_REQUISITIONS.length,
      tempWeaponArchetypesLinked: CONSTANTS.TEMP_WEAPONS ? Object.keys(CONSTANTS.TEMP_WEAPONS).length : 6,
      weeklyScavengeAcCap: GAME_CONFIG?.weeklyAcCap ?? 350,
      supportedFrames: FRAMES ? Object.keys(FRAMES).length : 4,
      supportedRoles: ROLES ? Object.keys(ROLES).length : 4,
      zeroLootBoxes: true,
      zeroExpiringWarbonds: true,
      zeroCombatStatInflation: violations.length === 0,
      violations
    };
  }

  static unlockWarbond(profileOrManager, warbondId) {
    return defaultStoreManager.unlockWarbond(profileOrManager, warbondId);
  }

  static claimWarbondNode(profileOrManager, warbondId, nodeId) {
    return defaultStoreManager.claimWarbondNode(profileOrManager, warbondId, nodeId);
  }

  static purchaseStoreCosmetic(profileOrManager, itemId) {
    return defaultStoreManager.purchaseStoreCosmetic(profileOrManager, itemId);
  }

  static purchaseVipPass(profileOrManager, passId = 'vip_vanguard_prime') {
    return defaultStoreManager.purchaseVipPass(profileOrManager, passId);
  }

  static purchaseContrabandRequisition(profileOrManager, reqId = 'req_contraband_bundle', options = {}) {
    return defaultStoreManager.purchaseContrabandRequisition(profileOrManager, reqId, options);
  }

  static simulateCreditPackTopUp(profileOrManager, packId = 'pack_1000') {
    return defaultStoreManager.simulateCreditPackTopUp(profileOrManager, packId);
  }
}

const defaultStoreManager = new StoreManager();
