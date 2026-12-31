// IRONBOUND: PROTOCOL ZERO -- Vanguard Frames, Support Rigs, T-Watt Economy & Rodeo Counterplay
// Implements Chapter 02 GDD Section 3.1-3.3 (Native ES Module for Browser & Node.js >=20)

import * as Constants from './constants.js';
import { PALETTE, SCALE, GAME_CONFIG, FRAMES, WEAPONS } from './constants.js';
import { computeArmorDamage } from './ballistics.js';
import { createLootableContrabandCrate, resolveTempWeaponSpec } from './entities.js';

const PX_PER_M = Number(SCALE) || 10;

const HANGAR_MODULE_EFFECTS = {
  vortex_capacitor: { shieldArcMultiplier: 1.25, vortexDurationMultiplier: 1.25, vortexReturnMultiplier: 1.15, activeShieldMoveMultiplier: 0.88 },
  mod_bulwark_vortex_capacitor: { shieldArcMultiplier: 1.25, vortexDurationMultiplier: 1.25, vortexReturnMultiplier: 1.15, activeShieldMoveMultiplier: 0.88 },
  siege_mortar: { indirectMortarMode: true, reactorHeatMultiplier: 1.18 },
  mod_bulwark_siege_mortar: { indirectMortarMode: true, reactorHeatMultiplier: 1.18 },
  reactive_skirt: { armorBonusMultiplier: 1.2, legStaggerMultiplier: 0.65, moveSpeedMultiplier: 0.9 },
  myomer_skirts: { armorBonusMultiplier: 1.2, legStaggerMultiplier: 0.65, moveSpeedMultiplier: 0.9 },
  mod_bulwark_myomer_skirts: { armorBonusMultiplier: 1.2, legStaggerMultiplier: 0.65, moveSpeedMultiplier: 0.9 },
  ecm_stealth: { radarSignatureMultiplier: 0.5, shieldCapacityMultiplier: 0.75 },
  mod_strider_ecm_stealth: { radarSignatureMultiplier: 0.5, shieldCapacityMultiplier: 0.75 },
  high_g_jets: { dashDistanceMultiplier: 1.28, jumpCooldownMultiplier: 0.8, dashHeatMultiplier: 1.22 },
  mod_strider_high_g_jets: { dashDistanceMultiplier: 1.28, jumpCooldownMultiplier: 0.8, dashHeatMultiplier: 1.22 },
  nightjar_uplink: { laserPaintAutoLock: true, secondaryCooldownMultiplier: 1.16 },
  mod_strider_nightjar_uplink: { laserPaintAutoLock: true, secondaryCooldownMultiplier: 1.16 },
  trophy_dome: { bonusTrophyCharges: 2, moveSpeedMultiplier: 0.9 },
  mod_anvil_trophy_dome: { bonusTrophyCharges: 2, moveSpeedMultiplier: 0.9 },
  weld_crane: { auraMechRepairPerSec: 65, turretCoolingMultiplier: 0.85 },
  mod_anvil_weld_crane: { auraMechRepairPerSec: 65, turretCoolingMultiplier: 0.85 },
  blackbox_relay: { rebootChannelMultiplier: 0.75, emSignatureMultiplier: 1.25 },
  mod_anvil_blackbox_relay: { rebootChannelMultiplier: 0.75, emSignatureMultiplier: 1.25 },
  thermite_plow: { wallBreachBonus: 0.35, turnRateMultiplier: 0.85 },
  mod_goliath_thermite_plow: { wallBreachBonus: 0.35, turnRateMultiplier: 0.85 },
  armored_cradle: { armorBonusMultiplier: 1.25, zpcSplashShield: true, loadedSpeedMultiplier: 0.88 },
  mod_goliath_armored_cradle: { armorBonusMultiplier: 1.25, zpcSplashShield: true, loadedSpeedMultiplier: 0.88 },
  hive_telemetry: { scanConeMultiplier: 1.3, batteryDurationMultiplier: 0.85 },
  mod_goliath_hive_telemetry: { scanConeMultiplier: 1.3, batteryDurationMultiplier: 0.85 }
};

function normalizeHangarModulesInput(rawModules, frameType) {
  if (!rawModules) return [];
  if (Array.isArray(rawModules)) return rawModules;
  if (typeof rawModules === 'object') {
    const forFrame = rawModules[frameType] || rawModules[String(frameType).toLowerCase()];
    if (Array.isArray(forFrame)) return forFrame;
    if (typeof forFrame === 'object' && forFrame !== null) return Object.values(forFrame).filter(Boolean);
    return Object.values(rawModules).flat().filter(Boolean);
  }
  return [];
}

export const FRAME_SPECS = {
  BULWARK: {
    id: 'BULWARK',
    code: 'VF-01',
    name: 'VF-01 "Bulwark" Heavy Siege Mech',
    category: 'HEAVY',
    costTWatts: 950,
    commanderCostTWatts: 855,
    dropCooldownSec: 180,
    heightMeters: 5.4,
    vaultRestricted: true, // > 2.6m bulkhead limit!
    hp: 4800,
    armorHp: 1600, // Frontal AP4 ablative glacis plate
    shieldHp: 0,
    frontArmorTier: 4,
    flankArmorTier: 3,
    rearArmorTier: 2,
    walkSpeedMps: 4.4,
    dashSpeedMps: 7.2,
    radiusPx: 26,
    crewCapacity: 4, // 1 Pilot + 1 Dorsal Pintle Tech + 2 Exterior Breach Stirrups
    reactorSec: 300,
    primaryWeapon: {
      id: 'ROTARY_35MM',
      name: 'Twin 35mm Rotary Autocannon',
      damage: 55,
      ap: 3,
      rpm: 420,
      projectileSpeed: 880,
      rangePx: 850,
      heatPerShot: 1.6
    },
    secondaryName: 'Magnetic Vortex Shield & Seismic Stomp',
    parts: {
      rearRadiator: { name: 'Rear Dorsal Radiator Fins', hp: 950, maxHp: 950, armorTier: 2 },
      leftKnee: { name: 'Left Knee Myomer Actuator', hp: 800, maxHp: 800, armorTier: 3 },
      rightKnee: { name: 'Right Knee Myomer Actuator', hp: 800, maxHp: 800, armorTier: 3 },
      opticsPod: { name: 'Crown Optical Sensor Pod', hp: 600, maxHp: 600, armorTier: 3 }
    }
  },
  STRIDER: {
    id: 'STRIDER',
    code: 'VF-04',
    name: 'VF-04 "Strider" Recon Walker',
    category: 'HEAVY',
    costTWatts: 750,
    commanderCostTWatts: 675,
    dropCooldownSec: 140,
    heightMeters: 4.2,
    vaultRestricted: true, // > 2.6m bulkhead limit!
    hp: 2400,
    armorHp: 600, // AP3 plating
    shieldHp: 400, // Regenerating energy shield
    frontArmorTier: 3,
    flankArmorTier: 3,
    rearArmorTier: 2,
    walkSpeedMps: 9.8,
    dashSpeedMps: 22.0, // Vector Jump-Jets (22m horizontal leap)
    radiusPx: 20,
    crewCapacity: 2, // 1 Pilot + 1 Rear Recon EW Tandem Saddle
    reactorSec: 270,
    primaryWeapon: {
      id: 'HELIOS_XL_RAILGUN',
      name: 'Helios-XL Coil-Railgun',
      damage: 680,
      ap: 5,
      rpm: 52,
      projectileSpeed: 1800,
      rangePx: 1500,
      heatPerShot: 18.0
    },
    secondaryName: '6-Tube Micro-Seeker Pod & Vector Jump-Jets',
    parts: {
      pelvisGyro: { name: 'Pelvis Gyro-Stabilizer Ring', hp: 700, maxHp: 700, armorTier: 2 },
      jumpNacelles: { name: 'Twin Jump-Jet Thruster Nacelles', hp: 1100, maxHp: 1100, armorTier: 2 }
    }
  },
  ANVIL: {
    id: 'ANVIL',
    code: 'MCV-9',
    name: 'MCV-9 "Anvil" Squad Command APC',
    category: 'SUPPORT',
    costTWatts: 650,
    commanderCostTWatts: 585,
    dropCooldownSec: 130,
    heightMeters: 3.2,
    vaultRestricted: true, // > 2.6m bulkhead limit!
    hp: 5500,
    armorHp: 2000, // Side-Skirt & Sloped V-Hull AP4
    shieldHp: 0,
    frontArmorTier: 4,
    flankArmorTier: 4,
    rearArmorTier: 3,
    walkSpeedMps: 18.5,
    dashSpeedMps: 18.5,
    radiusPx: 30,
    crewCapacity: 4, // Full 4-Station Squad Interior + Reboot Suite + 2-ZPC Shielded Rack
    reactorSec: 420,
    primaryWeapon: {
      id: 'CHAIN_GUN_30MM',
      name: 'Remote 30mm HE-Frag Chain-Gun',
      damage: 75,
      ap: 3,
      rpm: 300,
      projectileSpeed: 840,
      rangePx: 900,
      heatPerShot: 2.0
    },
    secondaryName: 'Siege Anchor FOB, Blackbox Reboot Relay & Coaxial EMP',
    parts: {
      rearRamp: { name: 'Rear Hydraulic Troop Ramp', hp: 900, maxHp: 900, armorTier: 3 },
      crowsTurret: { name: 'Roof CROWS Sensor Turret', hp: 650, maxHp: 650, armorTier: 3 },
      driveCapacitor: { name: 'Undercarriage Drive Capacitor', hp: 800, maxHp: 800, armorTier: 3 }
    }
  },
  GOLIATH: {
    id: 'GOLIATH',
    code: 'MK-IV',
    name: 'Goliath Mk.IV Crawler & HIVE-12 Swarm',
    category: 'SUPPORT',
    autonomous: true,
    availablePhase1: true,
    costTWatts: 300,
    commanderCostTWatts: 270,
    dropCooldownSec: 75,
    heightMeters: 1.1,
    vaultRestricted: false, // 1.1m < 2.6m! Fits inside all CQB Zero-Point Core Vaults!
    hp: 1800,
    armorHp: 600, // AP4 Front Dozer Shield
    shieldHp: 0,
    frontArmorTier: 4,
    flankArmorTier: 2,
    rearArmorTier: 1, // Vulnerable rear battery pack (2.0x crit)
    walkSpeedMps: 5.2,
    dashSpeedMps: 6.8,
    radiusPx: 14,
    crewCapacity: 0,
    reactorSec: 180,
    primaryWeapon: {
      id: 'HIVE_12_SWARM',
      name: 'HIVE-12 Loitering Micro-Drone Swarm',
      damage: 55,
      ap: 3,
      rpm: 180,
      projectileSpeed: 640,
      rangePx: 500,
      heatPerShot: 0
    },
    secondaryName: 'Cargo Mule / 1,100 AP5 Demolition Ram / Med-Evac Drag Sled',
    parts: {
      rearBattery: { name: 'Rear Field Battery Pack', hp: 500, maxHp: 500, armorTier: 1 }
    }
  }
};

