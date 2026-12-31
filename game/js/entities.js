// IRONBOUND: PROTOCOL ZERO -- Combat Operators, Role Abilities, Deployables & 8 Cross-Role Combos
// Implements Chapter 02 GDD Sections 1.1-2.2 (Native ES Module for Browser & Node.js >=20)

import * as Constants from './constants.js';
import { PALETTE, SCALE, GAME_CONFIG, ROLES, WEAPONS } from './constants.js';
import { computeArmorDamage } from './ballistics.js';

const PX_PER_M = Number(SCALE) || 10;

const FALLBACK_TEMP_WEAPONS = {
  XR99_SINGULARITY: {
    id: 'XR99_SINGULARITY',
    name: 'XR-99 "Singularity" Vortex Cannon',
    isTemporary: true,
    durabilityShots: 14,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    hvtGlowColor: '#A855F7',
    specialBehavior: 'vortex_pull',
    damage: 165,
    ap: 5,
    rpm: 85,
    projectileSpeed: 760,
    rangePx: 920,
    splashRadiusPx: 95,
    heatPerShot: 7.5
  },
  M404_HELLBORE: {
    id: 'M404_HELLBORE',
    name: 'M-404 "Hellbore" Thermite Plasma Lance',
    isTemporary: true,
    durabilityShots: 45,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    hvtGlowColor: '#F97316',
    specialBehavior: 'thermite_pierce_pool',
    damage: 52,
    ap: 4,
    rpm: 420,
    projectileSpeed: 1050,
    rangePx: 780,
    heatPerShot: 3.2
  },
  ARC7_TEMPEST: {
    id: 'ARC7_TEMPEST',
    name: 'ARC-7 "Chain-Tempest" Tesla Caster',
    isTemporary: true,
    durabilityShots: 32,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    hvtGlowColor: '#38BDF8',
    specialBehavior: 'chain_lightning_arc',
    damage: 68,
    ap: 4,
    rpm: 220,
    projectileSpeed: 1180,
    rangePx: 640,
    heatPerShot: 4.5
  },
  V12_WIDOWMAKER: {
    id: 'V12_WIDOWMAKER',
    name: 'V-12 "Widowmaker" Smart-Lock Micro-Missile Pod',
    isTemporary: true,
    durabilityShots: 24,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    hvtGlowColor: '#EF4444',
    specialBehavior: 'homing_missile',
    damage: 88,
    ap: 4,
    rpm: 260,
    projectileSpeed: 680,
    rangePx: 980,
    splashRadiusPx: 55,
    heatPerShot: 4.0
  },
  KV0_CHRONOSHEAR: {
    id: 'KV0_CHRONOSHEAR',
    name: 'KV-0 "Chrono-Shear" Stasis Railgun',
    isTemporary: true,
    durabilityShots: 10,
    burnInSeconds: 90,
    dropOnDeathLootable: true,
    hvtGlowColor: '#22D3EE',
    specialBehavior: 'stasis_rail_shatter',
    damage: 195,
    ap: 5,
    rpm: 65,
    projectileSpeed: 1750,
    rangePx: 1450,
    heatPerShot: 11.0
  },
  OMEGA1_GODHAMMER: {
    id: 'OMEGA1_GODHAMMER',
    name: 'OMEGA-1 "Godhammer" Orbital Beacon Rifle',
    isTemporary: true,
    durabilityShots: 8,
    burnInSeconds: 75,
    dropOnDeathLootable: true,
    hvtGlowColor: '#F59E0B',
    specialBehavior: 'micro_orbital_lance',
    damage: 240,
    ap: 5,
    rpm: 55,
    projectileSpeed: 1500,
    rangePx: 1350,
    splashRadiusPx: 85,
    heatPerShot: 12.5
  }
};

export function resolveTempWeaponSpec(idOrSpec) {
  const catalog = Constants.TEMP_WEAPONS || FALLBACK_TEMP_WEAPONS;
  if (!idOrSpec) return null;
  if (typeof idOrSpec === 'object') {
    const key = String(idOrSpec.id || idOrSpec.weaponId || '').toUpperCase();
    const base = catalog[key] || FALLBACK_TEMP_WEAPONS[key] || {};
    const merged = { ...base, ...idOrSpec, isTemporary: true, dropOnDeathLootable: true };
    if (!merged.id) merged.id = key || 'XR99_SINGULARITY';
    merged.durabilityShots = Number(merged.durabilityShots ?? base.durabilityShots ?? 14);
    merged.burnInSeconds = Number(merged.burnInSeconds ?? base.burnInSeconds ?? 90);
    return merged;
  }
  const key = String(idOrSpec).toUpperCase();
  const found = catalog[key] || FALLBACK_TEMP_WEAPONS[key];
  if (!found) return null;
  return { ...found, isTemporary: true, dropOnDeathLootable: true };
}

export function createLootableContrabandCrate({ x, y, weaponSpec, remainingAmmo, remainingTimer, droppedBy = null, droppedByTeam = null }) {
  const spec = resolveTempWeaponSpec(weaponSpec) || FALLBACK_TEMP_WEAPONS.XR99_SINGULARITY;
  const shots = Math.max(1, Number(remainingAmmo ?? spec.durabilityShots) || 1);
  const timer = Math.max(15, Number(remainingTimer ?? spec.burnInSeconds) || 60);
  return {
    id: `crate_contraband_${nextEntitySeq++}`,
    type: 'CONTRABAND_CRATE',
    x: Number(x) || 0,
    y: Number(y) || 0,
    radius: 16,
    weaponId: spec.id,
    weaponName: spec.name,
    weaponSpec: spec,
    remainingAmmo: shots,
    durabilityShots: shots,
    remainingTimer: timer,
    burnInSeconds: timer,
    hvtGlowColor: spec.hvtGlowColor || '#A855F7',
    specialBehavior: spec.specialBehavior,
    isMythic: true,
    isContraband: true,
    droppedBy,
    droppedByTeam,
    looted: false,
    alive: true
  };
}

const ROLE_DEFAULTS = {
  BREACHER: {
    id: 'BREACHER',
    name: 'Breacher',
    title: 'Vanguard Anchor',
    hp: 100,
    armorHp: 125,
    frontArmorTier: 3,
    flankArmorTier: 2,
    walkSpeed: 4.1,
    sprintSpeed: 5.6,
    maxArmorCells: 4,
    primaryWeaponId: 'BREACH_SHOTGUN',
    cooldowns: { q: 14, e: 22, ultimate: 150 }
  },
  ENGINEER: {
    id: 'ENGINEER',
    name: 'Tactical Engineer',
    title: 'Ironwright',
    hp: 100,
    armorHp: 100,
    frontArmorTier: 2,
    flankArmorTier: 2,
    walkSpeed: 4.1,
    sprintSpeed: 5.8,
    maxArmorCells: 6,
    primaryWeaponId: 'ASSAULT_RIFLE',
    cooldowns: { q: 18, e: 25, ultimate: 165 }
  },
  RECON: {
    id: 'RECON',
    name: 'Recon / Cyber-EW',
    title: 'Spectre-EW',
    hp: 100,
    armorHp: 75, // 50 Kinetic Armor + 25 Regenerating Adaptive Shield
    adaptiveShieldCap: 25,
    frontArmorTier: 2,
    flankArmorTier: 2,
    walkSpeed: 4.25,
    sprintSpeed: 6.15,
    maxArmorCells: 4,
    primaryWeaponId: 'DMR_RIFLE',
    cooldowns: { q: 16, e: 24, ultimate: 160 }
  },
  COMMANDER: {
    id: 'COMMANDER',
    name: 'Overwatch Commander',
    title: 'A.E.G.I.S. Uplink',
    hp: 100,
    armorHp: 100, // 75 Kinetic Armor + 25 Tactical Comms Rig
    frontArmorTier: 2,
    flankArmorTier: 2,
    walkSpeed: 4.1,
    sprintSpeed: 5.85,
    maxArmorCells: 4,
    primaryWeaponId: 'ASSAULT_RIFLE',
    cooldowns: { q: 22, e: 14, ultimate: 180 }
  }
};

const FALLBACK_WEAPONS = {
  ASSAULT_RIFLE: {
    id: 'ASSAULT_RIFLE',
    name: 'Aegis M42-K Carbine',
    damage: 28,
    ap: 2,
    rpm: 720,
    projectileSpeed: 780,
    rangePx: 650,
    heatPerShot: 2.8,
    magSize: 30,
    reloadSec: 2.05,
    pellets: 1,
    spreadRad: 0.015
  },
  BREACH_SHOTGUN: {
    id: 'BREACH_SHOTGUN',
    name: 'Hammerhead 12G',
    damage: 18,
    ap: 1,
    rpm: 150,
    projectileSpeed: 480,
    rangePx: 240,
    heatPerShot: 6.5,
    magSize: 8,
    reloadSec: 2.4,
    pellets: 8,
    spreadRad: 0.14
  },
  PDW_SMG: {
    id: 'PDW_SMG',
    name: 'Kestrel VX-9 PDW',
    damage: 22,
    ap: 1,
    rpm: 900,
    projectileSpeed: 560,
    rangePx: 420,
    heatPerShot: 2.1,
    magSize: 36,
    reloadSec: 1.85,
    pellets: 1,
    spreadRad: 0.025
  },
  DMR_RIFLE: {
    id: 'DMR_RIFLE',
    name: 'Longbow SR-10 DMR',
    damage: 58,
    ap: 3,
    rpm: 260,
    projectileSpeed: 980,
    rangePx: 950,
    heatPerShot: 5.5,
    magSize: 15,
    reloadSec: 2.2,
    pellets: 1,
    spreadRad: 0.004
  },
  LMG_SUPPRESSOR: {
    id: 'LMG_SUPPRESSOR',
    name: 'Vulcan SAW-12 LMG',
    damage: 32,
    ap: 3,
    rpm: 650,
    projectileSpeed: 810,
    rangePx: 700,
    heatPerShot: 3.4,
    magSize: 75,
    reloadSec: 3.4,
    pellets: 1,
    spreadRad: 0.022
  },
  COIL_SNIPER: {
    id: 'COIL_SNIPER',
    name: 'Helios AMR-X Rail Rifle',
    damage: 135,
    ap: 5,
    rpm: 55,
    projectileSpeed: 1450,
    rangePx: 1400,
    heatPerShot: 16.0,
    magSize: 5,
    reloadSec: 2.8,
    pellets: 1,
    spreadRad: 0.0
  }
};

let nextEntitySeq = 1;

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

function resolveRoleSpec(roleId) {
  const key = String(roleId || 'BREACHER').toUpperCase();
  const base = ROLE_DEFAULTS[key] || ROLE_DEFAULTS.BREACHER;
  const ext = (ROLES && ROLES[key]) || {};
  const extSpeedPx = typeof ext.speed === 'number' ? (ext.speed > 20 ? ext.speed : ext.speed * PX_PER_M) : null;
  return {
    id: base.id,
    name: ext.name || base.name,
    title: ext.title || base.title,
    hp: Number(ext.hp) || base.hp,
    armorHp: Number(ext.armorHp ?? ext.armor) || base.armorHp,
    adaptiveShieldCap: base.adaptiveShieldCap || 0,
    frontArmorTier: Number(ext.frontArmorTier) || base.frontArmorTier,
    flankArmorTier: Number(ext.flankArmorTier) || base.flankArmorTier,
    walkSpeedPx: base.walkSpeed * PX_PER_M,
    sprintSpeedPx: extSpeedPx || base.sprintSpeed * PX_PER_M,
    maxArmorCells: base.maxArmorCells,
    primaryWeaponId: ext.primaryWeaponId || base.primaryWeaponId,
    cooldowns: {
      q: Number(ext.abilities?.q?.cooldown) || base.cooldowns.q,
      e: Number(ext.abilities?.e?.cooldown) || base.cooldowns.e,
      ultimate: Number(ext.abilities?.ultimate?.cooldown) || base.cooldowns.ultimate
    }
  };
}

function resolveWeaponSpec(weaponOrId, fallbackId = 'ASSAULT_RIFLE') {
  if (weaponOrId && typeof weaponOrId === 'object' && weaponOrId.damage) {
    return {
      ...FALLBACK_WEAPONS[fallbackId],
      ...weaponOrId,
      magSize: Number(weaponOrId.magSize ?? weaponOrId.magazineSize) || 30,
      reloadSec: Number(weaponOrId.reloadSec ?? weaponOrId.reloadTime) || 2.05,
      heatPerShot: Number(weaponOrId.heatPerShot ?? 3.0)
    };
  }
  const key = String(weaponOrId || fallbackId).toUpperCase();
  const ext = (WEAPONS && WEAPONS[key]) || null;
  const base = FALLBACK_WEAPONS[key] || FALLBACK_WEAPONS.ASSAULT_RIFLE;
  if (!ext) return { ...base };
  return {
    ...base,
    ...ext,
    magSize: Number(ext.magSize ?? ext.magazineSize) || base.magSize,
    reloadSec: Number(ext.reloadSec ?? ext.reloadTime) || base.reloadSec,
    heatPerShot: Number(ext.heatPerShot ?? base.heatPerShot),
    pellets: Number(ext.pellets ?? base.pellets ?? 1)
  };
}

