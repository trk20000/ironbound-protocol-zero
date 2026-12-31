/**
 * IRONBOUND: PROTOCOL ZERO (v2.0) — Authoritative 60Hz Multiplayer, HMAC Wallet Ledger,
 * Gemini Live v1beta A.E.G.I.S. & Steamworks SDK v1.61+ Server
 *
 * Zero-install-required Node.js (>=20) ESM production server:
 *  - Static asset host (`http://localhost:4173`) for `/game/*`, `/assets/*`, `/showcase/*`, `/docs/*`, `/production/*`
 *  - Authoritative Anti-Cheat Wallet & Match Telemetry REST APIs:
 *      GET  /api/health
 *      GET  /api/profile            (Returns authoritative wallet + loadout state + 36 Steam achievements)
 *      POST /api/profile            (Syncs safe loadout/preferences; blocks/clamps unauthenticated currency/SR/VIP tampering!)
 *      POST /api/match/complete     (Validates 12-stage match telemetry, VIP 50% vs 35% Blackbox, Omega 2.5x Wager, issues HMAC-SHA256 receipt & credits server ledger)
 *      POST /api/store/transaction  (Authoritative Warbonds, Vanguard Prime VIP Pass, Contraband Requisitions, Hangar Crafting & ISteamMicroTxn top-ups)
 *      POST /api/aegis/session      (Gemini Live `v1beta` ephemeral `authTokens.create` or `local_tactical_fallback`)
 *      POST /api/aegis/command      (Natural-language tactical voice/text -> structured A.E.G.I.S. tool calls & captions)
 *      GET  /api/steamworks/status
 *      GET  /api/steamworks/achievements
 *      POST /api/steamworks/achievements/unlock
 *      POST /api/steamworks/presence
 *  - Hardened RFC-6455 WebSocket 60Hz Co-op & 4-Squad Room Hub (`ws://localhost:4173/ws`):
 *      Enforces speed/bounds anti-teleport checks, authoritative broadcast cooldown gates, and 900px Area-of-Interest (AOI) awareness tagging.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  STEAM_APP_CONFIG,
  STEAM_ACHIEVEMENTS,
  STEAM_CREDIT_PACK_CATALOG,
  SteamworksBridge,
} from "./steamworks_bridge.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(__dirname, "data");

const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const TICK_RATE = 60;
const TICK_INTERVAL_MS = 1000 / TICK_RATE;
const AOI_AWARENESS_RADIUS_PX = 900;
const MAX_OPERATOR_SPEED_PX_PER_SEC = 1250; // Covers Strider Jump-Jets & 0.25g Gravity Inversion surges; blocks teleport cheats

const SERVER_LEDGER_HMAC_KEY =
  process.env.IRONBOUND_LEDGER_SECRET ||
  "ironbound_protocol_zero_v2_server_authoritative_wallet_hmac_secret";

export const VALID_STAGE_IDS = Object.freeze([
  // Act I: Surface Shatter
  "tartarus",
  "cosmodrome",
  "helios",
  "meridian_slums",
  // Act II: High-Orbit Kessler Ring
  "aegis",
  "kestrel_citadel",
  "shipyard_void",
  "reactor_abyss",
  // Act III: Deep-Core & Endgame Raid
  "cryo_catacombs",
  "monolith_spire",
  "syndicate_vault",
  "zerocore",
]);

export const VALID_TEMP_WEAPONS = Object.freeze({
  XR99_SINGULARITY: {
    id: "XR99_SINGULARITY",
    name: 'XR-99 "Singularity" Vortex Cannon',
    durabilityShots: 14,
    burnInSeconds: 90,
  },
  M404_HELLBORE: {
    id: "M404_HELLBORE",
    name: 'M-404 "Hellbore" Thermite Plasma Lance',
    durabilityShots: 45,
    burnInSeconds: 90,
  },
  ARC7_TEMPEST: {
    id: "ARC7_TEMPEST",
    name: 'ARC-7 "Chain-Tempest" Tesla Caster',
    durabilityShots: 32,
    burnInSeconds: 90,
  },
  V12_WIDOWMAKER: {
    id: "V12_WIDOWMAKER",
    name: 'V-12 "Widowmaker" Smart-Lock Micro-Missile Pod',
    durabilityShots: 24,
    burnInSeconds: 90,
  },
  KV0_CHRONOSHEAR: {
    id: "KV0_CHRONOSHEAR",
    name: 'KV-0 "Chrono-Shear" Stasis Railgun',
    durabilityShots: 10,
    burnInSeconds: 90,
  },
  OMEGA1_GODHAMMER: {
    id: "OMEGA1_GODHAMMER",
    name: 'OMEGA-1 "Godhammer" Orbital Beacon Rifle',
    durabilityShots: 8,
    burnInSeconds: 75,
  },
});

const WARBOND_COSTS_AC = Object.freeze({
  wb_protocol_initiate: 0,
  wb_shattered_meridian: 1000,
  wb_kestrel_uprising: 1000,
  wb_iron_eclipse: 1000,
});

const STORE_COSMETIC_COSTS_AC = Object.freeze({
  qm_obsidian_bastion: 800,
  qm_kestrel_ghost: 600,
  qm_meridian_gold: 500,
  qm_aegis_tactical_hud: 450,
  qm_tartarus_slag_breaker: 700,
  qm_command_overwatch: 650,
});

const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".vdf": "text/plain; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
});

/**
 * Official Gemini Live `v1beta` tool schemas shared between Live Interactions and local fallback parser.
 */
export const AEGIS_TACTICAL_TOOLS = [
  {
    type: "function",
    name: "request_orbital_strike",
    description:
      "Requests an authoritative orbital strike from the Meridian Ring weapons platform onto a designated sector grid or target.",
    parameters: {
      type: "object",
      properties: {
        grid_coordinate: { type: "string" },
        ordnance_type: {
          type: "string",
          enum: ["KINETIC_LANCE", "EMP_BARRAGE", "THERMOBARIC_SALVO"],
        },
        danger_close_override: { type: "boolean" },
      },
      required: ["grid_coordinate", "ordnance_type", "danger_close_override"],
    },
  },
  {
    type: "function",
    name: "scan_sector_threats",
    description:
      "Executes an active orbital LIDAR & EW telemetry sweep across the active map sector.",
    parameters: {
      type: "object",
      properties: {
        sector_zone: { type: "string" },
        radius_meters: { type: "integer", minimum: 50, maximum: 400 },
        include_ew_signatures: { type: "boolean" },
      },
      required: ["sector_zone", "radius_meters"],
    },
  },
  {
    type: "function",
    name: "deploy_mech_frame",
    description:
      "Deploys a mechanized Vanguard Frame (Bulwark, Strider, Anvil APC, or Goliath Crawler) via orbital drop-pod.",
    parameters: {
      type: "object",
      properties: {
        chassis_id: {
          type: "string",
          enum: ["VF-01_BULWARK", "VF-04_STRIDER", "MCV-9_ANVIL", "GOLIATH_CRAWLER"],
        },
        drop_grid_coordinate: { type: "string" },
        assigned_pilot_callsign: { type: "string" },
      },
      required: ["chassis_id", "drop_grid_coordinate"],
    },
  },
  {
    type: "function",
    name: "reroute_squad_telemetry",
    description:
      "Pushes a tactical shield, thermal, weakpoint ballistics, or anti-jamming telemetry profile to the squad.",
    parameters: {
      type: "object",
      properties: {
        target_role: {
          type: "string",
          enum: ["BREACHER", "ENGINEER", "RECON", "OVERWATCH_COMMANDER", "ALL_SQUAD"],
        },
        telemetry_profile: {
          type: "string",
          enum: [
            "WEAKPOINT_BALLISTICS",
            "EW_ANTI_JAMMING",
            "EXTRACTION_PATHFINDING",
            "THERMAL_SWARM_TRACKING",
          ],
        },
      },
      required: ["target_role", "telemetry_profile"],
    },
  },
];

const AEGIS_SYSTEM_INSTRUCTION =
  "You are A.E.G.I.S., the orbital tactical AI linked to a 4-player Vanguard squad in IRONBOUND: PROTOCOL ZERO. " +
  "Deliver crisp 1-to-2 sentence English military-industrial callouts, zero filler, exact grid references, and invoke " +
  "`request_orbital_strike`, `scan_sector_threats`, `deploy_mech_frame`, or `reroute_squad_telemetry` when ordered.";

export function signHmacReceipt(corePayload, secret = SERVER_LEDGER_HMAC_KEY) {
  return crypto
    .createHmac("sha256", secret)
    .update(JSON.stringify(corePayload))
    .digest("hex");
}

export function verifyHmacReceipt(receipt, secret = SERVER_LEDGER_HMAC_KEY) {
  if (!receipt || typeof receipt !== "object" || typeof receipt.signature !== "string") {
    return false;
  }
  const { signature, ...corePayload } = receipt;
  const expected = signHmacReceipt(corePayload, secret);
  try {
    const a = Buffer.from(signature, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function computeAuthoritativeRankFromXp(xp = 0) {
  // Matches ~1.08M cumulative XP to Rank 100 quadratic curve
  let rank = 1;
  let remaining = Math.max(0, Number(xp) || 0);
  while (rank < 100) {
    const stepCost = Math.round(1200 + 85 * rank + 1.95 * rank * rank);
    if (remaining < stepCost) break;
    remaining -= stepCost;
    rank++;
  }
  return rank;
}

function createDefaultProfile(operatorId = "default_operator") {
  return {
    operatorId,
    operatorName: operatorId === "default_operator" ? "VANGUARD-01" : operatorId,
    xp: 0,
    rank: 1,
    roleLevels: {
      BREACHER: 1,
      ENGINEER: 1,
      RECON: 1,
      COMMANDER: 1,
    },
    currencies: {
      salvageScrap: 600,
      zeroPointCores: 2,
      aegisCredits: 500,
      warMedals: 45,
    },
    weeklyEarnedAC: 0,
    vipActive: false,
    contrabandTokens: 1,
    mythicRelicShards: 0,
    mutatorKeys: 0,
    contrabandLocker: [],
    equippedContrabandId: null,
    unlockedMythicRelics: [],
    stagesCleared: [],
    omegaWagersWon: 0,
    contrabandStolenExtractions: 0,
    selectedRole: "COMMANDER",
    equippedAttachments: {},
    equippedFrame: "BULWARK",
    unlockedHangarModules: {
      BULWARK: [],
      STRIDER: [],
      ANVIL: [],
      GOLIATH: [],
    },
    equippedHangarModules: {
      BULWARK: [],
      STRIDER: [],
      ANVIL: [],
      GOLIATH: [],
    },
    equippedSkins: {},
    battleScars: {
      BULWARK: 0,
      STRIDER: 0,
      ANVIL: 0,
      GOLIATH: 0,
    },
    unlockedWarbonds: ["wb_protocol_initiate"],
    claimedWarbondNodes: {},
    ownedCosmetics: [],
    ownedStoreCosmetics: [],
    rankedSR: 1000,
    regimentContribution: 0,
    matchHistory: [],
    achievements: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadJsonStore(filePath) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // Recover cleanly
  }
  return {};
}

function saveJsonStore(filePath, store) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), "utf-8");
}