let nextMechSeq = 1;

function normalizeAngle(angle) {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function angleDiff(a, b) {
  return Math.abs(normalizeAngle(a - b));
}

function distSq(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

function resolveFrameSpec(frameType) {
  const key = String(frameType || 'BULWARK').toUpperCase();
  const base = FRAME_SPECS[key] || FRAME_SPECS.BULWARK;
  const ext = (FRAMES && FRAMES[key]) || {};
  return {
    ...base,
    name: ext.name || base.name,
    costTWatts: Number(ext.tWattCost ?? ext.cost) || base.costTWatts,
    hp: Number(ext.hp) || base.hp,
    armorHp: Number(ext.armorHp ?? ext.armor) || base.armorHp,
    shieldHp: Number(ext.shieldHp ?? ext.shield ?? base.shieldHp) || 0,
    heightMeters: Number(ext.heightMeters ?? ext.height) || base.heightMeters,
    vaultRestricted:
      ext.vaultRestricted !== undefined
        ? Boolean(ext.vaultRestricted)
        : (Number(ext.heightMeters ?? base.heightMeters) >= 2.6)
  };
}

export class VanguardFrame {
  constructor(configOrType = {}, argTeam, argX, argY) {
    let cfg = {};
    if (typeof configOrType === 'object' && configOrType !== null) {
      cfg = configOrType;
    } else {
      cfg = { frameType: configOrType, team: argTeam, x: argX, y: argY };
    }

    const spec = resolveFrameSpec(cfg.frameType || cfg.type || 'BULWARK');

    this.id = cfg.id || `mech_${spec.id.toLowerCase()}_${nextMechSeq++}`;
    this.frameType = spec.id;
    this.type = spec.id;
    this.isMech = true;
    this.code = spec.code;
    this.name = spec.name;
    this.category = spec.category;
    this.team = cfg.team || 'PLAYER';
    this.autonomous = Boolean(spec.autonomous);

    this.heightMeters = spec.heightMeters;
    this.vaultRestricted = spec.vaultRestricted; // true for BULWARK, STRIDER, ANVIL; false for 1.1m GOLIATH

    this.x = Number(cfg.x) || 0;
    this.y = Number(cfg.y) || 0;
    this.vx = 0;
    this.vy = 0;
    this.angle = Number(cfg.angle) || 0;
    this.turretAngle = this.angle;
    this.radius = Number(cfg.radius) || spec.radiusPx;

    this.maxHp = spec.hp;
    this.hp = cfg.hp !== undefined ? Number(cfg.hp) : this.maxHp;
    this.maxArmorHp = spec.armorHp;
    this.armorHp = cfg.armorHp !== undefined ? Number(cfg.armorHp) : this.maxArmorHp;
    this.ablativeIntact = this.armorHp > 0;

    this.maxShieldHp = spec.shieldHp;
    this.shieldHp = cfg.shieldHp !== undefined ? Number(cfg.shieldHp) : this.maxShieldHp;

    this.frontArmorTier = spec.frontArmorTier;
    this.flankArmorTier = spec.flankArmorTier;
    this.rearArmorTier = spec.rearArmorTier;
    this.armorTier = this.frontArmorTier;

    this.walkSpeedPx = spec.walkSpeedMps * PX_PER_M;
    this.dashSpeedPx = spec.dashSpeedMps * PX_PER_M;

    this.crewCapacity = spec.crewCapacity;
    this.crew = []; // Array of Operator instances currently embarked
    this.pilotId = null;

    this.maxReactorSec = spec.reactorSec;
    this.reactorSec = cfg.reactorSec !== undefined ? Number(cfg.reactorSec) : this.maxReactorSec;
    this.heat = 0;
    this.overheated = false;
    this.overheatTimer = 0;
    this.overclockTimer = 0; // +20-30% fire rate from Engineer ZP Battery / Hot-Swap Pitstop

    this.primaryWeapon = { ...spec.primaryWeapon };
    if (this.frameType === 'BULWARK' && cfg.loadout === 'HOWITZER_105MM') {
      this.primaryWeapon = {
        id: 'HOWITZER_105MM',
        name: '105mm Siege Howitzer',
        damage: 480,
        ap: 4,
        rpm: 45,
        projectileSpeed: 720,
        rangePx: 1100,
        heatPerShot: 14.0,
        isExplosive: true
      };
    }
    this.fireCooldown = 0;
    this.secondaryCooldown = 0;
    this.auxiliaryCooldown = 0;

    // Frame-specific signature hardware states
    // 1. Bulwark Vortex Shield
    this.vortexShieldActive = false;
    this.vortexShieldTimer = 0;
    this.vortexAbsorbedDamage = 0;

    // 2. Strider Vector Jump-Jets & Mag-Perch
    this.jumpJetTimer = 0;
    this.jumpJetCooldown = 0;
    this.magPerchedTimer = 0;

    // 3. MCV-9 Anvil Siege Anchor FOB, Wing Shields, Blackbox Reboot Relay & 2-ZPC Shielded Rack
    this.siegeAnchored = Boolean(cfg.siegeAnchored);
    this.anchorTransitionTimer = 0;
    this.wingShieldHp = 1400;
    this.maxWingShieldHp = 1400;
    this.plateFabTimer = 12.0;
    this.zpcStored = Number(cfg.zpcStored) || 0;
    this.maxZpcCapacity = this.frameType === 'ANVIL' ? 2 : (this.frameType === 'GOLIATH' ? 1 : 0);

    // 4. Goliath Crawler Payload Mode & HIVE-12 Networked Micro-Drones
    this.payloadMode = cfg.payloadMode || 'CARGO_MULE'; // 'CARGO_MULE' | 'DEMOLITION_RAM' | 'MED_EVAC'
    this.targetPing = cfg.targetPing || null;
    this.hiveDrones = [];
    if (this.frameType === 'GOLIATH') {
      for (let i = 0; i < 12; i++) {
        this.hiveDrones.push({
          id: `${this.id}_drone_${i + 1}`,
          hp: 60,
          alive: true,
          orbitPhase: (i / 12) * Math.PI * 2
        });
      }
    }

    // Sub-Component Weak-Point Architecture
    this.parts = {};
    for (const [partKey, partSpec] of Object.entries(spec.parts)) {
      this.parts[partKey] = { ...partSpec, broken: false };
    }

    this.kneelStaggerTimer = 0;
    this.dashLockoutTimer = 0;
    this.dropVisualTimer = cfg.dropVisualTimer !== undefined ? Number(cfg.dropVisualTimer) : 1.2;

    // Enemy Infantry Rodeo Hatch Counterplay & Cyber-Hijack State
    this.rodeoAttackerId = null;
    this.rodeoProgress = 0;
    this.rodeoDuration = 2.2;
    this.rodeoCooldown = 0;
    this.originalTeam = this.team;
    this.hijackedTeam = null;
    this.hijackTimer = 0;

    // v2.0 Crafted Hangar Modules Stat Ingestion
    this.equippedHangarModules = [];
    this.hangarModifiers = {
      shieldArcMultiplier: 1.0,
      vortexDurationMultiplier: 1.0,
      vortexReturnMultiplier: 1.0,
      activeShieldMoveMultiplier: 1.0,
      legStaggerMultiplier: 1.0,
      moveSpeedMultiplier: 1.0,
      dashDistanceMultiplier: 1.0,
      jumpCooldownMultiplier: 1.0,
      auraMechRepairPerSec: 0,
      bonusTrophyCharges: 0,
      wallBreachBonus: 0,
      scanConeMultiplier: 1.0,
      rebootChannelMultiplier: 1.0
    };
    const rawMods = cfg.hangarModules ?? cfg.equippedHangarModules ?? null;
    if (rawMods) {
      this.applyHangarModules(rawMods);
    }

    this.alive = true;
    this.statusEffects = {
      empGlitchTimer: 0,
      actuatorLockTimer: 0,
      laserPaintedTimer: 0,
      laserPainterId: null,
      cryoFreezeTimer: 0,
      cryoFrost: 0,
      burnTimer: 0,
      burnDps: 0,
      thermalFracturedTimer: 0
    };
  }

  get zpcPingMasked() {
    // MCV-9 Anvil masks internal ZPC EM carrier pings until hull drops below 50% HP!
    return this.frameType === 'ANVIL' && this.zpcStored > 0 && this.hp >= this.maxHp * 0.5;
  }

  get blackboxRebootRelayActive() {
    return this.alive && this.frameType === 'ANVIL' && this.siegeAnchored;
  }

  applyHangarModules(rawModules) {
    const list = normalizeHangarModulesInput(rawModules, this.frameType);
    for (const item of list) {
      const modId = typeof item === 'string' ? item : item?.id;
      if (!modId) continue;
      if (!this.equippedHangarModules.includes(modId)) {
        this.equippedHangarModules.push(modId);
      }
      const effect = {
        ...(HANGAR_MODULE_EFFECTS[modId] || {}),
        ...(typeof item === 'object' && item?.modifiers ? item.modifiers : {})
      };
      if (effect.armorBonusMultiplier) {
        this.maxArmorHp = Math.round(this.maxArmorHp * effect.armorBonusMultiplier);
        this.armorHp = this.maxArmorHp;
      }
      if (effect.shieldCapacityMultiplier && this.maxShieldHp > 0) {
        this.maxShieldHp = Math.round(this.maxShieldHp * effect.shieldCapacityMultiplier);
        this.shieldHp = Math.min(this.shieldHp, this.maxShieldHp);
      }
      if (effect.moveSpeedMultiplier) {
        this.walkSpeedPx *= effect.moveSpeedMultiplier;
        this.hangarModifiers.moveSpeedMultiplier *= effect.moveSpeedMultiplier;
      }
      if (effect.dashDistanceMultiplier) {
        this.dashSpeedPx *= effect.dashDistanceMultiplier;
        this.hangarModifiers.dashDistanceMultiplier *= effect.dashDistanceMultiplier;
      }
      if (effect.jumpCooldownMultiplier) {
        this.hangarModifiers.jumpCooldownMultiplier *= effect.jumpCooldownMultiplier;
      }
      if (effect.vortexDurationMultiplier) {
        this.hangarModifiers.vortexDurationMultiplier *= effect.vortexDurationMultiplier;
      }
      if (effect.vortexReturnMultiplier) {
        this.hangarModifiers.vortexReturnMultiplier *= effect.vortexReturnMultiplier;
      }
      if (effect.shieldArcMultiplier) {
        this.hangarModifiers.shieldArcMultiplier *= effect.shieldArcMultiplier;
      }
      if (effect.activeShieldMoveMultiplier) {
        this.hangarModifiers.activeShieldMoveMultiplier *= effect.activeShieldMoveMultiplier;
      }
      if (effect.legStaggerMultiplier) {
        this.hangarModifiers.legStaggerMultiplier *= effect.legStaggerMultiplier;
      }
      if (effect.auraMechRepairPerSec) {
        this.hangarModifiers.auraMechRepairPerSec += effect.auraMechRepairPerSec;
      }
      if (effect.bonusTrophyCharges) {
        this.hangarModifiers.bonusTrophyCharges += effect.bonusTrophyCharges;
        this.trophyCharges = (this.trophyCharges || 0) + effect.bonusTrophyCharges;
      }
      if (effect.wallBreachBonus) {
        this.hangarModifiers.wallBreachBonus += effect.wallBreachBonus;
      }
      if (effect.scanConeMultiplier) {
        this.hangarModifiers.scanConeMultiplier *= effect.scanConeMultiplier;
      }
      if (effect.batteryDurationMultiplier) {
        this.maxReactorSec = Math.round(this.maxReactorSec * effect.batteryDurationMultiplier);
        this.reactorSec = Math.min(this.reactorSec, this.maxReactorSec);
      }
      if (effect.indirectMortarMode) {
        this.primaryWeapon.isExplosive = true;
        this.primaryWeapon.splashRadiusPx = 65;
      }
    }
    return this.hangarModifiers;
  }

  hijack(newTeam, durationSec = 35.0) {
    if (!this.alive || !newTeam) return false;
    this.originalTeam = this.originalTeam || this.team;
    this.hijackedTeam = newTeam;
    this.team = newTeam;
    this.hijackTimer = durationSec;
    return true;
  }

  get fobActive() {
    return this.siegeAnchored;
  }

  get shieldActive() {
    return Boolean(this.vortexShieldActive || this.shieldHp > 0);
  }

  get painted() {
    return Boolean(this.statusEffects?.laserPaintedTimer > 0);
  }

  canEnterVault(vault) {
    if (!vault) return true;
    const ceiling = Number(vault.ceilingMeters ?? 2.4);
    if (this.vaultRestricted && ceiling < 2.6) {
      return false;
    }
    return true;
  }

  embark(operator) {
    if (!this.alive || this.autonomous || !operator || !operator.alive || operator.downed) {
      return false;
    }
    if (operator.inMechId || operator.team !== this.team) {
      return false;
    }
    if (this.crew.length >= this.crewCapacity) {
      return false;
    }

    this.crew.push(operator);
    if (!this.pilotId) {
      this.pilotId = operator.id;
    }
    operator.inMechId = this.id;
    operator.x = this.x;
    operator.y = this.y;
    operator.vx = 0;
    operator.vy = 0;

    // Auto-secure carried Zero-Point Cores into Anvil shielded 2-ZPC rack
    if (this.maxZpcCapacity > 0 && operator.zpcCarried > 0 && this.zpcStored < this.maxZpcCapacity) {
      const space = this.maxZpcCapacity - this.zpcStored;
      const moved = Math.min(space, operator.zpcCarried);
      this.zpcStored += moved;
      operator.zpcCarried -= moved;
    }

    return true;
  }

  disembark(operatorOrId = null, world = null) {
    if (!this.crew.length) return false;

    let idx = -1;
    if (!operatorOrId) {
      idx = 0;
    } else if (typeof operatorOrId === 'string') {
      idx = this.crew.findIndex((op) => op.id === operatorOrId);
    } else {
      idx = this.crew.indexOf(operatorOrId);
    }

    if (idx < 0) return false;
    const operator = this.crew.splice(idx, 1)[0];
    operator.inMechId = null;

    const exitAngle = this.angle + Math.PI + (idx - 0.5) * 0.5;
    const exitDist = this.radius + (operator.radius || 12) + 6;
    operator.x = this.x + Math.cos(exitAngle) * exitDist;
    operator.y = this.y + Math.sin(exitAngle) * exitDist;

    // Transfer stored ZPC back to disembarking last crew member if desired
    if (this.crew.length === 0 && this.zpcStored > 0 && this.frameType !== 'ANVIL') {
      operator.zpcCarried += this.zpcStored;
      this.zpcStored = 0;
    }

    if (typeof operator._constrainToWorld === 'function') {
      operator._constrainToWorld(world);
    }

    if (this.pilotId === operator.id) {
      this.pilotId = this.crew.length > 0 ? this.crew[0].id : null;
    }
    return true;
  }

  loadZeroPointCore(operator) {
    if (!operator || operator.zpcCarried <= 0 || this.zpcStored >= this.maxZpcCapacity) return false;
    const moved = Math.min(this.maxZpcCapacity - this.zpcStored, operator.zpcCarried);
    this.zpcStored += moved;
    operator.zpcCarried -= moved;
    return true;
  }

  unloadZeroPointCore(operator) {
    if (!operator || this.zpcStored <= 0) return false;
    operator.zpcCarried += 1;
    this.zpcStored -= 1;
    return true;
  }

  weldRepair(baseAmount, engineerOperator = null) {
    if (!this.alive || baseAmount <= 0) return 0;
    let mult = 1.0;
    if (engineerOperator && engineerOperator.roleId === 'ENGINEER') {
      mult *= 1.4; // Master Mechanist +40% faster repair passive
      // Dorsal Pintle Seat 2 Hardline Hull-Weld Socket grants +35% extra repair efficiency!
      if (this.frameType === 'BULWARK' && engineerOperator.inMechId === this.id && this.pilotId !== engineerOperator.id) {
        mult *= 1.35;
      }
    }

    const amount = baseAmount * mult;
    const prevHp = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.heat = Math.max(0, this.heat - amount * 0.04);

    // Restore damaged sub-components proportionally
    for (const part of Object.values(this.parts)) {
      if (part.hp < part.maxHp) {
        part.hp = Math.min(part.maxHp, part.hp + amount * 0.45);
        if (part.hp >= part.maxHp * 0.5) {
          part.broken = false;
        }
      }
    }

    return this.hp - prevHp;
  }

  applyZeroPointBattery(extraReactorSec = 120, fireRateBoost = 0.2) {
    if (!this.alive) return false;
    this.reactorSec = Math.min(this.maxReactorSec, this.reactorSec + extraReactorSec);
    this.heat = 0;
    this.overheated = false;
    this.overclockTimer = 10.0;
    this.overclockFireRateBoost = fireRateBoost;
    return true;
  }

  // Signature Secondary / Tactical Hardware Controls
  activateSecondary(targetX, targetY, enemies = [], events = null) {
    if (!this.alive || this.overheated || this.statusEffects.actuatorLockTimer > 0) {
      return { used: false, reason: 'LOCKED' };
    }

    if (this.frameType === 'BULWARK') {
      // Left-Arm Magnetic Vortex Shield (4.5s frontal kinetic/missile catch + 12m shrapnel blast on release!)
      if (this.vortexShieldActive) {
        return this._releaseVortexShrapnel(enemies, events);
      }
      if (this.secondaryCooldown > 0) return { used: false, reason: 'COOLDOWN' };
      this.vortexShieldActive = true;
      this.vortexShieldTimer = 4.5 * (this.hangarModifiers?.vortexDurationMultiplier || 1.0);
      this.vortexAbsorbedDamage = 0;
      this.secondaryCooldown = 12.0;
      return { used: true, ability: 'MAGNETIC_VORTEX_SHIELD' };
    }

    if (this.frameType === 'STRIDER') {
      // Vector Jump-Jets (22m horizontal leap + 65m Horizon Pulse ping)
      if (this.jumpJetCooldown > 0 || this.dashLockoutTimer > 0) return { used: false, reason: 'COOLDOWN' };
      const jumpAngle = typeof targetX === 'number' && typeof targetY === 'number'
        ? Math.atan2(targetY - this.y, targetX - this.x)
        : this.angle;
      const nacellesBroken = this.parts.jumpNacelles?.broken;
      const leapDist = (nacellesBroken ? 8.8 : 22.0) * (this.hangarModifiers?.dashDistanceMultiplier || 1.0) * PX_PER_M;
      this.angle = jumpAngle;
      this.x += Math.cos(jumpAngle) * leapDist;
      this.y += Math.sin(jumpAngle) * leapDist;
      this.jumpJetTimer = 0.45;
      this.jumpJetCooldown = 8.0 * (this.hangarModifiers?.jumpCooldownMultiplier || 1.0);
      this.reactorSec = Math.max(0, this.reactorSec - 2.5);

      // 65m Horizon Pulse reveal
      const pulseR2 = (65 * PX_PER_M) ** 2;
      let pinged = 0;
      for (const e of enemies) {
        if (e && e.alive && e.team !== this.team && distSq(this.x, this.y, e.x, e.y) <= pulseR2) {
          if (e.cloaked) e.cloaked = false;
          pinged += 1;
        }
      }
      return { used: true, ability: 'VECTOR_JUMP_JETS', pinged };
    }

    if (this.frameType === 'ANVIL') {
      // Toggle Siege Anchor Mode (Fortified FOB + Wing Shields + Blackbox Reboot Relay)
      this.siegeAnchored = !this.siegeAnchored;
      if (this.siegeAnchored) {
        this.vx = 0;
        this.vy = 0;
        this.wingShieldHp = this.maxWingShieldHp;
      }
      return { used: true, ability: 'SIEGE_ANCHOR_TOGGLE', siegeAnchored: this.siegeAnchored };
    }

    if (this.frameType === 'GOLIATH') {
      // Synchronized HIVE-12 Dive-Strike or Shaped Demolition Ram
      if (this.secondaryCooldown > 0) return { used: false, reason: 'COOLDOWN' };
      this.secondaryCooldown = 12.0;
      const aliveDrones = this.hiveDrones.filter((d) => d.alive).length;
      let target = enemies.find((e) => e && e.alive && e.team !== this.team && e.statusEffects?.laserPaintedTimer > 0);
      if (!target) {
        target = enemies.find(
          (e) => e && e.alive && e.team !== this.team && distSq(this.x, this.y, e.x, e.y) <= (50 * PX_PER_M) ** 2
        );
      }
      if (target && aliveDrones > 0 && typeof target.takeDamage === 'function') {
        const burst = aliveDrones * 55; // Up to 12 x 55 = 660 AP3 burst!
        target.takeDamage(burst, 3, 0, true);
        return { used: true, ability: 'HIVE_12_DIVE_STRIKE', damage: burst, targetId: target.id };
      }
      return { used: false, reason: 'NO_TARGET' };
    }

    return { used: false };
  }

  _releaseVortexShrapnel(enemies = [], events = null) {
    this.vortexShieldActive = false;
    this.vortexShieldTimer = 0;
    const blastDmg = Math.min(850, 180 + this.vortexAbsorbedDamage * 0.65);
    this.vortexAbsorbedDamage = 0;

    const coneR2 = (12 * PX_PER_M) ** 2;
    let hits = 0;
    for (const e of enemies) {
      if (!e || !e.alive || e.team === this.team) continue;
      if (distSq(this.x, this.y, e.x, e.y) <= coneR2) {
        const aToE = Math.atan2(e.y - this.y, e.x - this.x);
        if (angleDiff(aToE, this.angle) <= Math.PI / 3 && typeof e.takeDamage === 'function') {
          e.takeDamage(blastDmg, 3, this.angle, false);
          hits += 1;
        }
      }
    }
    if (Array.isArray(events)) {
      events.push({ type: 'VORTEX_SHRAPNEL_BLAST', mechId: this.id, damage: blastDmg, hits });
    }
    return { used: true, ability: 'VORTEX_SHRAPNEL_BLAST', damage: blastDmg, hits };
  }

  triggerSeismicStomp(enemies = []) {
    if (this.frameType !== 'BULWARK' || this.auxiliaryCooldown > 0 || !this.alive) return false;
    this.auxiliaryCooldown = 12.0;
    const r2 = (8 * PX_PER_M) ** 2;
    for (const e of enemies) {
      if (!e || !e.alive || e.team === this.team) continue;
      if (distSq(this.x, this.y, e.x, e.y) <= r2) {
        if (typeof e.takeDamage === 'function') e.takeDamage(140, 3, 0, false);
        const pushAngle = Math.atan2(e.y - this.y, e.x - this.x);
        e.x += Math.cos(pushAngle) * 35;
        e.y += Math.sin(pushAngle) * 35;
      }
    }
    // Knocks off any rodeo attacker
    this.rodeoAttackerId = null;
    this.rodeoProgress = 0;
    return true;
  }

  // Enemy Infantry Rodeo Hatch Counterplay (GDD Section 3.1: 2.2s channel -> 1,100 True Damage + 100% Heat Stall!)
  canRodeo(infantryOperator) {
    if (!this.alive || this.autonomous || this.rodeoCooldown > 0 || !infantryOperator || !infantryOperator.alive || infantryOperator.downed) {
      return false;
    }
    if (infantryOperator.team === this.team || infantryOperator.inMechId) {
      return false;
    }
    const maxRodeoDist = this.radius + (infantryOperator.radius || 12) + 26;
    if (distSq(this.x, this.y, infantryOperator.x, infantryOperator.y) > maxRodeoDist * maxRodeoDist) {
      return false;
    }
    const anyPartBroken = Object.values(this.parts).some((p) => p.broken);
    const empStalled = this.statusEffects.actuatorLockTimer > 0 || this.overheated || this.kneelStaggerTimer > 0;
    const angleFromMech = Math.atan2(infantryOperator.y - this.y, infantryOperator.x - this.x);
    const inRearArc = angleDiff(angleFromMech, this.angle + Math.PI) <= (75 * Math.PI) / 180;
    return anyPartBroken || empStalled || inRearArc;
  }

  startRodeo(infantryOperator) {
    if (!this.canRodeo(infantryOperator)) return false;
    this.rodeoAttackerId = infantryOperator.id;
    this.rodeoProgress = 0.01;
    return true;
  }

  executeRodeoBreach(infantryOperator = null, events = null, world = null) {
    if (!this.alive) return { breached: false, damage: 0, contrabandCrate: null };
    if (infantryOperator && infantryOperator.team === this.team) {
      return { breached: false, damage: 0, contrabandCrate: null };
    }
    const trueDamage = 1100;
    this.hp = Math.max(0, this.hp - trueDamage);
    this.heat = 100;
    this.overheated = true;
    this.overheatTimer = 4.0;
    this.statusEffects.actuatorLockTimer = Math.max(this.statusEffects.actuatorLockTimer, 2.5);
    this.rodeoAttackerId = null;
    this.rodeoProgress = 0;
    this.rodeoCooldown = 10.0;

    // v2.0 Critical Rodeo Core-Steal: Ejects a Volatile TEMP_WEAPONS Contraband Core Crate!
    const tempWeaponKeys = Object.keys(Constants.TEMP_WEAPONS || {
      XR99_SINGULARITY: 1,
      M404_HELLBORE: 1,
      ARC7_TEMPEST: 1,
      V12_WIDOWMAKER: 1,
      KV0_CHRONOSHEAR: 1,
      OMEGA1_GODHAMMER: 1
    });
    const pickedKey = tempWeaponKeys[Math.floor(Math.random() * tempWeaponKeys.length)];
    const spec = resolveTempWeaponSpec(pickedKey);
    const contrabandCrate = createLootableContrabandCrate({
      x: this.x + 24,
      y: this.y - 18,
      weaponSpec: spec,
      droppedBy: this.id,
      droppedByTeam: this.team
    });

    if (world) {
      if (typeof world.spawnContrabandCrate === 'function') {
        world.spawnContrabandCrate(contrabandCrate);
      } else {
        if (!Array.isArray(world.lootCrates)) world.lootCrates = [];
        world.lootCrates.push(contrabandCrate);
      }
    }

    if (this.hp <= 0) {
      this._handleDestruction();
    }
    if (Array.isArray(events)) {
      events.push({
        type: 'RODEO_HATCH_BREACH',
        mechId: this.id,
        attackerId: infantryOperator?.id || null,
        damage: trueDamage,
        contrabandCrate
      });
    }
    return { breached: true, damage: trueDamage, overheated: true, destroyed: !this.alive, contrabandCrate };
  }

  applyMovement(moveX, moveY, dashing, dt, world = null) {
    if (!this.alive) return { x: this.x, y: this.y, speed: 0 };

    if (
      this.siegeAnchored ||
      this.kneelStaggerTimer > 0 ||
      this.statusEffects.actuatorLockTimer > 0 ||
      this.statusEffects.cryoFreezeTimer > 0 ||
      this.statusEffects.mobilityFrozen > 0 ||
      this.reactorSec <= 0
    ) {
      this.vx = 0;
      this.vy = 0;
      this._syncCrewPositions();
      return { x: this.x, y: this.y, speed: 0 };
    }

    const mag = Math.hypot(moveX, moveY);
    if (mag < 1e-4) {
      this.vx = 0;
      this.vy = 0;
      return { x: this.x, y: this.y, speed: 0 };
    }

    const nx = moveX / mag;
    const ny = moveY / mag;

    let speedPx = this.walkSpeedPx;
    if (dashing && this.dashLockoutTimer <= 0 && !this.overheated) {
      if (this.frameType === 'BULWARK') {
        speedPx = this.dashSpeedPx;
        this.reactorSec = Math.max(0, this.reactorSec - 0.8 * dt);
      } else if (this.frameType === 'STRIDER' && this.jumpJetCooldown <= 0) {
        speedPx = this.dashSpeedPx * 0.7;
      }
    }

    if (this.vortexShieldActive && this.hangarModifiers?.activeShieldMoveMultiplier) {
      speedPx *= this.hangarModifiers.activeShieldMoveMultiplier;
    }

    // Functional Part Break Penalties (GDD Section 1.3 & 3.3)
    if (this.parts.leftKnee?.broken || this.parts.rightKnee?.broken) {
      speedPx *= 0.55; // -45% walk speed on knee actuator break!
    }
    if (this.parts.driveCapacitor?.broken) {
      speedPx *= 0.25;
    }
    if (this.statusEffects.cryoFrost > 0) {
      speedPx *= 1 - 0.3 * (this.statusEffects.cryoFrost / 100);
    }

    const prevX = this.x;
    const prevY = this.y;

    this.vx = nx * speedPx;
    this.vy = ny * speedPx;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this._enforceVaultAndWorldBounds(world, prevX, prevY);
    this._syncCrewPositions();
    return { x: this.x, y: this.y, speed: speedPx };
  }

  _enforceVaultAndWorldBounds(world, prevX = this.x, prevY = this.y) {
    if (!world) return;

    // 1. Enforce < 2.6m Infantry-Only ZPC Vault Bulkhead Exclusion for Heavy Frames!
    if (this.vaultRestricted && Array.isArray(world.zpcVaults)) {
      for (const vault of world.zpcVaults) {
        if (!vault) continue;
        const ceiling = Number(vault.ceilingMeters ?? 2.4);
        if (ceiling >= 2.6) continue;

        if (typeof vault.w === 'number' && typeof vault.h === 'number') {
          const cx = Math.max(vault.x, Math.min(this.x, vault.x + vault.w));
          const cy = Math.max(vault.y, Math.min(this.y, vault.y + vault.h));
          const dx = this.x - cx;
          const dy = this.y - cy;
          const d2 = dx * dx + dy * dy;
          if (d2 < this.radius * this.radius) {
            if (d2 > 1e-5) {
              const d = Math.sqrt(d2);
              this.x = cx + (dx / d) * (this.radius + 1);
              this.y = cy + (dy / d) * (this.radius + 1);
            } else {
              this.x = prevX;
              this.y = prevY;
            }
          }
        } else if (typeof vault.radius === 'number') {
          const minDist = vault.radius + this.radius;
          const d2 = distSq(vault.x, vault.y, this.x, this.y);
          if (d2 < minDist * minDist) {
            const angle = Math.atan2(this.y - vault.y, this.x - vault.x);
            this.x = vault.x + Math.cos(angle) * (minDist + 1);
            this.y = vault.y + Math.sin(angle) * (minDist + 1);
          }
        }
      }
    }

    // 2. World walls collision (isMech = this.vaultRestricted)
    if (typeof world.resolveCircleCollision === 'function') {
      const res = world.resolveCircleCollision(this.x, this.y, this.radius, this.vaultRestricted);
      if (res && typeof res.x === 'number' && typeof res.y === 'number') {
        this.x = res.x;
        this.y = res.y;
      }
    } else if (Array.isArray(world.walls)) {
      for (const wall of world.walls) {
        if (wall.hp !== undefined && wall.hp <= 0) continue;
        const closestX = Math.max(wall.x, Math.min(this.x, wall.x + wall.w));
        const closestY = Math.max(wall.y, Math.min(this.y, wall.y + wall.h));
        const dx = this.x - closestX;
        const dy = this.y - closestY;
        const d2 = dx * dx + dy * dy;
        if (d2 < this.radius * this.radius) {
          const d = Math.sqrt(d2) || 0.001;
          this.x = closestX + (dx / d) * this.radius;
          this.y = closestY + (dy / d) * this.radius;
        }
      }
    }

    if (typeof world.width === 'number') {
      this.x = Math.max(this.radius, Math.min(world.width - this.radius, this.x));
    }
    if (typeof world.height === 'number') {
      this.y = Math.max(this.radius, Math.min(world.height - this.radius, this.y));
    }
  }

  _syncCrewPositions() {
    for (const op of this.crew) {
      if (op) {
        op.x = this.x;
        op.y = this.y;
      }
    }
  }

  tryFirePrimary(ballistics, world = null, targets = [], callbacks = {}) {
    if (!this.alive || this.overheated || this.reactorSec <= 0 || this.fireCooldown > 0) {
      return false;
    }

    const rpm = Number(this.primaryWeapon.rpm) || 300;
    let interval = 60 / rpm;
    if (this.overclockTimer > 0) {
      interval /= 1 + (this.overclockFireRateBoost || 0.25);
    }

    this.fireCooldown = interval;
    this.heat = Math.min(100, this.heat + (this.primaryWeapon.heatPerShot || 2.0));
    if (this.heat >= 100) {
      this.overheated = true;
      this.overheatTimer = 3.5;
    }
    this.reactorSec = Math.max(0, this.reactorSec - 0.15);

    const aimAngle = this.turretAngle ?? this.angle;
    if (ballistics && typeof ballistics.fire === 'function') {
      ballistics.fire(
        {
          ownerId: this.pilotId || this.id,
          mechId: this.id,
          team: this.team,
          x: this.x + Math.cos(aimAngle) * (this.radius + 4),
          y: this.y + Math.sin(aimAngle) * (this.radius + 4),
          angle: aimAngle,
          weapon: this.primaryWeapon,
          damageMultiplier: 1.0,
          isTopAttack: false
        },
        world,
        targets,
        callbacks
      );
    }
    return true;
  }

  update(dt, world = null, allOperators = [], enemies = [], ballistics = null, callbacks = {}) {
    if (!this.alive) return;

    if (this.dropVisualTimer > 0) this.dropVisualTimer = Math.max(0, this.dropVisualTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.secondaryCooldown > 0) this.secondaryCooldown = Math.max(0, this.secondaryCooldown - dt);
    if (this.auxiliaryCooldown > 0) this.auxiliaryCooldown = Math.max(0, this.auxiliaryCooldown - dt);
    if (this.jumpJetCooldown > 0) this.jumpJetCooldown = Math.max(0, this.jumpJetCooldown - dt);
    if (this.jumpJetTimer > 0) this.jumpJetTimer = Math.max(0, this.jumpJetTimer - dt);
    if (this.kneelStaggerTimer > 0) this.kneelStaggerTimer = Math.max(0, this.kneelStaggerTimer - dt);
    if (this.dashLockoutTimer > 0) this.dashLockoutTimer = Math.max(0, this.dashLockoutTimer - dt);
    if (this.overclockTimer > 0) this.overclockTimer = Math.max(0, this.overclockTimer - dt);
    if (this.rodeoCooldown > 0) this.rodeoCooldown = Math.max(0, this.rodeoCooldown - dt);
    if (this.hijackTimer > 0) {
      this.hijackTimer -= dt;
      if (this.hijackTimer <= 0) {
        this.hijackTimer = 0;
        this.hijackedTeam = null;
        this.team = this.originalTeam || 'SWARM';
      }
    }

    // Reactor Fuel Lifecycle (0.4x stationary idle drain, 1.0x active combat drain)
    const isMoving = Math.hypot(this.vx, this.vy) > 1;
    const drainRate = isMoving ? 1.0 : 0.4;
    if (this.crew.length > 0 || this.autonomous) {
      this.reactorSec = Math.max(0, this.reactorSec - drainRate * dt);
    }

    // Heat Dissipation (-60% if Rear Dorsal Radiator is broken!)
    const radiatorPenalty = this.parts.rearRadiator?.broken ? 0.4 : 1.0;
    const worldCool = Number(world?.coolingModifier) || 1.0;
    if (this.overheated) {
      this.overheatTimer -= dt;
      this.heat = Math.max(20, this.heat - 20 * radiatorPenalty * worldCool * dt);
      if (this.overheatTimer <= 0) this.overheated = false;
    } else if (this.heat > 0) {
      this.heat = Math.max(0, this.heat - 10 * radiatorPenalty * worldCool * dt);
    }

    // Bulwark Magnetic Vortex Shield timer & automatic counter-blast
    if (this.vortexShieldActive) {
      this.vortexShieldTimer -= dt;
      if (this.vortexShieldTimer <= 0) {
        this._releaseVortexShrapnel(enemies, callbacks?.events);
      }
    }

    // Strider energy shield regeneration
    if (this.frameType === 'STRIDER' && this.shieldHp < this.maxShieldHp && this.statusEffects.empGlitchTimer <= 0) {
      this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 32 * dt);
    }

    // MCV-9 Anvil Siege Anchor FOB: Armor Plate fabrication every 12s & on-field revival/reboot aura!
    if (this.frameType === 'ANVIL' && this.siegeAnchored) {
      this.plateFabTimer -= dt;
      const fobR2 = (12 * PX_PER_M) ** 2;
      if (this.plateFabTimer <= 0) {
        this.plateFabTimer = 12.0;
        for (const op of allOperators) {
          if (op && op.alive && op.team === this.team && distSq(this.x, this.y, op.x, op.y) <= fobR2) {
            op.armorCells = Math.min(op.maxArmorCells || 4, (op.armorCells || 0) + 1);
            if (op.downed && typeof op.revive === 'function') {
              op.revive('ENGINEER', true);
            }
          }
        }
      }
    }

    // Goliath Autonomous AI Pathing & HIVE-12 Perimeter Drones
    if (this.autonomous && this.frameType === 'GOLIATH') {
      this._updateGoliathAutonomous(dt, world, allOperators, enemies, ballistics, callbacks);
    }

    // Rodeo Hatch Breach channel progression
    if (this.rodeoAttackerId) {
      const attacker = [...allOperators, ...enemies].find((u) => u && u.id === this.rodeoAttackerId);
      if (attacker && this.canRodeo(attacker)) {
        attacker.x = this.x - Math.cos(this.angle) * (this.radius * 0.6);
        attacker.y = this.y - Math.sin(this.angle) * (this.radius * 0.6);
        this.rodeoProgress += dt;
        if (this.rodeoProgress >= this.rodeoDuration) {
          this.executeRodeoBreach(attacker, callbacks?.events);
        }
      } else {
        this.rodeoAttackerId = null;
        this.rodeoProgress = 0;
      }
    }

    // Status Effect Timers
    for (const key of ['empGlitchTimer', 'actuatorLockTimer', 'laserPaintedTimer', 'cryoFreezeTimer', 'mobilityFrozen', 'burnTimer', 'thermalFracturedTimer']) {
      if (this.statusEffects[key] > 0) {
        this.statusEffects[key] = Math.max(0, this.statusEffects[key] - dt);
      }
    }
    this.statusEffects.painted = this.statusEffects.laserPaintedTimer || 0;
    if (this.statusEffects.burnTimer > 0 && this.statusEffects.burnDps > 0) {
      this.takeDamage(this.statusEffects.burnDps * dt, 5, this.angle + Math.PI, true);
    }

    this._enforceVaultAndWorldBounds(world);
    this._syncCrewPositions();
  }

  _updateGoliathAutonomous(dt, world, allOperators = [], enemies = [], ballistics = null, callbacks = {}) {
    const allies = allOperators.filter((op) => op && op.alive && op.team === this.team);

    // 1. Med-Evac Drag Sled priority: rescue downed squadmate!
    const downedAlly = allies.find((op) => op.downed && distSq(this.x, this.y, op.x, op.y) <= (35 * PX_PER_M) ** 2);
    if (downedAlly) {
      const d = Math.hypot(downedAlly.x - this.x, downedAlly.y - this.y);
      if (d > this.radius + 14) {
        this.angle = Math.atan2(downedAlly.y - this.y, downedAlly.x - this.x);
        this.applyMovement(Math.cos(this.angle), Math.sin(this.angle), false, dt, world);
      } else {
        downedAlly.reviveProgress = (downedAlly.reviveProgress || 0) + dt;
        if (downedAlly.reviveProgress >= 2.5 && typeof downedAlly.revive === 'function') {
          downedAlly.revive('ENGINEER', false);
        }
      }
    } else if (this.payloadMode === 'DEMOLITION_RAM') {
      // Charge nearest heavy enemy/mech within 45m and detonate directional 1,100 AP5 shaped charge
      const heavyTarget = enemies.find(
        (e) => e && e.alive && e.team !== this.team && distSq(this.x, this.y, e.x, e.y) <= (45 * PX_PER_M) ** 2
      );
      if (heavyTarget) {
        const d = Math.hypot(heavyTarget.x - this.x, heavyTarget.y - this.y);
        this.angle = Math.atan2(heavyTarget.y - this.y, heavyTarget.x - this.x);
        if (d > this.radius + (heavyTarget.radius || 16) + 6) {
          this.applyMovement(Math.cos(this.angle), Math.sin(this.angle), true, dt, world);
        } else {
          if (typeof heavyTarget.takeDamage === 'function') {
            heavyTarget.takeDamage(1100, 5, this.angle, false);
          }
          this.hp = 0;
          this._handleDestruction();
          return;
        }
      }
    } else {
      // Cargo Mule / Escort leader or smart-ping
      const goal = this.targetPing || allies.find((op) => op.isPlayer) || allies[0];
      if (goal) {
        const d = Math.hypot(goal.x - this.x, goal.y - this.y);
        if (d > 48) {
          this.angle = Math.atan2(goal.y - this.y, goal.x - this.x);
          this.applyMovement(Math.cos(this.angle), Math.sin(this.angle), false, dt, world);
        }
      }
    }

    // HIVE-12 Networked Perimeter Orbit (stings hostile flankers within 20m for 18 DPS/drone)
    const aliveDrones = this.hiveDrones.filter((d) => d.alive);
    if (aliveDrones.length > 0 && this.fireCooldown <= 0) {
      const orbitR2 = (20 * PX_PER_M) ** 2;
      const hostile = enemies.find(
        (e) => e && e.alive && e.team !== this.team && !e.cloaked && distSq(this.x, this.y, e.x, e.y) <= orbitR2
      );
      if (hostile) {
        this.turretAngle = Math.atan2(hostile.y - this.y, hostile.x - this.x);
        this.fireCooldown = 0.5;
        const stingDmg = Math.min(aliveDrones.length, 4) * 18 * 0.5;
        if (typeof hostile.takeDamage === 'function') {
          hostile.takeDamage(stingDmg, 3, this.turretAngle, false);
        }
      }
    }
  }

  takeDamage(rawDmg, weaponAP = 2, hitAngleRad = undefined, isTopAttack = false, hitPartOrImpactDeg = null) {
    if (!this.alive || rawDmg <= 0) {
      return { damage: 0, ricochet: false, penetrated: false, killed: false, crit: false };
    }

    const hitPartKey = typeof hitPartOrImpactDeg === 'string' && this.parts[hitPartOrImpactDeg]
      ? hitPartOrImpactDeg
      : null;

    // Determine directional zone (Front / Flank / Rear) & Incidence Angle (0..90 deg) for 62 deg Glancing Ricochet!
    let zone = 'FRONT';
    let impactAngleDeg = typeof hitPartOrImpactDeg === 'number' ? hitPartOrImpactDeg : 0;

    if (!isTopAttack && typeof hitAngleRad === 'number') {
      const diffIncoming = angleDiff(hitAngleRad + Math.PI, this.angle);
      if (typeof hitPartOrImpactDeg === 'number') {
        const offFrontDeg = (diffIncoming * 180) / Math.PI;
        if (offFrontDeg <= 60) zone = 'FRONT';
        else if (offFrontDeg <= 125) zone = 'FLANK';
        else zone = 'REAR';
      } else if (this.angle === 0 && hitAngleRad >= 0 && hitAngleRad <= Math.PI * 0.5) {
        impactAngleDeg = (hitAngleRad * 180) / Math.PI;
        zone = 'FRONT';
      } else {
        const offFrontDeg = (diffIncoming * 180) / Math.PI;
        if (offFrontDeg <= 60) {
          zone = 'FRONT';
          impactAngleDeg = offFrontDeg;
        } else if (offFrontDeg <= 125) {
          zone = 'FLANK';
          impactAngleDeg = Math.abs(offFrontDeg - 90);
        } else {
          zone = 'REAR';
          impactAngleDeg = 180 - offFrontDeg;
        }
      }
    }

    // 1. Bulwark Magnetic Vortex Shield frontal absorption
    if (this.vortexShieldActive && zone === 'FRONT' && !isTopAttack) {
      this.vortexAbsorbedDamage += rawDmg;
      return { damage: 0, ricochet: false, penetrated: false, killed: false, absorbedByVortex: rawDmg };
    }

    // 2. Anvil Anchored Wing-Shield frontal/flank absorption
    if (this.frameType === 'ANVIL' && this.siegeAnchored && zone === 'FLANK' && this.wingShieldHp > 0 && !isTopAttack) {
      const used = Math.min(this.wingShieldHp, rawDmg);
      this.wingShieldHp -= used;
      rawDmg -= used;
      if (rawDmg <= 0) {
        return { damage: 0, ricochet: false, penetrated: false, killed: false, absorbedByWingShield: used };
      }
    }

    // 3. Strider Energy Shield
    if (this.shieldHp > 0) {
      const used = Math.min(this.shieldHp, rawDmg);
      this.shieldHp -= used;
      rawDmg -= used;
      if (rawDmg <= 0) {
        return { damage: 0, ricochet: false, penetrated: false, killed: false, absorbedByShield: used };
      }
    }

    // 4. Armor Tier & 62 deg Glancing Ricochet Math
    let activeTier =
      zone === 'FRONT' ? this.frontArmorTier : zone === 'FLANK' ? this.flankArmorTier : this.rearArmorTier;

    // Once outer Ablative Armor Plate is stripped, exposed chassis drops armor tier & takes 1.6x crit!
    if (this.armorHp <= 0 && zone === 'FRONT') {
      activeTier = Math.max(2, activeTier - 2);
    }
    if (this.statusEffects.thermalFracturedTimer > 0) {
      activeTier = Math.max(1, activeTier - 2);
    }

    let mitigated = rawDmg;
    let ricochet = false;
    let penetrated = true;

    if (typeof computeArmorDamage === 'function') {
      const res = computeArmorDamage(rawDmg, weaponAP, activeTier, impactAngleDeg, isTopAttack);
      if (res && typeof res === 'object') {
        mitigated = Number(res.damage) || 0;
        ricochet = Boolean(res.ricochet);
        penetrated = res.penetrated !== undefined ? Boolean(res.penetrated) : !ricochet;
      } else if (typeof res === 'number') {
        mitigated = res;
      }
    }

    if (ricochet || mitigated <= 0) {
      return { damage: 0, ricochet: true, penetrated: false, killed: false, crit: false };
    }

    // 5. Weak-Point Multipliers & Sub-Component Breaks
    let crit = false;
    if (this.statusEffects.laserPaintedTimer > 0) {
      mitigated *= isTopAttack ? 1.65 : 1.15;
      crit = true;
    }

    if (zone === 'REAR') {
      if (this.frameType === 'BULWARK' && (this.heat >= 70 || this.parts.rearRadiator?.broken)) {
        mitigated *= 2.2; // 2.2x Zero-Point Reactor Core weak-point multiplier!
        crit = true;
      } else if (this.frameType === 'GOLIATH') {
        mitigated *= 2.0; // 2.0x Rear Battery crit!
        crit = true;
      }
      if (this.parts.rearRadiator && !this.parts.rearRadiator.broken) {
        this._damagePart('rearRadiator', mitigated * 0.75);
      }
    } else if (this.armorHp <= 0 && ! this.ablativeIntact) {
      mitigated *= 1.6; // Exposed internal actuators after ablative plate shears off!
      crit = true;
    }

    if (hitPartKey && this.parts[hitPartKey]) {
      this._damagePart(hitPartKey, mitigated);
    } else if (weaponAP >= 4 && zone === 'FLANK' && this.parts.leftKnee && !this.parts.leftKnee.broken) {
      this._damagePart('leftKnee', mitigated * 0.55);
    }

    // 6. Deplete Ablative Plating first, then Structural HP
    let remaining = mitigated;
    if (this.armorHp > 0 && !isTopAttack && zone !== 'REAR') {
      const plateAbsorb = remaining * 0.75;
      const hullBleed = remaining * 0.25;
      if (this.armorHp >= plateAbsorb) {
        this.armorHp -= plateAbsorb;
        remaining = hullBleed;
      } else {
        const overflow = plateAbsorb - this.armorHp;
        this.armorHp = 0;
        this.ablativeIntact = false;
        remaining = hullBleed + overflow;
      }
    }

    this.hp -= remaining;
    if (this.hp <= 0) {
      this.hp = 0;
      this._handleDestruction();
    }

    return {
      damage: Math.round(mitigated * 100) / 100,
      ricochet: false,
      penetrated,
      killed: !this.alive,
      crit
    };
  }

  _damagePart(partKey, dmg) {
    const part = this.parts[partKey];
    if (!part || part.broken) return;
    part.hp = Math.max(0, part.hp - dmg);
    if (part.hp <= 0) {
      part.broken = true;
      if (partKey === 'leftKnee' || partKey === 'rightKnee') {
        this.kneelStaggerTimer = 1.4 * (this.hangarModifiers?.legStaggerMultiplier || 1.0); // 1.4s kneel stagger
        this.dashLockoutTimer = 8.0; // 8.0s thruster-dash lockout
      } else if (partKey === 'jumpNacelles') {
        this.hp = Math.max(1, this.hp - 300); // Volatile plasma rupture
      } else if (partKey === 'driveCapacitor') {
        this.statusEffects.actuatorLockTimer = Math.max(this.statusEffects.actuatorLockTimer, 8.0);
      }
    }
  }

  _handleDestruction() {
    if (!this.alive) return;
    this.alive = false;

    // Eject all embarked crew members safely outside the wreck
    const ejectedCrew = [...this.crew];
    while (this.crew.length > 0) {
      this.disembark(this.crew[0]);
    }
    if (this.zpcStored > 0 && ejectedCrew.length > 0) {
      ejectedCrew[0].zpcCarried += this.zpcStored;
      this.zpcStored = 0;
    }
  }
}

export class MechSystem {
  constructor(initialTWatts = 300) {
    this.tWatts = {
      PLAYER: Number(initialTWatts) || 0,
      KESTREL_1: Number(initialTWatts) || 0,
      KESTREL_2: Number(initialTWatts) || 0,
      KESTREL_3: Number(initialTWatts) || 0
    };
    this.frames = [];
    this.cooldowns = {};
    this.currentPhase = 1;
    this.passiveCollectorRatePerSec = 25 / 60; // +25 T-Watts / min base orbital collector
  }

  getTWatts(team = 'PLAYER') {
    return this.tWatts[team] || 0;
  }

  earnTWatts(team = 'PLAYER', amount = 0) {
    if (!team || amount <= 0) return this.getTWatts(team);
    this.tWatts[team] = Math.max(0, (this.tWatts[team] || 0) + amount);
    return this.tWatts[team];
  }

  getFrameCost(frameType, hasCommander = false) {
    const spec = resolveFrameSpec(frameType);
    return hasCommander ? Math.round(spec.costTWatts * 0.9) : spec.costTWatts;
  }

  getDeployCheck(team, frameType, phase = this.currentPhase, options = {}) {
    const key = String(frameType || '').toUpperCase();
    if (!FRAME_SPECS[key]) {
      return { allowed: false, reason: 'UNKNOWN_FRAME', cost: 0 };
    }
    const spec = resolveFrameSpec(key);
    const activePhase = Number(phase) || 1;

    // Phase 1 Orbital Heavy Lane Jamming Rule: Only light Autonomous Goliath/HIVE-12 (<=300 T-Watts) allowed in Phase 1!
    if (activePhase === 1 && !spec.availablePhase1 && spec.costTWatts > 300) {
      return { allowed: false, reason: 'PHASE_1_HEAVY_ORBITAL_JAMMED', cost: spec.costTWatts };
    }

    const cdRemaining = this.cooldowns[team]?.[key] || 0;
    if (cdRemaining > 0) {
      return { allowed: false, reason: 'POST_DESTRUCTION_COOLDOWN', remainingSec: cdRemaining, cost: spec.costTWatts };
    }

    // Squad Fleet Cap (Max 1 Heavy Vanguard Frame [BULWARK/STRIDER] + Max 1 Support Rig [ANVIL/GOLIATH] per squad)
    const activeTeamFrames = this.frames.filter((f) => f && f.alive && f.team === team);
    const sameCategoryActive = activeTeamFrames.some((f) => f.category === spec.category);
    if (sameCategoryActive) {
      return { allowed: false, reason: `FLEET_CAP_${spec.category}_ACTIVE`, cost: spec.costTWatts };
    }

    const cost = this.getFrameCost(key, Boolean(options.hasCommander));
    if (this.getTWatts(team) < cost) {
      return { allowed: false, reason: 'INSUFFICIENT_TWATTS', cost, balance: this.getTWatts(team) };
    }

    return { allowed: true, reason: 'READY', cost };
  }

  canDeployFrame(team, frameType, phase = this.currentPhase, options = {}) {
    return this.getDeployCheck(team, frameType, phase, options).allowed;
  }

  deployFrame(team, frameType, x, y, options = {}) {
    const phase = options.phase !== undefined ? options.phase : Math.max(this.currentPhase, 2);
    const check = this.getDeployCheck(team, frameType, options.phase !== undefined ? options.phase : phase, options);
    if (!check.allowed && !options.force) {
      return null;
    }

    if (!options.force) {
      this.tWatts[team] = Math.max(0, (this.tWatts[team] || 0) - check.cost);
    }

    const frame = new VanguardFrame({
      frameType,
      team,
      x,
      y,
      angle: options.angle || 0,
      loadout: options.loadout,
      payloadMode: options.payloadMode,
      hangarModules: options.hangarModules ?? options.equippedHangarModules ?? null,
      dropVisualTimer: options.dropDelaySec ?? 1.5
    });

    // Ensure heavy frames never spawn inside an infantry-only <2.6m ZPC vault
    if (options.world) {
      frame._enforceVaultAndWorldBounds(options.world, x, y);
    }

    this.frames.push(frame);
    return frame;
  }

  getActiveFrames(team = null) {
    return this.frames.filter((f) => f && f.alive && (!team || f.team === team));
  }

  tryPlayerRodeoOrHijack(operator, enemyMechs = null, events = null, world = null) {
    if (!operator || !operator.alive || operator.downed || operator.inMechId) {
      return { success: false, reason: 'OPERATOR_UNAVAILABLE' };
    }
    const candidates = Array.isArray(enemyMechs)
      ? enemyMechs.filter((m) => m && m.alive && m.team !== operator.team)
      : this.frames.filter((m) => m && m.alive && m.team !== operator.team);

    let nearest = null;
    let bestD2 = Infinity;
    for (const mech of candidates) {
      if (!mech.autonomous && mech.rodeoCooldown > 0) continue;
      const reach = (mech.radius || 26) + (operator.radius || 12) + 42;
      const d2 = distSq(operator.x, operator.y, mech.x, mech.y);
      if (d2 <= reach * reach && d2 < bestD2) {
        bestD2 = d2;
        nearest = mech;
      }
    }

    if (!nearest) {
      return { success: false, reason: 'NO_ENEMY_MECH_IN_RANGE' };
    }

    // Autonomous Goliath Cyber-Hijack (Recon Cyber-Deck or EMP-glitched crawler)
    if (nearest.frameType === 'GOLIATH' || nearest.autonomous) {
      nearest.hijack(operator.team, 35.0);
      if (Array.isArray(events)) {
        events.push({
          type: 'GOLIATH_CYBER_HIJACKED',
          mechId: nearest.id,
          operatorId: operator.id,
          hijackedTeam: operator.team
        });
      }
      return {
        success: true,
        action: 'CYBER_HIJACK',
        mech: nearest,
        hijackedTeam: operator.team
      };
    }

    // Player Enemy-Mech Rodeo Hatch Breach & Contraband Core-Steal!
    nearest.startRodeo(operator);
    const breach = nearest.executeRodeoBreach(operator, events, world);
    return {
      success: Boolean(breach.breached),
      action: 'RODEO_CORE_STEAL',
      mech: nearest,
      damage: breach.damage,
      destroyed: breach.destroyed,
      contrabandCrate: breach.contrabandCrate
    };
  }

  update(dt, world = null, operators = [], enemies = [], ballistics = null, callbacks = {}) {
    // Passive orbital T-Watt collector tick
    for (const team of Object.keys(this.tWatts)) {
      this.tWatts[team] += this.passiveCollectorRatePerSec * dt;
    }

    // Tick post-destruction drop cooldowns
    for (const team of Object.keys(this.cooldowns)) {
      for (const fType of Object.keys(this.cooldowns[team])) {
        if (this.cooldowns[team][fType] > 0) {
          this.cooldowns[team][fType] = Math.max(0, this.cooldowns[team][fType] - dt);
        }
      }
    }

    const allCombatants = [...operators, ...enemies];

    for (const frame of this.frames) {
      if (!frame) continue;
      const wasAlive = frame.alive;

      if (frame.alive) {
        const hostiles = allCombatants.filter((u) => u && u.alive && u.team !== frame.team);
        frame.update(dt, world, operators, hostiles, ballistics, callbacks);

        // Anvil Dorsal Remote-Weld Crane Hangar Module: repairs adjacent friendly mechs within 10m!
        if (frame.hangarModifiers?.auraMechRepairPerSec > 0) {
          const craneR2 = (10 * PX_PER_M) ** 2;
          for (const allyFrame of this.frames) {
            if (allyFrame && allyFrame.alive && allyFrame.id !== frame.id && allyFrame.team === frame.team) {
              if (distSq(frame.x, frame.y, allyFrame.x, allyFrame.y) <= craneR2) {
                allyFrame.hp = Math.min(allyFrame.maxHp, allyFrame.hp + frame.hangarModifiers.auraMechRepairPerSec * dt);
              }
            }
          }
        }

        // Cryo-Vault Helios 45-ton Bulwark Breakable Ice Basin Physics (GDD Section 4.2 Stage 3)
        if (frame.frameType === 'BULWARK' && world && Array.isArray(world.hazards)) {
          for (const h of world.hazards) {
            if (h && h.type === 'ICE_BASIN' && !h.cracked) {
              const r = Number(h.radius || 90);
              if (distSq(frame.x, frame.y, h.x, h.y) <= r * r && Math.hypot(frame.vx, frame.vy) < 12) {
                h.tileHp = (h.tileHp ?? 2500) - 900 * dt;
                if (h.tileHp <= 0) {
                  h.cracked = true;
                  frame.statusEffects.cryoFreezeTimer = 5.0; // 5s mobility freeze
                  frame.takeDamage(250, 5, 0, true);
                }
              }
            }
          }
        }
      }

      // Start post-destruction cooldown & award +250 T-Watt Anti-Snowball Bounty!
      if (wasAlive && !frame.alive) {
        const spec = FRAME_SPECS[frame.frameType] || FRAME_SPECS.BULWARK;
        if (!this.cooldowns[frame.team]) this.cooldowns[frame.team] = {};
        this.cooldowns[frame.team][frame.frameType] = spec.dropCooldownSec;

        const bountyTeam = frame.team === 'PLAYER' ? 'KESTREL_1' : 'PLAYER';
        this.earnTWatts(bountyTeam, 250);

        if (callbacks && typeof callbacks.onMechDestroyed === 'function') {
          callbacks.onMechDestroyed(frame, bountyTeam);
        }
      }
    }

    this.frames = this.frames.filter((f) => f && f.alive);
  }
}
