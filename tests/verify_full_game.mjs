/**
 * IRONBOUND: PROTOCOL ZERO — Master Automated Unit, Integration & Live Server E2E Verification Suite
 * Run via: `node tests/verify_full_game.mjs` or `npm test`
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PALETTE,
  CVD_PALETTES,
  SCALE,
  GAME_CONFIG,
  ROLES,
  FRAMES,
  WEAPONS,
  STAGE_LIST,
} from '../game/js/constants.js';
import { computeArmorDamage, BallisticsSystem } from '../game/js/ballistics.js';
import { InputManager } from '../game/js/input.js';
import { TacticalAudioEngine } from '../game/js/audio.js';
import { Operator, ComboSystem, COMBO_CATALOG } from '../game/js/entities.js';
import { VanguardFrame, MechSystem, FRAME_SPECS } from '../game/js/mechs.js';
import { SquadAIDirector, EnemyDirector, BossUnit } from '../game/js/ai.js';
import { STAGES, buildStage } from '../game/js/stages.js';
import { MatchDirector } from '../game/js/match_director.js';
import {
  RANK_TIERS,
  ATTACHMENT_BENCH,
  HANGAR_MODULES,
  ProfileManager,
  computeRankStateFromXp,
} from '../game/js/progression.js';
import { WARBONDS, QUARTERMASTER_STORE, StoreManager } from '../game/js/warbonds.js';
import { TacticalRenderer } from '../game/js/renderer.js';
import { IronboundGameClient } from '../game/js/main.js';
import { startServer } from '../server/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

let totalAssertions = 0;
const suiteResults = [];

function check(condition, message) {
  assert.ok(condition, message);
  totalAssertions += 1;
}

function checkEqual(actual, expected, message) {
  assert.strictEqual(actual, expected, message);
  totalAssertions += 1;
}

async function runSuite(name, fn) {
  const before = totalAssertions;
  const t0 = performance.now();
  try {
    await fn();
    const elapsed = (performance.now() - t0).toFixed(1);
    const count = totalAssertions - before;
    suiteResults.push({ name, passed: true, count, elapsed });
    console.log(`  [PASS] ${name} (${count} assertions, ${elapsed} ms)`);
  } catch (err) {
    const elapsed = (performance.now() - t0).toFixed(1);
    suiteResults.push({ name, passed: false, count: totalAssertions - before, elapsed, err });
    console.error(`  [FAIL] ${name} (${elapsed} ms)\n    -> ${err.stack || err.message}`);
  }
}

/**
 * Creates a lightweight headless DOM + 2D Canvas mock parsed from real `game/index.html` IDs
 * so `IronboundGameClient` Hangar UI, Warbonds tab, Canvas renderer, and HUD updates execute end-to-end.
 */
