// ============================================================================
// IRONBOUND: PROTOCOL ZERO v2.0 -- Playable Client Orchestrator, Command Hangar,
// 12-Stage Act I-III Selector, Volatile Contraband Armory, VIP Prime Pass,
// 60Hz Tactical Loop, Spatial Audio, Flick Wheel & Gemini Live A.E.G.I.S. Link
// Safe to import in both Browser ES Modules and headless Node.js >=20 tests.
// ============================================================================

import {
  PALETTE,
  CVD_PALETTES,
  GAME_CONFIG,
  ROLES,
  FRAMES,
  WEAPONS,
  STAGE_LIST,
  TEMP_WEAPONS,
  ANOMALIES,
} from './constants.js';
import { BallisticsSystem } from './ballistics.js';
import { InputManager } from './input.js';
import { TacticalAudioEngine } from './audio.js';
import { Operator, ComboSystem } from './entities.js';
import { MechSystem, FRAME_SPECS } from './mechs.js';
import { SquadAIDirector, EnemyDirector } from './ai.js';
import { STAGES, buildStage } from './stages.js';
import { MatchDirector } from './match_director.js';
import {
  ProfileManager,
  ATTACHMENT_BENCH,
  HANGAR_MODULES,
  MYTHIC_RELICS,
  DAILY_TACTICAL_CONTRACTS,
  computeRankStateFromXp,
} from './progression.js';
import {
  WARBONDS,
  QUARTERMASTER_STORE,
  VIP_PASS_CATALOG,
  CONTRABAND_REQUISITIONS,
  StoreManager,
} from './warbonds.js';
import { TacticalRenderer } from './renderer.js';
import { TacticalRenderer3D } from './renderer3d.js';

const INFANTRY_WEAPON_IDS = [
  'ASSAULT_RIFLE',
  'BREACH_SHOTGUN',
  'PDW_SMG',
  'DMR_RIFLE',
  'LMG_SUPPRESSOR',
  'COIL_SNIPER',
  'ANTI_MECH_LAUNCHER',
];