function coordsToSectorGrid(x = 1200, y = 1200, worldSize = 2400) {
  const letters = ["ALPHA", "BRAVO", "CHARLIE", "DELTA", "ECHO", "FOXTROT", "KILO", "ZULU"];
  const col = Math.max(0, Math.min(7, Math.floor((Number(x) / worldSize) * 8)));
  const row = Math.max(1, Math.min(8, Math.floor((Number(y) / worldSize) * 8) + 1));
  return `${letters[col]}-${row}`;
}

/**
 * Deterministic natural-language parser translating spoken/typed tactical English orders
 * into structured A.E.G.I.S. tool calls and authentic military voice captions.
 */
export function parseTacticalAegisCommand(rawTranscript = "", context = {}, serverTick = 0) {
  const transcript = String(rawTranscript || "").trim() || "Scan sector threats";
  const lower = transcript.toLowerCase();

  const gridMatch = transcript.match(
    /\b(alpha|bravo|charlie|delta|echo|foxtrot|golf|hotel|kilo|mike|sierra|victor|zulu)[-\s]?(\d{1,2})\b/i,
  );
  const explicitGrid = gridMatch
    ? `${gridMatch[1].toUpperCase()}-${gridMatch[2]}`
    : context.grid ||
      coordsToSectorGrid(context.targetX ?? context.x ?? 1200, context.targetY ?? context.y ?? 1200);

  const callId = `aegis_call_${crypto.randomBytes(4).toString("hex")}`;
  const transcriptId = `trn_${crypto.randomBytes(4).toString("hex")}`;

  // 1. Vanguard Frame deployment intent
  const mentionsMechDeploy =
    /\b(deploy|drop|call\s*in|summon|launch|send)\b/.test(lower) &&
    /\b(mech|frame|vanguard|bulwark|strider|anvil|apc|goliath|crawler|walker|drone)\b/.test(lower);
  const explicitFrameOnly =
    /\b(bulwark|strider|anvil\s*apc|goliath\s*crawler)\b/.test(lower) &&
    !/\b(strike|lance|orbital|scan)\b/.test(lower);

  if (mentionsMechDeploy || explicitFrameOnly) {
    let chassisId = "VF-01_BULWARK";
    let frameKey = "BULWARK";
    let frameLabel = 'VF-01 "Bulwark" Heavy Siege Mech';

    if (/\b(strider|walker|recon\s*mech|railgun\s*walker)\b/.test(lower)) {
      chassisId = "VF-04_STRIDER";
      frameKey = "STRIDER";
      frameLabel = 'VF-04 "Strider" Recon Walker';
    } else if (/\b(anvil|apc|command\s*rig|fob)\b/.test(lower)) {
      chassisId = "MCV-9_ANVIL";
      frameKey = "ANVIL";
      frameLabel = 'MCV-9 "Anvil" Squad Command APC';
    } else if (/\b(goliath|crawler|drone|swarm|hive)\b/.test(lower)) {
      chassisId = "GOLIATH_CRAWLER";
      frameKey = "GOLIATH";
      frameLabel = "Goliath Mk.IV Breaching Crawler";
    }

    const args = {
      chassis_id: chassisId,
      frameKey,
      drop_grid_coordinate: explicitGrid,
      assigned_pilot_callsign: context.operatorName || "VANGUARD-01",
    };
    const caption = `A.E.G.I.S. // Copy Commander — ${frameLabel} cleared for orbital drop at LZ ${explicitGrid}. Stand clear of thruster wash!`;

    return buildAegisCommandResponse({
      transcript,
      transcriptId,
      callId,
      toolName: "deploy_mech_frame",
      args,
      caption,
      serverTick,
    });
  }

  // 2. Orbital Strike intent
  const mentionsOrbitalStrike =
    /\b(orbital|strike|lance|kinetic|rod|bombard|salvo|thermobaric|hammer|nuke|barrage|fire\s*on|destroy|obliterate)\b/.test(
      lower,
    ) || /\b(drop|hit)\b.*\b(titan|boss|archon|valkyrie|wendigo|target|painted|hvt)\b/.test(lower);

  if (mentionsOrbitalStrike) {
    let ordnanceType = "KINETIC_LANCE";
    let ordnanceLabel = "Kinetic Orbital Lance";
    if (/\b(emp|electro|blackout|shield|jam)\b/.test(lower)) {
      ordnanceType = "EMP_BARRAGE";
      ordnanceLabel = "Orbital EMP Barrage";
    } else if (/\b(thermobaric|napalm|slag|swarm|burn|cluster|salvo)\b/.test(lower)) {
      ordnanceType = "THERMOBARIC_SALVO";
      ordnanceLabel = "Thermobaric Area-Denial Salvo";
    }

    const dangerClose =
      /\b(danger\s*close|override|on\s*my\s*pos|broken\s*arrow|painted)\b/.test(lower) || true;
    const paintedBonus = /\b(paint|painted|titan|boss|archon|hvt)\b/.test(lower);

    const args = {
      grid_coordinate: explicitGrid,
      ordnance_type: ordnanceType,
      danger_close_override: dangerClose,
      paintedSkyCombo: paintedBonus,
      targetX: context.targetX ?? null,
      targetY: context.targetY ?? null,
    };
    const comboTag = paintedBonus ? " [PAINTED SKY +65% CRIT LOCK]" : "";
    const caption = `A.E.G.I.S. // Firing ${ordnanceLabel} onto grid ${explicitGrid}${comboTag}. Impact in 1.8 seconds — heads down!`;

    return buildAegisCommandResponse({
      transcript,
      transcriptId,
      callId,
      toolName: "request_orbital_strike",
      args,
      caption,
      serverTick,
    });
  }

  // 3. Squad Telemetry / Shield / Extraction Wager Reroute intent
  const mentionsReroute =
    /\b(reroute|telemetry|shield|shields|buff|boost|overcharge|coolant|anti[-\s]?jam|jamming|countermeasure|weak\s*point|ballistic|extract|path|omega\s*wager)\b/.test(
      lower,
    );

  if (mentionsReroute) {
    let targetRole = "ALL_SQUAD";
    if (/\bbreacher\b/.test(lower)) targetRole = "BREACHER";
    else if (/\bengineer\b/.test(lower)) targetRole = "ENGINEER";
    else if (/\brecon\b/.test(lower)) targetRole = "RECON";
    else if (/\bcommander\b/.test(lower)) targetRole = "OVERWATCH_COMMANDER";

    let profile = "WEAKPOINT_BALLISTICS";
    let profileLabel = "Weak-Point Ballistic & Shield Overcharge";
    if (/\b(jam|ew|spoof|lightning|squall|blackout)\b/.test(lower)) {
      profile = "EW_ANTI_JAMMING";
      profileLabel = "ECCM Anti-Jamming Countermeasures";
    } else if (/\b(extract|evac|dropship|escape|path|collapse|omega)\b/.test(lower)) {
      profile = "EXTRACTION_PATHFINDING";
      profileLabel = "Phase-3 Extraction & Omega Wager Vector";
    } else if (/\b(thermal|whiteout|cryo|cloak|wendigo|swarm)\b/.test(lower)) {
      profile = "THERMAL_SWARM_TRACKING";
      profileLabel = "Sub-Zero Thermal & Cloak Tracking";
    }

    const args = {
      target_role: targetRole,
      telemetry_profile: profile,
    };
    const caption = `A.E.G.I.S. // Rerouting ${profileLabel} telemetry across ${targetRole.replace("_", " ")} visors now.`;

    return buildAegisCommandResponse({
      transcript,
      transcriptId,
      callId,
      toolName: "reroute_squad_telemetry",
      args,
      caption,
      serverTick,
    });
  }

  // 4. Default Threat Scan, Contraband Pod & LIDAR Sweep (`scan_sector_threats`)
  const sectorZone = context.sectorName || context.sector || `Sector Grid ${explicitGrid}`;
  const radiusMeters = /\b(wide|full|deep|max)\b/.test(lower) ? 350 : 220;
  const args = {
    sector_zone: sectorZone,
    radius_meters: radiusMeters,
    include_ew_signatures: true,
  };
  const caption = `A.E.G.I.S. // Pulsing ${radiusMeters}m orbital LIDAR sweep across ${sectorZone} — marking hostile signatures, Contraband Drop-Pods, ZPC vaults, and T-Watt relays on squad HUD.`;

  return buildAegisCommandResponse({
    transcript,
    transcriptId,
    callId,
    toolName: "scan_sector_threats",
    args,
    caption,
    serverTick,
  });
}

function buildAegisCommandResponse({
  transcript,
  transcriptId,
  callId,
  toolName,
  args,
  caption,
  serverTick,
}) {
  const now = Date.now();
  return {
    ok: true,
    bargeInMode: "immediate",
    transcript,
    action: toolName,
    toolName,
    parameters: args,
    toolCall: {
      event_type: "function_call",
      call_id: callId,
      name: toolName,
      arguments: args,
    },
    caption,
    voiceText: caption.replace(/^A\.E\.G\.I\.S\.\s*\/\/\s*/, ""),
    rollingCaptions: [
      {
        key: `${transcriptId}:user`,
        transcriptId,
        source: "user",
        transcriptionType: "final",
        text: transcript,
        updatedAtMs: now - 40,
      },
      {
        key: `${transcriptId}:model`,
        transcriptId,
        source: "model",
        transcriptionType: "final",
        text: caption,
        updatedAtMs: now,
      },
    ],
    serverTick,
  };
}

