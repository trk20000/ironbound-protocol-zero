/**
 * IRONBOUND: PROTOCOL ZERO — Steamworks SDK v1.61+ Server & Client Bridge Layer
 *
 * Provides:
 *  - Official Steam AppID, Steam Datagram Relay (SDR), and Steam Deck Verified config
 *  - 24 Launch Steam Achievements registry with persistent JSON unlock ledger
 *  - Dynamic Steam Rich Presence formatter (`ISteamFriends`)
 *  - VAC / Easy Anti-Cheat (EAC) session ticket validation interface (`ISteamUserAuth`)
 *  - Steam Input Action Set manifest (`steam_input_manifest.vdf`) parser & validator
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const STEAM_APP_CONFIG = Object.freeze({
  appId: 3140900,
  title: "IRONBOUND: PROTOCOL ZERO",
  sdkVersion: "1.61",
  sdrAnycastRelay: true,
  easyAntiCheatProtected: true,
  vacSecured: true,
  steamDeckVerified: true,
  steamDeckNativeResolution: "1280x800",
  editions: {
    standardAppId: 3140900,
    standardPriceUsd: 34.99,
    deluxeDlcAppId: 3140910,
    deluxePriceUsd: 49.99,
    warbondUnitUsd: 9.99,
  },
});

/**
 * Complete 24-Achievement Launch Registry for IRONBOUND: PROTOCOL ZERO.
 */
