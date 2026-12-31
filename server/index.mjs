/**
 * IRONBOUND: PROTOCOL ZERO — Unified 60Hz Multiplayer, Gemini Live v1beta A.E.G.I.S. & Steamworks Server
 *
 * Zero-install-required Node.js (>=20) ESM production server:
 *  - Static asset host (`http://localhost:4173`) for `/game/*`, `/assets/*`, `/showcase/*`, `/docs/*`, `/production/*`
 *  - REST APIs:
 *      GET  /api/health
 *      GET  /api/profile
 *      POST /api/profile
 *      POST /api/aegis/session   (Gemini Live `v1beta` ephemeral `authTokens.create` or clean `local_tactical_fallback`)
 *      POST /api/aegis/command   (Natural-language tactical voice/text -> structured A.E.G.I.S. tool calls & captions)
 *      GET  /api/steamworks/status
 *      GET  /api/steamworks/achievements
 *      POST /api/steamworks/achievements/unlock
 *      POST /api/steamworks/presence
 *  - Native RFC-6455 WebSocket 60Hz Co-op & 4-Squad Room Hub (`ws://localhost:4173/ws`)
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  STEAM_APP_CONFIG,
  STEAM_ACHIEVEMENTS,
  SteamworksBridge,
} from "./steamworks_bridge.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(__dirname, "data");
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");

const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const TICK_RATE = 60;
const TICK_INTERVAL_MS = 1000 / TICK_RATE;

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
    selectedRole: "COMMANDER",
    equippedAttachments: {},
    equippedFrame: "BULWARK",
    unlockedHangarModules: {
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
    claimedWarbondNodes: [],
    ownedStoreCosmetics: [],
    rankedSR: 1000,
    regimentContribution: 0,
    matchHistory: [],
    achievements: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadProfilesStore() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(PROFILES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PROFILES_FILE, "utf-8"));
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // Recover cleanly with empty store if corrupted
  }
  return {};
}

function saveProfilesStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(store, null, 2), "utf-8");
}

/**
 * Converts pixel or normalized world coordinates to a military sector grid code (e.g., `CHARLIE-4`).
 */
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

  // Extract explicit grid coordinate if spoken (e.g. "Alpha-7", "Kilo 4", "Charlie-2")
  const gridMatch = transcript.match(
    /\b(alpha|bravo|charlie|delta|echo|foxtrot|golf|hotel|kilo|mike| sierra|victor|zulu)[-\s]?(\d{1,2})\b/i,
  );
  const explicitGrid = gridMatch
    ? `${gridMatch[1].toUpperCase()}-${gridMatch[2]}`
    : context.grid || coordsToSectorGrid(context.targetX ?? context.x ?? 1200, context.targetY ?? context.y ?? 1200);

  const callId = `aegis_call_${crypto.randomBytes(4).toString("hex")}`;
  const transcriptId = `trn_${crypto.randomBytes(4).toString("hex")}`;

  // 1. Check Vanguard Frame deployment intent
  const mentionsMechDeploy =
    /\b(deploy|drop|call\s*in|summon|launch|send)\b/.test(lower) &&
    /\b(mech|frame|vanguard|bulwark|strider|anvil|apc|goliath|crawler|walker|drone)\b/.test(lower);
  const explicitFrameOnly = /\b(bulwark|strider|anvil\s*apc|goliath\s*crawler)\b/.test(lower) && !/\b(strike|lance|orbital|scan)\b/.test(lower);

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

  // 2. Check Orbital Strike intent
  const mentionsOrbitalStrike =
    /\b(orbital|strike|lance|kinetic|rod|bombard|salvo|thermobaric|hammer|nuke|barrage|fire\s*on|destroy|obliterate)\b/.test(
      lower,
    ) || /\b(drop|hit)\b.*\b(titan|boss|archon|valkyrie|wendigo|target|painted)\b/.test(lower);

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
    const paintedBonus = /\b(paint|painted|titan|boss|archon)\b/.test(lower);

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

  // 3. Check Squad Telemetry / Shield / Buff Reroute intent
  const mentionsReroute =
    /\b(reroute|telemetry|shield|shields|buff|boost|overcharge|coolant|anti[-\s]?jam|jamming|countermeasure|weak\s*point|ballistic|extract|path)\b/.test(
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
    } else if (/\b(extract|evac|dropship|escape|path|collapse)\b/.test(lower)) {
      profile = "EXTRACTION_PATHFINDING";
      profileLabel = "Phase-3 Extraction Corridor Vector";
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

  // 4. Default / Threat Scan & LIDAR Sweep (`scan_sector_threats`)
  const sectorZone = context.sectorName || context.sector || `Sector Grid ${explicitGrid}`;
  const radiusMeters = /\b(wide|full|deep|max)\b/.test(lower) ? 350 : 220;
  const args = {
    sector_zone: sectorZone,
    radius_meters: radiusMeters,
    include_ew_signatures: true,
  };
  const caption = `A.E.G.I.S. // Pulsing ${radiusMeters}m orbital LIDAR sweep across ${sectorZone} — marking hostile signatures, ZPC vaults, and T-Watt relays on squad HUD.`;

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
      break; // Wait for remaining bytes in next TCP segment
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
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(body);
}