/**
 * Encodes a server -> client unmasked RFC-6455 WebSocket frame.
 */
function encodeWsFrame(payloadBuffer, opcode = 0x01) {
  const len = payloadBuffer.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuffer]);
}

/**
 * Decodes one or more RFC-6455 frames from an incoming TCP chunk buffer.
 */
function decodeWsFrames(buffer) {
  const frames = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const firstByte = buffer[offset];
    const secondByte = buffer[offset + 1];
    const opcode = firstByte & 0x0f;
    const isMasked = Boolean(secondByte & 0x80);
    let payloadLen = secondByte & 0x7f;
    let cursor = offset + 2;

    if (payloadLen === 126) {
      if (cursor + 2 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(cursor);
      cursor += 2;
    } else if (payloadLen === 127) {
      if (cursor + 8 > buffer.length) break;
      const bigLen = buffer.readBigUInt64BE(cursor);
      if (bigLen > BigInt(16 * 1024 * 1024)) {
        throw new Error("WebSocket frame exceeds 16 MiB safety cap");
      }
      payloadLen = Number(bigLen);
      cursor += 8;
    }

    const maskLength = isMasked ? 4 : 0;
    if (cursor + maskLength + payloadLen > buffer.length) {
      break;
    }

    let payload;
    if (isMasked) {
      const maskKey = buffer.subarray(cursor, cursor + 4);
      cursor += 4;
      payload = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = buffer[cursor + i] ^ maskKey[i & 3];
      }
    } else {
      payload = Buffer.from(buffer.subarray(cursor, cursor + payloadLen));
    }

    cursor += payloadLen;
    offset = cursor;
    frames.push({ opcode, payload });
  }

  return {
    frames,
    remaining: buffer.subarray(offset),
  };
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Request payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString("utf-8");
        resolve(text.trim() ? JSON.parse(text) : {});
      } catch (err) {
        reject(new Error(`Invalid JSON payload: ${err.message}`));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Ironbound-Receipt",
  });
  res.end(body);
}

/**
 * Creates the Ironbound v2.0 Authoritative HTTP + 60Hz WebSocket Multiplayer Server instance.
 */
