/**
 * IRONBOUND: PROTOCOL ZERO
 * Core Engine Constants, Tactical Palette, Roles, Vanguard Frames, Weapons & Stages
 * Native ES Module (Browser & Node.js >= 20 compatible)
 */

export const PALETTE = Object.freeze({
  bg: '#0B0E14',
  card: '#131924',
  fg: '#E2E8F0',
  titanium: '#94A3B8',
  amber: '#F59E0B',
  cyan: '#06B6D4',
  crimson: '#EF4444',
  emerald: '#10B981'
});

export const CVD_PALETTES = Object.freeze({
  DEFAULT: PALETTE,
  DEUTERANOPIA: Object.freeze({
    ...PALETTE,
    amber: '#FBBF24',
    cyan: '#38BDF8',
    crimson: '#F43F5E',
    emerald: '#60A5FA'
  }),
  PROTANOPIA: Object.freeze({
    ...PALETTE,
    amber: '#FACC15',
    cyan: '#22D3EE',
    crimson: '#FB7185',
    emerald: '#38BDF8'
  }),
  TRITANOPIA: Object.freeze({
    ...PALETTE,
    amber: '#FB923C',
    cyan: '#2DD4BF',
    crimson: '#EF4444',
    emerald: '#34D399'
  })
});

// Spatial scale: 10px = 1 meter (25m hitscan threshold = 250px; <2.6m infantry vault clearance = 26px)
export const SCALE = 10;

export const GAME_CONFIG = Object.freeze({
  tickRate: 60,
  dt: 1 / 60,
  hitscanRangeMeters: 25,
  hitscanRangePx: 250,
  vaultClearanceMeters: 2.6,
  vaultClearancePx: 26,
  ricochetAngleDeg: 62,
  purgeMinHeat: 90,
  purgeMaxHeat: 99,
  purgeVentAmount: 55,
  purgeLockoutSec: 2.0,
  thermalShutdownSec: 3.2,
  passiveCoolingPerSec: 12,
  blackboxInsuranceRate: 0.35,
  weeklyAcCap: 350
});

