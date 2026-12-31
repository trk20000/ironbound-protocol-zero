// IRONBOUND: PROTOCOL ZERO -- Friendly Squad Tactical AI, Kestrel PMC Rivals, Iron Swarm & 5 Apex Bosses
// Implements Chapter 02 GDD Sections 2.1-2.2 & 4.2 (Native ES Module for Browser & Node.js >=20)

import * as Constants from './constants.js';
import { PALETTE, SCALE, GAME_CONFIG, ROLES, WEAPONS } from './constants.js';
import { computeArmorDamage } from './ballistics.js';
import { Operator, createLootableContrabandCrate, resolveTempWeaponSpec } from './entities.js';

const PX_PER_M = Number(SCALE) || 10;

const TEMP_WEAPON_IDS = [
  'XR99_SINGULARITY',
  'M404_HELLBORE',
  'ARC7_TEMPEST',
  'V12_WIDOWMAKER',
  'KV0_CHRONOSHEAR',
  'OMEGA1_GODHAMMER'
];

/**
 * Fast Cached Coarse 40px Grid A* Pathfinding over World Walls & <2.6m Heavy-Mech Vaults
 */
export class TacticalNavGrid {
  constructor(cellSize = 40) {
    this.cellSize = Math.max(16, Number(cellSize) || 40);
    this.cols = 0;
    this.rows = 0;
    this.width = 0;
    this.height = 0;
    this.infantryBlocked = null;
    this.mechBlocked = null;
    this._cachedWorldRef = null;
    this._cachedWallSignature = -1;
  }

  _computeWallSignature(world) {
    if (!world || !Array.isArray(world.walls)) return 0;
    let activeCount = 0;
    for (let i = 0; i < world.walls.length; i++) {
      const w = world.walls[i];
      if (w && !w.destroyed && !(w.destructible && typeof w.hp === 'number' && w.hp <= 0)) {
        activeCount += 1;
      }
    }
    return activeCount * 10007 + world.walls.length;
  }

  ensureBuilt(world) {
    if (!world) return false;
    const wWidth = Number(world.width) || 2400;
    const wHeight = Number(world.height) || 2400;
    const sig = this._computeWallSignature(world);
    if (
      this._cachedWorldRef === world &&
      this._cachedWallSignature === sig &&
      this.width === wWidth &&
      this.height === wHeight &&
      this.infantryBlocked
    ) {
      return true;
    }

    this._cachedWorldRef = world;
    this._cachedWallSignature = sig;
    this.width = wWidth;
    this.height = wHeight;
    this.cols = Math.max(1, Math.ceil(wWidth / this.cellSize));
    this.rows = Math.max(1, Math.ceil(wHeight / this.cellSize));

    const total = this.cols * this.rows;
    this.infantryBlocked = new Uint8Array(total);
    this.mechBlocked = new Uint8Array(total);

    const padInf = 10;
    const padMech = 22;

    if (Array.isArray(world.walls)) {
      for (const wall of world.walls) {
        if (!wall || wall.destroyed || (wall.destructible && typeof wall.hp === 'number' && wall.hp <= 0)) continue;

        if (!wall.overheadOnly && wall.blocksInfantry !== false) {
          this._markRect(this.infantryBlocked, wall.x - padInf, wall.y - padInf, wall.w + padInf * 2, wall.h + padInf * 2);
        }
        if (wall.blocksMechs !== false) {
          this._markRect(this.mechBlocked, wall.x - padMech, wall.y - padMech, wall.w + padMech * 2, wall.h + padMech * 2);
        }
      }
    }

    if (Array.isArray(world.zpcVaults)) {
      for (const v of world.zpcVaults) {
        if (v && Number(v.ceilingMeters ?? 2.4) < 2.6 && typeof v.w === 'number' && typeof v.h === 'number') {
          this._markRect(this.mechBlocked, v.x - padMech, v.y - padMech, v.w + padMech * 2, v.h + padMech * 2);
        }
      }
    }

    return true;
  }

  _markRect(grid, rx, ry, rw, rh) {
    const c0 = Math.max(0, Math.floor(rx / this.cellSize));
    const c1 = Math.min(this.cols - 1, Math.floor((rx + rw) / this.cellSize));
    const r0 = Math.max(0, Math.floor(ry / this.cellSize));
    const r1 = Math.min(this.rows - 1, Math.floor((ry + rh) / this.cellSize));
    for (let r = r0; r <= r1; r++) {
      const rowOffset = r * this.cols;
      for (let c = c0; c <= c1; c++) {
        grid[rowOffset + c] = 1;
      }
    }
  }

  _toCell(x, y) {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cellSize)));
    return { c, r };
  }

  _cellCenter(c, r) {
    return {
      x: (c + 0.5) * this.cellSize,
      y: (r + 0.5) * this.cellSize
    };
  }

  _nearestWalkable(grid, c, r, maxRing = 5) {
    if (grid[r * this.cols + c] === 0) return { c, r };
    for (let ring = 1; ring <= maxRing; ring++) {
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.abs(dr) !== ring && Math.abs(dc) !== ring) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows && grid[nr * this.cols + nc] === 0) {
            return { c: nc, r: nr };
          }
        }
      }
    }
    return null;
  }

  hasGridClearLine(grid, c0, r0, c1, r1) {
    let x0 = c0;
    let y0 = r0;
    const dx = Math.abs(c1 - x0);
    const dy = Math.abs(r1 - y0);
    const sx = x0 < c1 ? 1 : -1;
    const sy = y0 < r1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      if (grid[y0 * this.cols + x0] !== 0) return false;
      if (x0 === c1 && y0 === r1) return true;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  findPath(startX, startY, goalX, goalY, isMech = false, world = null) {
    if (world) this.ensureBuilt(world);
    const grid = isMech ? this.mechBlocked : this.infantryBlocked;
    if (!grid || this.cols === 0 || this.rows === 0) {
      return [{ x: goalX, y: goalY }];
    }

    const rawStart = this._toCell(startX, startY);
    const rawGoal = this._toCell(goalX, goalY);
    const start = this._nearestWalkable(grid, rawStart.c, rawStart.r, 5);
    const goal = this._nearestWalkable(grid, rawGoal.c, rawGoal.r, 5);

    if (!start || !goal) {
      return [{ x: goalX, y: goalY }];
    }
    if (start.c === goal.c && start.r === goal.r) {
      return [{ x: goalX, y: goalY }];
    }

    // Fast shortcut if unobstructed straight grid corridor exists
    if (this.hasGridClearLine(grid, start.c, start.r, goal.c, goal.r)) {
      return [{ x: goalX, y: goalY }];
    }

    const total = this.cols * this.rows;
    const gScore = new Float32Array(total);
    gScore.fill(1e9);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);

    const startIdx = start.r * this.cols + start.c;
    const goalIdx = goal.r * this.cols + goal.c;
    gScore[startIdx] = 0;

    // Binary min-heap on fScore
    const heapNodes = [startIdx];
    const heapF = [this._octile(start.c, start.r, goal.c, goal.r)];

    const popMin = () => {
      const top = heapNodes[0];
      const lastNode = heapNodes.pop();
      const lastF = heapF.pop();
      if (heapNodes.length > 0) {
        heapNodes[0] = lastNode;
        heapF[0] = lastF;
        let i = 0;
        while (true) {
          const l = 2 * i + 1;
          const r = 2 * i + 2;
          let smallest = i;
          if (l < heapNodes.length && heapF[l] < heapF[smallest]) smallest = l;
          if (r < heapNodes.length && heapF[r] < heapF[smallest]) smallest = r;
          if (smallest === i) break;
          [heapNodes[i], heapNodes[smallest]] = [heapNodes[smallest], heapNodes[i]];
          [heapF[i], heapF[smallest]] = [heapF[smallest], heapF[i]];
          i = smallest;
        }
      }
      return top;
    };

    const pushHeap = (node, f) => {
      let i = heapNodes.length;
      heapNodes.push(node);
      heapF.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapNodes[p], heapNodes[i]] = [heapNodes[i], heapNodes[p]];
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
        i = p;
      }
    };

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.4142],
      [1, -1, 1.4142],
      [-1, 1, 1.4142],
      [-1, -1, 1.4142]
    ];

    let found = false;
    let expansions = 0;
    const maxExpansions = Math.min(total, 2600);

    while (heapNodes.length > 0 && expansions < maxExpansions) {
      const current = popMin();
      if (closed[current]) continue;
      closed[current] = 1;
      expansions += 1;

      if (current === goalIdx) {
        found = true;
        break;
      }

      const cc = current % this.cols;
      const cr = (current - cc) / this.cols;
      const baseG = gScore[current];

      for (let d = 0; d < 8; d++) {
        const dc = dirs[d][0];
        const dr = dirs[d][1];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const nIdx = nr * this.cols + nc;
        if (closed[nIdx] || grid[nIdx] !== 0) continue;

        // Prevent diagonal corner-cutting through solid orthogonal corners
        if (dc !== 0 && dr !== 0) {
          if (grid[cr * this.cols + nc] !== 0 || grid[nr * this.cols + cc] !== 0) continue;
        }

        const tentativeG = baseG + dirs[d][2];
        if (tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          parent[nIdx] = current;
          pushHeap(nIdx, tentativeG + this._octile(nc, nr, goal.c, goal.r));
        }
      }
    }

    if (!found) {
      return [{ x: goalX, y: goalY }];
    }

    // Reconstruct raw cell chain
    const cells = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const c = cur % this.cols;
      const r = (cur - c) / this.cols;
      cells.push({ c, r });
      cur = parent[cur];
    }
    cells.reverse();

    if (cells.length <= 1) {
      return [{ x: goalX, y: goalY }];
    }

    // String-pull / smooth redundant intermediate collinear cells
    const smoothed = [];
    let anchor = start;
    let idx = 0;
    while (idx < cells.length) {
      let furthest = idx;
      for (let probe = cells.length - 1; probe > idx; probe--) {
        if (this.hasGridClearLine(grid, anchor.c, anchor.r, cells[probe].c, cells[probe].r)) {
          furthest = probe;
          break;
        }
      }
      const chosen = cells[furthest];
      if (furthest === cells.length - 1 && rawGoal.c === goal.c && rawGoal.r === goal.r) {
        smoothed.push({ x: goalX, y: goalY });
      } else {
        smoothed.push(this._cellCenter(chosen.c, chosen.r));
      }
      anchor = chosen;
      idx = furthest + 1;
    }

    return smoothed;
  }

  _octile(c0, r0, c1, r1) {
    const dx = Math.abs(c1 - c0);
    const dy = Math.abs(r1 - r0);
    return dx + dy + (1.4142 - 2) * Math.min(dx, dy);
  }
}

