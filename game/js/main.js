// ============================================================================
// IRONBOUND: PROTOCOL ZERO — Playable Client Orchestrator, Command Hangar UI,
// 60Hz Tactical Match Loop, WebSocket Co-op & Gemini Live A.E.G.I.S. Link
// Safe to import in both Browser ES Modules and headless Node.js >=20 tests.
// ============================================================================

import { PALETTE, GAME_CONFIG, ROLES, FRAMES, WEAPONS } from './constants.js';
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
  computeRankStateFromXp,
} from './progression.js';
import { WARBONDS, QUARTERMASTER_STORE, StoreManager } from './warbonds.js';
import { TacticalRenderer } from './renderer.js';

const INFANTRY_WEAPON_IDS = [
  'ASSAULT_RIFLE',
  'BREACH_SHOTGUN',
  'PDW_SMG',
  'DMR_RIFLE',
  'LMG_SUPPRESSOR',
  'COIL_SNIPER',
  'ANTI_MECH_LAUNCHER',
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

    this.selectedStageId = 'tartarus';
    this.selectedWarbondId = WARBONDS[0]?.id || 'wb_protocol_initiate';
    this.selectedWeaponId =
      ROLES?.[this.profile.selectedRole]?.primaryWeaponId || 'ASSAULT_RIFLE';
    this.paceMode = 'TACTICAL_FAST';
    this.aspectMode = 'desktop';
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

    this.rollingCaptions = [
      { id: 'boot:aegis', text: '[A.E.G.I.S.]: Orbital telemetry linked. Press [T] or click a command.' },
    ];
    this.comboToastTimer = 0;
    this.orbitalCooldown = 0;
    this.hangarAnimAngle = 0;
    this._rafId = null;
    this._lastFrameMs = 0;
    this._accumulator = 0;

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
    const gameCanvas = this._el('gameCanvas');
    const miniCanvas = this._el('minimapCanvas');
    this.renderer = new TacticalRenderer(gameCanvas, miniCanvas, PALETTE);

    // Ensure starter resources feel generous and fun on brand-new profile
    if ((this.profile.matchHistory?.length || 0) === 0 && this.profile.currencies.salvageScrap === 0) {
      this.profile.currencies.salvageScrap = 1250;
      this.profile.currencies.zeroPointCores = 2;
      this.profile.currencies.warMedals = 25;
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
      srv.textContent = online ? 'SERVER: 60Hz ONLINE' : 'SERVER: LOCAL SOLO SIM';
      srv.className = online ? 'status-pill emerald' : 'status-pill';
    }
    if (aeg) {
      aeg.textContent = geminiLive ? 'A.E.G.I.S.: GEMINI LIVE v1beta' : 'A.E.G.I.S.: TACTICAL AI READY';
    }
  }

  // ==========================================================================
  // HANGAR META-HUB UI BINDINGS & VIEWS
  // ==========================================================================
  _bindHangarEvents() {
    // Navigation tabs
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

    // Aspect ratio Desktop 16:9 vs Steam Deck 1280x800 (16:10)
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

    // Colorblind CVD Mode
    const selCvd = this._el('selCvdMode');
    if (selCvd) {
      selCvd.addEventListener('change', (e) => {
        this.doc.body.setAttribute('data-cvd', e.target.value);
      });
    }

    // WebAudio Synth Mute
    const btnMute = this._el('btnAudioMute');
    if (btnMute) {
      btnMute.addEventListener('click', () => {
        this.muted = !this.muted;
        this.audio.setMuted(this.muted);
        btnMute.textContent = this.muted ? 'SFX: MUTED' : 'SFX: ON';
      });
    }

    // Pace selector
    const selPace = this._el('selPaceMode');
    if (selPace) {
      selPace.addEventListener('change', (e) => {
        this.paceMode = e.target.value;
      });
    }

    // Launch Orbital Drop!
    const btnLaunch = this._el('btnLaunchDrop');
    if (btnLaunch) {
      btnLaunch.addEventListener('click', () => {
        this.audio.playUiClick();
        this.startPlayableMatch(this.selectedStageId);
      });
    }

    // Sandbox +1,000 AC Preview Top-Up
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
    setTxt('uiWeeklyAcCap', `${p.weeklyEarnedAC || 0} / 350 AC`);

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

    const stagesList = Object.values(STAGES);
    for (const st of stagesList) {
      const card = this.doc.createElement('button');
      card.type = 'button';
      card.className = `stage-card${st.id === this.selectedStageId ? ' selected' : ''}`;
      const isRaid = st.mode === 'RAID';
      card.innerHTML = `
        <div class="card-title-row">
          <span>${st.name}</span>
          <span class="status-pill ${isRaid ? 'amber' : 'cyan'} mono">${st.mode}</span>
        </div>
        <div class="muted" style="font-size:0.78rem;">${st.subtitle || ''}</div>
        <div class="mono crimson-text" style="font-size:0.73rem;">APEX THREAT: ${st.bossName}</div>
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

    const setTxt = (id, val) => {
      const el = this._el(id);
      if (el) el.textContent = val;
    };
    setTxt('briefModeBadge', activeStage.mode === 'RAID' ? '3-ENCOUNTER CO-OP RAID' : '4V4V4VE EXTRACTION');
    setTxt('briefStageTitle', activeStage.name);
    setTxt('briefStageSub', activeStage.subtitle || '');
    setTxt('briefHazards', (activeStage.hazardsDesc || '').slice(0, 95));
    setTxt('briefBoss', activeStage.bossName);
    setTxt('deployRoleLabel', ROLES[roleKey]?.name || roleKey);
    setTxt('deployWeaponLabel', weaponObj?.name || this.selectedWeaponId);
    setTxt('deployFrameLabel', FRAME_SPECS[frameKey]?.name || frameKey);
    setTxt('deploySquadList', aiRoles.join(', '));
  }

  _renderLoadoutTab() {
    const roleBox = this._el('roleSelectContainer');
    const wpnBox = this._el('weaponSelectContainer');
    const attBox = this._el('attachmentSlotsContainer');
    const statsBox = this._el('weaponStatsReadout');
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
      const qName = r.abilities?.q?.name || 'Tactical Q';
      const eName = r.abilities?.e?.name || 'Support E';
      const uName = r.abilities?.ultimate?.name || 'Ultimate';
      btn.innerHTML = `
        <div class="card-title-row">
          <span>${r.name}</span>
          <span class="mono amber-text" style="font-size:0.72rem;">LV.${roleLv} // TIER-${r.frontArmorTier} ARMOR</span>
        </div>
        <div class="muted" style="font-size:0.76rem;">${r.title || ''} — HP ${r.hp}</div>
        <div class="mono cyan-text" style="font-size:0.71rem;">[Q] ${qName} · [E] ${eName} · [X] ${uName}</div>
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

    // 2. Weapons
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
          <span class="mono cyan-text" style="font-size:0.72rem;">AP${w.ap} // ${w.rpm} RPM</span>
        </div>
        <div class="mono muted" style="font-size:0.72rem;">DMG: ${w.damage} · MAG: ${w.magSize} · HEAT/SHOT: ${w.heatPerShot}</div>
      `;
      btn.addEventListener('click', () => {
        this.audio.playUiClick();
        this.selectedWeaponId = wId;
        this._renderLoadoutTab();
        this._renderDeployTab();
      });
      wpnBox.appendChild(btn);
    }

    // 3. Effective Stats & Zero-Sum Attachments
    const baseWpn = WEAPONS[this.selectedWeaponId] || WEAPONS.ASSAULT_RIFLE;
    const eff = this.profileManager.getEffectiveWeaponStats(baseWpn) || baseWpn;
    statsBox.innerHTML = `
      <div class="stat-line"><span>INVARIANT DPS (0% P2W INFLATION):</span> <strong class="emerald-text">${eff.effectiveDps || eff.damage} DPS (AP${eff.ap})</strong></div>
      <div class="stat-line"><span>EFFECTIVE RANGE:</span> <strong>${Math.round((eff.rangePx || 600) / 10)}m (0–25m Hitscan)</strong></div>
      <div class="stat-line"><span>MUZZLE VELOCITY:</span> <strong>${Math.round((eff.projectileSpeed || 780) / 10)} m/s</strong></div>
      <div class="stat-line"><span>MAGAZINE / RELOAD:</span> <strong>${eff.magSize} RDS / ${eff.reloadSec}s</strong></div>
      <div class="stat-line"><span>HEAT PER SHOT:</span> <strong class="amber-text">${eff.heatPerShot}%</strong></div>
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
          <span class="mono amber-text" style="font-size:0.68rem;">[${att.slot.toUpperCase()}] ${isEquipped ? 'EQUIPPED' : 'EQUIP'}</span>
        </div>
        <div class="emerald-text" style="font-size:0.72rem;">+ ${att.upside}</div>
        <div class="crimson-text" style="font-size:0.72rem;">- ${att.downside}</div>
      `;
      card.addEventListener('click', () => {
        this.audio.playUiClick();
        if (isEquipped) {
          this.profileManager.equipAttachment(baseWpn.id, att.slot, 'none');
        } else {
          this.profileManager.equipAttachment(baseWpn.id, att.slot, att.id);
        }
        this._renderLoadoutTab();
      });
      attBox.appendChild(card);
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
        <div class="mono muted" style="font-size:0.72rem;">HP: ${spec.hp} + ${spec.armorHp} AP${spec.frontArmorTier} · H: ${spec.heightMeters}m</div>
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

    // Chassis Skins
    const skins = ['Standard Issue', 'Obsidian Bastion', 'Tartarus Slag-Corps', 'Orbital Grey'];
    const currentSkin = this.profile.equippedSkins?.[activeFrameKey] || 'Standard Issue';
    skinStrip.innerHTML = '';
    for (const sk of skins) {
      const b = this.doc.createElement('button');
      b.type = 'button';
      b.className = `util-btn${currentSkin === sk ? ' amber' : ''}`;
      b.textContent = sk;
      b.addEventListener('click', () => {
        this.audio.playUiClick();
        if (!this.profile.equippedSkins) this.profile.equippedSkins = {};
        this.profile.equippedSkins[activeFrameKey] = sk;
        this.profileManager.save();
        this._renderMechBayTab();
      });
      skinStrip.appendChild(b);
    }

    // Hangar Engineering Modules (Crafted solely with SS + ZPC!)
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
    const detailBox = this._el('warbondDetailBox');
    const qmBox = this._el('quartermasterContainer');
    const auditBadge = this._el('p2wAuditBadge');
    if (!tabsStrip || !detailBox || !qmBox) return;

    const audit = StoreManager.auditZeroPayToWin();
    if (auditBadge) {
      auditBadge.textContent = audit.compliant ? 'ZERO-P2W AUDIT: 100% COMPLIANT' : 'AUDIT WARNING';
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
        this._renderWarbondsTab();
      });
      tabsStrip.appendChild(b);
    }

    const wb = WARBONDS.find((w) => w.id === this.selectedWarbondId) || WARBONDS[0];
    const isUnlocked = wb.isFree || (this.profile.unlockedWarbonds || []).includes(wb.id);
    const rawClaimed = this.profile.claimedWarbondNodes;
    const claimedList = Array.isArray(rawClaimed)
      ? rawClaimed
      : Array.isArray(rawClaimed?.[wb.id])
        ? rawClaimed[wb.id]
        : [];
    const claimed = new Set(claimedList);

    let html = `
      <div class="brief-box" style="margin-top:0.6rem;">
        <div class="card-title-row">
          <span>${wb.name}</span>
          <span class="mono emerald-text" style="font-size:0.74rem;">NEVER EXPIRES // ${wb.totalEarnableAC} AC EARNABLE</span>
        </div>
        <div class="muted" style="font-size:0.8rem;">${wb.subtitle}</div>
        ${
          !isUnlocked
            ? `<button type="button" id="btnUnlockWb" class="cta-launch small" style="margin-top:0.4rem;">UNLOCK PERMANENT WARBOND (${wb.costAC} AC)</button>`
            : `<div class="mono cyan-text" style="font-size:0.75rem;">CATALOG UNLOCKED — SPEND WAR MEDALS TO CLAIM NODES</div>`
        }
      </div>
      <div class="warbond-nodes-grid">
    `;

    for (const node of wb.nodes.slice(0, 12)) {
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

    // Quartermaster Direct-Purchase Cosmetics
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
          <span class="mono ${isOwned ? 'emerald-text' : 'cyan-text'}" style="font-size:0.74rem;">
            ${isOwned ? 'OWNED' : `${item.costAC} AC`}
          </span>
        </div>
        <div class="muted" style="font-size:0.75rem;">${item.description || item.category || 'Cosmetic Identity Item (0 Combat Stats)'}</div>
      `;
      card.addEventListener('click', () => {
        if (isOwned) return;
        this.audio.playUiClick();
        this.storeManager.purchaseStoreCosmetic(this.profileManager, item.id);
        this.refreshAllHangarViews();
      });
      qmBox.appendChild(card);
    }
  }

  _renderWarMapTab() {
    const contribEl = this._el('regimentContribLabel');
    const careerEl = this._el('careerSummaryBadge');
    const roleGrid = this._el('roleMasteryGrid');
    const histBox = this._el('matchHistoryContainer');
    if (!roleGrid || !histBox) return;

    const reg = this.profile.regimentContribution || { totalPoints: 0, sectors: [] };
    if (contribEl) contribEl.textContent = `REGIMENT CONTRIBUTION: ${reg.totalPoints || 0} PTS (CRUISER TIER ${reg.cruiserTier || 1})`;
    if (careerEl) careerEl.textContent = `${(this.profile.matchHistory || []).length} DEPLOYMENTS // ${(this.profile.achievements || []).length} ACHIEVEMENTS`;

    roleGrid.innerHTML = '';
    for (const rKey of ['BREACHER', 'ENGINEER', 'RECON', 'COMMANDER']) {
      const lv = this.profile.roleLevels?.[rKey] || 1;
      const d = this.doc.createElement('div');
      d.className = 'brief-box';
      d.innerHTML = `<span class="muted" style="font-size:0.72rem;">${rKey}</span><strong class="amber-text">MASTERY LV. ${lv} / 25</strong>`;
      roleGrid.appendChild(d);
    }

    histBox.innerHTML = '';
    const hist = this.profile.matchHistory || [];
    if (hist.length === 0) {
      histBox.innerHTML = `<div class="muted">No orbital deployments logged yet. Launch a drop from Tab 01!</div>`;
    } else {
      for (const h of hist.slice(0, 10)) {
        const win = h.outcome === 'EXTRACTED' || h.outcome === 'RAID_CLEARED';
        const row = this.doc.createElement('div');
        row.className = 'brief-box';
        row.innerHTML = `
          <div class="summary-row">
            <strong class="${win ? 'emerald-text' : 'crimson-text'}">${h.outcome} — ${String(h.stageId).toUpperCase()}</strong>
            <span>${h.srDelta >= 0 ? `+${h.srDelta}` : h.srDelta} SR</span>
          </div>
          <div style="font-size:0.72rem;" class="muted">
            +${h.scrapGranted} SS · +${h.zpcGranted} ZPC · +${h.acGranted} AC · +${h.warMedalsGranted} Medals (${h.roleId})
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
    const r = 128;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const count = Math.max(18, sectors.length || 18);
    for (let i = 0; i < count; i++) {
      const s = sectors[i] || { progress: i < 4 ? 100 : 35, liberated: i < 4 };
      const a0 = (i / count) * Math.PI * 2 - Math.PI * 0.5;
      const a1 = ((i + 0.82) / count) * Math.PI * 2 - Math.PI * 0.5;
      ctx.strokeStyle = s.liberated ? '#10B981' : (s.progress > 40 ? '#F59E0B' : '#EF4444');
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.stroke();
    }

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MERIDIAN ORBITAL RING', cx, cy - 6);
    ctx.fillStyle = '#06B6D4';
    ctx.font = '12px monospace';
    const libCount = sectors.filter((s) => s.liberated).length;
    ctx.fillText(`${libCount} / 18 SECTORS LIBERATED`, cx, cy + 16);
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

    // Gantry turntable rings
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

    // Mech legs
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.fillRect(-52, 25, 28, 62);
    ctx.strokeRect(-52, 25, 28, 62);
    ctx.fillRect(24, 25, 28, 62);
    ctx.strokeRect(24, 25, 28, 62);

    // Armored Torso
    const w = fKey === 'STRIDER' ? 84 : fKey === 'GOLIATH' ? 68 : 118;
    const h = fKey === 'GOLIATH' ? 52 : 88;
    ctx.fillStyle = hullFill;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.fillRect(-w * 0.5, -h * 0.6, w, h);
    ctx.strokeRect(-w * 0.5, -h * 0.6, w, h);

    // Visor & Core
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(-28, -h * 0.35, 56, 10);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(14, 6); ctx.lineTo(0, 20); ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();

    // Battle-scar carbon scorch marks based on survival streak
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
  // LIVE PLAYABLE COMBAT INITIALIZATION & 60Hz GAME LOOP
  // ==========================================================================
  _bindCombatUiEvents() {
    // Squad Order buttons [1-4]
    this.doc.querySelectorAll('.order-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-order');
        this._issueSquadCommand(mode);
      });
    });

    // Ability slot clicks
    this._el('btnAbilQ')?.addEventListener('click', () => this._triggerPlayerAbility('q'));
    this._el('btnAbilE')?.addEventListener('click', () => this._triggerPlayerAbility('e'));
    this._el('btnAbilUlt')?.addEventListener('click', () => this._triggerPlayerAbility('ultimate'));

    // Mech call-in banner click
    this._el('hudMechBanner')?.addEventListener('click', () => this._handleMechAction());

    // Overwatch Stratagem Wheel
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

    // A.E.G.I.S. Gemini Live Voice / Text Command Bar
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

    // Pause & Debrief Modals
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
      weapon: effectiveWeapon,
    });

    this.squadDirector = new SquadAIDirector();
    const aiMates = this.squadDirector.spawnSquadForPlayer(this.player, pSpawn.x, pSpawn.y);
    this.squad = [this.player, ...aiMates];

    this.ballistics = new BallisticsSystem();
    this.comboSystem = new ComboSystem();
    this.mechSystem = new MechSystem(360);
    this.enemyDirector = new EnemyDirector({ stageId, mode: this.world.mode });

    // Spawn initial Kestrel PMC rival squads (in PvPvE) + initial Iron Swarm perimeter guards
    if (this.world.mode === 'PVPVE') {
      const rSpawns = this.world.spawnPoints?.rivalSquads || [
        { x: this.world.width - 340, y: 340 },
        { x: this.world.width - 340, y: this.world.height - 340 },
      ];
      rSpawns.slice(0, 2).forEach((sp, i) => {
        this.enemyDirector.spawnKestrelSquad(i + 1, sp.x, sp.y);
      });
    }
    this.enemyDirector.spawnSwarmWave(this.world.width * 0.5, this.world.height * 0.55, 1);

    this.matchDirector = new MatchDirector({
      paceMode: this.paceMode,
      rankedMode: true,
      currentRankSR: this.profile.rankedSR,
      weeklyEarnedAC: this.profile.weeklyEarnedAC,
    });
    this.matchDirector.startMatch(stageId, {
      paceMode: this.paceMode,
      currentRankSR: this.profile.rankedSR,
      weeklyEarnedAC: this.profile.weeklyEarnedAC,
    });

    this.inMatch = true;
    this.paused = false;
    this.orbitalCooldown = 0;

    if (this.doc) {
      this._el('hangarScreen')?.classList.remove('active');
      this._el('combatScreen')?.classList.add('active');
      this._el('pauseModal')?.classList.add('hidden');
      this._el('debriefModal')?.classList.add('hidden');
      this._handleViewportResize();

      const canvas = this._el('gameCanvas');
      this.input.attach(canvas);
      this.renderer.camera.x = this.player.x;
      this.renderer.camera.y = this.player.y;
    }

    this._pushCaption('aegis:drop', `[A.E.G.I.S.]: Dropped into ${this.world.name}. Hybrid ballistics online.`);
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
  // 60Hz FIXED-TIMESTEP SIMULATION TICK
  // ==========================================================================
  stepSimulation(dt) {
    if (!this.world || !this.player || !this.matchDirector) return;

    const events = [];
    if (this.orbitalCooldown > 0) this.orbitalCooldown = Math.max(0, this.orbitalCooldown - dt);
    if (this.comboToastTimer > 0) {
      this.comboToastTimer = Math.max(0, this.comboToastTimer - dt);
      if (this.comboToastTimer <= 0) this._el('hudComboToast')?.classList.add('hidden');
    }

    // 1. Sync camera -> world mouse projection
    if (this.renderer && this.renderer.canvas) {
      const z = this.renderer.camera.zoom || 1;
      const topLeftX = this.renderer.camera.x - this.renderer.canvas.width / (2 * z);
      const topLeftY = this.renderer.camera.y - this.renderer.canvas.height / (2 * z);
      this.input.updateWorldMouse(topLeftX, topLeftY, z);
    }

    // 2. Global Hotkeys (Pause, Radial Wheel, Voice PTT, Squad Orders)
    if (this.input.justPressed('Escape')) {
      this.togglePause();
      return;
    }

    if (this.doc) {
      const wheelEl = this._el('stratagemWheel');
      if (wheelEl && this.input.stratagemWheelHeld !== undefined) {
        if (this.input.isDown('Tab') || this.input.isDown('AltLeft')) {
          wheelEl.classList.remove('hidden');
        } else if (!wheelEl.dataset.sticky) {
          wheelEl.classList.add('hidden');
        }
      }
    }

    if (this.input.justPressed('KeyT')) {
      this._triggerBrowserVoiceRecognition();
    }

    const orderPoll = this.input.pollSquadOrder ? this.input.pollSquadOrder() : null;
    if (orderPoll && orderPoll.mode) {
      this._issueSquadCommand(orderPoll.mode);
    }

    if (this.input.isMechActionPressed ? this.input.isMechActionPressed() : this.input.justPressed('KeyV')) {
      this._handleMechAction();
    }

    // 3. Gather Active Combatants
    const allHostiles = [
      ...this.enemyDirector.getAllEnemies(),
      ...this.mechSystem.getActiveFrames().filter((m) => m.team !== 'PLAYER'),
    ];
    const playerMechs = this.mechSystem.getActiveFrames('PLAYER');

    const ballisticsCallbacks = {
      events,
      onHit: (hitInfo) => {
        if (hitInfo?.ricochet) {
          this.audio.playRicochet();
          this.renderer?.addFloatingText(hitInfo.x, hitInfo.y, 'RICOCHET >=62°', '#38BDF8', 0.65);
        } else if (hitInfo?.damage > 0 && hitInfo?.crit) {
          this.renderer?.addFloatingText(hitInfo.x, hitInfo.y, `CRIT ${Math.round(hitInfo.damage)}`, '#F59E0B', 0.65);
        }
      },
      onEnemyKilled: (victim) => {
        this.matchDirector.stats.kills += 1;
        this.player.scrapCarried = (this.player.scrapCarried || 0) + (victim.rewardScrap || 25);
        this.audio.playExplosion(0.35);
      },
      onBossKilled: (boss) => {
        this.matchDirector.stats.bossKills += 1;
        this.player.zpcCarried = (this.player.zpcCarried || 0) + (boss.zpcDrop || 2);
        this.audio.playExplosion(1.0);
        this.renderer?.addShake(16);
        this._pushCaption('aegis:boss', `[A.E.G.I.S.]: Apex target ${boss.name} neutralized! Zero-Point Cores dropped.`);
      },
    };

    // 4. Local Player Control (On Foot OR Inside Vanguard Frame Cockpit!)
    const move = this.input.getMovementVector();
    const aimX = this.input.mouse.worldX || this.player.x + 100;
    const aimY = this.input.mouse.worldY || this.player.y;

    const pilotedMech = this.player.inMechId
      ? playerMechs.find((m) => m.id === this.player.inMechId)
      : null;

    if (pilotedMech && pilotedMech.alive) {
      pilotedMech.angle = Math.atan2(aimY - pilotedMech.y, aimX - pilotedMech.x);
      pilotedMech.turretAngle = pilotedMech.angle;
      pilotedMech.applyMovement(move.x ?? move.moveX ?? 0, move.y ?? move.moveY ?? 0, Boolean(move.sprinting), dt, this.world);

      if (this.input.mouse.down) {
        const fired = pilotedMech.tryFirePrimary(this.ballistics, this.world, allHostiles, ballisticsCallbacks);
        if (fired) {
          this.audio.playGunshot(pilotedMech.primaryWeapon?.id || 'ROTARY_35MM');
          this.renderer?.addShake(1.8);
        }
      }
      if (this.input.mouse.justRightClicked || this.input.justPressed('KeyQ') || this.input.justPressed('KeyE')) {
        pilotedMech.activateSecondary(aimX, aimY, allHostiles, events);
      }
    } else if (this.player.alive && !this.player.downed) {
      this.player.angle = Math.atan2(aimY - this.player.y, aimX - this.player.x);
      this.player.applyMovement(move.x ?? move.moveX ?? 0, move.y ?? move.moveY ?? 0, Boolean(move.sprinting), dt, this.world);

      // [R] Precision 90-99% Active Coolant Purge OR Tactical Weapon Reload!
      if (this.input.justPressed('KeyR')) {
        if (this.player.heat >= 85 && !this.player.overheated) {
          const purgeRes = this.player.triggerActiveCoolantPurge();
          const ok = Boolean(purgeRes && (purgeRes.success || purgeRes === true));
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

      if (this.input.mouse.down) {
        const fired = this.player.tryFire(this.ballistics, this.world, allHostiles, ballisticsCallbacks);
        if (fired) {
          this.audio.playGunshot(this.player.weapon?.id);
          this.renderer?.addShake(0.9);
        }
      }

      if (this.input.justPressed('KeyQ')) this._triggerPlayerAbility('q');
      if (this.input.justPressed('KeyE')) this._triggerPlayerAbility('e');
      if (this.input.justPressed('KeyX')) this._triggerPlayerAbility('ultimate');

      // [F] or [Space] Contextual Interact (Trigger Stage Hazard Valve / Revive Downed Ally)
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

    // 6. Cross-Role Combos (8 Deterministic Synergies!)
    const allDeployables = this.squad.flatMap((op) => op.deployables || []);
    this.comboSystem.checkAndTriggerCombos(this.squad, allHostiles, allDeployables, events, {
      world: this.world,
      mechs: playerMechs,
    });

    // 7. 3-Phase Match & Raid Director (ticks world relays, bunkers, ZPC vaults & biome hazards once per 60Hz frame)
    const prevPhase = this.matchDirector.phase;
    this.matchDirector.update(dt, this.world, this.squad, this.enemyDirector, this.mechSystem, events);
    if (this.matchDirector.phase !== prevPhase) {
      this.audio.playPhaseAlert();
      this._pushCaption(
        `phase:${this.matchDirector.phase}`,
        `[A.E.G.I.S.]: ${this.matchDirector.phaseName} initiated!`
      );
    }

    // Process emitted gameplay events for HUD feedback
    this._processSimulationEvents(events);

    // Camera follow active body (mech or infantry)
    const camAnchor = pilotedMech || this.player;
    this.renderer?.updateCamera(camAnchor.x, camAnchor.y, dt, this.world.width, this.world.height);

    // WebSocket Co-op State Relay
    this._tickMultiplayerSync(dt);

    if (this.input.endFrame) this.input.endFrame();

    // Check Match Conclusion
    if (this.matchDirector.matchOutcome) {
      this._finishMatch(this.matchDirector.matchOutcome);
    }
  }

  _processSimulationEvents(events) {
    for (const ev of events) {
      if (!ev || !ev.type) continue;
      if (ev.type === 'COMBO_TRIGGERED' || ev.comboName) {
        this.matchDirector.stats.combosTriggered += 1;
        const label = `COMBO: ${(ev.comboName || ev.name || ev.type).toUpperCase()}`;
        const toast = this._el('hudComboToast');
        if (toast) {
          toast.textContent = label;
          toast.classList.remove('hidden');
          this.comboToastTimer = 2.8;
        }
        this.renderer?.addFloatingText(this.player.x, this.player.y - 34, label, '#22D3EE', 1.3);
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
    // 1. Revive downed nearby ally
    const downed = this.squad.find(
      (a) => a.id !== this.player.id && a.alive && a.downed && Math.hypot(a.x - this.player.x, a.y - this.player.y) < 55
    );
    if (downed && typeof downed.revive === 'function') {
      downed.revive(this.player.roleId, false);
      this.matchDirector.stats.revives += 1;
      this.renderer?.addFloatingText(downed.x, downed.y - 20, 'SQUADMATE REVIVED!', '#10B981', 1.1);
      return;
    }

    // 2. Trigger interactive stage hazard (e.g. Tartarus Molten Slag Valve)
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

    // 1. Disembark if currently piloting a Vanguard Frame
    if (this.player.inMechId) {
      const current = playerMechs.find((m) => m.id === this.player.inMechId);
      if (current) {
        current.disembark(this.player, this.world);
        this.audio.playMechStep();
        this._pushCaption('mech:exit', `[A.E.G.I.S.]: Disembarked ${current.frameType}. Infantry CQB systems active.`);
      }
      return;
    }

    // 2. Embark nearby friendly unpiloted Vanguard Frame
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

    // 3. Call in Orbital Vanguard Frame Drop!
    let targetType = String(forcedFrameType || this.profile.equippedFrame || 'BULWARK').toUpperCase();
    const hasCmd = this.squad.some((s) => s.alive && s.roleId === 'COMMANDER');
    let check = this.mechSystem.getDeployCheck('PLAYER', targetType, this.matchDirector.phase, { hasCommander: hasCmd });

    // Helpful fallback: if Phase 1 blocks heavy frames and player has 300 T-W, offer/deploy Phase-1-legal Goliath!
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
    const frame = this.mechSystem.deployFrame('PLAYER', targetType, dropX, dropY, {
      phase: this.matchDirector.phase,
      hasCommander: hasCmd,
      world: this.world,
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
    } catch (_err) {
      // Seamless local tactical fallback
    }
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
        if (transcript) {
          this.sendAegisTacticalCommand(transcript);
        }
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
      } catch (_err) {
        // Fallback to local parser below
      }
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
        allHostiles.find((e) => e.isBoss || e.statusEffects?.laserPaintedTimer > 0) ||
        allHostiles[0];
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
      this._pushCaption('aegis:scan', serverCaption || `[A.E.G.I.S.]: LIDAR sweep complete. ${count} hostiles laser-painted (+65% Painted Sky crit ready).`);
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
      this._pushCaption('aegis:reroute', serverCaption || '[A.E.G.I.S.]: Telemetry rerouted—squad heat vented -35% & kinetic plates overcharged.');
    }
  }

  _pushCaption(id, text) {
    // 3-Row Rolling Captions Buffer keyed by transcript_id:source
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
      this.wsBroadcastTimer = 0.05; // 20Hz network state snapshot over 60Hz server hub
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
  // HUD RENDERING & POST-MATCH DEBRIEF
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

    // Top Center Phase & Timer
    setTxt('hudPhaseName', (md.phaseName || `PHASE ${md.phase}`).toUpperCase());
    const timerSec = md.escapeRunActive ? md.escapeRemainingSec : md.phaseRemainingSec;
    setTxt('hudPhaseClock', formatClock(timerSec));
    setTxt('hudThreatCounter', `HOSTILES: ${allEnemies.length}`);

    // Extraction Hold Bar
    const extBanner = this._el('hudExtractionBanner');
    if (extBanner) {
      extBanner.classList.toggle('hidden', !md.extractionActive);
      if (md.extractionActive) {
        const fill = this._el('hudExtractFill');
        if (fill) fill.style.width = `${Math.round((md.extractionProgress || 0) * 100)}%`;
        setTxt('hudExtractTime', `${Math.max(0, md.extractionTimer).toFixed(1)}s`);
      }
    }

    // Apex Boss Bar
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

    // Top Right Objectives & Carried Loot
    setTxt('hudStageLabel', this.world.name.toUpperCase());
    const objBox = this._el('hudObjectivesList');
    if (objBox) {
      objBox.innerHTML = (md.activeObjectives || [])
        .slice(0, 3)
        .map((o) => `<div>${o.completed ? '✓' : '◆'} ${o.title}</div>`)
        .join('');
    }
    const totalZpc = this.squad.reduce((s, op) => s + (op.zpcCarried || 0), 0);
    const totalScrap = this.squad.reduce((s, op) => s + (op.scrapCarried || 0), 0);
    setTxt('hudLootZpc', String(totalZpc));
    setTxt('hudLootScrap', String(totalScrap));
    setTxt('hudLootAc', String(md.stats.aegisCreditsFound || 0));

    // Center Coolant Purge Alert (90-99% Heat Window!)
    const heat = Math.round(pilotedMech ? (pilotedMech.heat || 0) : (p.heat || 0));
    const inPurge = !pilotedMech && heat >= 90 && heat <= 99 && !p.overheated;
    this._el('hudPurgePrompt')?.classList.toggle('hidden', !inPurge);

    // Bottom Left Allies & Vitals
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

    setTxt('hudHeatPct', `${heat}%`);
    const heatFill = this._el('hudHeatFill');
    if (heatFill) {
      heatFill.style.width = `${Math.min(100, heat)}%`;
      heatFill.className = `mini-fill ${p.overheated ? 'crimson' : inPurge ? 'cyan' : 'amber'}`;
    }
    const stamFill = this._el('hudStaminaFill');
    if (stamFill) stamFill.style.width = `${Math.max(0, p.stamina ?? 100)}%`;

    // Bottom Right Weapon, Abilities & T-Watt Mech Banner
    const frameKey = this.profile.equippedFrame || 'BULWARK';
    const hasCmd = this.squad.some((s) => s.alive && s.roleId === 'COMMANDER');
    const cost = this.mechSystem.getFrameCost(frameKey, hasCmd);
    const tw = Math.floor(this.mechSystem.getTWatts('PLAYER'));
    const check = this.mechSystem.getDeployCheck('PLAYER', frameKey, md.phase, { hasCommander: hasCmd });
    const mechBtn = this._el('hudMechBanner');
    if (mechBtn) {
      mechBtn.classList.toggle('ready', check.allowed || Boolean(pilotedMech));
      if (pilotedMech) {
        mechBtn.innerHTML = `⬡ PILOTING ${pilotedMech.frameType} // [RMB] SECONDARY · [V] DISEMBARK`;
      } else if (check.allowed) {
        mechBtn.innerHTML = `⬡ T-WATTS: ${tw} / ${cost} // <strong>[V] DEPLOY ${frameKey} READY!</strong>`;
      } else {
        mechBtn.innerHTML = `⬡ T-WATTS: ${tw} / ${cost} // ${frameKey} (${check.reason === 'PHASE_1_HEAVY_ORBITAL_JAMMED' ? 'PH.2 UNLOCK / [V] GOLIATH 300' : 'CHARGING'})`;
      }
    }

    const wpn = pilotedMech ? pilotedMech.primaryWeapon : p.weapon;
    setTxt('hudWeaponName', (wpn?.name || 'WEAPON').toUpperCase());
    setTxt('hudWeaponAp', `AP${wpn?.ap || 2} // 0–25m HITSCAN`);
    setTxt('hudAmmoMag', pilotedMech ? 'INF' : (p.reloading ? 'RLD' : String(p.ammo ?? 30)));

    const roleSpec = ROLES[p.roleId] || {};
    const cds = p.abilityCooldowns || { q: 0, e: 0, ultimate: 0 };
    setTxt('hudAbilQName', roleSpec.abilities?.q?.name || 'GADGET');
    setTxt('hudAbilEName', roleSpec.abilities?.e?.name || 'SUPPORT');
    setTxt('hudAbilUltName', roleSpec.abilities?.ultimate?.name || 'ULT');
    setTxt('hudAbilQCd', cds.q > 0 ? `${Math.ceil(cds.q)}s` : 'RDY');
    setTxt('hudAbilECd', cds.e > 0 ? `${Math.ceil(cds.e)}s` : 'RDY');
    setTxt('hudAbilUltCd', cds.ultimate > 0 ? `${Math.ceil(cds.ultimate)}s` : 'RDY');
  }

  _finishMatch(outcome) {
    if (!this.inMatch) return;
    this.inMatch = false;
    this.input.detach();

    const stats = this.matchDirector.collectSquadStats(this.squad, this.mechSystem);
    const rewards = this.matchDirector.lastRewards || this.matchDirector.computeMatchRewards(outcome, stats);
    const applied = this.profileManager.applyMatchRewards({
      ...rewards,
      frameId: this.profile.equippedFrame,
    });
    if (this.serverOnline) {
      this.profileManager.syncWithServer('');
    }

    if (!this.doc) return;
    const modal = this._el('debriefModal');
    if (!modal) return;

    const win = rewards.victory;
    this._el('debriefOutcomeTitle').textContent =
      outcome === 'RAID_CLEARED'
        ? 'ENDGAME RAID CLEARED — ARCHON-ZERO SHATTERED!'
        : win
          ? 'ORBITAL EXTRACTION SUCCESSFUL'
          : 'SQUAD WIPED — 35% BLACKBOX INSURANCE RECOVERED';
    this._el('debriefOutcomeTitle').className = win ? 'emerald-text' : 'crimson-text';
    this._el('debriefStageName').textContent = this.world?.name || this.selectedStageId.toUpperCase();
    this._el('debriefSubtitle').textContent = win
      ? '100% of extracted Zero-Point Cores, Salvage Scrap, and War Medals transferred to Aegis Carrier Hangar.'
      : 'Physical Zero-Point Cores lost in orbital collapse; Blackbox Telemetry Pod recovered 35% Salvage Scrap & 100% Combat XP.';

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

// Auto-boot only inside a real browser DOM environment
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.ironboundClient = createGameClient(document);
    });
  } else {
    window.ironboundClient = createGameClient(document);
  }
}
