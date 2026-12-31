/**
 * IRONBOUND: PROTOCOL ZERO
 * Two-Regime Hybrid Ballistic Solver (0-25m Hitscan / >25m Rigid-Body Projectiles)
 * & Chapter 02 Directional Armor Mitigation + >=62° Glancing Ricochet Physics
 * Native ES Module (Browser & Node.js >= 20 compatible)
 */

import { GAME_CONFIG, PALETTE, WEAPONS } from './constants.js';

/**
 * Computes Chapter 02 exact armor mitigation and >= 62° glancing angle ricochet.
 *
 * Equation:
 *   D_final = D_raw * Clamp(1 - max(0, A_rating - P_ammo) * 0.18, 0.20, 1.00)
 *
 * Glancing Ricochet:
 *   Against armored plating (Tier >= 3), non-top-attack impacts at incidence angle >= 62°
 *   from surface normal (62°..115°) ricochet harmlessly with Hazard Amber sparks (0 damage).
 *
 * @param {number} rawDamage
 * @param {number} weaponAP - Projectile AP rating (1..5)
 * @param {number} targetArmorTier - Target armor class tier (0..5)
 * @param {number} [impactAngleDeg=0] - Incidence angle in degrees from surface normal
 * @param {boolean} [isTopAttack=false] - Top-attack bypasses frontal slope ricochet & strikes dorsal armor
 * @returns {{ damage: number, ricochet: boolean, penetrated: boolean, multiplier: number }}
 */
export function computeArmorDamage(
  rawDamage,
  weaponAP,
  targetArmorTier,
  impactAngleDeg = 0,
  isTopAttack = false
) {
  const safeRaw = Math.max(0, Number(rawDamage) || 0);
  const ap = Math.max(1, Math.min(5, Number(weaponAP) || 1));
  const baseArmor = Math.max(0, Math.min(5, Number(targetArmorTier) || 0));
  const absAngle = Math.abs(Number(impactAngleDeg) || 0);

  const isGlancingNormal = absAngle >= GAME_CONFIG.ricochetAngleDeg && absAngle <= 115;
  if (!isTopAttack && baseArmor >= 3 && isGlancingNormal) {
    return {
      damage: 0,
      ricochet: true,
      penetrated: false,
      multiplier: 0
    };
  }

  const effectiveArmor = isTopAttack && baseArmor >= 2 ? baseArmor - 1 : baseArmor;
  const tierDeficit = Math.max(0, effectiveArmor - ap);
  const multiplier = Number(
    Math.min(1.0, Math.max(0.20, 1.0 - tierDeficit * 0.18)).toFixed(4)
  );
  const penetrated = ap >= effectiveArmor;
  const damage = Number((safeRaw * multiplier).toFixed(2));

  return {
    damage,
    ricochet: false,
    penetrated,
    multiplier
  };
}

/**
 * Piecewise linear distance falloff M_range(d) per Chapter 02 Section 1.2:
 * 1.0 up to optimalRangePx, scaling linearly to 0.70 at maxRangePx.
 */
function computeRangeFalloff(distancePx, optimalRangePx, maxRangePx) {
  if (!optimalRangePx || distancePx <= optimalRangePx) {
    return 1.0;
  }
  const span = Math.max(1, maxRangePx - optimalRangePx);
  const t = Math.min(1, Math.max(0, (distancePx - optimalRangePx) / span));
  return 1.0 - t * 0.30;
}

/**
 * Ray-segment vs Axis-Aligned Bounding Box (wall) slab intersection.
 * Returns null or { dist, x, y, normalX, normalY }.
 */
function intersectSegmentAABB(x1, y1, x2, y2, rect) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const segLen = Math.hypot(dx, dy);
  if (segLen <= 1e-8) return null;

  const minX = rect.x;
  const maxX = rect.x + rect.w;
  const minY = rect.y;
  const maxY = rect.y + rect.h;

  let tMin = 0;
  let tMax = 1;
  let normalX = 0;
  let normalY = 0;

  if (Math.abs(dx) < 1e-9) {
    if (x1 < minX || x1 > maxX) return null;
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - x1) * invDx;
    let t2 = (maxX - x1) * invDx;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nx = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      normalX = nx;
      normalY = 0;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-9) {
    if (y1 < minY || y1 > maxY) return null;
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - y1) * invDy;
    let t2 = (maxY - y1) * invDy;
    let ny = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      ny = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      normalX = 0;
      normalY = ny;
    }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (tMin < 0 || tMin > 1) return null;

  return {
    dist: tMin * segLen,
    x: x1 + dx * tMin,
    y: y1 + dy * tMin,
    normalX,
    normalY
  };
}