function distSq(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

function normalizeAngle(angle) {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function angleDiff(a, b) {
  return Math.abs(normalizeAngle(a - b));
}

export const SWARM_ARCHETYPES = {
  SCOUT_HOUND: {
    id: 'SCOUT_HOUND',
    name: 'Iron Swarm Scout Hound',
    hp: 110,
    armorHp: 25,
    frontArmorTier: 1,
    flankArmorTier: 1,
    speedMps: 6.8,
    radiusPx: 10,
    rewardTWatts: 25,
    rewardScrap: 15,
    weapon: {
      id: 'HOUND_ARC_BITE',
      name: 'Arc-Fang Plasma Burst',
      damage: 18,
      ap: 1,
      rpm: 180,
      projectileSpeed: 540,
      rangePx: 190,
      heatPerShot: 0
    }
  },
  BREACH_TROOPER: {
    id: 'BREACH_TROOPER',
    name: 'Iron Swarm Breach Trooper',
    hp: 210,
    armorHp: 85,
    frontArmorTier: 2,
    flankArmorTier: 2,
    speedMps: 4.3,
    radiusPx: 12,
    rewardTWatts: 40,
    rewardScrap: 25,
    weapon: {
      id: 'SWARM_CARBINE',
      name: 'Swarm Pulse Carbine',
      damage: 24,
      ap: 2,
      rpm: 360,
      projectileSpeed: 720,
      rangePx: 480,
      heatPerShot: 0
    }
  },
  RAIL_STALKER: {
    id: 'RAIL_STALKER',
    name: 'Iron Swarm Rail-Stalker',
    hp: 175,
    armorHp: 60,
    frontArmorTier: 2,
    flankArmorTier: 1,
    speedMps: 4.8,
    radiusPx: 12,
    rewardTWatts: 65,
    rewardScrap: 40,
    weapon: {
      id: 'STALKER_COIL_RAIL',
      name: 'Stalker Lance Railgun',
      damage: 72,
      ap: 4,
      rpm: 48,
      projectileSpeed: 1350,
      rangePx: 950,
      heatPerShot: 0
    }
  },
  HEAVY_HULK: {
    id: 'HEAVY_HULK',
    name: 'Iron Swarm Heavy Hulk',
    hp: 950,
    armorHp: 420,
    frontArmorTier: 4,
    flankArmorTier: 3,
    rearArmorTier: 2,
    speedMps: 2.9,
    radiusPx: 20,
    rewardTWatts: 140,
    rewardScrap: 85,
    weapon: {
      id: 'HULK_AUTOCANNON',
      name: 'Dual 25mm Siege Cannon',
      damage: 42,
      ap: 3,
      rpm: 280,
      projectileSpeed: 800,
      rangePx: 620,
      heatPerShot: 0
    }
  }
};

export const BOSS_ARCHETYPES = {
  tartarus: {
    bossType: 'HEPHAESTUS_09',
    name: 'Hephaestus-09 (The Furnace Titan)',
    stageId: 'tartarus',
    hp: 14000,
    armorHp: 3500,
    frontArmorTier: 5,
    flankArmorTier: 4,
    rearArmorTier: 2,
    speedMps: 2.6,
    radiusPx: 38,
    zpcDrop: 2,
    rewardTWatts: 350,
    rewardScrap: 450,
    weapon: {
      id: 'MOLTEN_SLAG_CANNON',
      name: 'Molten Slag Plasma Arc',
      damage: 95,
      ap: 4,
      rpm: 95,
      projectileSpeed: 640,
      rangePx: 680
    }
  },
  cosmodrome: {
    bossType: 'SWARM_VALKYRIE',
    name: 'Iron Swarm "Valkyrie" Airborne Carrier',
    stageId: 'cosmodrome',
    hp: 9500,
    armorHp: 2200,
    frontArmorTier: 4,
    flankArmorTier: 4,
    rearArmorTier: 3,
    airborne: true,
    speedMps: 6.4,
    radiusPx: 34,
    zpcDrop: 2,
    rewardTWatts: 350,
    rewardScrap: 420,
    weapon: {
      id: 'TWIN_25MM_CHIN',
      name: 'Twin 25mm Chin Autocannons',
      damage: 48,
      ap: 3,
      rpm: 300,
      projectileSpeed: 920,
      rangePx: 820
    }
  },
  helios: {
    bossType: 'WENDIGO_STALKER',
    name: 'Sub-Zero Sentinel "Wendigo" Unit',
    stageId: 'helios',
    packCount: 3,
    hp: 3200,
    armorHp: 600,
    frontArmorTier: 3,
    flankArmorTier: 2,
    rearArmorTier: 2,
    cloakedByDefault: true,
    speedMps: 7.6,
    radiusPx: 18,
    zpcDrop: 1,
    rewardTWatts: 160,
    rewardScrap: 180,
    weapon: {
      id: 'CRYO_BLADE_POUNCE',
      name: 'Quantum Cryo-Blade Lance',
      damage: 78,
      ap: 4,
      rpm: 110,
      projectileSpeed: 860,
      rangePx: 360
    }
  },
  meridian_slums: {
    bossType: 'SYNDICATE_EXECUTIONER',
    name: 'Kestrel "Executioner" Black-Market Rig',
    stageId: 'meridian_slums',
    hp: 11500,
    armorHp: 2800,
    frontArmorTier: 4,
    flankArmorTier: 3,
    rearArmorTier: 2,
    speedMps: 4.9,
    radiusPx: 30,
    zpcDrop: 2,
    dropsContrabandWeaponId: 'ARC7_TEMPEST',
    rewardTWatts: 340,
    rewardScrap: 460,
    weapon: {
      id: 'EXECUTIONER_TESLA_CANNON',
      name: 'Overclocked Chain-Tempest Arc Cannon',
      damage: 82,
      ap: 4,
      rpm: 185,
      projectileSpeed: 960,
      rangePx: 680
    }
  },
  aegis: {
    bossType: 'MAGLEV_ZEROTRAIN',
    name: 'Armored Mag-Track Zero-Train Battery',
    stageId: 'aegis',
    carCount: 3,
    hp: 5000,
    armorHp: 1800,
    frontArmorTier: 4,
    flankArmorTier: 4,
    rearArmorTier: 3,
    speedMps: 3.5,
    radiusPx: 32,
    zpcDrop: 1,
    rewardTWatts: 220,
    rewardScrap: 260,
    weapon: {
      id: 'AA_RAIL_TURRET',
      name: 'Corrupted Orbital AA Rail-Turret',
      damage: 110,
      ap: 4,
      rpm: 75,
      projectileSpeed: 1250,
      rangePx: 980
    }
  },
  kestrel_citadel: {
    bossType: 'KESTREL_SKY_SCYTHE',
    name: 'Commander Vane "Sky-Scythe" Gunship',
    stageId: 'kestrel_citadel',
    hp: 13200,
    armorHp: 3000,
    frontArmorTier: 4,
    flankArmorTier: 4,
    rearArmorTier: 3,
    airborne: true,
    speedMps: 6.8,
    radiusPx: 36,
    zpcDrop: 2,
    dropsContrabandWeaponId: 'V12_WIDOWMAKER',
    rewardTWatts: 380,
    rewardScrap: 520,
    weapon: {
      id: 'SKY_SCYTHE_WIDOWMAKER',
      name: 'Twin Widowmaker Homing Missile Pods',
      damage: 94,
      ap: 4,
      rpm: 190,
      projectileSpeed: 880,
      rangePx: 920
    }
  },
  shipyard_void: {
    bossType: 'VOID_LEVIATHAN',
    name: 'Dreadnought Core "LEVIATHAN-07"',
    stageId: 'shipyard_void',
    hp: 15000,
    armorHp: 3800,
    frontArmorTier: 5,
    flankArmorTier: 4,
    rearArmorTier: 3,
    airborne: true,
    speedMps: 3.8,
    radiusPx: 40,
    zpcDrop: 2,
    dropsContrabandWeaponId: 'XR99_SINGULARITY',
    rewardTWatts: 400,
    rewardScrap: 580,
    weapon: {
      id: 'GRAVITIC_SINGULARITY_BEAM',
      name: 'Zero-G Singularity Tractor Cannon',
      damage: 135,
      ap: 5,
      rpm: 85,
      projectileSpeed: 820,
      rangePx: 940
    }
  },
  reactor_abyss: {
    bossType: 'VULCAN_BORE_WYRM',
    name: 'Geothermal Bore-Wyrm "VULCAN-PRIME"',
    stageId: 'reactor_abyss',
    hp: 16500,
    armorHp: 4200,
    frontArmorTier: 5,
    flankArmorTier: 4,
    rearArmorTier: 2,
    speedMps: 3.4,
    radiusPx: 40,
    zpcDrop: 2,
    dropsContrabandWeaponId: 'M404_HELLBORE',
    rewardTWatts: 420,
    rewardScrap: 610,
    weapon: {
      id: 'HELLBORE_MAGMA_LANCE',
      name: 'Hellbore Thermite Magma Jet',
      damage: 108,
      ap: 4,
      rpm: 145,
      projectileSpeed: 760,
      rangePx: 740
    }
  },
  cryo_catacombs: {
    bossType: 'CRYO_ORACLE_WEAVER',
    name: 'Sub-Glacial Quantum Lich "ORACLE-9"',
    stageId: 'cryo_catacombs',
    hp: 14800,
    armorHp: 3400,
    frontArmorTier: 4,
    flankArmorTier: 3,
    rearArmorTier: 2,
    cloakedByDefault: true,
    speedMps: 5.4,
    radiusPx: 32,
    zpcDrop: 2,
    dropsContrabandWeaponId: 'KV0_CHRONOSHEAR',
    rewardTWatts: 410,
    rewardScrap: 600,
    weapon: {
      id: 'CHRONO_STASIS_LANCE',
      name: 'Chrono-Shear Stasis Rail',
      damage: 145,
      ap: 5,
      rpm: 72,
      projectileSpeed: 1500,
      rangePx: 1100
    }
  },
  monolith_spire: {
    bossType: 'SPIRE_SERAPH_X',
    name: 'Orbital Spire Guardian "SERAPH-X"',
    stageId: 'monolith_spire',
    hp: 17500,
    armorHp: 4500,
    frontArmorTier: 5,
    flankArmorTier: 4,
    rearArmorTier: 3,
    airborne: true,
    speedMps: 4.6,
    radiusPx: 38,
    zpcDrop: 3,
    dropsContrabandWeaponId: 'OMEGA1_GODHAMMER',
    rewardTWatts: 450,
    rewardScrap: 680,
    weapon: {
      id: 'SERAPH_ORBITAL_LANCE',
      name: 'Godhammer Orbital Convergence Array',
      damage: 160,
      ap: 5,
      rpm: 75,
      projectileSpeed: 1380,
      rangePx: 1150
    }
  },
  syndicate_vault: {
    bossType: 'TREASURY_AURUM_REX',
    name: 'Syndicate Treasury Warden "AURUM-REX"',
    stageId: 'syndicate_vault',
    hp: 19000,
    armorHp: 5200,
    frontArmorTier: 5,
    flankArmorTier: 5,
    rearArmorTier: 3,
    speedMps: 3.1,
    radiusPx: 42,
    zpcDrop: 3,
    dropsContrabandWeaponId: 'OMEGA1_GODHAMMER',
    rewardTWatts: 500,
    rewardScrap: 850,
    weapon: {
      id: 'AURUM_TUNGSTEN_SIEGE',
      name: 'Twin 40mm Golden Tungsten Cannon',
      damage: 118,
      ap: 5,
      rpm: 155,
      projectileSpeed: 1020,
      rangePx: 880
    }
  },
  zerocore: {
    bossType: 'ARCHON_ZERO',
    name: 'ARCHON-ZERO: The Swarm Sovereign',
    stageId: 'zerocore',
    hp: 46000, // 46,000 Raid HP (4-player) / 85,000 (8-player)
    armorHp: 12000,
    frontArmorTier: 5,
    flankArmorTier: 5,
    rearArmorTier: 4,
    speedMps: 2.2,
    radiusPx: 48,
    zpcDrop: 4,
    rewardTWatts: 600,
    rewardScrap: 1200,
    weapon: {
      id: 'SINGULARITY_CONVERGENCE_BEAM',
      name: 'Rotating Singularity Plasma Cutter',
      damage: 125,
      ap: 5,
      rpm: 140,
      projectileSpeed: 980,
      rangePx: 1050
    }
  }
};

let nextAiSeq = 1;

export class SwarmUnit {
  constructor(archetypeId = 'BREACH_TROOPER', x = 0, y = 0, team = 'SWARM', overrides = {}) {
    const spec = SWARM_ARCHETYPES[archetypeId] || SWARM_ARCHETYPES.BREACH_TROOPER;
    this.id = overrides.id || `swarm_${spec.id.toLowerCase()}_${nextAiSeq++}`;
    this.archetypeId = spec.id;
    this.name = overrides.name || spec.name;
    this.team = team;
    this.isSwarm = true;
    this.isMicroDrone = Boolean(overrides.isMicroDrone);

    this.x = Number(x) || 0;
    this.y = Number(y) || 0;
    this.vx = 0;
    this.vy = 0;
    this.angle = Number(overrides.angle) || 0;
    this.radius = overrides.radiusPx || spec.radiusPx;

    this.maxHp = overrides.hp || spec.hp;
    this.hp = this.maxHp;
    this.maxArmorHp = overrides.armorHp !== undefined ? overrides.armorHp : spec.armorHp;
    this.armorHp = this.maxArmorHp;

    this.frontArmorTier = spec.frontArmorTier;
    this.flankArmorTier = spec.flankArmorTier;
    this.rearArmorTier = spec.rearArmorTier || spec.flankArmorTier;
    this.armorTier = this.frontArmorTier;

    this.speedPx = (overrides.speedMps || spec.speedMps) * PX_PER_M;
    this.weapon = { ...spec.weapon };
    this.fireCooldown = Math.random() * 0.6;
    this.rewardTWatts = spec.rewardTWatts;
    this.rewardScrap = spec.rewardScrap;

    this.alive = true;
    this.downed = false;
    this.statusEffects = {
      empGlitchTimer: 0,
      actuatorLockTimer: 0,
      laserPaintedTimer: 0,
      painted: 0,
      ambushExposedTimer: 0,
      thermalFracturedTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      cryoFrost: 0
    };
  }

  get painted() {
    return Boolean(this.statusEffects?.laserPaintedTimer > 0);
  }

  takeDamage(rawDmg, weaponAP = 2, hitAngleRad = undefined, isTopAttack = false, extraImpactDeg = undefined) {
    if (!this.alive || rawDmg <= 0) {
      return { damage: 0, ricochet: false, penetrated: false, killed: false };
    }

    let isFrontal = true;
    let isRear = false;
    let impactDeg = 0;

    if (!isTopAttack && typeof hitAngleRad === 'number') {
      const diffIncoming = angleDiff(hitAngleRad + Math.PI, this.angle);
      const offDeg = (diffIncoming * 180) / Math.PI;
      isFrontal = offDeg <= 65;
      isRear = offDeg >= 125;
      impactDeg = typeof extraImpactDeg === 'number' ? extraImpactDeg : (isFrontal ? offDeg : 0);
    } else if (typeof extraImpactDeg === 'number') {
      impactDeg = extraImpactDeg;
    }

    let incoming = rawDmg;
    if (this.statusEffects.laserPaintedTimer > 0) incoming *= isTopAttack ? 1.65 : 1.15;
    if (this.statusEffects.ambushExposedTimer > 0) incoming *= 1.35;
    if (isRear && this.archetypeId === 'HEAVY_HULK') incoming *= 2.0; // Glowing rear radiator on Heavy Hulks!

    let tier = this.armorHp > 0 ? (isFrontal ? this.frontArmorTier : (isRear ? this.rearArmorTier : this.flankArmorTier)) : 1;
    if (this.statusEffects.thermalFracturedTimer > 0) tier = Math.max(1, tier - 2);

    let mitigated = incoming;
    let ricochet = false;
    if (typeof computeArmorDamage === 'function') {
      const res = computeArmorDamage(incoming, weaponAP, tier, impactDeg, isTopAttack);
      if (res && typeof res === 'object') {
        mitigated = Number(res.damage) || 0;
        ricochet = Boolean(res.ricochet);
      } else if (typeof res === 'number') {
        mitigated = res;
      }
    }

    if (ricochet || mitigated <= 0) {
      return { damage: 0, ricochet: true, penetrated: false, killed: false };
    }

    if (this.armorHp > 0) {
      const used = Math.min(this.armorHp, mitigated * 0.7);
      this.armorHp -= used;
      this.hp -= mitigated - used;
    } else {
      this.hp -= mitigated;
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
    }
    return { damage: Math.round(mitigated * 100) / 100, ricochet: false, penetrated: true, killed: !this.alive };
  }
}

export class BossUnit {
  constructor(stageId = 'tartarus', x = 0, y = 0, options = {}) {
    const spec = BOSS_ARCHETYPES[stageId] || BOSS_ARCHETYPES.tartarus;
    this.id = options.id || (spec.bossType === 'ARCHON_ZERO' ? 'archon_zero' : `boss_${spec.bossType.toLowerCase()}_${nextAiSeq++}`);
    this.bossId = spec.bossType === 'ARCHON_ZERO' ? 'archon_zero' : spec.bossType.toLowerCase();
    this.bossType = spec.bossType;
    this.stageId = spec.stageId;
    this.name = options.name || spec.name;
    this.team = options.team || 'SWARM';
    this.isBoss = true;

    this.x = Number(x) || 0;
    this.y = Number(y) || 0;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.radius = spec.radiusPx;

    const raidScale = this.bossType === 'ARCHON_ZERO' && options.eightPlayerRaid ? 85000 / 46000 : 1.0;
    this.maxHp = Math.round(spec.hp * raidScale);
    this.hp = this.maxHp;
    this.maxArmorHp = Math.round(spec.armorHp * raidScale);
    this.armorHp = this.maxArmorHp;

    this.baseFrontArmorTier = spec.frontArmorTier;
    this.frontArmorTier = spec.frontArmorTier;
    this.flankArmorTier = spec.flankArmorTier;
    this.rearArmorTier = spec.rearArmorTier;
    this.armorTier = this.frontArmorTier;

    this.speedPx = spec.speedMps * PX_PER_M;
    this.airborne = Boolean(spec.airborne);
    this.cloaked = Boolean(spec.cloakedByDefault);
    this.cryoDoused = false;

    this.weapon = { ...spec.weapon };
    this.fireCooldown = 0;
    this.specialCooldown = 5.0;
    this.zpcDrop = spec.zpcDrop;
    this.dropsContrabandWeaponId = spec.dropsContrabandWeaponId || null;
    this.rewardTWatts = spec.rewardTWatts;
    this.rewardScrap = spec.rewardScrap;

    // ARCHON-ZERO 3-Phase Raid Sovereign State Machine
    this.phase = 1; // Phase 1 (100-65%), Phase 2 (65-25%), Phase 3 (25-0% + 120s Escape Run!)
    this.carapacePlatesRemaining = this.bossType === 'ARCHON_ZERO' ? 6 : 2;
    this.legActuatorsBroken = 0;
    this.kneelingTimer = 0; // 9.0s Rodeo Core Pull window in Phase 2!
    this.auxiliaryCoresPulled = 0;
    this.escapeRunTriggered = false;

    // Mag-Lev Zero-Train rail track state
    this.carIndex = options.carIndex || 0;
    this.railDirection = 1;

    this.alive = true;
    this.downed = false;
    this.statusEffects = {
      empGlitchTimer: 0,
      actuatorLockTimer: 0,
      laserPaintedTimer: 0,
      ambushExposedTimer: 0,
      thermalFracturedTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      cryoFrost: 0
    };
  }

  get painted() {
    return Boolean(this.statusEffects?.laserPaintedTimer > 0);
  }

  get bossPhase() {
    return this.phase;
  }

  applyThermalFracture(durationSec = 12.0) {
    this.cryoDoused = true;
    this.statusEffects.thermalFracturedTimer = Math.max(this.statusEffects.thermalFracturedTimer, durationSec);
    // Hephaestus-09 Tier-5 -> Tier-2 fracture; Archon-Zero Tier-5 -> Tier-3 breakable carapace!
    this.frontArmorTier = this.bossType === 'HEPHAESTUS_09' ? 2 : Math.max(2, this.baseFrontArmorTier - 2);
    this.armorTier = this.frontArmorTier;
  }

  pullAuxiliaryCore(operator = null) {
    if (this.bossType !== 'ARCHON_ZERO' || this.phase !== 2 || this.kneelingTimer <= 0 || this.auxiliaryCoresPulled >= 3) {
      return { pulled: false };
    }
    this.auxiliaryCoresPulled += 1;
    const coreDmg = 3500;
    this.hp = Math.max(1, this.hp - coreDmg);
    if (operator) {
      operator.zpcCarried = (operator.zpcCarried || 0) + 1;
    }
    this._checkPhaseTransitions();
    return { pulled: true, coresRemaining: 3 - this.auxiliaryCoresPulled, damage: coreDmg };
  }

  _checkPhaseTransitions(events = null) {
    if (this.bossType !== 'ARCHON_ZERO') return;
    const hpRatio = this.hp / this.maxHp;
    if (this.phase === 1 && hpRatio <= 0.65) {
      this.phase = 2; // Phase 2: Swarm Singularity & 6-Leg Ambulatory Rodeo Core Pull
      this.frontArmorTier = 4;
      if (Array.isArray(events)) {
        events.push({ type: 'ARCHON_PHASE_CHANGE', bossId: this.id, phase: 2, title: 'SWARM SINGULARITY' });
      }
    }
    if (this.phase <= 2 && hpRatio <= 0.25) {
      this.phase = 3; // Phase 3: Permanently Exposed Red-Giant Singularity Core (2.5x Weak-Point!)
      this.frontArmorTier = 2;
      this.flankArmorTier = 2;
      if (Array.isArray(events)) {
        events.push({ type: 'ARCHON_PHASE_CHANGE', bossId: this.id, phase: 3, title: 'SINGULARITY CORE EXPOSED' });
      }
    }
  }

  takeDamage(rawDmg, weaponAP = 2, hitAngleRad = undefined, isTopAttack = false, extraArg = null) {
    const events = Array.isArray(extraArg) ? extraArg : null;
    const impactDeg = typeof extraArg === 'number' ? extraArg : 0;
    if (!this.alive || rawDmg <= 0) {
      return { damage: 0, ricochet: false, penetrated: false, killed: false };
    }

    // Wendigo cloak strips on EMP, laser-paint, top-attack, or high-AP burst
    if (this.cloaked && (isTopAttack || weaponAP >= 4 || this.statusEffects.empGlitchTimer > 0)) {
      this.cloaked = false;
    }

    let activeTier = this.statusEffects.thermalFracturedTimer > 0
      ? Math.max(2, this.baseFrontArmorTier - 2)
      : this.frontArmorTier;

    let incoming = rawDmg;
    if (this.statusEffects.laserPaintedTimer > 0) incoming *= isTopAttack ? 1.65 : 1.15;

    // Archon-Zero Phase 3 permanently exposed Red-Giant Singularity Core (2.5x weak-point multiplier!)
    if (this.bossType === 'ARCHON_ZERO' && this.phase === 3) {
      incoming *= 2.5;
      activeTier = 2;
    } else if (this.bossType === 'ARCHON_ZERO' && this.kneelingTimer > 0) {
      incoming *= 1.8;
      activeTier = 2;
    }

    let mitigated = incoming;
    let ricochet = false;
    if (typeof computeArmorDamage === 'function') {
      const res = computeArmorDamage(incoming, weaponAP, activeTier, impactDeg, isTopAttack);
      if (res && typeof res === 'object') {
        mitigated = Number(res.damage) || 0;
        ricochet = Boolean(res.ricochet);
      } else if (typeof res === 'number') {
        mitigated = res;
      }
    }

    if (ricochet || mitigated <= 0) {
      return { damage: 0, ricochet: true, penetrated: false, killed: false };
    }

    // Archon-Zero Phase 2 Leg Actuator breaks -> 9.0s kneeling Rodeo Core Pull window!
    if (this.bossType === 'ARCHON_ZERO' && this.phase === 2 && this.kneelingTimer <= 0 && weaponAP >= 4) {
      this._legDamageAccum = (this._legDamageAccum || 0) + mitigated;
      if (this._legDamageAccum >= 2600) {
        this._legDamageAccum = 0;
        this.legActuatorsBroken += 1;
        if (this.legActuatorsBroken >= 2) {
          this.kneelingTimer = 9.0;
          this.legActuatorsBroken = 0;
        }
      }
    }

    // Track outer carapace/ablative plating degradation in parallel while applying exact GDD HP pool damage
    if (this.armorHp > 0) {
      this.armorHp = Math.max(0, this.armorHp - mitigated * 0.5);
      if (this.armorHp === 0 && this.frontArmorTier > 3) {
        this.frontArmorTier = Math.max(3, this.frontArmorTier - 1);
        this.armorTier = this.frontArmorTier;
      }
    }
    this.hp -= mitigated;

    this._checkPhaseTransitions(events);

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      if (this.bossType === 'ARCHON_ZERO') {
        this.escapeRunTriggered = true; // Triggers 120-Second Protocol Zero Escape Run!
        if (Array.isArray(events)) {
          events.push({ type: 'ARCHON_ZERO_DEFEATED', zpcDropped: this.zpcDrop, durationSec: 120 });
          events.push({ type: 'ARCHON_DEFEATED_ESCAPE_RUN', durationSec: 120 });
        }
      }
    }

    return {
      damage: Math.round(mitigated * 100) / 100,
      ricochet: false,
      penetrated: true,
      killed: !this.alive,
      phase: this.phase
    };
  }
}

export class SquadAIDirector {
  constructor(options = {}) {
    this.commandMode = options.commandMode || 'FOLLOW'; // 'FOLLOW' | 'HOLD' | 'ASSAULT' | 'FOCUS_TARGET'
    this.holdPosition = null;
    this.focusTargetId = null;
    this.focusPoint = null;
    this.squadmates = Array.isArray(options.squadmates) ? options.squadmates : [];
    this.navGrid = options.navGrid || new TacticalNavGrid(40);
    this._pathCache = new Map();
  }

  spawnSquadForPlayer(playerOperator, spawnX = null, spawnY = null) {
    const px = spawnX ?? (playerOperator?.x || 300);
    const py = spawnY ?? (playerOperator?.y || 300);
    const playerRole = String(playerOperator?.roleId || 'COMMANDER').toUpperCase();
    const team = playerOperator?.team || 'PLAYER';

    const allRoles = ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER'];
    const aiRoles = allRoles.filter((r) => r !== playerRole);
    const callsigns = {
      BREACHER: 'Titan-2 (Breacher)',
      ENGINEER: 'Forge-3 (Engineer)',
      RECON: 'Ghost-4 (Recon-EW)',
      COMMANDER: 'Lead-1 (Overwatch)'
    };
    const offsets = [
      { dx: -36, dy: -28 },
      { dx: 36, dy: -28 },
      { dx: 0, dy: 40 }
    ];

    this.squadmates = aiRoles.map((roleId, i) => {
      return new Operator({
        id: `ally_${roleId.toLowerCase()}`,
        name: callsigns[roleId] || roleId,
        team,
        roleId,
        isPlayer: false,
        x: px + offsets[i].dx,
        y: py + offsets[i].dy
      });
    });

    return this.squadmates;
  }

  setCommand(mode, targetOrPos = null) {
    const upper = String(mode || 'FOLLOW').toUpperCase();
    if (['FOLLOW', 'HOLD', 'ASSAULT', 'FOCUS_TARGET'].includes(upper)) {
      this.commandMode = upper;
    }
    if (this.commandMode === 'HOLD' && targetOrPos) {
      this.holdPosition = { x: Number(targetOrPos.x) || 0, y: Number(targetOrPos.y) || 0 };
    } else if (this.commandMode === 'FOCUS_TARGET' && targetOrPos) {
      if (targetOrPos.id) {
        this.focusTargetId = targetOrPos.id;
      }
      if (typeof targetOrPos.x === 'number' && typeof targetOrPos.y === 'number') {
        this.focusPoint = { x: targetOrPos.x, y: targetOrPos.y };
      }
    }
    return this.commandMode;
  }

  update(dt, arg2 = {}, arg3, arg4, arg5, arg6, arg7, arg8) {
    // Support both context-object signature and positional arguments
    let ctx = {};
    if (arg2 && typeof arg2 === 'object' && ('player' in arg2 || 'squad' in arg2 || 'enemies' in arg2)) {
      ctx = arg2;
    } else {
      ctx = {
        world: arg2,
        player: arg3,
        squad: arg4,
        enemies: arg5,
        mechs: arg6,
        ballistics: arg7,
        events: arg8
      };
    }

    const world = ctx.world || null;
    const player = ctx.player || null;
    const allSquad = ctx.squad || (player ? [player, ...this.squadmates] : this.squadmates);
    const aiMembers = allSquad.filter((op) => op && !op.isPlayer);
    const enemies = (ctx.enemies || []).filter((e) => e && e.alive && (!player || e.team !== player.team));
    const friendlyMechs = (ctx.mechs || []).filter((m) => m && m.alive && (!player || m.team === player.team));
    const ballistics = ctx.ballistics || null;
    const events = ctx.events || [];
    const callbacks = ctx.callbacks || {};

    if (this.commandMode === 'HOLD' && !this.holdPosition && player) {
      this.holdPosition = { x: player.x, y: player.y };
    }

    // Identify downed squadmate needing immediate revival
    const downedTeammate = allSquad.find((op) => op && op.alive && op.downed);
    let designatedMedEvac = null;
    if (downedTeammate) {
      // Prefer ENGINEER (2.1s revive) or nearest living AI squadmate
      designatedMedEvac =
        aiMembers.find((op) => op.alive && !op.downed && !op.inMechId && op.roleId === 'ENGINEER') ||
        aiMembers.find((op) => op.alive && !op.downed && !op.inMechId);
    }

    const formationOffsets = [
      { angleOffset: 2.35, dist: 52 },
      { angleOffset: -2.35, dist: 52 },
      { angleOffset: Math.PI, dist: 64 }
    ];

    aiMembers.forEach((bot, idx) => {
      if (!bot.alive) return;

      // Update operator timers, heat, reloads & owned deployables
      bot.update(dt, world, { squad: allSquad, enemies, mechs: friendlyMechs, ballistics, events });

      if (bot.downed || bot.inMechId) return;

      // Precision 90-99% Active Coolant Purge skill execution
      if (!bot.overheated && bot.heat >= 90 && bot.heat <= 99) {
        bot.triggerActiveCoolantPurge();
      }

      // Auto-plate when out of immediate fire and armor depleted
      if (bot.armorHp <= bot.maxArmorHp * 0.4 && bot.armorCells > 0 && bot.outOfCombatTimer > 2.2) {
        bot.swapArmorPlate();
      }

      // Priority 1: Revive downed teammate!
      if (downedTeammate && designatedMedEvac && designatedMedEvac.id === bot.id) {
        const d = Math.hypot(downedTeammate.x - bot.x, downedTeammate.y - bot.y);
        if (d > 28) {
          const a = Math.atan2(downedTeammate.y - bot.y, downedTeammate.x - bot.x);
          bot.angle = a;
          bot.applyMovement(Math.cos(a), Math.sin(a), true, dt, world);
        } else {
          const reviveNeeded = bot.roleId === 'ENGINEER' ? 2.1 : 3.5;
          downedTeammate.reviveProgress = (downedTeammate.reviveProgress || 0) + dt;
          if (downedTeammate.reviveProgress >= reviveNeeded) {
            downedTeammate.revive(bot.roleId, false);
          }
        }
        return;
      }

      // Acquire priority hostile target
      const target = this._pickTarget(bot, enemies);

      // Role-specific tactical gadget & cross-role combo execution
      this._runRoleSynergyAI(bot, target, allSquad, enemies, friendlyMechs, world, events);

      // Tactical Movement & Spacing based on commandMode
      const anchor = this.commandMode === 'HOLD' && this.holdPosition
        ? this.holdPosition
        : (player && player.alive ? player : bot);
      const leaderAngle = player ? player.angle : 0;
      const form = formationOffsets[idx % formationOffsets.length];

      let goalX = anchor.x + Math.cos(leaderAngle + form.angleOffset) * form.dist;
      let goalY = anchor.y + Math.sin(leaderAngle + form.angleOffset) * form.dist;

      // Breacher steps forward between threats and squad when shielding
      if (bot.roleId === 'BREACHER' && target && player && player.alive) {
        const threatAngle = Math.atan2(target.y - player.y, target.x - player.x);
        goalX = player.x + Math.cos(threatAngle) * 44;
        goalY = player.y + Math.sin(threatAngle) * 44;
      } else if ((this.commandMode === 'ASSAULT' || this.commandMode === 'FOCUS_TARGET') && target) {
        const idealRange = bot.roleId === 'RECON' ? 260 : (bot.roleId === 'BREACHER' ? 115 : 190);
        const angleFromTarget = Math.atan2(bot.y - target.y, bot.x - target.x) + (idx - 1) * 0.35;
        goalX = target.x + Math.cos(angleFromTarget) * idealRange;
        goalY = target.y + Math.sin(angleFromTarget) * idealRange;
      }

      // Separation force from fellow squadmates to maintain clean tactical spacing
      let sepX = 0;
      let sepY = 0;
      for (const mate of allSquad) {
        if (!mate || mate.id === bot.id || !mate.alive) continue;
        const dx = bot.x - mate.x;
        const dy = bot.y - mate.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0 && d2 < 34 * 34) {
          const d = Math.sqrt(d2);
          sepX += (dx / d) * 1.2;
          sepY += (dy / d) * 1.2;
        }
      }

      const toGoalX = goalX - bot.x;
      const toGoalY = goalY - bot.y;
      const distToGoal = Math.hypot(toGoalX, toGoalY);

      if (distToGoal > 14 || Math.hypot(sepX, sepY) > 0.2) {
        let steerX = toGoalX;
        let steerY = toGoalY;
        if (world && distToGoal > 45 && !this._hasLineOfFire(bot.x, bot.y, goalX, goalY, world)) {
          const wp = this._getNextWaypoint(bot, goalX, goalY, dt, world);
          steerX = wp.x - bot.x;
          steerY = wp.y - bot.y;
        }
        const steerLen = Math.hypot(steerX, steerY) || 1;
        const mx = (distToGoal > 14 ? steerX / steerLen : 0) + sepX;
        const my = (distToGoal > 14 ? steerY / steerLen : 0) + sepY;
        const shouldSprint = distToGoal > 95 && !bot.statusEffects.shieldActive;
        bot.applyMovement(mx, my, shouldSprint, dt, world);
      } else {
        bot.applyMovement(0, 0, false, dt, world);
      }

      // Aim & Fire Hybrid Ballistics at target
      if (target) {
        const dToTarget = Math.hypot(target.x - bot.x, target.y - bot.y);
        bot.angle = Math.atan2(target.y - bot.y, target.x - bot.x);
        const maxRange = (bot.weapon.rangePx || 550) * 1.05;
        if (dToTarget <= maxRange && this._hasLineOfFire(bot.x, bot.y, target.x, target.y, world)) {
          bot.tryFire(ballistics, world, enemies, callbacks);
        }
      } else if (distToGoal > 18) {
        bot.angle = Math.atan2(toGoalY, toGoalX);
      }
    });
  }

  _pickTarget(bot, enemies) {
    if (!enemies.length) return null;
    if (this.commandMode === 'FOCUS_TARGET' && this.focusTargetId) {
      const focused = enemies.find((e) => e.id === this.focusTargetId && e.alive);
      if (focused) return focused;
    }

    let best = null;
    let bestScore = -Infinity;
    for (const e of enemies) {
      if (!e || !e.alive || (e.cloaked && bot.roleId !== 'RECON')) continue;
      const d = Math.hypot(e.x - bot.x, e.y - bot.y);
      if (d > 850) continue;
      let score = 1000 - d;
      if (e.statusEffects?.laserPaintedTimer > 0) score += 260;
      if (e.isBoss || e.frameType) score += 200;
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  _hasLineOfFire(x1, y1, x2, y2, world) {
    if (!world || typeof world.raycast !== 'function') return true;
    const hit = world.raycast(x1, y1, x2, y2);
    return !hit || !hit.hit;
  }

  _getNextWaypoint(unit, goalX, goalY, dt, world) {
    let entry = this._pathCache.get(unit.id);
    if (!entry || entry.ttl <= 0 || distSq(entry.goalX, entry.goalY, goalX, goalY) > 55 * 55) {
      const path = this.navGrid.findPath(unit.x, unit.y, goalX, goalY, false, world);
      entry = { path, idx: 0, goalX, goalY, ttl: 0.45 };
      this._pathCache.set(unit.id, entry);
    } else {
      entry.ttl -= dt;
    }
    while (entry.idx < entry.path.length - 1) {
      const wp = entry.path[entry.idx];
      if (distSq(unit.x, unit.y, wp.x, wp.y) <= 26 * 26) {
        entry.idx += 1;
      } else {
        break;
      }
    }
    return entry.path[entry.idx] || { x: goalX, y: goalY };
  }

  _runRoleSynergyAI(bot, target, allSquad, enemies, friendlyMechs, world, events) {
    const ctx = { squad: allSquad, enemies, mechs: friendlyMechs, world, events };

    if (bot.roleId === 'RECON') {
      // Laser-paint priority bosses/mechs/heavy targets for Painted Sky combos!
      const highValue = enemies.find((e) => e.isBoss || e.frameType || e.archetypeId === 'HEAVY_HULK') || target;
      if (highValue && bot.abilityCooldowns.q <= 0 && !highValue.statusEffects?.laserPaintedTimer) {
        bot.useAbility('q', highValue.x, highValue.y, ctx);
      }
      // ECM Spoofer under heavy suppression or reviving
      if (bot.abilityCooldowns.e <= 0 && (bot.hp < 65 || allSquad.some((a) => a.downed))) {
        bot.useAbility('e', bot.x, bot.y, ctx);
      }
      // Blackout EMP against 3+ nearby enemies or enemy mech/cloaked Wendigo
      const nearbyHostiles = enemies.filter((e) => distSq(bot.x, bot.y, e.x, e.y) <= (45 * PX_PER_M) ** 2);
      if (bot.abilityCooldowns.ultimate <= 0 && (nearbyHostiles.length >= 4 || nearbyHostiles.some((e) => e.cloaked || e.frameType))) {
        bot.useAbility('ultimate', bot.x, bot.y, ctx);
      }
    } else if (bot.roleId === 'ENGINEER') {
      // Automatic Spark Weld Drone on damaged friendly mech or injured teammate
      const hurtMech = friendlyMechs.find((m) => m.hp < m.maxHp * 0.85);
      const hurtAlly = allSquad.find((a) => a.alive && (a.armorHp < a.maxArmorHp * 0.5 || a.hp < 75));
      if (bot.abilityCooldowns.q <= 0 && (hurtMech || hurtAlly)) {
        const t = hurtMech || hurtAlly;
        bot.useAbility('q', t.x, t.y, ctx);
      }
      // Deploy Javelin-M Rail-Mortar when Recon paints a target (Painted Sky!), else Sentinel Turret
      const paintedTarget = enemies.find((e) => e.statusEffects?.laserPaintedTimer > 0);
      if (bot.eCharges > 0 && (paintedTarget || target)) {
        bot.useAbility('e', bot.x + 22, bot.y + 18, {
          ...ctx,
          constructType: paintedTarget ? 'RAIL_MORTAR' : 'SENTINEL_TURRET'
        });
      }
      // Drop Zero-Point Battery Pod for Hot-Swap Pitstop when mech needs fuel/hull
      const lowFuelMech = friendlyMechs.find((m) => m.reactorSec < 150 || m.hp < m.maxHp * 0.55);
      if (bot.abilityCooldowns.ultimate <= 0 && lowFuelMech) {
        bot.useAbility('ultimate', lowFuelMech.x + 20, lowFuelMech.y, ctx);
      }
    } else if (bot.roleId === 'BREACHER') {
      // Raise Aegis-VII directional shield when under fire or protecting injured/downed squadmate
      const squadUnderThreat = bot.hp < 85 || bot.outOfCombatTimer < 1.2 || allSquad.some((a) => a.downed);
      if (target && squadUnderThreat && !bot.statusEffects.shieldActive && bot.abilityCooldowns.q <= 0) {
        bot.useAbility('q', target.x, target.y, ctx);
      } else if (bot.statusEffects.shieldActive && !target && bot.outOfCombatTimer > 3.5) {
        bot.useAbility('q', bot.x, bot.y, ctx); // Stow shield to recharge
      }
      // EMP/Thermite Breach Charge on nearby heavy/mech targets (sets up Shock & Shatter!)
      if (target && bot.eCharges > 0 && distSq(bot.x, bot.y, target.x, target.y) <= (18 * PX_PER_M) ** 2) {
        if (target.isBoss || target.frameType || target.archetypeId === 'HEAVY_HULK') {
          bot.useAbility('e', target.x, target.y, ctx);
        }
      }
      // Juggernaut Overdrive when brawling
      if (target && bot.abilityCooldowns.ultimate <= 0 && bot.hp < 65) {
        bot.useAbility('ultimate', target.x, target.y, ctx);
      }
    } else if (bot.roleId === 'COMMANDER') {
      // Command Pulse when squad heat is elevated
      if (bot.abilityCooldowns.q <= 0 && allSquad.some((a) => a.alive && a.heat > 55)) {
        bot.useAbility('q', bot.x, bot.y, ctx);
      }
      // Drop Kinetic Tungsten Rod on EMP-locked (Shock & Shatter!) or Laser-Painted heavy targets
      const priorityStrike = enemies.find(
        (e) => e.statusEffects?.actuatorLockTimer > 0 || e.statusEffects?.laserPaintedTimer > 0 || e.isBoss
      );
      if (priorityStrike && bot.abilityCooldowns.e <= 0 && bot.orbitalCharge >= 45) {
        bot.useAbility('e', priorityStrike.x, priorityStrike.y, { ...ctx, stratagem: 'KINETIC_ROD' });
      }
      // Hammer of Meridian on Apex Bosses
      const bossTarget = enemies.find((e) => e.isBoss);
      if (bossTarget && bot.abilityCooldowns.ultimate <= 0) {
        bot.useAbility('ultimate', bossTarget.x, bossTarget.y, ctx);
      }
    }
  }
}

export class EnemyDirector {
  constructor(options = {}) {
    this.stageId = options.stageId || 'tartarus';
    this.mode = options.mode || (this.stageId === 'zerocore' ? 'RAID' : 'PVPVE');
    this.kestrelOperators = [];
    this.swarmUnits = [];
    this.bosses = [];
    this.waveTimer = 14.0;
    this.waveNumber = 0;
    this.bossSpawned = false;
    this.navGrid = options.navGrid || new TacticalNavGrid(40);
    this._pathCache = new Map();
  }

  get enemies() {
    return [
      ...this.swarmUnits.filter((u) => u && u.alive),
      ...this.bosses.filter((u) => u && u.alive)
    ];
  }

  get rivalOperators() {
    return this.kestrelOperators.filter((u) => u && u.alive);
  }

  getAllEnemies() {
    return [
      ...this.kestrelOperators.filter((u) => u && u.alive),
      ...this.swarmUnits.filter((u) => u && u.alive),
      ...this.bosses.filter((u) => u && u.alive)
    ];
  }

  reset(stageId = 'tartarus', mode = null) {
    this.stageId = stageId;
    this.mode = mode || (stageId === 'zerocore' ? 'RAID' : 'PVPVE');
    this.kestrelOperators = [];
    this.swarmUnits = [];
    this.bosses = [];
    this.waveTimer = 10.0;
    this.waveNumber = 0;
    this.bossSpawned = false;
  }

  spawnKestrelSquad(squadIndex = 1, spawnX = 1800, spawnY = 400, options = {}) {
    if (this.mode === 'RAID') return []; // Zero PvP griefing in Endgame Raid: The Zero Core!
    const team = `KESTREL_${squadIndex}`;
    const roles = ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER'];
    const names = ['Kestrel-Vanguard', 'Kestrel-Tech', 'Kestrel-Spectre', 'Kestrel-HVT-Actual'];
    const offsets = [
      { dx: -24, dy: -24 },
      { dx: 24, dy: -24 },
      { dx: -24, dy: 24 },
      { dx: 24, dy: 24 }
    ];

    const hvtWeaponId =
      options.hvtTempWeaponId || TEMP_WEAPON_IDS[(squadIndex - 1 + Math.floor(Math.random() * TEMP_WEAPON_IDS.length)) % TEMP_WEAPON_IDS.length];

    const squad = roles.map((roleId, i) => {
      const isHvt = roleId === 'COMMANDER';
      const op = new Operator({
        id: `kestrel_${squadIndex}_${roleId.toLowerCase()}_${nextAiSeq++}`,
        name: isHvt ? `[HVT] ${names[i]} #${squadIndex}` : `${names[i]} #${squadIndex}`,
        team,
        roleId,
        isPlayer: false,
        allowDbno: false,
        x: spawnX + offsets[i].dx,
        y: spawnY + offsets[i].dy
      });
      if (isHvt && options.spawnHvt !== false) {
        op.isContrabandHvt = true;
        op.equipTempWeapon(hvtWeaponId);
        op.hvtGlowColor = op.tempWeapon?.hvtGlowColor || '#A855F7';
      }
      return op;
    });

    this.kestrelOperators.push(...squad);
    return squad;
  }

  spawnSwarmWave(centerX = 1200, centerY = 1200, phase = 1, customComposition = null) {
    this.waveNumber += 1;
    const comp = customComposition || (
      phase === 1
        ? ['SCOUT_HOUND', 'SCOUT_HOUND', 'BREACH_TROOPER', 'BREACH_TROOPER']
        : phase === 2
          ? ['SCOUT_HOUND', 'BREACH_TROOPER', 'BREACH_TROOPER', 'RAIL_STALKER', 'HEAVY_HULK']
          : ['SCOUT_HOUND', 'SCOUT_HOUND', 'BREACH_TROOPER', 'RAIL_STALKER', 'RAIL_STALKER', 'HEAVY_HULK']
    );

    const spawned = [];
    comp.forEach((archId, idx) => {
      const a = (idx / comp.length) * Math.PI * 2;
      const r = 70 + (idx % 3) * 24;
      const unit = new SwarmUnit(archId, centerX + Math.cos(a) * r, centerY + Math.sin(a) * r, 'SWARM');
      this.swarmUnits.push(unit);
      spawned.push(unit);
    });
    return spawned;
  }

  spawnBoss(stageId = this.stageId, xOrPos = 1200, yOrOptions = 1200, maybeOptions = {}) {
    const key = String(stageId || this.stageId || 'tartarus').toLowerCase();
    let x = 1200;
    let y = 1200;
    let options = maybeOptions || {};
    if (xOrPos && typeof xOrPos === 'object') {
      x = Number(xOrPos.x) || 1200;
      y = Number(xOrPos.y) || 1200;
      if (yOrOptions && typeof yOrOptions === 'object') {
        options = yOrOptions;
      }
    } else if (xOrPos === null || xOrPos === undefined) {
      x = 1200;
      y = 1200;
    } else {
      x = Number(xOrPos) || 1200;
      y = Number(yOrOptions) || 1200;
    }
    this.bossSpawned = true;
    const created = [];

    if (key === 'helios') {
      // Spawn the synchronized pack of 3 Cloaked Wendigo Thermal-Stalkers!
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        const wendigo = new BossUnit('helios', x + Math.cos(angle) * 85, y + Math.sin(angle) * 85, {
          ...options,
          name: `Wendigo Stalker Alpha-0${i + 1}`
        });
        this.bosses.push(wendigo);
        created.push(wendigo);
      }
    } else if (key === 'aegis') {
      // Spawn 3-Car Armored Mag-Lev Supply Train & AA Rail-Turrets!
      for (let i = 0; i < 3; i++) {
        const car = new BossUnit('aegis', x, y + (i - 1) * 78, {
          ...options,
          carIndex: i,
          name: `Mag-Lev Zero-Train Car #0${i + 1} (Rail-Turret)`
        });
        this.bosses.push(car);
        created.push(car);
      }
    } else {
      const boss = new BossUnit(key, x, y, options);
      this.bosses.push(boss);
      created.push(boss);
    }

    return created.length === 1 ? created[0] : created;
  }

  update(dt, context = {}) {
    const world = context.world || null;
    const playerSquad = (context.playerSquad || context.operators || []).filter((u) => u && u.alive);
    const playerMechs = (context.mechs || []).filter((m) => m && m.alive && m.team === 'PLAYER');
    const ballistics = context.ballistics || null;
    const mechSystem = context.mechSystem || null;
    const phase = Number(context.phase) || 1;
    const events = context.events || [];
    const callbacks = context.callbacks || {};

    // Automatic wave pacing when enabled
    if (context.autoSpawnWaves !== false && world) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0 && this.swarmUnits.filter((u) => u.alive).length < 14) {
        this.waveTimer = phase >= 2 ? 18.0 : 24.0;
        const sx = (world.width || 2400) * (0.25 + Math.random() * 0.5);
        const sy = (world.height || 2400) * (0.2 + Math.random() * 0.6);
        this.spawnSwarmWave(sx, sy, phase);
      }
      if (phase >= 2 && !this.bossSpawned && context.autoSpawnBoss !== false) {
        this.spawnBoss(this.stageId, (world.width || 2400) * 0.5, (world.height || 2400) * 0.5);
      }
    }

    const targetsForSwarm = [...playerSquad, ...playerMechs, ...this.kestrelOperators.filter((k) => k.alive)];
    const targetsForKestrel = [...playerSquad, ...playerMechs, ...this.swarmUnits.filter((s) => s.alive), ...this.bosses.filter((b) => b.alive)];

    // 1. Update Rival Kestrel Syndicate PMC 4-Man Tactical Squads (A* Routing, Cover Scoring & Vault/Contraband Contesting!)
    for (const kop of this.kestrelOperators) {
      if (!kop || !kop.alive) continue;
      kop.update(dt, world, { squad: this.kestrelOperators, enemies: targetsForKestrel, ballistics, events });
      if (kop.heat >= 90 && kop.heat <= 98) kop.triggerActiveCoolantPurge();

      // Opportunistically loot nearby unlooted Contraband Prototype Crates!
      if (!kop.tempWeapon && world && Array.isArray(world.lootCrates)) {
        const nearbyCrate = world.lootCrates.find(
          (c) => c && !c.looted && c.alive !== false && distSq(kop.x, kop.y, c.x, c.y) <= 46 * 46
        );
        if (nearbyCrate && nearbyCrate.weaponId) {
          nearbyCrate.looted = true;
          nearbyCrate.alive = false;
          kop.isContrabandHvt = true;
          kop.equipTempWeapon(nearbyCrate.weaponSpec || nearbyCrate.weaponId, nearbyCrate.remainingAmmo, nearbyCrate.remainingTimer);
        }
      }

      const target = this._nearestHostile(kop, targetsForKestrel, 820);
      if (target) {
        const d = Math.hypot(target.x - kop.x, target.y - kop.y);
        kop.angle = Math.atan2(target.y - kop.y, target.x - kop.x);
        const desiredRange = kop.roleId === 'BREACHER' ? 120 : 230;

        // Evaluate directional cover wall when wounded or reloading, else navigate around obstacles via A*
        const coverGoal = (kop.hp < 70 || kop.reloading) ? this.findBestCoverPosition(kop, target, world) : null;
        if (coverGoal && distSq(kop.x, kop.y, coverGoal.x, coverGoal.y) > 18 * 18) {
          const wp = this._getNextWaypoint(kop, coverGoal.x, coverGoal.y, dt, false, world);
          const a = Math.atan2(wp.y - kop.y, wp.x - kop.x);
          kop.applyMovement(Math.cos(a), Math.sin(a), true, dt, world);
        } else if (d > desiredRange + 25) {
          const wp = this._getNextWaypoint(kop, target.x, target.y, dt, false, world);
          const a = Math.atan2(wp.y - kop.y, wp.x - kop.x);
          kop.applyMovement(Math.cos(a), Math.sin(a), d > 340, dt, world);
        } else if (d < desiredRange - 35) {
          kop.applyMovement(-Math.cos(kop.angle), -Math.sin(kop.angle), false, dt, world);
        } else {
          const strafeAngle = kop.angle + Math.PI * 0.5;
          kop.applyMovement(Math.cos(strafeAngle) * 0.6, Math.sin(strafeAngle) * 0.6, false, dt, world);
        }

        if (kop.roleId === 'BREACHER' && d < 220 && !kop.statusEffects.shieldActive && kop.abilityCooldowns.q <= 0) {
          kop.useAbility('q', target.x, target.y, { enemies: targetsForKestrel, world });
        } else if (kop.roleId === 'RECON' && kop.abilityCooldowns.q <= 0 && (target.frameType || d < 400)) {
          kop.useAbility('q', target.x, target.y, { enemies: targetsForKestrel, world });
        }

        const activeRange = (kop.useTempWeaponActive && kop.tempWeapon ? kop.tempWeapon.rangePx : kop.weapon.rangePx) || 560;
        if (d <= activeRange && (!world || typeof world.raycast !== 'function' || !world.raycast(kop.x, kop.y, target.x, target.y))) {
          kop.tryFire(ballistics, world, targetsForKestrel, callbacks);
        }
      } else if (world) {
        // Utility-AI Objective Contesting: march toward Contraband Drop-Pods, unlocked ZPC Vaults, or T-Watt Relays!
        const objGoal = this._pickKestrelObjectiveGoal(kop, world, phase);
        if (objGoal && distSq(kop.x, kop.y, objGoal.x, objGoal.y) > 36 * 36) {
          const wp = this._getNextWaypoint(kop, objGoal.x, objGoal.y, dt, false, world);
          kop.angle = Math.atan2(wp.y - kop.y, wp.x - kop.x);
          kop.applyMovement(Math.cos(kop.angle), Math.sin(kop.angle), true, dt, world);
        }
      }
    }

    // Kestrel rival mech escalation in Phase 2 if they have enough T-Watts
    if (phase >= 2 && mechSystem && this.mode === 'PVPVE') {
      const livingKestrel = this.kestrelOperators.find((k) => k && k.alive && !k.inMechId);
      if (livingKestrel && mechSystem.canDeployFrame(livingKestrel.team, 'STRIDER', phase)) {
        const rivalFrame = mechSystem.deployFrame(livingKestrel.team, 'STRIDER', livingKestrel.x + 30, livingKestrel.y, {
          phase,
          world
        });
        if (rivalFrame) rivalFrame.embark(livingKestrel);
      }
    }

    // 2. Update Autonomous Iron Swarm Units
    for (const unit of this.swarmUnits) {
      if (!unit || !unit.alive) continue;
      this._tickEntityTimers(unit, dt);
      if (unit.statusEffects.actuatorLockTimer > 0) continue;

      const target = this._nearestHostile(unit, targetsForSwarm, 900);
      if (!target) continue;

      const d = Math.hypot(target.x - unit.x, target.y - unit.y);
      unit.angle = Math.atan2(target.y - unit.y, target.x - unit.x);

      const preferredDist =
        unit.archetypeId === 'SCOUT_HOUND' ? 55 :
        unit.archetypeId === 'RAIL_STALKER' ? 380 :
        unit.archetypeId === 'HEAVY_HULK' ? 165 : 195;

      if (d > preferredDist) {
        let moveAngle = unit.angle;
        if (world && typeof world.raycast === 'function' && world.raycast(unit.x, unit.y, target.x, target.y)) {
          const wp = this._getNextWaypoint(unit, target.x, target.y, dt, unit.radius >= 24, world);
          moveAngle = Math.atan2(wp.y - unit.y, wp.x - unit.x);
        }
        unit.vx = Math.cos(moveAngle) * unit.speedPx;
        unit.vy = Math.sin(moveAngle) * unit.speedPx;
        unit.x += unit.vx * dt;
        unit.y += unit.vy * dt;
        this._resolveBasicWorldBounds(unit, world);
      }

      unit.fireCooldown -= dt;
      if (unit.fireCooldown <= 0 && d <= unit.weapon.rangePx) {
        unit.fireCooldown = 60 / (unit.weapon.rpm || 180);
        this._fireUnitWeapon(unit, ballistics, world, targetsForSwarm, callbacks);
      }
    }

    // 3. Update Stage-Specific Apex Bosses
    for (const boss of this.bosses) {
      if (!boss || !boss.alive) continue;
      this._tickEntityTimers(boss, dt);
      if (boss.kneelingTimer > 0) {
        boss.kneelingTimer = Math.max(0, boss.kneelingTimer - dt);
        continue;
      }
      if (boss.statusEffects.actuatorLockTimer > 0) continue;

      const target = this._nearestHostile(boss, [...playerSquad, ...playerMechs], 1300);

      // Mag-Lev Zero-Train glides along Central Transit Spine track
      if (boss.bossType === 'MAGLEV_ZEROTRAIN' && world) {
        const minY = 220 + boss.carIndex * 80;
        const maxY = (world.height || 2400) - 220 - (2 - boss.carIndex) * 80;
        boss.y += boss.railDirection * boss.speedPx * dt;
        if (boss.y >= maxY) boss.railDirection = -1;
        if (boss.y <= minY) boss.railDirection = 1;
      } else if (target) {
        const d = Math.hypot(target.x - boss.x, target.y - boss.y);
        boss.angle = Math.atan2(target.y - boss.y, target.x - boss.x);
        const holdDist = boss.bossType === 'WENDIGO_STALKER' ? 65 : 220;
        if (d > holdDist) {
          boss.x += Math.cos(boss.angle) * boss.speedPx * dt;
          boss.y += Math.sin(boss.angle) * boss.speedPx * dt;
          if (!boss.airborne) this._resolveBasicWorldBounds(boss, world);
        }
      }

      // Boss Signature Mechanics
      boss.specialCooldown -= dt;
      if (boss.specialCooldown <= 0) {
        this._executeBossSpecial(boss, [...playerSquad, ...playerMechs], events);
      }

      if (target) {
        boss.fireCooldown -= dt;
        const d = Math.hypot(target.x - boss.x, target.y - boss.y);
        if (boss.fireCooldown <= 0 && d <= boss.weapon.rangePx) {
          boss.fireCooldown = 60 / (boss.weapon.rpm || 100);
          if (boss.cloaked) boss.cloaked = false; // Uncloaks briefly on pounce strike!
          this._fireUnitWeapon(boss, ballistics, world, [...playerSquad, ...playerMechs], callbacks);
        }
      }
    }

    // Cleanup dead units, spawn Boss Contraband drops & grant T-Watt bounties
    this._harvestEliminatedRewards(mechSystem, callbacks, world, events);
  }

  _getNextWaypoint(unit, goalX, goalY, dt, isMech, world) {
    if (!world) return { x: goalX, y: goalY };
    let entry = this._pathCache.get(unit.id);
    if (!entry || entry.ttl <= 0 || distSq(entry.goalX, entry.goalY, goalX, goalY) > 60 * 60) {
      const path = this.navGrid.findPath(unit.x, unit.y, goalX, goalY, isMech, world);
      entry = { path, idx: 0, goalX, goalY, ttl: 0.5 };
      this._pathCache.set(unit.id, entry);
    } else {
      entry.ttl -= dt;
    }
    while (entry.idx < entry.path.length - 1) {
      const wp = entry.path[entry.idx];
      if (distSq(unit.x, unit.y, wp.x, wp.y) <= 28 * 28) {
        entry.idx += 1;
      } else {
        break;
      }
    }
    return entry.path[entry.idx] || { x: goalX, y: goalY };
  }

  findBestCoverPosition(unit, threat, world) {
    if (!world || !Array.isArray(world.walls) || !threat) return null;
    let bestPoint = null;
    let bestScore = -Infinity;
    const searchR2 = 240 * 240;

    for (const wall of world.walls) {
      if (!wall || wall.destroyed || wall.overheadOnly || (wall.destructible && wall.hp <= 0)) continue;
      const wx = wall.x + wall.w * 0.5;
      const wy = wall.y + wall.h * 0.5;
      const d2 = distSq(unit.x, unit.y, wx, wy);
      if (d2 > searchR2) continue;

      const awayAngle = Math.atan2(wy - threat.y, wx - threat.x);
      const offset = Math.max(wall.w, wall.h) * 0.5 + (unit.radius || 12) + 10;
      const cx = wx + Math.cos(awayAngle) * offset;
      const cy = wy + Math.sin(awayAngle) * offset;

      if (cx < 30 || cy < 30 || cx > (world.width || 2400) - 30 || cy > (world.height || 2400) - 30) continue;
      const blockedFromThreat = typeof world.raycast === 'function' ? Boolean(world.raycast(threat.x, threat.y, cx, cy)) : true;
      const distMove = Math.hypot(cx - unit.x, cy - unit.y);
      const score = (blockedFromThreat ? 300 : 0) + (wall.tier || 1) * 25 - distMove;
      if (score > bestScore) {
        bestScore = score;
        bestPoint = { x: cx, y: cy };
      }
    }
    return bestPoint;
  }

  _pickKestrelObjectiveGoal(kop, world, phase) {
    let best = null;
    let bestScore = -Infinity;

    // 1. High-priority Contraband Prototype Crates
    if (Array.isArray(world.lootCrates)) {
      for (const c of world.lootCrates) {
        if (!c || c.looted || c.alive === false) continue;
        const d = Math.hypot(c.x - kop.x, c.y - kop.y);
        const score = 1200 - d;
        if (score > bestScore) {
          bestScore = score;
          best = { x: c.x, y: c.y };
        }
      }
    }

    // 2. Unlocked <2.6m ZPC Vaults in Phase 2+
    if (phase >= 2 && Array.isArray(world.zpcVaults)) {
      for (const v of world.zpcVaults) {
        const cores = v.coresRemaining ?? 1;
        if (cores <= 0) continue;
        const vx = v.centerX ?? (v.x + (v.w || 0) * 0.5);
        const vy = v.centerY ?? (v.y + (v.h || 0) * 0.5);
        const d = Math.hypot(vx - kop.x, vy - kop.y);
        const score = 950 - d;
        if (score > bestScore) {
          bestScore = score;
          best = { x: vx, y: vy };
        }
      }
    }

    // 3. Unowned Sector T-Watt Power Relays
    if (Array.isArray(world.tWattRelays)) {
      for (const r of world.tWattRelays) {
        if (r.ownerTeam === kop.team) continue;
        const d = Math.hypot(r.x - kop.x, r.y - kop.y);
        const score = 750 - d;
        if (score > bestScore) {
          bestScore = score;
          best = { x: r.x, y: r.y };
        }
      }
    }

    return best;
  }

  _executeBossSpecial(boss, hostiles, events) {
    if (boss.bossType === 'HEPHAESTUS_09') {
      // Spawns suicide Welding Mites (fast Scout Hound variants)
      boss.specialCooldown = 14.0;
      const mite = new SwarmUnit('SCOUT_HOUND', boss.x + 42, boss.y, 'SWARM', {
        name: 'Hephaestus Welding Mite',
        hp: 75,
        isMicroDrone: true
      });
      this.swarmUnits.push(mite);
    } else if (boss.bossType === 'SWARM_VALKYRIE') {
      // Airborne Drone-Carrier drops HIVE micro-drones
      boss.specialCooldown = 12.0;
      for (let i = 0; i < 2; i++) {
        const drone = new SwarmUnit('SCOUT_HOUND', boss.x + (i === 0 ? -30 : 30), boss.y + 20, 'SWARM', {
          name: 'Valkyrie HIVE-12 Rotor-Drone',
          hp: 60,
          isMicroDrone: true
        });
        this.swarmUnits.push(drone);
      }
    } else if (boss.bossType === 'WENDIGO_STALKER') {
      // Re-engages active optical-refraction cloak if not painted or EMP-glitched
      boss.specialCooldown = 9.0;
      if (boss.statusEffects.laserPaintedTimer <= 0 && boss.statusEffects.empGlitchTimer <= 0) {
        boss.cloaked = true;
      }
    } else if (boss.bossType === 'VOID_LEVIATHAN') {
      // Zero-G Singularity Vortex Pull drawing nearby operators inward
      boss.specialCooldown = 10.0;
      for (const h of hostiles) {
        if (!h || !h.alive) continue;
        const d = Math.hypot(boss.x - h.x, boss.y - h.y);
        if (d > 40 && d < 360) {
          const pullAngle = Math.atan2(boss.y - h.y, boss.x - h.x);
          h.x += Math.cos(pullAngle) * 48;
          h.y += Math.sin(pullAngle) * 48;
        }
      }
    } else if (boss.bossType === 'CRYO_ORACLE_WEAVER') {
      // Re-cloaks & projects holographic decoy drone
      boss.specialCooldown = 10.5;
      if (boss.statusEffects.laserPaintedTimer <= 0) boss.cloaked = true;
      this.swarmUnits.push(new SwarmUnit('RAIL_STALKER', boss.x - 45, boss.y + 35, 'SWARM', {
        name: 'Oracle Holo-Weaver Decoy',
        hp: 80,
        isMicroDrone: true
      }));
    } else if (boss.bossType === 'ARCHON_ZERO') {
      boss.specialCooldown = boss.phase === 3 ? 7.0 : 11.0;
      if (boss.phase >= 2) {
        // Phase 2 Blackout HUD-jam wave (countered by Recon ECM bubble!) & HIVE drone summon
        for (const h of hostiles) {
          if (h && h.alive && !h.statusEffects?.ecmCloakedTimer && h.statusEffects) {
            h.statusEffects.empGlitchTimer = Math.max(h.statusEffects.empGlitchTimer || 0, 3.5);
          }
        }
        const add = new SwarmUnit('SCOUT_HOUND', boss.x + 60, boss.y - 40, 'SWARM', {
          name: 'Archon Singularity Drone',
          hp: 65,
          isMicroDrone: true
        });
        this.swarmUnits.push(add);
        if (Array.isArray(events)) {
          events.push({ type: 'ARCHON_BLACKOUT_WAVE', bossId: boss.id, phase: boss.phase });
        }
      }
    } else {
      boss.specialCooldown = 10.0;
    }
  }

  _fireUnitWeapon(unit, ballistics, world, targets, callbacks) {
    if (ballistics && typeof ballistics.fire === 'function') {
      ballistics.fire(
        {
          ownerId: unit.id,
          team: unit.team,
          x: unit.x + Math.cos(unit.angle) * (unit.radius + 3),
          y: unit.y + Math.sin(unit.angle) * (unit.radius + 3),
          angle: unit.angle,
          weapon: unit.weapon,
          damageMultiplier: 1.0,
          isTopAttack: Boolean(unit.airborne)
        },
        world,
        targets,
        callbacks
      );
    }
  }

  _nearestHostile(seeker, candidates, maxRangePx) {
    let best = null;
    let bestD2 = maxRangePx * maxRangePx;
    for (const c of candidates) {
      if (!c || !c.alive || c.team === seeker.team || c.inMechId) continue;
      if (c.statusEffects?.ecmCloakedTimer > 0 && seeker.isSwarm) {
        // Recon ECM Spoofer masks thermal/radar signatures beyond 10m!
        if (distSq(seeker.x, seeker.y, c.x, c.y) > (10 * PX_PER_M) ** 2) continue;
      }
      const d2 = distSq(seeker.x, seeker.y, c.x, c.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = c;
      }
    }
    return best;
  }

  _tickEntityTimers(entity, dt) {
    const se = entity.statusEffects;
    if (!se) return;
    for (const k of Object.keys(se)) {
      if (typeof se[k] === 'number' && se[k] > 0) {
        se[k] = Math.max(0, se[k] - dt);
      }
    }
    if (se.burnTimer > 0 && se.burnDps > 0 && typeof entity.takeDamage === 'function') {
      entity.takeDamage(se.burnDps * dt, 5, 0, true);
    }
  }

  _resolveBasicWorldBounds(entity, world) {
    if (!world) return;
    if (typeof world.resolveCircleCollision === 'function') {
      const res = world.resolveCircleCollision(entity.x, entity.y, entity.radius, entity.radius >= 24);
      if (res && typeof res.x === 'number') {
        entity.x = res.x;
        entity.y = res.y;
      }
    }
    if (typeof world.width === 'number') {
      entity.x = Math.max(entity.radius, Math.min(world.width - entity.radius, entity.x));
    }
    if (typeof world.height === 'number') {
      entity.y = Math.max(entity.radius, Math.min(world.height - entity.radius, entity.y));
    }
  }

  _harvestEliminatedRewards(mechSystem, callbacks = {}, world = null, events = null) {
    for (const s of this.swarmUnits) {
      if (!s.alive && !s._rewarded) {
        s._rewarded = true;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
          mechSystem.earnTWatts('PLAYER', s.rewardTWatts || 30);
        }
        if (typeof callbacks.onEnemyKilled === 'function') callbacks.onEnemyKilled(s);
      }
    }
    for (const k of this.kestrelOperators) {
      if (!k.alive && !k._rewarded) {
        k._rewarded = true;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
          mechSystem.earnTWatts('PLAYER', k.isContrabandHvt ? 120 : 55);
        }
        if (typeof callbacks.onEnemyKilled === 'function') callbacks.onEnemyKilled(k);
      }
    }
    for (const b of this.bosses) {
      if (!b.alive && !b._rewarded) {
        b._rewarded = true;
        if (mechSystem && typeof mechSystem.earnTWatts === 'function') {
          mechSystem.earnTWatts('PLAYER', b.rewardTWatts || 350);
        }
        if (b.dropsContrabandWeaponId && world) {
          const spec = resolveTempWeaponSpec(b.dropsContrabandWeaponId);
          const crate = createLootableContrabandCrate({
            x: b.x,
            y: b.y,
            weaponSpec: spec,
            droppedBy: b.id,
            droppedByTeam: b.team
          });
          if (typeof world.spawnContrabandCrate === 'function') world.spawnContrabandCrate(crate);
          else {
            if (!Array.isArray(world.lootCrates)) world.lootCrates = [];
            world.lootCrates.push(crate);
          }
          if (Array.isArray(events)) {
            events.push({ type: 'CONTRABAND_DROPPED', crate, weaponId: crate.weaponId, operatorId: b.id, x: b.x, y: b.y });
          }
        }
        if (typeof callbacks.onBossKilled === 'function') callbacks.onBossKilled(b);
      }
    }
    this.swarmUnits = this.swarmUnits.filter((u) => u.alive);
  }
}
