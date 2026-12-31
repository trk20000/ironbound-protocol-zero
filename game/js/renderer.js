// ============================================================================
// IRONBOUND: PROTOCOL ZERO v2.0 -- Top-5 Global Tier 2.5D Tactical Renderer
// Features:
//  - True 2D Raycasted Line-of-Sight Fog-of-War & Acoustic Sonar Radar Ripples
//  - Live Dynamic CVD Accessibility Palette Sync in Canvas (4 Modes)
//  - Exotic Temporary Contraband Crates, Chain-Lightning, Vortex, Thermite Pools,
//    Chrono-Shear Stasis Beams, Godhammer Sky Lances & Persistent Scorch Decals
//  - Off-Screen Directional Damage Chevrons & Black-Swan Anomaly Weather Tints
// Safe to import in both Browser ES Modules and headless Node.js >=20 tests.
// ============================================================================

const BUILTIN_CVD_PALETTES = {
  default: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#F59E0B',
    cyan: '#06B6D4',
    cyanBright: '#22D3EE',
    crimson: '#EF4444',
    emerald: '#10B981',
    violet: '#C084FC',
  },
  deuteranopia: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#FACC15',
    cyan: '#38BDF8',
    cyanBright: '#7DD3FC',
    crimson: '#EC4899',
    emerald: '#A5F3FC',
    violet: '#E879F9',
  },
  protanopia: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#EAB308',
    cyan: '#60A5FA',
    cyanBright: '#93C5FD',
    crimson: '#F43F5E',
    emerald: '#C084FC',
    violet: '#F472B6',
  },
  tritanopia: {
    bg: '#0B0E14',
    card: '#131924',
    fg: '#E2E8F0',
    titanium: '#94A3B8',
    amber: '#22D3EE',
    cyan: '#2DD4BF',
    cyanBright: '#5EEAD4',
    crimson: '#FB7185',
    emerald: '#A3E635',
    violet: '#FACC15',
  },
};

export class TacticalRenderer {
  constructor(canvas = null, minimapCanvas = null, palette = null, externalCvdPalettes = null) {
    this.canvas = canvas;
    this.ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    this.minimapCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas && typeof minimapCanvas.getContext === 'function'
      ? minimapCanvas.getContext('2d')
      : null;

    this.cvdCatalog = { ...BUILTIN_CVD_PALETTES, ...(externalCvdPalettes || {}) };
    this.cvdMode = 'default';
    this.palette = { ...BUILTIN_CVD_PALETTES.default, ...(palette || {}) };

    this.camera = {
      x: 1200,
      y: 1200,
      zoom: 1,
      shake: 0,
      shakeScale: 1.0,
      offsetX: 0,
      offsetY: 0,
    };

    this.fogOfWarEnabled = true;
    this.sonarEnabled = true;
    this.floatingTexts = [];
    this.effects = [];
    this.scorchDecals = [];
    this.acousticRipples = [];
    this.damageIndicators = [];
    this._rippleCooldowns = new Map();
    this.time = 0;
  }

  setCvdMode(mode = 'default') {
    const key = String(mode || 'default').toLowerCase();
    this.cvdMode = this.cvdCatalog[key] ? key : 'default';
    const selected = this.cvdCatalog[this.cvdMode] || BUILTIN_CVD_PALETTES.default;
    this.palette = {
      ...BUILTIN_CVD_PALETTES.default,
      ...selected,
      cyanBright: selected.cyanBright || selected.cyan || '#22D3EE',
      violet: selected.violet || '#C084FC',
    };
    return this.palette;
  }

  setShakeScale(scale = 1.0) {
    this.camera.shakeScale = Math.max(0, Math.min(1.5, Number(scale) || 0));
  }

  resize(width, height) {
    if (!this.canvas) return;
    this.canvas.width = Math.max(640, Math.floor(width));
    this.canvas.height = Math.max(360, Math.floor(height));
  }

  addShake(amount = 6) {
    this.camera.shake = Math.min(26, this.camera.shake + amount * this.camera.shakeScale);
  }

  addScorch(x, y, radius = 32, kind = 'blast') {
    this.scorchDecals.push({ x, y, radius, kind, alpha: 0.55 });
    if (this.scorchDecals.length > 90) {
      this.scorchDecals.shift();
    }
  }

  addDamageIndicator(fromWorldX, fromWorldY) {
    this.damageIndicators.push({ x: fromWorldX, y: fromWorldY, life: 0.85, maxLife: 0.85 });
  }