export const ROLES = Object.freeze({
  BREACHER: Object.freeze({
    id: 'BREACHER',
    name: 'Breacher',
    title: 'Vanguard Anchor',
    hp: 100,
    armorHp: 125,
    shieldHp: 0,
    frontArmorTier: 3,
    flankArmorTier: 2,
    speed: 168,
    speedMetersPerSec: 5.6,
    primaryWeaponId: 'BREACH_SHOTGUN',
    secondaryWeaponId: 'ASSAULT_RIFLE',
    passive: Object.freeze({
      name: 'Shock-Absorptive Exo-Frame',
      description: '-25% explosive knockback, immune to Tier-1 debris slow, shield bash shatters cracked cover.'
    }),
    abilities: Object.freeze({
      q: Object.freeze({
        id: 'aegis_kinetic_barrier',
        key: 'KeyQ',
        name: 'Aegis-VII Kinetic Barrier',
        cooldown: 14,
        cooldownSec: 14,
        brokenCooldown: 28,
        shieldHp: 1200,
        heatCost: 8,
        description: 'Projects a 1,200 HP directional riot shield; Mag-Plants into a 3.2m squad barricade.'
      }),
      e: Object.freeze({
        id: 'thermite_emp_breach',
        key: 'KeyE',
        name: 'Dual-Mode Thermite/EMP Breach Charge',
        cooldown: 22,
        cooldownSec: 22,
        charges: 2,
        damage: 650,
        ap: 5,
        stunSec: 2.5,
        heatCost: 14,
        description: 'Breaches Tier-2 bulkheads with 650 AP5 thermite burn or inflicts 2.5s EMP Actuator Lock.'
      }),
      ultimate: Object.freeze({
        id: 'juggernaut_overdrive',
        key: 'KeyF',
        name: 'Juggernaut Overdrive',
        cooldown: 150,
        cooldownSec: 150,
        durationSec: 12,
        overshieldHp: 75,
        heatCost: 0,
        description: 'Resets Exo-Rig heat to 0%, grants +75 squad overshield within 12m, and enables Exo-Ram Charge.'
      })
    })
  }),

  ENGINEER: Object.freeze({
    id: 'ENGINEER',
    name: 'Tactical Engineer',
    title: 'Ironwright',
    hp: 100,
    armorHp: 100,
    shieldHp: 0,
    frontArmorTier: 2,
    flankArmorTier: 2,
    speed: 176,
    speedMetersPerSec: 5.8,
    primaryWeaponId: 'LMG_SUPPRESSOR',
    secondaryWeaponId: 'ASSAULT_RIFLE',
    passive: Object.freeze({
      name: 'Master Mechanist',
      description: 'Repairs Vanguard Frames 40% faster, carries 6 spare armor cells, and displays mech structural telemetry.'
    }),
    abilities: Object.freeze({
      q: Object.freeze({
        id: 'spark_weld_drone',
        key: 'KeyQ',
        name: 'Smart-Weld Repair Drone ("Spark")',
        cooldown: 18,
        cooldownSec: 18,
        durationSec: 7,
        operatorArmorPerSec: 25,
        mechHealPerSec: 140,
        heatCost: 10,
        description: 'Restores 25 Armor/s & cools friendly operators, or welds 140 Structural HP/s on Vanguard Frames.'
      }),
      e: Object.freeze({
        id: 'hardpoint_fabricator',
        key: 'KeyE',
        name: 'Modular Hardpoint Fabricator',
        cooldown: 25,
        cooldownSec: 25,
        maxConstructs: 2,
        mortarDamage: 420,
        mortarAp: 5,
        heatCost: 15,
        description: 'Deploys 20mm Sentinel Turret, Javelin-M Top-Attack Rail-Mortar, or Dome-APS Trophy Interceptor.'
      }),
      ultimate: Object.freeze({
        id: 'orbital_fab_overclock',
        key: 'KeyF',
        name: 'Orbital Fab-Drop & Core Overclock',
        cooldown: 165,
        cooldownSec: 165,
        reactorBonusSec: 120,
        fireRateBonus: 0.20,
        heatCost: 0,
        description: 'Drops supply anvil with 4 ammo/plate crates and a Zero-Point Battery Cell (+120s mech core & +20% ROF).'
      })
    })
  }),

  RECON: Object.freeze({
    id: 'RECON',
    name: 'Recon Specialist',
    title: 'Spectre-EW',
    hp: 100,
    armorHp: 50,
    shieldHp: 25,
    frontArmorTier: 2,
    flankArmorTier: 2,
    speed: 192,
    speedMetersPerSec: 6.15,
    primaryWeaponId: 'DMR_RIFLE',
    secondaryWeaponId: 'PDW_SMG',
    passive: Object.freeze({
      name: 'Low-Observable Telemetry',
      description: '-50% footstep acoustic signature, immune to passive Swarm motion sensors unless sprinting.'
    }),
    abilities: Object.freeze({
      q: Object.freeze({
        id: 'nightjar_designator_drone',
        key: 'KeyQ',
        name: 'MQ-9 "Nightjar" Laser-Designator Drone',
        cooldown: 16,
        cooldownSec: 16,
        destroyedCooldown: 32,
        weakpointBonus: 0.15,
        rangePx: 450,
        heatCost: 8,
        description: 'Reveals silhouettes within 45m and laser-paints targets (+15% crit & enables Painted Sky top-attack).'
      }),
      e: Object.freeze({
        id: 'spectrum_spoofer',
        key: 'KeyE',
        name: 'Spectrum Spoofer & Cyber-Deck',
        cooldown: 24,
        cooldownSec: 24,
        durationSec: 11,
        radiusPx: 140,
        heatCost: 12,
        description: 'Deploys a 14m ECM stealth refraction bubble or overrides Stage Tier-3 hazard valves & turrets.'
      }),
      ultimate: Object.freeze({
        id: 'blackout_sovereignty_pulse',
        key: 'KeyF',
        name: 'Blackout Sovereignty Pulse',
        cooldown: 160,
        cooldownSec: 160,
        radiusPx: 600,
        lockDurationSec: 4.0,
        glitchDurationSec: 6.5,
        heatCost: 18,
        description: '60m EM burst destroying enemy drones, stripping 100% energy shields, and locking mech optics for 4s.'
      })
    })
  }),

  COMMANDER: Object.freeze({
    id: 'COMMANDER',
    name: 'Overwatch Commander',
    title: 'Tactical Lead & A.E.G.I.S. Uplink',
    hp: 100,
    armorHp: 75,
    shieldHp: 25,
    frontArmorTier: 2,
    flankArmorTier: 2,
    speed: 180,
    speedMetersPerSec: 5.85,
    primaryWeaponId: 'ASSAULT_RIFLE',
    secondaryWeaponId: 'DMR_RIFLE',
    tWattDiscount: 0.10,
    passive: Object.freeze({
      name: 'A.E.G.I.S. Live Neural Uplink',
      description: 'Voice & Radial Stratagem command link to orbital A.E.G.I.S. AI; cuts squad Vanguard Frame T-Watt cost by 10%.'
    }),
    abilities: Object.freeze({
      q: Object.freeze({
        id: 'command_pulse_banner',
        key: 'KeyQ',
        name: 'Tactical Command Pulse & Rally Banner',
        cooldown: 22,
        cooldownSec: 22,
        durationSec: 8,
        radiusPx: 200,
        coolingBonus: 0.25,
        reloadBonus: 0.15,
        heatCost: 8,
        description: '20m squad aura granting +15% reload speed, +25% Exo-Rig cooling, and instant suppression recovery.'
      }),
      e: Object.freeze({
        id: 'orbital_stratagem_uplink',
        key: 'KeyE',
        name: 'Orbital Stratagem Uplink (Kinetic Rod / Chaff)',
        cooldown: 26,
        cooldownSec: 26,
        damage: 950,
        ap: 5,
        arrivalDelaySec: 1.8,
        radiusPx: 100,
        heatCost: 12,
        description: 'Calls a 950 AP5 Kinetic Tungsten Rod, 28m Thermal Chaff Smoke Curtain, or High-Altitude LIDAR Sweep.'
      }),
      ultimate: Object.freeze({
        id: 'hammer_of_meridian',
        key: 'KeyF',
        name: 'Hammer of Meridian',
        cooldown: 180,
        cooldownSec: 180,
        radiusPx: 320,
        shells: 6,
        shellDamage: 750,
        ap: 5,
        heatCost: 15,
        description: 'Designates a 32m orbital kill-box: EMP airburst slow followed by six 750 AP5 orbital rail-shells.'
      })
    })
  })
});