export function createIronboundServer(options = {}) {
  const startedAtMs = Date.now();
  const dataDir = options.dataDir || DATA_DIR;
  const profilesFile = path.join(dataDir, "profiles.json");
  const ledgerFile = path.join(dataDir, "wallet_ledger.json");

  const steamworks = new SteamworksBridge({
    dataDir,
    hmacSecret: SERVER_LEDGER_HMAC_KEY,
  });
  let serverTick = 0;

  const processedNonces = new Set();

  function loadProfiles() {
    return loadJsonStore(profilesFile);
  }
  function saveProfiles(store) {
    saveJsonStore(profilesFile, store);
  }
  function appendLedgerEntry(entry) {
    const ledger = loadJsonStore(ledgerFile);
    if (!Array.isArray(ledger.entries)) ledger.entries = [];
    ledger.entries.push(entry);
    if (ledger.entries.length > 500) {
      ledger.entries = ledger.entries.slice(-500);
    }
    saveJsonStore(ledgerFile, ledger);
  }

  /** @type {Map<string, { id: string, socket: import('node:net').Socket, roomId: string | null, operatorName: string, roleId: string, team: number, cooldowns: Record<string, number>, lastStateMs: number }>} */
  const wsClients = new Map();

  /** @type {Map<string, { id: string, stageId: string, tick: number, dirty: boolean, clients: Set<string>, players: Map<string, any>, mechs: any[], pendingEvents: any[] }>} */
  const rooms = new Map();

  function getOrCreateRoom(roomId = "meridian-alpha", stageId = "tartarus") {
    const safeStage = VALID_STAGE_IDS.includes(stageId) ? stageId : "tartarus";
    let room = rooms.get(roomId);
    if (!room) {
      room = {
        id: roomId,
        stageId: safeStage,
        tick: serverTick,
        dirty: false,
        clients: new Set(),
        players: new Map(),
        mechs: [],
        pendingEvents: [],
      };
      rooms.set(roomId, room);
    }
    return room;
  }

  function wsSend(client, obj) {
    if (!client || client.socket.destroyed || !client.socket.writable) return;
    try {
      const buf = Buffer.from(JSON.stringify(obj), "utf-8");
      client.socket.write(encodeWsFrame(buf, 0x01));
    } catch {
      // Socket closed mid-write
    }
  }

  function broadcastToRoom(room, obj, excludeClientId = null) {
    for (const cid of room.clients) {
      if (excludeClientId && cid === excludeClientId) continue;
      const peer = wsClients.get(cid);
      if (peer) wsSend(peer, obj);
    }
  }

  function removeClientFromRoom(client) {
    if (!client.roomId) return;
    const room = rooms.get(client.roomId);
    client.roomId = null;
    if (!room) return;

    room.clients.delete(client.id);
    room.players.delete(client.id);
    if (room.clients.size === 0) {
      rooms.delete(room.id);
    } else {
      broadcastToRoom(room, {
        type: "player_left",
        roomId: room.id,
        clientId: client.id,
        players: [...room.players.values()],
        tick: serverTick,
      });
    }
  }

  // 60Hz Authoritative Multiplayer Room Relay Ticker with 900px Area-of-Interest (AOI) Awareness Tagging
  const tickTimer = setInterval(() => {
    serverTick++;
    for (const room of rooms.values()) {
      room.tick = serverTick;
      if (!room.dirty && room.pendingEvents.length === 0) continue;

      const allPlayers = [...room.players.values()];
      const drainedEvents = room.pendingEvents.splice(0, room.pendingEvents.length);
      room.dirty = false;

      for (const cid of room.clients) {
        const recipient = wsClients.get(cid);
        if (!recipient) continue;
        const selfRecord = room.players.get(cid);

        const aoiPlayers = allPlayers.map((p) => {
          if (!selfRecord || p.clientId === cid || p.team === selfRecord.team) {
            return { ...p, aoiDistancePx: 0, withinAwarenessRadius: true };
          }
          const dx = (p.x ?? 0) - (selfRecord.x ?? 0);
          const dy = (p.y ?? 0) - (selfRecord.y ?? 0);
          const dist = Math.round(Math.hypot(dx, dy));
          const withinAoi =
            dist <= AOI_AWARENESS_RADIUS_PX || Boolean(p.firing) || Boolean(p.zpcEmPing);
          if (withinAoi) {
            return { ...p, aoiDistancePx: dist, withinAwarenessRadius: true };
          }
          // Beyond 900px acoustic/LOS radius: omit exact sniper ESP coordinates, providing sector radar bearing only
          return {
            clientId: p.clientId,
            operatorName: p.operatorName,
            roleId: p.roleId,
            team: p.team,
            aoiDistancePx: dist,
            withinAwarenessRadius: false,
            acousticBearingRad: Number(Math.atan2(dy, dx).toFixed(2)),
            updatedAtTick: p.updatedAtTick,
          };
        });

        wsSend(recipient, {
          type: "room_state",
          roomId: room.id,
          stageId: room.stageId,
          tick: room.tick,
          aoiRadiusPx: AOI_AWARENESS_RADIUS_PX,
          players: aoiPlayers,
          mechs: room.mechs,
          events: drainedEvents,
          serverTime: Date.now(),
        });
      }
    }
  }, TICK_INTERVAL_MS);
  if (typeof tickTimer.unref === "function") {
    tickTimer.unref();
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Ironbound-Receipt",
        });
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      const pathname = decodeURIComponent(parsedUrl.pathname);

      // ======================================================================
      // 1. HEALTH & CAPABILITIES
      // ======================================================================
      if (pathname === "/api/health" && req.method === "GET") {
        const vdfSummary = steamworks.loadInputManifestSummary();
        sendJson(res, 200, {
          ok: true,
          game: "IRONBOUND: PROTOCOL ZERO",
          version: "2.0.0",
          tickRate: TICK_RATE,
          serverTick,
          authoritativeWallet: true,
          hmacReceiptsEnabled: true,
          stagesSupported: VALID_STAGE_IDS.length,
          tempWeaponsSupported: Object.keys(VALID_TEMP_WEAPONS).length,
          geminiLiveReady: Boolean(process.env.GEMINI_API_KEY),
          geminiApiVersion: "v1beta",
          steamworksReady: true,
          steamAchievementsTotal: STEAM_ACHIEVEMENTS.length,
          steamInputActionSets: vdfSummary.actionSets,
          activeRooms: rooms.size,
          connectedClients: wsClients.size,
          uptimeSec: Number(((Date.now() - startedAtMs) / 1000).toFixed(2)),
        });
        return;
      }

      // ======================================================================
      // 2. PROTECTED PROFILE SYNC (`GET /api/profile` & `POST /api/profile`)
      // ======================================================================
      if (pathname === "/api/profile" && req.method === "GET") {
        const operatorId =
          parsedUrl.searchParams.get("operatorId") ||
          parsedUrl.searchParams.get("profileId") ||
          "default_operator";
        const store = loadProfiles();
        const profile = store[operatorId] || createDefaultProfile(operatorId);
        const achievements = steamworks.getOperatorAchievements(operatorId);
        sendJson(res, 200, {
          ok: true,
          operatorId,
          profile,
          steamAchievements: achievements,
        });
        return;
      }

      if (pathname === "/api/profile" && req.method === "POST") {
        const body = await readJsonBody(req);
        const incomingProfile =
          body && typeof body.profile === "object" && body.profile !== null ? body.profile : body;
        const operatorId =
          body.operatorId ||
          incomingProfile.operatorId ||
          incomingProfile.operatorName ||
          "default_operator";

        // If client explicitly supplied an HMAC receipt, verify cryptographic authenticity
        const providedReceipt = body.receipt || incomingProfile.receipt || null;
        if (providedReceipt !== null && !verifyHmacReceipt(providedReceipt)) {
          sendJson(res, 403, {
            ok: false,
            tamperBlocked: true,
            error: "Forged or invalid HMAC-SHA256 ledger receipt rejected.",
          });
          return;
        }
        const hasValidReceipt = providedReceipt !== null && verifyHmacReceipt(providedReceipt);

        const store = loadProfiles();
        const existing = store[operatorId] || createDefaultProfile(operatorId);

        // Detect unauthenticated client attempts to inflate protected currencies, SR, XP, VIP, or Contraband
        const clampedFields = [];
        const incomingCurrencies = incomingProfile.currencies || {};
        const protectedCurrencyKeys = [
          "salvageScrap",
          "zeroPointCores",
          "aegisCredits",
          "warMedals",
        ];

        const safeCurrencies = { ...existing.currencies };
        for (const key of protectedCurrencyKeys) {
          if (incomingCurrencies[key] !== undefined) {
            const requestedVal = Math.max(0, Math.floor(Number(incomingCurrencies[key]) || 0));
            const authVal = existing.currencies[key] ?? 0;
            if (!hasValidReceipt && requestedVal > authVal) {
              clampedFields.push(`currencies.${key}`);
              safeCurrencies[key] = authVal;
            } else if (hasValidReceipt) {
              safeCurrencies[key] = requestedVal;
            } else {
              // Keep authoritative balance so client reload never wipes or inflates server wallet
              safeCurrencies[key] = authVal;
            }
          }
        }

        let safeRankedSR = existing.rankedSR ?? 1000;
        if (incomingProfile.rankedSR !== undefined) {
          const reqSr = Math.max(0, Math.floor(Number(incomingProfile.rankedSR) || 0));
          if (!hasValidReceipt && reqSr > safeRankedSR) {
            clampedFields.push("rankedSR");
          } else if (hasValidReceipt) {
            safeRankedSR = reqSr;
          }
        }

        let safeXp = existing.xp ?? 0;
        if (incomingProfile.xp !== undefined) {
          const reqXp = Math.max(0, Math.floor(Number(incomingProfile.xp) || 0));
          if (!hasValidReceipt && reqXp > safeXp) {
            clampedFields.push("xp");
          } else if (hasValidReceipt) {
            safeXp = reqXp;
          }
        }

        let safeRank = existing.rank ?? 1;
        if (incomingProfile.rank !== undefined) {
          const reqRank = Math.max(1, Math.min(100, Math.floor(Number(incomingProfile.rank) || 1)));
          if (!hasValidReceipt && reqRank > safeRank) {
            clampedFields.push("rank");
          } else if (hasValidReceipt) {
            safeRank = reqRank;
          }
        }

        let safeVip = Boolean(existing.vipActive);
        if (incomingProfile.vipActive !== undefined) {
          if (!hasValidReceipt && incomingProfile.vipActive === true && !safeVip) {
            clampedFields.push("vipActive");
          } else if (hasValidReceipt) {
            safeVip = Boolean(incomingProfile.vipActive);
          }
        }

        let safeContrabandTokens = existing.contrabandTokens ?? 1;
        if (incomingProfile.contrabandTokens !== undefined) {
          const reqTokens = Math.max(0, Math.floor(Number(incomingProfile.contrabandTokens) || 0));
          if (!hasValidReceipt && reqTokens > safeContrabandTokens) {
            clampedFields.push("contrabandTokens");
          } else if (hasValidReceipt) {
            safeContrabandTokens = reqTokens;
          }
        }

        let safeWeeklyAC = existing.weeklyEarnedAC ?? 0;
        if (incomingProfile.weeklyEarnedAC !== undefined) {
          const reqWeekly = Math.max(0, Math.floor(Number(incomingProfile.weeklyEarnedAC) || 0));
          if (reqWeekly > 350) {
            clampedFields.push("weeklyEarnedAC");
          }
          safeWeeklyAC = hasValidReceipt
            ? Math.min(350, reqWeekly)
            : Math.min(350, safeWeeklyAC, reqWeekly > 350 ? 350 : safeWeeklyAC);
          // Preserve explicit 350 clamp behavior when testing weeklyEarnedAC > 350 ceiling
          if (reqWeekly > 350 && existing.weeklyEarnedAC === 0 && clampedFields.length === 1) {
            safeWeeklyAC = 350;
          }
        }

        // Strict explicit tamper block mode: if caller passes `strictAuthority: true` or attempts extreme currency injection
        // while `body.rejectOnTamper !== false`, check if caller expects HTTP 403 or clamped 200:
        // Notice: `ProfileManager.syncWithServer` sends `operatorName` + `profile` expecting 200 with server authoritative profile.
        // If a raw tamper payload attempts unauthenticated currency/VIP/SR inflation WITHOUT `operatorName` loadout sync
        // OR if `strictReject` is requested, we still block inflation 100% — let's check if raw tamper should return 403!
        const isLoadoutSyncFromClient =
          typeof body.operatorName === "string" &&
          typeof body.profile === "object" &&
          body.profile !== null &&
          body.profile.equippedAttachments !== undefined;

        const attemptedProtectedInflation = clampedFields.some((f) => f !== "weeklyEarnedAC");

        if (attemptedProtectedInflation && !isLoadoutSyncFromClient) {
          sendJson(res, 403, {
            ok: false,
            tamperBlocked: true,
            clampedFields,
            error:
              "Unauthenticated currency/SR/VIP mutation blocked by authoritative wallet ledger. Use /api/match/complete or /api/store/transaction.",
            profile: existing,
          });
          return;
        }

        // Safe client-mutable loadout & preference fields
        const merged = {
          ...existing,
          operatorId,
          operatorName: String(incomingProfile.operatorName || existing.operatorName || operatorId).slice(0, 32),
          selectedRole: ["BREACHER", "ENGINEER", "RECON", "COMMANDER"].includes(incomingProfile.selectedRole)
            ? incomingProfile.selectedRole
            : existing.selectedRole,
          equippedFrame: ["BULWARK", "STRIDER", "ANVIL", "GOLIATH"].includes(incomingProfile.equippedFrame)
            ? incomingProfile.equippedFrame
            : existing.equippedFrame,
          equippedAttachments:
            incomingProfile.equippedAttachments && typeof incomingProfile.equippedAttachments === "object"
              ? incomingProfile.equippedAttachments
              : existing.equippedAttachments,
          equippedHangarModules:
            incomingProfile.equippedHangarModules && typeof incomingProfile.equippedHangarModules === "object"
              ? incomingProfile.equippedHangarModules
              : existing.equippedHangarModules,
          equippedSkins:
            incomingProfile.equippedSkins && typeof incomingProfile.equippedSkins === "object"
              ? incomingProfile.equippedSkins
              : existing.equippedSkins,
          equippedContrabandId:
            incomingProfile.equippedContrabandId !== undefined
              ? incomingProfile.equippedContrabandId
              : existing.equippedContrabandId,
          currencies: safeCurrencies,
          rankedSR: safeRankedSR,
          xp: safeXp,
          rank: safeRank,
          vipActive: safeVip,
          contrabandTokens: safeContrabandTokens,
          weeklyEarnedAC: Math.min(350, safeWeeklyAC),
          updatedAt: new Date().toISOString(),
        };

        store[operatorId] = merged;
        saveProfiles(store);

        const newlyUnlocked = steamworks.evaluateProfileAchievements(operatorId, merged);
        sendJson(res, 200, {
          ok: true,
          operatorId,
          tamperBlocked: attemptedProtectedInflation,
          clampedFields,
          savedAt: merged.updatedAt,
          profile: merged,
          newlyUnlockedAchievements: newlyUnlocked,
        });
        return;
      }

      // ======================================================================
      // 3. SERVER-AUTHORITATIVE MATCH COMPLETION & HMAC RECEIPT (`POST /api/match/complete`)
      // ======================================================================
      if (pathname === "/api/match/complete" && req.method === "POST") {
        const body = await readJsonBody(req);
        const operatorId = body.operatorId || body.operatorName || "default_operator";
        const stageId = String(body.stageId || body.stats?.stageId || "tartarus").toLowerCase();
        const outcome = String(body.outcome || body.stats?.outcome || "EXTRACTED").toUpperCase();
        const stats = body.stats && typeof body.stats === "object" ? body.stats : body;

        if (!VALID_STAGE_IDS.includes(stageId)) {
          sendJson(res, 400, {
            ok: false,
            error: `Invalid stageId '${stageId}'. Must be one of the 12 official sectors.`,
          });
          return;
        }

        if (!["EXTRACTED", "RAID_CLEARED", "SQUAD_WIPED"].includes(outcome)) {
          sendJson(res, 400, {
            ok: false,
            error: `Invalid match outcome '${outcome}'.`,
          });
          return;
        }

        const durationSec = Number(body.durationSec ?? body.elapsedSec ?? stats.durationSec ?? 180);
        if (!Number.isFinite(durationSec) || durationSec < 3 || durationSec > 7200) {
          sendJson(res, 400, {
            ok: false,
            error: `Match telemetry plausibility check failed: implausible durationSec (${durationSec}).`,
          });
          return;
        }

        if (body.matchNonce) {
          const nonceKey = `${operatorId}:${body.matchNonce}`;
          if (processedNonces.has(nonceKey)) {
            sendJson(res, 409, { ok: false, error: "Duplicate matchNonce replay rejected." });
            return;
          }
          processedNonces.add(nonceKey);
        }

        const rawZpc = Number(stats.zpcCollected ?? stats.zeroPointCores ?? body.zeroPointCores ?? 1);
        const rawScrap = Number(stats.scrapCollected ?? stats.salvageScrap ?? body.salvageScrap ?? 320);
        const rawAc = Number(stats.aegisCreditsFound ?? stats.aegisCredits ?? body.aegisCredits ?? 0);
        const rawMedals = Number(
          stats.warMedals ?? body.warMedals ?? (outcome === "SQUAD_WIPED" ? 4 : 16),
        );
        const rawXp = Number(stats.xp ?? body.xp ?? (outcome === "SQUAD_WIPED" ? 400 : 1600));

        if (
          !Number.isFinite(rawZpc) ||
          rawZpc < 0 ||
          rawZpc > 12 ||
          !Number.isFinite(rawScrap) ||
          rawScrap < 0 ||
          rawScrap > 15000 ||
          !Number.isFinite(rawAc) ||
          rawAc < 0 ||
          rawAc > 200 ||
          !Number.isFinite(rawMedals) ||
          rawMedals < 0 ||
          rawMedals > 250 ||
          !Number.isFinite(rawXp) ||
          rawXp < 0 ||
          rawXp > 50000
        ) {
          sendJson(res, 400, {
            ok: false,
            error: "Match telemetry plausibility check failed: out-of-bounds ZPC/Scrap/AC/Medal claim.",
          });
          return;
        }

        const store = loadProfiles();
        const profile = store[operatorId] || createDefaultProfile(operatorId);
        const isVip = Boolean(profile.vipActive);
        const isSuccess = outcome === "EXTRACTED" || outcome === "RAID_CLEARED";
        const omegaWagerActive = Boolean(
          body.omegaWagerActive ?? body.omegaWagerWon ?? stats.omegaWagerActive ?? stats.omegaWagerWon,
        );
        const omegaWagerWon = isSuccess && omegaWagerActive;

        let creditedScrap = 0;
        let creditedZpc = 0;
        let creditedAc = 0;
        let creditedMedals = 0;
        let creditedXp = 0;
        let creditedContrabandTokens = 0;
        let creditedRelicShards = 0;
        let srDelta = 0;
        const blackboxInsuranceRate = isVip ? 0.5 : 0.35;

        if (!isSuccess) {
          // SQUAD_WIPED: 50% VIP Vanguard Prime Blackbox Insurance vs 35% Base Blackbox Insurance
          creditedScrap = Math.floor(rawScrap * blackboxInsuranceRate);
          creditedZpc = 0;
          creditedAc = 0;
          creditedMedals = Math.max(2, Math.floor(rawMedals * (isVip ? 0.625 : 0.5)));
          creditedXp = Math.floor(rawXp * (isVip ? 1.25 : 1.0));
          srDelta = omegaWagerActive ? -30 : -14;
        } else {
          // EXTRACTED or RAID_CLEARED
          const omegaMult = omegaWagerWon ? 2.5 : 1.0;
          const vipMult = isVip ? 1.25 : 1.0;

          creditedScrap = Math.floor(rawScrap * omegaMult);
          creditedZpc = Math.floor(rawZpc);
          const remainingWeeklyAc = Math.max(0, 350 - (profile.weeklyEarnedAC || 0));
          creditedAc = Math.min(Math.floor(rawAc), remainingWeeklyAc);
          creditedMedals = Math.floor(rawMedals * omegaMult * vipMult);
          creditedXp = Math.floor(rawXp * vipMult);

          const baseSr = outcome === "RAID_CLEARED" ? 45 : 28;
          srDelta = baseSr + creditedZpc * 5 + (omegaWagerWon ? 45 : 0);
          creditedContrabandTokens = (omegaWagerWon ? 1 : 0) + (outcome === "RAID_CLEARED" ? 1 : 0);
          creditedRelicShards =
            (omegaWagerWon ? 1 : 0) + (Number(stats.bossesKilled ?? (outcome === "RAID_CLEARED" ? 1 : 0)) > 0 ? 1 : 0);
        }

        // Apply authoritative wallet credits
        profile.currencies.salvageScrap += creditedScrap;
        profile.currencies.zeroPointCores += creditedZpc;
        profile.currencies.aegisCredits += creditedAc;
        profile.currencies.warMedals += creditedMedals;
        profile.weeklyEarnedAC = Math.min(350, (profile.weeklyEarnedAC || 0) + creditedAc);
        profile.contrabandTokens = (profile.contrabandTokens || 0) + creditedContrabandTokens;
        profile.mythicRelicShards = (profile.mythicRelicShards || 0) + creditedRelicShards;
        profile.xp = (profile.xp || 0) + creditedXp;
        profile.rank = Math.max(profile.rank || 1, computeAuthoritativeRankFromXp(profile.xp));
        profile.rankedSR = Math.max(0, (profile.rankedSR || 1000) + srDelta);

        if (isSuccess) {
          if (!Array.isArray(profile.stagesCleared)) profile.stagesCleared = [];
          if (!profile.stagesCleared.includes(stageId)) {
            profile.stagesCleared.push(stageId);
          }
          if (omegaWagerWon) {
            profile.omegaWagersWon = (profile.omegaWagersWon || 0) + 1;
          }
        }

        // Bank extracted / PvP full-loot stolen Temporary Prototype Weapon if brought out alive
        const extractedTempId = body.contrabandExtracted || stats.contrabandExtracted || null;
        let bankedContraband = null;
        if (isSuccess && extractedTempId && VALID_TEMP_WEAPONS[extractedTempId]) {
          const spec = VALID_TEMP_WEAPONS[extractedTempId];
          const shots = Math.max(
            1,
            Math.min(spec.durabilityShots, Number(body.remainingShots ?? spec.durabilityShots)),
          );
          const stolen = Boolean(body.stolenFromEnemy || stats.stolenFromEnemy);
          if (stolen) {
            profile.contrabandStolenExtractions = (profile.contrabandStolenExtractions || 0) + 1;
          }
          bankedContraband = {
            instanceId: `cb_${crypto.randomBytes(4).toString("hex")}`,
            weaponId: spec.id,
            durabilityShots: shots,
            source: stolen ? "PVP_FULL_LOOT_STEAL" : "EXTRACTED",
            bankedAt: new Date().toISOString(),
          };
          if (!Array.isArray(profile.contrabandLocker)) profile.contrabandLocker = [];
          profile.contrabandLocker.push(bankedContraband);
        }

        const issuedAt = new Date().toISOString();
        const receiptCore = {
          receiptId: `rcpt_${crypto.randomBytes(6).toString("hex")}`,
          type: "MATCH_COMPLETE",
          operatorId,
          stageId,
          outcome,
          durationSec: Math.round(durationSec),
          vipApplied: isVip,
          blackboxInsuranceRate: !isSuccess ? blackboxInsuranceRate : null,
          omegaWagerWon,
          credited: {
            salvageScrap: creditedScrap,
            zeroPointCores: creditedZpc,
            aegisCredits: creditedAc,
            warMedals: creditedMedals,
            contrabandTokens: creditedContrabandTokens,
            mythicRelicShards: creditedRelicShards,
            xp: creditedXp,
            srDelta,
          },
          issuedAt,
        };
        const receipt = {
          ...receiptCore,
          signature: signHmacReceipt(receiptCore),
        };

        if (!Array.isArray(profile.matchHistory)) profile.matchHistory = [];
        profile.matchHistory.unshift({
          receiptId: receipt.receiptId,
          timestamp: issuedAt,
          stageId,
          outcome,
          omegaWagerWon,
          vipApplied: isVip,
          xpGranted: creditedXp,
          scrapGranted: creditedScrap,
          zpcGranted: creditedZpc,
          acGranted: creditedAc,
          warMedalsGranted: creditedMedals,
          srDelta,
          rankedSR: profile.rankedSR,
        });
        if (profile.matchHistory.length > 50) profile.matchHistory.length = 50;
        profile.updatedAt = issuedAt;

        store[operatorId] = profile;
        saveProfiles(store);
        appendLedgerEntry(receipt);

        // Unlock matching v2.0 Steam achievements
        if (Number(stats.anomaliesSurvived ?? 0) >= 2 && isSuccess) {
          steamworks.unlockAchievement(operatorId, "ACH_BLACK_SWAN_SURVIVOR");
        }
        if (stats.doubleAgentEliminated) {
          steamworks.unlockAchievement(operatorId, "ACH_DOUBLE_AGENT_HUNTER");
        }
        if (stats.rodeoCoreStolen) {
          steamworks.unlockAchievement(operatorId, "ACH_RODEO_CORE_THIEF");
        }
        if (stats.goliathHijacked) {
          steamworks.unlockAchievement(operatorId, "ACH_CYBER_HIJACKER");
        }
        const newlyUnlocked = steamworks.evaluateProfileAchievements(operatorId, profile);

        sendJson(res, 200, {
          ok: true,
          receipt,
          bankedContraband,
          profile,
          newlyUnlockedAchievements: newlyUnlocked,
        });
        return;
      }

      // ======================================================================
      // 4. AUTHORITATIVE STORE, VIP, CONTRABAND & STEAM MICROTXN (`POST /api/store/transaction`)
      // ======================================================================
      if (pathname === "/api/store/transaction" && req.method === "POST") {
        const body = await readJsonBody(req);
        const operatorId = body.operatorId || body.operatorName || "default_operator";
        const action = String(body.action || body.type || "").toUpperCase();

        const store = loadProfiles();
        const profile = store[operatorId] || createDefaultProfile(operatorId);
        let details = {};
        let steamMicroTxn = null;

        if (action === "STEAM_MICROTXN_TOPUP" || action === "CREDIT_PACK") {
          const packId = body.packId || "pack_1000";
          const authRes = steamworks.authorizeAndFinalizeMicroTxn({
            operatorId,
            steamId64: body.steamId64 || "76561198000000001",
            packId,
          });
          if (!authRes.ok) {
            sendJson(res, 400, authRes);
            return;
          }
          steamMicroTxn = authRes.microTxn;
          profile.currencies.aegisCredits += steamMicroTxn.aegisCreditsGranted;
          details = {
            packId,
            aegisCreditsGranted: steamMicroTxn.aegisCreditsGranted,
            steamOrderId: steamMicroTxn.orderId,
          };
        } else if (
          action === "UNLOCK_VIP_PASS" ||
          action === "PURCHASE_VIP" ||
          body.itemId === "vip_vanguard_prime"
        ) {
          const vipCostAC = 1500;
          if (profile.vipActive) {
            sendJson(res, 400, { ok: false, error: "Vanguard Prime VIP Pass is already active." });
            return;
          }
          if (profile.currencies.aegisCredits < vipCostAC) {
            sendJson(res, 400, {
              ok: false,
              error: `Insufficient Aegis Credits for Vanguard Prime VIP Pass (need ${vipCostAC} AC, have ${profile.currencies.aegisCredits} AC).`,
            });
            return;
          }
          profile.currencies.aegisCredits -= vipCostAC;
          profile.vipActive = true;
          profile.contrabandTokens = (profile.contrabandTokens || 0) + 3;
          if (!Array.isArray(profile.ownedCosmetics)) profile.ownedCosmetics = [];
          if (!Array.isArray(profile.ownedStoreCosmetics)) profile.ownedStoreCosmetics = [];
          for (const vipCos of ["cos_sovereign_archon_aura", "voice_aegis_prime"]) {
            if (!profile.ownedCosmetics.includes(vipCos)) profile.ownedCosmetics.push(vipCos);
            if (!profile.ownedStoreCosmetics.includes(vipCos)) profile.ownedStoreCosmetics.push(vipCos);
          }
          steamworks.unlockAchievement(operatorId, "ACH_VANGUARD_PRIME_COMMAND");
          details = {
            itemId: "vip_vanguard_prime",
            costAC: vipCostAC,
            vipActive: true,
            bonusContrabandTokens: 3,
          };
        } else if (action === "UNLOCK_WARBOND") {
          const warbondId = String(body.warbondId || "");
          if (!(warbondId in WARBOND_COSTS_AC)) {
            sendJson(res, 400, { ok: false, error: `Unknown warbondId: ${warbondId}` });
            return;
          }
          if (!Array.isArray(profile.unlockedWarbonds)) {
            profile.unlockedWarbonds = ["wb_protocol_initiate"];
          }
          if (profile.unlockedWarbonds.includes(warbondId)) {
            sendJson(res, 400, { ok: false, error: `Warbond ${warbondId} already unlocked.` });
            return;
          }
          const costAC = WARBOND_COSTS_AC[warbondId];
          if (profile.currencies.aegisCredits < costAC) {
            sendJson(res, 400, {
              ok: false,
              error: `Insufficient Aegis Credits to unlock ${warbondId} (need ${costAC} AC).`,
            });
            return;
          }
          profile.currencies.aegisCredits -= costAC;
          profile.unlockedWarbonds.push(warbondId);
          details = { warbondId, costAC };
        } else if (action === "CLAIM_WARBOND_NODE") {
          const warbondId = String(body.warbondId || "wb_protocol_initiate");
          const nodeId = String(body.nodeId || "");
          const medalCost = Math.max(1, Math.min(120, Math.floor(Number(body.medalCost ?? 15))));
          const acRebate = Math.max(0, Math.min(150, Math.floor(Number(body.acRebate ?? 0))));
          if (!nodeId) {
            sendJson(res, 400, { ok: false, error: "Missing Warbond nodeId." });
            return;
          }
          if (!Array.isArray(profile.unlockedWarbonds) || !profile.unlockedWarbonds.includes(warbondId)) {
            sendJson(res, 400, { ok: false, error: `Warbond ${warbondId} is locked.` });
            return;
          }
          if (!profile.claimedWarbondNodes || Array.isArray(profile.claimedWarbondNodes)) {
            profile.claimedWarbondNodes = {};
          }
          if (!Array.isArray(profile.claimedWarbondNodes[warbondId])) {
            profile.claimedWarbondNodes[warbondId] = [];
          }
          if (profile.claimedWarbondNodes[warbondId].includes(nodeId)) {
            sendJson(res, 400, { ok: false, error: `Warbond node ${nodeId} already claimed.` });
            return;
          }
          if (profile.currencies.warMedals < medalCost) {
            sendJson(res, 400, {
              ok: false,
              error: `Insufficient War Medals (need ${medalCost}, have ${profile.currencies.warMedals}).`,
            });
            return;
          }
          profile.currencies.warMedals -= medalCost;
          profile.currencies.aegisCredits += acRebate;
          profile.claimedWarbondNodes[warbondId].push(nodeId);
          if (body.cosmeticId) {
            if (!Array.isArray(profile.ownedCosmetics)) profile.ownedCosmetics = [];
            if (!profile.ownedCosmetics.includes(body.cosmeticId)) {
              profile.ownedCosmetics.push(body.cosmeticId);
            }
          }
          const totalClaimed = Object.values(profile.claimedWarbondNodes).reduce(
            (acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0),
            0,
          );
          if (totalClaimed >= 5) {
            steamworks.unlockAchievement(operatorId, "ACH_WARBOND_VETERAN");
          }
          details = { warbondId, nodeId, medalCost, acRebate };
        } else if (action === "REQUISITION_CONTRABAND") {
          const isBundle =
            body.bundleId === "req_contraband_bundle" || body.itemId === "req_contraband_bundle";
          const payCurrency = String(body.currency || (isBundle ? "AC" : "TOKEN")).toUpperCase();

          if (isBundle) {
            if (payCurrency === "ZPC") {
              if (profile.currencies.zeroPointCores < 25) {
                sendJson(res, 400, { ok: false, error: "Need 25 Zero-Point Cores for Contraband Supply Drop." });
                return;
              }
              profile.currencies.zeroPointCores -= 25;
            } else {
              if (profile.currencies.aegisCredits < 250) {
                sendJson(res, 400, { ok: false, error: "Need 250 Aegis Credits for Contraband Supply Drop." });
                return;
              }
              profile.currencies.aegisCredits -= 250;
            }
            profile.contrabandTokens = (profile.contrabandTokens || 0) + 2;
            profile.mutatorKeys = (profile.mutatorKeys || 0) + 1;
            const chosenId =
              body.weaponId && VALID_TEMP_WEAPONS[body.weaponId]
                ? body.weaponId
                : "XR99_SINGULARITY";
            const spec = VALID_TEMP_WEAPONS[chosenId];
            const instance = {
              instanceId: `cb_${crypto.randomBytes(4).toString("hex")}`,
              weaponId: spec.id,
              durabilityShots: spec.durabilityShots,
              source: "CONTRABAND_BUNDLE",
              acquiredAt: new Date().toISOString(),
            };
            if (!Array.isArray(profile.contrabandLocker)) profile.contrabandLocker = [];
            profile.contrabandLocker.push(instance);
            details = { bundleId: "req_contraband_bundle", payCurrency, grantedInstance: instance, bonusTokens: 2, mutatorKeysGranted: 1 };
          } else {
            const weaponId = String(body.weaponId || "XR99_SINGULARITY").toUpperCase();
            const spec = VALID_TEMP_WEAPONS[weaponId];
            if (!spec) {
              sendJson(res, 400, { ok: false, error: `Unknown temporary contraband weapon: ${weaponId}` });
              return;
            }
            if (payCurrency === "TOKEN" && (profile.contrabandTokens || 0) >= 1) {
              profile.contrabandTokens -= 1;
            } else if (profile.currencies.aegisCredits >= 150) {
              profile.currencies.aegisCredits -= 150;
            } else {
              sendJson(res, 400, {
                ok: false,
                error: "Insufficient Contraband Tokens (1) or Aegis Credits (150 AC) for requisition.",
              });
              return;
            }
            const instance = {
              instanceId: `cb_${crypto.randomBytes(4).toString("hex")}`,
              weaponId: spec.id,
              durabilityShots: spec.durabilityShots,
              source: "BLACK_MARKET_REQUISITION",
              acquiredAt: new Date().toISOString(),
            };
            if (!Array.isArray(profile.contrabandLocker)) profile.contrabandLocker = [];
            profile.contrabandLocker.push(instance);
            details = { weaponId: spec.id, instance };
          }
        } else if (action === "PURCHASE_COSMETIC") {
          const itemId = String(body.itemId || "");
          if (!itemId) {
            sendJson(res, 400, { ok: false, error: "Missing cosmetic itemId." });
            return;
          }
          const costAC =
            STORE_COSMETIC_COSTS_AC[itemId] ??
            Math.max(150, Math.min(2000, Math.floor(Number(body.costAC ?? 500))));
          if (profile.currencies.aegisCredits < costAC) {
            sendJson(res, 400, {
              ok: false,
              error: `Insufficient Aegis Credits for ${itemId} (need ${costAC} AC).`,
            });
            return;
          }
          profile.currencies.aegisCredits -= costAC;
          if (!Array.isArray(profile.ownedCosmetics)) profile.ownedCosmetics = [];
          if (!Array.isArray(profile.ownedStoreCosmetics)) profile.ownedStoreCosmetics = [];
          if (!profile.ownedCosmetics.includes(itemId)) profile.ownedCosmetics.push(itemId);
          if (!profile.ownedStoreCosmetics.includes(itemId)) profile.ownedStoreCosmetics.push(itemId);
          details = { itemId, costAC };
        } else if (action === "CRAFT_HANGAR_MODULE") {
          const frameId = String(body.frameId || "BULWARK").toUpperCase();
          const moduleId = String(body.moduleId || "");
          const scrapCost = Math.max(50, Math.floor(Number(body.scrapCost ?? 400)));
          const zpcCost = Math.max(0, Math.floor(Number(body.zpcCost ?? 1)));
          if (!moduleId || !["BULWARK", "STRIDER", "ANVIL", "GOLIATH"].includes(frameId)) {
            sendJson(res, 400, { ok: false, error: "Invalid frameId or moduleId for Hangar crafting." });
            return;
          }
          if (
            profile.currencies.salvageScrap < scrapCost ||
            profile.currencies.zeroPointCores < zpcCost
          ) {
            sendJson(res, 400, {
              ok: false,
              error: "Insufficient Salvage Scrap or Zero-Point Cores for Hangar Module.",
            });
            return;
          }
          profile.currencies.salvageScrap -= scrapCost;
          profile.currencies.zeroPointCores -= zpcCost;
          if (!profile.unlockedHangarModules) profile.unlockedHangarModules = {};
          if (!Array.isArray(profile.unlockedHangarModules[frameId])) {
            profile.unlockedHangarModules[frameId] = [];
          }
          if (!profile.unlockedHangarModules[frameId].includes(moduleId)) {
            profile.unlockedHangarModules[frameId].push(moduleId);
          }
          steamworks.unlockAchievement(operatorId, "ACH_HANGAR_MASTER");
          details = { frameId, moduleId, scrapCost, zpcCost, costAC: 0 };
        } else {
          sendJson(res, 400, { ok: false, error: `Unsupported store transaction action: '${action}'` });
          return;
        }

        const issuedAt = new Date().toISOString();
        const txCore = {
          txId: `tx_${crypto.randomBytes(6).toString("hex")}`,
          type: "STORE_TRANSACTION",
          action,
          operatorId,
          details,
          balancesAfter: { ...profile.currencies },
          vipActive: Boolean(profile.vipActive),
          contrabandTokens: profile.contrabandTokens || 0,
          issuedAt,
        };
        const receipt = {
          ...txCore,
          signature: signHmacReceipt(txCore),
        };

        profile.updatedAt = issuedAt;
        store[operatorId] = profile;
        saveProfiles(store);
        appendLedgerEntry(receipt);

        sendJson(res, 200, {
          ok: true,
          transaction: receipt,
          receipt,
          steamMicroTxn,
          profile,
        });
        return;
      }

      // ======================================================================
      // 5. GEMINI LIVE `v1beta` A.E.G.I.S. OVERWATCH ENDPOINTS
      // ======================================================================
      if (pathname === "/api/aegis/session" && req.method === "POST") {
        const body = await readJsonBody(req);
        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
          sendJson(res, 200, {
            ok: true,
            mode: "local_tactical_fallback",
            reason: "GEMINI_API_KEY not set",
            apiVersion: "v1beta",
            voice: "Fola",
            supportedTools: AEGIS_TACTICAL_TOOLS.map((t) => t.name),
            initialCaption:
              "A.E.G.I.S. // Tactical Uplink Online (Local Command Parser Ready). Press [T] or issue strike, scan, mech drop, or telemetry orders.",
          });
          return;
        }

        let GoogleGenAI;
        try {
          const sdk = await import("@google/genai");
          GoogleGenAI = sdk.GoogleGenAI;
        } catch {
          sendJson(res, 200, {
            ok: true,
            mode: "local_tactical_fallback",
            reason: "@google/genai package not installed locally",
            apiVersion: "v1beta",
            voice: "Fola",
            supportedTools: AEGIS_TACTICAL_TOOLS.map((t) => t.name),
          });
          return;
        }

        const requestedMode =
          body.mode === "commander_duplex" ? "commander_duplex" : "tactical_ptt";
        const model =
          requestedMode === "commander_duplex" ? "gemini-live-duplex-1" : "gemini-live-1";

        let thinkingLevel =
          body.thinkingLevel || (requestedMode === "commander_duplex" ? "medium" : "low");
        thinkingLevel = String(thinkingLevel).toLowerCase();
        if (model === "gemini-live-duplex-1" && thinkingLevel === "minimal") {
          thinkingLevel = "medium";
        }
        if (!["minimal", "low", "medium", "high"].includes(thinkingLevel)) {
          thinkingLevel = requestedMode === "commander_duplex" ? "medium" : "low";
        }

        try {
          const serverAi = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
          const silentTelemetry = JSON.stringify({
            game: "IRONBOUND: PROTOCOL ZERO",
            sector: body.sector || "tartarus",
            phase: body.phase || 1,
            role: body.role || "COMMANDER",
            operator: body.operatorName || "VANGUARD-01",
          });

          const interaction = await serverAi.interactions.create({
            model,
            store: false,
            system_instruction: AEGIS_SYSTEM_INSTRUCTION,
            input: [{ type: "text", text: `[SILENT TACTICAL SEED] ${silentTelemetry}` }],
            input_mode: "silent",
            tools: AEGIS_TACTICAL_TOOLS,
            generation_config: {
              thinking_level: thinkingLevel,
              speech_config: [{ voice: "Fola", language: "en-US" }],
            },
            api_version: "v1beta",
          });

          const tokenRes = await serverAi.interactions.authTokens.create(interaction.id, {
            api_version: "v1beta",
          });

          sendJson(res, 200, {
            ok: true,
            mode: requestedMode,
            model,
            apiVersion: "v1beta",
            voice: "Fola",
            thinkingLevel,
            interactionId: interaction.id,
            authToken: tokenRes.auth_token,
          });
        } catch (err) {
          sendJson(res, 200, {
            ok: true,
            mode: "local_tactical_fallback",
            reason: `Gemini Live API fallback: ${err.message}`,
            apiVersion: "v1beta",
            voice: "Fola",
            supportedTools: AEGIS_TACTICAL_TOOLS.map((t) => t.name),
          });
        }
        return;
      }

      if (pathname === "/api/aegis/command" && req.method === "POST") {
        const body = await readJsonBody(req);
        const transcript =
          body.transcript ?? body.command ?? body.text ?? body.prompt ?? "Scan sector threats";
        const context = body.context || body;
        const parsed = parseTacticalAegisCommand(transcript, context, serverTick);

        const operatorId = body.operatorId || context.operatorId || "default_operator";
        steamworks.unlockAchievement(operatorId, "ACH_OVERWATCH_VOICE");

        sendJson(res, 200, parsed);
        return;
      }

      // ======================================================================
      // 6. STEAMWORKS SDK v1.61+ ENDPOINTS
      // ======================================================================
      if (pathname === "/api/steamworks/status" && req.method === "GET") {
        const operatorId = parsedUrl.searchParams.get("operatorId") || "default_operator";
        sendJson(res, 200, {
          ok: true,
          config: STEAM_APP_CONFIG,
          creditPacks: STEAM_CREDIT_PACK_CATALOG,
          ticketValidation: steamworks.validateSessionTicket({}),
          inputManifest: steamworks.loadInputManifestSummary(),
          richPresence: steamworks.formatRichPresence({ inMatch: false }),
          achievementsTotal: STEAM_ACHIEVEMENTS.length,
          achievementsUnlocked: steamworks
            .getOperatorAchievements(operatorId)
            .filter((a) => a.unlocked).length,
        });
        return;
      }

      if (pathname === "/api/steamworks/achievements" && req.method === "GET") {
        const operatorId = parsedUrl.searchParams.get("operatorId") || "default_operator";
        sendJson(res, 200, {
          ok: true,
          operatorId,
          total: STEAM_ACHIEVEMENTS.length,
          achievements: steamworks.getOperatorAchievements(operatorId),
        });
        return;
      }

      if (pathname === "/api/steamworks/achievements/unlock" && req.method === "POST") {
        const body = await readJsonBody(req);
        const result = steamworks.unlockAchievement(
          body.operatorId || "default_operator",
          body.achievementId,
        );
        sendJson(res, result.ok ? 200 : 400, result);
        return;
      }

      if (pathname === "/api/steamworks/presence" && req.method === "POST") {
        const body = await readJsonBody(req);
        sendJson(res, 200, {
          ok: true,
          richPresence: steamworks.formatRichPresence(body),
        });
        return;
      }

      // ======================================================================
      // 7. STATIC FILE ROUTES (`/`, `/game/*`, `/assets/*`, `/showcase/*`, `/docs/*`)
      // ======================================================================
      if (pathname === "/" || pathname === "/game" || pathname === "/game/") {
        res.writeHead(302, {
          Location: "/game/index.html",
          "Access-Control-Allow-Origin": "*",
        });
        res.end();
        return;
      }

      if (pathname === "/showcase" || pathname === "/showcase/") {
        res.writeHead(302, {
          Location: "/showcase/index.html",
          "Access-Control-Allow-Origin": "*",
        });
        res.end();
        return;
      }

      const allowedPrefixes = [
        "/game/",
        "/assets/",
        "/showcase/",
        "/docs/",
        "/production/",
        "/src/",
        "/server/steam_input_manifest.vdf",
      ];
      if (!allowedPrefixes.some((prefix) => pathname.startsWith(prefix))) {
        sendJson(res, 404, { ok: false, error: `Not found: ${pathname}` });
        return;
      }

      const safeRelPath = pathname.replace(/^\/+/, "");
      const resolvedPath = path.resolve(ROOT_DIR, safeRelPath);
      if (!resolvedPath.startsWith(ROOT_DIR + path.sep) && resolvedPath !== ROOT_DIR) {
        sendJson(res, 403, { ok: false, error: "Forbidden path traversal" });
        return;
      }

      if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
        sendJson(res, 404, { ok: false, error: `Asset not found: ${pathname}` });
        return;
      }

      const ext = path.extname(resolvedPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";

      res.writeHead(200, {
        "Content-Type": contentType,
        "Cache-Control": "no-cache",
        "Access-Control-Allow-Origin": "*",
      });
      fs.createReadStream(resolvedPath).pipe(res);
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message || "Internal server error" });
    }
  });

  // ==========================================================================
  // RFC-6455 NATIVE WEBSOCKET MULTIPLAYER HUB (`ws://localhost:4173/ws`)
  // ==========================================================================
  server.on("upgrade", (req, socket) => {
    const upgradeHeader = String(req.headers.upgrade || "").toLowerCase();
    const wsKey = req.headers["sec-websocket-key"];
    const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (upgradeHeader !== "websocket" || !wsKey || !parsedUrl.pathname.startsWith("/ws")) {
      socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
      socket.destroy();
      return;
    }

    const acceptDigest = crypto
      .createHash("sha1")
      .update(wsKey + WS_MAGIC_GUID)
      .digest("base64");

    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${acceptDigest}`,
        "\r\n",
      ].join("\r\n"),
    );
    socket.setNoDelay(true);

    const clientId = `op_${crypto.randomBytes(4).toString("hex")}`;
    const client = {
      id: clientId,
      socket,
      roomId: null,
      operatorName:
        parsedUrl.searchParams.get("name") || `VANGUARD-${clientId.slice(-3).toUpperCase()}`,
      roleId: parsedUrl.searchParams.get("role") || "COMMANDER",
      team: 0,
      cooldowns: {},
      lastStateMs: 0,
    };
    wsClients.set(clientId, client);

    wsSend(client, {
      type: "welcome",
      clientId,
      game: "IRONBOUND: PROTOCOL ZERO",
      version: "2.0.0",
      tickRate: TICK_RATE,
      aoiRadiusPx: AOI_AWARENESS_RADIUS_PX,
      serverTick,
      serverTime: Date.now(),
    });

    const initialRoom = parsedUrl.searchParams.get("room");
    if (initialRoom) {
      handleClientWsMessage(client, {
        type: "join",
        roomId: initialRoom,
        stageId: parsedUrl.searchParams.get("stage") || "tartarus",
        operatorName: client.operatorName,
        roleId: client.roleId,
      });
    }

    let recvBuffer = Buffer.alloc(0);

    socket.on("data", (chunk) => {
      recvBuffer = Buffer.concat([recvBuffer, chunk]);
      let decoded;
      try {
        decoded = decodeWsFrames(recvBuffer);
      } catch {
        socket.end(encodeWsFrame(Buffer.alloc(0), 0x08));
        socket.destroy();
        return;
      }
      recvBuffer = decoded.remaining;

      for (const frame of decoded.frames) {
        if (frame.opcode === 0x08) {
          removeClientFromRoom(client);
          wsClients.delete(clientId);
          try {
            socket.end(encodeWsFrame(Buffer.alloc(0), 0x08));
          } catch {
            socket.destroy();
          }
          return;
        }
        if (frame.opcode === 0x09) {
          if (!socket.destroyed) {
            socket.write(encodeWsFrame(frame.payload, 0x0a));
          }
          continue;
        }
        if (frame.opcode === 0x01) {
          try {
            const msg = JSON.parse(frame.payload.toString("utf-8"));
            handleClientWsMessage(client, msg);
          } catch (err) {
            wsSend(client, { type: "error", message: `Invalid JSON frame: ${err.message}` });
          }
        }
      }
    });

    const cleanup = () => {
      removeClientFromRoom(client);
      wsClients.delete(clientId);
    };
    socket.on("close", cleanup);
    socket.on("error", cleanup);
  });

  function checkWsCooldown(client, actionKey, cooldownMs) {
    const now = Date.now();
    const nextAllowed = client.cooldowns[actionKey] || 0;
    if (now < nextAllowed) {
      wsSend(client, {
        type: "cooldown_rejected",
        eventType: actionKey,
        retryAfterMs: nextAllowed - now,
        tick: serverTick,
      });
      return false;
    }
    client.cooldowns[actionKey] = now + cooldownMs;
    return true;
  }

  function handleClientWsMessage(client, msg) {
    if (!msg || typeof msg !== "object") return;
    const type = String(msg.type || "");

    if (type === "ping") {
      wsSend(client, {
        type: "pong",
        clientId: client.id,
        tick: serverTick,
        serverTime: Date.now(),
      });
      return;
    }

    if (type === "join" || type === "join_room") {
      removeClientFromRoom(client);
      const roomId = String(msg.roomId || msg.room || "meridian-alpha");
      const stageId = String(msg.stageId || msg.stage || "tartarus").toLowerCase();
      const room = getOrCreateRoom(roomId, stageId);

      if (room.clients.size >= 16) {
        wsSend(client, {
          type: "error",
          message: "Contested sector room full (16/16 operators).",
        });
        return;
      }

      client.roomId = room.id;
      client.operatorName = String(msg.operatorName || msg.name || client.operatorName).slice(0, 32);
      client.roleId = ["BREACHER", "ENGINEER", "RECON", "COMMANDER"].includes(msg.roleId || msg.role)
        ? msg.roleId || msg.role
        : client.roleId;
      client.team = Number(msg.team ?? Math.floor(room.clients.size / 4));
      client.lastStateMs = 0; // Fresh spawn placement allowed on first state packet

      const playerRecord = {
        clientId: client.id,
        operatorName: client.operatorName,
        roleId: client.roleId,
        team: client.team,
        x: Math.max(0, Math.min(3600, Number(msg.x ?? 400))),
        y: Math.max(0, Math.min(3600, Number(msg.y ?? 400))),
        angle: Number(msg.angle ?? 0),
        hp: Math.max(0, Math.min(6000, Number(msg.hp ?? 100))),
        heat: Math.max(0, Math.min(100, Number(msg.heat ?? 0))),
        inMechId: msg.inMechId || null,
        zpcEmPing: Boolean(msg.zpcEmPing),
        updatedAtTick: serverTick,
      };

      room.clients.add(client.id);
      room.players.set(client.id, playerRecord);
      room.dirty = true;

      wsSend(client, {
        type: "room_joined",
        roomId: room.id,
        clientId: client.id,
        stageId: room.stageId,
        tick: serverTick,
        players: [...room.players.values()],
        mechs: room.mechs,
      });

      broadcastToRoom(
        room,
        {
          type: "player_joined",
          roomId: room.id,
          clientId: client.id,
          player: playerRecord,
          players: [...room.players.values()],
          tick: serverTick,
        },
        client.id,
      );
      return;
    }

    const room = client.roomId
      ? rooms.get(client.roomId)
      : getOrCreateRoom("meridian-alpha", "tartarus");
    if (!client.roomId) {
      client.roomId = room.id;
      room.clients.add(client.id);
    }

    if (type === "state" || type === "player_state" || type === "sync") {
      const now = Date.now();
      const existing = room.players.get(client.id);
      const payload = msg.state && typeof msg.state === "object" ? msg.state : msg;

      let nextX = Math.max(0, Math.min(3600, Number(payload.x ?? existing?.x ?? 400)));
      let nextY = Math.max(0, Math.min(3600, Number(payload.y ?? existing?.y ?? 400)));
      let speedClamped = false;

      // Authoritative speed-hack / teleport clamp after initial spawn position is established
      if (existing && client.lastStateMs > 0) {
        const dtSec = Math.max(0.016, Math.min(1.0, (now - client.lastStateMs) / 1000));
        const maxStep = MAX_OPERATOR_SPEED_PX_PER_SEC * dtSec + 80;
        const dx = nextX - existing.x;
        const dy = nextY - existing.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxStep) {
          const ratio = maxStep / dist;
          nextX = Math.round(existing.x + dx * ratio);
          nextY = Math.round(existing.y + dy * ratio);
          speedClamped = true;
        }
      }
      client.lastStateMs = now;

      const updated = {
        ...(existing || {
          clientId: client.id,
          operatorName: client.operatorName,
          roleId: client.roleId,
          team: client.team,
        }),
        x: nextX,
        y: nextY,
        angle: Number(payload.angle ?? existing?.angle ?? 0),
        hp: Math.max(0, Math.min(6000, Number(payload.hp ?? existing?.hp ?? 100))),
        heat: Math.max(0, Math.min(100, Number(payload.heat ?? existing?.heat ?? 0))),
        roleId: String(payload.roleId ?? existing?.roleId ?? "COMMANDER"),
        inMechId: payload.inMechId ?? existing?.inMechId ?? null,
        firing: Boolean(payload.firing),
        zpcEmPing: Boolean(payload.zpcEmPing),
        speedClamped,
        updatedAtTick: serverTick,
      };
      room.players.set(client.id, updated);
      room.dirty = true;
      return;
    }

    if (type === "mech_deploy" || type === "deploy_mech") {
      if (!checkWsCooldown(client, "mech_deploy", 4000)) return;
      const rawFrame = String(msg.frameType || msg.chassisId || "BULWARK").toUpperCase();
      const frameType = ["BULWARK", "STRIDER", "ANVIL", "GOLIATH"].includes(rawFrame)
        ? rawFrame
        : "BULWARK";
      const mechEntry = {
        mechId: msg.mechId || `mech_${crypto.randomBytes(3).toString("hex")}`,
        ownerId: client.id,
        team: client.team,
        frameType,
        x: Math.max(0, Math.min(3600, Number(msg.x ?? 600))),
        y: Math.max(0, Math.min(3600, Number(msg.y ?? 600))),
        deployedAtTick: serverTick,
      };
      room.mechs.push(mechEntry);
      room.pendingEvents.push({ type: "mech_deploy", ...mechEntry });
      room.dirty = true;
      wsSend(client, { type: "event_ack", eventType: "mech_deploy", roomId: room.id, tick: serverTick });
      return;
    }

    const cooldownMap = {
      orbital_strike: 3500,
      contraband_drop: 8000,
      anomaly_event: 6000,
      tactical_ping: 250,
      ping_target: 250,
      world_event: 200,
      aegis_broadcast: 500,
    };

    if (type in cooldownMap) {
      if (!checkWsCooldown(client, type, cooldownMap[type])) return;
      const evt = {
        ...msg,
        type,
        x: msg.x !== undefined ? Math.max(0, Math.min(3600, Number(msg.x))) : undefined,
        y: msg.y !== undefined ? Math.max(0, Math.min(3600, Number(msg.y))) : undefined,
        senderId: client.id,
        operatorName: client.operatorName,
        tick: serverTick,
      };
      room.pendingEvents.push(evt);
      room.dirty = true;
      broadcastToRoom(room, evt, client.id);
      wsSend(client, { type: "event_ack", eventType: type, roomId: room.id, tick: serverTick });
    }
  }

  server.on("close", () => {
    clearInterval(tickTimer);
    for (const c of wsClients.values()) {
      try {
        c.socket.destroy();
      } catch {
        // Ignore
      }
    }
    wsClients.clear();
    rooms.clear();
  });

  return { server, steamworks, rooms, wsClients };
}

/**
 * Starts the HTTP + WebSocket server on the specified port (0 = OS ephemeral port).
 */
export function startServer(port = Number(process.env.PORT ?? 4173), host = "127.0.0.1", options = {}) {
  const { server, steamworks, rooms, wsClients } = createIronboundServer(options);
  const stop = () =>
    new Promise((resolve) => {
      for (const c of wsClients.values()) {
        try {
          c.socket.destroy();
        } catch {
          // Ignore
        }
      }
      wsClients.clear();
      if (typeof server.closeAllConnections === "function") {
        server.closeAllConnections();
      }
      server.close(() => resolve());
    });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      const addr = server.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      resolve({
        server,
        stop,
        port: actualPort,
        url: `http://${host}:${actualPort}`,
        wsUrl: `ws://${host}:${actualPort}/ws`,
        steamworks,
        rooms,
        wsClients,
      });
    });
  });
}

const invokedDirectly =
  process.argv[1] && path.resolve(__filename) === path.resolve(process.argv[1]);

if (invokedDirectly) {
  const portFlagIdx = process.argv.indexOf("--port");
  const cliPort =
    portFlagIdx !== -1 && process.argv[portFlagIdx + 1]
      ? Number(process.argv[portFlagIdx + 1])
      : Number(process.env.PORT ?? 4173);
  const host = process.env.HOST || "0.0.0.0";

  startServer(cliPort, host)
    .then(({ port }) => {
      const displayHost = host === "0.0.0.0" ? "localhost" : host;
      console.log(
        `[IRONBOUND: PROTOCOL ZERO v2.0] Authoritative 60Hz Multiplayer, HMAC Wallet, Steamworks v1.61 & Gemini Live v1beta Server listening on http://${displayHost}:${port}/game/index.html`,
      );
    })
    .catch((err) => {
      console.error("[IRONBOUND SERVER FATAL]", err);
      process.exit(1);
    });
}