/**
 * Ray-segment vs Circle intersection.
 * Returns null or { dist, x, y, normalX, normalY }.
 */
function intersectSegmentCircle(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const segLen = Math.hypot(dx, dy);
  if (segLen <= 1e-8) return null;

  const dirX = dx / segLen;
  const dirY = dy / segLen;
  const fx = x1 - cx;
  const fy = y1 - cy;

  const distSqStart = fx * fx + fy * fy;
  if (distSqStart <= radius * radius) {
    const len = Math.hypot(fx, fy) || 1;
    return {
      dist: 0,
      x: x1,
      y: y1,
      normalX: fx / len,
      normalY: fy / len
    };
  }

  const b = 2 * (fx * dirX + fy * dirY);
  const c = distSqStart - radius * radius;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t = (-b - sqrtDisc) * 0.5;
  if (t < 0 || t > segLen) return null;

  const hx = x1 + dirX * t;
  const hy = y1 + dirY * t;
  const nx = (hx - cx) / (radius || 1);
  const ny = (hy - cy) / (radius || 1);

  return {
    dist: t,
    x: hx,
    y: hy,
    normalX: nx,
    normalY: ny
  };
}

export class BallisticsSystem {
  constructor() {
    this.projectiles = [];
    this.traces = [];
    this.sparks = [];
    this._nextId = 1;
  }

  clear() {
    this.projectiles.length = 0;
    this.traces.length = 0;
    this.sparks.length = 0;
  }

  /**
   * Fires a round using Two-Regime Hybrid Ballistics:
   *  - Regime 1 (0 - 250px / 0 - 25m): Instantaneous hitscan raycast against walls & targets.
   *  - Regime 2 (> 250px / > 25m): If unobstructed across 0 - 250px, spawns a deterministic
   *    rigid-body projectile continuing seamlessly from 250px at weapon.projectileSpeed.
   */
  fire(params, world = null, targets = [], callbacks = {}) {
    const {
      ownerId = null,
      team = 'player',
      x = 0,
      y = 0,
      angle = 0,
      weapon: weaponInput = WEAPONS.ASSAULT_RIFLE,
      damageMultiplier = 1,
      isTopAttack = false
    } = params || {};

    const weapon =
      typeof weaponInput === 'string'
        ? WEAPONS[weaponInput] || WEAPONS.ASSAULT_RIFLE
        : weaponInput || WEAPONS.ASSAULT_RIFLE;

    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const maxRangePx = Math.max(40, Number(weapon.rangePx) || 750);
    const optimalRangePx = Number(weapon.optimalRangePx) || Math.round(maxRangePx * 0.6);
    const hitscanLimit = weapon.isHitscanOnly
      ? maxRangePx
      : Math.min(GAME_CONFIG.hitscanRangePx, maxRangePx);

    const endHx = x + dirX * hitscanLimit;
    const endHy = y + dirY * hitscanLimit;

    // 1. Near-Field Hitscan Segment (0 - 250px)
    const hit = this._traceSegment(
      x,
      y,
      endHx,
      endHy,
      ownerId,
      team,
      world,
      targets
    );

    if (hit) {
      const totalDist = hit.dist;
      const traceColor = this._getWeaponTracerColor(weapon);
      const outcome = this._resolveImpact({
        hit,
        totalDist,
        angle,
        dirX,
        dirY,
        ownerId,
        team,
        weapon,
        damageMultiplier,
        isTopAttack,
        optimalRangePx,
        maxRangePx,
        targets,
        callbacks
      });

      const trace = this._addTrace({
        x1: x,
        y1: y,
        x2: hit.x,
        y2: hit.y,
        color: outcome.ricochet ? PALETTE.amber : traceColor,
        regime: 'HITSCAN',
        ricochet: outcome.ricochet,
        weaponId: weapon.id,
        ap: weapon.ap
      });

      return {
        regime: 'HITSCAN',
        hit: true,
        hitType: hit.type,
        x: hit.x,
        y: hit.y,
        distance: totalDist,
        target: hit.target || null,
        wall: hit.wall || null,
        damage: outcome.damage,
        ricochet: outcome.ricochet,
        penetrated: outcome.penetrated,
        projectile: null,
        trace
      };
    }

    // Add near-field hitscan visual tracer segment
    const trace = this._addTrace({
      x1: x,
      y1: y,
      x2: endHx,
      y2: endHy,
      color: this._getWeaponTracerColor(weapon),
      regime: 'HITSCAN',
      ricochet: false,
      weaponId: weapon.id,
      ap: weapon.ap
    });

    // If weapon max range is exhausted within hitscan threshold, stop here
    if (maxRangePx <= hitscanLimit || weapon.isHitscanOnly) {
      return {
        regime: 'HITSCAN',
        hit: false,
        hitType: null,
        x: endHx,
        y: endHy,
        distance: hitscanLimit,
        target: null,
        wall: null,
        damage: 0,
        ricochet: false,
        penetrated: false,
        projectile: null,
        trace
      };
    }

    // 2. Far-Field Physicalized Rigid-Body Projectile (> 250px)
    const speed = Math.max(120, Number(weapon.projectileSpeed) || 900);
    const projectile = {
      id: `proj_${this._nextId++}`,
      ownerId,
      team,
      x: endHx,
      y: endHy,
      prevX: endHx,
      prevY: endHy,
      vx: dirX * speed,
      vy: dirY * speed,
      speed,
      angle,
      weapon,
      weaponId: weapon.id || 'ASSAULT_RIFLE',
      ap: weapon.ap ?? 2,
      baseDamage: Number(weapon.damage) || 25,
      damageMultiplier: Number(damageMultiplier) || 1,
      isTopAttack: Boolean(isTopAttack),
      distanceTraveled: hitscanLimit,
      optimalRangePx,
      maxRangePx,
      splashRadiusPx: Number(weapon.splashRadiusPx) || 0,
      color: this._getWeaponTracerColor(weapon),
      alive: true
    };

    this.projectiles.push(projectile);

    return {
      regime: 'PROJECTILE',
      hit: false,
      hitType: null,
      x: endHx,
      y: endHy,
      distance: hitscanLimit,
      target: null,
      wall: null,
      damage: 0,
      ricochet: false,
      penetrated: false,
      projectile,
      trace
    };
  }