export const FRAMES = Object.freeze({
  BULWARK: Object.freeze({
    id: 'BULWARK',
    code: 'VF-01',
    name: 'VF-01 Bulwark',
    classification: 'Bipedal Heavy Siege Vanguard Frame',
    fleetSlot: 'HEAVY',
    heightMeters: 5.4,
    widthMeters: 3.8,
    radius: 28,
    vaultRestricted: true,
    hp: 4800,
    maxHp: 4800,
    armorPlateHp: 1600,
    shieldHp: 0,
    armorTier: 4,
    frontArmorTier: 4,
    flankArmorTier: 3,
    rearArmorTier: 2,
    tWattCost: 950,
    commanderTWattCost: 855,
    cost: 950,
    cooldownSec: 180,
    reactorSec: 300,
    dropTelegraphSec: 8.0,
    speed: 132,
    dashSpeed: 216,
    speedMeters: 4.4,
    dashSpeedMeters: 7.2,
    crewCapacity: 4,
    zpcRackCapacity: 0,
    minPhase: 2,
    primaryWeaponId: 'ROTARY_35MM',
    secondarySystem: 'Magnetic Vortex Shield',
    auxiliarySystem: 'Seismic Stomp',
    weakSpots: Object.freeze([
      { id: 'rear_radiator', name: 'Rear Dorsal Radiator Fins', hp: 950, apThreshold: 2, critMultiplier: 2.2 },
      { id: 'knee_actuator', name: 'Bilateral Knee Myomer Actuators', hp: 800, apThreshold: 3, critMultiplier: 1.6 },
      { id: 'optical_pod', name: 'Crown Optical Sensor Pod', hp: 600, apThreshold: 3, critMultiplier: 1.5 }
    ])
  }),

  STRIDER: Object.freeze({
    id: 'STRIDER',
    code: 'VF-04',
    name: 'VF-04 Strider',
    classification: 'Digitigrade Agile Recon/Sniper Frame',
    fleetSlot: 'HEAVY',
    heightMeters: 4.2,
    widthMeters: 2.1,
    radius: 22,
    vaultRestricted: true,
    hp: 2400,
    maxHp: 2400,
    armorPlateHp: 600,
    shieldHp: 400,
    armorTier: 3,
    frontArmorTier: 3,
    flankArmorTier: 2,
    rearArmorTier: 2,
    tWattCost: 750,
    commanderTWattCost: 675,
    cost: 750,
    cooldownSec: 140,
    reactorSec: 270,
    dropTelegraphSec: 8.0,
    speed: 228,
    jumpRangePx: 220,
    speedMeters: 9.8,
    crewCapacity: 2,
    zpcRackCapacity: 0,
    minPhase: 2,
    primaryWeaponId: 'COIL_SNIPER',
    secondarySystem: '6-Tube Micro-Seeker Pod',
    auxiliarySystem: 'Vector Jump-Jets & Horizon Pulse',
    weakSpots: Object.freeze([
      { id: 'pelvis_gyro', name: 'Pelvis Gyro-Stabilizer Ring', hp: 700, apThreshold: 2, critMultiplier: 1.8 },
      { id: 'jump_nacelles', name: 'Twin Jump-Jet Thruster Nacelles', hp: 550, apThreshold: 2, critMultiplier: 1.7 }
    ])
  }),

  ANVIL: Object.freeze({
    id: 'ANVIL',
    code: 'MCV-9',
    name: 'MCV-9 Anvil',
    classification: '6x6 Armored Mobile FOB & Squad Command APC',
    fleetSlot: 'SUPPORT',
    heightMeters: 3.4,
    widthMeters: 3.6,
    radius: 30,
    vaultRestricted: true,
    hp: 5500,
    maxHp: 5500,
    armorPlateHp: 2000,
    shieldHp: 0,
    wingShieldHp: 1400,
    armorTier: 4,
    frontArmorTier: 4,
    flankArmorTier: 4,
    rearArmorTier: 3,
    tWattCost: 650,
    commanderTWattCost: 585,
    cost: 650,
    cooldownSec: 130,
    reactorSec: 420,
    dropTelegraphSec: 8.0,
    speed: 275,
    anchoredSpeed: 0,
    speedMeters: 18.5,
    crewCapacity: 4,
    zpcRackCapacity: 2,
    hasBlackboxRebootRelay: true,
    minPhase: 2,
    primaryWeaponId: 'ROTARY_35MM',
    secondarySystem: 'Siege Anchor FOB & Neural Reboot Relay',
    auxiliarySystem: 'Coaxial EMP Burst Emitter',
    weakSpots: Object.freeze([
      { id: 'rear_ramp', name: 'Rear Hydraulic Troop Ramp', hp: 900, apThreshold: 3, critMultiplier: 1.6 },
      { id: 'crows_turret', name: 'Roof CROWS Sensor Turret', hp: 650, apThreshold: 3, critMultiplier: 1.5 },
      { id: 'drive_capacitor', name: 'Undercarriage Drive Capacitor', hp: 800, apThreshold: 3, critMultiplier: 1.7 }
    ])
  }),

  GOLIATH: Object.freeze({
    id: 'GOLIATH',
    code: 'MK-IV / HIVE-12',
    name: 'Goliath Mk.IV & HIVE-12',
    classification: 'Autonomous Breaching Crawler & Micro-Drone Swarm Pack',
    fleetSlot: 'SUPPORT',
    heightMeters: 1.1,
    widthMeters: 1.4,
    radius: 14,
    vaultRestricted: false,
    autonomous: true,
    hp: 1800,
    maxHp: 1800,
    armorPlateHp: 450,
    shieldHp: 0,
    hiveDroneCount: 12,
    hiveDroneHp: 60,
    armorTier: 4,
    frontArmorTier: 4,
    flankArmorTier: 2,
    rearArmorTier: 1,
    tWattCost: 300,
    commanderTWattCost: 270,
    cost: 300,
    cooldownSec: 75,
    reactorSec: 180,
    dropTelegraphSec: 4.0,
    speed: 156,
    swarmSpeed: 260,
    speedMeters: 5.2,
    crewCapacity: 0,
    zpcRackCapacity: 1,
    minPhase: 1,
    primaryWeaponId: 'ANTI_MECH_LAUNCHER',
    secondarySystem: 'HIVE-12 Loitering Micro-Drone Swarm',
    auxiliarySystem: 'Cargo Mule Cradle / 1,100 AP5 Demolition Ram',
    weakSpots: Object.freeze([
      { id: 'rear_battery', name: 'Rear Field Battery Pack', hp: 450, apThreshold: 1, critMultiplier: 2.0 }
    ])
  })
});

