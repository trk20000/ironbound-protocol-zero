// ============================================================================
// IRONBOUND: PROTOCOL ZERO — 60 FPS Tactical 2.5D Canvas & Minimap Renderer
// Safe to import in both Browser ES Modules and headless Node.js >=20 tests.
// ============================================================================

const DEFAULT_PALETTE = {
  bg: '#0B0E14',
  card: '#131924',
  fg: '#E2E8F0',
  titanium: '#94A3B8',
  amber: '#F59E0B',
  cyan: '#06B6D4',
  crimson: '#EF4444',
  emerald: '#10B981',
};

export class TacticalRenderer {
  constructor(canvas = null, minimapCanvas = null, palette = DEFAULT_PALETTE) {
    this.canvas = canvas;
    this.ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    this.minimapCanvas = minimapCanvas;
    this.miniCtx = minimapCanvas && typeof minimapCanvas.getContext === 'function'
      ? minimapCanvas.getContext('2d')
      : null;
    this.palette = { ...DEFAULT_PALETTE, ...(palette || {}) };

    this.camera = {
      x: 1200,
      y: 1200,
      zoom: 1,
      shake: 0,
      offsetX: 0,
      offsetY: 0,
    };

    this.floatingTexts = [];
    this.effects = [];
    this.time = 0;
  }

  resize(width, height) {
    if (!this.canvas) return;
    this.canvas.width = Math.max(640, Math.floor(width));
    this.canvas.height = Math.max(360, Math.floor(height));
  }

  addShake(amount = 6) {
    this.camera.shake = Math.min(24, this.camera.shake + amount);
  }

  addFloatingText(x, y, text, color = '#F59E0B', duration = 0.95) {
    this.floatingTexts.push({ x, y, text, color, life: duration, maxLife: duration });
  }