export class Operator {
  constructor(configOrId = {}, arg2, arg3, arg4, arg5, arg6) {
    let cfg = {};
    if (typeof configOrId === 'object' && configOrId !== null) {
      cfg = configOrId;
    } else {
      const validRoles = ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER'];
      const a2Upper = String(arg2 || '').toUpperCase();
      const a3Upper = String(arg3 || '').toUpperCase();
      const roleFirst = validRoles.includes(a2Upper) || !validRoles.includes(a3Upper);
      cfg = {
        id: configOrId,
        roleId: roleFirst ? arg2 : arg3,
        team: roleFirst ? arg3 : arg2,
        x: arg4,
        y: arg5,
        name: arg6
      };
    }

    const roleKey = String(cfg.roleId || cfg.role || 'BREACHER').toUpperCase();
    const spec = resolveRoleSpec(roleKey);

    this.id = cfg.id || `op_${nextEntitySeq++}`;
    this.name = cfg.name || `${spec.name}-${this.id.slice(-2).toUpperCase()}`;
    this.team = cfg.team || 'PLAYER';
    this.roleId = spec.id;
    this.roleTitle = spec.title;
    this.isPlayer = Boolean(cfg.isPlayer);

    this.x = Number(cfg.x) || 0;
    this.y = Number(cfg.y) || 0;
    this.vx = 0;
    this.vy = 0;
    this.angle = Number(cfg.angle) || 0;
    this.radius = Number(cfg.radius) || (this.roleId === 'BREACHER' ? 13 : 12);

    this.maxHp = Number(cfg.maxHp) || spec.hp;
    this.hp = cfg.hp !== undefined ? Number(cfg.hp) : this.maxHp;

    this.maxArmorHp = Number(cfg.maxArmorHp) || spec.armorHp;
    this.armorHp = cfg.armorHp !== undefined ? Number(cfg.armorHp) : this.maxArmorHp;
    this.frontArmorTier = cfg.frontArmorTier !== undefined ? Number(cfg.frontArmorTier) : spec.frontArmorTier;
    this.flankArmorTier = cfg.flankArmorTier !== undefined ? Number(cfg.flankArmorTier) : spec.flankArmorTier;
    this.armorTier = this.frontArmorTier;
    this.armorCells = cfg.armorCells !== undefined ? Number(cfg.armorCells) : spec.maxArmorCells;
    this.maxArmorCells = spec.maxArmorCells;
    this.adaptiveShieldCap = spec.adaptiveShieldCap;

    this.walkSpeedPx = spec.walkSpeedPx;
    this.sprintSpeedPx = spec.sprintSpeedPx;

    this.maxStamina = 100;
    this.stamina = cfg.stamina !== undefined ? Number(cfg.stamina) : 100;
    this.staminaRegenDelay = 0;

    this.heat = cfg.heat !== undefined ? Number(cfg.heat) : 0;
    this.overheated = Boolean(cfg.overheated);
    this.overheatTimer = 0;
    this.purgeBuffTimer = Number(cfg.purgeBuffTimer) || 0;
    this.purgeLockoutTimer = 0;
    this.steamCloudTimer = 0;

    this.weapon = resolveWeaponSpec(cfg.weapon || cfg.weaponId, spec.primaryWeaponId);
    this.ammo = cfg.ammo !== undefined ? Number(cfg.ammo) : this.weapon.magSize;
    this.reloading = Boolean(cfg.reloading);
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.consecutiveShots = 0;

    this.zpcCarried = Number(cfg.zpcCarried) || 0;
    this.scrapCarried = Number(cfg.scrapCarried) || 0;
    this.emPingTimer = 4.0;
    this.emPingActive = false;

    // v2.0 Volatile Temporary Prototype Contraband Weapon System (Full-Loot Droppable on Death!)
    this.tempWeapon = null;
    this.tempAmmo = 0;
    this.tempBurnTimer = 0;
    this.useTempWeaponActive = false;
    this.lastDroppedContrabandCrate = null;
    this._lastWorld = null;
    this._lastEvents = null;
    if (cfg.tempWeapon) {
      this.equipTempWeapon(cfg.tempWeapon, cfg.tempAmmo, cfg.tempBurnTimer);
    }

    // v2.0 Explicit Sub-Gadget Cycling for [C] / [Alt+E]
    const subGadgetMap = {
      ENGINEER: ['SENTINEL_TURRET', 'RAIL_MORTAR', 'DOME_APS'],
      COMMANDER: ['KINETIC_ROD', 'CHAFF_SMOKE', 'LIDAR_SWEEP'],
      BREACHER: ['EMP_THERMITE', 'THERMITE', 'EMP'],
      RECON: ['ECM_SPOOFER', 'CYBER_HACK']
    };
    this.subGadgetList = subGadgetMap[this.roleId] || ['DEFAULT'];
    this.subGadgetIndex = 0;
    this.selectedSubGadget = this.subGadgetList[0];

    this.alive = cfg.alive !== undefined ? Boolean(cfg.alive) : true;
    this.downed = Boolean(cfg.downed);
    this.bleedoutHp = 120;
    this.reviveProgress = 0;
    this.blackboxDropped = false;
    this.allowDbno = cfg.allowDbno !== undefined ? Boolean(cfg.allowDbno) : true;

    this.inMechId = cfg.inMechId || null;
    this.deployables = Array.isArray(cfg.deployables) ? cfg.deployables : [];

    this.abilityCooldowns = { q: 0, e: 0, ultimate: 0 };
    this.maxCooldowns = { ...spec.cooldowns };
    this.eCharges = this.roleId === 'BREACHER' || this.roleId === 'ENGINEER' ? 2 : 1;
    this.maxECharges = this.eCharges;
    this.eConstructCycle = 0;
    this.orbitalCharge = 100; // Overwatch shared orbital capacitor (0..100 T-Charge)
    this.outOfCombatTimer = 5.0;
    this.acousticRadiusPx = 12 * PX_PER_M;
    this.emRadiusPx = 0;

    this.statusEffects = {
      overshield: 0,
      juggernautTimer: 0,
      exoRamTimer: 0,
      exoRamAngle: 0,
      shieldActive: false,
      shieldPlanted: false,
      shieldHp: 1200,
      shieldMaxHp: 1200,
      commandPulseTimer: 0,
      hammerCooldownBuff: 0,
      ecmCloakedTimer: 0,
      chaffMaskedTimer: 0,
      laserPaintedTimer: 0,
      laserPainterId: null,
      ambushExposedTimer: 0,
      aegisOverwatchTimer: 0,
      thermalFracturedTimer: 0,
      empGlitchTimer: 0,
      actuatorLockTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      cryoFrost: 0,
      suppression: 0,
      platingTimer: 0,
      ...(cfg.statusEffects || {})
    };
  }

  get isTargetable() {
    return this.alive && !this.inMechId;
  }

  get shieldActive() {
    return Boolean(this.statusEffects?.shieldActive);
  }

  get painted() {
    return Boolean(this.statusEffects?.laserPaintedTimer > 0);
  }

  equipWeapon(weaponOrId) {
    this.weapon = resolveWeaponSpec(weaponOrId, this.weapon?.id || 'ASSAULT_RIFLE');
    this.ammo = this.weapon.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
  }

  equipTempWeapon(tempWeaponIdOrSpec, remainingAmmo = null, remainingTimer = null) {
    let specInput = tempWeaponIdOrSpec;
    let ammoOverride = remainingAmmo;
    let timerOverride = remainingTimer;
    if (tempWeaponIdOrSpec && typeof tempWeaponIdOrSpec === 'object' && tempWeaponIdOrSpec.weaponId) {
      specInput = tempWeaponIdOrSpec.weaponSpec || tempWeaponIdOrSpec.weaponId;
      if (ammoOverride === null) ammoOverride = tempWeaponIdOrSpec.remainingAmmo ?? tempWeaponIdOrSpec.durabilityShots;
      if (timerOverride === null) timerOverride = tempWeaponIdOrSpec.remainingTimer ?? tempWeaponIdOrSpec.burnInSeconds;
    }
    const spec = resolveTempWeaponSpec(specInput);
    if (!spec) return null;
    this.tempWeapon = spec;
    this.tempAmmo = Math.max(1, Number(ammoOverride ?? spec.durabilityShots) || spec.durabilityShots);
    this.tempBurnTimer = Math.max(1, Number(timerOverride ?? spec.burnInSeconds) || spec.burnInSeconds);
    this.useTempWeaponActive = true;
    return this.tempWeapon;
  }

  toggleTempWeapon() {
    if (!this.tempWeapon || this.tempAmmo <= 0 || this.tempBurnTimer <= 0) {
      this.useTempWeaponActive = false;
      return false;
    }
    this.useTempWeaponActive = !this.useTempWeaponActive;
    return this.useTempWeaponActive;
  }

  cycleSubGadget() {
    if (!Array.isArray(this.subGadgetList) || this.subGadgetList.length === 0) return null;
    this.subGadgetIndex = (this.subGadgetIndex + 1) % this.subGadgetList.length;
    this.selectedSubGadget = this.subGadgetList[this.subGadgetIndex];
    return this.selectedSubGadget;
  }

  _dropContrabandOnDeath(world = null, events = null, callbacks = null) {
    if (!this.tempWeapon || this.tempAmmo <= 0 || this.tempBurnTimer <= 0) {
      return null;
    }
    const targetWorld = world || this._lastWorld;
    const targetEvents = events || this._lastEvents;
    const crate = createLootableContrabandCrate({
      x: this.x,
      y: this.y,
      weaponSpec: this.tempWeapon,
      remainingAmmo: this.tempAmmo,
      remainingTimer: this.tempBurnTimer,
      droppedBy: this.id,
      droppedByTeam: this.team
    });
    this.lastDroppedContrabandCrate = crate;
    this.tempWeapon = null;
    this.tempAmmo = 0;
    this.tempBurnTimer = 0;
    this.useTempWeaponActive = false;

    if (targetWorld) {
      if (typeof targetWorld.spawnContrabandCrate === 'function') {
        targetWorld.spawnContrabandCrate(crate);
      } else {
        if (!Array.isArray(targetWorld.lootCrates)) targetWorld.lootCrates = [];
        targetWorld.lootCrates.push(crate);
      }
    }
    if (Array.isArray(targetEvents)) {
      targetEvents.push({
        type: 'CONTRABAND_DROPPED',
        crate,
        weaponId: crate.weaponId,
        operatorId: this.id,
        team: this.team,
        x: crate.x,
        y: crate.y
      });
    }
    if (callbacks && typeof callbacks.onContrabandDropped === 'function') {
      callbacks.onContrabandDropped(crate, this);
    }
    return crate;
  }

  startReload() {
    if (!this.alive || this.downed || this.reloading || this.ammo >= this.weapon.magSize) {
      return false;
    }
    this.reloading = true;
    const isDry = this.ammo <= 0;
    const baseSec = this.weapon.reloadSec || 2.05;
    this.reloadTimer = isDry ? baseSec * 1.25 : baseSec;
    return true;
  }

  swapArmorPlate() {
    if (!this.alive || this.downed || this.armorCells <= 0 || this.armorHp >= this.maxArmorHp) {
      return false;
    }
    this.armorCells -= 1;
    this.armorHp = Math.min(this.maxArmorHp, this.armorHp + 50);
    this.statusEffects.platingTimer = this.roleId === 'ENGINEER' ? 1.6 : 2.4;
    return true;
  }

  addHeat(amount) {
    if (amount <= 0) return;
    this.heat = Math.min(100, this.heat + amount);
    if (this.heat >= 100 && !this.overheated) {
      this.heat = 100;
      this.overheated = true;
      this.overheatTimer = 3.2; // 3.2s forced emergency radiator pop
      if (this.statusEffects.shieldActive) {
        this.statusEffects.shieldActive = false;
        this.statusEffects.shieldPlanted = false;
      }
      this.emRadiusPx = 60 * PX_PER_M;
    }
  }