/**
 * Creates the Ironbound HTTP + 60Hz WebSocket Multiplayer Server instance.
 */
export function createIronboundServer(options = {}) {
  const startedAtMs = Date.now();
  const steamworks = new SteamworksBridge({ dataDir: options.dataDir || DATA_DIR });
  let serverTick = 0;

  /** @type {Map<string, { id: string, socket: import('node:net').Socket, roomId: string | null, operatorName: string, roleId: string, team: number }>} */
  const wsClients = new Map();

  /** @type {Map<string, { id: string, stageId: string, tick: number, dirty: boolean, clients: Set<string>, players: Map<string, any>, mechs: any[], pendingEvents: any[] }>} */
  const rooms = new Map();

  function getOrCreateRoom(roomId = "meridian-alpha", stageId = "tartarus") {
    let room = rooms.get(roomId);
    if (!room) {
      room = {
        id: roomId,
        stageId,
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

  // 60Hz Authoritative Multiplayer Room Relay Ticker
  const tickTimer = setInterval(() => {
    serverTick++;
    for (const room of rooms.values()) {
      room.tick = serverTick;
      if (!room.dirty && room.pendingEvents.length === 0) continue;

      const snapshot = {
        type: "room_state",
        roomId: room.id,
        stageId: room.stageId,
        tick: room.tick,
        players: [...room.players.values()],
        mechs: room.mechs,
        events: room.pendingEvents.splice(0, room.pendingEvents.length),
        serverTime: Date.now(),
      };
      room.dirty = false;
      broadcastToRoom(room, snapshot);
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
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        });
        res.end();
        return;
      }

      const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      const pathname = decodeURIComponent(parsedUrl.pathname);

      // ======================================================================
      // REST API ROUTES
      // ======================================================================
      if (pathname === "/api/health" && req.method === "GET") {
        const vdfSummary = steamworks.loadInputManifestSummary();
        sendJson(res, 200, {
          ok: true,
          game: "IRONBOUND: PROTOCOL ZERO",
          version: "1.0.0",
          tickRate: TICK_RATE,
          serverTick,
          geminiLiveReady: Boolean(process.env.GEMINI_API_KEY),
          geminiApiVersion: "v1beta",
          steamworksReady: true,
          steamInputActionSets: vdfSummary.actionSets,
          activeRooms: rooms.size,
          connectedClients: wsClients.size,
          uptimeSec: Number(((Date.now() - startedAtMs) / 1000).toFixed(2)),
        });
        return;
      }

      if (pathname === "/api/profile" && req.method === "GET") {
        const operatorId =
          parsedUrl.searchParams.get("operatorId") ||
          parsedUrl.searchParams.get("profileId") ||
          "default_operator";
        const store = loadProfilesStore();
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

        const store = loadProfilesStore();
        const existing = store[operatorId] || createDefaultProfile(operatorId);
        const merged = {
          ...existing,
          ...incomingProfile,
          operatorId,
          currencies: {
            ...existing.currencies,
            ...(incomingProfile.currencies || {}),
          },
          roleLevels: {
            ...existing.roleLevels,
            ...(incomingProfile.roleLevels || {}),
          },
          updatedAt: new Date().toISOString(),
        };

        // Enforce 350 AC/week earnable orbital bunker goodwill cap on persisted profiles
        if (typeof merged.weeklyEarnedAC === "number" && merged.weeklyEarnedAC > 350) {
          merged.weeklyEarnedAC = 350;
        }

        store[operatorId] = merged;
        saveProfilesStore(store);

        const newlyUnlocked = steamworks.evaluateProfileAchievements(operatorId, merged);
        sendJson(res, 200, {
          ok: true,
          operatorId,
          savedAt: merged.updatedAt,
          profile: merged,
          newlyUnlockedAchievements: newlyUnlocked,
        });
        return;
      }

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

        // Validate lowercase `thinking_level` on Live Interactions (`minimal` is rejected on Duplex 1)
        let thinkingLevel = body.thinkingLevel || (requestedMode === "commander_duplex" ? "medium" : "low");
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

      if (pathname === "/api/steamworks/status" && req.method === "GET") {
        const operatorId = parsedUrl.searchParams.get("operatorId") || "default_operator";
        sendJson(res, 200, {
          ok: true,
          config: STEAM_APP_CONFIG,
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
      // STATIC FILE ROUTES (`/`, `/game/*`, `/assets/*`, `/showcase/*`, `/docs/*`)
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
      operatorName: parsedUrl.searchParams.get("name") || `VANGUARD-${clientId.slice(-3).toUpperCase()}`,
      roleId: parsedUrl.searchParams.get("role") || "COMMANDER",
      team: 0,
    };
    wsClients.set(clientId, client);

    wsSend(client, {
      type: "welcome",
      clientId,
      game: "IRONBOUND: PROTOCOL ZERO",
      tickRate: TICK_RATE,
      serverTick,
      serverTime: Date.now(),
    });

    // Auto-join room if `?room=...` query param was supplied on the WebSocket URL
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
          // Close frame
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
          // Ping -> Pong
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

  function handleClientWsMessage(client, msg) {
    if (!msg || typeof msg !== "object") return;
    const type = String(msg.type || "");

    if (type === "ping") {
      wsSend(client, { type: "pong", clientId: client.id, tick: serverTick, serverTime: Date.now() });
      return;
    }

    if (type === "join" || type === "join_room") {
      removeClientFromRoom(client);
      const roomId = String(msg.roomId || msg.room || "meridian-alpha");
      const stageId = String(msg.stageId || msg.stage || "tartarus");
      const room = getOrCreateRoom(roomId, stageId);

      if (room.clients.size >= 16) {
        wsSend(client, { type: "error", message: "Contested sector room full (16/16 operators)." });
        return;
      }

      client.roomId = room.id;
      client.operatorName = String(msg.operatorName || msg.name || client.operatorName);
      client.roleId = String(msg.roleId || msg.role || client.roleId);
      client.team = Number(msg.team ?? Math.floor(room.clients.size / 4));

      const playerRecord = {
        clientId: client.id,
        operatorName: client.operatorName,
        roleId: client.roleId,
        team: client.team,
        x: Number(msg.x ?? 400),
        y: Number(msg.y ?? 400),
        angle: Number(msg.angle ?? 0),
        hp: Number(msg.hp ?? 100),
        heat: Number(msg.heat ?? 0),
        inMechId: msg.inMechId || null,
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

    // Ensure client is in a room for tactical gameplay packets
    const room = client.roomId
      ? rooms.get(client.roomId)
      : getOrCreateRoom("meridian-alpha", "tartarus");
    if (!client.roomId) {
      client.roomId = room.id;
      room.clients.add(client.id);
    }

    if (type === "state" || type === "player_state" || type === "sync") {
      const existing = room.players.get(client.id) || {
        clientId: client.id,
        operatorName: client.operatorName,
        roleId: client.roleId,
        team: client.team,
      };
      const payload = msg.state && typeof msg.state === "object" ? msg.state : msg;
      const updated = {
        ...existing,
        x: Number(payload.x ?? existing.x ?? 400),
        y: Number(payload.y ?? existing.y ?? 400),
        angle: Number(payload.angle ?? existing.angle ?? 0),
        hp: Number(payload.hp ?? existing.hp ?? 100),
        heat: Number(payload.heat ?? existing.heat ?? 0),
        roleId: String(payload.roleId ?? existing.roleId ?? "COMMANDER"),
        inMechId: payload.inMechId ?? existing.inMechId ?? null,
        firing: Boolean(payload.firing),
        updatedAtTick: serverTick,
      };
      room.players.set(client.id, updated);
      room.dirty = true;
      return;
    }

    if (type === "mech_deploy" || type === "deploy_mech") {
      const mechEntry = {
        mechId: msg.mechId || `mech_${crypto.randomBytes(3).toString("hex")}`,
        ownerId: client.id,
        team: client.team,
        frameType: msg.frameType || msg.chassisId || "BULWARK",
        x: Number(msg.x ?? 600),
        y: Number(msg.y ?? 600),
        deployedAtTick: serverTick,
      };
      room.mechs.push(mechEntry);
      room.pendingEvents.push({ type: "mech_deploy", ...mechEntry });
      room.dirty = true;
      return;
    }

    if (
      type === "tactical_ping" ||
      type === "ping_target" ||
      type === "world_event" ||
      type === "orbital_strike" ||
      type === "aegis_broadcast"
    ) {
      const evt = {
        ...msg,
        type,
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
export function startServer(port = Number(process.env.PORT ?? 4173), host = "127.0.0.1") {
  const { server, steamworks, rooms, wsClients } = createIronboundServer();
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

// Direct CLI execution check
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
        `[IRONBOUND: PROTOCOL ZERO] 60Hz Multiplayer, Steamworks v1.61 & Gemini Live v1beta Server listening on http://${displayHost}:${port}/game/index.html`,
      );
    })
    .catch((err) => {
      console.error("[IRONBOUND SERVER FATAL]", err);
      process.exit(1);
    });
}
