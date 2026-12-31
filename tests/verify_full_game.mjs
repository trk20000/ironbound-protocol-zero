/**
 * IRONBOUND: PROTOCOL ZERO (v2.0 Top-5 Global Tier)
 * Master Automated Unit, Integration & Live Server E2E Verification Suite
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
  TEMP_WEAPONS,
  ANOMALIES,
} from '../game/js/constants.js';
import { computeArmorDamage, BallisticsSystem } from '../game/js/ballistics.js';
import { InputManager } from '../game/js/input.js';
import { TacticalAudioEngine } from '../game/js/audio.js';
import { Operator, ComboSystem, COMBO_CATALOG } from '../game/js/entities.js';
import { VanguardFrame, MechSystem } from '../game/js/mechs.js';
import { SquadAIDirector, EnemyDirector, BossUnit, TacticalNavGrid } from '../game/js/ai.js';
import { STAGES, buildStage } from '../game/js/stages.js';
import { MatchDirector } from '../game/js/match_director.js';
import {
  RANK_TIERS,
  ATTACHMENT_BENCH,
  HANGAR_MODULES,
  MYTHIC_RELICS,
  DAILY_TACTICAL_CONTRACTS,
  ProfileManager,
  computeRankStateFromXp,
  getCumulativeXpForRank,
} from '../game/js/progression.js';
import {
  WARBONDS,
  QUARTERMASTER_STORE,
  VIP_PASS_CATALOG,
  CONTRABAND_REQUISITIONS,
  StoreManager,
} from '../game/js/warbonds.js';
import { IronboundGameClient } from '../game/js/main.js';
import { startServer, verifyHmacReceipt } from '../server/index.mjs';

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
 * Lightweight headless DOM + 2D Canvas mock parsed from real `game/index.html` IDs.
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
        globalCompositeOperation: 'source-over',
      },
      {
        get(target, prop) {
          if (prop in target) return target[prop];
          if (prop === 'measureText') return (txt) => ({ width: String(txt).length * 7 });
          if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
            return () => ({ addColorStop: () => {} });
          }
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
        for (const m of this._innerHTML.matchAll(/id="([^"]+)"/g)) {
          const child = makeElement('button', m[1]);
          elementsById.set(m[1], child);
          children.push(child);
        }
        for (const m of this._innerHTML.matchAll(/class="[^"]*wb-node-btn[^"]*"[^>]*data-node="([^"]+)"/g)) {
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
        (listeners.get(evObj.type) || []).forEach((fn) => fn(evObj));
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
console.log('  IRONBOUND: PROTOCOL ZERO (v2.0) — FULL GAME E2E & UNIT VERIFICATION SUITE');
console.log('================================================================================');

// -----------------------------------------------------------------------------
// SUITE 1: v2.0 CONSTANTS, HYBRID BALLISTICS, 6 TEMP WEAPONS, SPATIAL AUDIO & INPUT
// -----------------------------------------------------------------------------
await runSuite('1. Constants (12 Stages, 6 Temp Weapons, 8 Anomalies), Hybrid Ballistics & Spatial Audio', async () => {
  checkEqual(PALETTE.bg, '#0B0E14', 'Obsidian Steel background token');
  checkEqual(PALETTE.amber, '#F59E0B', 'Hazard Amber primary token');
  checkEqual(PALETTE.cyan, '#06B6D4', 'Tactical Cyan comms token');
  checkEqual(PALETTE.mythic, '#A855F7', 'v2.0 Mythic violet token');
  checkEqual(Object.keys(CVD_PALETTES).length, 4, '4 Colorblind CVD presets');
  checkEqual(SCALE, 10, 'Spatial scale 10px = 1m');
  checkEqual(GAME_CONFIG.tickRate, 60, '60Hz simulation tick rate');
  checkEqual(GAME_CONFIG.hitscanRangePx, 250, '250px (25m) near-field hitscan threshold');
  checkEqual(GAME_CONFIG.ricochetAngleDeg, 62, '62° glancing ricochet threshold');
  checkEqual(GAME_CONFIG.blackboxInsuranceRate, 0.35, '35% base Blackbox Scrap Insurance');
  checkEqual(GAME_CONFIG.vipBlackboxInsuranceRate, 0.50, '50% VIP Blackbox Scrap Insurance');
  checkEqual(GAME_CONFIG.omegaWagerMultiplier, 2.5, '2.5x Protocol Omega Extraction Wager');

  checkEqual(STAGE_LIST.length, 12, '12 Playable Stages across Acts I-III');
  checkEqual(Object.keys(TEMP_WEAPONS).length, 6, '6 Exotic Temporary Contraband Prototype Weapons');
  checkEqual(Object.keys(ANOMALIES).length, 8, '8 Unpredictable Black-Swan Anomalies');

  // Armor Mitigation & >=62° Glancing Ricochet Math
  checkEqual(computeArmorDamage(100, 4, 4, 15, false).damage, 100, 'AP4 vs Tier 4 full penetration');
  checkEqual(computeArmorDamage(100, 2, 4, 20, false).damage, 64, '2-tier deficit = 0.64 multiplier');
  const glancing = computeArmorDamage(135, 5, 4, 65, false);
  checkEqual(glancing.ricochet, true, '65° >= 62° glancing impact on Tier 4 ricochets');
  checkEqual(glancing.damage, 0, 'Ricochet deals 0 structural damage');
  checkEqual(computeArmorDamage(135, 5, 4, 68, true).ricochet, false, 'Top-attack bypasses frontal slope ricochet');

  // Two-Regime Hybrid Ballistics (0-25m Hitscan / >25m Rigid-Body Projectile)
  const ballistics = new BallisticsSystem();
  const nearTarget = { id: 'e_near', team: 'SWARM', x: 160, y: 0, radius: 14, hp: 100, alive: true, frontArmorTier: 2 };
  const nearShot = ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: WEAPONS.ASSAULT_RIFLE }, null, [nearTarget]);
  checkEqual(nearShot.regime, 'HITSCAN', '16m shot resolves as instant HITSCAN');
  check(nearTarget.hp < 100, 'Near hitscan damages target immediately');

  const farTarget = { id: 'e_far', team: 'SWARM', x: 480, y: 0, radius: 16, hp: 200, alive: true, frontArmorTier: 2 };
  const farShot = ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: WEAPONS.DMR_RIFLE }, null, [farTarget]);
  checkEqual(farShot.regime, 'PROJECTILE', '>25m shot transitions to rigid-body PROJECTILE');
  for (let t = 0; t < 30; t++) ballistics.update(1 / 60, null, [farTarget]);
  check(farTarget.hp < 200, 'Far target damaged on projectile impact');

  // Fire ALL 6 Exotic Temporary Contraband Weapons & verify special behaviors!
  const exoticEvents = [];
  const exoticCb = { onExoticEffect: (e) => exoticEvents.push(e) };
  const makeDummy = (id, x, y) => ({ id, team: 'SWARM', x, y, radius: 16, hp: 1000, alive: true, frontArmorTier: 4, statusEffects: {} });

  // 1. XR-99 Singularity (vortex_pull)
  const dSing = [makeDummy('s1', 200, 0), makeDummy('s2', 230, 30)];
  ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: 'XR99_SINGULARITY' }, null, dSing, exoticCb);
  check(ballistics.vortexFields.length >= 1, 'XR-99 Singularity spawns vortex pull field');

  // 2. M-404 Hellbore (thermite_pierce_pool)
  const dHell = [makeDummy('h1', 120, 0), makeDummy('h2', 190, 0)];
  ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: 'M404_HELLBORE' }, null, dHell, exoticCb);
  check(dHell[0].hp < 1000 && dHell[1].hp < 1000, 'M-404 Hellbore pierces multiple lined-up targets');
  check(ballistics.thermitePools.length >= 1, 'M-404 Hellbore leaves burning thermite pool');

  // 3. ARC-7 Tempest (chain_lightning_arc)
  const dArc = [makeDummy('a1', 150, 0), makeDummy('a2', 210, 40), makeDummy('a3', 260, 10)];
  ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: 'ARC7_TEMPEST' }, null, dArc, exoticCb);
  check(ballistics.lightningArcs.length >= 1 && dArc[1].hp < 1000, 'ARC-7 Tempest chains lightning across nearby targets');

  // 4. V-12 Widowmaker (homing_missile)
  const dWidow = [makeDummy('w1', 420, 45)];
  const widowRes = ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: 'V12_WIDOWMAKER' }, null, dWidow, exoticCb);
  check(widowRes.regime === 'PROJECTILE' || widowRes.hit, 'V-12 Widowmaker launches smart-lock homing missile');

  // 5. KV-0 Chrono-Shear (stasis_rail_shatter)
  const dChrono = [makeDummy('c1', 180, 0)];
  ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: 'KV0_CHRONOSHEAR' }, null, dChrono, exoticCb);
  check(
    dChrono[0].statusEffects.stasisTimer > 0 && dChrono[0].armorShatterTiers >= 2,
    'KV-0 Chrono-Shear applies stasis slow & -2 armor shatter'
  );

  // 6. OMEGA-1 Godhammer (micro_orbital_lance)
  const dGod = [makeDummy('g1', 180, 0)];
  ballistics.fire({ ownerId: 'p1', team: 'PLAYER', x: 0, y: 0, angle: 0, weapon: 'OMEGA1_GODHAMMER' }, null, dGod, exoticCb);
  check(ballistics.orbitalLances.length >= 1, 'OMEGA-1 Godhammer paints micro-orbital kinetic lance');

  // Twin-stick Gamepad, Flick-Release Radial Wheel & Spatial Stereo/Occlusion Audio
  const input = new InputManager();
  input.setMockGamepad({ axes: [0.8, 0, 0, -1.0], buttons: { 7: { pressed: true } } });
  const gpAim = input.pollGamepadAimAndFire(100, 100);
  checkEqual(gpAim.aimActive, true, 'Right-stick twin-stick gamepad aim active');
  checkEqual(input.isFiringHeld(), true, 'RT trigger (buttons[7]) drives firingHeld');
  input.simulateKeyDown('KeyG');
  checkEqual(input.isContrabandActionPressed(), true, '[G] Contraband key helper works');
  input.simulateKeyDown('KeyB');
  checkEqual(input.isOmegaWagerPressed(), true, '[B] Protocol Omega Wager key helper works');

  const audio = new TacticalAudioEngine();
  const clearSpatial = audio.playSpatial('playGunshot', 400, 0, 0, 0, false, 'ASSAULT_RIFLE');
  const occludedSpatial = audio.playSpatial('playGunshot', 400, 0, 0, 0, true, 'ASSAULT_RIFLE');
  check(clearSpatial.pan > 0.3, 'Spatial audio pans right for source at +400px X');
  check(occludedSpatial.cutoffHz < clearSpatial.cutoffHz, 'Wall occlusion lowers spatial low-pass cutoffHz');
  audio.playTempWeaponFire('XR99_SINGULARITY');
  audio.playAnomalyAlert();
  audio.playContrabandLoot(true);
});

// -----------------------------------------------------------------------------
// SUITE 2: 4 ROLES, COOLANT PURGE, 8 COMBOS, FULL-LOOT TEMP WEAPONS & A* NAVGRID
// -----------------------------------------------------------------------------
await runSuite('2. Roles, Coolant Purge, 8 Combos, Full-Loot Contraband Drop & Grid A* AI', async () => {
  const world = buildStage('tartarus');
  const breacher = new Operator({ id: 'op_b', roleId: 'BREACHER', team: 'PLAYER', x: 500, y: 500, isPlayer: true });
  const engineer = new Operator({ id: 'op_e', roleId: 'ENGINEER', team: 'PLAYER', x: 530, y: 500 });
  const recon = new Operator({ id: 'op_r', roleId: 'RECON', team: 'PLAYER', x: 500, y: 530 });
  const commander = new Operator({ id: 'op_c', roleId: 'COMMANDER', team: 'PLAYER', x: 530, y: 530 });
  const squad = [breacher, engineer, recon, commander];

  // Active Coolant Purge (90-99%)
  breacher.heat = 95;
  checkEqual(breacher.triggerActiveCoolantPurge().success, true, '95% Coolant Purge succeeds');
  checkEqual(breacher.heat, 40, 'Purge dumps 55% heat');

  // Sub-gadget cycling & ZPC carrier encumbrance
  const sub1 = engineer.selectedSubGadget;
  const sub2 = engineer.cycleSubGadget();
  check(sub2 && sub2 !== sub1, 'Engineer [C] cycles sub-gadget (Sentinel -> Rail-Mortar -> Dome-APS)');

  const fastWalk = breacher.applyMovement(1, 0, true, 1 / 60, world).speed;
  breacher.zpcCarried = 2;
  const encumberedWalk = breacher.applyMovement(1, 0, true, 1 / 60, world).speed;
  check(encumberedWalk < fastWalk, 'Carrying ZPC applies authentic sprint encumbrance penalty');
  breacher.zpcCarried = 0;

  // Full-Loot-on-Death Volatile Temporary Contraband Weapon Stealing!
  const rivalHvt = new Operator({
    id: 'kestrel_hvt',
    roleId: 'BREACHER',
    team: 'KESTREL_1',
    x: 640,
    y: 500,
    hp: 200,
    maxHp: 200,
    armorHp: 0,
    allowDbno: false,
  });
  rivalHvt.equipTempWeapon('ARC7_TEMPEST', 20, 80);
  checkEqual(rivalHvt.useTempWeaponActive, true, 'Rival HVT equips volatile ARC-7 Tempest');
  const killEvents = [];
  rivalHvt.update(1 / 60, world, { events: killEvents });
  const killRes = rivalHvt.takeDamage(900, 5, 0, true);
  checkEqual(rivalHvt.alive, false, 'Rival HVT eliminated');
  check(Boolean(killRes.droppedCrate || rivalHvt.lastDroppedContrabandCrate), 'Eliminated HVT drops LootableContrabandCrate');
  check(world.lootCrates.some((c) => c.weaponId === 'ARC7_TEMPEST'), 'Dropped ARC-7 Tempest crate registered in world.lootCrates');

  // Player walks to dropped crate and steals it with [G] (`pickupNearestCrate`)!
  breacher.x = rivalHvt.x + 10;
  breacher.y = rivalHvt.y;
  const picked = world.pickupNearestCrate(breacher, 55, killEvents);
  check(picked && breacher.tempWeapon?.id === 'ARC7_TEMPEST', 'Player steals enemy volatile Contraband weapon from dropped crate');

  // Cross-Role Combos (Painted Sky, Iron Phalanx)
  breacher.x = 500;
  breacher.y = 500;
  const dummyEnemy = new Operator({ id: 'kestrel_tank', roleId: 'BREACHER', team: 'KESTREL_1', x: 700, y: 500, hp: 3500, maxHp: 3500, allowDbno: false });
  const comboEvents = [];
  const ctx = { squad, enemies: [dummyEnemy], mechs: [], world, events: comboEvents, instant: true };
  recon.useAbility('q', dummyEnemy.x, dummyEnemy.y, ctx);
  recon.update(0.1, world, ctx);
  engineer.useAbility('e', engineer.x + 15, engineer.y, { ...ctx, constructType: 'RAIL_MORTAR' });
  engineer.useAbility('q', breacher.x, breacher.y, ctx);
  breacher.useAbility('q', dummyEnemy.x, dummyEnemy.y, ctx);
  const comboSys = new ComboSystem();
  checkEqual(COMBO_CATALOG.length, 8, '8 Cross-Role Combos registered');
  const t1 = comboSys.checkAndTriggerCombos(squad, [dummyEnemy], [], comboEvents, { elapsedSec: 10 }).map((c) => c.comboId);
  check(t1.includes('PAINTED_SKY') && t1.includes('IRON_PHALANX'), 'Painted Sky & Iron Phalanx combos trigger');

  // Grid A* Pathfinding routes around solid blocking wall!
  const nav = new TacticalNavGrid(40);
  const blockingWall = { id: 'a_star_blocker', x: 500, y: 200, w: 60, h: 400, tier: 4, hp: 99999, destroyed: false, blocksInfantry: true, blocksMechs: true };
  const testWorld = { width: 1200, height: 1000, walls: [blockingWall], zpcVaults: [] };
  const pathPts = nav.findPath(360, 400, 720, 400, false, testWorld);
  check(Array.isArray(pathPts) && pathPts.length >= 2, 'TacticalNavGrid A* computes multi-waypoint path around solid wall');
  const clipsWall = pathPts.some((pt) => pt.x > 502 && pt.x < 558 && pt.y > 202 && pt.y < 598);
  checkEqual(clipsWall, false, 'A* waypoints cleanly route around solid Tier-4 obstacle');
});

// -----------------------------------------------------------------------------
// SUITE 3: VANGUARD FRAMES, HANGAR MODULE INGESTION, <2.6m VAULT & RODEO CORE-STEAL
// -----------------------------------------------------------------------------
await runSuite('3. Vanguard Frames, Hangar Module Ingestion, <2.6m Vault Exclusion & Rodeo Core-Steal', async () => {
  const world = buildStage('tartarus');
  const vault = world.zpcVaults[0];
  const mechSys = new MechSystem(3000);

  checkEqual(mechSys.canDeployFrame('PLAYER', 'BULWARK', 1), false, 'Phase 1 blocks heavy frames');
  checkEqual(mechSys.canDeployFrame('PLAYER', 'GOLIATH', 1), true, 'Phase 1 allows 300 T-Watt Goliath');

  // Deploy Bulwark with crafted Hangar Modules ingested into live combat stats!
  const stockBulwark = new VanguardFrame({ frameType: 'BULWARK', team: 'PLAYER', x: 300, y: 300 });
  const moddedBulwark = mechSys.deployFrame('PLAYER', 'BULWARK', vault.x - 90, vault.centerY, {
    phase: 2,
    hasCommander: true,
    world,
    hangarModules: ['mod_bulwark_vortex_capacitor', 'mod_bulwark_myomer_skirts'],
  });
  check(moddedBulwark !== null, 'Modded VF-01 Bulwark deployed');
  check(
    moddedBulwark.walkSpeedPx < stockBulwark.walkSpeedPx && moddedBulwark.equippedHangarModules.length === 2,
    'Crafted Hangar Modules genuinely modify live VanguardFrame combat stats'
  );

  // <2.6m ZPC Vault Exclusion
  checkEqual(moddedBulwark.canEnterVault(vault), false, '5.4m Bulwark excluded from 2.4m ZPC Vault');
  checkEqual(world.resolveCircleCollision(vault.centerX, vault.centerY, moddedBulwark.radius, true).blockedByVault, true, 'Heavy mech blockedByVault=true');
  checkEqual(world.resolveCircleCollision(vault.centerX, vault.centerY, 12, false).blockedByVault, false, 'Infantry enters ZPC Vault freely');

  // Player Enemy-Mech Rodeo Hatch Breach + Contraband Drop & Goliath Cyber-Hijack!
  const enemyBulwark = new VanguardFrame({ frameType: 'BULWARK', team: 'KESTREL_1', x: 800, y: 800, angle: 0 });
  const playerOp = new Operator({ id: 'p_rodeo', roleId: 'RECON', team: 'PLAYER', x: 772, y: 800 });
  const rodeoEvents = [];
  const rodeoOutcome = mechSys.tryPlayerRodeoOrHijack(playerOp, [enemyBulwark], rodeoEvents, world);
  checkEqual(rodeoOutcome.success, true, 'Player Rodeo Hatch Breach executes via MechSystem.tryPlayerRodeoOrHijack');
  checkEqual(rodeoOutcome.damage, 1100, 'Player Rodeo deals 1,100 True Damage + Heat Stall');
  checkEqual(enemyBulwark.overheated, true, 'Enemy mech forced into 100% Heat Stall');
  check(Boolean(rodeoOutcome.contrabandCrate), 'Critical Rodeo Hatch Breach drops Contraband Prototype Crate');

  const enemyGoliath = new VanguardFrame({ frameType: 'GOLIATH', team: 'KESTREL_1', x: 900, y: 900 });
  playerOp.x = 885;
  playerOp.y = 900;
  const hijackRes = mechSys.tryPlayerRodeoOrHijack(playerOp, [enemyGoliath], rodeoEvents, world);
  checkEqual(hijackRes.action, 'CYBER_HIJACK', 'Player/Recon cyber-hijacks autonomous enemy Goliath crawler');
  checkEqual(enemyGoliath.team, 'PLAYER', 'Hijacked Goliath flips to PLAYER team');
});

// -----------------------------------------------------------------------------
// SUITE 4: ALL 12 DISTINCT STAGES, 2D FOG-OF-WAR, 8 ANOMALIES, OMEGA WAGER & ARCHON-ZERO
// -----------------------------------------------------------------------------
await runSuite('4. All 12 Distinct Stages, 2D LOS Fog-of-War, 8 Anomalies, 2.5x Omega Wager & Bosses', async () => {
  const all12Ids = STAGE_LIST.map((s) => s.id);
  checkEqual(all12Ids.length, 12, '12 Stages in STAGE_LIST');
  const layoutFingerprints = new Set();

  for (const id of all12Ids) {
    const w = buildStage(id);
    checkEqual(w.id, id, `Built stage ${id}`);
    check(w.walls.length >= 10, `${id} has 4-tier walls`);
    check(w.zpcVaults.length >= 1, `${id} has <2.6m ZPC Vaults`);
    check(w.contrabandDropZones.length >= 1, `${id} has Contraband Drop Zones`);
    check(Boolean(w.secretCipherVault), `${id} has Secret Cipher Relic Vault`);

    const fp = `${w.width}x${w.height}:${w.walls.length}:${w.walls.map((wl) => `${wl.x},${wl.y},${wl.w},${wl.h}`).join('|')}`;
    layoutFingerprints.add(fp);

    const ed = new EnemyDirector({ stageId: id, mode: w.mode });
    const boss = ed.spawnBoss(id, w.width * 0.5, w.height * 0.5);
    check(Boolean(boss), `Unique Apex Boss spawned for ${id} (${STAGES[id].bossName})`);
  }
  checkEqual(layoutFingerprints.size, 12, 'All 12 stages have architecturally distinct macro wall layouts (zero copy-paste)');

  // 2D Raycasted Line-of-Sight Fog-of-War & LIDAR Override
  const losWorld = buildStage('meridian_slums');
  const solidWall = losWorld.walls.find((w) => w.blocksVision && !w.destroyed && w.w >= 40 && w.h >= 40);
  check(Boolean(solidWall), 'Found solid blocksVision Tier-4 wall for LOS test');
  const obs = { x: solidWall.x - 45, y: solidWall.y + solidWall.h * 0.5, team: 'PLAYER', alive: true };
  const hiddenX = solidWall.x + solidWall.w + 45;
  const hiddenY = solidWall.y + solidWall.h * 0.5;
  checkEqual(losWorld.isPointVisibleToSquad(hiddenX, hiddenY, [obs], 750), false, '2D LOS Fog-of-War hides occluded point behind solid wall');
  losWorld.triggerLidarSweep(hiddenX, hiddenY, 200, 8.0);
  checkEqual(losWorld.isPointVisibleToSquad(hiddenX, hiddenY, [obs], 750), true, 'A.E.G.I.S. / Recon LIDAR sweep reveals occluded target');
  const rays = losWorld.computeVisibilityRays(obs.x, obs.y, 750, 72);
  checkEqual(rays.length, 72, 'computeVisibilityRays returns 72-ray visibility polygon');

  // Unpredictable Black-Swan Anomalies + Phase 3 Double-or-Nothing 2.5x Omega Wager + VIP 50% Insurance
  const md = new MatchDirector({ paceMode: 'TACTICAL_FAST' });
  const ed = new EnemyDirector({ stageId: 'syndicate_vault', mode: 'PVPVE' });
  const ms = new MechSystem(500);
  const svWorld = buildStage('syndicate_vault');
  const pOp = new Operator({ id: 'p_omega', roleId: 'COMMANDER', team: 'PLAYER', x: 600, y: 600, zpcCarried: 3, scrapCarried: 1000 });

  md.startMatch('syndicate_vault', { world: svWorld, paceMode: 'TACTICAL_FAST' });
  checkEqual(md.scheduledAnomalies.length, 2, 'Match rolls 2 non-repeating Mid-Match Black-Swan Anomalies');

  const anomEvents = [];
  const dropAnom = md.triggerAnomaly('CONTRABAND_DROP', svWorld, [pOp], ed, ms, anomEvents);
  check(Boolean(dropAnom) && svWorld.lootCrates.length >= 1, 'CONTRABAND_DROP anomaly drops lootable prototype crate');
  md.triggerAnomaly('GRAVITY_INVERSION', svWorld, [pOp], ed, ms, anomEvents);
  check(svWorld.gravityModifier <= 0.3, 'GRAVITY_INVERSION anomaly shifts sector to micro-gravity');

  // Advance to Phase 3 and activate Double-or-Nothing Protocol Omega Extraction Wager!
  md.update(91, svWorld, [pOp], ed, ms);
  md.update(151, svWorld, [pOp], ed, ms);
  checkEqual(md.phase, 3, 'Advanced to Phase 3');
  const wagerRes = md.triggerOmegaWager(svWorld, ed, anomEvents);
  checkEqual(wagerRes.ok, true, 'Double-or-Nothing Protocol Omega Extraction Wager armed');
  checkEqual(md.extractionHoldDurationSec, 30, 'Omega Wager sets high-stakes 30s extraction hold');

  const omegaWinRewards = md.computeMatchRewards('EXTRACTED', { zeroPointCores: 3, salvageScrap: 1000, warMedals: 10 }, { isVipPrime: true });
  check(omegaWinRewards.salvageScrap >= 2500, 'Omega Wager multiplies extracted Salvage Scrap by 2.5x');
  check(omegaWinRewards.mythicRelicShards >= 1 && omegaWinRewards.contrabandTokens >= 1, 'Omega Wager awards Mythic Relic Shard & Contraband Token');

  md.omegaWagerActive = false;
  const vipWipe = md.computeMatchRewards('SQUAD_WIPED', { zeroPointCores: 4, salvageScrap: 1000 }, { isVipPrime: true });
  checkEqual(vipWipe.salvageScrap, 500, 'VIP Vanguard Prime upgrades Blackbox Wipe Insurance to 50% (500 of 1,000 SS)');
  checkEqual(vipWipe.zeroPointCores, 0, 'Physical Zero-Point Cores still drop to 0 on wipe');
  checkEqual(vipWipe.vipCombatStatBoost, 0, 'VIP Pass grants strictly 0 combat stat boost');

  // ARCHON-ZERO 3-Phase Raid Boss Verification
  const archon = new BossUnit('zerocore', 1500, 1200);
  const raidEv = [];
  archon.takeDamage(18000, 5, 0, true, raidEv);
  checkEqual(archon.phase, 2, 'ARCHON-ZERO Phase 2 <= 65% HP');
  archon.takeDamage(3500, 5, 0, true, raidEv);
  archon.takeDamage(3500, 5, 0, true, raidEv);
  check(archon.kneelingTimer > 0, 'ARCHON-ZERO 2-leg break triggers 9.0s kneel window');
  archon.takeDamage(35000, 5, 0, true, raidEv);
  checkEqual(archon.escapeRunTriggered, true, 'Defeating ARCHON-ZERO triggers 120s Escape Run');
});

// -----------------------------------------------------------------------------
// SUITE 5: CALIBRATED 1.08M XP, 12 MYTHIC RELICS, CONTRACTS, VIP PASS & 8-PAGE WARBONDS
// -----------------------------------------------------------------------------
await runSuite('5. Calibrated 1.08M XP Curve, Mythic Relics, Daily Contracts, VIP Pass & Warbonds', async () => {
  const cum100 = getCumulativeXpForRank(100);
  check(cum100 >= 1000000 && cum100 <= 1150000, `Rank 1->100 calibrated to ~1.08M XP (got ${cum100})`);
  checkEqual(computeRankStateFromXp(cum100 + 260000).rank, 100, 'Calibrated Rank 100 cap');
  checkEqual(MYTHIC_RELICS.length, 12, '12 Mythic Boss & Anomaly Relics');
  checkEqual(DAILY_TACTICAL_CONTRACTS.length, 6, '6 Rotating Daily Tactical Contracts');
  check(VIP_PASS_CATALOG.some((v) => v.id === 'vip_vanguard_prime'), 'Vanguard Prime VIP Pass in catalog');
  check(CONTRABAND_REQUISITIONS.some((r) => r.id === 'req_contraband_bundle'), 'Black-Market Contraband Requisition bundle');

  const mem = new Map();
  const pm = new ProfileManager({
    storageKey: 'test_v2_profile',
    storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) },
    initialProfile: { currencies: { salvageScrap: 10000, zeroPointCores: 40, aegisCredits: 2200, warMedals: 100 } },
  });

  // VIP Pass purchase, Contraband Locker requisition -> equip -> deploy consume -> extract bank
  const store = new StoreManager();
  const vipRes = store.purchaseVipPass(pm, 'vip_vanguard_prime');
  checkEqual(vipRes.ok, true, 'Purchased Vanguard Prime VIP Pass (1,500 AC)');
  checkEqual(pm.isVipActive(), true, 'Profile VIP active');
  check(pm.profile.contrabandTokens >= 3, 'VIP Pass grants 3 immediate Contraband Tokens');

  const reqRes = pm.requisitionContrabandWeapon('XR99_SINGULARITY');
  checkEqual(reqRes.ok, true, 'Requisitioned 1-sortie XR-99 Singularity into Contraband Locker');
  pm.equipContrabandForSortie(reqRes.entry.instanceId);
  const deployedWeapon = pm.consumeEquippedContrabandOnDeploy();
  checkEqual(deployedWeapon?.weaponId, 'XR99_SINGULARITY', 'Equipped Contraband weapon consumed on sortie deploy');
  checkEqual(pm.profile.contrabandLocker.length, 0, 'Consumed volatile weapon removed from locker until extracted');

  const banked = pm.bankExtractedTempWeapon('OMEGA1_GODHAMMER', 6);
  checkEqual(banked.ok, true, 'Extracted stolen Contraband weapon banked into locker');

  // Daily Tactical Contracts & Mythic Relic Unlock
  const contractRes = pm.evaluateContracts({ coolantPurges: 3, contrabandAcquired: 1, omegaWagerWon: 1 });
  check(contractRes.completedContracts.length >= 3, 'Completed 3 Daily Tactical Contracts from match telemetry');
  const relicRes = pm.unlockMythicRelic(MYTHIC_RELICS[0].id);
  checkEqual(relicRes.ok, true, 'Unlocked Mythic Relic trophy');

  // 8-Page Warbond Pagination & Zero-P2W Audit
  const page8 = StoreManager.getWarbondPage('wb_protocol_initiate', 8);
  checkEqual(page8.page, 8, 'StoreManager.getWarbondPage accesses Page 8 of Protocol Initiate');
  checkEqual(page8.totalPages, 8, 'All 8 pages (700 AC) paginated cleanly');

  const audit = StoreManager.auditZeroPayToWin();
  checkEqual(audit.compliant, true, 'v2.0 auditZeroPayToWin() compliant: true');
  checkEqual(audit.temporaryLootableContrabandEnabled, true, 'Temporary full-loot contraband enabled flag verified');
});

// -----------------------------------------------------------------------------
// SUITE 6: v2.0 CLIENT DOM, 12-STAGE FOG-OF-WAR CANVAS & CVD SYNC SIMULATION
// -----------------------------------------------------------------------------
await runSuite('6. v2.0 Client HTML Assets, 12-Stage Fog-of-War Canvas & CVD Sync Simulation', async () => {
  const htmlPath = path.join(ROOT_DIR, 'game', 'index.html');
  const htmlText = fs.readFileSync(htmlPath, 'utf-8');
  for (const rel of [...htmlText.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1])) {
    check(fs.existsSync(path.resolve(path.dirname(htmlPath), rel)), `Asset exists: ${rel}`);
  }

  const mockDoc = createMockDomFromHtml(htmlText);
  const client = new IronboundGameClient(mockDoc);
  client.renderer.setCvdMode('deuteranopia');
  checkEqual(client.renderer.cvdMode, 'deuteranopia', 'TacticalRenderer syncs CVD_PALETTES dynamically');

  // Verify all 12 stages launch, step 60Hz simulation & render with 2D Fog-of-War without errors!
  for (const st of STAGE_LIST) {
    client.startPlayableMatch(st.id);
    for (let t = 0; t < 10; t++) client.stepSimulation(1 / 60);
    client.renderFrame();
    checkEqual(client.world.id, st.id, `Client simulated & rendered ${st.id} cleanly`);
  }

  client.returnToHangar();
  checkEqual(client.inMatch, false, 'Client returned cleanly to Command Hangar');
});

// -----------------------------------------------------------------------------
// SUITE 7: LIVE v2.0 AUTHORITATIVE SERVER, HMAC RECEIPTS, ANTI-TAMPER & 60Hz WS
// -----------------------------------------------------------------------------
await runSuite('7. Live v2.0 Server: Anti-Tamper Wallet, HMAC Receipts, ISteamMicroTxn & 60Hz WS', async () => {
  const srv = await startServer(0, '127.0.0.1');
  try {
    // 1. v2.0 Health check
    const health = await (await fetch(`${srv.url}/api/health`)).json();
    checkEqual(health.ok, true, 'Health ok: true');
    checkEqual(health.version, '2.0.0', 'Server version 2.0.0');
    checkEqual(health.authoritativeWallet, true, 'Server authoritativeWallet enabled');
    checkEqual(health.stagesSupported, 12, 'Server validates all 12 stages');
    checkEqual(health.steamAchievementsTotal, 36, '36 v2.0 Steam achievements registered');

    const opId = `v2_audit_op_${Date.now()}`;

    // 2. Anti-Tamper Wallet Enforcement: POST /api/profile MUST reject raw client currency inflation!
    const tamperRes = await fetch(`${srv.url}/api/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operatorId: opId,
        profile: {
          operatorName: 'CHEATER-TEST',
          currencies: { salvageScrap: 999999, zeroPointCores: 999, aegisCredits: 99999, warMedals: 999 },
          rankedSR: 9999,
          vipActive: true,
        },
      }),
    });
    checkEqual(tamperRes.status, 403, 'POST /api/profile blocks raw client currency/SR/VIP tampering with 403');
    const tamperJson = await tamperRes.json();
    checkEqual(tamperJson.tamperBlocked, true, 'tamperBlocked: true returned');

    // 3. Authoritative Store Transactions (ISteamMicroTxn Top-Up -> Unlock VIP Pass -> Requisition Contraband)
    const topupRes = await fetch(`${srv.url}/api/store/transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operatorId: opId, action: 'STEAM_MICROTXN_TOPUP', packId: 'pack_2200' }),
    });
    checkEqual(topupRes.status, 200, 'POST /api/store/transaction STEAM_MICROTXN_TOPUP -> 200');
    const topupJson = await topupRes.json();
    checkEqual(verifyHmacReceipt(topupJson.receipt), true, 'Store transaction returns valid HMAC-SHA256 receipt');

    const vipTx = await fetch(`${srv.url}/api/store/transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operatorId: opId, action: 'UNLOCK_VIP_PASS', passId: 'vip_vanguard_prime' }),
    });
    checkEqual(vipTx.status, 200, 'POST /api/store/transaction UNLOCK_VIP_PASS -> 200');
    const vipJson = await vipTx.json();
    checkEqual(vipJson.profile.vipActive, true, 'Authoritative server activates vipActive: true');

    // 4. Authoritative Match Completion + Signed HMAC Receipt + Replay Nonce Guard
    const nonce = `nonce_${Date.now()}`;
    const matchRes = await fetch(`${srv.url}/api/match/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operatorId: opId,
        matchNonce: nonce,
        stageId: 'syndicate_vault',
        outcome: 'EXTRACTED',
        durationSec: 360,
        omegaWagerWon: true,
        stats: { zeroPointCores: 3, salvageScrap: 1000, aegisCredits: 50, warMedals: 10, kills: 8 },
        contrabandExtracted: 'XR99_SINGULARITY',
        remainingShots: 9,
        stolenFromEnemy: true,
      }),
    });
    checkEqual(matchRes.status, 200, 'POST /api/match/complete -> 200 OK');
    const matchJson = await matchRes.json();
    checkEqual(verifyHmacReceipt(matchJson.receipt), true, 'Match completion issues valid HMAC-SHA256 signed receipt');
    check(matchJson.receipt.credited.salvageScrap >= 2500, 'Server applies authoritative 2.5x Omega Wager reward');
    check(matchJson.profile.contrabandLocker.some((c) => c.weaponId === 'XR99_SINGULARITY'), 'Server banks stolen Contraband weapon into authoritative locker');

    const replayRes = await fetch(`${srv.url}/api/match/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operatorId: opId, matchNonce: nonce, stageId: 'syndicate_vault', outcome: 'EXTRACTED', durationSec: 360, stats: {} }),
    });
    checkEqual(replayRes.status, 409, 'Duplicate matchNonce replay rejected with 409');

    // 5. Real 2-Client RFC-6455 WebSocket 60Hz Room Sync + AOI Tagging
    const connectWs = (name, role) =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`${srv.wsUrl}?name=${encodeURIComponent(name)}&role=${role}`);
        const inbox = [];
        const waiters = [];
        ws.addEventListener('message', (ev) => {
          const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf-8'));
          inbox.push(msg);
          for (let i = waiters.length - 1; i >= 0; i--) {
            if (waiters[i].pred(msg)) waiters.splice(i, 1)[0].resolve(msg);
          }
        });
        ws.addEventListener('error', reject);
        const waitFor = (pred, timeoutMs = 3000) => {
          const found = inbox.find(pred);
          if (found) return Promise.resolve(found);
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error('WS timeout')), timeoutMs);
            waiters.push({ pred, resolve: (m) => { clearTimeout(timer); res(m); } });
          });
        };
        waitFor((m) => m.type === 'welcome').then((w) => resolve({ ws, waitFor, welcome: w })).catch(reject);
      });

    const cA = await connectWs('V2-ALPHA', 'COMMANDER');
    const cB = await connectWs('V2-BRAVO', 'RECON');
    cA.ws.send(JSON.stringify({ type: 'join', roomId: 'V2-ROOM', stageId: 'syndicate_vault', operatorName: 'V2-ALPHA', roleId: 'COMMANDER' }));
    await cA.waitFor((m) => m.type === 'room_joined');
    cB.ws.send(JSON.stringify({ type: 'join', roomId: 'V2-ROOM', stageId: 'syndicate_vault', operatorName: 'V2-BRAVO', roleId: 'RECON' }));
    await cB.waitFor((m) => m.type === 'room_joined' && m.players.length === 2);

    cA.ws.send(JSON.stringify({ type: 'state', x: 520, y: 520, hp: 100, roleId: 'COMMANDER' }));
    const synced = await cB.waitFor((m) => m.type === 'room_state' && m.players.some((p) => p.operatorName === 'V2-ALPHA'));
    check(Boolean(synced), '60Hz room_state synced across 2 multiplayer clients');

    cA.ws.close();
    cB.ws.close();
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
  `  v2.0 VERIFICATION SUMMARY: ${suiteResults.length - failedSuites.length}/${suiteResults.length} Suites Passed | ${totalAssertions} Total Assertions`
);
console.log('================================================================================');

if (failedSuites.length > 0) {
  process.exit(1);
}