export const WEAPONS = Object.freeze({
  ASSAULT_RIFLE: Object.freeze({
    id: 'ASSAULT_RIFLE',
    name: 'Aegis M42-K Assault Carbine',
    archetype: 'Assault Carbine',
    damage: 28,
    ap: 2,
    rpm: 720,
    projectileSpeed: 980,
    optimalRangePx: 420,
    rangePx: 780,
    heatPerShot: 2.2,
    magSize: 32,
    reloadSec: 2.05,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  BREACH_SHOTGUN: Object.freeze({
    id: 'BREACH_SHOTGUN',
    name: 'Hammerhead 12G Breach Shotgun',
    archetype: 'Breach Shotgun',
    damage: 88,
    ap: 1,
    rpm: 150,
    projectileSpeed: 680,
    optimalRangePx: 160,
    rangePx: 420,
    heatPerShot: 5.4,
    magSize: 8,
    reloadSec: 2.4,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  PDW_SMG: Object.freeze({
    id: 'PDW_SMG',
    name: 'Kestrel VX-9 Sub-Compact PDW',
    archetype: 'Sub-Compact PDW',
    damage: 22,
    ap: 1,
    rpm: 900,
    projectileSpeed: 840,
    optimalRangePx: 220,
    rangePx: 520,
    heatPerShot: 1.6,
    magSize: 40,
    reloadSec: 1.75,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  DMR_RIFLE: Object.freeze({
    id: 'DMR_RIFLE',
    name: 'Longbow SR-10 Marksman DMR',
    archetype: 'Marksman DMR',
    damage: 58,
    ap: 3,
    rpm: 260,
    projectileSpeed: 1260,
    optimalRangePx: 950,
    rangePx: 1180,
    heatPerShot: 4.5,
    magSize: 16,
    reloadSec: 2.25,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  LMG_SUPPRESSOR: Object.freeze({
    id: 'LMG_SUPPRESSOR',
    name: 'Vulcan SAW-12 Belt-Fed LMG',
    archetype: 'Belt-Fed LMG',
    damage: 32,
    ap: 3,
    rpm: 650,
    projectileSpeed: 1020,
    optimalRangePx: 550,
    rangePx: 880,
    heatPerShot: 2.8,
    magSize: 85,
    reloadSec: 3.35,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  COIL_SNIPER: Object.freeze({
    id: 'COIL_SNIPER',
    name: 'Helios AMR-X Anti-Materiel Rail',
    archetype: 'Anti-Materiel Rail Rifle',
    damage: 135,
    ap: 5,
    rpm: 60,
    projectileSpeed: 1650,
    optimalRangePx: 1350,
    rangePx: 1650,
    heatPerShot: 14.0,
    magSize: 6,
    reloadSec: 2.9,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  ANTI_MECH_LAUNCHER: Object.freeze({
    id: 'ANTI_MECH_LAUNCHER',
    name: 'Arc-Caster M3 EMP / Plasma Launcher',
    archetype: 'Anti-Mech EMP/AT Launcher',
    damage: 145,
    ap: 4,
    rpm: 90,
    projectileSpeed: 640,
    optimalRangePx: 600,
    rangePx: 860,
    splashRadiusPx: 75,
    heatPerShot: 12.0,
    magSize: 5,
    reloadSec: 3.1,
    isHitscanOnly: false,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  }),

  ROTARY_35MM: Object.freeze({
    id: 'ROTARY_35MM',
    name: 'Twin 35mm Rotary Autocannon',
    archetype: 'Heavy Vanguard Autocannon',
    damage: 55,
    ap: 3,
    rpm: 420,
    projectileSpeed: 1180,
    optimalRangePx: 760,
    rangePx: 1080,
    heatPerShot: 2.4,
    magSize: 120,
    reloadSec: 3.2,
    isHitscanOnly: false,
    mechWeapon: true,
    attachments: Object.freeze(['optic', 'barrel', 'underbarrel', 'magazine'])
  })
});

export const STAGE_LIST = Object.freeze([
  Object.freeze({
    id: 'tartarus',
    sectorCode: 'SECTOR 01',
    name: 'Sector 01: Foundry Tartarus',
    shortName: 'Foundry Tartarus',
    subtitle: 'Zero-Point Alloy Smelting Crucible & Molten Slag Arterials',
    mode: 'PVPVE',
    players: '16P (4x4vE Contested Drop)',
    footprint: '1.2 x 1.2 km',
    coolingModifier: 0.85,
    gravityModifier: 1.0,
    signatureHazard: 'Operator-Triggered Molten Slag Floods (+15% Ambient Heat)',
    bossName: 'Hephaestus-09 (Furnace Siege Excavator)',
    accentColor: PALETTE.amber
  }),
  Object.freeze({
    id: 'cosmodrome',
    sectorCode: 'SECTOR 02',
    name: 'Sector 02: Glassed Cosmodrome',
    shortName: 'Glassed Cosmodrome',
    subtitle: 'Vitrified Launch Tarmac, ICBM Silos & Fallen Super-Gantry',
    mode: 'PVPVE',
    players: '16P (4x4vE Contested Drop)',
    footprint: '1.4 x 1.3 km',
    coolingModifier: 1.0,
    gravityModifier: 1.0,
    signatureHazard: 'Silica Dry-Lightning Squalls (45m Vis) & Rocket Exhaust Trenches',
    bossName: 'Iron Swarm "Valkyrie" Airborne Carrier',
    accentColor: PALETTE.titanium
  }),
  Object.freeze({
    id: 'helios',
    sectorCode: 'SECTOR 03',
    name: 'Sector 03: Cryo-Vault Helios',
    shortName: 'Cryo-Vault Helios',
    subtitle: 'Sub-Zero Quantum AI Cleanroom & Fracturable Liquid-N2 Basin',
    mode: 'PVPVE',
    players: '16P (4x4vE Contested Drop)',
    footprint: '1.1 x 1.1 km',
    coolingModifier: 1.25,
    gravityModifier: 1.0,
    signatureHazard: 'Flash-Freeze Whiteouts, Breakable Ice Basin & +25% Faster Rig Cooling',
    bossName: 'Sub-Zero Sentinel Pack ("Wendigo Units")',
    accentColor: PALETTE.cyan
  }),
  Object.freeze({
    id: 'aegis',
    sectorCode: 'SECTOR 04',
    name: 'Sector 04: Orbital Tether Aegis',
    shortName: 'Orbital Tether Aegis',
    subtitle: 'Space Elevator Counterweight Dock, Mag-Lev Spine & 0.35g Domes',
    mode: 'PVPVE',
    players: '16P (4x4vE Contested Drop)',
    footprint: '1.5 x 0.75 km',
    coolingModifier: 1.0,
    gravityModifier: 0.35,
    signatureHazard: '0.35g Low-Gravity Fracture Domes & Vacuum Decompression Airlocks',
    bossName: 'Armored Mag-Track Zero-Train & Corrupted Rail-Battery',
    accentColor: PALETTE.emerald
  }),
  Object.freeze({
    id: 'zerocore',
    sectorCode: 'ENDGAME RAID',
    name: 'Endgame Raid: The Zero Core',
    shortName: 'The Zero Core',
    subtitle: '3-Encounter Synchronized Orbital Siege into the Singularity Chamber',
    mode: 'RAID',
    players: '4-8P Co-op Orbital Raid',
    footprint: '2.2 km Multi-Stage Ring Spine',
    coolingModifier: 0.9,
    gravityModifier: 0.85,
    signatureHazard: 'Kessler Debris Showers, Split Hull/Core Conduits & Singularity Cutters',
    bossName: 'ARCHON-ZERO (3-Phase Swarm Sovereign)',
    accentColor: PALETTE.crimson
  })
]);