  addEffect(effect) {
    this.effects.push({
      type: effect.type || 'ring',
      x: effect.x || 0,
      y: effect.y || 0,
      x2: effect.x2 ?? effect.x ?? 0,
      y2: effect.y2 ?? effect.y ?? 0,
      radius: effect.radius || 60,
      color: effect.color || '#F59E0B',
      life: effect.duration || 0.45,
      maxLife: effect.duration || 0.45,
    });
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

  render(state) {
    if (!this.ctx || !this.canvas || !state) return;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const { world, player, squad = [], enemies = [], mechs = [], ballistics, matchDirector, mouseWorld } = state;

    const biome = (world && world.biomePalette) || {};
    ctx.fillStyle = biome.floor || biome.bg || this.palette.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W * 0.5 + this.camera.offsetX, H * 0.5 + this.camera.offsetY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this._drawWorldGridAndBoundary(ctx, world, biome);
    this._drawHazards(ctx, world);
    this._drawObjectives(ctx, world, player);
    this._drawWalls(ctx, world);
    this._drawVaultRoofs(ctx, world, player);
    this._drawDeployables(ctx, squad, enemies, state.deployables);
    this._drawMechs(ctx, mechs, player);
    this._drawOperators(ctx, enemies, true, player);
    this._drawOperators(ctx, squad, false, player);
    this._drawBallistics(ctx, ballistics);
    this._drawEffects(ctx);
    this._drawCollapseRing(ctx, world, matchDirector);
    this._drawFloatingTexts(ctx);

    ctx.restore();

    // Screen-space diegetic crosshair & heat/hitscan rings around mouse cursor
    if (mouseWorld && player && player.alive !== false) {
      this._drawDiegeticReticle(ctx, player, mouseWorld);
    }

    // Whiteout / Environmental Vignette Overlay
    if (world && world.whiteoutAlpha > 0.01) {
      ctx.fillStyle = `rgba(226, 232, 240, ${Math.min(0.45, world.whiteoutAlpha)})`;
      ctx.fillRect(0, 0, W, H);
    }

    this.renderMinimap(state);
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

    // Arena boundary hazard frame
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
        // Rectangular hazard (molten slag channel, exhaust trench, airlock, train!)
        if (kind.includes('train')) {
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 3;
          ctx.fillRect(hx, hy, h.w, h.h);
          ctx.strokeRect(hx, hy, h.w, h.h);
          ctx.fillStyle = '#F59E0B';
          ctx.font = 'bold 12px monospace';
          ctx.fillText('MAG-LEV ZERO-TRAIN', hx + 10, hy + h.h * 0.5 + 4);
        } else if (kind.includes('slag') || kind.includes('lava') || kind.includes('exhaust')) {
          const pulse = 0.55 + 0.2 * Math.sin(this.time * 5);
          ctx.fillStyle = h.active === false
            ? 'rgba(245, 158, 11, 0.10)'
            : `rgba(234, 88, 12, ${pulse})`;
          ctx.fillRect(hx, hy, h.w, h.h);
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(hx, hy, h.w, h.h);
        } else {
          ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
          ctx.strokeStyle = '#06B6D4';
          ctx.fillRect(hx, hy, h.w, h.h);
          ctx.strokeRect(hx, hy, h.w, h.h);
        }
      } else {
        const r = h.radius || 90;
        ctx.beginPath();
        ctx.arc(hx, hy, r, 0, Math.PI * 2);
        if (kind.includes('lowg') || kind.includes('gravity')) {
          ctx.fillStyle = 'rgba(6, 182, 212, 0.10)';
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        } else if (kind.includes('ice') || kind.includes('cryo')) {
          ctx.fillStyle = (h.broken || h.cracked) ? 'rgba(14, 116, 144, 0.42)' : 'rgba(186, 230, 253, 0.18)';
          ctx.strokeStyle = '#38BDF8';
        } else if (kind.includes('sync') || kind.includes('pad')) {
          ctx.fillStyle = h.synced || h.occupied ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.15)';
          ctx.strokeStyle = h.synced || h.occupied ? '#10B981' : '#F59E0B';
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
          ctx.strokeStyle = '#EF4444';
        }
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawObjectives(ctx, world, player) {
    if (!world) return;

    // 1. T-Watt Power Relays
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
      ctx.strokeStyle = owned ? '#06B6D4' : '#F59E0B';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = owned ? '#22D3EE' : '#F59E0B';
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(owned ? 'T-WATT RELAY [LINKED]' : 'T-WATT RELAY', rx, ry - rad - 6);
      ctx.restore();
    }

    // 2. Dual-Key Encrypted Orbital Bunkers (Earnable Aegis Credits!)
    const bunkers = world.encryptedBunkers || [];
    for (const b of bunkers) {
      const bx = b.x ?? 0;
      const by = b.y ?? 0;
      const open = b.opened || b.unlocked || b.looted;
      ctx.save();
      ctx.fillStyle = open ? 'rgba(19, 25, 36, 0.6)' : 'rgba(6, 182, 212, 0.18)';
      ctx.strokeStyle = open ? '#475569' : '#22D3EE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.rect(bx - 28, by - 28, 56, 56);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = open ? '#64748B' : '#22D3EE';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(open ? 'BUNKER LOOTED' : `ENCRYPTED AC [+${b.acReward || 35}]`, bx, by - 35);
      ctx.restore();
    }

    // 3. Extraction Drop-Ship Zones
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
      ctx.strokeStyle = active ? '#10B981' : '#475569';
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? '#34D399' : '#64748B';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(active ? 'EXTRACTION BEACON [ACTIVE]' : 'EXTRACT [LOCKED UNTIL PH.3]', zx, zy + 4);
      ctx.restore();
    }