function createMockDomFromHtml(htmlText) {
  const elementsById = new Map();

  const create2dCtx = () =>
    new Proxy(
      {
        fillStyle: '#000',
        strokeStyle: '#fff',
        lineWidth: 1,
        font: '12px monospace',
        textAlign: 'left',
        globalAlpha: 1,
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          if (prop === 'measureText') return (txt) => ({ width: String(txt).length * 7 });
          return () => {};
        },
        set(target, prop, val) {
          target[prop] = val;
          return true;
        },
      }
    );

  const makeElement = (tag = 'div', id = '') => {
    const classes = new Set();
    const attrs = new Map();
    const listeners = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      id,
      textContent: '',
      value: id === 'inpRoomId' ? 'VERIFY-ROOM' : '',
      width: id === 'minimapCanvas' ? 148 : 1280,
      height: id === 'minimapCanvas' ? 148 : 720,
      clientWidth: 1280,
      clientHeight: 720,
      dataset: {},
      style: {},
      children,
      classList: {
        add: (...c) => c.forEach((x) => classes.add(x)),
        remove: (...c) => c.forEach((x) => classes.delete(x)),
        toggle: (c, force) => {
          const shouldAdd = force !== undefined ? Boolean(force) : !classes.has(c);
          if (shouldAdd) classes.add(c);
          else classes.delete(c);
          return shouldAdd;
        },
        contains: (c) => classes.has(c),
      },
      set className(v) {
        classes.clear();
        String(v || '')
          .split(/\s+/)
          .filter(Boolean)
          .forEach((x) => classes.add(x));
      },
      get className() {
        return [...classes].join(' ');
      },
      set innerHTML(html) {
        this._innerHTML = String(html || '');
        children.length = 0;
        // Parse any dynamic child IDs or buttons with data-node / class wb-node-btn
        const idMatches = this._innerHTML.matchAll(/id="([^"]+)"/g);
        for (const m of idMatches) {
          const child = makeElement('button', m[1]);
          elementsById.set(m[1], child);
          children.push(child);
        }
        const nodeMatches = this._innerHTML.matchAll(/class="[^"]*wb-node-btn[^"]*"[^>]*data-node="([^"]+)"/g);
        for (const m of nodeMatches) {
          const btn = makeElement('button');
          btn.classList.add('wb-node-btn');
          btn.setAttribute('data-node', m[1]);
          children.push(btn);
        }
      },
      get innerHTML() {
        return this._innerHTML || '';
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      appendChild: (child) => {
        children.push(child);
        if (child?.id) elementsById.set(child.id, child);
        return child;
      },
      addEventListener: (ev, cb) => {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(cb);
      },
      removeEventListener: () => {},
      dispatchEvent: (evObj) => {
        const list = listeners.get(evObj.type) || [];
        list.forEach((fn) => fn(evObj));
      },
      querySelectorAll: (sel) => {
        if (sel === '.wb-node-btn') return children.filter((c) => c.classList.contains('wb-node-btn'));
        return [];
      },
      getContext: () => create2dCtx(),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: el.width, height: el.height }),
      focus: () => {},
      blur: () => {},
    };
    return el;
  };

  for (const m of htmlText.matchAll(/<([a-zA-Z0-9]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const [, tag, id] = m;
    elementsById.set(id, makeElement(tag, id));
  }

  const tabBtns = ['deploy', 'loadout', 'mechbay', 'warbonds', 'warmap'].map((t) => {
    const b = makeElement('button');
    b.classList.add('tab-btn');
    b.setAttribute('data-tab', t);
    return b;
  });
  const orderBtns = ['FOLLOW', 'HOLD', 'ASSAULT', 'FOCUS_TARGET'].map((o) => {
    const b = makeElement('button');
    b.classList.add('order-btn');
    b.setAttribute('data-order', o);
    return b;
  });

  const body = makeElement('body');
  return {
    body,
    readyState: 'complete',
    createElement: (tag) => makeElement(tag),
    getElementById: (id) => elementsById.get(id) || null,
    querySelector: (sel) => (sel === 'canvas' ? elementsById.get('gameCanvas') : null),
    querySelectorAll: (sel) => {
      if (sel === '.tab-btn') return tabBtns;
      if (sel === '.tab-pane') {
        return ['deploy', 'loadout', 'mechbay', 'warbonds', 'warmap']
          .map((t) => elementsById.get(`tab-${t}`))
          .filter(Boolean);
      }
      if (sel === '.order-btn') return orderBtns;
      return [];
    },
    elementsById,
  };
}

console.log('================================================================================');
console.log('  IRONBOUND: PROTOCOL ZERO — FULL GAME E2E & UNIT VERIFICATION SUITE');
console.log('================================================================================');

// -----------------------------------------------------------------------------
// SUITE 1: ENGINE CONSTANTS, HYBRID BALLISTICS & >=62° RICOCHET MATH
// -----------------------------------------------------------------------------
await runSuite('1. Core Constants, Two-Regime Hybrid Ballistics & >=62° Armor Ricochet', async () => {
  checkEqual(PALETTE.bg, '#0B0E14', 'Obsidian Steel background token');
  checkEqual(PALETTE.amber, '#F59E0B', 'Hazard Amber primary token');
  checkEqual(PALETTE.cyan, '#06B6D4', 'Tactical Cyan comms token');
  checkEqual(PALETTE.crimson, '#EF4444', 'Crimson Alert threat token');
  checkEqual( Object.keys(CVD_PALETTES).length, 4, '4 Colorblind CVD presets');
  checkEqual(SCALE, 10, 'Spatial scale 10px = 1m');
  checkEqual(GAME_CONFIG.tickRate, 60, '60Hz simulation tick rate');
  checkEqual(GAME_CONFIG.hitscanRangeMeters, 25, '25m near-field hitscan threshold');
  checkEqual(GAME_CONFIG.hitscanRangePx, 250, '250px near-field hitscan threshold');
  checkEqual(GAME_CONFIG.ricochetAngleDeg, 62, '62° glancing ricochet threshold');
  checkEqual(GAME_CONFIG.blackboxInsuranceRate, 0.35, '35% Blackbox Scrap Insurance');
  checkEqual(GAME_CONFIG.weeklyAcCap, 350, '350 AC/week earnable bunker cap');

  checkEqual(Object.keys(ROLES).length, 4, '4 Squad Roles defined');
  checkEqual(Object.keys(FRAMES).length, 4, '4 Vanguard Frames defined');
  checkEqual(Object.keys(WEAPONS).length, 8, '8 Weapon Archetypes defined');
  checkEqual(STAGE_LIST.length, 5, '5 Launch Stages + Raid defined');
  for (const w of Object.values(WEAPONS)) {
    checkEqual(w.isHitscanOnly, false, `Weapon ${w.id} uses Two-Regime Hybrid Ballistics`);
  }

  // Armor Mitigation & >=62° Glancing Ricochet Math
  const penFull = computeArmorDamage(100, 4, 4, 15, false);
  checkEqual(penFull.damage, 100, 'AP4 vs Tier 4 deals 100% full damage');
  checkEqual(penFull.penetrated, true, 'AP4 penetrates Tier 4');
  checkEqual(penFull.ricochet, false, '15° angle does not ricochet');

  const mitigated = computeArmorDamage(100, 2, 4, 20, false);
  checkEqual(mitigated.damage, 64, '2-tier deficit reduces damage by 36% (1 - 2*0.18 = 0.64)');
  checkEqual(mitigated.penetrated, false, 'AP2 under-penetrates Tier 4');

  const glancing = computeArmorDamage(135, 5, 4, 65, false);
  checkEqual(glancing.ricochet, true, '65° >= 62° glancing impact on Tier 4 ricochets');
  checkEqual(glancing.damage, 0, 'Ricochet deals 0 structural damage');

  const topAttack = computeArmorDamage(135, 5, 4, 68, true);
  checkEqual(topAttack.ricochet, false, 'Top-attack bypasses >=62° frontal slope ricochet');
  check(topAttack.damage === 135, 'Top-attack deals full damage');

  // Regime 1 (0-25m / 0-250px): Immediate Hitscan
  const ballistics = new BallisticsSystem();
  const nearTarget = { id: 'enemy_near', team: 'SWARM', x: 160, y: 0, radius: 14, hp: 100, alive: true, frontArmorTier: 2 };
  const nearShot = ballistics.fire(
    { ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: WEAPONS.ASSAULT_RIFLE },
    null,
    [nearTarget]
  );
  checkEqual(nearShot.regime, 'HITSCAN', 'Target at 16m (160px <= 250px) resolves as instant HITSCAN');
  checkEqual(nearShot.hit, true, 'Near hitscan strikes immediately on fire()');
  checkEqual(ballistics.projectiles.length, 0, 'Near hitscan spawns 0 flight projectiles');
  check(nearTarget.hp < 100, 'Near target lost HP immediately');

  // Regime 2 (>25m / >250px): Physicalized Rigid-Body Projectile continuing from 250px
  const farTarget = { id: 'enemy_far', team: 'SWARM', x: 480, y: 0, radius: 16, hp: 200, alive: true, frontArmorTier: 2 };
  const farShot = ballistics.fire(
    { ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: WEAPONS.DMR_RIFLE },
    null,
    [farTarget]
  );
  checkEqual(farShot.regime, 'PROJECTILE', 'Unobstructed shot >25m transitions to PROJECTILE regime');
  checkEqual(ballistics.projectiles.length, 1, '1 active rigid-body projectile spawned');
  checkEqual(ballistics.projectiles[0].x, 250, 'Projectile spawns seamlessly at 250px (25m) boundary');
  checkEqual(farTarget.hp, 200, 'Far target unharmed at t=0 before projectile arrival');

  for (let tick = 0; tick < 30; tick++) {
    ballistics.update(1 / 60, null, [farTarget]);
  }
  checkEqual(ballistics.projectiles.length, 0, 'Projectile consumed upon striking 48m target');
  check(farTarget.hp < 200, 'Far target damaged when rigid-body projectile arrived');

  // Headless Input & Procedural Audio safety
  const input = new InputManager();
  input.simulateKeyDown('KeyW');
  input.simulateKeyDown('ShiftLeft');
  const mv = input.getMovementVector();
  check(mv.y < 0 && mv.sprinting === true, 'InputManager WASD + Sprint vector in headless Node');
  input.simulateKeyDown('Digit3');
  checkEqual(input.pollSquadOrder()?.mode, 'ASSAULT', 'InputManager Digit3 polls ASSAULT squad order');

  const audio = new TacticalAudioEngine();
  audio.playGunshot('COIL_SNIPER');
  audio.playRicochet();
  audio.playCoolantPurge(true);
  audio.playOrbitalStrike();
  checkEqual(audio.setMuted(true), true, 'TacticalAudioEngine headless no-op mute toggle');
});

// -----------------------------------------------------------------------------
// SUITE 2: 4 SQUAD ROLES, 90-99% COOLANT PURGE, 8 COMBOS & SQUAD AI
// -----------------------------------------------------------------------------
await runSuite('2. Squad Roles, Exo-Rig 90-99% Coolant Purge, Cross-Role Combos & Squad AI', async () => {
  const world = buildStage('tartarus');
  const breacher = new Operator({ id: 'op_b', roleId: 'BREACHER', team: 'PLAYER', x: 500, y: 500, isPlayer: true });
  const engineer = new Operator({ id: 'op_e', roleId: 'ENGINEER', team: 'PLAYER', x: 530, y: 500 });
  const recon = new Operator({ id: 'op_r', roleId: 'RECON', team: 'PLAYER', x: 500, y: 530 });
  const commander = new Operator({ id: 'op_c', roleId: 'COMMANDER', team: 'PLAYER', x: 530, y: 530 });
  const squad = [breacher, engineer, recon, commander];

  checkEqual(breacher.frontArmorTier, 3, 'Breacher carries Tier-3 frontal armor');
  checkEqual(breacher.maxArmorHp, 125, 'Breacher carries 125 kinetic armor');
  check(recon.sprintSpeedPx > breacher.sprintSpeedPx, 'Recon is fastest sprint class (6.15 m/s)');

  // Test Active Coolant Purge (90-99% skill bracket vs missed lockout)
  breacher.heat = 95;
  const goodPurge = breacher.triggerActiveCoolantPurge();
  checkEqual(goodPurge.success, true, 'Purge at 95% heat succeeds');
  checkEqual(breacher.heat, 40, 'Active Coolant Purge dumps 55% heat immediately (95 -> 40)');
  check(breacher.purgeBuffTimer > 0, 'Active Coolant Purge grants overcharge fire-rate/cooling buff');

  engineer.heat = 60;
  const badPurge = engineer.triggerActiveCoolantPurge();
  checkEqual(badPurge.success, false, 'Purge at 60% heat misses 90-99% bracket');
  checkEqual(badPurge.reason, 'OUT_OF_WINDOW', 'Missed bracket reports OUT_OF_WINDOW');
  checkEqual(engineer.purgeLockoutTimer, 2.0, 'Missed purge locks manual venting for 2.0s');

  // Test all 4 roles' signature abilities + Cross-Role Combos (Painted Sky, Shock & Shatter, Iron Phalanx)
  const dummyEnemy = new Operator({ id: 'kestrel_target', roleId: 'BREACHER', team: 'KESTREL_1', x: 640, y: 500, hp: 3500, maxHp: 3500, allowDbno: false });
  const enemies = [dummyEnemy];
  const comboEvents = [];
  const ctx = { squad, enemies, mechs: [], world, events: comboEvents, instant: true };

  check(recon.useAbility('q', dummyEnemy.x, dummyEnemy.y, ctx).used, 'Recon deploys Nightjar Laser-Designator Drone');
  recon.update(0.1, world, ctx);
  check(dummyEnemy.statusEffects.laserPaintedTimer > 0, 'Nightjar Drone laser-paints hostile target');

  check(engineer.useAbility('e', engineer.x + 15, engineer.y, { ...ctx, constructType: 'RAIL_MORTAR' }).used, 'Engineer deploys Javelin-M Guided Rail-Mortar');
  check(engineer.useAbility('q', breacher.x, breacher.y, ctx).used, 'Engineer deploys Spark Weld Drone');
  check(breacher.useAbility('q', dummyEnemy.x, dummyEnemy.y, ctx).used, 'Breacher activates Aegis-VII Kinetic Barrier');

  const comboSys = new ComboSystem();
  checkEqual(COMBO_CATALOG.length, 8, '8 Cross-Role Combos registered in catalog');
  const triggered1 = comboSys.checkAndTriggerCombos(squad, enemies, [], comboEvents, { elapsedSec: 10 });
  const names1 = triggered1.map((c) => c.comboId);
  check(names1.includes('PAINTED_SKY'), 'Painted Sky combo triggered (Recon Laser-Paint + Engineer Rail-Mortar)');
  check(names1.includes('IRON_PHALANX'), 'Iron Phalanx combo triggered (Breacher Aegis Shield + Engineer Spark Drone)');

  // Shock & Shatter: Breacher EMP + Overwatch Orbital Kinetic Rod
  dummyEnemy.statusEffects.actuatorLockTimer = 2.5;
  check(commander.useAbility('e', dummyEnemy.x, dummyEnemy.y, { ...ctx, stratagem: 'KINETIC_ROD', instant: false }).used, 'Commander calls Orbital Kinetic Tungsten Rod');
  const triggered2 = comboSys.checkAndTriggerCombos(squad, enemies, [], comboEvents, { elapsedSec: 20 });
  check(triggered2.some((c) => c.comboId === 'SHOCK_AND_SHATTER'), 'Shock & Shatter combo triggered');

  // Test remaining Ultimates across all 4 roles
  check(breacher.useAbility('ultimate', dummyEnemy.x, dummyEnemy.y, ctx).used, 'Breacher Juggernaut Overdrive ultimate');
  check(engineer.useAbility('ultimate', engineer.x + 20, engineer.y, ctx).used, 'Engineer Orbital Fab-Drop & ZP Battery ultimate');
  check(recon.useAbility('ultimate', recon.x, recon.y, ctx).used, 'Recon 60m Blackout Sovereignty Pulse ultimate');
  check(commander.useAbility('ultimate', dummyEnemy.x, dummyEnemy.y, ctx).used, 'Commander Hammer of Meridian ultimate');

  // Test SquadAIDirector spawning 3 complementary AI teammates & reviving downed player
  const squadAi = new SquadAIDirector();
  const spawnedAllies = squadAi.spawnSquadForPlayer(commander, 500, 500);
  checkEqual(spawnedAllies.length, 3, 'SquadAIDirector spawns 3 complementary AI operators');
  checkEqual(new Set([commander.roleId, ...spawnedAllies.map((a) => a.roleId)]).size, 4, 'Full 1-1-1-1 role coverage');
  checkEqual(squadAi.setCommand('FOCUS_TARGET', dummyEnemy), 'FOCUS_TARGET', 'Squad command mode switch');
});

// -----------------------------------------------------------------------------
// SUITE 3: 4 VANGUARD FRAMES, T-WATTS, <2.6m VAULT EXCLUSION & RODEO
// -----------------------------------------------------------------------------
await runSuite('3. Vanguard Frames, T-Watt Economy, <2.6m Vault Exclusion & Rodeo Breach', async () => {
  const world = buildStage('tartarus');
  const vault = world.zpcVaults[0];
  check(vault && vault.ceilingMeters < 2.6, 'Stage ZPC Vault enforces <2.6m ceiling height (2.4m)');

  const mechSys = new MechSystem(2500);

  // Phase 1 Heavy Drop Lane Jamming: Heavy frames blocked, 300 T-Watt Goliath allowed!
  checkEqual(mechSys.canDeployFrame('PLAYER', 'BULWARK', 1), false, 'VF-01 Bulwark blocked in Phase 1 (Heavy Lane Jammed)');
  checkEqual(mechSys.getDeployCheck('PLAYER', 'BULWARK', 1).reason, 'PHASE_1_HEAVY_ORBITAL_JAMMED', 'Exact Phase 1 jamming reason');
  checkEqual(mechSys.canDeployFrame('PLAYER', 'GOLIATH', 1), true, 'Goliath Mk.IV (300 T-Watts) allowed in Phase 1');

  const goliath = mechSys.deployFrame('PLAYER', 'GOLIATH', vault.centerX, vault.centerY, { phase: 1, world });
  check(goliath !== null && goliath.vaultRestricted === false, '1.1m Goliath deployed and cleared for <2.6m CQB vaults');
  checkEqual(goliath.canEnterVault(vault), true, 'Goliath fits inside <2.6m ZPC Vault');

  // Phase 2 Heavy Escalation + Commander 10% T-Watt discount + 1 Heavy / 1 Support Fleet Cap
  checkEqual(mechSys.getFrameCost('BULWARK', true), 855, 'Overwatch Commander cuts 950 T-W Bulwark cost by 10% to 855');
  const bulwark = mechSys.deployFrame('PLAYER', 'BULWARK', vault.x - 90, vault.centerY, { phase: 2, hasCommander: true, world });
  check(bulwark !== null && bulwark.hp === 4800 && bulwark.frontArmorTier === 4, 'VF-01 Bulwark deployed with 4800 HP + AP4');
  checkEqual(mechSys.canDeployFrame('PLAYER', 'STRIDER', 2), false, 'Fleet Cap prevents 2nd Heavy Frame while Bulwark is active');

  // Enforce <2.6m Vault Bulkhead Exclusion on Heavy Frames!
  checkEqual(bulwark.canEnterVault(vault), false, '5.4m Bulwark cannot enter 2.4m ZPC Vault');
  for (let i = 0; i < 40; i++) {
    bulwark.applyMovement(1, 0, false, 1 / 60, world);
  }
  checkEqual(world.isInsideVault(bulwark.x, bulwark.y), false, 'Physics collision blocks 5.4m Bulwark from entering <2.6m ZPC Vault interior');

  const colCheck = world.resolveCircleCollision(vault.centerX, vault.centerY, bulwark.radius, true);
  checkEqual(colCheck.blockedByVault, true, 'WorldState.resolveCircleCollision flags blockedByVault=true for heavy mechs');
  const infCheck = world.resolveCircleCollision(vault.centerX, vault.centerY, 12, false);
  checkEqual(infCheck.blockedByVault, false, 'Infantry operator enters <2.6m ZPC Vault interior freely');

  // Test Strider & MCV-9 Anvil FOB + 2-ZPC Shielded Rack + Blackbox Reboot Relay
  const strider = new VanguardFrame({ frameType: 'STRIDER', team: 'PLAYER', x: 300, y: 300 });
  checkEqual(strider.maxHp, 2400, 'VF-04 Strider 2400 HP');
  checkEqual(strider.maxShieldHp, 400, 'VF-04 Strider 400 Shield');
  checkEqual(strider.primaryWeapon.ap, 5, 'VF-04 Strider AP5 Coil-Railgun');

  const anvil = new VanguardFrame({ frameType: 'ANVIL', team: 'PLAYER', x: 400, y: 400 });
  const carrierOp = new Operator({ id: 'op_zpc', roleId: 'COMMANDER', team: 'PLAYER', x: 400, y: 400, zpcCarried: 2 });
  checkEqual(anvil.embark(carrierOp), true, 'Operator embarks MCV-9 Anvil');
  checkEqual(anvil.zpcStored, 2, 'MCV-9 Anvil stows 2 Zero-Point Cores in internal shielded rack');
  checkEqual(anvil.zpcPingMasked, true, 'Anvil masks ZPC EM carrier ping above 50% hull HP');
  anvil.activateSecondary(400, 400, []);
  checkEqual(anvil.siegeAnchored, true, 'MCV-9 Anvil transforms into Siege Anchor FOB');
  checkEqual(anvil.blackboxRebootRelayActive, true, 'Anchored Anvil activates on-field Blackbox Reboot Relay');

  // Engineer Weld Repair & Enemy Infantry Rodeo Hatch Counterplay
  bulwark.hp = 3000;
  const eng = new Operator({ id: 'eng_1', roleId: 'ENGINEER', team: 'PLAYER', x: bulwark.x, y: bulwark.y });
  const healed = bulwark.weldRepair(200, eng);
  checkEqual(healed, 280, 'Engineer Master Mechanist (+40%) welds 280 HP from 200 base');

  const rivalRaider = new Operator({ id: 'kestrel_rodeo', roleId: 'BREACHER', team: 'KESTREL_1', x: bulwark.x - 30, y: bulwark.y });
  bulwark.angle = 0; // Rival is directly behind rear radiator arc
  checkEqual(bulwark.canRodeo(rivalRaider), true, 'Enemy infantry in rear arc can initiate Rodeo Hatch Breach');
  const rodeoRes = bulwark.executeRodeoBreach(rivalRaider);
  checkEqual(rodeoRes.breached, true, 'Infantry Rodeo Hatch Breach succeeds');
  checkEqual(rodeoRes.damage, 1100, 'Rodeo deals 1,100 True Damage');
  checkEqual(bulwark.overheated, true, 'Rodeo forces 100% Heat Stall on targeted Vanguard Frame');
});

// -----------------------------------------------------------------------------
// SUITE 4: ALL 5 STAGES, ARCHON-ZERO 3-PHASE RAID BOSS & 35% BLACKBOX INSURANCE
// -----------------------------------------------------------------------------
await runSuite('4. All 5 Stages, Destructible Cover, ARCHON-ZERO 3-Phase Boss & Match Loop', async () => {
  const stageIds = ['tartarus', 'cosmodrome', 'helios', 'aegis', 'zerocore'];
  for (const id of stageIds) {
    const w = buildStage(id);
    checkEqual(w.id, id, `Built stage ${id}`);
    check(w.walls.length >= 10, `${id} has 4-tier walls (${w.walls.length})`);
    check(w.zpcVaults.length >= 1, `${id} has <2.6m ZPC Vaults`);
    check(w.tWattRelays.length >= 1, `${id} has T-Watt relays`);
    check(w.extractionZones.length >= 1, `${id} has Extraction pads`);
    check(w.hazards.length >= 1, `${id} has dynamic biome hazards`);

    // Test destructible wall fracture
    const destructible = w.walls.find((wl) => wl.destructible && wl.tier <= 2);
    check(Boolean(destructible), `${id} contains destructible Tier 1/2 tactical cover`);
    const wallEvents = [];
    const res = w.damageWall(destructible, 5000, 5, wallEvents);
    checkEqual(res.destroyed, true, `Destructible cover shatters in ${id}`);
    check(wallEvents.some((e) => e.type === 'WALL_DESTROYED'), 'WALL_DESTROYED event emitted');

    // Test stage-specific boss spawning
    const ed = new EnemyDirector({ stageId: id, mode: w.mode });
    const boss = ed.spawnBoss(id, w.width * 0.5, w.height * 0.5);
    check(Boolean(boss), `Apex Boss spawned for ${id} (${STAGES[id].bossName})`);
  }

  // Stage biome modifiers check
  checkEqual(buildStage('helios').coolingModifier, 1.25, 'Cryo-Vault Helios grants +25% faster cooling');
  checkEqual(buildStage('aegis').getGravityAt(1400, 1000) <= 1.0, true, 'Orbital Tether Aegis gravity query');

  // ARCHON-ZERO 3-Phase Endgame Raid Boss State Machine
  const archon = new BossUnit('zerocore', 1500, 1200);
  checkEqual(archon.id, 'archon_zero', 'ARCHON-ZERO canonical boss ID');
  checkEqual(archon.maxHp, 46000, 'ARCHON-ZERO 46,000 4-player Raid HP');
  checkEqual(archon.phase, 1, 'ARCHON-ZERO starts in Phase 1 (Aegis Carapace)');

  archon.applyThermalFracture(12);
  check(archon.frontArmorTier <= 3, 'Cryo-pod thermal shock fractures Archon Tier-5 carapace');

  const raidEvents = [];
  archon.takeDamage(18000, 5, 0, true, raidEvents); // Drop below 65% (29,900 HP)
  checkEqual(archon.phase, 2, 'ARCHON-ZERO transitions to Phase 2 (Swarm Singularity) <= 65% HP');

  // Break 2 leg actuators (2 distinct AP4+ leg hits >= 2600 dmg) -> 9.0s kneeling Rodeo Core Pull!
  archon.takeDamage(3500, 5, 0, true, raidEvents);
  archon.takeDamage(3500, 5, 0, true, raidEvents);
  check(archon.kneelingTimer > 0, 'Breaking 2 leg actuators drops ARCHON-ZERO to one knee (9.0s window)');
  const raider = new Operator({ id: 'raid_op', roleId: 'BREACHER', team: 'PLAYER', x: 1500, y: 1200 });
  const pull = archon.pullAuxiliaryCore(raider);
  checkEqual(pull.pulled, true, 'Infantry wrenches Auxiliary Zero-Point Core during kneel window');
  checkEqual(raider.zpcCarried, 1, 'Operator receives pulled Zero-Point Core');

  archon.takeDamage(20000, 5, 0, true, raidEvents); // Drop below 25% HP -> Phase 3
  checkEqual(archon.phase, 3, 'ARCHON-ZERO transitions to Phase 3 (2.5x Exposed Singularity Core) <= 25% HP');

  archon.takeDamage(25000, 5, 0, true, raidEvents); // Finish boss -> 120s Escape Run!
  checkEqual(archon.alive, false, 'ARCHON-ZERO defeated');
  checkEqual(archon.escapeRunTriggered, true, 'Defeating ARCHON-ZERO triggers 120-second Protocol Zero Escape Run');
  check(raidEvents.some((e) => e.type === 'ARCHON_ZERO_DEFEATED'), 'ARCHON_ZERO_DEFEATED event emitted');

  // 3-Phase MatchDirector Lifecycle & 35% Blackbox Scrap Insurance
  const md = new MatchDirector({ paceMode: 'TACTICAL_FAST' });
  const tartarus = buildStage('tartarus');
  const ed = new EnemyDirector({ stageId: 'tartarus', mode: 'PVPVE' });
  const ms = new MechSystem(400);
  const pOp = new Operator({ id: 'p_md', roleId: 'COMMANDER', team: 'PLAYER', x: 600, y: 600, zpcCarried: 3, scrapCarried: 1000 });

  md.startMatch('tartarus', { world: tartarus, paceMode: 'TACTICAL_FAST' });
  checkEqual(md.phase, 1, 'Match starts in Phase 1 (Recon & Orbital Insertion)');
  checkEqual(md.heavyDropLaneGreen, false, 'Heavy drop lane jammed in Phase 1');

  md.update(91, tartarus, [pOp], ed, ms); // Advance past 90s Phase 1
  checkEqual(md.phase, 2, 'Match transitions to Phase 2 (Sector Control & Mechanized Escalation)');
  checkEqual(md.heavyDropLaneGreen, true, 'Heavy Drop Lane turns GREEN in Phase 2');
  checkEqual(tartarus.zpcVaults[0].unsealed, true, 'ZPC Vaults unseal in Phase 2');

  md.update(151, tartarus, [pOp], ed, ms); // Advance past 150s Phase 2
  checkEqual(md.phase, 3, 'Match transitions to Phase 3 (Protocol Zero Collapse)');
  checkEqual(tartarus.extractionZones[0].active, true, 'Extraction pads activate in Phase 3');

  // Move operator onto Extraction Pad and hold for 18s fast extraction
  pOp.x = tartarus.extractionZones[0].x;
  pOp.y = tartarus.extractionZones[0].y;
  for (let i = 0; i < 20; i++) {
    md.update(1.0, tartarus, [pOp], ed, ms);
  }
  checkEqual(md.matchOutcome, 'EXTRACTED', 'Holding extraction pad completes match with EXTRACTED');
  checkEqual(md.lastRewards.zeroPointCores, 3, '100% of carried Zero-Point Cores extracted on victory');
  check(md.lastRewards.salvageScrap >= 1000, '100% of carried Salvage Scrap extracted on victory');
  check(md.lastRewards.srDelta > 0, 'Positive Protocol Trials Ranked SR delta on extraction');

  // Verify 35% Blackbox Scrap Insurance & 0 ZPC on SQUAD_WIPED
  const wipeRewards = md.computeMatchRewards('SQUAD_WIPED', {
    zeroPointCores: 4,
    salvageScrap: 1000,
    aegisCredits: 40,
    kills: 2,
    weeklyEarnedAC: 0,
  });
  checkEqual(wipeRewards.zeroPointCores, 0, 'Physical Zero-Point Cores are lost (0) on SQUAD_WIPED');
  checkEqual(wipeRewards.salvageScrap, 350, 'Exact 35% Blackbox Scrap Insurance (350 of 1,000 SS) retained on SQUAD_WIPED');
  checkEqual(wipeRewards.aegisCredits, 40, 'Uplinked Encrypted Bunker Aegis Credits retained on wipe');
  checkEqual(wipeRewards.blackboxInsuranceApplied, true, 'blackboxInsuranceApplied flag set');
});

// -----------------------------------------------------------------------------
// SUITE 5: PROGRESSION RANKS 1-100, ZERO-SUM BENCH, HANGAR & ZERO-P2W AUDIT
// -----------------------------------------------------------------------------
await runSuite('5. Ranks 1-100, Zero-Sum Attachments, Hangar Crafting & Zero-P2W Warbonds', async () => {
  checkEqual(RANK_TIERS.length, 8, '8 Protocol Trials Ranked Tiers');
  checkEqual(RANK_TIERS[0].name, 'Iron Initiate', 'Tier 1 Iron Initiate (0 SR)');
  checkEqual(RANK_TIERS[7].name, 'Apex Archon', 'Tier 8 Apex Archon (4,000+ SR)');

  const r1 = computeRankStateFromXp(0);
  const rMid = computeRankStateFromXp(140000);
  const r100 = computeRankStateFromXp(6000000);
  checkEqual(r1.rank, 1, '0 XP = Rank 1');
  check(rMid.rank >= 20 && rMid.rank < 100, 'Quadratic XP curve unlocks Rank 20+ Protocol Trials mid-progression');
  checkEqual(r100.rank, 100, 'Cumulative quadratic XP reaches Rank 100 cap + Prestige');
  check(r100.prestige >= 1, 'Surplus XP beyond Rank 100 rolls into Cosmetic Prestige');

  // Isolate ProfileManager with custom in-memory storage
  const mem = new Map();
  const pm = new ProfileManager({
    storageKey: 'test_verify_profile',
    storage: {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    },
    initialProfile: {
      currencies: { salvageScrap: 10000, zeroPointCores: 20, aegisCredits: 1200, warMedals: 150 },
    },
  });

  // Zero-Sum Ballistic Attachments across all 4 slots -> strictly 0% raw DPS inflation!
  checkEqual(ATTACHMENT_BENCH.length, 12, '12 Zero-Sum Attachments across 4 slots');
  for (const att of ATTACHMENT_BENCH) {
    checkEqual(att.purchasableWithRealMoney, false, `Attachment ${att.id} non-purchasable with real money`);
    checkEqual(att.modifiers.damageMultiplier, 1.0, `Attachment ${att.id} 1.0x invariant damage`);
    checkEqual(att.modifiers.rpmMultiplier, 1.0, `Attachment ${att.id} 1.0x invariant RPM`);
    checkEqual(att.modifiers.apDelta, 0, `Attachment ${att.id} +0 invariant AP`);
  }

  pm.equipAttachment('ASSAULT_RIFLE', 'barrel', 'att_subsonic_whisper');
  pm.equipAttachment('ASSAULT_RIFLE', 'optic', 'att_telemetry_smart_link');
  pm.equipAttachment('ASSAULT_RIFLE', 'magazine', 'att_tungsten_sabot');
  pm.equipAttachment('ASSAULT_RIFLE', 'underbarrel', 'att_graphene_heatsink');
  const effStats = pm.getEffectiveWeaponStats(WEAPONS.ASSAULT_RIFLE);
  checkEqual(effStats.dpsInflationPercent, 0, '4 equipped attachments produce 0% DPS inflation');
  checkEqual(effStats.effectiveDps, effStats.baseDps, 'Effective DPS equals stock Rank-1 DPS');
  checkEqual(effStats.activeAttachments.length, 4, 'All 4 attachment slots active');

  // Hangar Module Crafting strictly with Salvage Scrap + Zero-Point Cores (0 AC)
  const acBeforeCraft = pm.profile.currencies.aegisCredits;
  const craftRes = pm.craftHangarModule('BULWARK', 'mod_bulwark_vortex_capacitor');
  checkEqual(craftRes.ok, true, 'Crafted VF-01 Bulwark Vortex Capacitor in Hangar');
  checkEqual(pm.profile.currencies.aegisCredits, acBeforeCraft, 'Hangar crafting consumes 0 Aegis Credits');

  // 350 AC/week Encrypted Bunker scavenge cap enforcement
  const rwd1 = pm.applyMatchRewards({
    outcome: 'EXTRACTED',
    stageId: 'tartarus',
    salvageScrap: 800,
    zeroPointCores: 2,
    aegisCredits: 300,
    warMedals: 15,
    xp: 2500,
    srDelta: 45,
  });
  checkEqual(rwd1.acGranted, 300, 'First 300 scavenged AC granted');
  const rwd2 = pm.applyMatchRewards({
    outcome: 'EXTRACTED',
    stageId: 'helios',
    aegisCredits: 200,
    xp: 1800,
  });
  checkEqual(rwd2.acGranted, 50, 'Weekly 350 AC scavenge cap clamps 200 AC down to remaining 50 AC');
  checkEqual(rwd2.acCappedByWeeklyLimit, true, 'Weekly AC cap flag triggered');
  checkEqual(pm.profile.weeklyEarnedAC, 350, 'Profile weeklyEarnedAC locked at 350');
  checkEqual(pm.profile.battleScars.BULWARK.streak, 2, 'Persistent Hull Battle-Scar survival streak incremented');

  // Non-Expiring Warbonds & StoreManager Zero-P2W Static Audit
  const audit = StoreManager.auditZeroPayToWin();
  checkEqual(audit.compliant, true, 'StoreManager.auditZeroPayToWin() returns compliant: true');
  checkEqual(audit.violations.length, 0, 'Zero P2W or FOMO violations across all Warbonds & Store items');
  checkEqual(WARBONDS.length, 4, '4 Non-Expiring Warbonds (Protocol Initiate + Seasons 1-3)');
  checkEqual(QUARTERMASTER_STORE.some((i) => i.name === 'Obsidian Bastion'), true, 'Obsidian Bastion VF-01 skin in Quartermaster');

  const store = new StoreManager();
  const claimFree = store.claimWarbondNode(pm, 'wb_protocol_initiate', 'pi_p1_ac100');
  checkEqual(claimFree.ok, true, 'Claimed 100 AC node in Free Launch Warbond using earned War Medals');
  checkEqual(claimFree.acRebateGranted, 100, '100 AC granted from free Warbond milestone');

  const unlockS1 = store.unlockWarbond(pm, 'wb_shattered_meridian');
  checkEqual(unlockS1.ok, true, 'Unlocked Season 1 Non-Expiring Warbond (1,000 AC)');
  const claimRebate = store.claimWarbondNode(pm, 'wb_shattered_meridian', 'sm_p1_ac100');
  checkEqual(claimRebate.ok, true, 'Claimed 100 AC built-in rebate node in Season 1 Warbond');
});

// -----------------------------------------------------------------------------
// SUITE 6: HTML ASSET INTEGRITY & FULL CLIENT DOM + 60FPS CANVAS SIMULATION
// -----------------------------------------------------------------------------
await runSuite('6. Client HTML Asset Resolution, Hangar DOM Tabs & 60Hz Canvas Simulation', async () => {
  const htmlPath = path.join(ROOT_DIR, 'game', 'index.html');
  check(fs.existsSync(htmlPath), 'd:\\Game\\game\\index.html exists');
  const htmlText = fs.readFileSync(htmlPath, 'utf-8');

  // Verify every <link>, <img>, and <script> relative reference in game/index.html resolves on disk
  const assetRefs = [...htmlText.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]);
  check(assetRefs.length >= 3, 'Found CSS, SVG logo, and main.js module references in game/index.html');
  for (const rel of assetRefs) {
    const abs = path.resolve(path.dirname(htmlPath), rel);
    check(fs.existsSync(abs), `Referenced client asset exists on disk: ${rel} -> ${abs}`);
  }

  // Boot full IronboundGameClient against Mock DOM + 2D Canvas Context!
  const mockDoc = createMockDomFromHtml(htmlText);
  const client = new IronboundGameClient(mockDoc);

  // Claim a Warbond node and re-render all 5 Hangar tabs (verifies claimedWarbondNodes object/array safety!)
  client.storeManager.claimWarbondNode(client.profileManager, 'wb_protocol_initiate', 'pi_p1_title_initiate');
  client.refreshAllHangarViews();
  check(
    mockDoc.getElementById('warbondDetailBox').innerHTML.includes('CLAIMED'),
    'Warbond UI renders CLAIMED state cleanly without Set iteration errors'
  );

  // Launch playable match in Sector 01: Foundry Tartarus & simulate 60 ticks + renderFrame()
  client.startPlayableMatch('tartarus');
  checkEqual(client.inMatch, true, 'Client entered live playable match');
  checkEqual(client.squad.length, 4, '4-operator player squad deployed');

  // Verify single-tick precision (world elapsedHazardSec must advance by exactly 1.0s over 60 ticks, not 2.0s double-tick!)
  for (let tick = 0; tick < 60; tick++) {
    client.stepSimulation(1 / 60);
  }
  client.renderFrame();
  check(
    Math.abs(client.world.elapsedHazardSec - 1.0) < 0.05,
    `World hazards tick exactly once per 60Hz step (expected ~1.0s, got ${client.world.elapsedHazardSec.toFixed(3)}s)`
  );

  // Test in-match A.E.G.I.S. tactical commands on client
  await client.sendAegisTacticalCommand('Scan sector threats');
  await client.sendAegisTacticalCommand('Request orbital strike on target');
  await client.sendAegisTacticalCommand('Reroute squad shields');
  check(client.rollingCaptions.length <= 3, '3-Row Rolling Captions buffer bounded to <= 3 rows');

  // Smoke-test client launch, 60Hz stepSimulation & renderFrame across remaining 4 stages + Zero Core Raid!
  for (const extraStage of ['cosmodrome', 'helios', 'aegis', 'zerocore']) {
    client.startPlayableMatch(extraStage);
    for (let t = 0; t < 15; t++) {
      client.stepSimulation(1 / 60);
    }
    client.renderFrame();
    checkEqual(client.world.id, extraStage, `Client simulated & rendered ${extraStage} cleanly`);
  }

  client.returnToHangar();
  checkEqual(client.inMatch, false, 'Client returned cleanly to Command Hangar');
});