  triggerActiveCoolantPurge() {
    const minHeat = GAME_CONFIG?.purgeMinHeat ?? 90;
    const maxHeat = GAME_CONFIG?.purgeMaxHeat ?? 99;

    if (!this.alive || this.downed) {
      return { success: false, reason: 'INCAPACITATED', heatAfter: this.heat };
    }
    if (this.overheated) {
      return { success: false, reason: 'OVERHEATED', heatAfter: this.heat };
    }
    if (this.purgeLockoutTimer > 0) {
      return { success: false, reason: 'LOCKED_OUT', heatAfter: this.heat };
    }

    if (this.heat >= minHeat && this.heat <= maxHeat) {
      this.heat = Math.max(0, this.heat - 55);
      this.purgeBuffTimer = 5.0; // Overcharge fire-rate (+25%) & rapid cooling (+60%) buff
      this.steamCloudTimer = 3.0; // 4m steam cloud breaking hostile thermal locks
      this.statusEffects.laserPaintedTimer = 0;
      return {
        success: true,
        vented: 55,
        heatAfter: this.heat,
        buffDuration: this.purgeBuffTimer,
        steamCloudRadiusPx: 4 * PX_PER_M
      };
    }

    // Missed precision 90-99% bracket -> 2.0s manual vent lockout per Chapter 02 Section 1.6
    this.purgeLockoutTimer = 2.0;
    return {
      success: false,
      reason: 'OUT_OF_WINDOW',
      heatAfter: this.heat,
      lockoutSec: 2.0
    };
  }

  revive(reviverRoleId = null, insideAnvilAura = false) {
    if (!this.alive || !this.downed) return false;
    this.downed = false;
    this.hp = Math.max(50, Math.round(this.maxHp * 0.5));
    this.bleedoutHp = 120;
    this.reviveProgress = 0;
    if (reviverRoleId === 'ENGINEER' || insideAnvilAura) {
      this.armorHp = Math.min(this.maxArmorHp, this.armorHp + 25);
    }
    return true;
  }