    // 4. ZPC Vault Cores inside <2.6m Vaults
    const vaults = world.zpcVaults || [];
    for (const v of vaults) {
      const vx = v.w ? v.x + v.w * 0.5 : v.x;
      const vy = v.h ? v.y + v.h * 0.5 : v.y;
      const cores = v.coresRemaining ?? v.cores ?? (v.looted ? 0 : 1);
      if (cores > 0) {
        ctx.save();
        ctx.translate(vx, vy);
        ctx.rotate(this.time * 1.8);
        ctx.fillStyle = '#F59E0B';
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
    const tierColors = {
      1: '#283548',
      2: '#334155',
      3: '#475569',
      4: '#0F172A',
    };
    const tierBorders = {
      1: '#64748B',
      2: '#94A3B8',
      3: '#CBD5E1',
      4: '#F59E0B',
    };
    for (const w of world.walls) {
      if (w.destroyed || (w.destructible && w.hp <= 0)) continue;
      const tier = w.tier || 2;
      ctx.fillStyle = tierColors[tier] || '#334155';
      ctx.strokeStyle = tierBorders[tier] || '#94A3B8';
      ctx.lineWidth = tier === 4 ? 2.5 : 1.5;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      // Fracture cracks on damaged destructible cover
      if (w.destructible && w.maxHp && w.hp < w.maxHp * 0.75) {
        ctx.strokeStyle = '#EF4444';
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
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 4]);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);

      ctx.fillStyle = '#F59E0B';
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
      const isAlly = d.team !== 'ENEMY' && d.team !== 'enemy';
      const col = isAlly ? '#22D3EE' : '#EF4444';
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

  _drawMechs(ctx, mechs = [], player) {
    for (const m of mechs) {
      if (!m || m.alive === false || m.hp <= 0) continue;
      const isAlly = m.team !== 'ENEMY' && m.team !== 'enemy';
      const accent = isAlly ? '#F59E0B' : '#EF4444';
      const r = m.radius || 30;
      ctx.save();
      ctx.translate(m.x, m.y);

      // Siege Anchor FOB / Shield Dome aura
      if (m.siegeAnchored || m.fobActive) {
        ctx.beginPath();
        ctx.arc(0, 0, 125, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.09)';
        ctx.strokeStyle = '#10B981';
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.rotate(m.angle || 0);

      // Heavy angular Vanguard Frame chassis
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

      // Twin Autocannon / Dorsal Railgun barrels
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -r * 0.42);
      ctx.lineTo(r * 1.65, -r * 0.42);
      ctx.moveTo(r * 0.4, r * 0.42);
      ctx.lineTo(r * 1.65, r * 0.42);
      ctx.stroke();

      // Cockpit visor slit
      ctx.fillStyle = isAlly ? '#22D3EE' : '#EF4444';
      ctx.fillRect(r * 0.15, -r * 0.35, r * 0.45, r * 0.7);

      // Directional Vortex Shield if active
      if (m.vortexShieldActive || m.shieldActive) {
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, r + 14, -0.85, 0.85);
        ctx.stroke();
      }
      ctx.restore();

      // Mech HP & Label bar
      const hpPct = Math.max(0, Math.min(1, m.hp / (m.maxHp || 4800)));
      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(-34, -r - 18, 68, 7);
      ctx.fillStyle = accent;
      ctx.fillRect(-34, -r - 18, 68 * hpPct, 7);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const label = m.frameType || m.type || 'MECH';
      ctx.fillText(m.pilotId ? `[${label}]` : `[V] ${label}`, 0, -r - 22);
      ctx.restore();
    }
  }