const RADIAL_STRATAGEMS = [
  'ORBITAL_STRIKE',
  'SCAN_THREATS',
  'DEPLOY_MECH',
  'REROUTE_SHIELDS',
];

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export class IronboundGameClient {
  constructor(doc = typeof document !== 'undefined' ? document : null) {
    this.doc = doc;
    this.profileManager = new ProfileManager();
    this.profileManager.load();
    this.storeManager = new StoreManager();
    this.audio = new TacticalAudioEngine();
    this.input = new InputManager();

    this.selectedActFilter = 0;
    this.selectedStageId = 'tartarus';
    this.selectedWarbondId = WARBONDS[0]?.id || 'wb_protocol_initiate';
    this.selectedWarbondPage = 1;
    this.selectedWeaponId =
      ROLES?.[this.profile.selectedRole]?.primaryWeaponId || 'ASSAULT_RIFLE';
    this.selectedVipAnomaly = 'RANDOM';
    this.paceMode = 'TACTICAL_FAST';
    this.aspectMode = 'desktop';
    this.cvdMode = 'default';
    this.muted = false;

    this.serverOnline = false;
    this.geminiLiveReady = false;
    this.aegisSessionMode = 'LOCAL_TACTICAL_AI';
    this.ws = null;
    this.remotePeers = new Map();
    this.wsBroadcastTimer = 0;

    // Live Combat Runtime State
    this.inMatch = false;
    this.paused = false;
    this.world = null;
    this.player = null;
    this.squad = [];
    this.squadDirector = null;
    this.enemyDirector = null;
    this.mechSystem = null;
    this.comboSystem = null;
    this.ballistics = null;
    this.matchDirector = null;
    this.renderer = null;

    this.subGadgetIndex = 0;
    this.aegisIdleTimer = 0;
    this.rollingCaptions = [
      { id: 'boot:aegis', text: '[A.E.G.I.S.]: Orbital telemetry linked. Press [T] or click a command.' },
    ];
    this.comboToastTimer = 0;
    this.orbitalCooldown = 0;
    this.hangarAnimAngle = 0;
    this._rafId = null;
    this._lastFrameMs = 0;
    this._accumulator = 0;
    this._matchPurges = 0;
    this._matchRodeos = 0;
    this._hasMovedIn3D = false;

    if (this.doc) {
      this._initDom();
    }
  }

  get profile() {
    return this.profileManager.profile;
  }

  _el(id) {
    return this.doc ? this.doc.getElementById(id) : null;
  }

  _initDom() {
    const gameCanvas3D = this._el('gameCanvas3D');
    const gameCanvas2D = this._el('gameCanvas');
    const miniCanvas = this._el('minimapCanvas');
    if (gameCanvas3D && typeof window !== 'undefined') {
      this.renderer = new TacticalRenderer3D(gameCanvas3D, miniCanvas, PALETTE, CVD_PALETTES);
      if (!this.renderer.webglReady && gameCanvas2D) {
        gameCanvas3D.classList.add('hidden');
        gameCanvas2D.classList.remove('hidden');
        this.renderer = new TacticalRenderer(gameCanvas2D, miniCanvas, PALETTE, CVD_PALETTES);
      }
    } else {
      this.renderer = new TacticalRenderer(gameCanvas2D, miniCanvas, PALETTE, CVD_PALETTES);
    }

    if ((this.profile.matchHistory?.length || 0) === 0 && this.profile.currencies.salvageScrap === 0) {
      this.profile.currencies.salvageScrap = 1250;
      this.profile.currencies.zeroPointCores = 2;
      this.profile.currencies.warMedals = 25;
      this.profile.contrabandTokens = Math.max(1, this.profile.contrabandTokens || 0);
      this.profileManager.save();
    }

    this._bindHangarEvents();
    this._bindCombatUiEvents();
    this.refreshAllHangarViews();
    this._probeServerHealth();
    this._startHangarPreviewLoop();
  }

  async _probeServerHealth() {
    if (typeof fetch !== 'function' || typeof location === 'undefined' || location.protocol === 'file:') {
      this._updateNetPills(false, false);
      return;
    }
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        this.serverOnline = Boolean(data.ok);
        this.geminiLiveReady = Boolean(data.geminiLiveReady);
        this._updateNetPills(this.serverOnline, this.geminiLiveReady);
        await this.profileManager.syncWithServer('');
        this.refreshAllHangarViews();
      }
    } catch (_err) {
      this._updateNetPills(false, false);
    }
  }

  _updateNetPills(online, geminiLive) {
    const srv = this._el('uiServerStatus');
    const aeg = this._el('uiAegisStatus');
    if (srv) {
      srv.textContent = online ? 'SERVER: 60Hz HMAC ONLINE' : 'SERVER: LOCAL SOLO SIM';
      srv.className = online ? 'status-pill emerald' : 'status-pill';
    }
    if (aeg) {
      aeg.textContent = geminiLive ? 'A.E.G.I.S.: GEMINI LIVE v1beta' : 'A.E.G.I.S.: TACTICAL AI READY';
    }
  }

  // ==========================================================================
  // HANGAR META-HUB UI BINDINGS & VIEWS (v2.0)
  // ==========================================================================
  _bindHangarEvents() {
    this.doc.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        const tab = btn.getAttribute('data-tab');
        this.doc.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.doc.querySelectorAll('.tab-pane').forEach((p) =>
          p.classList.toggle('active', p.id === `tab-${tab}`)
        );
        this.refreshAllHangarViews();
      });
    });

    // Act I-III Stage Filter Strip
    this.doc.querySelectorAll('.act-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.selectedActFilter = Number(btn.getAttribute('data-act')) || 0;
        this.doc.querySelectorAll('.act-filter-btn').forEach((b) =>
          b.classList.toggle('amber', b === btn)
        );
        this._renderDeployTab();
      });
    });

    const btnAspect = this._el('btnAspectToggle');
    if (btnAspect) {
      btnAspect.addEventListener('click', () => {
        this.audio.playUiClick();
        this.aspectMode = this.aspectMode === 'desktop' ? 'steamdeck' : 'desktop';
        this.doc.body.setAttribute('data-aspect', this.aspectMode);
        btnAspect.textContent = this.aspectMode === 'steamdeck' ? '16:10 DECK' : '16:9 PC';
        this._handleViewportResize();
      });
    }

    // Dynamic Colorblind CVD Mode (Syncs BOTH DOM CSS + 2D Canvas Renderer!)
    const selCvd = this._el('selCvdMode');
    if (selCvd) {
      selCvd.addEventListener('change', (e) => {
        this.cvdMode = e.target.value;
        this.doc.body.setAttribute('data-cvd', this.cvdMode);
        if (this.renderer && typeof this.renderer.setCvdMode === 'function') {
          this.renderer.setCvdMode(this.cvdMode);
        }
      });
    }

    const btnMute = this._el('btnAudioMute');
    if (btnMute) {
      btnMute.addEventListener('click', () => {
        this.muted = !this.muted;
        this.audio.setMuted(this.muted);
        btnMute.textContent = this.muted ? 'SFX: MUTED' : 'SFX: ON';
      });
    }

    const selPace = this._el('selPaceMode');
    if (selPace) {
      selPace.addEventListener('change', (e) => {
        this.paceMode = e.target.value;
      });
    }

    const selAnomaly = this._el('selVipAnomaly');
    if (selAnomaly) {
      selAnomaly.addEventListener('change', (e) => {
        this.selectedVipAnomaly = e.target.value;
      });
    }

    const btnLaunch = this._el('btnLaunchDrop');
    if (btnLaunch) {
      btnLaunch.addEventListener('click', () => {
        this.audio.playUiClick();
        this.startPlayableMatch(this.selectedStageId);
      });
    }
    const btnQuickDeploy = this._el('btnQuickDeploy3D');
    if (btnQuickDeploy) {
      btnQuickDeploy.addEventListener('click', () => {
        this.audio.playUiClick();
        this.startPlayableMatch(this.selectedStageId);
      });
    }

    const btnTopUp = this._el('btnSandboxTopUp');
    if (btnTopUp) {
      btnTopUp.addEventListener('click', () => {
        this.audio.playUiClick();
        this.storeManager.simulateCreditPackTopUp(this.profileManager, 'pack_1000');
        this.refreshAllHangarViews();
      });
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => this._handleViewportResize());
    }
  }

  refreshAllHangarViews() {
    if (!this.doc) return;
    this._renderTopHeader();
    this._renderDeployTab();
    this._renderLoadoutTab();
    this._renderMechBayTab();
    this._renderWarbondsTab();
    this._renderWarMapTab();
  }

  _renderTopHeader() {
    const p = this.profile;
    const rankState = computeRankStateFromXp(p.xp || 0);
    const tier = this.profileManager.getRankTier();
    const isVip = typeof this.profileManager.isVipActive === 'function'
      ? this.profileManager.isVipActive()
      : Boolean(p.vipActive);

    const setTxt = (id, val) => {
      const el = this._el(id);
      if (el) el.textContent = val;
    };

    setTxt('uiOpRank', `RANK ${String(p.rank || 1).padStart(2, '0')}`);
    setTxt('uiOpName', p.operatorName || 'VANGUARD-01');
    setTxt('uiRankTier', `${tier.name.toUpperCase()} // ${p.rankedSR} SR`);
    setTxt('uiCurrSS', (p.currencies.salvageScrap || 0).toLocaleString());
    setTxt('uiCurrZPC', String(p.currencies.zeroPointCores || 0));
    setTxt('uiCurrAC', (p.currencies.aegisCredits || 0).toLocaleString());
    setTxt('uiCurrWM', String(p.currencies.warMedals || 0));
    setTxt('uiCurrCT', String(p.contrabandTokens || 0));
    setTxt('uiWeeklyAcCap', `${p.weeklyEarnedAC || 0} / 350 AC`);

    this._el('uiVipCrown')?.classList.toggle('hidden', !isVip);

    const xpBar = this._el('uiXpBar');
    if (xpBar) {
      const pct = Math.round((rankState.progress ?? rankState.progressRatio ?? 0.15) * 100);
      xpBar.style.width = `${Math.max(6, Math.min(100, pct))}%`;
    }
  }

  _renderDeployTab() {
    const grid = this._el('stageCardsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const stageMetaById = new Map((STAGE_LIST || []).map((s) => [s.id, s]));
    const allStages = Object.values(STAGES).map((st) => {
      const meta = stageMetaById.get(st.id) || {};
      return { ...meta, ...st, act: st.act || meta.act || 1 };
    });

    const filtered = this.selectedActFilter > 0
      ? allStages.filter((s) => s.act === this.selectedActFilter)
      : allStages;

    for (const st of filtered) {
      const card = this.doc.createElement('button');
      card.type = 'button';
      card.className = `stage-card${st.id === this.selectedStageId ? ' selected' : ''}`;
      const isRaid = st.mode === 'RAID';
      card.innerHTML = `
        <div class="card-title-row">
          <span>${st.name}</span>
          <span class="status-pill ${isRaid ? 'amber' : 'cyan'} mono">ACT ${st.act} // ${st.mode}</span>
        </div>
        <div class="muted" style="font-size:0.74rem;">${st.subtitle || ''}</div>
        <div class="mono crimson-text" style="font-size:0.71rem;">BOSS: ${st.bossName}</div>
      `;
      card.addEventListener('click', () => {
        this.audio.playUiClick();
        this.selectedStageId = st.id;
        this._renderDeployTab();
      });
      grid.appendChild(card);
    }

    const activeStage = STAGES[this.selectedStageId] || STAGES.tartarus;
    const roleKey = this.profile.selectedRole || 'COMMANDER';
    const frameKey = this.profile.equippedFrame || 'BULWARK';
    const weaponObj = WEAPONS[this.selectedWeaponId] || Object.values(WEAPONS)[0];
    const aiRoles = ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER'].filter((r) => r !== roleKey);
    const isVip = typeof this.profileManager.isVipActive === 'function' && this.profileManager.isVipActive();

    const armedContra = (this.profile.contrabandLocker || []).find(
      (c) => c.instanceId === this.profile.equippedContrabandId
    );

    const setTxt = (id, val) => {
      const el = this._el(id);
      if (el) el.textContent = val;
    };
    setTxt('briefModeBadge', activeStage.mode === 'RAID' ? '3-ENCOUNTER CO-OP RAID' : '4V4V4VE EXTRACTION');
    setTxt('briefStageTitle', activeStage.name);
    setTxt('briefStageSub', activeStage.subtitle || '');
    setTxt('briefHazards', (activeStage.hazardsDesc || '').slice(0, 105));
    setTxt('briefBoss', activeStage.bossName);
    setTxt(
      'briefInsuranceLabel',
      isVip
        ? '50% VIP Prime Blackbox Salvage + 25% XP/Medals'
        : '35% Blackbox Salvage Retained (VIP Prime = 50%)'
    );
    setTxt('deployRoleLabel', ROLES[roleKey]?.name || roleKey);
    setTxt('deployWeaponLabel', weaponObj?.name || this.selectedWeaponId);
    setTxt(
      'deployContrabandLabel',
      armedContra ? `[*] ${armedContra.name || armedContra.weaponId} (${armedContra.durabilityShots} SHOTS)` : 'NONE (LOOT IN-MATCH [G])'
    );
    setTxt('deployFrameLabel', FRAME_SPECS[frameKey]?.name || frameKey);
    setTxt('deploySquadList', aiRoles.join(', '));

    const selAnom = this._el('selVipAnomaly');
    if (selAnom) {
      const unlockedCustom = isVip || Boolean(this.profile.customAnomalyUnlocked);
      selAnom.disabled = false;
      selAnom.title = unlockedCustom
        ? 'VIP Prime Host: Force any Black-Swan Anomaly or roll 2 random twists'
        : 'Unlock Vanguard Prime VIP Pass to host custom forced Anomalies (Random active)';
    }
  }

  _renderLoadoutTab() {
    const roleBox = this._el('roleSelectContainer');
    const wpnBox = this._el('weaponSelectContainer');
    const attBox = this._el('attachmentSlotsContainer');
    const statsBox = this._el('weaponStatsReadout');
    const lockerBox = this._el('contrabandLockerContainer');
    const catalogBox = this._el('contrabandCatalogContainer');
    if (!roleBox || !wpnBox || !attBox || !statsBox) return;

    // 1. Roles
    roleBox.innerHTML = '';
    for (const roleId of ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER']) {
      const r = ROLES[roleId] || { name: roleId, hp: 100, frontArmorTier: 2 };
      const roleLv = this.profile.roleLevels?.[roleId] || 1;
      const sel = this.profile.selectedRole === roleId;
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = `item-card${sel ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="card-title-row">
          <span>${r.name}</span>
          <span class="mono amber-text" style="font-size:0.7rem;">LV.${roleLv} // T${r.frontArmorTier}</span>
        </div>
        <div class="muted" style="font-size:0.73rem;">${r.title || ''} -- HP ${r.hp}</div>
        <div class="mono cyan-text" style="font-size:0.68rem;">[Q] ${r.abilities?.q?.name || 'Q'} | [E] ${r.abilities?.e?.name || 'E'}</div>
      `;
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.profile.selectedRole = roleId;
        if (r.primaryWeaponId && WEAPONS[r.primaryWeaponId]) {
          this.selectedWeaponId = r.primaryWeaponId;
        }
        this.profileManager.save();
        this.refreshAllHangarViews();
      });
      roleBox.appendChild(btn);
    }

    // 2. Base Armory Weapons
    wpnBox.innerHTML = '';
    for (const wId of INFANTRY_WEAPON_IDS) {
      const w = WEAPONS[wId];
      if (!w) continue;
      const sel = this.selectedWeaponId === wId;
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = `item-card${sel ? ' selected-cyan' : ''}`;
      btn.innerHTML = `
        <div class="card-title-row">
          <span>${w.name}</span>
          <span class="mono cyan-text" style="font-size:0.7rem;">AP${w.ap} // ${w.rpm}</span>
        </div>
        <div class="mono muted" style="font-size:0.7rem;">DMG ${w.damage} | MAG ${w.magSize} | HEAT ${w.heatPerShot}</div>
      `;
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.selectedWeaponId = wId;
        this._renderLoadoutTab();
        this._renderDeployTab();
      });
      wpnBox.appendChild(btn);
    }

    // 3. Zero-Sum Attachment Bench
    const baseWpn = WEAPONS[this.selectedWeaponId] || WEAPONS.ASSAULT_RIFLE;
    const eff = this.profileManager.getEffectiveWeaponStats(baseWpn) || baseWpn;
    statsBox.innerHTML = `
      <div class="stat-line"><span>INVARIANT DPS:</span> <strong class="emerald-text">${eff.effectiveDps || eff.damage} (0% P2W)</strong></div>
      <div class="stat-line"><span>RANGE / VELOCITY:</span> <strong>${Math.round((eff.rangePx || 600) / 10)}m / ${Math.round((eff.projectileSpeed || 780) / 10)}m/s</strong></div>
      <div class="stat-line"><span>MAG / HEAT:</span> <strong class="amber-text">${eff.magSize} RDS / ${eff.heatPerShot}%</strong></div>
    `;

    attBox.innerHTML = '';
    const equippedForWpn = this.profile.equippedAttachments?.[baseWpn.id] || {};
    for (const att of ATTACHMENT_BENCH) {
      const isEquipped = equippedForWpn[att.slot] === att.id;
      const card = this.doc.createElement('button');
      card.type = 'button';
      card.className = `item-card${isEquipped ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="card-title-row">
          <span>${att.name}</span>
          <span class="mono amber-text" style="font-size:0.66rem;">[${att.slot.toUpperCase()}] ${isEquipped ? 'ON' : 'EQUIP'}</span>
        </div>
        <div class="emerald-text" style="font-size:0.69rem;">+ ${att.upside}</div>
        <div class="crimson-text" style="font-size:0.69rem;">- ${att.downside}</div>
      `;
      card.addEventListener('click', () => {
        this.audio.playUiClick();
        this.profileManager.equipAttachment(baseWpn.id, att.slot, isEquipped ? 'none' : att.id);
        this._renderLoadoutTab();
      });
      attBox.appendChild(card);
    }

    // 4. Volatile Contraband Prototype Locker & Requisition Catalog
    if (lockerBox && catalogBox) {
      const locker = this.profile.contrabandLocker || [];
      lockerBox.innerHTML = '';
      if (locker.length === 0) {
        lockerBox.innerHTML = `<div class="muted mono" style="font-size:0.72rem;">Locker empty -- requisition below or steal from enemy HVTs in-match [G]!</div>`;
      } else {
        for (const item of locker) {
          const armed = this.profile.equippedContrabandId === item.instanceId;
          const card = this.doc.createElement('button');
          card.type = 'button';
          card.className = `item-card${armed ? ' selected-violet' : ''}`;
          card.innerHTML = `
            <div class="card-title-row">
              <span class="violet-text">[*] ${item.name || item.weaponId}</span>
              <span class="mono ${armed ? 'emerald-text' : 'violet-text'}" style="font-size:0.68rem;">${armed ? 'ARMED FOR DROP' : 'EQUIP'}</span>
            </div>
            <div class="mono muted" style="font-size:0.69rem;">${item.durabilityShots} SHOTS // ${item.burnInSeconds || 90}s BURN-IN // FULL-LOOT</div>
          `;
          card.addEventListener('click', () => {
            this.audio.playUiClick();
            if (armed) {
              this.profile.equippedContrabandId = null;
              this.profileManager.save();
            } else {
              this.profileManager.equipContrabandForSortie(item.instanceId);
            }
            this.refreshAllHangarViews();
          });
          lockerBox.appendChild(card);
        }
      }

      catalogBox.innerHTML = '';
      for (const tw of Object.values(TEMP_WEAPONS || {})) {
        const btn = this.doc.createElement('button');
        btn.type = 'button';
        btn.className = 'item-card';
        btn.innerHTML = `
          <div class="card-title-row">
            <span>${tw.name}</span>
            <span class="mono violet-text" style="font-size:0.66rem;">REQUISITION</span>
          </div>
          <div class="mono muted" style="font-size:0.68rem;">${tw.durabilityShots} RDS | ${tw.burnInSeconds}s | ${tw.specialBehavior}</div>
        `;
        btn.addEventListener('click', () => {
          this.audio.playUiClick();
          const res = this.profileManager.requisitionContrabandWeapon(tw.id);
          if (res?.ok && res.entry?.instanceId) {
            this.profileManager.equipContrabandForSortie(res.entry.instanceId);
          }
          this.refreshAllHangarViews();
        });
        catalogBox.appendChild(btn);
      }
    }
  }

  _renderMechBayTab() {
    const frameList = this._el('frameSelectContainer');
    const modList = this._el('hangarModulesContainer');
    const specsBox = this._el('mechSpecsBox');
    const skinStrip = this._el('frameSkinContainer');
    if (!frameList || !modList || !specsBox || !skinStrip) return;

    const activeFrameKey = this.profile.equippedFrame || 'BULWARK';

    frameList.innerHTML = '';
    for (const fKey of ['BULWARK', 'STRIDER', 'ANVIL', 'GOLIATH']) {
      const spec = FRAME_SPECS[fKey];
      const sel = activeFrameKey === fKey;
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = `item-card${sel ? ' selected' : ''}`;
      btn.innerHTML = `
        <div class="card-title-row">
          <span>${spec.name}</span>
          <span class="mono amber-text" style="font-size:0.72rem;">${spec.costTWatts} T-W</span>
        </div>
        <div class="mono muted" style="font-size:0.72rem;">HP: ${spec.hp} + ${spec.armorHp} AP${spec.frontArmorTier} | H: ${spec.heightMeters}m</div>
        <div class="cyan-text" style="font-size:0.72rem;">${spec.vaultRestricted ? 'Blocked by <2.6m Vaults' : 'Fits <2.6m CQB Vaults!'}</div>
      `;
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.profile.equippedFrame = fKey;
        this.profileManager.save();
        this.refreshAllHangarViews();
      });
      frameList.appendChild(btn);
    }

    const spec = FRAME_SPECS[activeFrameKey] || FRAME_SPECS.BULWARK;
    const scar = this.profile.battleScars?.[activeFrameKey] || { patinaName: 'Factory Fresh', streak: 0 };
    const titleEl = this._el('mechPreviewTitle');
    const patEl = this._el('mechPatinaBadge');
    if (titleEl) titleEl.textContent = spec.name;
    if (patEl) patEl.textContent = `PATINA: ${(scar.patinaName || 'Factory Primer').toUpperCase()} (STREAK ${scar.streak || 0})`;

    specsBox.innerHTML = `
      <div><span>PRIMARY SYSTEM:</span> <strong>${spec.primaryWeapon.name} (AP${spec.primaryWeapon.ap})</strong></div>
      <div><span>TACTICAL SECONDARY:</span> <strong class="cyan-text">${spec.secondaryName}</strong></div>
      <div><span>CHASSIS CLEARANCE:</span> <strong>${spec.heightMeters}m (${spec.vaultRestricted ? 'Exterior Siege Lane' : 'CQB Vault Cleared'})</strong></div>
    `;

    // Enforce Cosmetic Ownership via profileManager.ownsCosmetic(skinId)!
    const skinCatalog = [
      { id: 'standard_issue', label: 'Standard Issue', free: true },
      { id: 'qm_obsidian_bastion', label: 'Obsidian Bastion', free: false },
      { id: 'sm_p3_bulwark_foundry', label: 'Tartarus Slag-Corps', free: false },
      { id: 'pi_p2_bulwark_primer', label: 'Orbital Grey', free: false },
    ];
    const currentSkin = this.profile.equippedSkins?.[activeFrameKey] || 'Standard Issue';
    skinStrip.innerHTML = '';
    for (const sk of skinCatalog) {
      const owned = sk.free || (typeof this.profileManager.ownsCosmetic === 'function'
        ? this.profileManager.ownsCosmetic(sk.id) || this.profileManager.ownsCosmetic(sk.label)
        : false);
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = `util-btn${currentSkin === sk.label ? ' amber' : ''}`;
      b.disabled = !owned;
      b.textContent = owned ? sk.label : `[LOCK] ${sk.label}`;
      b.title = owned ? `Equip ${sk.label}` : 'Unlock in Non-Expiring Warbonds or Quartermaster Exchange';
      b.addEventListener('click', () => {
        if (!owned) return;
        this.audio.playUiClick();
        if (!this.profile.equippedSkins) this.profile.equippedSkins = {};
        this.profile.equippedSkins[activeFrameKey] = sk.label;
        this.profileManager.save();
        this._renderMechBayTab();
      });
      skinStrip.appendChild(b);
    }

    modList.innerHTML = '';
    const modules = HANGAR_MODULES[activeFrameKey] || [];
    const unlocked = this.profile.unlockedHangarModules?.[activeFrameKey] || [];
    const equippedMap = this.profile.equippedHangarModules?.[activeFrameKey] || {};

    for (const m of modules) {
      const isUnlocked = unlocked.includes(m.id);
      const isEquipped = Object.values(equippedMap).includes(m.id);
      const card = this.doc.createElement('button');
      card.type = 'button';
      card.className = `item-card${isEquipped ? ' selected-cyan' : ''}`;
      card.innerHTML = `
        <div class="card-title-row">
          <span>${m.name}</span>
          <span class="mono ${isUnlocked ? 'emerald-text' : 'amber-text'}" style="font-size:0.7rem;">
            ${isEquipped ? 'EQUIPPED' : isUnlocked ? 'UNLOCKED' : `${m.costScrap} SS + ${m.costZPC} ZPC`}
          </span>
        </div>
        <div class="muted" style="font-size:0.74rem;">${m.upside || m.description || 'Modular Vanguard Sidegrade'}</div>
        ${m.downside ? `<div class="crimson-text" style="font-size:0.71rem;">Trade-off: ${m.downside}</div>` : ''}
      `;
      card.addEventListener('click', () => {
        this.audio.playUiClick();
        this.profileManager.craftHangarModule(activeFrameKey, m.id);
        this.refreshAllHangarViews();
      });
      modList.appendChild(card);
    }
  }

  _renderWarbondsTab() {
    const tabsStrip = this._el('warbondTabsStrip');
    const pageStrip = this._el('warbondPageStrip');
    const detailBox = this._el('warbondDetailBox');
    const vipBox = this._el('vipOffersContainer');
    const qmBox = this._el('quartermasterContainer');
    const auditBadge = this._el('p2wAuditBadge');
    if (!tabsStrip || !detailBox || !qmBox) return;

    const audit = StoreManager.auditZeroPayToWin();
    if (auditBadge) {
      auditBadge.textContent = audit.compliant
        ? 'ZERO-P2W AUDIT: COMPLIANT (BASE STATS LOCKED)'
        : 'AUDIT WARNING';
    }

    tabsStrip.innerHTML = '';
    for (const wb of WARBONDS) {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = `util-btn${wb.id === this.selectedWarbondId ? ' amber' : ''}`;
      b.textContent = `${wb.name} (${wb.isFree ? 'FREE' : `${wb.costAC} AC`})`;
      b.addEventListener('click', () => {
        this.audio.playUiClick();
        this.selectedWarbondId = wb.id;
        this.selectedWarbondPage = 1;
        this._renderWarbondsTab();
      });
      tabsStrip.appendChild(b);
    }

    const wb = WARBONDS.find((w) => w.id === this.selectedWarbondId) || WARBONDS[0];
    const totalPages = wb.totalPages || wb.pages?.length || 1;
    if (this.selectedWarbondPage > totalPages) this.selectedWarbondPage = 1;

    // Full Page 1..8 Pagination Strip exposing all 700 AC of Protocol Initiate!
    if (pageStrip) {
      pageStrip.innerHTML = '';
      for (let pIdx = 1; pIdx <= totalPages; pIdx++) {
        const pb = this.doc.createElement('button');
        pb.type = 'button';
        pb.className = `util-btn${pIdx === this.selectedWarbondPage ? ' cyan' : ''}`;
        pb.textContent = `PAGE ${pIdx}`;
        pb.addEventListener('click', () => {
          this.audio.playUiClick();
          this.selectedWarbondPage = pIdx;
          this._renderWarbondsTab();
        });
        pageStrip.appendChild(pb);
      }
    }

    const isUnlocked = wb.isFree || (this.profile.unlockedWarbonds || []).includes(wb.id);
    const rawClaimed = this.profile.claimedWarbondNodes;
    const claimedList = Array.isArray(rawClaimed)
      ? rawClaimed
      : Array.isArray(rawClaimed?.[wb.id])
        ? rawClaimed[wb.id]
        : [];
    const claimed = new Set(claimedList);

    const pageData =
      typeof StoreManager.getWarbondPage === 'function'
        ? StoreManager.getWarbondPage(wb.id, this.selectedWarbondPage)
        : null;
    const pageNodes = pageData?.nodes || wb.pages?.[this.selectedWarbondPage - 1]?.nodes || wb.nodes;
    const pageTitle = pageData?.title || `Page ${this.selectedWarbondPage}`;

    let html = `
      <div class="brief-box" style="margin-top:0.45rem;">
        <div class="card-title-row">
          <span>${wb.name} -- ${pageTitle}</span>
          <span class="mono emerald-text" style="font-size:0.72rem;">NEVER EXPIRES // ${wb.totalEarnableAC} AC TOTAL</span>
        </div>
        <div class="muted" style="font-size:0.78rem;">${wb.subtitle}</div>
        ${
          !isUnlocked
            ? `<button type="button" id="btnUnlockWb" class="cta-launch small" style="margin-top:0.35rem;">UNLOCK PERMANENT WARBOND (${wb.costAC} AC)</button>`
            : `<div class="mono cyan-text" style="font-size:0.73rem;">PAGE ${this.selectedWarbondPage}/${totalPages} -- SPEND WAR MEDALS TO CLAIM</div>`
        }
      </div>
      <div class="warbond-nodes-grid">
    `;

    for (const node of pageNodes) {
      const isClaimed = claimed.has(node.id);
      html += `
        <button type="button" class="item-card wb-node-btn ${isClaimed ? 'selected-cyan' : ''}" data-node="${node.id}">
          <div class="mono amber-text" style="font-size:0.68rem;">PAGE ${node.page} // ${isClaimed ? 'CLAIMED' : `${node.costMedals} MEDALS`}</div>
          <strong style="font-size:0.82rem;">${node.name}</strong>
          <span class="mono muted" style="font-size:0.68rem;">${node.rewardType}</span>
        </button>
      `;
    }
    html += `</div>`;
    detailBox.innerHTML = html;

    const btnUnlock = this._el('btnUnlockWb');
    if (btnUnlock) {
      btnUnlock.addEventListener('click', () => {
        this.audio.playUiClick();
        this.storeManager.unlockWarbond(this.profileManager, wb.id);
        this._syncStoreTx('UNLOCK_WARBOND', wb.id);
        this.refreshAllHangarViews();
      });
    }

    detailBox.querySelectorAll('.wb-node-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isUnlocked) return;
        this.audio.playUiClick();
        const nodeId = btn.getAttribute('data-node');
        this.storeManager.claimWarbondNode(this.profileManager, wb.id, nodeId);
        this.refreshAllHangarViews();
      });
    });

    // Vanguard Prime VIP Pass & Black-Market Contraband Requisitions
    if (vipBox) {
      vipBox.innerHTML = '';
      const isVip = typeof this.profileManager.isVipActive === 'function' && this.profileManager.isVipActive();
      const vipList = Array.isArray(VIP_PASS_CATALOG) ? VIP_PASS_CATALOG : Object.values(VIP_PASS_CATALOG || {});
      for (const vp of vipList) {
        const card = this.doc.createElement('button');
        card.type = 'button';
        card.className = `item-card${isVip ? ' selected' : ''}`;
        card.innerHTML = `
          <div class="card-title-row">
            <span class="amber-text">[*] ${vp.name}</span>
            <span class="mono ${isVip ? 'emerald-text' : 'amber-text'}" style="font-size:0.72rem;">${isVip ? 'ACTIVE VIP' : `${vp.costAC} AC ($${vp.priceUSD})`}</span>
          </div>
          <div class="muted" style="font-size:0.73rem;">50% Blackbox Wipe Insurance | +25% XP &amp; Medals | +3 Contraband Tokens | Custom Anomaly Lobbies</div>
        `;
        card.addEventListener('click', () => {
          if (isVip) return;
          this.audio.playUiClick();
          this.storeManager.purchaseVipPass(this.profileManager, vp.id);
          this._syncStoreTx('UNLOCK_VIP_PASS', vp.id);
          this.refreshAllHangarViews();
        });
        vipBox.appendChild(card);
      }

      const reqList = Array.isArray(CONTRABAND_REQUISITIONS)
        ? CONTRABAND_REQUISITIONS
        : Object.values(CONTRABAND_REQUISITIONS || {});
      for (const req of reqList.slice(0, 2)) {
        const card = this.doc.createElement('button');
        card.type = 'button';
        card.className = 'item-card';
        card.innerHTML = `
          <div class="card-title-row">
            <span class="violet-text">[>>] ${req.name}</span>
            <span class="mono violet-text" style="font-size:0.7rem;">${req.costAC} AC / ${req.costZPC} ZPC</span>
          </div>
          <div class="muted" style="font-size:0.72rem;">${req.description || 'Grants volatile 1-sortie Prototype Contraband Tokens & Mutator Keys'}</div>
        `;
        card.addEventListener('click', () => {
          this.audio.playUiClick();
          const payWith = (this.profile.currencies.zeroPointCores || 0) >= (req.costZPC || 999) ? 'ZPC' : 'AC';
          this.storeManager.purchaseContrabandRequisition(this.profileManager, req.id, { payWith });
          this._syncStoreTx('REQUISITION_CONTRABAND', req.id);
          this.refreshAllHangarViews();
        });
        vipBox.appendChild(card);
      }
    }

    qmBox.innerHTML = '';
    const owned = new Set(this.profile.ownedCosmetics || []);
    for (const item of QUARTERMASTER_STORE) {
      const isOwned = owned.has(item.id);
      const card = this.doc.createElement('button');
      card.type = 'button';
      card.className = `item-card${isOwned ? ' selected-cyan' : ''}`;
      card.innerHTML = `
        <div class="card-title-row">
          <span>${item.name}</span>
          <span class="mono ${isOwned ? 'emerald-text' : 'cyan-text'}" style="font-size:0.72rem;">
            ${isOwned ? 'OWNED' : `${item.costAC} AC`}
          </span>
        </div>
        <div class="muted" style="font-size:0.73rem;">${item.description || item.category || 'Cosmetic Identity Item (0 Combat Stats)'}</div>
      `;
      card.addEventListener('click', () => {
        if (isOwned) return;
        this.audio.playUiClick();
        this.storeManager.purchaseStoreCosmetic(this.profileManager, item.id);
        this._syncStoreTx('PURCHASE_COSMETIC', item.id);
        this.refreshAllHangarViews();
      });
      qmBox.appendChild(card);
    }
  }

  async _syncStoreTx(action, itemId) {
    if (!this.serverOnline || typeof fetch !== 'function') return;
    try {
      await fetch('/api/store/transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operatorName: this.profile.operatorName,
          action,
          itemId,
        }),
      });
    } catch (_e) {}
  }

  _renderWarMapTab() {
    const contribEl = this._el('regimentContribLabel');
    const careerEl = this._el('careerSummaryBadge');
    const roleGrid = this._el('roleMasteryGrid');
    const histBox = this._el('matchHistoryContainer');
    const contractsBox = this._el('dailyContractsContainer');
    const relicsBox = this._el('mythicRelicsContainer');
    const relicsCount = this._el('mythicRelicsCount');
    if (!roleGrid || !histBox) return;

    // 1. Daily Tactical Contracts
    if (contractsBox) {
      contractsBox.innerHTML = '';
      const progressMap = this.profile.contractProgress || {};
      for (const ct of DAILY_TACTICAL_CONTRACTS || []) {
        const st = progressMap[ct.id] || { progress: 0, completed: false };
        const el = this.doc.createElement('div');
        el.className = `brief-box`;
        el.innerHTML = `
          <div class="summary-row">
            <strong class="${st.completed ? 'emerald-text' : 'amber-text'}">${st.completed ? '[OK] ' : '[>>] '}${ct.name}</strong>
            <span>${st.progress || 0}/${ct.target || 1}</span>
          </div>
          <div class="muted" style="font-size:0.72rem;">${ct.description}</div>
          <div class="cyan-text" style="font-size:0.69rem;">REWARD: +${ct.rewardMedals || 10} WM | +${ct.rewardTokens || 1} CT</div>
        `;
        contractsBox.appendChild(el);
      }
    }

    // 2. 12 Mythic Boss & Anomaly Relics
    if (relicsBox) {
      relicsBox.innerHTML = '';
      const unlocked = new Set(this.profile.unlockedRelics || []);
      if (relicsCount) relicsCount.textContent = `${unlocked.size} / ${(MYTHIC_RELICS || []).length} UNLOCKED`;
      for (const rel of MYTHIC_RELICS || []) {
        const has = unlocked.has(rel.id);
        const el = this.doc.createElement('div');
        el.className = 'brief-box';
        el.innerHTML = `
          <div class="summary-row">
            <strong class="${has ? 'violet-text' : 'muted'}">${has ? '[*] ' : '[LOCK] '}${rel.name}</strong>
            <span style="font-size:0.68rem;">${String(rel.stageId || 'ANOMALY').toUpperCase()}</span>
          </div>
          <div class="muted" style="font-size:0.7rem;">${rel.source || rel.description || ''}</div>
        `;
        relicsBox.appendChild(el);
      }
    }

    const reg = this.profile.regimentContribution || { totalPoints: 0, sectors: [] };
    if (contribEl) contribEl.textContent = `${reg.totalPoints || 0} PTS (CRUISER TIER ${reg.cruiserTier || 1})`;
    if (careerEl) careerEl.textContent = `RECENT DEPLOYMENTS (${(this.profile.matchHistory || []).length})`;

    roleGrid.innerHTML = '';
    for (const rKey of ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER']) {
      const lv = this.profile.roleLevels?.[rKey] || 1;
      const d = this.doc.createElement('div');
      d.className = 'brief-box';
      d.innerHTML = `<span class="muted" style="font-size:0.7rem;">${rKey}</span><strong class="amber-text">LV. ${lv}/25</strong>`;
      roleGrid.appendChild(d);
    }

    histBox.innerHTML = '';
    const hist = this.profile.matchHistory || [];
    if (hist.length === 0) {
      histBox.innerHTML = `<div class="muted">No orbital deployments logged yet. Launch a drop from Tab 01!</div>`;
    } else {
      for (const h of hist.slice(0, 8)) {
        const win = h.outcome === 'EXTRACTED' || h.outcome === 'RAID_CLEARED';
        const row = this.doc.createElement('div');
        row.className = 'brief-box';
        row.innerHTML = `
          <div class="summary-row">
            <strong class="${win ? 'emerald-text' : 'crimson-text'}">${h.outcome} -- ${String(h.stageId).toUpperCase()}</strong>
            <span>${h.srDelta >= 0 ? `+${h.srDelta}` : h.srDelta} SR</span>
          </div>
          <div style="font-size:0.7rem;" class="muted">
            +${h.scrapGranted} SS | +${h.zpcGranted} ZPC | +${h.acGranted} AC | +${h.warMedalsGranted} WM
          </div>
        `;
        histBox.appendChild(row);
      }
    }

    this._drawWarMapCanvas(reg.sectors || []);
  }

  _drawWarMapCanvas(sectors) {
    const c = this._el('warMapCanvas');
    if (!c || typeof c.getContext !== 'function') return;
    const ctx = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, W, H);

    const cx = W * 0.5;
    const cy = H * 0.5;
    const r = 112;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const count = Math.max(18, sectors.length || 18);
    for (let i = 0; i < count; i++) {
      const s = sectors[i] || { progress: i < 4 ? 100 : 35, liberated: i < 4 };
      const a0 = (i / count) * Math.PI * 2 - Math.PI * 0.5;
      const a1 = ((i + 0.82) / count) * Math.PI * 2 - Math.PI * 0.5;
      ctx.strokeStyle = s.liberated ? '#10B981' : (s.progress > 40 ? '#F59E0B' : '#EF4444');
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.stroke();
    }

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN ORBITAL RING', cx, cy - 6);
    ctx.fillStyle = '#06B6D4';
    ctx.font = '11px monospace';
    const libCount = sectors.filter((s) => s.liberated).length;
    ctx.fillText(`${libCount} / 18 SECTORS LIBERATED`, cx, cy + 15);
  }

  _startHangarPreviewLoop() {
    if (typeof requestAnimationFrame !== 'function') return;
    const tick = () => {
      if (!this.inMatch) {
        this._drawHangarMechTurntable();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _drawHangarMechTurntable() {
    const c = this._el('hangarPreviewCanvas');
    if (!c || typeof c.getContext !== 'function') return;
    const ctx = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    this.hangarAnimAngle += 0.015;

    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, W, H);

    const cx = W * 0.5;
    const cy = H * 0.54;
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 72, 145, 34, 0, 0, Math.PI * 2);
    ctx.stroke();

    const fKey = this.profile.equippedFrame || 'BULWARK';
    const skin = this.profile.equippedSkins?.[fKey] || 'Standard Issue';
    const scarStreak = this.profile.battleScars?.[fKey]?.streak || 0;

    const hullFill =
      skin === 'Obsidian Bastion' ? '#0F172A' :
      skin === 'Tartarus Slag-Corps' ? '#451A03' :
      skin === 'Orbital Grey' ? '#334155' : '#1E293B';

    const sway = Math.sin(this.hangarAnimAngle) * 14;
    ctx.save();
    ctx.translate(cx + sway * 0.3, cy - 10);

    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.fillRect(-52, 25, 28, 62);
    ctx.strokeRect(-52, 25, 28, 62);
    ctx.fillRect(24, 25, 28, 62);
    ctx.strokeRect(24, 25, 28, 62);

    const w = fKey === 'STRIDER' ? 84 : fKey === 'GOLIATH' ? 68 : 118;
    const h = fKey === 'GOLIATH' ? 52 : 88;
    ctx.fillStyle = hullFill;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.fillRect(-w * 0.5, -h * 0.6, w, h);
    ctx.strokeRect(-w * 0.5, -h * 0.6, w, h);

    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(-28, -h * 0.35, 56, 10);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(14, 6); ctx.lineTo(0, 20); ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();

    if (scarStreak > 0) {
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      for (let i = 0; i < Math.min(5, scarStreak); i++) {
        ctx.beginPath();
        ctx.moveTo(-35 + i * 14, -22);
        ctx.lineTo(-24 + i * 14, -4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ==========================================================================
  // LIVE PLAYABLE COMBAT INITIALIZATION & v2.0 60Hz GAME LOOP
  // ==========================================================================
  _bindCombatUiEvents() {
    this.doc.querySelectorAll('.order-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._issueSquadCommand(btn.getAttribute('data-order'));
      });
    });

    this._el('btnAbilQ')?.addEventListener('click', () => this._triggerPlayerAbility('q'));
    this._el('btnAbilE')?.addEventListener('click', () => this._triggerPlayerAbility('e'));
    this._el('btnAbilUlt')?.addEventListener('click', () => this._triggerPlayerAbility('ultimate'));
    this._el('hudMechBanner')?.addEventListener('click', () => this._handleMechAction());
    this._el('hudTempWeaponBar')?.addEventListener('click', () => this._handleContrabandAction());
    this._el('hudOmegaWagerBtn')?.addEventListener('click', () => this._triggerOmegaWager());

    this._el('btnOpenWheel')?.addEventListener('click', () => {
      this._el('stratagemWheel')?.classList.toggle('hidden');
    });
    this.doc.querySelectorAll('.radial-slice').forEach((slice) => {
      slice.addEventListener('click', () => {
        const strat = slice.getAttribute('data-strat');
        this._el('stratagemWheel')?.classList.add('hidden');
        this._executeStratagemOrTool(strat);
      });
    });

    const form = this._el('aegisCommandForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = this._el('inpAegisText');
        const cmd = inp ? inp.value.trim() : '';
        if (cmd) {
          inp.value = '';
          this.sendAegisTacticalCommand(cmd);
        }
      });
    }

    this.doc.querySelectorAll('.chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        const cmd = chip.getAttribute('data-cmd');
        if (cmd) this.sendAegisTacticalCommand(cmd);
      });
    });

    this._el('btnVoicePtt')?.addEventListener('click', () => this._triggerBrowserVoiceRecognition());

    // Pause Accessibility Sliders (HUD Scale & Camera Shake)
    this._el('rngHudScale')?.addEventListener('input', (e) => {
      const val = Number(e.target.value) || 100;
      const lbl = this._el('lblHudScale');
      if (lbl) lbl.textContent = `${val}%`;
      this.doc.documentElement.style.setProperty('--hud-scale', String(val / 100));
    });
    this._el('rngShakeScale')?.addEventListener('input', (e) => {
      const val = Number(e.target.value) || 100;
      const lbl = this._el('lblShakeScale');
      if (lbl) lbl.textContent = `${val}%`;
      this.renderer?.setShakeScale(val / 100);
    });

    this._el('btnPauseMatch')?.addEventListener('click', () => this.togglePause(true));
    this._el('btnResumeMatch')?.addEventListener('click', () => this.togglePause(false));
    this._el('btnAbortToHangar')?.addEventListener('click', () => {
      this.togglePause(false);
      this._finishMatch('SQUAD_WIPED');
    });

    this._el('btnDebriefReturn')?.addEventListener('click', () => {
      this._el('debriefModal')?.classList.add('hidden');
      this.returnToHangar();
    });
    this._el('btnDebriefRedeploy')?.addEventListener('click', () => {
      this._el('debriefModal')?.classList.add('hidden');
      this.startPlayableMatch(this.selectedStageId);
    });
  }

  startPlayableMatch(stageId = 'tartarus') {
    this.selectedStageId = stageId;
    this.world = buildStage(stageId);

    const roleId = this.profile.selectedRole || 'COMMANDER';
    const baseWeapon = WEAPONS[this.selectedWeaponId] || WEAPONS[ROLES[roleId]?.primaryWeaponId] || WEAPONS.ASSAULT_RIFLE;
    const effectiveWeapon = this.profileManager.getEffectiveWeaponStats(baseWeapon) || baseWeapon;
    const pSpawn = this.world.spawnPoints?.playerSquad?.[0] || { x: 320, y: this.world.height - 320 };

    this.player = new Operator({
      id: 'player_1',
      name: this.profile.operatorName || 'VANGUARD-01',
      team: 'PLAYER',
      roleId,
      isPlayer: true,
      x: pSpawn.x,
      y: pSpawn.y,
      angle: 0,
      weapon: effectiveWeapon,
    });

    // Consume & arm equipped 1-sortie Volatile Contraband Prototype Weapon if selected!
    if (typeof this.profileManager.consumeEquippedContrabandOnDeploy === 'function') {
      const sortieContraband = this.profileManager.consumeEquippedContrabandOnDeploy();
      if (sortieContraband && typeof this.player.equipTempWeapon === 'function') {
        this.player.equipTempWeapon(
          sortieContraband.weaponId,
          sortieContraband.durabilityShots,
          sortieContraband.burnInSeconds
        );
      }
    }

    this.squadDirector = new SquadAIDirector();
    const aiMates = this.squadDirector.spawnSquadForPlayer(this.player, pSpawn.x, pSpawn.y);
    this.squad = [this.player, ...aiMates];

    this.ballistics = new BallisticsSystem();
    this.comboSystem = new ComboSystem();
    this.mechSystem = new MechSystem(360);
    this.enemyDirector = new EnemyDirector({ stageId, mode: this.world.mode });

    if (this.world.mode === 'PVPVE') {
      const rSpawns = this.world.spawnPoints?.rivalSquads || [
        { x: this.world.width - 340, y: 340 },
        { x: this.world.width - 340, y: this.world.height - 340 },
      ];
      rSpawns.slice(0, 2).forEach((sp, i) => {
        this.enemyDirector.spawnKestrelSquad(i + 1, sp.x, sp.y);
      });
    }
    this.enemyDirector.spawnSwarmWave(pSpawn.x + 250, pSpawn.y, 1);
    // Immediate 3D Action Sightline: Towering Enemy Siege Mech ~28m straight ahead down the corridor!
    this.mechSystem.deployFrame('KESTREL_1', 'BULWARK', pSpawn.x + 280, pSpawn.y, {
      force: true,
      phase: 2,
      angle: Math.PI,
      world: this.world,
    });

    const isVip = typeof this.profileManager.isVipActive === 'function' && this.profileManager.isVipActive();
    const forcedAnomaly =
      this.selectedVipAnomaly && this.selectedVipAnomaly !== 'RANDOM' && (isVip || this.profile.customAnomalyUnlocked)
        ? this.selectedVipAnomaly
        : null;

    this.matchDirector = new MatchDirector({
      paceMode: this.paceMode,
      rankedMode: true,
      currentRankSR: this.profile.rankedSR,
      weeklyEarnedAC: this.profile.weeklyEarnedAC,
      isVipPrime: isVip,
    });
    this.matchDirector.startMatch(stageId, {
      paceMode: this.paceMode,
      currentRankSR: this.profile.rankedSR,
      weeklyEarnedAC: this.profile.weeklyEarnedAC,
      customAnomaly: forcedAnomaly,
      forcedAnomalies: forcedAnomaly ? [forcedAnomaly] : undefined,
      isVipPrime: isVip,
    });

    this.inMatch = true;
    this.paused = false;
    this.orbitalCooldown = 0;
    this.subGadgetIndex = 0;
    this.aegisIdleTimer = 0;
    this._matchPurges = 0;
    this._matchRodeos = 0;
    this._hasMovedIn3D = false;

    if (this.doc) {
      this._el('hangarScreen')?.classList.remove('active');
      this._el('combatScreen')?.classList.add('active');
      this._el('pauseModal')?.classList.add('hidden');
      this._el('debriefModal')?.classList.add('hidden');
      this._el('hudControlsBanner')?.classList.remove('faded');
      this._handleViewportResize();

      const activeCanvas = this.renderer?.canvas || this._el('gameCanvas3D') || this._el('gameCanvas');
      this.input.attach(activeCanvas);
      this.renderer.setCvdMode(this.cvdMode);
      if (typeof this.renderer.buildWorldScene === 'function') {
        this.renderer.buildWorldScene(this.world);
      }
      this.renderer.camera.x = this.player.x;
      this.renderer.camera.y = this.player.y;
    }

    this._pushCaption('aegis:drop', `[A.E.G.I.S.]: Dropped into ${this.world.name}. 3D over-the-shoulder telemetry online.`);
    this.audio.playPhaseAlert();
    this._initAegisLiveSession();
    this._connectMultiplayerSocket();

    if (typeof performance !== 'undefined' && typeof requestAnimationFrame === 'function') {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this._lastFrameMs = performance.now();
      this._accumulator = 0;
      const loop = (now) => {
        if (!this.inMatch) return;
        const frameDt = Math.min(0.1, Math.max(0, (now - this._lastFrameMs) / 1000));
        this._lastFrameMs = now;

        if (!this.paused) {
          this._accumulator += frameDt;
          const fixedDt = GAME_CONFIG.dt || 1 / 60;
          while (this._accumulator >= fixedDt) {
            this.stepSimulation(fixedDt);
            this._accumulator -= fixedDt;
          }
        }

        this.renderFrame();
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    }
  }

  _handleViewportResize() {
    if (!this.doc || !this.renderer) return;
    const frame = this._el('combatViewportFrame');
    if (frame && frame.clientWidth > 0 && frame.clientHeight > 0) {
      this.renderer.resize(frame.clientWidth, frame.clientHeight);
    } else if (typeof window !== 'undefined') {
      this.renderer.resize(window.innerWidth, window.innerHeight);
    }
  }

  togglePause(forceState = undefined) {
    this.paused = typeof forceState === 'boolean' ? forceState : !this.paused;
    this._el('pauseModal')?.classList.toggle('hidden', !this.paused);
  }

  returnToHangar() {
    this.inMatch = false;
    this.paused = false;
    this.input.detach();
    if (this.ws) {
      try { this.ws.close(); } catch (_e) {}
      this.ws = null;
    }
    if (this.doc) {
      this._el('combatScreen')?.classList.remove('active');
      this._el('hangarScreen')?.classList.add('active');
      this.refreshAllHangarViews();
    }
  }

  // ==========================================================================
  // 60Hz FIXED-TIMESTEP SIMULATION TICK (v2.0)
  // ==========================================================================
  stepSimulation(dt) {
    if (!this.world || !this.player || !this.matchDirector) return;

    const events = [];
    if (this.orbitalCooldown > 0) this.orbitalCooldown = Math.max(0, this.orbitalCooldown - dt);
    if (this.comboToastTimer > 0) {
      this.comboToastTimer = Math.max(0, this.comboToastTimer - dt);
      if (this.comboToastTimer <= 0) this._el('hudComboToast')?.classList.add('hidden');
    }

    // Auto-collapse A.E.G.I.S. Panel chrome after 4.0s of silence (closes Audit Gap 2.1!)
    this.aegisIdleTimer += dt;
    if (this.doc) {
      this._el('hudAegisPanel')?.classList.toggle('collapsed', this.aegisIdleTimer >= 4.0);
    }

    // 1. Sync camera -> world mouse projection + Twin-Stick Right-Stick Gamepad Aim!
    if (this.renderer && this.renderer.canvas) {
      const z = this.renderer.camera.zoom || 1;
      const topLeftX = this.renderer.camera.x - this.renderer.canvas.width / (2 * z);
      const topLeftY = this.renderer.camera.y - this.renderer.canvas.height / (2 * z);
      this.input.updateWorldMouse(topLeftX, topLeftY, z);
    }
    if (typeof this.input.pollGamepadAimAndFire === 'function') {
      this.input.pollGamepadAimAndFire(this.player.x, this.player.y);
    }

    // 2. Global Hotkeys (Pause, Flick-Release Radial Wheel, Voice PTT, Squad Orders, [G], [B], [C], [V])
    if (this.input.justPressed('Escape')) {
      this.togglePause();
      return;
    }

    this._updateFlickRadialWheel();

    if (this.input.justPressed('KeyT')) {
      this.aegisIdleTimer = 0;
      this._triggerBrowserVoiceRecognition();
    }

    const orderPoll = this.input.pollSquadOrder ? this.input.pollSquadOrder() : null;
    if (orderPoll && orderPoll.mode) {
      this._issueSquadCommand(orderPoll.mode);
    }

    if (this.input.isContrabandActionPressed ? this.input.isContrabandActionPressed() : this.input.justPressed('KeyG')) {
      this._handleContrabandAction();
    }

    if (this.input.isOmegaWagerPressed ? this.input.isOmegaWagerPressed() : this.input.justPressed('KeyB')) {
      this._triggerOmegaWager(events);
    }

    if (this.input.isCycleSubGadgetPressed ? this.input.isCycleSubGadgetPressed() : this.input.justPressed('KeyC')) {
      this._cycleSubGadget();
    }

    if (this.input.isMechActionPressed ? this.input.isMechActionPressed() : this.input.justPressed('KeyV')) {
      this._handleMechAction();
    }

    // 3. Gather Active Combatants
    const allHostiles = [
      ...this.enemyDirector.getAllEnemies(),
      ...this.mechSystem.getActiveFrames().filter((m) => (m.hijackedTeam || m.team) !== 'PLAYER'),
    ];
    const playerMechs = this.mechSystem.getActiveFrames('PLAYER');

    const playSpatialSound = (method, sx, sy, ...args) => {
      const occluded = Boolean(
        this.world &&
        typeof this.world.hasLineOfSight === 'function' &&
        !this.world.hasLineOfSight(this.player.x, this.player.y, sx, sy)
      );
      if (typeof this.audio.playSpatial === 'function') {
        this.audio.playSpatial(method, sx, sy, this.player.x, this.player.y, occluded, ...args);
      } else if (typeof this.audio[method] === 'function') {
        this.audio[method](...args);
      }
    };

    const ballisticsCallbacks = {
      events,
      onHit: (hitInfo) => {
        if (hitInfo?.target?.id === this.player.id && hitInfo.x !== undefined) {
          this.renderer?.addDamageIndicator(hitInfo.sourceX ?? hitInfo.x, hitInfo.sourceY ?? hitInfo.y);
        }
        if (hitInfo?.ricochet) {
          playSpatialSound('playRicochet', hitInfo.x ?? this.player.x, hitInfo.y ?? this.player.y);
          this.renderer?.addFloatingText(hitInfo.x, hitInfo.y, 'RICOCHET >=62 deg', '#38BDF8', 0.65);
        } else if (hitInfo?.spalledCover) {
          this.renderer?.addFloatingText(hitInfo.x, hitInfo.y, 'AP5 SPALL!', '#F59E0B', 0.65);
        } else if (hitInfo?.damage > 0 && hitInfo?.crit) {
          this.renderer?.addFloatingText(hitInfo.x, hitInfo.y, `CRIT ${Math.round(hitInfo.damage)}`, '#F59E0B', 0.65);
        }
      },
      onExoticEffect: (fx) => {
        if (!fx) return;
        if (fx.type === 'vortex_pull' || fx.type === 'vortex_detonation') {
          this.renderer?.addEffect({ type: 'vortex', x: fx.x, y: fx.y, radius: fx.radius || 120, duration: 0.6 });
        } else if (fx.type === 'chain_lightning_arc' && fx.points) {
          this.renderer?.addEffect({ type: 'lightning', points: fx.points, duration: 0.25 });
        } else if (fx.type === 'micro_orbital_lance') {
          playSpatialSound('playOrbitalStrike', fx.x, fx.y);
          this.renderer?.addEffect({ type: 'orbital', x: fx.x, y: fx.y, radius: fx.radius || 85, duration: 0.55 });
        }
      },
      onEnemyKilled: (victim) => {
        this.matchDirector.stats.kills += 1;
        this.player.scrapCarried = (this.player.scrapCarried || 0) + (victim.rewardScrap || 25);
        playSpatialSound('playExplosion', victim.x, victim.y, 0.35);
      },
      onBossKilled: (boss) => {
        this.matchDirector.stats.bossKills += 1;
        this.player.zpcCarried = (this.player.zpcCarried || 0) + (boss.zpcDrop || 2);
        playSpatialSound('playExplosion', boss.x, boss.y, 1.0);
        this.renderer?.addShake(16);
        this._pushCaption('aegis:boss', `[A.E.G.I.S.]: Apex target ${boss.name} neutralized! Zero-Point Cores & Relic dropped.`);
      },
    };

    // 4. Local Player Control (3D Third-Person Camera-Relative WASD + 360 Mouse Look OR 2D Fallback)
    const move = this.input.getMovementVector();
    const is3D = Boolean(this.renderer && this.renderer.webglReady);
    const look = typeof this.input.consumeLookDelta === 'function'
      ? this.input.consumeLookDelta()
      : { dx: 0, dy: 0, pitch: 0.04 };
    const gpAim = this.input.gamepad?.aimActive;

    const pilotedMech = this.player.inMechId
      ? playerMechs.find((m) => m.id === this.player.inMechId)
      : null;

    let aimAngle = this.player.angle || 0;
    let moveVecX = move.x ?? move.moveX ?? 0;
    let moveVecY = move.y ?? move.moveY ?? 0;

    if (is3D) {
      const baseYaw = (pilotedMech ? pilotedMech.angle : this.player.angle) || 0;
      aimAngle = baseYaw + look.dx * 0.0026;
      const fwd = -moveVecY;
      const strafe = moveVecX;
      moveVecX = Math.cos(aimAngle) * fwd - Math.sin(aimAngle) * strafe;
      moveVecY = Math.sin(aimAngle) * fwd + Math.cos(aimAngle) * strafe;
      if (!this._hasMovedIn3D && Math.hypot(fwd, strafe) > 0.1) {
        this._hasMovedIn3D = true;
        this._el('hudControlsBanner')?.classList.add('faded');
      }
    } else {
      aimAngle = gpAim
        ? this.input.gamepad.aimAngle
        : Math.atan2(
            (this.input.mouse.worldY || this.player.y) - this.player.y,
            (this.input.mouse.worldX || this.player.x + 100) - this.player.x
          );
    }

    const aimX = is3D || gpAim ? this.player.x + Math.cos(aimAngle) * 260 : (this.input.mouse.worldX || this.player.x + 100);
    const aimY = is3D || gpAim ? this.player.y + Math.sin(aimAngle) * 260 : (this.input.mouse.worldY || this.player.y);
    const isFiring = typeof this.input.isFiringHeld === 'function' ? this.input.isFiringHeld() : this.input.mouse.down;

    if (pilotedMech && pilotedMech.alive) {
      pilotedMech.angle = aimAngle;
      pilotedMech.turretAngle = pilotedMech.angle;
      pilotedMech.applyMovement(moveVecX, moveVecY, Boolean(move.sprinting), dt, this.world);

      if (isFiring) {
        const fired = pilotedMech.tryFirePrimary(this.ballistics, this.world, allHostiles, ballisticsCallbacks);
        if (fired) {
          playSpatialSound('playGunshot', pilotedMech.x, pilotedMech.y, pilotedMech.primaryWeapon?.id || 'ROTARY_35MM');
          this.renderer?.addShake(1.8);
        }
      }
      if (this.input.justPressed('KeyQ') || this.input.justPressed('KeyE')) {
        pilotedMech.activateSecondary(aimX, aimY, allHostiles, events);
      }
    } else if (this.player.alive && !this.player.downed) {
      this.player.angle = aimAngle;
      this.player.applyMovement(moveVecX, moveVecY, Boolean(move.sprinting), dt, this.world);

      if (this.input.justPressed('KeyR')) {
        if (this.player.heat >= 85 && !this.player.overheated) {
          const purgeRes = this.player.triggerActiveCoolantPurge();
          const ok = Boolean(purgeRes && (purgeRes.success || purgeRes === true));
          if (ok) this._matchPurges += 1;
          this.audio.playCoolantPurge(ok);
          this.renderer?.addFloatingText(
            this.player.x,
            this.player.y - 24,
            ok ? 'COOLANT PURGE OVERCHARGE!' : 'PURGE MISSED!',
            ok ? '#22D3EE' : '#EF4444',
            1.1
          );
        } else if (typeof this.player.startReload === 'function') {
          this.player.startReload();
        }
      }

      if (isFiring) {
        const fired = this.player.tryFire(this.ballistics, this.world, allHostiles, ballisticsCallbacks);
        if (fired) {
          const activeId =
            this.player.useTempWeaponActive && this.player.tempWeapon
              ? this.player.tempWeapon.id
              : this.player.weapon?.id;
          playSpatialSound('playGunshot', this.player.x, this.player.y, activeId);
          this.renderer?.addShake(this.player.useTempWeaponActive ? 1.7 : 0.9);
        }
      }

      const abilitySlot = typeof this.input.pollAbilitySlot === 'function' ? this.input.pollAbilitySlot() : null;
      if (abilitySlot === 'q') this._triggerPlayerAbility('q');
      else if (abilitySlot === 'e') this._triggerPlayerAbility('e');
      else if (this.input.justPressed('KeyX')) this._triggerPlayerAbility('ultimate');

      if (this.input.justPressed('KeyF') || this.input.justPressed('Space')) {
        this._handleContextualInteract(events);
      }
    }

    this.player.update(dt, this.world, {
      squad: this.squad,
      enemies: allHostiles,
      mechs: playerMechs,
      ballistics: this.ballistics,
      events,
    });

    // 5. Update Friendly Squad AI, Enemy Director, Vanguard Frames & Hybrid Ballistics
    this.squadDirector.update(dt, {
      world: this.world,
      player: this.player,
      squad: this.squad,
      enemies: allHostiles,
      mechs: playerMechs,
      ballistics: this.ballistics,
      events,
      callbacks: ballisticsCallbacks,
    });

    this.enemyDirector.update(dt, {
      world: this.world,
      playerSquad: this.squad,
      mechs: this.mechSystem.frames,
      ballistics: this.ballistics,
      mechSystem: this.mechSystem,
      phase: this.matchDirector.phase,
      events,
      callbacks: ballisticsCallbacks,
    });

    this.mechSystem.currentPhase = this.matchDirector.phase;
    this.mechSystem.update(dt, this.world, this.squad, this.enemyDirector.getAllEnemies(), this.ballistics, ballisticsCallbacks);

    const allTargets = [
      ...this.squad,
      ...this.enemyDirector.getAllEnemies(),
      ...this.mechSystem.frames,
    ];
    this.ballistics.update(dt, this.world, allTargets, ballisticsCallbacks);

    // 6. Cross-Role Combos (8 Deterministic Synergies + T-Watt Bonus!)
    const allDeployables = this.squad.flatMap((op) => op.deployables || []);
    this.comboSystem.checkAndTriggerCombos(this.squad, allHostiles, allDeployables, events, {
      world: this.world,
      mechs: playerMechs,
    });

    // 7. 3-Phase Match, Anomaly Twist & Raid Director (Single 60Hz World Authority!)
    const prevPhase = this.matchDirector.phase;
    this.matchDirector.update(dt, this.world, this.squad, this.enemyDirector, this.mechSystem, events);
    if (this.matchDirector.phase !== prevPhase) {
      this.audio.playPhaseAlert();
      this._pushCaption(
        `phase:${this.matchDirector.phase}`,
        `[A.E.G.I.S.]: ${this.matchDirector.phaseName} initiated!`
      );
    }

    this._processSimulationEvents(events);

    const camAnchor = pilotedMech || this.player;
    this.renderer?.updateCamera(camAnchor.x, camAnchor.y, dt, this.world.width, this.world.height);

    this._tickMultiplayerSync(dt);

    if (this.input.endFrame) this.input.endFrame();

    if (this.matchDirector.matchOutcome) {
      this._finishMatch(this.matchDirector.matchOutcome);
    }
  }

  _updateFlickRadialWheel() {
    if (!this.doc) return;
    const wheelEl = this._el('stratagemWheel');
    if (!wheelEl) return;

    if (this.input.stratagemWheelHeld) {
      wheelEl.classList.remove('hidden');
      const flick = typeof this.input.getRadialFlickSector === 'function'
        ? this.input.getRadialFlickSector(4)
        : null;
      const slices = this.doc.querySelectorAll('.radial-slice');
      slices.forEach((s, idx) => s.classList.toggle('highlighted', Boolean(flick?.active && flick.sectorIndex === idx)));
    } else {
      const releasedSector = typeof this.input.consumeRadialFlickRelease === 'function'
        ? this.input.consumeRadialFlickRelease()
        : -1;
      if (releasedSector >= 0 && releasedSector < RADIAL_STRATAGEMS.length) {
        wheelEl.classList.add('hidden');
        this._executeStratagemOrTool(RADIAL_STRATAGEMS[releasedSector]);
      } else if (!wheelEl.dataset.sticky) {
        wheelEl.classList.add('hidden');
      }
    }
  }

  _cycleSubGadget() {
    if (!this.player) return;
    const subList = ROLES?.[this.player.roleId]?.subGadgets;
    if (!Array.isArray(subList) || subList.length === 0) return;
    this.subGadgetIndex = (this.subGadgetIndex + 1) % subList.length;
    const selected = subList[this.subGadgetIndex];
    const id = typeof selected === 'string' ? selected : (selected.id || selected.name);
    this.player.selectedSubGadget = id;
    this.audio.playUiClick();
    const lbl = this._el('hudSubGadgetLabel');
    if (lbl) lbl.textContent = `[C] MODE: ${String(id).toUpperCase()}`;
    this._pushCaption('subgadget', `[TACTICAL]: Sub-gadget switched to ${id}.`);
  }

  _handleContrabandAction() {
    if (!this.player || !this.world) return;
    // 1. Try looting nearest Contraband Prototype Crate (Orbital Pod or Slain Enemy/HVT Drop!)
    if (typeof this.world.pickupNearestCrate === 'function') {
      const crate = this.world.pickupNearestCrate(this.player, 68);
      if (crate) {
        if (typeof this.player.equipTempWeapon === 'function') {
          this.player.equipTempWeapon(
            crate.weaponId,
            crate.remainingAmmo ?? crate.durabilityShots,
            crate.remainingTimer ?? crate.burnInSeconds
          );
        }
        if (typeof this.audio.playContrabandLoot === 'function') {
          this.audio.playContrabandLoot(Boolean(crate.isMythic));
        }
        this.renderer?.addFloatingText(
          this.player.x,
          this.player.y - 28,
          `[*] LOOTED ${crate.weaponName || crate.weaponId}!`,
          '#C084FC',
          1.3
        );
        this._pushCaption('aegis:loot', `[A.E.G.I.S.]: Volatile Contraband ${crate.weaponId} equipped! Full-loot if downed.`);
        return;
      }
    }

    // 2. Otherwise toggle between Base Weapon & Equipped Volatile Temporary Weapon
    if (this.player.tempWeapon && typeof this.player.toggleTempWeapon === 'function') {
      this.player.toggleTempWeapon();
      this.audio.playUiClick();
      this.renderer?.addFloatingText(
        this.player.x,
        this.player.y - 22,
        this.player.useTempWeaponActive ? `[*] ${this.player.tempWeapon.name}` : 'BASE WEAPON',
        this.player.useTempWeaponActive ? '#C084FC' : '#E2E8F0',
        0.9
      );
    }
  }

  _triggerOmegaWager(events = []) {
    if (!this.matchDirector || this.matchDirector.phase < 3 || this.matchDirector.omegaWagerActive) return;
    if (typeof this.matchDirector.triggerOmegaWager === 'function') {
      const ok = this.matchDirector.triggerOmegaWager(this.world, this.enemyDirector, events);
      if (ok) {
        if (typeof this.audio.playOmegaWager === 'function') this.audio.playOmegaWager();
        this.renderer?.addShake(14);
        this._pushCaption(
          'aegis:omega',
          '[PROTOCOL OMEGA WAGER]: 2.5x DOUBLE-OR-NOTHING ACTIVE! Hold 30s against Elite Hunters!'
        );
      }
    }
  }

  _processSimulationEvents(events) {
    for (const ev of events) {
      if (!ev || !ev.type) continue;
      if (ev.type === 'COMBO_TRIGGERED' || ev.comboName) {
        this.matchDirector.stats.combosTriggered += 1;
        if (ev.bonusTWatts > 0 && this.mechSystem) {
          this.mechSystem.earnTWatts('PLAYER', ev.bonusTWatts);
        }
        const label = `COMBO: ${(ev.comboName || ev.name || ev.type).toUpperCase()}`;
        const toast = this._el('hudComboToast');
        if (toast) {
          toast.textContent = label;
          toast.classList.remove('hidden');
          this.comboToastTimer = 2.8;
        }
        this.renderer?.addFloatingText(this.player.x, this.player.y - 34, label, '#22D3EE', 1.3);
      } else if (ev.type === 'ANOMALY_TRIGGERED' || ev.anomalyId) {
        if (typeof this.audio.playAnomalyAlert === 'function') this.audio.playAnomalyAlert();
        const aName = ev.name || ev.anomalyId || 'BLACK-SWAN ANOMALY';
        this._pushCaption('aegis:anomaly', `[ANOMALY ALERT]: ${aName} -- ${ev.headline || 'Tactical conditions shifting!'}`);
      } else if (ev.type === 'CONTRABAND_DROPPED' && this.world && typeof this.world.spawnContrabandCrate === 'function') {
        this.world.spawnContrabandCrate(ev.crate || ev);
      } else if (ev.type === 'RODEO_BREACH_COMPLETE') {
        this._matchRodeos += 1;
        this.renderer?.addShake(12);
        this.renderer?.addFloatingText(this.player.x, this.player.y - 26, 'RODEO HATCH BREACH! 1,100 TRUE DMG', '#F59E0B', 1.3);
      } else if (ev.type === 'ZPC_EXTRACTED_FROM_VAULT') {
        this._pushCaption('aegis:zpc', '[A.E.G.I.S.]: Zero-Point Core secured! Escort carrier to extraction.');
      } else if (ev.type === 'BUNKER_OPENED') {
        this._pushCaption('aegis:bunker', `[A.E.G.I.S.]: Encrypted Bunker unsealed! +${ev.acAwarded} Aegis Credits uplinked.`);
      } else if (ev.type === 'RELAY_CAPTURED' && String(ev.team).toUpperCase() === 'PLAYER') {
        this._pushCaption('aegis:relay', `[A.E.G.I.S.]: Sector Relay linked (+${ev.tWattsGranted} Squad T-Watts).`);
      }
    }
  }

  _issueSquadCommand(mode) {
    if (!this.squadDirector) return;
    this.audio.playUiClick();
    const allHostiles = this.enemyDirector ? this.enemyDirector.getAllEnemies() : [];
    const mx = this.input.mouse.worldX || this.player.x;
    const my = this.input.mouse.worldY || this.player.y;
    const nearest = allHostiles.find((e) => Math.hypot(e.x - mx, e.y - my) < 160) || { x: mx, y: my };
    this.squadDirector.setCommand(mode, nearest);

    if (this.doc) {
      this.doc.querySelectorAll('.order-btn').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-order') === mode)
      );
    }
    this._pushCaption(`cmd:${mode}`, `[SQUAD ORDER]: All elements switching to ${mode}.`);
  }

  _triggerPlayerAbility(slot) {
    if (!this.player || !this.player.alive || this.player.inMechId) return;
    const tx = this.input.mouse.worldX || this.player.x + Math.cos(this.player.angle) * 180;
    const ty = this.input.mouse.worldY || this.player.y + Math.sin(this.player.angle) * 180;
    const allHostiles = this.enemyDirector.getAllEnemies();
    const used = this.player.useAbility(slot, tx, ty, {
      squad: this.squad,
      enemies: allHostiles,
      mechs: this.mechSystem.getActiveFrames('PLAYER'),
      world: this.world,
      ballistics: this.ballistics,
      constructType: this.player.selectedSubGadget,
      stratagem: this.player.selectedSubGadget,
    });
    if (used) {
      this.audio.playUiClick();
      this.renderer?.addEffect({
        type: slot === 'ultimate' ? 'orbital' : 'ring',
        x: slot === 'q' ? this.player.x : tx,
        y: slot === 'q' ? this.player.y : ty,
        radius: slot === 'ultimate' ? 140 : 75,
        color: slot === 'ultimate' ? '#F59E0B' : '#22D3EE',
        duration: 0.55,
      });
    }
  }

  _handleContextualInteract(events) {
    if (!this.player || !this.world) return;

    // 1. Player Rodeo Hatch Breach / Cyber-Hijack on nearby enemy mech!
    const enemyMechs = this.mechSystem.getActiveFrames().filter((m) => (m.hijackedTeam || m.team) !== 'PLAYER');
    if (typeof this.mechSystem.tryPlayerRodeoOrHijack === 'function' && enemyMechs.length > 0) {
      const rodeoRes = this.mechSystem.tryPlayerRodeoOrHijack(this.player, enemyMechs, events, this.world);
      if (rodeoRes && rodeoRes.ok) {
        this._matchRodeos += 1;
        this.audio.playExplosion(0.75);
        this.renderer?.addShake(12);
        this._pushCaption('aegis:rodeo', `[A.E.G.I.S.]: ${rodeoRes.action || 'RODEO BREACH'} executed on hostile chassis!`);
        return;
      }
    }

    // 2. Revive downed nearby ally
    const downed = this.squad.find(
      (a) => a.id !== this.player.id && a.alive && a.downed && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 55
    );
    if (downed && typeof downed.revive === 'function') {
      downed.revive(this.player.roleId, false);
      this.matchDirector.stats.revives += 1;
      this.renderer?.addFloatingText(downed.x, downed.y - 20, 'SQUADMATE REVIVED!', '#10B981', 1.1);
      return;
    }

    // 3. Trigger interactive stage hazard valve
    if (typeof this.world.triggerHazard === 'function') {
      for (const h of this.world.hazards || []) {
        if (Math.hypot((h.x || 0) - this.player.x, (h.y || 0) - this.player.y) < 120) {
          this.world.triggerHazard(h.id, events);
          this.renderer?.addFloatingText(this.player.x, this.player.y - 20, 'HAZARD VALVE TRIGGERED!', '#F59E0B', 1.0);
          break;
        }
      }
    }
  }

  _handleMechAction(forcedFrameType = null) {
    if (!this.player || !this.mechSystem || !this.world) return;
    const playerMechs = this.mechSystem.getActiveFrames('PLAYER');

    if (this.player.inMechId) {
      const current = playerMechs.find((m) => m.id === this.player.inMechId);
      if (current) {
        current.disembark(this.player, this.world);
        this.audio.playMechStep();
        this._pushCaption('mech:exit', `[A.E.G.I.S.]: Disembarked ${current.frameType}. Infantry CQB systems active.`);
      }
      return;
    }

    const nearby = playerMechs.find(
      (m) => !m.autonomous && m.crew.length < m.crewCapacity && Math.hypot(m.x - this.player.x, m.y - this.player.y) <= 85
    );
    if (nearby && !forcedFrameType) {
      if (this.world.isInsideVault(this.player.x, this.player.y) && nearby.vaultRestricted) {
        this.renderer?.addFloatingText(this.player.x, this.player.y - 24, '<2.6m VAULT BLOCKS HEAVY MECHS!', '#EF4444');
        return;
      }
      nearby.embark(this.player);
      this.audio.playMechStep();
      this._pushCaption('mech:enter', `[A.E.G.I.S.]: Cockpit sealed. ${nearby.spec?.name || nearby.frameType} online.`);
      return;
    }

    let targetType = String(forcedFrameType || this.profile.equippedFrame || 'BULWARK').toUpperCase();
    const hasCmd = this.squad.some((s) => s.alive && s.roleId === 'COMMANDER');
    let check = this.mechSystem.getDeployCheck('PLAYER', targetType, this.matchDirector.phase, { hasCommander: hasCmd });

    if (!check.allowed && check.reason === 'PHASE_1_HEAVY_ORBITAL_JAMMED') {
      const goliathCheck = this.mechSystem.getDeployCheck('PLAYER', 'GOLIATH', 1, { hasCommander: hasCmd });
      if (goliathCheck.allowed) {
        targetType = 'GOLIATH';
        check = goliathCheck;
      }
    }

    if (!check.allowed) {
      this.renderer?.addFloatingText(this.player.x, this.player.y - 26, `MECH DROP: ${check.reason}`, '#EF4444', 1.2);
      this._pushCaption('mech:deny', `[A.E.G.I.S.]: Cannot deploy ${targetType} (${check.reason}). Capture T-Watt Relays!`);
      return;
    }

    const dropX = this.player.x + Math.cos(this.player.angle) * 68;
    const dropY = this.player.y + Math.sin(this.player.angle) * 68;
    const equippedModuleIds = Object.values(this.profile.equippedHangarModules?.[targetType] || {});
    const frame = this.mechSystem.deployFrame('PLAYER', targetType, dropX, dropY, {
      phase: this.matchDirector.phase,
      hasCommander: hasCmd,
      world: this.world,
      hangarModules: equippedModuleIds,
    });

    if (frame) {
      this.audio.playOrbitalStrike();
      this.renderer?.addShake(10);
      this.renderer?.addEffect({ type: 'orbital', x: frame.x, y: frame.y, radius: 110, duration: 0.7 });
      this._pushCaption('mech:drop', `[A.E.G.I.S.]: ${frame.spec?.name || targetType} dropped! Press [V] to embark.`);
      this._sendWsEvent({ type: 'mech_deploy', frameType: targetType, x: frame.x, y: frame.y });
    }
  }

  // ==========================================================================
  // GEMINI LIVE "A.E.G.I.S." OVERWATCH VOICE & TACTICAL TOOL EXECUTION
  // ==========================================================================
  async _initAegisLiveSession() {
    if (!this.serverOnline || typeof fetch !== 'function') return;
    try {
      const res = await fetch('/api/aegis/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roleId: this.player?.roleId || 'COMMANDER',
          stageId: this.selectedStageId,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        this.aegisSessionMode = data.mode || 'LIVE_INTERACTION';
        const badge = this._el('hudAegisMode');
        if (badge) {
          badge.textContent =
            data.mode && data.mode !== 'local_tactical_fallback'
              ? 'GEMINI LIVE v1beta'
              : 'TACTICAL AI LINK';
        }
      }
    } catch (_err) {}
  }

  _triggerBrowserVoiceRecognition() {
    const SpeechRec =
      typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      const inp = this._el('inpAegisText');
      if (inp) inp.focus();
      this._pushCaption('aegis:mic', '[A.E.G.I.S.]: Type command below or click SCAN / STRIKE / MECH DROP.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      this._pushCaption('aegis:ptt', '[PTT LISTENING...]: Speak tactical directive...');
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) this.sendAegisTacticalCommand(transcript);
      };
      rec.start();
    } catch (_e) {
      this._el('inpAegisText')?.focus();
    }
  }

  async sendAegisTacticalCommand(transcript) {
    this._pushCaption(`user:${Date.now()}`, `[OPERATOR]: "${transcript}"`);

    let toolName = null;
    let caption = null;

    if (this.serverOnline && typeof fetch === 'function') {
      try {
        const res = await fetch('/api/aegis/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript,
            stageId: this.selectedStageId,
            phase: this.matchDirector?.phase || 1,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          toolName = data.toolCall?.name || data.action;
          caption = data.caption;
        }
      } catch (_err) {}
    }

    if (!toolName) {
      const low = transcript.toLowerCase();
      if (low.includes('strike') || low.includes('orbital') || low.includes('rod') || low.includes('bomb')) {
        toolName = 'request_orbital_strike';
      } else if (low.includes('mech') || low.includes('bulwark') || low.includes('strider') || low.includes('anvil') || low.includes('goliath') || low.includes('deploy')) {
        toolName = 'deploy_mech_frame';
      } else if (low.includes('shield') || low.includes('reroute') || low.includes('cool') || low.includes('heal')) {
        toolName = 'reroute_squad_telemetry';
      } else {
        toolName = 'scan_sector_threats';
      }
    }

    this._executeStratagemOrTool(toolName, caption);
  }

  _executeStratagemOrTool(toolOrStrat, serverCaption = null) {
    if (!this.inMatch || !this.player) return;
    const key = String(toolOrStrat || '').toUpperCase();
    const allHostiles = this.enemyDirector.getAllEnemies();

    if (key.includes('STRIKE') || key.includes('ORBITAL')) {
      if (this.orbitalCooldown > 0) {
        this._pushCaption('aegis:cd', `[A.E.G.I.S.]: Orbital rail capacitor recharging (${Math.ceil(this.orbitalCooldown)}s).`);
        return;
      }
      this.orbitalCooldown = 14;
      const priority =
        allHostiles.find((e) => e.isBoss || e.statusEffects?.laserPaintedTimer > 0) || allHostiles[0];
      const sx = priority ? priority.x : (this.input.mouse.worldX || this.player.x + 140);
      const sy = priority ? priority.y : (this.input.mouse.worldY || this.player.y);

      for (const h of allHostiles) {
        const d = Math.hypot(h.x - sx, h.y - sy);
        if (d <= 155 && typeof h.takeDamage === 'function') {
          h.takeDamage(1450 * (1 - d / 220), 5, 0, true);
        }
      }
      this.audio.playOrbitalStrike();
      this.renderer?.addShake(15);
      this.renderer?.addEffect({ type: 'orbital', x: sx, y: sy, radius: 155, duration: 0.85 });
      this.renderer?.addFloatingText(sx, sy - 20, 'ORBITAL KINETIC STRIKE!', '#F59E0B', 1.3);
      this._pushCaption('aegis:strike', serverCaption || '[A.E.G.I.S.]: Tungsten rod impact confirmed. Target zone glassed.');
      this._sendWsEvent({ type: 'orbital_strike', x: sx, y: sy });
    } else if (key.includes('SCAN') || key.includes('THREAT')) {
      if (this.world && typeof this.world.triggerLidarSweep === 'function') {
        this.world.triggerLidarSweep(this.player.x, this.player.y, 950, 10.0);
      }
      let count = 0;
      for (const h of allHostiles) {
        if (h.cloaked) h.cloaked = false;
        if (!h.statusEffects) h.statusEffects = {};
        h.statusEffects.laserPaintedTimer = 10.0;
        h.statusEffects.painted = 10.0;
        count += 1;
      }
      this.audio.playUiClick();
      this.renderer?.addEffect({ type: 'ring', x: this.player.x, y: this.player.y, radius: 420, color: '#22D3EE', duration: 0.7 });
      this._pushCaption('aegis:scan', serverCaption || `[A.E.G.I.S.]: LIDAR sweep pierced Fog-of-War. ${count} hostiles painted (+65% Painted Sky).`);
    } else if (key.includes('MECH') || key.includes('DEPLOY')) {
      this._handleMechAction();
    } else if (key.includes('SHIELD') || key.includes('REROUTE') || key.includes('TELEMETRY')) {
      for (const ally of this.squad) {
        if (!ally.alive) continue;
        ally.heat = Math.max(0, (ally.heat || 0) - 35);
        ally.overheated = false;
        ally.armorHp = Math.min(ally.maxArmorHp || 100, (ally.armorHp || 0) + 45);
      }
      this.audio.playCoolantPurge(true);
      this.renderer?.addEffect({ type: 'ring', x: this.player.x, y: this.player.y, radius: 160, color: '#10B981', duration: 0.6 });
      this._pushCaption('aegis:reroute', serverCaption || '[A.E.G.I.S.]: Telemetry rerouted--squad heat vented -35% & kinetic plates overcharged.');
    }
  }

  _pushCaption(id, text) {
    this.aegisIdleTimer = 0;
    const existingIdx = this.rollingCaptions.findIndex((c) => c.id === id);
    if (existingIdx >= 0) {
      this.rollingCaptions[existingIdx].text = text;
    } else {
      this.rollingCaptions.push({ id, text });
      while (this.rollingCaptions.length > 3) {
        this.rollingCaptions.shift();
      }
    }
    const box = this._el('hudAegisCaptions');
    if (box) {
      box.innerHTML = this.rollingCaptions
        .map((c) => `<div class="cap-row">${c.text}</div>`)
        .join('');
    }
  }

  // ==========================================================================
  // WEBSOCKET 60Hz MULTIPLAYER ROOM RELAY
  // ==========================================================================
  _connectMultiplayerSocket() {
    if (typeof WebSocket === 'undefined' || typeof location === 'undefined') return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;

    try {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}/ws`);
      this.ws = ws;
      const roomId = this._el('inpRoomId')?.value?.trim() || 'MERIDIAN-ALPHA';

      ws.addEventListener('open', () => {
        ws.send(
          JSON.stringify({
            type: 'join',
            roomId,
            operatorName: this.player?.name || 'VANGUARD-01',
            roleId: this.player?.roleId || 'COMMANDER',
            stageId: this.selectedStageId,
          })
        );
      });

      ws.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'room_state' && Array.isArray(msg.players)) {
            for (const p of msg.players) {
              if (p.clientId && p.operatorName !== this.player?.name) {
                this.remotePeers.set(p.clientId, {
                  id: `peer_${p.clientId}`,
                  name: p.operatorName || 'ALLY',
                  roleId: p.roleId || 'BREACHER',
                  team: 'PLAYER',
                  x: Number(p.x) || this.player.x + 40,
                  y: Number(p.y) || this.player.y + 40,
                  angle: Number(p.angle) || 0,
                  hp: Number(p.hp) || 100,
                  maxHp: 100,
                  alive: true,
                });
              }
            }
          } else if (msg.type === 'orbital_strike' && typeof msg.x === 'number') {
            this.renderer?.addEffect({ type: 'orbital', x: msg.x, y: msg.y, radius: 140, duration: 0.8 });
          }
        } catch (_e) {}
      });
    } catch (_err) {
      this.ws = null;
    }
  }

  _tickMultiplayerSync(dt) {
    if (!this.ws || this.ws.readyState !== 1 || !this.player) return;
    this.wsBroadcastTimer -= dt;
    if (this.wsBroadcastTimer <= 0) {
      this.wsBroadcastTimer = 0.05;
      this._sendWsEvent({
        type: 'state',
        x: Math.round(this.player.x),
        y: Math.round(this.player.y),
        angle: Number((this.player.angle || 0).toFixed(2)),
        hp: Math.round(this.player.hp),
        roleId: this.player.roleId,
      });
    }
  }

  _sendWsEvent(payload) {
    if (this.ws && this.ws.readyState === 1) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch (_e) {}
    }
  }

  // ==========================================================================
  // HUD RENDERING & SIGNED POST-MATCH DEBRIEF (v2.0)
  // ==========================================================================
  renderFrame() {
    if (!this.renderer || !this.world || !this.player) return;
    const allSquadRender = [...this.squad, ...this.remotePeers.values()];
    const allEnemiesRender = this.enemyDirector.getAllEnemies();

    this.renderer.render({
      world: this.world,
      player: this.player,
      squad: allSquadRender,
      enemies: allEnemiesRender,
      mechs: this.mechSystem.frames,
      ballistics: this.ballistics,
      matchDirector: this.matchDirector,
      mouseWorld: { x: this.input.mouse.worldX, y: this.input.mouse.worldY },
      adsZoom: Boolean(this.input.mouse.rightDown),
      pitch: this.input.pitch || 0.04,
    });

    this._updateCombatHudDom(allEnemiesRender);
  }

  _updateCombatHudDom(allEnemies) {
    if (!this.doc || !this.player || !this.matchDirector) return;
    const md = this.matchDirector;
    const p = this.player;
    const pilotedMech = p.inMechId
      ? this.mechSystem.getActiveFrames('PLAYER').find((m) => m.id === p.inMechId)
      : null;

    const setTxt = (id, val) => {
      const el = this._el(id);
      if (el) el.textContent = val;
    };

    setTxt('hudPhaseName', (md.phaseName || `PHASE ${md.phase}`).toUpperCase());
    const timerSec = md.escapeRunActive ? md.escapeRemainingSec : md.phaseRemainingSec;
    setTxt('hudPhaseClock', formatClock(timerSec));
    setTxt('hudThreatCounter', `HOSTILES: ${allEnemies.length}`);

    // Active Black-Swan Anomaly Banner
    const anomBanner = this._el('hudAnomalyBanner');
    const activeAnoms = (md.activeAnomalies || []).filter((a) => a && a.active !== false);
    if (anomBanner) {
      anomBanner.classList.toggle('hidden', activeAnoms.length === 0);
      if (activeAnoms.length > 0) {
        const top = activeAnoms[activeAnoms.length - 1];
        setTxt('hudAnomalyTitle', `${top.name || top.id} (${Math.ceil(top.remainingSec || 0)}s)`);
      }
    }

    // Phase 3 Double-or-Nothing Omega Wager Prompt
    const omegaBtn = this._el('hudOmegaWagerBtn');
    if (omegaBtn) {
      const canWager = md.phase >= 3 && !md.omegaWagerActive && md.mode === 'PVPVE';
      omegaBtn.classList.toggle('hidden', !canWager);
    }

    const extBanner = this._el('hudExtractionBanner');
    if (extBanner) {
      extBanner.classList.toggle('hidden', !md.extractionActive);
      if (md.extractionActive) {
        setTxt('hudExtractLabel', md.omegaWagerActive ? '[!] OMEGA 2.5x EXTRACTION HOLD:' : 'DROPSHIP EXTRACTION HOLD:');
        const fill = this._el('hudExtractFill');
        if (fill) fill.style.width = `${Math.round((md.extractionProgress || 0) * 100)}%`;
        setTxt('hudExtractTime', `${Math.max(0, md.extractionTimer).toFixed(1)}s`);
      }
    }

    const liveBoss = (this.enemyDirector.bosses || []).find((b) => b && b.alive);
    const bossBar = this._el('hudBossBar');
    if (bossBar) {
      bossBar.classList.toggle('hidden', !liveBoss);
      if (liveBoss) {
        const pct = Math.max(0, Math.round((liveBoss.hp / (liveBoss.maxHp || 1)) * 100));
        setTxt('hudBossName', liveBoss.name.toUpperCase());
        setTxt('hudBossHpText', `${pct}%`);
        const bf = this._el('hudBossHpFill');
        if (bf) bf.style.width = `${pct}%`;
      }
    }

    setTxt('hudStageLabel', this.world.name.toUpperCase());
    const objBox = this._el('hudObjectivesList');
    if (objBox) {
      objBox.innerHTML = (md.activeObjectives || [])
        .slice(0, 3)
        .map((o) => `<div>${o.completed ? '[OK]' : '[>>]'} ${o.title}</div>`)
        .join('');
    }
    const totalZpc = this.squad.reduce((s, op) => s + (op.zpcCarried || 0), 0);
    const totalScrap = this.squad.reduce((s, op) => s + (op.scrapCarried || 0), 0);
    setTxt('hudLootZpc', String(totalZpc));
    setTxt('hudLootScrap', String(totalScrap));
    setTxt('hudLootAc', String(md.stats.aegisCreditsFound || 0));

    // Center Prompts: Coolant Purge, Nearby Contraband Crate [G], Nearby Enemy Mech Rodeo [F]
    const heat = Math.round(pilotedMech ? (pilotedMech.heat || 0) : (p.heat || 0));
    const inPurge = !pilotedMech && heat >= 90 && heat <= 99 && !p.overheated;
    this._el('hudPurgePrompt')?.classList.toggle('hidden', !inPurge);

    const nearCrate = (this.world.lootCrates || []).some(
      (c) => c && !c.looted && !c.pickedUp && Math.hypot(c.x - p.x, c.y - p.y) <= 72
    );
    this._el('hudContrabandPrompt')?.classList.toggle('hidden', !nearCrate);

    const nearEnemyMech = !pilotedMech && this.mechSystem.getActiveFrames().some(
      (m) => (m.hijackedTeam || m.team) !== 'PLAYER' && Math.hypot(m.x - p.x, m.y - p.y) <= 72
    );
    this._el('hudInteractPrompt')?.classList.toggle('hidden', !nearEnemyMech);

    // Volatile Temporary Contraband Weapon HUD Bar
    const tempBar = this._el('hudTempWeaponBar');
    if (tempBar) {
      const hasTemp = Boolean(p.tempWeapon && (p.tempAmmo ?? 1) > 0 && (p.tempBurnTimer ?? 1) > 0);
      tempBar.classList.toggle('hidden', !hasTemp);
      if (hasTemp) {
        tempBar.classList.toggle('active-exotic', Boolean(p.useTempWeaponActive));
        setTxt('hudTempWpnName', `[*] [G] ${p.tempWeapon.name || p.tempWeapon.id}${p.useTempWeaponActive ? ' [ACTIVE]' : ''}`);
        setTxt('hudTempWpnStats', `${p.tempAmmo ?? 0} SHOTS // ${Math.ceil(p.tempBurnTimer ?? 0)}s`);
        const maxT = p.tempWeapon.burnInSeconds || 90;
        const fill = this._el('hudTempBurnFill');
        if (fill) fill.style.width = `${Math.max(0, Math.min(100, ((p.tempBurnTimer ?? maxT) / maxT) * 100))}%`;
      }
    }

    const alliesEl = this._el('hudAlliesStack');
    if (alliesEl) {
      alliesEl.innerHTML = this.squad
        .filter((a) => a.id !== p.id)
        .map((a) => {
          const st = !a.alive ? 'KIA' : a.downed ? 'DOWNED!' : a.inMechId ? 'IN MECH' : `${Math.round(a.hp)} HP`;
          return `<div class="ally-hud-card"><span>${a.name} // ${a.roleId}</span><strong class="${a.downed ? 'crimson-text' : 'cyan-text'}">${st}</strong></div>`;
        })
        .join('');
    }

    if (pilotedMech) {
      setTxt('hudRoleTitle', `[COCKPIT] ${pilotedMech.spec?.code || pilotedMech.frameType}`);
      setTxt('hudHpReadout', `${Math.round(pilotedMech.hp)} / ${pilotedMech.maxHp} HP`);
      setTxt('hudArmorLabel', `ABLATIVE AP${pilotedMech.frontArmorTier}`);
      const hpFill = this._el('hudHpFill');
      if (hpFill) hpFill.style.width = `${Math.max(0, (pilotedMech.hp / pilotedMech.maxHp) * 100)}%`;
      const armFill = this._el('hudArmorFill');
      if (armFill) armFill.style.width = `${Math.max(0, (pilotedMech.armorHp / Math.max(1, pilotedMech.maxArmorHp || 1600)) * 100)}%`;
    } else {
      setTxt('hudRoleTitle', `[A1] ${p.roleId}`);
      setTxt('hudHpReadout', `${Math.round(p.hp)} / ${p.maxHp} HP`);
      setTxt('hudArmorLabel', `ARMOR TIER ${p.frontArmorTier}`);
      const hpFill = this._el('hudHpFill');
      if (hpFill) hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
      const armFill = this._el('hudArmorFill');
      if (armFill) armFill.style.width = `${Math.max(0, (p.armorHp / Math.max(1, p.maxArmorHp || 100)) * 100)}%`;
    }

    setTxt('hudEncumbranceTag', (p.zpcCarried || 0) > 0 ? `(-${p.zpcCarried * 10}% ZPC)` : '');
    setTxt('hudHeatPct', `${heat}%`);
    const heatFill = this._el('hudHeatFill');
    if (heatFill) {
      heatFill.style.width = `${Math.min(100, heat)}%`;
      heatFill.className = `mini-fill ${p.overheated ? 'crimson' : inPurge ? 'cyan' : 'amber'}`;
    }
    const stamFill = this._el('hudStaminaFill');
    if (stamFill) stamFill.style.width = `${Math.max(0, p.stamina ?? 100)}%`;

    const frameKey = this.profile.equippedFrame || 'BULWARK';
    const hasCmd = this.squad.some((s) => s.alive && s.roleId === 'COMMANDER');
    const cost = this.mechSystem.getFrameCost(frameKey, hasCmd);
    const tw = Math.floor(this.mechSystem.getTWatts('PLAYER'));
    const check = this.mechSystem.getDeployCheck('PLAYER', frameKey, md.phase, { hasCommander: hasCmd });
    const mechBtn = this._el('hudMechBanner');
    if (mechBtn) {
      mechBtn.classList.toggle('ready', check.allowed || Boolean(pilotedMech));
      if (pilotedMech) {
        mechBtn.innerHTML = `[V] PILOTING ${pilotedMech.frameType} // [RMB] SECONDARY | [V] DISEMBARK`;
      } else if (check.allowed) {
        mechBtn.innerHTML = `[V] T-WATTS: ${tw} / ${cost} // <strong>[V] DEPLOY ${frameKey} READY!</strong>`;
      } else {
        mechBtn.innerHTML = `[V] T-WATTS: ${tw} / ${cost} // ${frameKey} (${check.reason === 'PHASE_1_HEAVY_ORBITAL_JAMMED' ? 'PH.2 UNLOCK / [V] GOLIATH 300' : 'CHARGING'})`;
      }
    }

    const activeWpn = pilotedMech
      ? pilotedMech.primaryWeapon
      : (p.useTempWeaponActive && p.tempWeapon ? p.tempWeapon : p.weapon);
    setTxt('hudWeaponName', (activeWpn?.name || 'WEAPON').toUpperCase());
    setTxt('hudWeaponAp', `AP${activeWpn?.ap || 2} // ${p.useTempWeaponActive && p.tempWeapon ? 'EXOTIC VOLATILE' : '0-25m HITSCAN'}`);
    setTxt(
      'hudAmmoMag',
      pilotedMech
        ? 'INF'
        : p.useTempWeaponActive && p.tempWeapon
          ? String(p.tempAmmo ?? 0)
          : p.reloading
            ? 'RLD'
            : String(p.ammo ?? 30)
    );

    const roleSpec = ROLES[p.roleId] || {};
    const cds = p.abilityCooldowns || { q: 0, e: 0, ultimate: 0 };
    setTxt('hudAbilQName', roleSpec.abilities?.q?.name || 'GADGET');
    setTxt('hudAbilEName', roleSpec.abilities?.e?.name || 'SUPPORT');
    setTxt('hudAbilUltName', roleSpec.abilities?.ultimate?.name || 'ULT');
    setTxt('hudAbilQCd', cds.q > 0 ? `${Math.ceil(cds.q)}s` : 'RDY');
    setTxt('hudAbilECd', cds.e > 0 ? `${Math.ceil(cds.e)}s` : 'RDY');
    setTxt('hudAbilUltCd', cds.ultimate > 0 ? `${Math.ceil(cds.ultimate)}s` : 'RDY');
  }

  async _finishMatch(outcome) {
    if (!this.inMatch) return;
    this.inMatch = false;
    this.input.detach();

    const isVip = typeof this.profileManager.isVipActive === 'function' && this.profileManager.isVipActive();
    const stats = this.matchDirector.collectSquadStats(this.squad, this.mechSystem);
    const rewards =
      this.matchDirector.lastRewards ||
      this.matchDirector.computeMatchRewards(outcome, stats, { isVipPrime: isVip });

    // Bank unspent extracted Temporary Prototype Weapon back into Contraband Locker!
    if (rewards.victory && this.player?.tempWeapon && (this.player.tempAmmo || 0) > 0) {
      if (typeof this.profileManager.bankExtractedTempWeapon === 'function') {
        this.profileManager.bankExtractedTempWeapon(this.player.tempWeapon.id, this.player.tempAmmo);
      }
    }

    // Evaluate Daily Tactical Contracts
    if (typeof this.profileManager.evaluateContracts === 'function') {
      this.profileManager.evaluateContracts({
        ...stats,
        outcome,
        purgesCompleted: this._matchPurges,
        rodeoBreaches: this._matchRodeos,
        extractedWithContraband: Boolean(rewards.victory && this.player?.tempWeapon),
        omegaWagerWon: Boolean(rewards.victory && this.matchDirector.omegaWagerActive),
      });
    }

    const applied = this.profileManager.applyMatchRewards({
      ...rewards,
      frameId: this.profile.equippedFrame,
    });

    // Server-Authoritative Signed Match Receipt when online!
    let receiptVerified = false;
    if (this.serverOnline && typeof fetch === 'function') {
      try {
        const res = await fetch('/api/match/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            operatorName: this.profile.operatorName,
            stageId: this.selectedStageId,
            outcome,
            durationSec: Math.max(15, Math.round(this.matchDirector.elapsedSec || 60)),
            stats,
            omegaWagerWon: Boolean(rewards.victory && this.matchDirector.omegaWagerActive),
            isVipPrime: isVip,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          receiptVerified = Boolean(data.receipt?.signature || data.signature);
        }
      } catch (_e) {}
    }

    if (!this.doc) return;
    const modal = this._el('debriefModal');
    if (!modal) return;

    const win = rewards.victory;
    this._el('debriefOutcomeTitle').textContent =
      outcome === 'RAID_CLEARED'
        ? 'ENDGAME RAID CLEARED -- ARCHON-ZERO SHATTERED!'
        : win
          ? (this.matchDirector.omegaWagerActive ? '[!] OMEGA WAGER WON (2.5x HAUL!)' : 'ORBITAL EXTRACTION SUCCESSFUL')
          : `SQUAD WIPED -- ${isVip ? '50% VIP' : '35%'} BLACKBOX INSURANCE RECOVERED`;
    this._el('debriefOutcomeTitle').className = win ? 'emerald-text' : 'crimson-text';
    this._el('debriefStageName').textContent = this.world?.name || this.selectedStageId.toUpperCase();
    const recBadge = this._el('debriefReceiptBadge');
    if (recBadge) {
      recBadge.textContent = receiptVerified ? 'HMAC RECEIPT: SERVER VERIFIED' : 'LOCAL LEDGER SAVED';
    }
    this._el('debriefSubtitle').textContent = win
      ? '100% of extracted Zero-Point Cores, Salvage Scrap, War Medals & Contraband Prototypes transferred to Hangar.'
      : `Physical Zero-Point Cores lost; Blackbox Pod recovered ${isVip ? '50% (VIP Prime)' : '35%'} Salvage Scrap & 100% Combat XP.`;

    const grid = this._el('debriefLedgerGrid');
    if (grid) {
      grid.innerHTML = `
        <div class="debrief-stat"><span>SALVAGE SCRAP</span><strong class="amber-text">+${applied.scrapGranted} SS</strong></div>
        <div class="debrief-stat"><span>ZERO-POINT CORES</span><strong class="amber-text">+${applied.zpcGranted} ZPC</strong></div>
        <div class="debrief-stat"><span>AEGIS CREDITS</span><strong class="cyan-text">+${applied.acGranted} AC</strong></div>
        <div class="debrief-stat"><span>WAR MEDALS</span><strong class="emerald-text">+${applied.warMedalsGranted} WM</strong></div>
        <div class="debrief-stat"><span>OPERATOR XP</span><strong>+${applied.xpGranted} XP (RK ${applied.newRank})</strong></div>
        <div class="debrief-stat"><span>RANKED RATING</span><strong class="${applied.srDelta >= 0 ? 'emerald-text' : 'crimson-text'}">${applied.srDelta >= 0 ? `+${applied.srDelta}` : applied.srDelta} SR (${applied.newRankedSR})</strong></div>
      `;
    }
    modal.classList.remove('hidden');
  }
}

export function createGameClient(doc = typeof document !== 'undefined' ? document : null) {
  return new IronboundGameClient(doc);
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.ironboundClient = createGameClient(document);
    });
  } else {
    window.ironboundClient = createGameClient(document);
  }
}