  update(dt, world = null, context = null) {
    if (!this.alive) return;
    if (world) this._lastWorld = world;
    if (context?.events) this._lastEvents = context.events;

    this.outOfCombatTimer += dt;

    // Tick Volatile Temporary Prototype Weapon Burn-In Timer
    if (this.tempWeapon) {
      this.tempBurnTimer = Math.max(0, this.tempBurnTimer - dt);
      if (this.tempBurnTimer <= 0 || this.tempAmmo <= 0) {
        const expiredId = this.tempWeapon.id;
        this.tempWeapon = null;
        this.tempAmmo = 0;
        this.tempBurnTimer = 0;
        this.useTempWeaponActive = false;
        if (Array.isArray(context?.events)) {
          context.events.push({ type: 'TEMP_WEAPON_BURNOUT', operatorId: this.id, weaponId: expiredId });
        }
      }
    }

    // Periodic ZPC Carrier EM Ping (unless shielded inside MCV-9 Anvil APC!)
    if (this.zpcCarried > 0 && !this.inMechId) {
      this.emPingTimer -= dt;
      if (this.emPingTimer <= 0) {
        this.emPingTimer = 4.0;
        this.emPingActive = true;
        this.emRadiusPx = Math.max(this.emRadiusPx, 120 * PX_PER_M);
        if (Array.isArray(context?.events)) {
          context.events.push({
            type: 'ZPC_CARRIER_EM_PING',
            operatorId: this.id,
            team: this.team,
            x: this.x,
            y: this.y,
            zpcCarried: this.zpcCarried
          });
        }
      } else if (this.emPingTimer < 3.2) {
        this.emPingActive = false;
      }
    } else {
      this.emPingActive = false;
    }

    if (this.downed) {
      this.vx = 0;
      this.vy = 0;
      this.bleedoutHp -= 3.4 * dt; // 35.3s total bleedout window per GDD 1.2
      if (this.bleedoutHp <= 0) {
        this.bleedoutHp = 0;
        this.alive = false;
        this.downed = false;
        this.blackboxDropped = true;
        this._dropContrabandOnDeath(world, context?.events, context?.callbacks);
      }
      this._tickStatusEffects(dt);
      this._updateDeployables(dt, world, context);
      return;
    }

    // Stamina regeneration
    if (this.staminaRegenDelay > 0) {
      this.staminaRegenDelay = Math.max(0, this.staminaRegenDelay - dt);
    } else if (this.stamina < this.maxStamina) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 22 * dt);
    }

    // Exo-Rig Thermal Cooling
    const worldCoolMult = Number(world?.coolingModifier) || 1.0;
    const commandCoolMult = this.statusEffects.commandPulseTimer > 0 ? 1.25 : 1.0;
    const purgeCoolMult = this.purgeBuffTimer > 0 ? 1.6 : 1.0;

    if (this.overheated) {
      this.overheatTimer -= dt;
      this.heat = Math.max(25, this.heat - 24 * worldCoolMult * dt);
      if (this.overheatTimer <= 0) {
        this.overheated = false;
        this.overheatTimer = 0;
      }
    } else if (this.heat > 0) {
      const baseCoolRate = 12 * worldCoolMult * commandCoolMult * purgeCoolMult;
      this.heat = Math.max(0, this.heat - baseCoolRate * dt);
    }

    if (this.purgeBuffTimer > 0) this.purgeBuffTimer = Math.max(0, this.purgeBuffTimer - dt);
    if (this.purgeLockoutTimer > 0) this.purgeLockoutTimer = Math.max(0, this.purgeLockoutTimer - dt);
    if (this.steamCloudTimer > 0) this.steamCloudTimer = Math.max(0, this.steamCloudTimer - dt);
    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      if (this.fireCooldown === 0) this.consecutiveShots = Math.max(0, this.consecutiveShots - 1);
    }

    // Weapon Reloading
    if (this.reloading) {
      const reloadSpeedMult =
        (this.statusEffects.commandPulseTimer > 0 ? 1.15 : 1.0) *
        (this.statusEffects.cryoFrost > 0 ? 1 - 0.25 * (this.statusEffects.cryoFrost / 100) : 1.0);
      this.reloadTimer -= dt * reloadSpeedMult;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.reloadTimer = 0;
        this.ammo = this.weapon.magSize;
      }
    }

    // Recon Regenerating Adaptive Shield (top 25 points after 4s out of combat)
    if (this.roleId === 'RECON' && this.outOfCombatTimer >= 4.0 && this.armorHp < this.maxArmorHp) {
      const floorWithoutShield = this.maxArmorHp - this.adaptiveShieldCap;
      const targetCap = Math.min(this.maxArmorHp, Math.max(this.armorHp, floorWithoutShield) + this.adaptiveShieldCap);
      this.armorHp = Math.min(targetCap, this.armorHp + 10 * dt);
    }

    // Overwatch Commander Orbital Capacitor regeneration (1.25 T-Charge/s)
    if (this.roleId === 'COMMANDER' && this.orbitalCharge < 100) {
      this.orbitalCharge = Math.min(100, this.orbitalCharge + 1.25 * dt);
    }

    // Breacher Aegis Shield regeneration when stowed
    if (
      this.roleId === 'BREACHER' &&
      !this.statusEffects.shieldActive &&
      this.abilityCooldowns.q <= 0 &&
      this.statusEffects.shieldHp < this.statusEffects.shieldMaxHp
    ) {
      this.statusEffects.shieldHp = Math.min(
        this.statusEffects.shieldMaxHp,
        this.statusEffects.shieldHp + 90 * dt
      );
    }

    // Ability Cooldowns (66-89% thermal warning slows cooldowns by 15%; Hammer buff accelerates by 30%)
    let cdRate = 1.0;
    if (this.heat >= 66 && this.heat < 90) cdRate *= 0.85;
    if (this.statusEffects.hammerCooldownBuff > 0) cdRate *= 1.3;

    for (const slot of ['q', 'e', 'ultimate']) {
      if (this.abilityCooldowns[slot] > 0) {
        this.abilityCooldowns[slot] = Math.max(0, this.abilityCooldowns[slot] - dt * cdRate);
        if (slot === 'e' && this.abilityCooldowns.e === 0 && this.eCharges < this.maxECharges) {
          this.eCharges += 1;
          if (this.eCharges < this.maxECharges) {
            this.abilityCooldowns.e = this.maxCooldowns.e;
          }
        }
      }
    }

    // Breacher Exo-Ram forward dash impulse
    if (this.statusEffects.exoRamTimer > 0) {
      const ramSpeed = 11.0 * PX_PER_M;
      this.x += Math.cos(this.statusEffects.exoRamAngle) * ramSpeed * dt;
      this.y += Math.sin(this.statusEffects.exoRamAngle) * ramSpeed * dt;
      this._constrainToWorld(world);
    }

    // Acoustic & EM decay
    const minAcoustic = (this.roleId === 'RECON' ? 6 : 12) * PX_PER_M;
    this.acousticRadiusPx = Math.max(minAcoustic, this.acousticRadiusPx - 140 * dt);
    this.emRadiusPx = this.statusEffects.shieldActive ? 45 * PX_PER_M : Math.max(0, this.emRadiusPx - 120 * dt);

    // Burn DoT
    if (this.statusEffects.burnTimer > 0 && this.statusEffects.burnDps > 0) {
      this.takeDamage(this.statusEffects.burnDps * dt, 4, this.angle, true);
    }

    this._tickStatusEffects(dt);
    this._updateDeployables(dt, world, context);
  }

  _tickStatusEffects(dt) {
    const se = this.statusEffects;
    const timers = [
      'juggernautTimer',
      'exoRamTimer',
      'commandPulseTimer',
      'hammerCooldownBuff',
      'ecmCloakedTimer',
      'chaffMaskedTimer',
      'laserPaintedTimer',
      'ambushExposedTimer',
      'aegisOverwatchTimer',
      'thermalFracturedTimer',
      'empGlitchTimer',
      'actuatorLockTimer',
      'burnTimer',
      'platingTimer'
    ];
    for (const key of timers) {
      if (se[key] > 0) {
        se[key] = Math.max(0, se[key] - dt);
      }
    }
    if (se.mobilityFrozen > 0) {
      se.mobilityFrozen = Math.max(0, se.mobilityFrozen - dt);
    }
    se.painted = se.laserPaintedTimer || 0;
    se.shield = se.shieldActive ? se.shieldHp : 0;
    if (typeof this.cryoFrost === 'number' && this.cryoFrost > 0) {
      this.cryoFrost = Math.max(0, this.cryoFrost - 10 * dt);
    }
    if (se.juggernautTimer === 0 && se.overshield > 0) {
      se.overshield = Math.max(0, se.overshield - 25 * dt);
    }
    if (se.suppression > 0) {
      se.suppression = Math.max(0, se.suppression - 18 * dt);
    }
    if (se.cryoFrost > 0) {
      se.cryoFrost = Math.max(0, se.cryoFrost - 10 * dt);
    }
  }

  applyMovement(moveX, moveY, sprinting, dt, world = null) {
    if (!this.alive || this.inMechId) {
      this.vx = 0;
      this.vy = 0;
      return { x: this.x, y: this.y, speed: 0 };
    }

    if (this.statusEffects.actuatorLockTimer > 0) {
      this.vx = 0;
      this.vy = 0;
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

    if (this.downed) {
      speedPx = 0.85 * PX_PER_M; // DBNO crawl at 0.85 m/s
    } else if (this.statusEffects.platingTimer > 0) {
      speedPx = 2.8 * PX_PER_M; // Walking while swapping armor cell
    } else if (this.statusEffects.shieldActive) {
      if (this.statusEffects.shieldPlanted) {
        // Unplant automatically if operator actively sprints, otherwise hold planted position
        if (sprinting) {
          this.statusEffects.shieldPlanted = false;
          speedPx = 3.8 * PX_PER_M;
        } else {
          speedPx = 0;
        }
      } else {
        speedPx = 3.8 * PX_PER_M; // Advancing behind Aegis-VII viewport
      }
    } else if (sprinting) {
      if (this.overheated) {
        speedPx = 5.0 * PX_PER_M; // Capped at 5.0 m/s during thermal shutdown
      } else if (this.stamina > 0) {
        speedPx = this.sprintSpeedPx;
        this.stamina = Math.max(0, this.stamina - 6 * dt);
        this.staminaRegenDelay = 0.9;
      } else {
        speedPx = 5.0 * PX_PER_M; // 0 stamina standard-jog fallback per GDD 1.6
      }
    }

    // ZPC back-harness encumbrance (-10% sprint/move speed per carried ZPC!)
    if (this.zpcCarried > 0) {
      speedPx *= Math.max(0.5, 1 - 0.10 * this.zpcCarried);
    }

    // Cryo-Frost slow (up to -30%, supports both statusEffects.cryoFrost and world ent.cryoFrost)
    const activeFrost = Math.max(this.statusEffects.cryoFrost || 0, this.cryoFrost || 0);
    if (this.statusEffects.mobilityFrozen > 0) {
      this.vx = 0;
      this.vy = 0;
      return { x: this.x, y: this.y, speed: 0 };
    }
    if (activeFrost > 0 && this.roleId !== 'BREACHER') {
      speedPx *= 1 - 0.3 * (activeFrost / 100);
    }

    // Low-gravity stride boost (0.35g Orbital Tether Aegis domes)
    if (world && typeof world.gravityModifier === 'number' && world.gravityModifier < 0.8) {
      speedPx *= 1.15;
    }

    this.vx = nx * speedPx;
    this.vy = ny * speedPx;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (sprinting && !this.downed) {
      const sprintNoise = (this.roleId === 'RECON' ? 14 : 28) * PX_PER_M;
      this.acousticRadiusPx = Math.max(this.acousticRadiusPx, sprintNoise);
    }

    this._constrainToWorld(world);
    return { x: this.x, y: this.y, speed: speedPx };
  }

  _constrainToWorld(world) {
    if (!world) return;
    if (typeof world.resolveCircleCollision === 'function') {
      const resolved = world.resolveCircleCollision(this.x, this.y, this.radius, false);
      if (resolved && typeof resolved.x === 'number' && typeof resolved.y === 'number') {
        this.x = resolved.x;
        this.y = resolved.y;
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

  tryFire(ballistics, world = null, targets = [], callbacks = {}) {
    if (!this.alive || this.downed || this.inMechId) return false;
    if (world) this._lastWorld = world;
    if (this.fireCooldown > 0) return false;

    const firingTemp = Boolean(
      this.useTempWeaponActive && this.tempWeapon && this.tempAmmo > 0 && this.tempBurnTimer > 0
    );

    if (!firingTemp) {
      if (this.reloading) return false;
      if (this.ammo <= 0) {
        this.startReload();
        return false;
      }
    }

    const activeWeapon = firingTemp ? this.tempWeapon : this.weapon;
    const rpm = Number(activeWeapon.rpm) || 600;
    let interval = 60 / rpm;
    if (this.purgeBuffTimer > 0) interval /= 1.25; // Active Coolant Purge overcharge fire-rate buff!
    if (this.statusEffects.commandPulseTimer > 0) interval /= 1.1;
    if (this.statusEffects.aegisOverwatchTimer > 0) interval /= 1.15;

    this.fireCooldown = interval;
    if (firingTemp) {
      this.tempAmmo -= 1;
    } else {
      this.ammo -= 1;
    }
    this.consecutiveShots += 1;

    const heatMult =
      (this.purgeBuffTimer > 0 ? 0.5 : 1.0) *
      (world?.coolingModifier && world.coolingModifier > 1 ? 0.75 : 1.0);
    this.addHeat((activeWeapon.heatPerShot || 3.0) * heatMult);

    this.acousticRadiusPx = Math.max(this.acousticRadiusPx, 95 * PX_PER_M);

    const pellets = Math.max(1, Number(activeWeapon.pellets) || 1);
    const baseSpread = Number(activeWeapon.spreadRad) || 0;
    const braceMult = this.statusEffects.aegisOverwatchTimer > 0 || this.statusEffects.shieldActive ? 0.45 : 1.0;
    const dmgMult = this.purgeBuffTimer > 0 ? 1.1 : 1.0;

    if (ballistics && typeof ballistics.fire === 'function') {
      for (let i = 0; i < pellets; i++) {
        let offset = 0;
        if (pellets > 1) {
          offset = ((i / (pellets - 1)) - 0.5) * baseSpread * 2 * braceMult;
        } else if (this.consecutiveShots > 12 && !firingTemp) {
          offset = Math.sin(this.consecutiveShots * 0.85) * 0.012 * braceMult;
        }
        ballistics.fire(
          {
            ownerId: this.id,
            team: this.team,
            x: this.x + Math.cos(this.angle) * (this.radius + 2),
            y: this.y + Math.sin(this.angle) * (this.radius + 2),
            angle: this.angle + offset,
            weapon: activeWeapon,
            isTemporaryWeapon: firingTemp,
            specialBehavior: activeWeapon.specialBehavior || null,
            damageMultiplier: dmgMult,
            isTopAttack: activeWeapon.specialBehavior === 'micro_orbital_lance'
          },
          world,
          targets,
          callbacks
        );
      }
    }

    if (firingTemp && this.tempAmmo <= 0) {
      this.tempWeapon = null;
      this.tempBurnTimer = 0;
      this.useTempWeaponActive = false;
    } else if (!firingTemp && this.ammo <= 0) {
      this.startReload();
    }
    return true;
  }

  useAbility(slot, targetX, targetY, context = {}) {
    const normSlot = String(slot || 'q').toLowerCase() === 'x' || String(slot || '').toLowerCase() === 'f'
      ? 'ultimate'
      : String(slot || 'q').toLowerCase();

    if (!['q', 'e', 'ultimate'].includes(normSlot)) {
      return { used: false, reason: 'INVALID_SLOT' };
    }
    if (!this.alive || this.downed) {
      return { used: false, reason: 'INCAPACITATED' };
    }
    if (this.overheated) {
      return { used: false, reason: 'THERMAL_SHUTDOWN' };
    }

    const tx = typeof targetX === 'number' ? targetX : this.x + Math.cos(this.angle) * 140;
    const ty = typeof targetY === 'number' ? targetY : this.y + Math.sin(this.angle) * 140;

    // Breacher [Q] shield toggle-off is allowed anytime while active
    if (this.roleId === 'BREACHER' && normSlot === 'q' && this.statusEffects.shieldActive && !context.plantToggle) {
      this.statusEffects.shieldActive = false;
      this.statusEffects.shieldPlanted = false;
      this.abilityCooldowns.q = this.maxCooldowns.q * 0.35;
      this.deployables = this.deployables.filter((d) => d.type !== 'AEGIS_SHIELD');
      return { used: true, roleId: this.roleId, slot: 'q', ability: 'AEGIS_SHIELD_STOWED' };
    }

    if (normSlot === 'e') {
      if (this.eCharges <= 0 && this.abilityCooldowns.e > 0) {
        return { used: false, reason: 'COOLDOWN', remaining: this.abilityCooldowns.e };
      }
    } else if (this.abilityCooldowns[normSlot] > 0) {
      return { used: false, reason: 'COOLDOWN', remaining: this.abilityCooldowns[normSlot] };
    }

    switch (this.roleId) {
      case 'BREACHER':
        return this._useBreacherAbility(normSlot, tx, ty, context);
      case 'ENGINEER':
        return this._useEngineerAbility(normSlot, tx, ty, context);
      case 'RECON':
        return this._useReconAbility(normSlot, tx, ty, context);
      case 'COMMANDER':
        return this._useCommanderAbility(normSlot, tx, ty, context);
      default:
        return { used: false, reason: 'UNKNOWN_ROLE' };
    }
  }

  _consumeAbilitySlot(slot, customCd = null) {
    if (slot === 'e') {
      this.eCharges = Math.max(0, this.eCharges - 1);
      if (this.abilityCooldowns.e <= 0) {
        this.abilityCooldowns.e = customCd ?? this.maxCooldowns.e;
      }
    } else {
      this.abilityCooldowns[slot] = customCd ?? this.maxCooldowns[slot];
    }
  }

  _useBreacherAbility(slot, tx, ty, context) {
    const allies = context.squad || context.allies || [this];
    const enemies = context.enemies || [];
    const world = context.world || null;

    if (slot === 'q') {
      // Aegis-VII Kinetic Barrier (1,200 HP directional shield; 3.2m wide when Mag-Planted)
      const planted = Boolean(context.planted || context.altFire || context.plantToggle);
      this.statusEffects.shieldActive = true;
      this.statusEffects.shieldPlanted = planted;
      if (this.statusEffects.shieldHp <= 0) this.statusEffects.shieldHp = 600;
      this.angle = Math.atan2(ty - this.y, tx - this.x) || this.angle;
      this.deployables = this.deployables.filter((d) => d.type !== 'AEGIS_SHIELD');
      const shieldDep = {
        id: `dep_shield_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'AEGIS_SHIELD',
        x: this.x,
        y: this.y,
        angle: this.angle,
        widthPx: (planted ? 3.2 : 1.8) * PX_PER_M,
        radiusPx: (planted ? 3.2 : 1.8) * PX_PER_M,
        hp: this.statusEffects.shieldHp,
        maxHp: this.statusEffects.shieldMaxHp,
        planted,
        alive: true,
        timer: 30
      };
      this.deployables.push(shieldDep);
      return { used: true, roleId: 'BREACHER', slot: 'q', ability: 'AEGIS_KINETIC_BARRIER', deployable: shieldDep };
    }

    if (slot === 'e') {
      // Dual-Mode Thermite / EMP Breach Charge
      this._consumeAbilitySlot('e');
      const mode = String(context.mode || this.selectedSubGadget || 'EMP_THERMITE').toUpperCase();
      const charge = {
        id: `dep_breach_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'BREACH_CHARGE',
        mode,
        x: tx,
        y: ty,
        radiusPx: 8 * PX_PER_M, // 8m EMP shockwave + 2.4m Thermite breach
        fuseTimer: context.instant ? 0 : 0.45,
        detonated: false,
        alive: true,
        timer: 3.5
      };
      this.deployables.push(charge);
      if (charge.fuseTimer <= 0) {
        this._detonateBreachCharge(charge, world, enemies, context.events);
      }
      return { used: true, roleId: 'BREACHER', slot: 'e', ability: 'DUAL_BREACH_CHARGE', deployable: charge };
    }

    // Ultimate [X]: Juggernaut Overdrive (+75 squad overshield within 12m, 0% heat, Exo-Ram Charge!)
    this._consumeAbilitySlot('ultimate');
    this.heat = 0;
    this.overheated = false;
    this.statusEffects.juggernautTimer = 12.0;
    this.statusEffects.overshield = Math.max(this.statusEffects.overshield, 75);
    this.statusEffects.exoRamAngle = Math.atan2(ty - this.y, tx - this.x);
    this.statusEffects.exoRamTimer = 0.75;

    const auraR2 = (12 * PX_PER_M) ** 2;
    for (const ally of allies) {
      if (ally && ally.alive && ally.team === this.team && distSq(this.x, this.y, ally.x, ally.y) <= auraR2) {
        if (ally.statusEffects) {
          ally.statusEffects.overshield = Math.max(ally.statusEffects.overshield || 0, 75);
          ally.statusEffects.juggernautTimer = Math.max(ally.statusEffects.juggernautTimer || 0, 12.0);
        }
      }
    }

    // Immediate Exo-Ram stagger on nearby enemies & Tier-1/2 walls along charge line
    const ramR2 = (4.5 * PX_PER_M) ** 2;
    for (const enemy of enemies) {
      if (enemy && enemy.alive && enemy.team !== this.team && distSq(this.x, this.y, enemy.x, enemy.y) <= ramR2) {
        if (typeof enemy.takeDamage === 'function') {
          enemy.takeDamage(145, 4, this.statusEffects.exoRamAngle, false);
        }
        // Recon Blackout EMP Cyber-Hijack on autonomous enemy Goliath Crawlers!
        if (enemy.frameType === 'GOLIATH' || enemy.autonomous) {
          if (typeof enemy.hijack === 'function') {
            enemy.hijack(this.team, 25.0);
          } else {
            enemy.hijackedTeam = this.team;
            enemy.team = this.team;
          }
        }
        if (enemy.statusEffects) {
          enemy.statusEffects.actuatorLockTimer = Math.max(enemy.statusEffects.actuatorLockTimer || 0, 1.8);
        }
      }
    }

    return { used: true, roleId: 'BREACHER', slot: 'ultimate', ability: 'JUGGERNAUT_OVERDRIVE' };
  }

  _detonateBreachCharge(charge, world, enemies = [], events = null) {
    if (charge.detonated) return;
    charge.detonated = true;

    // Shatter Tier-1 & Tier-2 destructible bulkheads within 3.2m
    if (world && Array.isArray(world.walls)) {
      const breachR = 3.2 * PX_PER_M;
      for (const wall of world.walls) {
        if (!wall.destructible && (wall.tier === 0 || wall.tier >= 4)) continue;
        if ((wall.tier || 1) <= 2) {
          const cx = Math.max(wall.x, Math.min(charge.x, wall.x + wall.w));
          const cy = Math.max(wall.y, Math.min(charge.y, wall.y + wall.h));
          if (distSq(charge.x, charge.y, cx, cy) <= breachR * breachR) {
            wall.hp = 0;
            wall.destroyed = true;
          }
        }
      }
    }

    // Apply Thermite AP5 burn (650 over 3s / instant burst + DoT) & 8m EMP 2.5s Actuator Lock
    const empR2 = (8 * PX_PER_M) ** 2;
    const thermiteR2 = (3.8 * PX_PER_M) ** 2;
    for (const target of enemies) {
      if (!target || !target.alive || target.team === this.team) continue;
      const d2 = distSq(charge.x, charge.y, target.x, target.y);
      if (d2 <= empR2) {
        if (target.shieldHp !== undefined) target.shieldHp = 0;
        if (target.statusEffects) {
          target.statusEffects.empGlitchTimer = Math.max(target.statusEffects.empGlitchTimer || 0, 4.0);
          target.statusEffects.actuatorLockTimer = Math.max(target.statusEffects.actuatorLockTimer || 0, 2.5);
        }
        if (d2 <= thermiteR2 && typeof target.takeDamage === 'function') {
          target.takeDamage(320, 5, 0, true);
          if (target.statusEffects) {
            target.statusEffects.burnTimer = 3.0;
            target.statusEffects.burnDps = 110;
          }
        }
      }
    }

    if (Array.isArray(events)) {
      events.push({
        type: 'BREACH_DETONATION',
        ownerId: this.id,
        x: charge.x,
        y: charge.y,
        mode: charge.mode
      });
    }
  }

  _useEngineerAbility(slot, tx, ty, context) {
    const allies = context.squad || context.allies || [this];
    const mechs = context.mechs || [];
    const enemies = context.enemies || [];

    if (slot === 'q') {
      // Smart-Weld Repair Drone ("Spark"): welds 140 HP/s on friendly Vanguard Frame or +25 Armor/s & -15% Heat/s on ally
      this._consumeAbilitySlot('q');
      const drone = {
        id: `dep_spark_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'SPARK_DRONE',
        x: this.x,
        y: this.y - 14,
        radiusPx: 14 * PX_PER_M,
        hp: 90,
        maxHp: 90,
        alive: true,
        timer: 7.0,
        targetId: null
      };
      this.deployables.push(drone);
      this._tickSparkDrone(drone, 0.25, allies, mechs);
      return { used: true, roleId: 'ENGINEER', slot: 'q', ability: 'SPARK_WELD_DRONE', deployable: drone };
    }

    if (slot === 'e') {
      // Modular Hardpoint Fabricator (Max 2 active constructs: SENTINEL_TURRET, RAIL_MORTAR, DOME_APS)
      this._consumeAbilitySlot('e');
      let constructType = context.constructType ? String(context.constructType).toUpperCase() : null;
      if (!constructType) {
        const hasPaintedEnemy = enemies.some((e) => e?.alive && e?.statusEffects?.laserPaintedTimer > 0);
        if (hasPaintedEnemy) {
          constructType = 'RAIL_MORTAR';
        } else if (this.selectedSubGadget && ['SENTINEL_TURRET', 'RAIL_MORTAR', 'DOME_APS'].includes(this.selectedSubGadget)) {
          constructType = this.selectedSubGadget;
        } else {
          const types = ['SENTINEL_TURRET', 'DOME_APS', 'RAIL_MORTAR'];
          constructType = types[this.eConstructCycle % types.length];
          this.eConstructCycle += 1;
        }
      }

      // Enforce shared pool max 2 constructs
      const existingConstructs = this.deployables.filter((d) =>
        ['SENTINEL_TURRET', 'RAIL_MORTAR', 'DOME_APS'].includes(d.type) && d.alive
      );
      if (existingConstructs.length >= 2) {
        existingConstructs[0].alive = false;
      }

      const hpByType = { SENTINEL_TURRET: 450, RAIL_MORTAR: 380, DOME_APS: 300 };
      const rangeByType = { SENTINEL_TURRET: 45 * PX_PER_M, RAIL_MORTAR: 140 * PX_PER_M, DOME_APS: 7 * PX_PER_M };
      const construct = {
        id: `dep_fab_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: constructType,
        x: tx,
        y: ty,
        angle: this.angle,
        radiusPx: rangeByType[constructType] || 45 * PX_PER_M,
        hp: hpByType[constructType] || 400,
        maxHp: hpByType[constructType] || 400,
        interceptCharges: constructType === 'DOME_APS' ? 4 : 2,
        fireCooldown: 0,
        alive: true,
        timer: 45.0
      };
      this.deployables.push(construct);
      return { used: true, roleId: 'ENGINEER', slot: 'e', ability: constructType, deployable: construct };
    }

    // Ultimate [X]: Orbital Fab-Drop & Portable Zero-Point Battery Cell
    this._consumeAbilitySlot('ultimate');
    this.addHeat(-40);
    const pod = {
      id: `dep_zppod_${nextEntitySeq++}`,
      ownerId: this.id,
      team: this.team,
      type: 'ZP_BATTERY_POD',
      x: tx,
      y: ty,
      radiusPx: 9 * PX_PER_M,
      hp: 600,
      maxHp: 600,
      crateCharges: 4,
      zpBatteryAvailable: true,
      alive: true,
      timer: 40.0
    };
    this.deployables.push(pod);
    this._applyZpPodEffects(pod, allies, mechs);
    return { used: true, roleId: 'ENGINEER', slot: 'ultimate', ability: 'ORBITAL_FAB_ZP_BATTERY', deployable: pod };
  }

  _tickSparkDrone(drone, dt, allies = [], mechs = []) {
    // Prioritize damaged friendly Vanguard Frame within 16m, otherwise friendly Operator
    let weldedMech = null;
    const range2 = (16 * PX_PER_M) ** 2;
    for (const m of mechs) {
      if (m && m.alive && m.team === this.team && m.hp < m.maxHp && distSq(this.x, this.y, m.x, m.y) <= range2) {
        weldedMech = m;
        break;
      }
    }
    if (weldedMech) {
      drone.targetId = weldedMech.id;
      drone.x = weldedMech.x;
      drone.y = weldedMech.y - 16;
      if (typeof weldedMech.weldRepair === 'function') {
        weldedMech.weldRepair(140 * dt, this);
      } else {
        weldedMech.hp = Math.min(weldedMech.maxHp, weldedMech.hp + 140 * dt);
      }
      return;
    }

    let bestAlly = this;
    let lowestRatio = (this.hp + this.armorHp) / (this.maxHp + this.maxArmorHp);
    for (const ally of allies) {
      if (!ally || !ally.alive || ally.team !== this.team) continue;
      if (distSq(this.x, this.y, ally.x, ally.y) <= range2) {
        const ratio = (ally.hp + ally.armorHp) / (ally.maxHp + ally.maxArmorHp);
        if (ratio < lowestRatio) {
          lowestRatio = ratio;
          bestAlly = ally;
        }
      }
    }
    drone.targetId = bestAlly.id;
    drone.x = bestAlly.x;
    drone.y = bestAlly.y - 14;
    bestAlly.armorHp = Math.min(bestAlly.maxArmorHp, bestAlly.armorHp + 25 * dt);
    bestAlly.heat = Math.max(0, bestAlly.heat - 15 * dt);
  }

  _applyZpPodEffects(pod, allies = [], mechs = []) {
    const r2 = pod.radiusPx * pod.radiusPx;
    for (const ally of allies) {
      if (!ally || !ally.alive || ally.team !== this.team || pod.crateCharges <= 0) continue;
      if (distSq(pod.x, pod.y, ally.x, ally.y) <= r2) {
        ally.ammo = ally.weapon.magSize;
        ally.reloading = false;
        ally.armorHp = ally.maxArmorHp;
        ally.armorCells = ally.maxArmorCells;
        pod.crateCharges -= 1;
      }
    }
    if (pod.zpBatteryAvailable) {
      for (const mech of mechs) {
        if (mech && mech.alive && mech.team === this.team && distSq(pod.x, pod.y, mech.x, mech.y) <= r2 * 1.5) {
          if (typeof mech.applyZeroPointBattery === 'function') {
            mech.applyZeroPointBattery(120, 0.2);
          } else {
            mech.reactorSec = Math.min(mech.maxReactorSec || 300, (mech.reactorSec || 180) + 120);
            mech.heat = 0;
            mech.overclockTimer = 10.0;
          }
          pod.zpBatteryAvailable = false;
          pod.hotSwappedMechId = mech.id;
          break;
        }
      }
    }
  }

  _useReconAbility(slot, tx, ty, context) {
    const allies = context.squad || context.allies || [this];
    const enemies = context.enemies || [];
    const world = context.world || null;

    if (slot === 'q') {
      // MQ-9 "Nightjar" Telemetry & Laser-Designator Drone (45m LOS scan + Continuous Laser-Paint)
      this._consumeAbilitySlot('q');
      this.deployables = this.deployables.filter((d) => d.type !== 'NIGHTJAR_DRONE');
      const drone = {
        id: `dep_nightjar_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'NIGHTJAR_DRONE',
        x: tx,
        y: ty,
        radiusPx: 45 * PX_PER_M,
        hp: 75,
        maxHp: 75,
        paintedTargetId: null,
        alive: true,
        timer: 18.0
      };
      this.deployables.push(drone);
      this._tickNightjarDrone(drone, enemies);
      return { used: true, roleId: 'RECON', slot: 'q', ability: 'NIGHTJAR_LASER_DRONE', deployable: drone };
    }

    if (slot === 'e') {
      // Spectrum Spoofer (14m ECM Refraction Bubble + Cyber-Deck Remote Infrastructure/Turret Hack)
      this._consumeAbilitySlot('e');
      let hackedId = null;
      if (world && Array.isArray(world.hazards)) {
        const hackRange2 = (25 * PX_PER_M) ** 2;
        for (const h of world.hazards) {
          if (h && h.hackable && distSq(tx, ty, h.x || tx, h.y || ty) <= hackRange2) {
            h.triggered = true;
            h.hackedByTeam = this.team;
            hackedId = h.id || h.type;
            break;
          }
        }
      }

      // Cyber-Deck Remote Override of hostile autonomous Goliath Crawlers within 25m!
      const hostilesAndMechs = [...enemies, ...(context.mechs || [])];
      const hackR2 = (25 * PX_PER_M) ** 2;
      for (const m of hostilesAndMechs) {
        if (m && m.alive && m.team !== this.team && (m.frameType === 'GOLIATH' || m.autonomous)) {
          if (distSq(tx, ty, m.x, m.y) <= hackR2) {
            if (typeof m.hijack === 'function') {
              m.hijack(this.team, 35.0);
            } else {
              m.hijackedTeam = this.team;
              m.team = this.team;
            }
            hackedId = m.id;
            break;
          }
        }
      }

      const spoofer = {
        id: `dep_ecm_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'ECM_SPOOFER',
        x: tx,
        y: ty,
        radiusPx: 14 * PX_PER_M,
        decoyX: tx + 30 * PX_PER_M,
        decoyY: ty - 20 * PX_PER_M,
        hackedTargetId: hackedId,
        alive: true,
        timer: 11.0
      };
      this.deployables.push(spoofer);
      this._tickEcmSpoofer(spoofer, allies);
      return { used: true, roleId: 'RECON', slot: 'e', ability: 'SPECTRUM_SPOOFER_ECM', deployable: spoofer };
    }

    // Ultimate [X]: 60m Blackout Sovereignty EMP Pulse
    this._consumeAbilitySlot('ultimate');
    const blackoutRadiusPx = 60 * PX_PER_M;
    const blackoutR2 = blackoutRadiusPx * blackoutRadiusPx;
    let affectedCount = 0;

    for (const enemy of enemies) {
      if (!enemy || !enemy.alive || enemy.team === this.team) continue;
      if (distSq(this.x, this.y, enemy.x, enemy.y) <= blackoutR2) {
        affectedCount += 1;
        if (enemy.shieldHp !== undefined) enemy.shieldHp = 0;
        if (enemy.cloaked) enemy.cloaked = false; // Strips Wendigo optical cloak!
        if (enemy.isMicroDrone) {
          enemy.hp = 0;
          enemy.alive = false;
        }
        // Recon Blackout EMP Cyber-Hijack on autonomous enemy Goliath Crawlers!
        if (enemy.frameType === 'GOLIATH' || enemy.autonomous) {
          if (typeof enemy.hijack === 'function') {
            enemy.hijack(this.team, 25.0);
          } else {
            enemy.hijackedTeam = this.team;
            enemy.team = this.team;
          }
        }
        if (enemy.statusEffects) {
          enemy.statusEffects.empGlitchTimer = Math.max(enemy.statusEffects.empGlitchTimer || 0, 6.5);
          enemy.statusEffects.actuatorLockTimer = Math.max(enemy.statusEffects.actuatorLockTimer || 0, 4.0);
        }
      }
    }

    const pulse = {
      id: `dep_blackout_${nextEntitySeq++}`,
      ownerId: this.id,
      team: this.team,
      type: 'BLACKOUT_PULSE',
      x: this.x,
      y: this.y,
      radiusPx: blackoutRadiusPx,
      affectedCount,
      alive: true,
      timer: 1.5
    };
    this.deployables.push(pulse);
    return {
      used: true,
      roleId: 'RECON',
      slot: 'ultimate',
      ability: 'BLACKOUT_SOVEREIGNTY_PULSE',
      affectedCount,
      deployable: pulse
    };
  }

  _tickNightjarDrone(drone, enemies = []) {
    const r2 = drone.radiusPx * drone.radiusPx;
    let priorityTarget = null;
    let bestScore = -1;

    for (const e of enemies) {
      if (!e || !e.alive || e.team === this.team) continue;
      const d2 = distSq(drone.x, drone.y, e.x, e.y);
      if (d2 <= r2) {
        // Prioritize bosses & Vanguard Frames for Painted Sky top-attack combos
        const score = (e.isBoss ? 10000 : 0) + (e.frameType ? 5000 : 0) + (e.maxHp || 100);
        if (score > bestScore) {
          bestScore = score;
          priorityTarget = e;
        }
      }
    }

    if (priorityTarget) {
      drone.paintedTargetId = priorityTarget.id;
      drone.paintedX = priorityTarget.x;
      drone.paintedY = priorityTarget.y;
      if (!priorityTarget.statusEffects) priorityTarget.statusEffects = {};
      priorityTarget.statusEffects.laserPaintedTimer = 4.0;
      priorityTarget.statusEffects.laserPainterId = this.id;
      if (priorityTarget.cloaked) priorityTarget.cloaked = false;
    } else {
      drone.paintedTargetId = null;
    }
  }

  _tickEcmSpoofer(spoofer, allies = []) {
    const r2 = spoofer.radiusPx * spoofer.radiusPx;
    for (const ally of allies) {
      if (ally && ally.alive && ally.team === this.team && distSq(spoofer.x, spoofer.y, ally.x, ally.y) <= r2) {
        if (ally.statusEffects) {
          ally.statusEffects.ecmCloakedTimer = Math.max(ally.statusEffects.ecmCloakedTimer || 0, 1.5);
          ally.statusEffects.empGlitchTimer = 0;
        }
      }
    }
  }

  _useCommanderAbility(slot, tx, ty, context) {
    const allies = context.squad || context.allies || [this];
    const enemies = context.enemies || [];
    const world = context.world || null;

    if (slot === 'q') {
      // Tactical Command Pulse & Rally Banner (20m aura: +15% reload/handling, +25% cooling, clear suppression)
      this._consumeAbilitySlot('q');
      const banner = {
        id: `dep_banner_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'COMMAND_BANNER',
        x: this.x,
        y: this.y,
        radiusPx: 20 * PX_PER_M,
        alive: true,
        timer: 8.0
      };
      this.deployables.push(banner);
      const r2 = banner.radiusPx * banner.radiusPx;
      for (const ally of allies) {
        if (ally && ally.alive && ally.team === this.team && distSq(this.x, this.y, ally.x, ally.y) <= r2) {
          if (ally.statusEffects) {
            ally.statusEffects.commandPulseTimer = 8.0;
            ally.statusEffects.suppression = 0;
          }
        }
      }
      return { used: true, roleId: 'COMMANDER', slot: 'q', ability: 'TACTICAL_COMMAND_PULSE', deployable: banner };
    }

    if (slot === 'e') {
      // Orbital Stratagem Uplink: KINETIC_ROD (950 AP5), CHAFF_SMOKE (28m IR smoke), or LIDAR_SWEEP
      const stratagem = String(context.stratagem || this.selectedSubGadget || 'KINETIC_ROD').toUpperCase();
      const costMap = { KINETIC_ROD: 45, CHAFF_SMOKE: 30, LIDAR_SWEEP: 35 };
      const discount = context.anvilAnchored ? 0.8 : 1.0;
      const chargeCost = Math.round((costMap[stratagem] || 40) * discount);

      if (this.orbitalCharge < chargeCost && !context.freeCharge) {
        return { used: false, reason: 'INSUFFICIENT_ORBITAL_CHARGE', orbitalCharge: this.orbitalCharge };
      }
      this.orbitalCharge = Math.max(0, this.orbitalCharge - chargeCost);
      this.abilityCooldowns.e = 4.0;

      if (stratagem === 'CHAFF_SMOKE') {
        const smoke = {
          id: `dep_chaff_${nextEntitySeq++}`,
          ownerId: this.id,
          team: this.team,
          type: 'CHAFF_SMOKE',
          x: tx,
          y: ty,
          radiusPx: 14 * PX_PER_M, // 28m wide curtain
          alive: true,
          timer: 14.0
        };
        this.deployables.push(smoke);
        this._applyChaffSmoke(smoke, allies, enemies);
        return { used: true, roleId: 'COMMANDER', slot: 'e', ability: 'THERMAL_CHAFF_SMOKE', deployable: smoke };
      }

      if (stratagem === 'LIDAR_SWEEP') {
        const sweepR2 = (85 * PX_PER_M) ** 2;
        let pinged = 0;
        for (const e of enemies) {
          if (e && e.alive && e.team !== this.team && distSq(tx, ty, e.x, e.y) <= sweepR2) {
            if (!e.statusEffects?.ecmCloakedTimer) {
              if (!e.statusEffects) e.statusEffects = {};
              e.statusEffects.ambushExposedTimer = 5.0;
              pinged += 1;
            }
          }
        }
        return { used: true, roleId: 'COMMANDER', slot: 'e', ability: 'ORBITAL_LIDAR_SWEEP', pinged };
      }

      // Default: Kinetic Tungsten Rod (950 AP5 direct top-attack armor-buster!)
      const rod = {
        id: `dep_rod_${nextEntitySeq++}`,
        ownerId: this.id,
        team: this.team,
        type: 'ORBITAL_KINETIC_ROD',
        x: tx,
        y: ty,
        radiusPx: 10 * PX_PER_M,
        coreRadiusPx: 4 * PX_PER_M,
        impactDelay: context.instant ? 0 : 0.65,
        impacted: false,
        alive: true,
        timer: 2.2
      };
      this.deployables.push(rod);
      if (rod.impactDelay <= 0) {
        this._resolveOrbitalKineticRod(rod, world, enemies, context.events);
      }
      return { used: true, roleId: 'COMMANDER', slot: 'e', ability: 'ORBITAL_KINETIC_ROD', deployable: rod };
    }

    // Ultimate [X]: Hammer of Meridian (32m orbital kill-box: EMP airburst + 6x 750 AP5 shells + +30% squad CD speed)
    this._consumeAbilitySlot('ultimate');
    for (const ally of allies) {
      if (ally && ally.alive && ally.team === this.team && ally.statusEffects) {
        ally.statusEffects.hammerCooldownBuff = 15.0;
      }
    }

    const hammer = {
      id: `dep_hammer_${nextEntitySeq++}`,
      ownerId: this.id,
      team: this.team,
      type: 'HAMMER_OF_MERIDIAN',
      x: tx,
      y: ty,
      radiusPx: 16 * PX_PER_M, // 32m diameter kill-box
      shellsRemaining: 6,
      shellInterval: 0.35,
      nextShellTimer: context.instant ? 0 : 0.25,
      empApplied: false,
      alive: true,
      timer: 4.5
    };
    this.deployables.push(hammer);
    this._tickHammerOfMeridian(hammer, context.instant ? 3.0 : 0.05, world, enemies, context.events);
    return { used: true, roleId: 'COMMANDER', slot: 'ultimate', ability: 'HAMMER_OF_MERIDIAN', deployable: hammer };
  }

  _applyChaffSmoke(smoke, allies = [], enemies = []) {
    const r2 = smoke.radiusPx * smoke.radiusPx;
    for (const ally of allies) {
      if (ally && ally.alive && ally.team === this.team && distSq(smoke.x, smoke.y, ally.x, ally.y) <= r2) {
        if (ally.statusEffects) {
          ally.statusEffects.chaffMaskedTimer = Math.max(ally.statusEffects.chaffMaskedTimer || 0, 2.0);
          ally.statusEffects.laserPaintedTimer = 0;
        }
      }
    }
    for (const enemy of enemies) {
      if (enemy && enemy.alive && enemy.team !== this.team && distSq(smoke.x, smoke.y, enemy.x, enemy.y) <= r2) {
        if (enemy.cloaked) enemy.cloaked = false; // Coats Wendigos in visible chaff/frost!
        if (!enemy.statusEffects) enemy.statusEffects = {};
        enemy.statusEffects.chaffMaskedTimer = 2.0;
      }
    }
  }

  _resolveOrbitalKineticRod(rod, world, enemies = [], events = null) {
    if (rod.impacted) return;
    rod.impacted = true;

    if (world && Array.isArray(world.walls)) {
      const r2 = rod.radiusPx * rod.radiusPx;
      for (const wall of world.walls) {
        if ((wall.tier || 1) <= 2 && wall.destructible !== false) {
          const cx = Math.max(wall.x, Math.min(rod.x, wall.x + wall.w));
          const cy = Math.max(wall.y, Math.min(rod.y, wall.y + wall.h));
          if (distSq(rod.x, rod.y, cx, cy) <= r2) {
            wall.hp = 0;
            wall.destroyed = true;
          }
        }
      }
    }

    const outerR2 = rod.radiusPx * rod.radiusPx;
    const coreR2 = rod.coreRadiusPx * rod.coreRadiusPx;
    for (const enemy of enemies) {
      if (!enemy || !enemy.alive || enemy.team === this.team) continue;
      const d2 = distSq(rod.x, rod.y, enemy.x, enemy.y);
      if (d2 <= outerR2) {
        const isCore = d2 <= coreR2;
        let dmg = isCore ? 950 : 475;
        // Shock & Shatter 1.5x EMP-conductive dorsal shatter bonus (1,425 AP5!)
        if (enemy.statusEffects?.actuatorLockTimer > 0 || enemy.statusEffects?.empGlitchTimer > 0) {
          dmg = Math.round(dmg * 1.5);
        }
        if (typeof enemy.takeDamage === 'function') {
          enemy.takeDamage(dmg, 5, 0, true);
        }
      }
    }

    if (Array.isArray(events)) {
      events.push({ type: 'ORBITAL_STRIKE_IMPACT', subtype: 'KINETIC_ROD', x: rod.x, y: rod.y });
    }
  }

  _tickHammerOfMeridian(hammer, dt, world, enemies = [], events = null) {
    const r2 = hammer.radiusPx * hammer.radiusPx;
    if (!hammer.empApplied) {
      hammer.empApplied = true;
      for (const enemy of enemies) {
        if (enemy && enemy.alive && enemy.team !== this.team && distSq(hammer.x, hammer.y, enemy.x, enemy.y) <= r2) {
          if (!enemy.statusEffects) enemy.statusEffects = {};
          enemy.statusEffects.empGlitchTimer = Math.max(enemy.statusEffects.empGlitchTimer || 0, 4.0);
          enemy.statusEffects.actuatorLockTimer = Math.max(enemy.statusEffects.actuatorLockTimer || 0, 1.8);
        }
      }
    }

    hammer.nextShellTimer -= dt;
    while (hammer.shellsRemaining > 0 && hammer.nextShellTimer <= 0) {
      const idx = 6 - hammer.shellsRemaining;
      const angle = (idx / 6) * Math.PI * 2;
      const offsetR = idx === 0 ? 0 : hammer.radiusPx * 0.45;
      const sx = hammer.x + Math.cos(angle) * offsetR;
      const sy = hammer.y + Math.sin(angle) * offsetR;

      hammer.shellsRemaining -= 1;
      hammer.nextShellTimer += hammer.shellInterval;

      const shellR2 = (7.5 * PX_PER_M) ** 2;
      for (const enemy of enemies) {
        if (enemy && enemy.alive && enemy.team !== this.team && distSq(sx, sy, enemy.x, enemy.y) <= shellR2) {
          if (typeof enemy.takeDamage === 'function') {
            enemy.takeDamage(750, 5, 0, true);
          }
        }
      }
      if (world && Array.isArray(world.walls)) {
        for (const wall of world.walls) {
          if ((wall.tier || 1) <= 2 && wall.destructible !== false) {
            const cx = Math.max(wall.x, Math.min(sx, wall.x + wall.w));
            const cy = Math.max(wall.y, Math.min(sy, wall.y + wall.h));
            if (distSq(sx, sy, cx, cy) <= shellR2) {
              wall.hp = 0;
              wall.destroyed = true;
            }
          }
        }
      }
      if (Array.isArray(events)) {
        events.push({ type: 'ORBITAL_STRIKE_IMPACT', subtype: 'HAMMER_SHELL', x: sx, y: sy });
      }
    }
  }

  _updateDeployables(dt, world = null, context = null) {
    if (!this.deployables.length) return;
    const allies = context?.squad || context?.allies || [this];
    const enemies = context?.enemies || [];
    const mechs = context?.mechs || [];
    const ballistics = context?.ballistics || null;
    const events = context?.events || null;

    for (const dep of this.deployables) {
      for (const d of this.deployables) {
        if (d && d.radiusPx && !d.radius) d.radius = d.radiusPx;
      }
      if (!dep.alive) continue;

      if (dep.type === 'AEGIS_SHIELD') {
        if (!this.statusEffects.shieldActive) {
          dep.alive = false;
          continue;
        }
        dep.x = this.x;
        dep.y = this.y;
        dep.angle = this.angle;
        dep.hp = this.statusEffects.shieldHp;
        dep.planted = this.statusEffects.shieldPlanted;
        continue;
      }

      dep.timer -= dt;
      if (dep.timer <= 0 || (dep.hp !== undefined && dep.hp <= 0)) {
        dep.alive = false;
        continue;
      }

      if (dep.type === 'BREACH_CHARGE' && !dep.detonated) {
        dep.fuseTimer -= dt;
        if (dep.fuseTimer <= 0) {
          this._detonateBreachCharge(dep, world, enemies, events);
        }
      } else if (dep.type === 'SPARK_DRONE') {
        this._tickSparkDrone(dep, dt, allies, mechs);
      } else if (dep.type === 'ZP_BATTERY_POD') {
        this._applyZpPodEffects(dep, allies, mechs);
      } else if (dep.type === 'NIGHTJAR_DRONE') {
        this._tickNightjarDrone(dep, enemies);
      } else if (dep.type === 'ECM_SPOOFER') {
        this._tickEcmSpoofer(dep, allies);
      } else if (dep.type === 'CHAFF_SMOKE') {
        this._applyChaffSmoke(dep, allies, enemies);
      } else if (dep.type === 'ORBITAL_KINETIC_ROD' && !dep.impacted) {
        dep.impactDelay -= dt;
        if (dep.impactDelay <= 0) {
          this._resolveOrbitalKineticRod(dep, world, enemies, events);
        }
      } else if (dep.type === 'HAMMER_OF_MERIDIAN') {
        this._tickHammerOfMeridian(dep, dt, world, enemies, events);
      } else if (dep.type === 'SENTINEL_TURRET') {
        this._tickSentinelTurret(dep, dt, world, enemies, ballistics);
      } else if (dep.type === 'RAIL_MORTAR') {
        this._tickRailMortar(dep, dt, enemies, events);
      } else if (dep.type === 'DOME_APS') {
        this._tickDomeAps(dep, ballistics);
      }
    }

    this.deployables = this.deployables.filter((d) => d.alive);
  }

  _tickSentinelTurret(turret, dt, world, enemies = [], ballistics = null) {
    turret.fireCooldown = Math.max(0, turret.fireCooldown - dt);
    if (turret.fireCooldown > 0 || !enemies.length) return;

    const r2 = turret.radiusPx * turret.radiusPx;
    let nearest = null;
    let bestD2 = r2;
    for (const e of enemies) {
      if (!e || !e.alive || e.team === this.team || e.cloaked) continue;
      const d2 = distSq(turret.x, turret.y, e.x, e.y);
      if (d2 <= bestD2) {
        bestD2 = d2;
        nearest = e;
      }
    }

    if (!nearest) return;
    turret.angle = Math.atan2(nearest.y - turret.y, nearest.x - turret.x);
    turret.fireCooldown = 0.28;

    const turretWeapon = {
      id: 'SENTINEL_20MM',
      name: '20mm Sentinel Autoloader',
      damage: 24,
      ap: 2,
      rpm: 215,
      projectileSpeed: 820,
      rangePx: turret.radiusPx
    };

    if (ballistics && typeof ballistics.fire === 'function') {
      ballistics.fire(
        {
          ownerId: this.id,
          team: this.team,
          x: turret.x,
          y: turret.y,
          angle: turret.angle,
          weapon: turretWeapon,
          damageMultiplier: 1.0,
          isTopAttack: false
        },
        world,
        enemies,
        {}
      );
    } else if (typeof nearest.takeDamage === 'function') {
      nearest.takeDamage(24, 2, turret.angle, false);
    }
  }

  _tickRailMortar(mortar, dt, enemies = [], events = null) {
    mortar.fireCooldown = Math.max(0, mortar.fireCooldown - dt);
    if (mortar.fireCooldown > 0 || !enemies.length) return;

    // Prioritize Recon Laser-Painted targets for Painted Sky (+65% top-attack crit = 693 AP5!)
    const maxR2 = mortar.radiusPx * mortar.radiusPx;
    let target = null;
    for (const e of enemies) {
      if (!e || !e.alive || e.team === this.team) continue;
      if (e.statusEffects?.laserPaintedTimer > 0 && distSq(mortar.x, mortar.y, e.x, e.y) <= maxR2) {
        target = e;
        break;
      }
    }
    if (!target) {
      for (const e of enemies) {
        if (!e || !e.alive || e.team === this.team) continue;
        const d2 = distSq(mortar.x, mortar.y, e.x, e.y);
        if (d2 >= (20 * PX_PER_M) ** 2 && d2 <= maxR2) {
          target = e;
          break;
        }
      }
    }

    if (!target) return;
    mortar.fireCooldown = 3.2;
    const isPaintedSky = Boolean(target.statusEffects?.laserPaintedTimer > 0);
    const dmg = isPaintedSky ? 693 : 420; // +65% Weak-Point Crit Damage per GDD Table 2.2!
    if (typeof target.takeDamage === 'function') {
      target.takeDamage(dmg, 5, 0, true);
    }
    mortar.lastFiredPaintedSky = isPaintedSky;
    if (Array.isArray(events)) {
      events.push({
        type: 'RAIL_MORTAR_STRIKE',
        paintedSky: isPaintedSky,
        damage: dmg,
        x: target.x,
        y: target.y,
        targetId: target.id
      });
    }
  }

  _tickDomeAps(aps, ballistics) {
    if (!ballistics || !Array.isArray(ballistics.projectiles) || aps.interceptCharges <= 0) return;
    const r2 = aps.radiusPx * aps.radiusPx;
    for (let i = ballistics.projectiles.length - 1; i >= 0; i--) {
      const p = ballistics.projectiles[i];
      if (!p || p.team === this.team) continue;
      if (p.isExplosive || (p.weapon && p.weapon.ap >= 4)) {
        if (distSq(aps.x, aps.y, p.x, p.y) <= r2) {
          ballistics.projectiles.splice(i, 1);
          aps.interceptCharges -= 1;
          if (aps.interceptCharges <= 0) {
            aps.alive = false;
            break;
          }
        }
      }
    }
  }

  takeDamage(rawDmg, weaponAP = 2, hitAngleRad = undefined, isTopAttack = false, extraArg = undefined) {
    if (!this.alive || rawDmg <= 0) {
      return { damage: 0, ricochet: false, penetrated: false, killed: false, downed: this.downed, absorbedByShield: 0 };
    }
    const isTrueCollapse = extraArg === 'PROTOCOL_ZERO_COLLAPSE' || extraArg === 'SINGULARITY_IMPLOSION';
    if (this.inMechId && !isTrueCollapse) {
      return { damage: 0, ricochet: false, penetrated: false, killed: false, downed: this.downed, absorbedByShield: 0 };
    }

    this.outOfCombatTimer = 0;

    if (isTrueCollapse) {
      this.hp = Math.max(0, this.hp - rawDmg);
      let droppedCrate = null;
      if (this.hp <= 0) {
        this.alive = false;
        this.downed = false;
        droppedCrate = this._dropContrabandOnDeath();
      }
      return { damage: rawDmg, ricochet: false, penetrated: true, killed: !this.alive, downed: this.downed, absorbedByShield: 0, droppedCrate };
    }

    // Determine whether strike hits frontal cone vs flank/rear
    let isFrontal = true;
    if (typeof hitAngleRad === 'number' && !isTopAttack) {
      const diffFromIncomingRay = angleDiff(hitAngleRad + Math.PI, this.angle);
      const diffDirect = this.angle === 0 && Math.abs(hitAngleRad) <= Math.PI * 0.5 && typeof extraArg !== 'number'
        ? Math.abs(hitAngleRad)
        : diffFromIncomingRay;
      const effectiveOffNormal = Math.min(diffFromIncomingRay, diffDirect);
      const halfArc = this.statusEffects.shieldPlanted ? (85 * Math.PI) / 180 : (65 * Math.PI) / 180;
      isFrontal = effectiveOffNormal <= halfArc;
    }

    let incoming = Number(rawDmg) || 0;

    // Recon Nightjar Laser-Paint (+15% weak-point damage) & Blackout Ambush (+35%)
    if (this.statusEffects.laserPaintedTimer > 0) {
      incoming *= isTopAttack ? 1.65 : 1.15;
    } else if (this.statusEffects.ambushExposedTimer > 0) {
      incoming *= 1.35;
    }

    // Breacher Aegis-VII Directional Kinetic Barrier absorption
    let absorbedByShield = 0;
    if (this.statusEffects.shieldActive && isFrontal && !isTopAttack && this.statusEffects.shieldHp > 0) {
      absorbedByShield = Math.min(this.statusEffects.shieldHp, incoming);
      this.statusEffects.shieldHp -= absorbedByShield;
      incoming -= absorbedByShield;
      // +1% Exo-Rig Heat per 40 damage blocked per GDD 1.6
      this.addHeat(absorbedByShield / 40);

      if (this.statusEffects.shieldHp <= 0) {
        this.statusEffects.shieldHp = 0;
        this.statusEffects.shieldActive = false;
        this.statusEffects.shieldPlanted = false;
        this.abilityCooldowns.q = 28; // 28s broken cooldown per GDD 2.1
      }
      if (incoming <= 0) {
        return {
          damage: 0,
          ricochet: false,
          penetrated: false,
          killed: false,
          downed: this.downed,
          absorbedByShield
        };
      }
    }

    // Armor Tier Mitigation Math via ballistics.js computeArmorDamage
    let activeTier = this.armorHp > 0 ? (isFrontal ? this.frontArmorTier : this.flankArmorTier) : 0;
    if (this.statusEffects.thermalFracturedTimer > 0) {
      activeTier = Math.max(0, activeTier - 2);
    }

    let mitigated = incoming;
    let ricochet = false;
    let penetrated = true;

    const impactDeg = typeof extraArg === 'number' ? extraArg : 0;
    if (activeTier > 0 && typeof computeArmorDamage === 'function') {
      const res = computeArmorDamage(incoming, weaponAP, activeTier, impactDeg, isTopAttack);
      if (res && typeof res === 'object') {
        mitigated = Number(res.damage) || 0;
        ricochet = Boolean(res.ricochet);
        penetrated = res.penetrated !== undefined ? Boolean(res.penetrated) : !ricochet;
      } else if (typeof res === 'number') {
        mitigated = res;
      }
    }

    if (ricochet || mitigated <= 0) {
      return { damage: 0, ricochet, penetrated: false, killed: false, downed: this.downed, absorbedByShield };
    }

    let remaining = mitigated;

    // 1. Temporary Kinetic Overshield (Juggernaut Overdrive)
    if (this.statusEffects.overshield > 0) {
      const usedOver = Math.min(this.statusEffects.overshield, remaining);
      this.statusEffects.overshield -= usedOver;
      remaining -= usedOver;
    }

    // 2. Modular Kinetic Armor Plating (80% absorbed by plate 1:1, 20% blunt trauma to Core HP until plate shatters)
    if (remaining > 0 && this.armorHp > 0) {
      const armorPortion = remaining * 0.8;
      const bluntTrauma = remaining * 0.2;
      if (this.armorHp >= armorPortion) {
        this.armorHp -= armorPortion;
        remaining = bluntTrauma;
      } else {
        const overflow = armorPortion - this.armorHp;
        this.armorHp = 0;
        remaining = bluntTrauma + overflow;
      }
    }

    // 3. Core HP & DBNO / Instant Overkill + Full-Loot Contraband Drop on Death!
    let droppedCrate = null;
    if (this.downed) {
      this.bleedoutHp -= remaining;
      if (this.bleedoutHp <= 0) {
        this.bleedoutHp = 0;
        this.alive = false;
        this.downed = false;
        this.blackboxDropped = true;
        droppedCrate = this._dropContrabandOnDeath();
      }
    } else if (remaining > 0) {
      this.hp -= remaining;
      if (this.hp <= 0) {
        const overkill = mitigated > 140 && weaponAP >= 5;
        this.hp = 0;
        if (!this.allowDbno || overkill) {
          this.alive = false;
          this.downed = false;
          this.blackboxDropped = true;
          droppedCrate = this._dropContrabandOnDeath();
        } else {
          this.downed = true;
          this.bleedoutHp = 120;
          this.statusEffects.shieldActive = false;
          this.statusEffects.shieldPlanted = false;
        }
      }
    }

    return {
      damage: Math.round(mitigated * 100) / 100,
      ricochet: false,
      penetrated,
      killed: !this.alive,
      downed: this.downed,
      absorbedByShield,
      droppedCrate
    };
  }
}

export const COMBO_CATALOG = [
  {
    id: 'PAINTED_SKY',
    name: 'Painted Sky',
    roles: ['RECON', 'ENGINEER', 'COMMANDER'],
    bonusTWatts: 120,
    description: 'Recon Nightjar laser-paint guides top-attack munitions to bypass frontal AP4 for +65% Weak-Point Crit Damage!'
  },
  {
    id: 'SHOCK_AND_SHATTER',
    name: 'Shock & Shatter',
    roles: ['BREACHER', 'COMMANDER'],
    bonusTWatts: 150,
    description: 'Breacher EMP Actuator Lock pins armor for a 1.5x conductive shatter strike (1,425 AP5)!'
  },
  {
    id: 'IRON_PHALANX',
    name: 'Iron Phalanx',
    roles: ['BREACHER', 'ENGINEER'],
    bonusTWatts: 90,
    description: 'Breacher Aegis barrier interlocks with Engineer weld/Dome-APS field into an indestructible mobile siege bunker!'
  },
  {
    id: 'HOT_SWAP_PITSTOP',
    name: 'Hot-Swap Pitstop',
    roles: ['ENGINEER', 'COMMANDER'],
    bonusTWatts: 140,
    description: 'Engineer Zero-Point Battery + Spark Weld restores 1,800 Vanguard Frame HP, purges 100% heat, and grants +30% fire rate!'
  },
  {
    id: 'BLACKOUT_AMBUSH',
    name: 'Blackout Ambush',
    roles: ['RECON', 'COMMANDER'],
    bonusTWatts: 110,
    description: 'Recon Blackout EMP / Nightjar IFF pierces Overwatch Chaff Smoke with full Tactical Cyan enemy crit outlines (+35% dmg)!'
  },
  {
    id: 'ORBITAL_HAMMERLOCK',
    name: 'Orbital Hammerlock',
    roles: ['RECON', 'COMMANDER'],
    bonusTWatts: 180,
    description: 'Recon drone telemetry locks enemies inside Overwatch Hammer of Meridian orbital rail saturation!'
  },
  {
    id: 'AEGIS_OVERWATCH',
    name: 'Aegis Overwatch',
    roles: ['BREACHER', 'COMMANDER', 'ENGINEER'],
    bonusTWatts: 100,
    description: 'Squad braces behind Aegis shield / Anvil FOB under Command Pulse for -55% recoil, +15% fire rate, and auto-fed turrets!'
  },
  {
    id: 'CRYO_THERMAL_FRACTURE',
    name: 'Cryo/Thermal Fracture',
    roles: ['BREACHER', 'RECON'],
    bonusTWatts: 160,
    description: 'Thermal shock between cryo/EMP chill and extreme Thermite/slag heat brittle-fractures heavy plating by -2 Armor Tiers!'
  }
];

export class ComboSystem {
  constructor() {
    this.cooldowns = new Map();
    this.triggeredHistory = [];
    this.synergyWindowSec = 5.0;
  }

  _canTrigger(comboKey, nowSec) {
    const readyAt = this.cooldowns.get(comboKey) || 0;
    if (nowSec < readyAt) return false;
    this.cooldowns.set(comboKey, nowSec + this.synergyWindowSec);
    return true;
  }

  _emitCombo(comboDef, details, events, triggeredList, nowSec) {
    const payload = {
      type: 'COMBO_TRIGGERED',
      comboId: comboDef.id,
      name: comboDef.name,
      bonusTWatts: comboDef.bonusTWatts,
      description: comboDef.description,
      timestamp: nowSec,
      ...details
    };
    this.triggeredHistory.push(payload);
    triggeredList.push(payload);
    if (Array.isArray(events)) {
      events.push(payload);
    }
  }

  checkAndTriggerCombos(squad = [], enemies = [], deployables = [], events = [], context = {}) {
    const nowSec = typeof context.elapsedSec === 'number' ? context.elapsedSec : Date.now() / 1000;
    const triggered = [];

    const allDeployables = [...(Array.isArray(deployables) ? deployables : [])];
    for (const op of squad) {
      if (op && Array.isArray(op.deployables)) {
        for (const d of op.deployables) {
          if (d && d.alive && !allDeployables.includes(d)) {
            allDeployables.push(d);
          }
        }
      }
    }

    const mechs = context.mechs || [];
    const byType = (type) => allDeployables.filter((d) => d && d.alive && d.type === type);

    const nightjars = byType('NIGHTJAR_DRONE');
    const mortars = byType('RAIL_MORTAR');
    const rods = byType('ORBITAL_KINETIC_ROD');
    const hammers = byType('HAMMER_OF_MERIDIAN');
    const shields = byType('AEGIS_SHIELD');
    const sparks = byType('SPARK_DRONE');
    const domeAps = byType('DOME_APS');
    const zpPods = byType('ZP_BATTERY_POD');
    const chaffSmokes = byType('CHAFF_SMOKE');
    const blackouts = byType('BLACKOUT_PULSE');
    const banners = byType('COMMAND_BANNER');
    const breachCharges = byType('BREACH_CHARGE');

    // 1. PAINTED SKY: Recon laser-painted target + Engineer Rail-Mortar or Commander Orbital Kinetic Rod (+65% crit!)
    const paintedEnemies = enemies.filter((e) => e && e.alive && e.statusEffects?.laserPaintedTimer > 0);
    if (paintedEnemies.length > 0 && (mortars.length > 0 || rods.length > 0 || nightjars.length > 0)) {
      const hasTopAttack = mortars.length > 0 || rods.length > 0;
      if (hasTopAttack) {
        const target = paintedEnemies[0];
        if (this._canTrigger(`PAINTED_SKY_${target.id}`, nowSec)) {
          if (typeof target.takeDamage === 'function' && mortars.length > 0 && !mortars[0].lastFiredPaintedSky) {
            target.takeDamage(693, 5, 0, true);
          }
          this._emitCombo(COMBO_CATALOG[0], { targetId: target.id, critMultiplier: 1.65 }, events, triggered, nowSec);
        }
      }
    }

    // 2. SHOCK & SHATTER: EMP Actuator-Locked enemy + Kinetic Rod / Breach / Heavy Kinetic Impact (1.5x shatter!)
    const empLockedEnemies = enemies.filter(
      (e) => e && e.alive && (e.statusEffects?.actuatorLockTimer > 0 || e.statusEffects?.empGlitchTimer > 0)
    );
    if (empLockedEnemies.length > 0 && (rods.length > 0 || breachCharges.length > 0 || hammers.length > 0)) {
      const target = empLockedEnemies[0];
      if ((rods.length > 0 || hammers.length > 0) && this._canTrigger(`SHOCK_SHATTER_${target.id}`, nowSec)) {
        if (typeof target.takeDamage === 'function') {
          target.takeDamage(475, 5, 0, true); // Supplemental conductive shatter burst
        }
        this._emitCombo(COMBO_CATALOG[1], { targetId: target.id, shatterDamage: 1425 }, events, triggered, nowSec);
      }
    }

    // 3. IRON PHALANX: Breacher active Aegis Shield + Engineer Spark Weld Drone or Dome-APS within 8m
    const breacherWithShield = squad.find((op) => op && op.alive && op.statusEffects?.shieldActive);
    if (breacherWithShield && (sparks.length > 0 || domeAps.length > 0 || shields.length > 0)) {
      const nearField = [...sparks, ...domeAps].find(
        (d) => distSq(breacherWithShield.x, breacherWithShield.y, d.x, d.y) <= (10 * PX_PER_M) ** 2
      );
      if (nearField && this._canTrigger(`IRON_PHALANX_${breacherWithShield.id}`, nowSec)) {
        breacherWithShield.statusEffects.shieldHp = Math.min(
          1500,
          (breacherWithShield.statusEffects.shieldHp || 1200) + 300
        );
        this._emitCombo(COMBO_CATALOG[2], { anchorId: breacherWithShield.id }, events, triggered, nowSec);
      }
    }

    // 4. HOT-SWAP PITSTOP: Engineer ZP Battery Pod (+ Spark Weld / Command Pulse) on friendly Vanguard Frame
    if (zpPods.length > 0) {
      const pod = zpPods[0];
      const servicedMech =
        mechs.find((m) => m && m.alive && distSq(pod.x, pod.y, m.x, m.y) <= (14 * PX_PER_M) ** 2) ||
        (pod.hotSwappedMechId ? { id: pod.hotSwappedMechId } : null);
      if (servicedMech && this._canTrigger(`HOT_SWAP_${servicedMech.id}`, nowSec)) {
        if (typeof servicedMech.hp === 'number') {
          servicedMech.hp = Math.min(servicedMech.maxHp || 4800, servicedMech.hp + 1800);
          servicedMech.heat = 0;
          servicedMech.overclockTimer = 10.0;
          servicedMech.reactorSec = Math.min(servicedMech.maxReactorSec || 300, (servicedMech.reactorSec || 180) + 120);
        }
        this._emitCombo(COMBO_CATALOG[3], { mechId: servicedMech.id, restoredHp: 1800 }, events, triggered, nowSec);
      }
    }

    // 5. BLACKOUT AMBUSH: Overwatch Chaff Smoke + Recon Blackout EMP Pulse or Nightjar Drone IFF
    if (chaffSmokes.length > 0 && (blackouts.length > 0 || nightjars.length > 0)) {
      const smoke = chaffSmokes[0];
      if (this._canTrigger(`BLACKOUT_AMBUSH_${smoke.id}`, nowSec)) {
        const r2 = (smoke.radiusPx * 1.8) ** 2;
        for (const e of enemies) {
          if (e && e.alive && distSq(smoke.x, smoke.y, e.x, e.y) <= r2) {
            if (!e.statusEffects) e.statusEffects = {};
            e.statusEffects.ambushExposedTimer = 6.0;
            if (e.cloaked) e.cloaked = false;
          }
        }
        this._emitCombo(COMBO_CATALOG[4], { x: smoke.x, y: smoke.y }, events, triggered, nowSec);
      }
    }

    // 6. ORBITAL HAMMERLOCK: Recon Nightjar / EMP Lock + Overwatch Hammer of Meridian
    if (hammers.length > 0 && (nightjars.length > 0 || paintedEnemies.length > 0 || empLockedEnemies.length > 0)) {
      const hammer = hammers[0];
      if (this._canTrigger(`ORBITAL_HAMMERLOCK_${hammer.id}`, nowSec)) {
        hammer.radiusPx = Math.max(hammer.radiusPx, 20 * PX_PER_M);
        this._emitCombo(COMBO_CATALOG[5], { x: hammer.x, y: hammer.y }, events, triggered, nowSec);
      }
    }

    // 7. AEGIS OVERWATCH: Command Banner / Pulse + Breacher Shield or Engineer Sentinel Turret or Anchored Anvil APC
    const hasAnchoredAnvil = mechs.some((m) => m && m.alive && m.frameType === 'ANVIL' && m.siegeAnchored);
    if (banners.length > 0 && (breacherWithShield || byType('SENTINEL_TURRET').length > 0 || hasAnchoredAnvil)) {
      const banner = banners[0];
      if (this._canTrigger(`AEGIS_OVERWATCH_${banner.id}`, nowSec)) {
        for (const ally of squad) {
          if (ally && ally.alive && ally.statusEffects) {
            ally.statusEffects.aegisOverwatchTimer = 8.0;
          }
        }
        this._emitCombo(COMBO_CATALOG[6], { x: banner.x, y: banner.y }, events, triggered, nowSec);
      }
    }

    // 8. CRYO/THERMAL FRACTURE: Enemy afflicted by Cryo/EMP + Thermite Burn (fractures armor by -2 Tiers!)
    const fracturedEnemy = enemies.find(
      (e) =>
        e &&
        e.alive &&
        e.statusEffects &&
        e.statusEffects.burnTimer > 0 &&
        (e.statusEffects.cryoFrost > 0 || e.statusEffects.actuatorLockTimer > 0 || e.cryoDoused)
    );
    if (fracturedEnemy && this._canTrigger(`CRYO_THERMAL_${fracturedEnemy.id}`, nowSec)) {
      fracturedEnemy.statusEffects.thermalFracturedTimer = 10.0;
      if (typeof fracturedEnemy.applyThermalFracture === 'function') {
        fracturedEnemy.applyThermalFracture(10.0);
      } else if (typeof fracturedEnemy.takeDamage === 'function') {
        fracturedEnemy.takeDamage(380, 5, 0, true);
      }
      this._emitCombo(COMBO_CATALOG[7], { targetId: fracturedEnemy.id, armorTierDelta: -2 }, events, triggered, nowSec);
    }

    return triggered;
  }
}