  addFloatingText(x, y, text, color = null, duration = 0.95) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color: color || this.palette.amber,
      life: duration,
      maxLife: duration,
    });
  }

  addEffect(effect) {
    const e = {
      type: effect.type || 'ring',
      x: effect.x || 0,
      y: effect.y || 0,
      x2: effect.x2 ?? effect.x ?? 0,
      y2: effect.y2 ?? effect.y ?? 0,
      points: Array.isArray(effect.points) ? effect.points : null,
      radius: effect.radius || 60,
      color: effect.color || this.palette.amber,
      life: effect.duration || 0.45,
      maxLife: effect.duration || 0.45,
    };
    this.effects.push(e);
    if (e.type === 'orbital' || e.type === 'vortex' || e.type === 'thermite') {
      this.addScorch(e.x, e.y, Math.min(75, e.radius * 0.55), e.type);
    }
  }

  updateCamera(targetX, targetY, dt, worldWidth = 2400, worldHeight = 2400) {
    this.time += dt;
    const lerp = Math.min(1, dt * 8.5);
    this.camera.x += (targetX - this.camera.x) * lerp;
    this.camera.y += (targetY - this.camera.y) * lerp;

    this.camera.x = Math.max(200, Math.min(worldWidth - 200, this.camera.x));
    this.camera.y = Math.max(150, Math.min(worldHeight - 150, this.camera.y));

    if (this.camera.shake > 0.1) {
      this.camera.offsetX = (Math.random() - 0.5) * 2 * this.camera.shake;
      this.camera.offsetY = (Math.random() - 0.5) * 2 * this.camera.shake;
      this.camera.shake *= Math.pow(0.04, dt);
    } else {
      this.camera.shake = 0;
      this.camera.offsetX = 0;
      this.camera.offsetY = 0;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }

    for (let i = this.acousticRipples.length - 1; i >= 0; i--) {
      this.acousticRipples[i].life -= dt;
      if (this.acousticRipples[i].life <= 0) this.acousticRipples.splice(i, 1);
    }

    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      this.damageIndicators[i].life -= dt;
      if (this.damageIndicators[i].life <= 0) this.damageIndicators.splice(i, 1);
    }
  }

  screenToWorld(screenX, screenY) {
    const w = this.canvas ? this.canvas.width : 1280;
    const h = this.canvas ? this.canvas.height : 720;
    return {
      x: (screenX - w * 0.5) / this.camera.zoom + this.camera.x,
      y: (screenY - h * 0.5) / this.camera.zoom + this.camera.y,
    };
  }

  worldToScreen(worldX, worldY) {
    const w = this.canvas ? this.canvas.width : 1280;
    const h = this.canvas ? this.canvas.height : 720;
    return {
      x: (worldX - this.camera.x) * this.camera.zoom + w * 0.5 + this.camera.offsetX,
      y: (worldY - this.camera.y) * this.camera.zoom + h * 0.5 + this.camera.offsetY,
    };
  }

  isTargetVisibleToSquad(target, world, squad = [], visionRadiusPx = 760) {
    if (!this.fogOfWarEnabled || !world || !target) return true;
    // Painted, revealed, or LIDAR-tagged units always pierce Fog-of-War!
    if (
      target.painted ||
      target.revealed ||
      target.statusEffects?.laserPaintedTimer > 0 ||
      target.statusEffects?.painted > 0
    ) {
      return true;
    }

    const observers = squad.filter((s) => s && s.alive !== false);
    if (observers.length === 0) return true;

    if (typeof world.isPointVisibleToSquad === 'function') {
      return Boolean(world.isPointVisibleToSquad(target.x, target.y, observers, visionRadiusPx));
    }

    // Fallback LOS raycast against blocksVision walls
    for (const obs of observers) {
      const d = Math.hypot(target.x - obs.x, target.y - obs.y);
      if (d > visionRadiusPx) continue;
      if (typeof world.hasLineOfSight === 'function') {
        if (world.hasLineOfSight(obs.x, obs.y, target.x, target.y)) return true;
      } else if (typeof world.raycast === 'function') {
        const hit = world.raycast(obs.x, obs.y, target.x, target.y, { visionOnly: true });
        if (!hit || !hit.hit) return true;
      } else {
        return true;
      }
    }
    return false;
  }

  render(state) {
    if (!this.ctx || !this.canvas || !state) return;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const {
      world,
      player,
      squad = [],
      enemies = [],
      mechs = [],
      ballistics,
      matchDirector,
      mouseWorld,
    } = state;

    const activeAnomalies = this._getActiveAnomalyIds(matchDirector);
    const isBlackout = activeAnomalies.includes('BLACKOUT_HUNT');
    const isLowG = activeAnomalies.includes('GRAVITY_INVERSION');
    const visionRadiusPx = isBlackout
      ? 430
      : Math.min(820, world?.visibilityRangePx || 820);

    const biome = (world && world.biomePalette) || {};
    ctx.fillStyle = biome.floor || biome.bg || this.palette.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W * 0.5 + this.camera.offsetX, H * 0.5 + this.camera.offsetY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this._drawWorldGridAndBoundary(ctx, world, biome);
    this._drawScorchDecals(ctx);
    this._drawHazards(ctx, world);
    this._drawObjectives(ctx, world);
    this._drawLootCrates(ctx, world);
    this._drawWalls(ctx, world);

    // Filter enemy & hostile mech visibility through 2D LOS Fog-of-War + emit Acoustic Sonar Ripples!
    const visibleEnemies = [];
    for (const e of enemies) {
      if (!e || e.alive === false) continue;
      if (this.isTargetVisibleToSquad(e, world, squad, visionRadiusPx)) {
        visibleEnemies.push(e);
      } else {
        this._maybeEmitAcousticRipple(e);
      }
    }

    const visibleMechs = [];
    for (const m of mechs) {
      if (!m || m.alive === false) continue;
      const isAlly = m.team === 'PLAYER' || m.team === 'player';
      if (isAlly || this.isTargetVisibleToSquad(m, world, squad, visionRadiusPx)) {
        visibleMechs.push(m);
      } else {
        this._maybeEmitAcousticRipple(m, true);
      }
    }

    // 2D Raycasted Fog-of-War Shroud outside Squad LOS Cone
    this._drawFogOfWarMask(ctx, world, player, visionRadiusPx, isBlackout);

    this._drawVaultRoofs(ctx, world, player);
    this._drawDeployables(ctx, squad, visibleEnemies, state.deployables);
    this._drawMechs(ctx, visibleMechs);
    this._drawOperators(ctx, visibleEnemies, true, player);
    this._drawOperators(ctx, squad, false, player);
    this._drawAcousticSonarRipples(ctx);
    this._drawBallistics(ctx, ballistics);
    this._drawEffects(ctx);
    this._drawCollapseRing(ctx, world, matchDirector);
    this._drawFloatingTexts(ctx);

    ctx.restore();

    // Screen-Space Anomaly Atmosphere & Off-Screen Directional Damage Chevrons
    if (isLowG) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.05)';
      ctx.fillRect(0, 0, W, H);
    }
    if (world && world.whiteoutAlpha > 0.01) {
      ctx.fillStyle = `rgba(226, 232, 240, ${Math.min(0.42, world.whiteoutAlpha)})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (player && player.alive !== false) {
      this._drawDirectionalDamageChevrons(ctx, W, H, player);
      if (mouseWorld) {
        this._drawDiegeticReticle(ctx, player, mouseWorld);
      }
    }

    this.renderMinimap(state, visibleEnemies);
  }

  _getActiveAnomalyIds(matchDirector) {
    if (!matchDirector) return [];
    const list = matchDirector.activeAnomalies || matchDirector.anomalies || [];
    if (!Array.isArray(list)) return [];
    return list
      .filter((a) => a && a.active !== false)
      .map((a) => String(typeof a === 'string' ? a : (a.id || a.type || '')).toUpperCase());
  }

  _maybeEmitAcousticRipple(entity, isHeavyMech = false) {
    if (!this.sonarEnabled || !entity) return;
    const speed = Math.hypot(entity.vx || 0, entity.vy || 0);
    const noisy = isHeavyMech || entity.isBoss || speed > 14 || (entity.fireCooldown && entity.fireCooldown > 0.05);
    if (!noisy) return;

    const id = entity.id || `${Math.round(entity.x)}_${Math.round(entity.y)}`;
    const last = this._rippleCooldowns.get(id) || -10;
    if (this.time - last < (isHeavyMech || entity.isBoss ? 0.85 : 1.35)) return;

    this._rippleCooldowns.set(id, this.time);
    this.acousticRipples.push({
      x: entity.x,
      y: entity.y,
      maxRadius: isHeavyMech || entity.isBoss ? 92 : 56,
      heavy: Boolean(isHeavyMech || entity.isBoss),
      life: 1.05,
      maxLife: 1.05,
    });
  }

  _drawFogOfWarMask(ctx, world, player, visionRadiusPx, isBlackout) {
    if (!this.fogOfWarEnabled || !world || !player) return;
    const originX = player.x;
    const originY = player.y;

    let poly = null;
    if (typeof world.computeVisibilityRays === 'function') {
      poly = world.computeVisibilityRays(originX, originY, visionRadiusPx, 72);
    } else if (typeof world.raycast === 'function') {
      poly = [];
      const rays = 64;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        const tx = originX + Math.cos(a) * visionRadiusPx;
        const ty = originY + Math.sin(a) * visionRadiusPx;
        const hit = world.raycast(originX, originY, tx, ty, { visionOnly: true });
        poly.push(hit && hit.hit ? { x: hit.x, y: hit.y } : { x: tx, y: ty });
      }
    }
    if (!Array.isArray(poly) || poly.length < 3) return;

    const ww = world.width || 2400;
    const wh = world.height || 2400;
    ctx.save();
    ctx.fillStyle = isBlackout ? 'rgba(5, 7, 12, 0.72)' : 'rgba(7, 10, 16, 0.44)';
    ctx.beginPath();
    // Outer arena CW rectangle
    ctx.moveTo(-200, -200);
    ctx.lineTo(ww + 200, -200);
    ctx.lineTo(ww + 200, wh + 200);
    ctx.lineTo(-200, wh + 200);
    ctx.closePath();

    // Subtract visibility polygon hole using even-odd winding
    const p0 = poly[0];
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i].x, poly[i].y);
    }
    ctx.closePath();
    ctx.fill('evenodd');

    // Subtle tactical LOS edge trace
    ctx.strokeStyle = isBlackout ? 'rgba(192, 132, 252, 0.22)' : 'rgba(34, 211, 238, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  _drawAcousticSonarRipples(ctx) {
    for (const rp of this.acousticRipples) {
      const t = 1 - Math.max(0, rp.life / rp.maxLife);
      const r = 10 + (rp.maxRadius - 10) * t;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.82);
      ctx.strokeStyle = rp.heavy ? this.palette.amber : this.palette.crimson;
      ctx.lineWidth = rp.heavy ? 2.6 : 1.8;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = rp.heavy ? this.palette.amber : this.palette.crimson;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(rp.heavy ? '((HEAVY SERVO))' : '((ACOUSTIC))', rp.x, rp.y + 3);
      ctx.restore();
    }
  }

  _drawScorchDecals(ctx) {
    for (const sc of this.scorchDecals) {
      ctx.save();
      ctx.globalAlpha = sc.alpha;
      ctx.fillStyle = sc.kind === 'thermite' ? 'rgba(180, 83, 9, 0.45)' : 'rgba(5, 7, 11, 0.65)';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, sc.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawLootCrates(ctx, world) {
    const crates = (world && (world.lootCrates || world.contrabandCrates)) || [];
    for (const c of crates) {
      if (!c || c.looted || c.pickedUp || c.alive === false) continue;
      const glow = c.hvtGlowColor || this.palette.violet;
      const pulse = 1 + 0.16 * Math.sin(this.time * 6);
      ctx.save();
      ctx.translate(c.x, c.y);

      // Pulsing Contraband Beacon Halo
      ctx.beginPath();
      ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();

      // Hexagonal Mythic Prototype Case
      ctx.rotate(this.time * 1.4);
      ctx.fillStyle = '#1E1030';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = glow;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      const label = c.weaponName || c.weaponId || c.name || 'PROTOTYPE';
      ctx.fillText(`[*] [G] ${label}`, c.x, c.y - 26);
      ctx.restore();
    }
  }

  _drawWorldGridAndBoundary(ctx, world, biome) {
    if (!world) return;
    const ww = world.width || 2400;
    const wh = world.height || 2400;

    ctx.strokeStyle = biome.grid || 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= ww; x += 100) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, wh);
    }
    for (let y = 0; y <= wh; y += 100) {
      ctx.moveTo(0, y);
      ctx.lineTo(ww, y);
    }
    ctx.stroke();

    ctx.strokeStyle = biome.accent || this.palette.amber;
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, ww, wh);
  }

  _drawHazards(ctx, world) {
    if (!world) return;
    const hazards = Array.isArray(world.hazards) ? world.hazards : [];
    for (const h of hazards) {
      if (h.active === false && !h.preview) continue;
      ctx.save();
      const kind = (h.type || h.kind || '').toLowerCase();
      const hx = h.x ?? 0;
      const hy = h.y ?? 0;

      if (h.w && h.h) {
        if (kind.includes('train')) {
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = this.palette.amber;
          ctx.lineWidth = 3;
          ctx.fillRect(hx, hy, h.w, h.h);
          ctx.strokeRect(hx, hy, h.w, h.h);
          ctx.fillStyle = this.palette.amber;
          ctx.font = 'bold 12px monospace';
          ctx.fillText('MAG-LEV ZERO-TRAIN', hx + 10, hy + h.h * 0.5 + 4);
        } else if (kind.includes('slag') || kind.includes('lava') || kind.includes('magma') || kind.includes('exhaust') || kind.includes('thermite')) {
          const pulse = 0.55 + 0.2 * Math.sin(this.time * 5);
          ctx.fillStyle = h.active === false
            ? 'rgba(245, 158, 11, 0.10)'
            : `rgba(234, 88, 12, ${pulse})`;
          ctx.fillRect(hx, hy, h.w, h.h);
          ctx.strokeStyle = this.palette.amber;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(hx, hy, h.w, h.w ? h.h : h.w);
        } else {
          ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
          ctx.strokeStyle = this.palette.cyan;
          ctx.fillRect(hx, hy, h.w, h.h);
          ctx.strokeRect(hx, hy, h.w, h.h);
        }
      } else {
        const r = h.radius || 90;
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        if (kind.includes('vortex') || kind.includes('singularity')) {
          ctx.fillStyle = 'rgba(168, 85, 247, 0.26)';
          ctx.strokeStyle = this.palette.violet;
        } else if (kind.includes('thermite') || kind.includes('magma')) {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.34)';
          ctx.strokeStyle = this.palette.amber;
        } else if (kind.includes('lowg') || kind.includes('gravity')) {
          ctx.fillStyle = 'rgba(6, 182, 212, 0.10)';
          ctx.strokeStyle = this.palette.cyanBright;
        } else if (kind.includes('ice') || kind.includes('cryo')) {
          ctx.fillStyle = (h.broken || h.cracked) ? 'rgba(14, 116, 144, 0.42)' : 'rgba(186, 230, 253, 0.18)';
          ctx.strokeStyle = '#38BDF8';
        } else if (kind.includes('sync') || kind.includes('pad') || kind.includes('cipher')) {
          ctx.fillStyle = h.synced || h.occupied ? 'rgba(16, 185, 129, 0.25)' : 'rgba(192, 132, 252, 0.16)';
          ctx.strokeStyle = h.synced || h.occupied ? this.palette.emerald : this.palette.violet;
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.strokeStyle = this.palette.crimson;
        }
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawObjectives(ctx, world) {
    if (!world) return;

    const relays = world.tWattRelays || [];
    for (const r of relays) {
      const rx = r.x ?? 0;
      const ry = r.y ?? 0;
      const rad = r.radius || 55;
      const owned = r.ownerTeam === 'PLAYER' || r.owner === 'PLAYER' || r.owner === 'player' || r.captured;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fillStyle = owned ? 'rgba(6, 182, 212, 0.14)' : 'rgba(245, 158, 11, 0.09)';
      ctx.strokeStyle = owned ? this.palette.cyan : this.palette.amber;
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = owned ? this.palette.cyanBright : this.palette.amber;
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(owned ? 'T-WATT RELAY [LINKED]' : 'T-WATT RELAY', rx, ry - rad - 6);
      ctx.restore();
    }

    const bunkers = world.encryptedBunkers || [];
    for (const b of bunkers) {
      const bx = b.x ?? 0;
      const by = b.y ?? 0;
      const open = b.opened || b.unlocked || b.looted;
      ctx.save();
      ctx.fillStyle = open ? 'rgba(19, 25, 36, 0.6)' : 'rgba(6, 182, 212, 0.18)';
      ctx.strokeStyle = open ? '#475569' : this.palette.cyanBright;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.rect(bx - 28, by - 28, 56, 56);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = open ? '#64748B' : this.palette.cyanBright;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(open ? 'BUNKER LOOTED' : `ENCRYPTED AC [+${b.acReward || 35}]`, bx, by - 35);
      ctx.restore();
    }

    const extracts = world.extractionZones || [];
    for (const ex of extracts) {
      const zx = ex.x ?? 0;
      const zy = ex.y ?? 0;
      const rad = ex.radius || 85;
      const active = ex.active !== false;
      ctx.save();
      ctx.beginPath();
      ctx.arc(zx, zy, rad, 0, Math.PI * 2);
      ctx.fillStyle = active ? 'rgba(16, 185, 129, 0.14)' : 'rgba(100, 116, 139, 0.07)';
      ctx.strokeStyle = active ? this.palette.emerald : '#475569';
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? this.palette.emerald : '#64748B';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(active ? 'EXTRACTION BEACON [ACTIVE]' : 'EXTRACT [LOCKED UNTIL PH.3]', zx, zy + 4);
      ctx.restore();
    }

    const vaults = world.zpcVaults || [];
    for (const v of vaults) {
      const vx = v.w ? v.x + v.w * 0.5 : v.x;
      const vy = v.h ? v.y + v.h * 0.5 : v.y;
      const cores = v.coresRemaining ?? v.cores ?? (v.looted ? 0 : 1);
      if (cores > 0) {
        ctx.save();
        ctx.translate(vx, vy);
        ctx.rotate(this.time * 1.8);
        ctx.fillStyle = this.palette.amber;
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2;
        ctx.fillRect(-11, -11, 22, 22);
        ctx.strokeRect(-11, -11, 22, 22);
        ctx.restore();
      }
    }
  }

  _drawWalls(ctx, world) {
    if (!world || !Array.isArray(world.walls)) return;
    const biome = world.biomePalette || {};
    const tierColors = {
      1: biome.wallTier1 || '#283548',
      2: biome.wallTier2 || '#334155',
      3: biome.wallTier3 || '#475569',
      4: biome.wallTier4 || '#0F172A',
    };
    const tierBorders = {
      1: '#64748B',
      2: '#94A3B8',
      3: '#CBD5E1',
      4: this.palette.amber,
    };
    for (const w of world.walls) {
      if (w.destroyed || (w.destructible && w.hp <= 0)) continue;
      const tier = w.tier || 2;
      ctx.fillStyle = tierColors[tier] || '#334155';
      ctx.strokeStyle = tierBorders[tier] || '#94A3B8';
      ctx.lineWidth = tier === 4 ? 2.5 : 1.5;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      if (w.destructible && w.maxHp && w.hp < w.maxHp * 0.75) {
        ctx.strokeStyle = this.palette.crimson;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w.x + w.w * 0.2, w.y + w.h * 0.2);
        ctx.lineTo(w.x + w.w * 0.55, w.y + w.h * 0.6);
        ctx.lineTo(w.x + w.w * 0.8, w.y + w.h * 0.4);
        ctx.stroke();
      }
    }
  }

  _drawVaultRoofs(ctx, world, player) {
    if (!world || !Array.isArray(world.zpcVaults)) return;
    for (const v of world.zpcVaults) {
      const rx = v.w ? v.x : (v.x - (v.radius || 90));
      const ry = v.h ? v.y : (v.y - (v.radius || 90));
      const rw = v.w || (v.radius || 90) * 2;
      const rh = v.h || (v.radius || 90) * 2;

      const inside = player && player.x >= rx && player.x <= rx + rw && player.y >= ry && player.y <= ry + rh;
      ctx.save();
      ctx.fillStyle = inside ? 'rgba(11, 14, 20, 0.14)' : 'rgba(19, 25, 36, 0.52)';
      ctx.strokeStyle = this.palette.amber;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 4]);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);

      ctx.fillStyle = this.palette.amber;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      const cores = v.coresRemaining ?? v.cores ?? (v.looted ? 0 : 1);
      ctx.fillText(`ZPC VAULT [<2.6m INFANTRY ONLY] // CORES: ${cores}`, rx + rw * 0.5, ry - 7);
      ctx.restore();
    }
  }

  _drawDeployables(ctx, squad = [], enemies = [], worldDeployables = []) {
    const all = [...(worldDeployables || [])];
    for (const op of [...squad, ...enemies]) {
      if (op && Array.isArray(op.deployables)) all.push(...op.deployables);
    }
    for (const d of all) {
      if (!d || d.alive === false || d.hp <= 0) continue;
      ctx.save();
      ctx.translate(d.x, d.y);
      const isAlly = d.team === 'PLAYER' || d.team === 'player';
      const col = isAlly ? this.palette.cyanBright : this.palette.crimson;
      const kind = (d.type || d.kind || '').toLowerCase();

      if (kind.includes('dome') || kind.includes('aps') || kind.includes('field')) {
        ctx.beginPath();
        ctx.arc(0, 0, d.radius || 85, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(6, 182, 212, 0.10)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#131924';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.rotate(d.angle || 0);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(16, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawMechs(ctx, mechs = []) {
    for (const m of mechs) {
      if (!m || m.alive === false || m.hp <= 0) continue;
      const effectiveTeam = m.hijackedTeam || m.team;
      const isAlly = effectiveTeam === 'PLAYER' || effectiveTeam === 'player';
      const accent = isAlly ? this.palette.amber : this.palette.crimson;
      const r = m.radius || 30;
      ctx.save();
      ctx.translate(m.x, m.y);

      if (m.siegeAnchored || m.fobActive) {
        ctx.beginPath();
        ctx.arc(0, 0, 125, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.09)';
        ctx.strokeStyle = this.palette.emerald;
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.rotate(m.angle || 0);

      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r * 1.05, -r * 0.65);
      ctx.lineTo(r * 1.25, 0);
      ctx.lineTo(r * 1.05, r * 0.65);
      ctx.lineTo(-r * 0.95, r * 0.85);
      ctx.lineTo(-r * 1.15, 0);
      ctx.lineTo(-r * 0.95, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.42);
      ctx.lineTo(r * 1.65, -r * 0.42);
      ctx.moveTo(r * 0.4, r * 0.42);
      ctx.lineTo(r * 1.65, r * 0.42);
      ctx.stroke();

      ctx.fillStyle = isAlly ? this.palette.cyanBright : this.palette.crimson;
      ctx.fillRect(r * 0.15, -r * 0.35, r * 0.45, r * 0.7);

      if (m.vortexShieldActive || m.shieldActive) {
        ctx.strokeStyle = this.palette.cyanBright;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, r + 14, -0.85, 0.85);
        ctx.stroke();
      }
      ctx.restore();

      const hpPct = Math.max(0, Math.min(1, m.hp / (m.maxHp || 4800)));
      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(-34, -r - 18, 68, 7);
      ctx.fillStyle = accent;
      ctx.fillRect(-34, -r - 18, 68 * hpPct, 7);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const label = m.frameType || m.type || 'MECH';
      ctx.fillText(
        isAlly ? (m.pilotId ? `[${label}]` : `[V] ${label}`) : `[F-RODEO] ${label}`,
        0,
        -r - 22
      );
      ctx.restore();
    }
  }

  _drawOperators(ctx, list = [], isEnemy = false, player = null) {
    for (const op of list) {
      if (!op || op.alive === false) continue;
      if (op.inMechId) continue;
      if (op.cloaked && isEnemy && !op.painted && !(op.statusEffects?.laserPaintedTimer > 0)) {
        ctx.globalAlpha = 0.22;
      }

      const r = op.radius || (op.isBoss ? 40 : 15);
      const isPlayer = player && op.id === player.id;
      const holdsContraband = Boolean(op.tempWeapon || op.isContrabandHvt);
      const baseCol = isEnemy
        ? (holdsContraband ? this.palette.violet : op.isBoss ? this.palette.amber : this.palette.crimson)
        : (isPlayer ? this.palette.amber : this.palette.cyan);

      ctx.save();
      ctx.translate(op.x, op.y);

      // Mythic Contraband HVT Aura Ring (stealable exotic weapon!)
      if (holdsContraband) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
        ctx.strokeStyle = this.palette.violet;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // ZPC Carrier EM Ping Ring
      if ((op.zpcCarried || 0) > 0) {
        const pingR = r + 6 + ((this.time * 24) % 22);
        ctx.beginPath();
        ctx.arc(0, 0, pingR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Laser-Painted Target Diamond (Recon Painted Sky Combo!)
      if (op.painted || (op.statusEffects && (op.statusEffects.painted > 0 || op.statusEffects.laserPaintedTimer > 0))) {
        ctx.save();
        ctx.rotate(this.time * 2.5);
        ctx.strokeStyle = this.palette.cyanBright;
        ctx.lineWidth = 2;
        ctx.strokeRect(-r - 8, -r - 8, (r + 8) * 2, (r + 8) * 2);
        ctx.restore();
      }

      if (op.downed) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
        ctx.strokeStyle = this.palette.crimson;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.save();
      ctx.rotate(op.angle || 0);

      ctx.fillStyle = '#131924';
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = isPlayer ? 3 : 2.2;
      ctx.beginPath();
      if (op.isBoss) {
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.arc(0, 0, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = op.useTempWeaponActive && op.tempWeapon ? this.palette.violet : '#E2E8F0';
      ctx.lineWidth = op.isBoss ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, 0);
      ctx.lineTo(r + (op.isBoss ? 22 : 12), 0);
      ctx.stroke();

      const shieldOn = op.shieldActive || (op.statusEffects && op.statusEffects.shield > 0);
      if (shieldOn) {
        ctx.strokeStyle = this.palette.cyanBright;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 10, -0.95, 0.95);
        ctx.stroke();
      }
      ctx.restore();

      const maxHp = op.maxHp || 100;
      const hpPct = Math.max(0, Math.min(1, (op.hp || 0) / maxHp));
      const bw = op.isBoss ? 86 : 32;
      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(-bw * 0.5, -r - 12, bw, 5);
      ctx.fillStyle = isEnemy ? (holdsContraband ? this.palette.violet : this.palette.crimson) : (isPlayer ? this.palette.amber : this.palette.cyanBright);
      ctx.fillRect(-bw * 0.5, -r - 12, bw * hpPct, 5);

      if (op.isBoss || !isEnemy || holdsContraband) {
        ctx.fillStyle = holdsContraband && isEnemy ? this.palette.violet : '#E2E8F0';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        const tag = holdsContraband && isEnemy ? `[*] HVT [${op.tempWeapon?.name || 'PROTOTYPE'}]` : (op.name || op.roleId || 'UNIT');
        ctx.fillText(tag, 0, -r - 16);
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  _drawBallistics(ctx, ballistics) {
    if (!ballistics) return;

    // Persistent ballistic scorch marks from ballistics.js
    for (const sc of ballistics.scorchMarks || []) {
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, Math.min(0.65, sc.alpha ?? 0.45));
      ctx.fillStyle = sc.color || 'rgba(5, 7, 11, 0.72)';
      ctx.beginPath();
      ctx.arc(sc.x || 0, sc.y || 0, sc.radius || 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // M-404 Hellbore burning Thermite Pools
    for (const tp of ballistics.thermitePools || []) {
      const t = Math.max(0.2, Math.min(1, (tp.ttl ?? 1) / (tp.maxTtl || 4)));
      ctx.save();
      ctx.globalAlpha = 0.55 * t;
      ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.strokeStyle = this.palette.amber;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tp.x || 0, tp.y || 0, tp.radius || 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // XR-99 Singularity Vortex Fields
    for (const vf of ballistics.vortexFields || []) {
      const r = vf.radius || 110;
      const pulse = 0.75 + 0.25 * Math.sin(this.time * 12);
      ctx.save();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
      ctx.strokeStyle = this.palette.violet;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(vf.x || 0, vf.y || 0, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // ARC-7 Chain-Tempest Tesla Lightning Arcs
    for (const arc of ballistics.lightningArcs || []) {
      const pts = arc.points || (arc.x1 !== undefined ? [{ x: arc.x1, y: arc.y1 }, { x: arc.x2, y: arc.y2 }] : null);
      if (!pts || pts.length < 2) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, Math.min(1, (arc.ttl ?? 0.2) / (arc.maxTtl || 0.25)));
      ctx.strokeStyle = arc.color || this.palette.cyanBright;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();
    }

    // OMEGA-1 Godhammer Micro-Orbital Sky Lances
    for (const lance of ballistics.orbitalLances || []) {
      const lx = lance.x || 0;
      const ly = lance.y || 0;
      const r = lance.radius || 75;
      ctx.save();
      if (lance.detonated || (lance.delay ?? 0) <= 0) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.38)';
        ctx.fillRect(lx - 24, ly - 800, 48, 800);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(lx - 8, ly - 800, 16, 800);
      }
      ctx.strokeStyle = this.palette.amber;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const traces = ballistics.traces || [];
    for (const t of traces) {
      const alpha = t.alpha ?? Math.max(0.15, (t.ttl ?? t.life ?? 0.08) / (t.maxTtl || t.maxLife || 0.1));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.strokeStyle = t.color || (t.team === 'ENEMY' || t.team === 'enemy' ? this.palette.crimson : this.palette.cyanBright);
      ctx.lineWidth = t.width || 2;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.restore();
    }

    const sparks = ballistics.sparks || [];
    for (const sp of sparks) {
      const sAlpha = sp.alpha ?? Math.max(0.2, (sp.ttl ?? 0.1) / (sp.maxTtl || 0.2));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, sAlpha));
      ctx.fillStyle = sp.color || this.palette.amber;
      ctx.fillRect((sp.x || 0) - 2, (sp.y || 0) - 2, 4, 4);
      ctx.restore();
    }

    const projs = ballistics.projectiles || [];
    for (const p of projs) {
      const isEnemy = p.team === 'ENEMY' || p.team === 'enemy';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? Math.atan2(p.vy || 0, p.vx || 1));
      ctx.fillStyle = p.color || (p.isExotic || p.specialBehavior ? this.palette.violet : (isEnemy ? this.palette.crimson : this.palette.amber));
      const len = p.isExotic ? 20 : 16;
      ctx.fillRect(-len * 0.5, -2.5, len, 5);
      ctx.restore();
    }
  }

  _drawEffects(ctx) {
    for (const e of this.effects) {
      const t = 1 - Math.max(0, e.life / e.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (e.type === 'orbital') {
        const beamW = Math.max(6, (1 - t) * 58);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.fillRect(e.x - beamW, e.y - 900, beamW * 2, 900);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(e.x - beamW * 0.35, e.y - 900, beamW * 0.7, 900);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (0.4 + 0.6 * t), 0, Math.PI * 2);
        ctx.strokeStyle = this.palette.amber;
        ctx.lineWidth = 4;
        ctx.stroke();
      } else if (e.type === 'vortex') {
        ctx.strokeStyle = this.palette.violet;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (1 - 0.65 * t), 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.type === 'lightning' && Array.isArray(e.points) && e.points.length >= 2) {
        ctx.strokeStyle = e.color || this.palette.cyanBright;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(e.points[0].x, e.points[0].y);
        for (let i = 1; i < e.points.length; i++) {
          ctx.lineTo(e.points[i].x, e.points[i].y);
        }
        ctx.stroke();
      } else if (e.type === 'beam') {
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x2, e.y2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (0.25 + 0.75 * t), 0, Math.PI * 2);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawCollapseRing(ctx, world, matchDirector) {
    if (!matchDirector || !world) return;
    const r = matchDirector.collapseRadius;
    if (!r || r >= Math.max(world.width, world.height)) return;
    const cx = matchDirector.collapseCenterX ?? world.width * 0.5;
    const cy = matchDirector.collapseCenterY ?? world.height * 0.5;

    ctx.save();
    ctx.strokeStyle = this.palette.crimson;
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawFloatingTexts(ctx) {
    ctx.save();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  _drawDirectionalDamageChevrons(ctx, W, H, player) {
    const cx = W * 0.5;
    const cy = H * 0.5;
    for (const ind of this.damageIndicators) {
      const ang = Math.atan2(ind.y - player.y, ind.x - player.x);
      const alpha = Math.max(0, ind.life / ind.maxLife);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = this.palette.crimson;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 88, -0.32, 0.32);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawDiegeticReticle(ctx, player, mouseWorld) {
    const s = this.worldToScreen(mouseWorld.x, mouseWorld.y);
    const heat = Math.max(0, Math.min(100, player.heat || 0));
    const inPurgeWindow = heat >= 90 && heat <= 99 && !player.overheated;
    const usingTemp = Boolean(player.useTempWeaponActive && player.tempWeapon);

    ctx.save();
    ctx.translate(s.x, s.y);

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 26, -0.8, 0.8);
    ctx.stroke();

    if (heat > 1) {
      ctx.strokeStyle = player.overheated
        ? this.palette.crimson
        : inPurgeWindow
          ? this.palette.cyanBright
          : this.palette.amber;
      ctx.beginPath();
      const span = 1.6 * (heat / 100);
      ctx.arc(0, 0, 26, 0.8 - span, 0.8);
      ctx.stroke();
    }

    // Left Exotic Prototype Burn-In Arc when wielding a Temporary Contraband Weapon!
    if (usingTemp) {
      const maxShots = player.tempWeapon.durabilityShots || 20;
      const remPct = Math.max(0, Math.min(1, (player.tempAmmo ?? maxShots) / maxShots));
      ctx.strokeStyle = this.palette.violet;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 26, Math.PI - 0.8 * remPct, Math.PI + 0.8 * remPct);
      ctx.stroke();
    }

    ctx.strokeStyle = usingTemp ? this.palette.violet : '#E2E8F0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0); ctx.lineTo(14, 0);
    ctx.moveTo(0, -14); ctx.lineTo(0, -5);
    ctx.moveTo(0, 5); ctx.lineTo(0, 14);
    ctx.stroke();

    ctx.fillStyle = usingTemp ? this.palette.violet : (inPurgeWindow ? this.palette.cyanBright : this.palette.amber);
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderMinimap(state, visibleEnemies = null) {
    if (!this.miniCtx || !this.minimapCanvas || !state || !state.world) return;
    const ctx = this.miniCtx;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;
    const world = state.world;
    const sx = mw / (world.width || 2400);
    const sy = mh / (world.height || 2400);

    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, mw, mh);

    ctx.fillStyle = '#1E293B';
    for (const w of world.walls || []) {
      if (w.destroyed || (w.destructible && w.hp <= 0)) continue;
      ctx.fillRect(w.x * sx, w.y * sy, Math.max(1.5, w.w * sx), Math.max(1.5, w.h * sy));
    }

    ctx.fillStyle = this.palette.amber;
    for (const v of world.zpcVaults || []) {
      const vx = (v.w ? v.x + v.w * 0.5 : v.x) * sx;
      const vy = (v.h ? v.y + v.h * 0.5 : v.y) * sy;
      ctx.fillRect(vx - 3, vy - 3, 6, 6);
    }

    // Contraband Crates on Minimap
    ctx.fillStyle = this.palette.violet;
    for (const c of world.lootCrates || []) {
      if (!c || c.looted || c.pickedUp) continue;
      ctx.fillRect(c.x * sx - 3, c.y * sy - 3, 6, 6);
    }

    ctx.strokeStyle = this.palette.emerald;
    ctx.lineWidth = 1.5;
    for (const ex of world.extractionZones || []) {
      ctx.beginPath();
      ctx.arc(ex.x * sx, ex.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Only show LOS-visible or painted enemies on minimap (respects Fog-of-War!)
    const enemySet = visibleEnemies || (state.enemies || []);
    ctx.fillStyle = this.palette.crimson;
    for (const e of enemySet) {
      if (!e || e.alive === false) continue;
      const sz = e.isBoss ? 6 : 3;
      ctx.fillRect(e.x * sx - sz * 0.5, e.y * sy - sz * 0.5, sz, sz);
    }

    ctx.strokeStyle = this.palette.amber;
    for (const m of state.mechs || []) {
      if (!m || m.alive === false) continue;
      if (m.team !== 'PLAYER' && !this.isTargetVisibleToSquad(m, world, state.squad)) continue;
      ctx.strokeRect(m.x * sx - 3.5, m.y * sy - 3.5, 7, 7);
    }

    for (const s of state.squad || []) {
      if (!s || s.alive === false) continue;
      const isPlayer = state.player && s.id === state.player.id;
      ctx.fillStyle = isPlayer ? '#FFFFFF' : this.palette.cyanBright;
      ctx.beginPath();
      ctx.arc(s.x * sx, s.y * sy, isPlayer ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (state.matchDirector && state.matchDirector.collapseRadius) {
      const cx = (state.matchDirector.collapseCenterX ?? world.width * 0.5) * sx;
      const cy = (state.matchDirector.collapseCenterY ?? world.height * 0.5) * sy;
      ctx.strokeStyle = this.palette.crimson;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, state.matchDirector.collapseRadius * sx, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