  _drawOperators(ctx, list = [], isEnemy = false, player = null) {
    for (const op of list) {
      if (!op || op.alive === false) continue;
      if (op.inMechId) continue; // Seated inside Vanguard Frame cockpit
      if (op.cloaked && isEnemy && !op.painted && !op.revealed) {
        ctx.globalAlpha = 0.22;
      }

      const r = op.radius || (op.isBoss ? 40 : 15);
      const isPlayer = player && op.id === player.id;
      const baseCol = isEnemy
        ? (op.isBoss ? '#F59E0B' : '#EF4444')
        : (isPlayer ? '#F59E0B' : '#06B6D4');

      ctx.save();
      ctx.translate(op.x, op.y);

      // Laser-Painted Target Diamond (Recon Painted Sky Combo!)
      if (op.painted || (op.statusEffects && (op.statusEffects.painted > 0 || op.statusEffects.laserPaintedTimer > 0))) {
        ctx.save();
        ctx.rotate(this.time * 2.5);
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        ctx.strokeRect(-r - 8, -r - 8, (r + 8) * 2, (r + 8) * 2);
        ctx.restore();
      }

      // Downed Revive Ring
      if (op.downed) {
        ctx.beginPath();
        ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.save();
      ctx.rotate(op.angle || 0);

      // Body chassis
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

      // Weapon barrel & Visor direction
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = op.isBoss ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(r * 0.3, 0);
      ctx.lineTo(r + (op.isBoss ? 22 : 12), 0);
      ctx.stroke();

      // Breacher Directional Aegis Hard-Light Shield
      const shieldOn = op.shieldActive || (op.statusEffects && op.statusEffects.shield > 0);
      if (shieldOn) {
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r + 10, -0.95, 0.95);
        ctx.stroke();
      }
      ctx.restore();

      // HP Bar overhead
      const maxHp = op.maxHp || 100;
      const hpPct = Math.max(0, Math.min(1, (op.hp || 0) / maxHp));
      const bw = op.isBoss ? 86 : 32;
      ctx.fillStyle = '#0B0E14';
      ctx.fillRect(-bw * 0.5, -r - 12, bw, 5);
      ctx.fillStyle = isEnemy ? '#EF4444' : (isPlayer ? '#F59E0B' : '#22D3EE');
      ctx.fillRect(-bw * 0.5, -r - 12, bw * hpPct, 5);

      if (op.isBoss || !isEnemy) {
        ctx.fillStyle = '#E2E8F0';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(op.name || op.roleId || 'UNIT', 0, -r - 16);
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  _drawBallistics(ctx, ballistics) {
    if (!ballistics) return;

    // Hitscan 0-25m instant traces & ricochet streaks
    const traces = ballistics.traces || [];
    for (const t of traces) {
      const alpha = t.alpha ?? Math.max(0.15, (t.ttl ?? t.life ?? 0.08) / (t.maxTtl || t.maxLife || 0.1));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.strokeStyle = t.color || (t.team === 'ENEMY' || t.team === 'enemy' ? '#F87171' : '#38BDF8');
      ctx.lineWidth = t.width || 2;
      ctx.beginPath();
      ctx.moveTo(t.x1, t.y1);
      ctx.lineTo(t.x2, t.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Ricochet & impact sparks
    const sparks = ballistics.sparks || [];
    for (const sp of sparks) {
      const sAlpha = sp.alpha ?? Math.max(0.2, (sp.ttl ?? 0.1) / (sp.maxTtl || 0.2));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, sAlpha));
      ctx.fillStyle = sp.color || '#F59E0B';
      ctx.fillRect((sp.x || 0) - 2, (sp.y || 0) - 2, 4, 4);
      ctx.restore();
    }

    // >25m Rigid-body ballistic projectiles
    const projs = ballistics.projectiles || [];
    for (const p of projs) {
      const isEnemy = p.team === 'ENEMY' || p.team === 'enemy';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle ?? Math.atan2(p.vy || 0, p.vx || 1));
      ctx.fillStyle = isEnemy ? '#EF4444' : '#FBBF24';
      ctx.fillRect(-8, -2, 16, 4);
      ctx.restore();
    }
  }

  _drawEffects(ctx) {
    for (const e of this.effects) {
      const t = 1 - Math.max(0, e.life / e.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (e.type === 'orbital') {
        // Sky-column orbital strike beam!
        const beamW = Math.max(6, (1 - t) * 58);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.fillRect(e.x - beamW, e.y - 900, beamW * 2, 900);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(e.x - beamW * 0.35, e.y - 900, beamW * 0.7, 900);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (0.4 + 0.6 * t), 0, Math.PI * 2);
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 4;
        ctx.stroke();
      } else if (e.type === 'beam') {
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 3;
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
    ctx.strokeStyle = '#EF4444';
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

  _drawDiegeticReticle(ctx, player, mouseWorld) {
    const s = this.worldToScreen(mouseWorld.x, mouseWorld.y);
    const heat = Math.max(0, Math.min(100, player.heat || 0));
    const inPurgeWindow = heat >= 90 && heat <= 99 && !player.overheated;

    ctx.save();
    ctx.translate(s.x, s.y);

    // Right Heat Arc
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 26, -0.8, 0.8);
    ctx.stroke();

    if (heat > 1) {
      ctx.strokeStyle = player.overheated ? '#EF4444' : (inPurgeWindow ? '#22D3EE' : '#F59E0B');
      ctx.beginPath();
      const span = 1.6 * (heat / 100);
      ctx.arc(0, 0, 26, 0.8 - span, 0.8);
      ctx.stroke();
    }

    // Precision Crosshair
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0); ctx.lineTo(14, 0);
    ctx.moveTo(0, -14); ctx.lineTo(0, -5);
    ctx.moveTo(0, 5); ctx.lineTo(0, 14);
    ctx.stroke();

    ctx.fillStyle = inPurgeWindow ? '#22D3EE' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  renderMinimap(state) {
    if (!this.miniCtx || !this.minimapCanvas || !state || !state.world) return;
    const ctx = this.miniCtx;
    const mw = this.minimapCanvas.width;
    const mh = this.minimapCanvas.height;
    const world = state.world;
    const sx = mw / (world.width || 2400);
    const sy = mh / (world.height || 2400);

    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, mw, mh);

    // Walls
    ctx.fillStyle = '#1E293B';
    for (const w of world.walls || []) {
      if (w.destroyed || (w.destructible && w.hp <= 0)) continue;
      ctx.fillRect(w.x * sx, w.y * sy, Math.max(1.5, w.w * sx), Math.max(1.5, w.h * sy));
    }

    // ZPC Vaults
    ctx.fillStyle = '#F59E0B';
    for (const v of world.zpcVaults || []) {
      const vx = (v.w ? v.x + v.w * 0.5 : v.x) * sx;
      const vy = (v.h ? v.y + v.h * 0.5 : v.y) * sy;
      ctx.fillRect(vx - 3, vy - 3, 6, 6);
    }

    // Extraction Beacons
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 1.5;
    for (const ex of world.extractionZones || []) {
      ctx.beginPath();
      ctx.arc(ex.x * sx, ex.y * sy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hostiles
    ctx.fillStyle = '#EF4444';
    for (const e of state.enemies || []) {
      if (!e || e.alive === false) continue;
      const sz = e.isBoss ? 6 : 3;
      ctx.fillRect(e.x * sx - sz * 0.5, e.y * sy - sz * 0.5, sz, sz);
    }

    // Vanguard Frames
    ctx.strokeStyle = '#F59E0B';
    for (const m of state.mechs || []) {
      if (!m || m.alive === false) continue;
      ctx.strokeRect(m.x * sx - 3.5, m.y * sy - 3.5, 7, 7);
    }

    // Squad & Local Player
    for (const s of state.squad || []) {
      if (!s || s.alive === false) continue;
      const isPlayer = state.player && s.id === state.player.id;
      ctx.fillStyle = isPlayer ? '#FFFFFF' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(s.x * sx, s.y * sy, isPlayer ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Collapse Ring
    if (state.matchDirector && state.matchDirector.collapseRadius) {
      const cx = (state.matchDirector.collapseCenterX ?? world.width * 0.5) * sx;
      const cy = (state.matchDirector.collapseCenterY ?? world.height * 0.5) * sy;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, state.matchDirector.collapseRadius * sx, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