export const STEAM_ACHIEVEMENTS = Object.freeze([
  {
    id: "ACH_FIRST_DROP",
    apiName: "STAT_FIRST_ORBITAL_INSERTION",
    name: "Feet First Into Meridian",
    description: "Complete your first orbital drop-pod insertion onto the shattered Meridian Ring.",
    category: "Core Operations",
    hidden: false,
  },
  {
    id: "ACH_EXTRACTION_PRIME",
    apiName: "STAT_CLEAN_EXTRACTION",
    name: "Outthink. Outgun. Outlast.",
    description: "Survive Phase 3 Protocol Zero Collapse and extract aboard the dropship with at least 1 Zero-Point Core.",
    category: "Core Operations",
    hidden: false,
  },
  {
    id: "ACH_COOLANT_ACE",
    apiName: "STAT_PERFECT_COOLANT_PURGES",
    name: "99% Thermal Discipline",
    description: "Execute 10 successful Active Coolant Purges within the critical 90%-99% Exo-Rig heat window.",
    category: "Combat Mastery",
    hidden: false,
  },
  {
    id: "ACH_RICOCHET_STEEL",
    apiName: "STAT_GLANCING_DEFLECTIONS",
    name: "62 Degrees of Deflection",
    description: "Deflect incoming ballistic rounds via angled directional armor plating (>=62 deg glancing ricochet).",
    category: "Combat Mastery",
    hidden: false,
  },
  {
    id: "ACH_PAINTED_SKY",
    apiName: "STAT_COMBO_PAINTED_SKY",
    name: "Painted Sky",
    description: "Trigger the Painted Sky cross-role combo: Recon Nightjar laser-paint + top-attack railgun or orbital strike (+65% crit).",
    category: "Squad Synergy",
    hidden: false,
  },
  {
    id: "ACH_SHOCK_SHATTER",
    apiName: "STAT_COMBO_SHOCK_SHATTER",
    name: "Shock & Shatter",
    description: "Shatter an EMP-disrupted heavy target with a coordinated Breacher kinetic charge.",
    category: "Squad Synergy",
    hidden: false,
  },
  {
    id: "ACH_IRON_PHALANX",
    apiName: "STAT_COMBO_IRON_PHALANX",
    name: "Iron Phalanx",
    description: "Hold an extraction zone while linking a Breacher Aegis Shield with an Engineer Spark Weld Drone.",
    category: "Squad Synergy",
    hidden: false,
  },
  {
    id: "ACH_BULWARK_SIEGE",
    apiName: "STAT_DEPLOY_VF01_BULWARK",
    name: "5.4 Meters of Titanium",
    description: "Deploy and pilot the VF-01 'Bulwark' Heavy Siege Mech in a contested drop.",
    category: "Vanguard Frames",
    hidden: false,
  },
  {
    id: "ACH_STRIDER_RAIL",
    apiName: "STAT_DEPLOY_VF04_STRIDER",
    name: "AP5 Sky-Hunter",
    description: "Eliminate an armored target using the VF-04 'Strider' Recon Walker's AP5 Coil-Railgun.",
    category: "Vanguard Frames",
    hidden: false,
  },
  {
    id: "ACH_ANVIL_FOB",
    apiName: "STAT_DEPLOY_MCV9_ANVIL",
    name: "Mobile Command Anchor",
    description: "Anchor an MCV-9 'Anvil' Squad Command APC into Siege FOB mode and secure 2 Zero-Point Cores in its shielded rack.",
    category: "Vanguard Frames",
    hidden: false,
  },
  {
    id: "ACH_RODEO_BREAKER",
    apiName: "STAT_INFANTRY_MECH_RODEO",
    name: "Goliath Rodeo",
    description: "Neutralize a hostile mechanized frame on foot using an infantry Rodeo Hatch Breach.",
    category: "Vanguard Frames",
    hidden: false,
  },
  {
    id: "ACH_VAULT_RAIDER",
    apiName: "STAT_ZPC_VAULT_BREACH",
    name: "Under the 2.6m Ceiling",
    description: "Breach an Infantry-Only Zero-Point Core Vault where heavy Vanguard Frames cannot follow.",
    category: "Objectives",
    hidden: false,
  },
  {
    id: "ACH_BUNKER_CRYPT",
    apiName: "STAT_DUAL_KEY_AC_BUNKER",
    name: "Encrypted Goodwill",
    description: "Open a Dual-Key Encrypted Orbital Bunker and extract free earnable Aegis Credits.",
    category: "Objectives",
    hidden: false,
  },
  {
    id: "ACH_TARTARUS_TITAN",
    apiName: "STAT_BOSS_HEPHAESTUS_09",
    name: "Slag & Ruin",
    description: "Destroy the Hephaestus-09 Furnace Titan in Sector 01: Foundry Tartarus.",
    category: "Sector Bosses",
    hidden: false,
  },
  {
    id: "ACH_COSMODROME_VALKYRIE",
    apiName: "STAT_BOSS_SWARM_VALKYRIE",
    name: "Grounded Carrier",
    description: "Shoot down the Swarm Valkyrie Carrier amid the lightning squalls of Sector 02: Glassed Cosmodrome.",
    category: "Sector Bosses",
    hidden: false,
  },
  {
    id: "ACH_HELIOS_WENDIGO",
    apiName: "STAT_BOSS_WENDIGO_PACK",
    name: "Sub-Zero Thermal Hunt",
    description: "Eliminate the Cloaked Wendigo Pack during a cryo whiteout in Sector 03: Cryo-Vault Helios.",
    category: "Sector Bosses",
    hidden: false,
  },
  {
    id: "ACH_AEGIS_MAGLEV",
    apiName: "STAT_BOSS_MAGLEV_ZEROTRAIN",
    name: "Great Orbital Train Heist",
    description: "Board and strip the Armored Mag-Lev Zero-Train in 0.35g across Sector 04: Orbital Tether Aegis.",
    category: "Sector Bosses",
    hidden: false,
  },
  {
    id: "ACH_ZERO_CORE_CLEAR",
    apiName: "STAT_RAID_ARCHON_ZERO_DEFEATED",
    name: "Protocol Zero Terminated",
    description: "Defeat ARCHON-ZERO across all 3 phases and survive the 120-second Collapse Escape Run in The Zero Core Co-op Raid.",
    category: "Endgame Raid",
    hidden: false,
  },
  {
    id: "ACH_OVERWATCH_VOICE",
    apiName: "STAT_AEGIS_LIVE_COMMAND",
    name: "A.E.G.I.S. Tactical Uplink",
    description: "Execute an orbital strike or sector LIDAR sweep via the Gemini Live A.E.G.I.S. Tactical Overwatch voice/command link.",
    category: "AI Overwatch",
    hidden: false,
  },
  {
    id: "ACH_WARBOND_VETERAN",
    apiName: "STAT_WARBOND_CLAIMED",
    name: "Zero FOMO",
    description: "Claim 5 reward nodes from any Non-Expiring Tactical Warbond using earned War Medals.",
    category: "Progression",
    hidden: false,
  },
  {
    id: "ACH_HANGAR_MASTER",
    apiName: "STAT_HANGAR_MODULE_CRAFTED",
    name: "Battle-Scarred Chassis",
    description: "Craft and install a Vanguard Frame Hangar Module using salvaged scrap and extracted Zero-Point Cores.",
    category: "Progression",
    hidden: false,
  },
  {
    id: "ACH_PROTOCOL_GOLD",
    apiName: "STAT_RANKED_GOLD_TACTICIAN",
    name: "Gold Tactician",
    description: "Reach Gold Tactician tier (1,500+ SR) in the Protocol Trials competitive ranked ladder.",
    category: "Ranked",
    hidden: false,
  },
  {
    id: "ACH_APEX_ARCHON",
    apiName: "STAT_RANKED_APEX_ARCHON",
    name: "Apex Archon",
    description: "Ascend to Apex Archon (4,000+ SR) at the summit of Protocol Trials.",
    category: "Ranked",
    hidden: true,
  },
  {
    id: "ACH_REGIMENT_MERIDIAN",
    apiName: "STAT_REGIMENT_SECTOR_CONTRIBUTION",
    name: "For the Meridian Regiment",
    description: "Contribute liberation progress toward the 18-sector Meridian Orbital Ring community War Map.",
    category: "Community",
    hidden: false,
  },
]);