  /**
   * Steps all active far-field (>25m / >250px) rigid-body projectiles at 60Hz,
   * performing continuous swept segment collision against walls and targets.
   */
  update(dt, world = null, targets = [], callbacks = {}) {
    const stepDt = Math.max(0, Number(dt) || GAME_CONFIG.dt);

    // Decay visual traces and ricochet sparks
    for (let i = this.traces.length - 1; i >= 0; i--) {
      const tr = this.traces[i];
      tr.ttl -= stepDt;
      tr.alpha = Math.max(0, tr.ttl / tr.maxTtl);
      if (tr.ttl <= 0) {
        this.traces.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.ttl -= stepDt;
      sp.x += sp.vx * stepDt;
      sp.y += sp.vy * stepDt;
      if (sp.ttl <= 0) {
        this.sparks.splice(i, 1);
      }
    }

    if (stepDt <= 0 || this.projectiles.length === 0) {
      return;
    }

    // Gentle aerodynamic velocity drag scaled by stage gravity/atmosphere
    const dragFactor = world && typeof world.gravityModifier === 'number'
      ? 1 - Math.min(0.08, 0.025 * world.gravityModifier * stepDt)
      : 1;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }

      p.vx *= dragFactor;
      p.vy *= dragFactor;

      const stepDist = Math.hypot(p.vx, p.vy) * stepDt;
      const remainingRange = Math.max(0, p.maxRangePx - p.distanceTraveled);
      const actualMoveDist = Math.min(stepDist, remainingRange);

      const dirX = Math.cos(p.angle);
      const dirY = Math.sin(p.angle);

      const startX = p.x;
      const startY = p.y;
      const nextX = startX + dirX * actualMoveDist;
      const nextY = startY + dirY * actualMoveDist;

      p.prevX = startX;
      p.prevY = startY;

      const hit = actualMoveDist > 0
        ? this._traceSegment(startX, startY, nextX, nextY, p.ownerId, p.team, world, targets)
        : null;

      if (hit) {
        const totalDist = p.distanceTraveled + hit.dist;
        const outcome = this._resolveImpact({
          hit,
          totalDist,
          angle: p.angle,
          dirX,
          dirY,
          ownerId: p.ownerId,
          team: p.team,
          weapon: p.weapon,
          damageMultiplier: p.damageMultiplier,
          isTopAttack: p.isTopAttack,
          optimalRangePx: p.optimalRangePx,
          maxRangePx: p.maxRangePx,
          targets,
          callbacks
        });

        p.x = hit.x;
        p.y = hit.y;
        p.distanceTraveled = totalDist;
        p.alive = false;

        this._addTrace({
          x1: startX,
          y1: startY,
          x2: hit.x,
          y2: hit.y,
          color: outcome.ricochet ? PALETTE.amber : p.color,
          regime: 'PROJECTILE',
          ricochet: outcome.ricochet,
          weaponId: p.weaponId,
          ap: p.ap
        });

        this.projectiles.splice(i, 1);
        continue;
      }

      p.x = nextX;
      p.y = nextY;
      p.distanceTraveled += actualMoveDist;

      // World boundary or max range culling
      const outOfBounds =
        world &&
        typeof world.width === 'number' &&
        typeof world.height === 'number' &&
        (p.x < -100 || p.y < -100 || p.x > world.width + 100 || p.y > world.height + 100);

      if (p.distanceTraveled >= p.maxRangePx - 1e-4 || outOfBounds) {
        p.alive = false;
        this.projectiles.splice(i, 1);
      }
    }
  }

  _traceSegment(x1, y1, x2, y2, ownerId, team, world, targets) {
    let closest = null;

    // Check world walls
    if (world && Array.isArray(world.walls)) {
      for (let i = 0; i < world.walls.length; i++) {
        const wall = world.walls[i];
        if (!wall || wall.destroyed || wall.blocksProjectiles === false) continue;
        if (typeof wall.hp === 'number' && wall.hp <= 0 && wall.destructible) continue;

        const hit = intersectSegmentAABB(x1, y1, x2, y2, wall);
        if (hit && (!closest || hit.dist < closest.dist)) {
          closest = {
            type: 'WALL',
            dist: hit.dist,
            x: hit.x,
            y: hit.y,
            normalX: hit.normalX,
            normalY: hit.normalY,
            wall,
            target: null
          };
        }
      }
    } else if (world && typeof world.raycast === 'function') {
      const rayHit = world.raycast(x1, y1, x2, y2);
      if (rayHit && rayHit.hit !== false && typeof rayHit.x === 'number' && typeof rayHit.y === 'number') {
        const dist = typeof rayHit.dist === 'number'
          ? rayHit.dist
          : Math.hypot(rayHit.x - x1, rayHit.y - y1);
        closest = {
          type: 'WALL',
          dist,
          x: rayHit.x,
          y: rayHit.y,
          normalX: rayHit.normalX ?? 0,
          normalY: rayHit.normalY ?? 0,
          wall: rayHit.wall || rayHit,
          target: null
        };
      }
    }

    // Check live hostile targets
    if (Array.isArray(targets)) {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        if (!target) continue;
        if (ownerId !== null && ownerId !== undefined && target.id === ownerId) continue;
        if (team && target.team && target.team === team) continue;
        if (target.alive === false) continue;
        if (typeof target.hp === 'number' && target.hp <= 0) continue;
        if (target.inMechId) continue;

        const radius = Number(target.radius) > 0 ? Number(target.radius) : 16;
        const hit = intersectSegmentCircle(x1, y1, x2, y2, target.x, target.y, radius);
        if (hit && (!closest || hit.dist < closest.dist)) {
          closest = {
            type: 'TARGET',
            dist: hit.dist,
            x: hit.x,
            y: hit.y,
            normalX: hit.normalX,
            normalY: hit.normalY,
            wall: null,
            target
          };
        }
      }
    }

    return closest;
  }

  _resolveImpact({
    hit,
    totalDist,
    angle,
    dirX,
    dirY,
    ownerId,
    team,
    weapon,
    damageMultiplier,
    isTopAttack,
    optimalRangePx,
    maxRangePx,
    targets,
    callbacks
  }) {
    const ap = weapon.ap ?? 2;
    const falloff = computeRangeFalloff(totalDist, optimalRangePx, maxRangePx);
    const rawDamage = (Number(weapon.damage) || 25) * (Number(damageMultiplier) || 1) * falloff;

    if (hit.type === 'WALL') {
      const wall = hit.wall;
      let wallDamage = 0;
      const tier = wall?.tier ?? 1;
      const canDamageWall =
        wall &&
        wall.destructible &&
        typeof wall.hp === 'number' &&
        wall.hp > 0 &&
        (tier === 1 ? ap >= 2 : tier === 2 ? ap >= 4 : tier === 3);

      let handledByCallback = false;
      if (callbacks && typeof callbacks.onWallHit === 'function') {
        const cbRes = callbacks.onWallHit({
          wall,
          x: hit.x,
          y: hit.y,
          rawDamage,
          ap,
          weapon,
          ownerId,
          team
        });
        if (cbRes === true) handledByCallback = true;
      }

      if (canDamageWall && !handledByCallback) {
        wallDamage = Number(rawDamage.toFixed(2));
        wall.hp = Math.max(0, wall.hp - wallDamage);
        if (wall.hp <= 0) {
          wall.destroyed = true;
        }
      }

      // Trigger explosive splash on wall impact if launcher has splashRadiusPx
      if (Number(weapon.splashRadiusPx) > 0) {
        this._applySplashDamage(hit.x, hit.y, rawDamage * 0.65, ap, Number(weapon.splashRadiusPx), ownerId, team, targets, callbacks);
      }

      return { damage: wallDamage, ricochet: false, penetrated: false };
    }

    // Target hit resolution
    const target = hit.target;
    const impactAngleDeg = this._computeTargetImpactAngleDeg(target, hit, dirX, dirY);
    const armorTier = this._resolveTargetArmorTier(target, angle);
    const prevHp = typeof target.hp === 'number' ? target.hp : 100;

    let armorOutcome = computeArmorDamage(rawDamage, ap, armorTier, impactAngleDeg, isTopAttack);

    if (typeof target.takeDamage === 'function') {
      const delegated = target.takeDamage(rawDamage, ap, angle, Boolean(isTopAttack), impactAngleDeg);
      if (delegated && typeof delegated === 'object') {
        armorOutcome = {
          damage: Number(delegated.damage ?? armorOutcome.damage),
          ricochet: Boolean(delegated.ricochet ?? armorOutcome.ricochet),
          penetrated: Boolean(delegated.penetrated ?? armorOutcome.penetrated),
          multiplier: Number(delegated.multiplier ?? armorOutcome.multiplier)
        };
      } else if (typeof delegated === 'number') {
        armorOutcome = {
          ...armorOutcome,
          damage: delegated,
          ricochet: delegated === 0 && armorOutcome.ricochet
        };
      }
    } else if (!armorOutcome.ricochet && typeof target.hp === 'number') {
      target.hp = Math.max(0, Number((target.hp - armorOutcome.damage).toFixed(2)));
      if (target.hp <= 0 && 'alive' in target) {
        target.alive = false;
      }
    }

    if (armorOutcome.ricochet) {
      this._spawnRicochetSparks(hit.x, hit.y, hit.normalX, hit.normalY);
      if (callbacks && typeof callbacks.onRicochet === 'function') {
        callbacks.onRicochet({
          target,
          x: hit.x,
          y: hit.y,
          angle: impactAngleDeg,
          weapon,
          ownerId,
          team
        });
      }
    } else {
      if (Number(weapon.splashRadiusPx) > 0) {
        this._applySplashDamage(
          hit.x,
          hit.y,
          rawDamage * 0.55,
          ap,
          Number(weapon.splashRadiusPx),
          ownerId,
          team,
          targets,
          callbacks,
          target.id
        );
      }
    }

    const hitEvent = {
      target,
      x: hit.x,
      y: hit.y,
      distance: totalDist,
      damage: armorOutcome.damage,
      ricochet: armorOutcome.ricochet,
      penetrated: armorOutcome.penetrated,
      multiplier: armorOutcome.multiplier,
      impactAngleDeg,
      isTopAttack: Boolean(isTopAttack),
      weapon,
      ownerId,
      team,
      killed: prevHp > 0 && typeof target.hp === 'number' && target.hp <= 0
    };

    if (callbacks) {
      if (typeof callbacks.onHit === 'function') callbacks.onHit(hitEvent);
      if (typeof callbacks.onTargetHit === 'function') callbacks.onTargetHit(hitEvent);
      if (hitEvent.killed && typeof callbacks.onKill === 'function') callbacks.onKill(hitEvent);
    }

    return armorOutcome;
  }

  _applySplashDamage(cx, cy, splashRawDmg, ap, radiusPx, ownerId, team, targets, callbacks, excludeTargetId = null) {
    if (!Array.isArray(targets) || radiusPx <= 0) return;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t || t.alive === false) continue;
      if (excludeTargetId !== null && t.id === excludeTargetId) continue;
      if (ownerId !== null && t.id === ownerId) continue;
      if (team && t.team && t.team === team) continue;
      if (typeof t.hp === 'number' && t.hp <= 0) continue;

      const dist = Math.hypot(t.x - cx, t.y - cy);
      const effRadius = radiusPx + (Number(t.radius) || 16);
      if (dist > effRadius) continue;

      const falloff = Math.max(0.25, 1 - dist / effRadius);
      const raw = splashRawDmg * falloff;
      const splashAngle = Math.atan2(t.y - cy, t.x - cx);
      const prevHp = typeof t.hp === 'number' ? t.hp : 100;
      const tier = this._resolveTargetArmorTier(t, splashAngle);
      let res = computeArmorDamage(raw, ap, tier, 0, true);

      if (typeof t.takeDamage === 'function') {
        const d = t.takeDamage(raw, ap, splashAngle, true, 0);
        if (typeof d === 'number') res = { ...res, damage: d };
        else if (d && typeof d === 'object') res = { ...res, ...d };
      } else if (typeof t.hp === 'number') {
        t.hp = Math.max(0, Number((t.hp - res.damage).toFixed(2)));
        if (t.hp <= 0 && 'alive' in t) t.alive = false;
      }

      if (callbacks && typeof callbacks.onHit === 'function') {
        callbacks.onHit({
          target: t,
          x: t.x,
          y: t.y,
          distance: dist,
          damage: res.damage,
          ricochet: false,
          penetrated: res.penetrated,
          multiplier: res.multiplier,
          isSplash: true,
          ownerId,
          team,
          killed: prevHp > 0 && typeof t.hp === 'number' && t.hp <= 0
        });
      }
    }
  }

  _computeTargetImpactAngleDeg(target, hit, dirX, dirY) {
    if (typeof target.impactAngleDeg === 'number') {
      return target.impactAngleDeg;
    }
    const cosTheta = Math.max(-1, Math.min(1, hit.normalX * -dirX + hit.normalY * -dirY));
    if (cosTheta <= 0) return 0;
    return Number(((Math.acos(cosTheta) * 180) / Math.PI).toFixed(2));
  }

  _resolveTargetArmorTier(target, shotAngleRad) {
    if (typeof target.angle === 'number' && typeof target.frontArmorTier === 'number') {
      // Incoming ray angle vs target facing direction: head-on impact means shot travels opposite to target.angle
      const incomingFromDir = shotAngleRad + Math.PI;
      let diff = Math.abs(Math.atan2(Math.sin(incomingFromDir - target.angle), Math.cos(incomingFromDir - target.angle)));
      const diffDeg = (diff * 180) / Math.PI;
      if (diffDeg <= 60) {
        return target.frontArmorTier;
      }
      if (diffDeg >= 135 && typeof target.rearArmorTier === 'number') {
        return target.rearArmorTier;
      }
      if (typeof target.flankArmorTier === 'number') {
        return target.flankArmorTier;
      }
    }
    return target.armorTier ?? target.frontArmorTier ?? 2;
  }

  _spawnRicochetSparks(x, y, nx, ny) {
    const baseAngle = Math.atan2(ny || -1, nx || 1);
    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 0.28;
      const spd = 90 + i * 28;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(baseAngle + spread) * spd,
        vy: Math.sin(baseAngle + spread) * spd,
        color: PALETTE.amber,
        ttl: 0.22,
        maxTtl: 0.22
      });
    }
  }

  _addTrace({ x1, y1, x2, y2, color, regime, ricochet, weaponId, ap }) {
    const maxTtl = ricochet ? 0.22 : regime === 'HITSCAN' ? 0.10 : 0.08;
    const trace = {
      x1,
      y1,
      x2,
      y2,
      color,
      regime,
      ricochet: Boolean(ricochet),
      weaponId,
      ap,
      alpha: 1,
      ttl: maxTtl,
      maxTtl
    };
    this.traces.push(trace);
    return trace;
  }

  _getWeaponTracerColor(weapon) {
    if (!weapon) return PALETTE.fg;
    if (weapon.ap >= 5 || weapon.id === 'COIL_SNIPER') return PALETTE.cyan;
    if (weapon.id === 'ANTI_MECH_LAUNCHER') return PALETTE.emerald;
    if (weapon.ap >= 3) return PALETTE.amber;
    return PALETTE.fg;
  }
}