// -----------------------------------------------------------------------------
// SUITE 7: LIVE 60Hz SERVER, GEMINI LIVE v1beta API & WEBSOCKET MULTIPLAYER SYNC
// -----------------------------------------------------------------------------
await runSuite('7. Live HTTP/REST Server, Gemini Live v1beta Endpoints & WebSocket 60Hz Hub', async () => {
  const srv = await startServer(0, '127.0.0.1');
  try {
    check(srv.port > 0, `Ephemeral server bound on port ${srv.port}`);

    // 1. Static files
    const resHtml = await fetch(`${srv.url}/game/index.html`);
    checkEqual(resHtml.status, 200, 'GET /game/index.html -> 200 OK');
    const htmlBody = await resHtml.text();
    check(htmlBody.includes('IRONBOUND: PROTOCOL ZERO'), 'Served game/index.html contains title');

    const resSvg = await fetch(`${srv.url}/assets/ironbound_logo.svg`);
    checkEqual(resSvg.status, 200, 'GET /assets/ironbound_logo.svg -> 200 OK');
    check(
      String(resSvg.headers.get('content-type')).includes('image/svg+xml'),
      'SVG served with image/svg+xml MIME type'
    );

    // 2. GET /api/health
    const resHealth = await fetch(`${srv.url}/api/health`);
    checkEqual(resHealth.status, 200, 'GET /api/health -> 200 OK');
    const health = await resHealth.json();
    checkEqual(health.ok, true, 'Health ok: true');
    checkEqual(health.tickRate, 60, 'Server tickRate: 60');
    checkEqual(health.steamworksReady, true, 'Server steamworksReady: true');
    checkEqual(health.steamInputActionSets.length, 4, '4 Steam Input VDF Action Sets verified');

    // 3. POST & GET /api/profile persistence + 350 AC/week cap
    const testOpId = `verify_op_${Date.now()}`;
    const resSaveProf = await fetch(`${srv.url}/api/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operatorId: testOpId,
        profile: {
          operatorName: 'ARCHON-TEST',
          rank: 24,
          rankedSR: 2150,
          weeklyEarnedAC: 420, // Server must clamp >350 down to 350!
          currencies: { salvageScrap: 4200, zeroPointCores: 9, aegisCredits: 850, warMedals: 90 },
        },
      }),
    });
    checkEqual(resSaveProf.status, 200, 'POST /api/profile -> 200 OK');
    const savedData = await resSaveProf.json();
    checkEqual(savedData.profile.weeklyEarnedAC, 350, 'Server clamps persisted weeklyEarnedAC to 350 cap');

    const resGetProf = await fetch(`${srv.url}/api/profile?operatorId=${testOpId}`);
    const loadedData = await resGetProf.json();
    checkEqual(loadedData.profile.operatorName, 'ARCHON-TEST', 'GET /api/profile roundtrip matches');
    checkEqual(loadedData.steamAchievements.length, 24, '24 Steamworks launch achievements returned');

    // 4. POST /api/aegis/session & POST /api/aegis/command (all 4 tactical tools)
    const resSession = await fetch(`${srv.url}/api/aegis/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'tactical_ptt', sector: 'tartarus', role: 'COMMANDER' }),
    });
    checkEqual(resSession.status, 200, 'POST /api/aegis/session -> 200 OK');
    const sessionJson = await resSession.json();
    checkEqual(sessionJson.ok, true, 'A.E.G.I.S. session response ok');
    checkEqual(sessionJson.apiVersion, 'v1beta', 'A.E.G.I.S. pins Gemini Live apiVersion: v1beta');
    checkEqual(sessionJson.voice, 'Fola', 'A.E.G.I.S. uses preset voice Fola');

    const commandCases = [
      { prompt: 'Drop orbital strike on painted titan at Alpha-7', expectedTool: 'request_orbital_strike' },
      { prompt: 'Scan sector threats wide sweep', expectedTool: 'scan_sector_threats' },
      { prompt: 'Deploy Bulwark mech frame now', expectedTool: 'deploy_mech_frame' },
      { prompt: 'Reroute squad shields and weakpoint telemetry', expectedTool: 'reroute_squad_telemetry' },
    ];
    for (const tc of commandCases) {
      const rCmd = await fetch(`${srv.url}/api/aegis/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: tc.prompt, operatorId: testOpId }),
      });
      checkEqual(rCmd.status, 200, `POST /api/aegis/command (${tc.expectedTool}) -> 200`);
      const cmdJson = await rCmd.json();
      checkEqual(cmdJson.toolCall?.name, tc.expectedTool, `Voice prompt mapped to ${tc.expectedTool}`);
      check(Array.isArray(cmdJson.rollingCaptions) && cmdJson.rollingCaptions.length === 2, 'Rolling captions returned');
    }

    // 5. Real RFC-6455 WebSocket 2-Client Handshake & 60Hz Room State Relay on /ws
    const connectWsClient = (name, role) =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`${srv.wsUrl}?name=${encodeURIComponent(name)}&role=${role}`);
        const inbox = [];
        const waiters = [];
        ws.addEventListener('message', (ev) => {
          const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf-8'));
          inbox.push(msg);
          for (let i = waiters.length - 1; i >= 0; i--) {
            if (waiters[i].pred(msg)) {
              const w = waiters.splice(i, 1)[0];
              w.resolve(msg);
            }
          }
        });
        ws.addEventListener('error', reject);
        const waitFor = (pred, timeoutMs = 3000) => {
          const found = inbox.find(pred);
          if (found) return Promise.resolve(found);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error('WebSocket message wait timeout')), timeoutMs);
            waiters.push({
              pred,
              resolve: (m) => {
                clearTimeout(timer);
                res(m);
              },
            });
          });
        };
        waitFor((m) => m.type === 'welcome').then((welcome) => resolve({ ws, inbox, waitFor, welcome })).catch(reject);
      });

    const clientA = await connectWsClient('ALPHA-LEAD', 'COMMANDER');
    const clientB = await connectWsClient('BRAVO-BREACH', 'BREACHER');
    checkEqual(clientA.welcome.tickRate, 60, 'WebSocket welcome reports 60Hz tickRate');

    clientA.ws.send(JSON.stringify({ type: 'join', roomId: 'E2E-SECTOR-01', stageId: 'tartarus', operatorName: 'ALPHA-LEAD', roleId: 'COMMANDER' }));
    await clientA.waitFor((m) => m.type === 'room_joined' && m.roomId === 'E2E-SECTOR-01');

    clientB.ws.send(JSON.stringify({ type: 'join', roomId: 'E2E-SECTOR-01', stageId: 'tartarus', operatorName: 'BRAVO-BREACH', roleId: 'BREACHER' }));
    const joinedB = await clientB.waitFor((m) => m.type === 'room_joined' && m.players.length === 2);
    checkEqual(joinedB.players.length, 2, '2 multiplayer squad operators joined E2E-SECTOR-01');

    // Client A sends 60Hz state update & orbital strike -> Client B receives both!
    clientA.ws.send(JSON.stringify({ type: 'state', x: 777, y: 888, angle: 1.25, hp: 95, roleId: 'COMMANDER' }));
    const relayedState = await clientB.waitFor(
      (m) => m.type === 'room_state' && m.players.some((p) => p.operatorName === 'ALPHA-LEAD' && p.x === 777)
    );
    check(Boolean(relayedState), '60Hz room_state snapshot relayed Client A coordinates (777, 888) to Client B');

    clientA.ws.send(JSON.stringify({ type: 'orbital_strike', x: 1240, y: 960 }));
    const relayedStrike = await clientB.waitFor((m) => m.type === 'orbital_strike' && m.x === 1240);
    checkEqual(relayedStrike.y, 960, 'Real-time orbital_strike world event broadcast received by Client B');

    clientA.ws.close();
    clientB.ws.close();
  } finally {
    await srv.stop();
  }
});

// -----------------------------------------------------------------------------
// SUMMARY & EXIT CODE
// -----------------------------------------------------------------------------
const failedSuites = suiteResults.filter((s) => !s.passed);
console.log('================================================================================');
console.log(
  `  VERIFICATION SUMMARY: ${suiteResults.length - failedSuites.length}/${suiteResults.length} Suites Passed | ${totalAssertions} Total Assertions`
);
console.log('================================================================================');

if (failedSuites.length > 0) {
  process.exit(1);
}