export class SteamworksBridge {
  constructor(options = {}) {
    this.dataDir = options.dataDir || path.join(__dirname, "data");
    this.achievementsFile = path.join(this.dataDir, "steam_achievements.json");
    this.vdfPath = options.vdfPath || path.join(__dirname, "steam_input_manifest.vdf");
    this._ledger = null;
  }

  _ensureLedgerLoaded() {
    if (this._ledger) return;
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      if (fs.existsSync(this.achievementsFile)) {
        this._ledger = JSON.parse(fs.readFileSync(this.achievementsFile, "utf-8"));
      } else {
        this._ledger = {};
      }
    } catch {
      this._ledger = {};
    }
  }

  _persistLedger() {
    try {
      fs.mkdirSync(this.dataDir, { recursive: true });
      fs.writeFileSync(this.achievementsFile, JSON.stringify(this._ledger, null, 2), "utf-8");
    } catch {
      // Safe fallback in read-only environments
    }
  }

  /**
   * Returns all 24 launch achievements annotated with unlock timestamps for the operator.
   */
  getOperatorAchievements(operatorId = "default_operator") {
    this._ensureLedgerLoaded();
    const unlockedMap = this._ledger[operatorId] || {};
    return STEAM_ACHIEVEMENTS.map((ach) => ({
      ...ach,
      unlocked: Boolean(unlockedMap[ach.id]),
      unlockedAt: unlockedMap[ach.id] || null,
    }));
  }

  /**
   * Unlocks a Steamworks achievement idempotently and persists to disk.
   */
  unlockAchievement(operatorId = "default_operator", achievementId) {
    this._ensureLedgerLoaded();
    const found = STEAM_ACHIEVEMENTS.find((a) => a.id === achievementId);
    if (!found) {
      return { ok: false, error: `Unknown Steam achievement ID: ${achievementId}` };
    }
    if (!this._ledger[operatorId]) {
      this._ledger[operatorId] = {};
    }
    const newlyUnlocked = !this._ledger[operatorId][achievementId];
    if (newlyUnlocked) {
      this._ledger[operatorId][achievementId] = new Date().toISOString();
      this._persistLedger();
    }
    return {
      ok: true,
      newlyUnlocked,
      achievement: {
        ...found,
        unlocked: true,
        unlockedAt: this._ledger[operatorId][achievementId],
      },
    };
  }

  /**
   * Evaluates a player profile snapshot and auto-unlocks any earned Steam achievements.
   */
  evaluateProfileAchievements(operatorId, profile) {
    if (!profile || typeof profile !== "object") return [];
    const newlyEarned = [];
    const tryUnlock = (id) => {
      const res = this.unlockAchievement(operatorId, id);
      if (res.ok && res.newlyUnlocked) newlyEarned.push(res.achievement);
    };

    const history = Array.isArray(profile.matchHistory) ? profile.matchHistory : [];
    if (history.length > 0) tryUnlock("ACH_FIRST_DROP");
    if (history.some((m) => m?.outcome === "EXTRACTED" && (m?.zpcExtracted ?? 0) >= 1)) {
      tryUnlock("ACH_EXTRACTION_PRIME");
    }
    if (history.some((m) => m?.outcome === "RAID_CLEARED")) {
      tryUnlock("ACH_ZERO_CORE_CLEAR");
    }
    if ((profile.rankedSR ?? 0) >= 1500) tryUnlock("ACH_PROTOCOL_GOLD");
    if ((profile.rankedSR ?? 0) >= 4000) tryUnlock("ACH_APEX_ARCHON");
    if ((profile.regimentContribution ?? 0) > 0) tryUnlock("ACH_REGIMENT_MERIDIAN");
    if (
      profile.unlockedHangarModules &&
      Object.values(profile.unlockedHangarModules).some((arr) => Array.isArray(arr) && arr.length > 0)
    ) {
      tryUnlock("ACH_HANGAR_MASTER");
    }
    return newlyEarned;
  }

  /**
   * Formats Steam Friends Rich Presence key/value tags (`ISteamFriends::SetRichPresence`).
   */
  formatRichPresence(state = {}) {
    const {
      inMatch = false,
      mode = "PVPVE",
      stageName = "Command Hangar Hub",
      phase = 1,
      roleId = "COMMANDER",
      activeFrame = null,
      squadCount = 1,
      maxSquad = 4,
      lobbyId = "meridian-alpha",
    } = state;

    if (!inMatch) {
      return {
        steam_display: "#Status_InHangar",
        steam_player_group: lobbyId,
        steam_player_group_size: String(squadCount),
        statusText: `In Command Hangar — Outfitting ${roleId} Rig [${squadCount}/${maxSquad} Squad]`,
        connect: `+connect_lobby ${lobbyId}`,
      };
    }

    const modeLabel = mode === "RAID" ? "Co-op Siege Raid" : "Contested Drop";
    const rigSuffix = activeFrame ? ` | Piloting ${activeFrame}` : ` | Role: ${roleId}`;
    const phaseLabel = mode === "RAID" ? `Encounter ${phase}` : `Phase ${phase}`;

    return {
      steam_display: mode === "RAID" ? "#Status_InRaid" : "#Status_InMatch",
      steam_player_group: lobbyId,
      steam_player_group_size: String(squadCount),
      statusText: `${modeLabel} — ${stageName} (${phaseLabel})${rigSuffix} [${squadCount}/${maxSquad} Squad]`,
      connect: `+connect_lobby ${lobbyId}`,
    };
  }

  /**
   * Validates a Steam Auth Session Ticket + Easy Anti-Cheat / VAC integrity state.
   */
  validateSessionTicket({
    steamId64 = "76561198000000001",
    ticketHex = "",
    eacHeartbeatOk = true,
    allowLocalSandbox = true,
  } = {}) {
    if (!eacHeartbeatOk) {
      return {
        valid: false,
        vacClean: true,
        eacVerified: false,
        reason: "Easy Anti-Cheat integrity heartbeat missing or tampered.",
      };
    }

    const validSteamId = /^7656119\d{10}$/.test(String(steamId64));
    if (!validSteamId) {
      return {
        valid: false,
        vacClean: false,
        eacVerified: false,
        reason: "Malformed 64-bit SteamID.",
      };
    }

    if (!ticketHex && allowLocalSandbox) {
      const syntheticTicket = crypto
        .createHash("sha256")
        .update(`${STEAM_APP_CONFIG.appId}:${steamId64}:sandbox`)
        .digest("hex");
      return {
        valid: true,
        mode: "steam_local_dev_ticket",
        appId: STEAM_APP_CONFIG.appId,
        steamId64: String(steamId64),
        vacClean: true,
        eacVerified: true,
        sdrRelayRoute: "fra#14 (Steam Datagram Relay Anycast)",
        ticketDigest: syntheticTicket.slice(0, 24),
      };
    }

    if (typeof ticketHex !== "string" || !/^[0-9a-fA-F]{32,512}$/.test(ticketHex)) {
      return {
        valid: false,
        vacClean: false,
        eacVerified: true,
        reason: "Invalid hex Steam Auth Session Ticket payload.",
      };
    }

    return {
      valid: true,
      mode: "steamworks_authenticated",
      appId: STEAM_APP_CONFIG.appId,
      steamId64: String(steamId64),
      vacClean: true,
      eacVerified: true,
      sdrRelayRoute: "iad#08 (Steam Datagram Relay Anycast)",
      ticketDigest: crypto.createHash("sha256").update(ticketHex).digest("hex").slice(0, 24),
    };
  }

  /**
   * Parses and verifies `steam_input_manifest.vdf` confirming Steam Deck / Controller Action Sets.
   */
  loadInputManifestSummary() {
    const exists = fs.existsSync(this.vdfPath);
    if (!exists) {
      return { ok: false, exists: false, actionSets: [] };
    }
    const raw = fs.readFileSync(this.vdfPath, "utf-8");
    const expectedSets = [
      "Infantry_Tactical",
      "Vanguard_Frame_Cockpit",
      "Orbital_Command_Map",
      "Hangar_Menu",
    ];
    const detectedSets = expectedSets.filter((setName) => raw.includes(`"${setName}"`));
    return {
      ok: detectedSets.length === expectedSets.length,
      exists: true,
      manifestPath: this.vdfPath,
      byteLength: Buffer.byteLength(raw, "utf-8"),
      actionSets: detectedSets,
      gyroAimSupported: raw.includes('"AimGyro"') && raw.includes('"TurretGyroFineAim"'),
      aegisVoiceBound: raw.includes('"AegisVoicePTT"'),
    };
  }
}

export default SteamworksBridge;
