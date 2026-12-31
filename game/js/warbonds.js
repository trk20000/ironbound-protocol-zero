/**
 * IRONBOUND: PROTOCOL ZERO — Non-Expiring Tactical Warbonds & Quartermaster Cosmetic Exchange
 * Implements d:\Game\docs\03_Progression_Monetization_and_Steam_Launch.md
 * Philosophy: "Earn Every Edge. Pay Only for Identity. Zero FOMO. Zero Pay-to-Win."
 */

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
 * 1. wb_protocol_initiate — Free 8-Page Launch Warbond (0 AC, 700 AC earnable nodes, unlocked w/ War Medals)
 * 2. wb_shattered_meridian — Season 1: Shattered Meridian (1,000 AC / $9.99, 300 AC rebates, never expires)
 * 3. wb_kestrel_uprising — Season 2: Kestrel Uprising (1,000 AC / $9.99, 300 AC rebates, never expires)
 * 4. wb_iron_eclipse — Season 3: Iron Eclipse (1,000 AC / $9.99, 300 AC rebates, never expires)
 */
export const WARBONDS = Object.freeze([
  buildWarbondDefinition({
    id: 'wb_protocol_initiate',
    name: 'Protocol Initiate',
    subtitle: '8-Page Foundational Vanguard Launch Warbond — Included Free with Standard Edition',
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
    subtitle: 'Founders of Meridian & Tartarus Siege Corps Collection — Never Expires',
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
    subtitle: 'Kestrel Black-Ops Cyber-EW & Zero-G Shipyard Collection — Never Expires',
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
    subtitle: 'Solaris Hazmat Guard & Swarm-Hunter Trophy Collection — Never Expires',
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
 * The Quartermaster Exchange — Direct-Purchase Lore-Authentic Cosmetics
 * Zero loot boxes, zero RNG, zero rotating FOMO manipulation, 0% Pay-to-Win combat stats.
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
 * Transparent 1:1 Aegis Credit Packs — Zero Odd-Currency Dark Patterns ($9.99 = 1,000 AC = 1 Warbond)
 */
export const AEGIS_CREDIT_PACKS = Object.freeze([
  Object.freeze({ id: 'pack_500', name: 'Tactical Top-Up', baseAC: 500, bonusAC: 0, totalAC: 500, priceUSD: 4.99 }),
  Object.freeze({ id: 'pack_1000', name: 'Warbond Standard Pack', baseAC: 1000, bonusAC: 0, totalAC: 1000, priceUSD: 9.99, exactWarbondMatch: true }),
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
      saveFn: typeof profileOrManager.save === 'function' ? () => profileOrManager.save() : null
    };
  }
  return { profile: profileOrManager, saveFn: null };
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
    profile.ownedCosmetics = [];
  }
  if (!profile.equippedSkins || typeof profile.equippedSkins !== 'object') {
    profile.equippedSkins = {};
  }
}

function applyCosmeticEquip(profile, itemId, category, meta = {}) {
  if (!profile.ownedCosmetics.includes(itemId)) {
    profile.ownedCosmetics.push(itemId);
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
  'moveSpeed',
  'extractionInsuranceBonus'
]);

/**
 * Ethical Zero-P2W Warbond & Quartermaster Storefront Controller
 */
export class StoreManager {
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

    // Free launch warbond is auto-unlocked at 0 AC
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

    // Spend strictly earned War Medals (play-to-claim; never purchasable with real money)
    profile.currencies.warMedals -= node.costMedals;
    profile.claimedWarbondNodes[warbond.id].push(node.id);

    let acRebateGranted = 0;
    if (node.rewardType === 'AEGIS_CREDITS') {
      acRebateGranted = Number(node.amount || 0);
      profile.currencies.aegisCredits += acRebateGranted;
    } else {
      applyCosmeticEquip(profile, node.id, node.rewardType, {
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
      rewardName: node.name,
      rewardType: node.rewardType,
      medalsSpent: node.costMedals,
      acRebateGranted,
      remainingMedals: profile.currencies.warMedals,
      remainingAC: profile.currencies.aegisCredits
    };
  }

  purchaseStoreCosmetic(profileOrManager, itemId) {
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
      ) || AEGIS_CREDIT_PACKS[1]; // Default: $9.99 = 1,000 AC exact 1:1 Warbond pack

    profile.currencies.aegisCredits += pack.totalAC;
    if (saveFn) saveFn();

    return {
      ok: true,
      isSandboxSimulation: true,
      sandboxLabel: `SANDBOX PREVIEW ONLY — Simulated $${pack.priceUSD.toFixed(2)} USD = ${pack.totalAC} AC (1:1 Transparent Pricing, Zero Odd-Currency Leftover)`,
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
          violations.push(`Warbond node ${node.id} sells combat progression currency or stat power`);
        }
        const mods = node.combatStatModifiers || {};
        for (const forbidden of FORBIDDEN_COMBAT_STAT_KEYS) {
          if (mods[forbidden] !== undefined && mods[forbidden] !== 0) {
            violations.push(`Warbond node ${node.id} alters combat stat ${forbidden}`);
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
          violations.push(`Store item ${item.id} alters combat stat ${forbidden}`);
        }
      }
    }

    return {
      compliant: violations.length === 0,
      checkedWarbonds: WARBONDS.length,
      checkedWarbondNodes: checkedNodes,
      checkedStoreItems: QUARTERMASTER_STORE.length,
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

  static simulateCreditPackTopUp(profileOrManager, packId = 'pack_1000') {
    return defaultStoreManager.simulateCreditPackTopUp(profileOrManager, packId);
  }
}

const defaultStoreManager = new StoreManager();

