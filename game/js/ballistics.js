/**
 * IRONBOUND: PROTOCOL ZERO (v2.0 Top-5 Global Tier Expansion)
 * Two-Regime Hybrid Ballistic Solver (0-25m Hitscan / >25m Rigid-Body Projectiles),
 * >=62 deg Directional Armor Ricochet, AP5 Thin-Cover Overpenetration Spalling,
 * & 6 Exotic Temporary Prototype Weapon Special Behaviors:
 *   - vortex_pull (XR-99 Singularity Vortex Cannon)
 *   - thermite_pierce_pool (M-404 Hellbore Thermite Plasma Lance)
 *   - chain_lightning_arc (ARC-7 Chain-Tempest Tesla Caster)
 *   - homing_missile (V-12 Widowmaker Smart-Lock Micro-Missile Pod)
 *   - stasis_rail_shatter (KV-0 Chrono-Shear Stasis Railgun)
 *   - micro_orbital_lance (OMEGA-1 Godhammer Orbital Beacon Rifle)
 */

import { GAME_CONFIG, PALETTE, TEMP_WEAPONS, WEAPONS } from './constants.js';

/**
 * Computes Chapter 02 exact armor mitigation and >= 62 deg glancing angle ricochet.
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

function computeRangeFalloff(distancePx, optimalRangePx, maxRangePx) {
  if (!optimalRangePx || distancePx <= optimalRangePx) {
    return 1.0;
  }
  const span = Math.max(1, maxRangePx - optimalRangePx);
  const t = Math.min(1, Math.max(0, (distancePx - optimalRangePx) / span));
  return 1.0 - t * 0.30;
}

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

  const exitT = Math.min(1, Math.max(tMin, tMax));
  return {
    dist: tMin * segLen,
    exitDist: exitT * segLen,
    x: x1 + dx * tMin,
    y: y1 + dy * tMin,
    exitX: x1 + dx * exitT,
    exitY: y1 + dy * exitT,
    normalX,
    normalY
  };
}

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

function resolveWeaponSpec(weaponInput) {
  if (typeof weaponInput === 'string') {
    return WEAPONS[weaponInput] || TEMP_WEAPONS[weaponInput] || WEAPONS.ASSAULT_RIFLE;
  }
  return weaponInput || WEAPONS.ASSAULT_RIFLE;
}

function isValidHostileTarget(target, ownerId, team, excludedIds = null) {
  if (!target) return false;
  if (ownerId !== null && ownerId !== undefined && target.id === ownerId) return false;
  if (team && target.team && target.team === team) return false;
  if (target.alive === false) return false;
  if (typeof target.hp === 'number' && target.hp <= 0) return false;
  if (target.inMechId) return false;
  if (excludedIds && target.id !== undefined && excludedIds.has(target.id)) return false;
  return true;
}

export class BallisticsSystem {
  constructor() {
    this.projectiles = [];
    this.traces = [];
    this.sparks = [];
    // v2.0 Exotic Temporary Weapon & Scorch VFX/Physics pools (read by renderer.js & verified in tests)
    this.vortexFields = [];
    this.thermitePools = [];
    this.lightningArcs = [];
    this.orbitalLances = [];
    this.scorchMarks = [];
    this._nextId = 1;
  }

  clear() {
    this.projectiles.length = 0;
    this.traces.length = 0;
    this.sparks.length = 0;
    this.vortexFields.length = 0;
    this.thermitePools.length = 0;
    this.lightningArcs.length = 0;
    this.orbitalLances.length = 0;
    this.scorchMarks.length = 0;
  }

  /**
   * Fires a round using Two-Regime Hybrid Ballistics (0-250px hitscan -> >250px rigid-body),
   * including AP5 thin-cover spalling and all 6 TEMP_WEAPONS exotic behaviors.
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

    const weapon = resolveWeaponSpec(weaponInput);
    const special = weapon.specialBehavior || null;
    const ap = weapon.ap ?? 2;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const maxRangePx = Math.max(40, Number(weapon.rangePx) || 750);
    const optimalRangePx = Number(weapon.optimalRangePx) || Math.round(maxRangePx * 0.6);
    const hitscanLimit = weapon.isHitscanOnly
      ? maxRangePx
      : Math.min(GAME_CONFIG.hitscanRangePx, maxRangePx);

    const endHx = x + dirX * hitscanLimit;
    const endHy = y + dirY * hitscanLimit;
    const traceColor = this._getWeaponTracerColor(weapon);

    // Multi-pierce / AP5 thin-cover spalling iterative near-field ray solver
    let rayStartX = x;
    let rayStartY = y;
    let distOffset = 0;
    let currentMult = Number(damageMultiplier) || 1;
    let spalledCover = false;
    const piercedTargetIds = new Set();
    const skippedWallRefs = new Set();
    const maxPierce = special === 'thermite_pierce_pool' ? (Number(weapon.maxPierceTargets) || 4) : 1;
    let primaryHitResult = null;

    while (distOffset < hitscanLimit - 0.5) {
      const hit = this._traceSegment(
        rayStartX,
        rayStartY,
        endHx,
        endHy,
        ownerId,
        team,
        world,
        targets,
        piercedTargetIds,
        skippedWallRefs
      );

      if (!hit) break;

      const totalDist = distOffset + hit.dist;
      const outcome = this._resolveImpact({
        hit,
        totalDist,
        angle,
        dirX,
        dirY,
        ownerId,
        team,
        weapon,
        damageMultiplier: currentMult,
        isTopAttack: isTopAttack || special === 'micro_orbital_lance',
        optimalRangePx,
        maxRangePx,
        world,
        targets,
        callbacks,
        spalledCover
      });

      if (!primaryHitResult) {
        primaryHitResult = { hit, totalDist, outcome };
      }

      // Check AP5 Thin-Cover Overpenetration Spalling (Tier-1 cover only)
      const isThinCover =
        hit.type === 'WALL' &&
        ap >= 5 &&
        hit.wall &&
        hit.wall.tier === 1 &&
        hit.wall.destructible !== false &&
        !spalledCover;

      if (isThinCover) {
        spalledCover = true;
        currentMult *= 0.72;
        skippedWallRefs.add(hit.wall);
        this._spawnSpallSparks(hit.exitX ?? hit.x, hit.exitY ?? hit.y, dirX, dirY);
        const advance = Math.max(hit.exitDist ?? hit.dist, hit.dist) + 1.5;
        distOffset += advance;
        rayStartX = x + dirX * distOffset;
        rayStartY = y + dirY * distOffset;
        primaryHitResult = null; // Allow hitting target behind spalled thin cover!
        continue;
      }

      // Check Hellbore multi-target piercing
      if (
        hit.type === 'TARGET' &&
        special === 'thermite_pierce_pool' &&
        hit.target?.id !== undefined &&
        piercedTargetIds.size + 1 < maxPierce
      ) {
        piercedTargetIds.add(hit.target.id);
        currentMult *= 0.88;
        const advance = hit.dist + Math.max(6, (Number(hit.target.radius) || 16) * 0.6);
        distOffset += advance;
        rayStartX = x + dirX * distOffset;
        rayStartY = y + dirY * distOffset;
        continue;
      }

      // Standard terminal impact within hitscan regime
      const trace = this._addTrace({
        x1: x,
        y1: y,
        x2: hit.x,
        y2: hit.y,
        color: outcome.ricochet ? PALETTE.amber : traceColor,
        width: weapon.isTemporary ? 3.2 : 1.8,
        regime: 'HITSCAN',
        ricochet: outcome.ricochet,
        spalledCover,
        specialBehavior: special,
        weaponId: weapon.id,
        ap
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
        spalledCover,
        specialBehavior: special,
        projectile: null,
        trace
      };
    }

    // Add near-field hitscan visual tracer segment (0 -> 250px)
    const trace = this._addTrace({
      x1: x,
      y1: y,
      x2: endHx,
      y2: endHy,
      color: traceColor,
      width: weapon.isTemporary ? 3.0 : 1.6,
      regime: 'HITSCAN',
      ricochet: false,
      spalledCover,
      specialBehavior: special,
      weaponId: weapon.id,
      ap
    });

    if (maxRangePx <= hitscanLimit || weapon.isHitscanOnly) {
      if (special === 'vortex_pull') {
        this._spawnVortexField(endHx, endHy, weapon, ownerId, team, world, targets, callbacks);
      }
      if (primaryHitResult) {
        return {
          regime: 'HITSCAN',
          hit: true,
          hitType: primaryHitResult.hit.type,
          x: primaryHitResult.hit.x,
          y: primaryHitResult.hit.y,
          distance: primaryHitResult.totalDist,
          target: primaryHitResult.hit.target || null,
          wall: primaryHitResult.hit.wall || null,
          damage: primaryHitResult.outcome.damage,
          ricochet: primaryHitResult.outcome.ricochet,
          penetrated: primaryHitResult.outcome.penetrated,
          spalledCover,
          specialBehavior: special,
          projectile: null,
          trace
        };
      }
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
        spalledCover,
        specialBehavior: special,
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
      specialBehavior: special,
      ap,
      baseDamage: Number(weapon.damage) || 25,
      damageMultiplier: currentMult,
      isTopAttack: Boolean(isTopAttack || special === 'micro_orbital_lance'),
      distanceTraveled: hitscanLimit,
      optimalRangePx,
      maxRangePx,
      splashRadiusPx: Number(weapon.splashRadiusPx) || 0,
      piercedIds: piercedTargetIds,
      skippedWalls: skippedWallRefs,
      spalledCover,
      maxPierceTargets: maxPierce,
      color: traceColor,
      alive: true
    };

    this.projectiles.push(projectile);

    return {
      regime: 'PROJECTILE',
      hit: Boolean(primaryHitResult),
      hitType: primaryHitResult?.hit?.type || null,
      x: endHx,
      y: endHy,
      distance: hitscanLimit,
      target: primaryHitResult?.hit?.target || null,
      wall: primaryHitResult?.hit?.wall || null,
      damage: primaryHitResult?.outcome?.damage || 0,
      ricochet: false,
      penetrated: primaryHitResult?.outcome?.penetrated || false,
      spalledCover,
      specialBehavior: special,
      projectile,
      trace
    };
  }

  /**
   * Steps all active far-field (>25m / >250px) rigid-body projectiles & exotic field effects at 60Hz.
   */
  update(dt, world = null, targets = [], callbacks = {}) {
    const stepDt = Math.max(0, Number(dt) || GAME_CONFIG.dt);

    this._decayVisuals(stepDt);
    this._updateExoticFields(stepDt, world, targets, callbacks);

    if (stepDt <= 0 || this.projectiles.length === 0) {
      return;
    }

    const dragFactor =
      world && typeof world.gravityModifier === 'number'
        ? 1 - Math.min(0.08, 0.025 * world.gravityModifier * stepDt)
        : 1;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Smart-Lock Homing Guidance for V12_WIDOWMAKER (`homing_missile`)
      if (p.specialBehavior === 'homing_missile') {
        this._steerHomingProjectile(p, stepDt, targets);
      } else {
        p.vx *= dragFactor;
        p.vy *= dragFactor;
      }

      const curSpeed = Math.hypot(p.vx, p.vy);
      const stepDist = curSpeed * stepDt;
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

      const hit =
        actualMoveDist > 0
          ? this._traceSegment(
              startX,
              startY,
              nextX,
              nextY,
              p.ownerId,
              p.team,
              world,
              targets,
              p.piercedIds,
              p.skippedWalls
            )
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
          world,
          targets,
          callbacks,
          spalledCover: p.spalledCover
        });

        // AP5 Thin-Cover Overpenetration Spalling in Projectile Regime
        const isThinCover =
          hit.type === 'WALL' &&
          p.ap >= 5 &&
          hit.wall &&
          hit.wall.tier === 1 &&
          hit.wall.destructible !== false &&
          !p.spalledCover;

        if (isThinCover) {
          p.spalledCover = true;
          p.damageMultiplier *= 0.72;
          p.skippedWalls.add(hit.wall);
          this._spawnSpallSparks(hit.exitX ?? hit.x, hit.exitY ?? hit.y, dirX, dirY);
          p.x = nextX;
          p.y = nextY;
          p.distanceTraveled += actualMoveDist;
          continue;
        }

        // Hellbore multi-target piercing in Projectile Regime
        if (
          hit.type === 'TARGET' &&
          p.specialBehavior === 'thermite_pierce_pool' &&
          hit.target?.id !== undefined &&
          p.piercedIds.size + 1 < p.maxPierceTargets
        ) {
          p.piercedIds.add(hit.target.id);
          p.damageMultiplier *= 0.88;
          p.x = nextX;
          p.y = nextY;
          p.distanceTraveled += actualMoveDist;
          this._addTrace({
            x1: startX,
            y1: startY,
            x2: nextX,
            y2: nextY,
            color: p.color,
            width: 3.0,
            regime: 'PROJECTILE',
            ricochet: false,
            specialBehavior: p.specialBehavior,
            weaponId: p.weaponId,
            ap: p.ap
          });
          continue;
        }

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
          width: p.weapon?.isTemporary ? 3.0 : 1.8,
          regime: 'PROJECTILE',
          ricochet: outcome.ricochet,
          spalledCover: p.spalledCover,
          specialBehavior: p.specialBehavior,
          weaponId: p.weaponId,
          ap: p.ap
        });

        this.projectiles.splice(i, 1);
        continue;
      }

      p.x = nextX;
      p.y = nextY;
      p.distanceTraveled += actualMoveDist;

      const outOfBounds =
        world &&
        typeof world.width === 'number' &&
        typeof world.height === 'number' &&
        (p.x < -100 || p.y < -100 || p.x > world.width + 100 || p.y > world.height + 100);

      if (p.distanceTraveled >= p.maxRangePx - 1e-4 || outOfBounds) {
        if (p.specialBehavior === 'vortex_pull') {
          this._spawnVortexField(p.x, p.y, p.weapon, p.ownerId, p.team, world, targets, callbacks);
        }
        p.alive = false;
        this.projectiles.splice(i, 1);
      }
    }
  }

  _decayVisuals(stepDt) {
    for (let i = this.traces.length - 1; i >= 0; i--) {
      const tr = this.traces[i];
      tr.ttl -= stepDt;
      tr.alpha = Math.max(0, tr.ttl / tr.maxTtl);
      if (tr.ttl <= 0) this.traces.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.ttl -= stepDt;
      sp.x += sp.vx * stepDt;
      sp.y += sp.vy * stepDt;
      if (sp.ttl <= 0) this.sparks.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.ttl -= stepDt;
      arc.alpha = Math.max(0, arc.ttl / arc.maxTtl);
      if (arc.ttl <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.scorchMarks.length - 1; i >= 0; i--) {
      const sm = this.scorchMarks[i];
      sm.ttl -= stepDt;
      sm.alpha = Math.min(0.65, Math.max(0, sm.ttl / sm.maxTtl));
      if (sm.ttl <= 0) this.scorchMarks.splice(i, 1);
    }
  }

  _updateExoticFields(stepDt, world, targets, callbacks) {
    if (stepDt <= 0) return;

    // 1. XR-99 Singularity Vortex Fields (continuous gravity pull -> AP5 implosion)
    for (let i = this.vortexFields.length - 1; i >= 0; i--) {
      const vf = this.vortexFields[i];
      vf.ttl -= stepDt;
      this._pullTargetsTowardPoint(vf.x, vf.y, vf.radiusPx, vf.pullStrength * stepDt, vf.ownerId, vf.team, world, targets);

      if (vf.ttl <= 0) {
        this._addScorchMark(vf.x, vf.y, vf.radiusPx * 0.55, '#A855F7');
        this._applySplashDamage(
          vf.x,
          vf.y,
          vf.detonateDamage,
          vf.ap,
          vf.radiusPx,
          vf.ownerId,
          vf.team,
          targets,
          callbacks,
          null
        );
        if (callbacks && typeof callbacks.onExoticEffect === 'function') {
          callbacks.onExoticEffect({
            type: 'vortex_detonation',
            x: vf.x,
            y: vf.y,
            radiusPx: vf.radiusPx,
            damage: vf.detonateDamage,
            ownerId: vf.ownerId,
            team: vf.team
          });
        }
        this.vortexFields.splice(i, 1);
      }
    }

    // 2. M-404 Hellbore Burning Thermite Pools (periodic AP4 armor-melting DoT)
    for (let i = this.thermitePools.length - 1; i >= 0; i--) {
      const pool = this.thermitePools[i];
      pool.ttl -= stepDt;
      pool.tickAccum += stepDt;
      if (pool.tickAccum >= 0.25) {
        const tickDmg = pool.dps * pool.tickAccum;
        pool.tickAccum = 0;
        for (let j = 0; j < targets.length; j++) {
          const t = targets[j];
          if (!isValidHostileTarget(t, pool.ownerId, pool.team)) continue;
          const dist = Math.hypot(t.x - pool.x, t.y - pool.y);
          if (dist <= pool.radiusPx + (Number(t.radius) || 16)) {
            if (t.statusEffects && typeof t.statusEffects === 'object') {
              t.statusEffects.thermiteBurning = Math.max(t.statusEffects.thermiteBurning || 0, 1.5);
            }
            this._applyDirectEffectDamage(t, tickDmg, pool.ap, pool.ownerId, pool.team, callbacks, 'thermite_pool');
          }
        }
      }
      if (pool.ttl <= 0) {
        this._addScorchMark(pool.x, pool.y, pool.radiusPx * 0.75, '#F97316');
        this.thermitePools.splice(i, 1);
      }
    }

    // 3. OMEGA-1 Godhammer Micro-Orbital Kinetic Sky Lances
    for (let i = this.orbitalLances.length - 1; i >= 0; i--) {
      const lance = this.orbitalLances[i];
      lance.ttl -= stepDt;
      if (!lance.detonated && lance.ttl <= 0) {
        lance.detonated = true;
        this._addScorchMark(lance.x, lance.y, lance.radiusPx * 0.65, '#F59E0B');
        this._applySplashDamage(
          lance.x,
          lance.y,
          lance.damage,
          lance.ap,
          lance.radiusPx,
          lance.ownerId,
          lance.team,
          targets,
          callbacks,
          null
        );
        if (callbacks && typeof callbacks.onExoticEffect === 'function') {
          callbacks.onExoticEffect({
            type: 'micro_orbital_lance',
            x: lance.x,
            y: lance.y,
            radiusPx: lance.radiusPx,
            damage: lance.damage,
            ownerId: lance.ownerId,
            team: lance.team
          });
        }
        this.orbitalLances.splice(i, 1);
      }
    }
  }

  _steerHomingProjectile(p, stepDt, targets) {
    const homingRadius = Number(p.weapon?.homingRadiusPx) || 460;
    const turnRate = Number(p.weapon?.turnRateRadPerSec) || 5.4;

    let bestTarget = null;
    let bestScore = Infinity;

    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!isValidHostileTarget(t, p.ownerId, p.team)) continue;
      const dist = Math.hypot(t.x - p.x, t.y - p.y);
      if (dist > homingRadius) continue;

      const isPainted = Boolean(t.painted || t.statusEffects?.laserPainted || t.statusEffects?.painted);
      const score = isPainted ? dist * 0.35 : dist;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = t;
      }
    }

    if (!bestTarget) return;

    const desiredAngle = Math.atan2(bestTarget.y - p.y, bestTarget.x - p.x);
    let delta = Math.atan2(Math.sin(desiredAngle - p.angle), Math.cos(desiredAngle - p.angle));
    const maxTurn = turnRate * stepDt;
    if (Math.abs(delta) > maxTurn) {
      delta = Math.sign(delta) * maxTurn;
    }

    p.angle += delta;
    p.vx = Math.cos(p.angle) * p.speed;
    p.vy = Math.sin(p.angle) * p.speed;
  }

  _traceSegment(x1, y1, x2, y2, ownerId, team, world, targets, excludedTargetIds = null, skippedWalls = null) {
    let closest = null;

    if (world && Array.isArray(world.walls)) {
      for (let i = 0; i < world.walls.length; i++) {
        const wall = world.walls[i];
        if (!wall || wall.destroyed || wall.blocksProjectiles === false) continue;
        if (skippedWalls && skippedWalls.has(wall)) continue;
        if (typeof wall.hp === 'number' && wall.hp <= 0 && wall.destructible) continue;

        const hit = intersectSegmentAABB(x1, y1, x2, y2, wall);
        if (hit && (!closest || hit.dist < closest.dist)) {
          closest = {
            type: 'WALL',
            dist: hit.dist,
            exitDist: hit.exitDist,
            x: hit.x,
            y: hit.y,
            exitX: hit.exitX,
            exitY: hit.exitY,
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
        const wallRef = rayHit.wall || rayHit;
        if (!skippedWalls || !skippedWalls.has(wallRef)) {
          const dist =
            typeof rayHit.dist === 'number' ? rayHit.dist : Math.hypot(rayHit.x - x1, rayHit.y - y1);
          closest = {
            type: 'WALL',
            dist,
            exitDist: dist + 16,
            x: rayHit.x,
            y: rayHit.y,
            exitX: rayHit.x,
            exitY: rayHit.y,
            normalX: rayHit.normalX ?? 0,
            normalY: rayHit.normalY ?? 0,
            wall: wallRef,
            target: null
          };
        }
      }
    }

    if (Array.isArray(targets)) {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        if (!isValidHostileTarget(target, ownerId, team, excludedTargetIds)) continue;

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
    world,
    targets,
    callbacks,
    spalledCover = false
  }) {
    const ap = weapon.ap ?? 2;
    const special = weapon.specialBehavior || null;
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

      if (Number(weapon.splashRadiusPx) > 0) {
        this._addScorchMark(hit.x, hit.y, Number(weapon.splashRadiusPx) * 0.5, this._getWeaponTracerColor(weapon));
        this._applySplashDamage(
          hit.x,
          hit.y,
          rawDamage * 0.65,
          ap,
          Number(weapon.splashRadiusPx),
          ownerId,
          team,
          targets,
          callbacks
        );
      }

      // Exotic wall-impact triggers
      this._triggerExoticImpactBehavior({
        special,
        x: hit.x,
        y: hit.y,
        primaryTarget: null,
        rawDamage,
        weapon,
        ownerId,
        team,
        world,
        targets,
        callbacks
      });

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
        this._addScorchMark(hit.x, hit.y, Number(weapon.splashRadiusPx) * 0.5, this._getWeaponTracerColor(weapon));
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

      this._triggerExoticImpactBehavior({
        special,
        x: hit.x,
        y: hit.y,
        primaryTarget: target,
        rawDamage,
        weapon,
        ownerId,
        team,
        world,
        targets,
        callbacks
      });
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
      spalledCover,
      specialBehavior: special,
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

  /**
   * Executes the 6 Volatile Prototype Weapon special physics on impact.
   */
  _triggerExoticImpactBehavior({
    special,
    x,
    y,
    primaryTarget,
    rawDamage,
    weapon,
    ownerId,
    team,
    world,
    targets,
    callbacks
  }) {
    if (!special) return;

    if (special === 'vortex_pull') {
      this._spawnVortexField(x, y, weapon, ownerId, team, world, targets, callbacks);
      return;
    }

    if (special === 'thermite_pierce_pool') {
      const ttl = Number(weapon.poolDurationSec) || 4.5;
      this.thermitePools.push({
        id: `pool_${this._nextId++}`,
        x,
        y,
        radiusPx: Number(weapon.poolRadiusPx) || 65,
        dps: Number(weapon.poolDps) || 95,
        ap: weapon.ap ?? 4,
        ttl,
        maxTtl: ttl,
        tickAccum: 0,
        ownerId,
        team,
        color: weapon.hvtGlowColor || '#F97316'
      });
      if (callbacks && typeof callbacks.onExoticEffect === 'function') {
        callbacks.onExoticEffect({ type: 'thermite_pool', x, y, weaponId: weapon.id, ownerId, team });
      }
      return;
    }

    if (special === 'chain_lightning_arc') {
      const maxChain = Number(weapon.maxChainTargets) || 4;
      const chainRadius = Number(weapon.chainRadiusPx) || 190;
      const chainFalloff = Number(weapon.chainFalloff) || 0.78;
      const stunSec = Number(weapon.stunSec) || 1.8;

      if (primaryTarget) {
        this._applyActuatorStun(primaryTarget, stunSec);
      }

      const visited = new Set();
      if (primaryTarget?.id !== undefined) visited.add(primaryTarget.id);

      let originX = x;
      let originY = y;
      let arcDamage = rawDamage * chainFalloff;

      for (let hop = 1; hop < maxChain; hop++) {
        let nearest = null;
        let nearestDist = Infinity;
        for (let i = 0; i < targets.length; i++) {
          const cand = targets[i];
          if (!isValidHostileTarget(cand, ownerId, team, visited)) continue;
          if (cand === primaryTarget) continue;
          const d = Math.hypot(cand.x - originX, cand.y - originY);
          if (d <= chainRadius && d < nearestDist) {
            nearestDist = d;
            nearest = cand;
          }
        }
        if (!nearest) break;

        if (nearest.id !== undefined) visited.add(nearest.id);
        this._applyActuatorStun(nearest, stunSec);
        this._applyDirectEffectDamage(nearest, arcDamage, weapon.ap ?? 4, ownerId, team, callbacks, 'chain_lightning_arc');

        this.lightningArcs.push({
          x1: originX,
          y1: originY,
          x2: nearest.x,
          y2: nearest.y,
          color: weapon.hvtGlowColor || '#38BDF8',
          ttl: 0.24,
          maxTtl: 0.24,
          alpha: 1
        });

        originX = nearest.x;
        originY = nearest.y;
        arcDamage *= chainFalloff;
      }

      if (callbacks && typeof callbacks.onExoticEffect === 'function') {
        callbacks.onExoticEffect({
          type: 'chain_lightning_arc',
          x,
          y,
          chainedCount: visited.size,
          weaponId: weapon.id,
          ownerId,
          team
        });
      }
      return;
    }

    if (special === 'stasis_rail_shatter' && primaryTarget) {
      const slowFactor = Number(weapon.slowFactor) || 0.65;
      const shatterTiers = Number(weapon.armorShatterTiers) || 2;
      const dur = Number(weapon.stasisDurationSec) || 4.0;

      primaryTarget.armorShatterTiers = Math.max(primaryTarget.armorShatterTiers || 0, shatterTiers);
      primaryTarget.stasisSlowFactor = slowFactor;
      primaryTarget.stasisTimer = Math.max(primaryTarget.stasisTimer || 0, dur);

      if (!primaryTarget.statusEffects || typeof primaryTarget.statusEffects !== 'object') {
        primaryTarget.statusEffects = {};
      }
      primaryTarget.statusEffects.stasisSlow = slowFactor;
      primaryTarget.statusEffects.stasisTimer = dur;
      primaryTarget.statusEffects.armorShattered = dur;
      primaryTarget.statusEffects.cryoFrost = Math.max(primaryTarget.statusEffects.cryoFrost || 0, 65);

      if (callbacks && typeof callbacks.onExoticEffect === 'function') {
        callbacks.onExoticEffect({
          type: 'stasis_rail_shatter',
          target: primaryTarget,
          x,
          y,
          slowFactor,
          armorShatterTiers: shatterTiers,
          ownerId,
          team
        });
      }
      return;
    }

    if (special === 'micro_orbital_lance') {
      const delay = Number(weapon.orbitalDelaySec) || 0.55;
      this.orbitalLances.push({
        id: `lance_${this._nextId++}`,
        x,
        y,
        radiusPx: Number(weapon.orbitalLanceRadiusPx) || 110,
        damage: Number(weapon.orbitalLanceDamage) || 340,
        ap: 5,
        ttl: delay,
        maxTtl: delay,
        detonated: false,
        ownerId,
        team,
        color: weapon.hvtGlowColor || '#F59E0B'
      });
      if (callbacks && typeof callbacks.onExoticEffect === 'function') {
        callbacks.onExoticEffect({ type: 'micro_orbital_beacon', x, y, delaySec: delay, ownerId, team });
      }
    }
  }

  _spawnVortexField(x, y, weapon, ownerId, team, world, targets, callbacks) {
    const radiusPx = Number(weapon.vortexPullRadiusPx) || 165;
    const pullStrength = Number(weapon.vortexPullStrength) || 260;
    const ttl = Number(weapon.vortexDurationSec) || 1.1;

    // Immediate implosion impulse so pulled enemies shift cleanly on impact tick
    this._pullTargetsTowardPoint(x, y, radiusPx, pullStrength * 0.22, ownerId, team, world, targets);

    this.vortexFields.push({
      id: `vortex_${this._nextId++}`,
      x,
      y,
      radiusPx,
      pullStrength,
      detonateDamage: (Number(weapon.damage) || 195) * 0.85,
      ap: 5,
      ttl,
      maxTtl: ttl,
      ownerId,
      team,
      color: weapon.hvtGlowColor || '#A855F7'
    });

    if (callbacks && typeof callbacks.onExoticEffect === 'function') {
      callbacks.onExoticEffect({ type: 'vortex_pull', x, y, radiusPx, ownerId, team });
    }
  }

  _pullTargetsTowardPoint(vx, vy, radiusPx, pullDist, ownerId, team, world, targets) {
    if (!Array.isArray(targets) || pullDist <= 0) return;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!isValidHostileTarget(t, ownerId, team)) continue;
      if (t.anchored) continue;

      const dx = vx - t.x;
      const dy = vy - t.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 6 || dist > radiusPx) continue;

      const step = Math.min(dist - 6, pullDist * (1 - (dist / radiusPx) * 0.4));
      let nx = t.x + (dx / dist) * step;
      let ny = t.y + (dy / dist) * step;

      if (world && typeof world.resolveCircleCollision === 'function') {
        const resolved = world.resolveCircleCollision(
          nx,
          ny,
          Number(t.radius) || 16,
          Boolean(t.frameType || t.isMech)
        );
        if (resolved && typeof resolved.x === 'number') {
          nx = resolved.x;
          ny = resolved.y;
        }
      }
      t.x = nx;
      t.y = ny;
    }
  }

  _applyActuatorStun(target, stunSec) {
    if (!target) return;
    target.stunTimer = Math.max(target.stunTimer || 0, stunSec);
    target.actuatorLockedTimer = Math.max(target.actuatorLockedTimer || 0, stunSec);
    if (!target.statusEffects || typeof target.statusEffects !== 'object') {
      target.statusEffects = {};
    }
    target.statusEffects.empStunned = Math.max(target.statusEffects.empStunned || 0, stunSec);
    target.statusEffects.actuatorLocked = Math.max(target.statusEffects.actuatorLocked || 0, stunSec);
  }

  _applyDirectEffectDamage(target, rawDmg, ap, ownerId, team, callbacks, sourceTag) {
    const prevHp = typeof target.hp === 'number' ? target.hp : 100;
    const tier = this._resolveTargetArmorTier(target, 0);
    let res = computeArmorDamage(rawDmg, ap, tier, 0, true);

    if (typeof target.takeDamage === 'function') {
      const d = target.takeDamage(rawDmg, ap, 0, true, 0);
      if (typeof d === 'number') res = { ...res, damage: d };
      else if (d && typeof d === 'object') res = { ...res, ...d };
    } else if (typeof target.hp === 'number') {
      target.hp = Math.max(0, Number((target.hp - res.damage).toFixed(2)));
      if (target.hp <= 0 && 'alive' in target) target.alive = false;
    }

    if (callbacks && typeof callbacks.onHit === 'function') {
      callbacks.onHit({
        target,
        x: target.x,
        y: target.y,
        distance: 0,
        damage: res.damage,
        ricochet: false,
        penetrated: res.penetrated,
        multiplier: res.multiplier,
        specialSource: sourceTag,
        ownerId,
        team,
        killed: prevHp > 0 && typeof target.hp === 'number' && target.hp <= 0
      });
    }
  }

  _applySplashDamage(cx, cy, splashRawDmg, ap, radiusPx, ownerId, team, targets, callbacks, excludeTargetId = null) {
    if (!Array.isArray(targets) || radiusPx <= 0) return;
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!isValidHostileTarget(t, ownerId, team)) continue;
      if (excludeTargetId !== null && t.id === excludeTargetId) continue;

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
    let baseTier;
    if (typeof target.angle === 'number' && typeof target.frontArmorTier === 'number') {
      const incomingFromDir = shotAngleRad + Math.PI;
      const diff = Math.abs(
        Math.atan2(Math.sin(incomingFromDir - target.angle), Math.cos(incomingFromDir - target.angle))
      );
      const diffDeg = (diff * 180) / Math.PI;
      if (diffDeg <= 60) {
        baseTier = target.frontArmorTier;
      } else if (diffDeg >= 135 && typeof target.rearArmorTier === 'number') {
        baseTier = target.rearArmorTier;
      } else if (typeof target.flankArmorTier === 'number') {
        baseTier = target.flankArmorTier;
      } else {
        baseTier = target.armorTier ?? target.frontArmorTier ?? 2;
      }
    } else {
      baseTier = target.armorTier ?? target.frontArmorTier ?? 2;
    }

    // Apply Chrono-Shear -2 armor tier brittle shatter if active
    const shatter =
      (target.statusEffects?.armorShattered > 0 || target.stasisTimer > 0)
        ? Number(target.armorShatterTiers) || 2
        : 0;
    return Math.max(0, baseTier - shatter);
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

  _spawnSpallSparks(x, y, dirX, dirY) {
    const baseAngle = Math.atan2(dirY, dirX);
    for (let i = 0; i < 4; i++) {
      const spread = (i - 1.5) * 0.22;
      const spd = 120 + i * 25;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(baseAngle + spread) * spd,
        vy: Math.sin(baseAngle + spread) * spd,
        color: PALETTE.cyan,
        ttl: 0.18,
        maxTtl: 0.18
      });
    }
  }

  _addScorchMark(x, y, radiusPx, color) {
    if (this.scorchMarks.length >= 64) {
      this.scorchMarks.shift();
    }
    this.scorchMarks.push({
      x,
      y,
      radiusPx: Math.max(18, radiusPx),
      color: color || PALETTE.amber,
      ttl: 14.0,
      maxTtl: 14.0,
      alpha: 0.65
    });
  }

  _addTrace({
    x1,
    y1,
    x2,
    y2,
    color,
    width = 1.8,
    regime,
    ricochet,
    spalledCover = false,
    specialBehavior = null,
    weaponId,
    ap
  }) {
    const maxTtl = specialBehavior ? 0.20 : ricochet ? 0.22 : regime === 'HITSCAN' ? 0.10 : 0.08;
    const trace = {
      x1,
      y1,
      x2,
      y2,
      color,
      width,
      regime,
      ricochet: Boolean(ricochet),
      spalledCover: Boolean(spalledCover),
      specialBehavior,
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
    if (weapon.hvtGlowColor) return weapon.hvtGlowColor;
    if (weapon.ap >= 5 || weapon.id === 'COIL_SNIPER') return PALETTE.cyan;
    if (weapon.id === 'ANTI_MECH_LAUNCHER') return PALETTE.emerald;
    if (weapon.ap >= 3) return PALETTE.amber;
    return PALETTE.fg;
  }
}
