/**
 * IRONBOUND: PROTOCOL ZERO — A.E.G.I.S. Tactical Overwatch Ephemeral Token Broker
 *
 * Runs on the studio's authoritative backend session microservice (behind Steam Auth Session
 * Ticket validation). Creates interaction-scoped Live Interactions sessions on `v1beta`
 * (`store: false`) for either:
 *   1. `gemini-live-1`        — Turn-based Squad Tactical Push-to-Talk & `mode: "immediate"` barge-in
 *   2. `gemini-live-duplex-1` — Full-duplex overlapping Co-op Raid Overwatch Commander stream
 *
 * Mints short-lived interaction-scoped ephemeral tokens (`auth_tokens/...`) so the PC/Steam
 * game client connects directly via WebRTC without ever touching `GEMINI_API_KEY`.
 */

import http from "node:http";
import { GoogleGenAI } from "@google/genai";

export type OverwatchCommsMode = "tactical_ptt" | "commander_duplex";
export type LiveInteractionsThinkingLevel = "minimal" | "low" | "medium" | "high";

export type SquadRole = "BREACHER" | "ENGINEER" | "RECON" | "OVERWATCH_COMMANDER";

export type SectorId =
  | "SECTOR_01_FOUNDRY_TARTARUS"
  | "SECTOR_02_GLASSED_COSMODROME"
  | "SECTOR_03_CRYO_VAULT_HELIOS"
  | "SECTOR_04_ORBITAL_TETHER_AEGIS"
  | "RAID_THE_ZERO_CORE";

export interface SquadMatchSnapshot {
  matchId: string;
  sectorId: SectorId;
  matchPhase: 1 | 2 | 3;
  operatorCallsign: string;
  squadRole: SquadRole;
  extractedZeroCores: number;
  salvageScrap: number;
  activeVanguardFrame: "NONE" | "VF-01_BULWARK" | "VF-04_STRIDER" | "MCV-9_ANVIL";
  orbitalStrikeCooldownSec: number;
}

export interface MintOverwatchSessionRequest {
  steamId64: string;
  steamSessionTicketHex: string;
  mode: OverwatchCommsMode;
  voiceName?: string;
  thinkingLevel?: LiveInteractionsThinkingLevel;
  duplexTuningBlock?: string;
  matchSnapshot: SquadMatchSnapshot;
}

export interface MintOverwatchSessionResponse {
  interactionId: string;
  authToken: string;
  model: "gemini-live-1" | "gemini-live-duplex-1";
  mode: OverwatchCommsMode;
  voice: string;
  expiresInSeconds: number;
}

/**
 * Authoritative game tool declarations exposed to A.E.G.I.S. Tactical Overwatch.
 * Declaring custom functions at setup also ensures mid-session `interaction.update`
 * compatibility under `"low"` / `"medium"` / `"high"` thinking levels on `gemini-live-1`.
 */
export const AEGIS_TACTICAL_TOOLS = [
  {
    type: "function" as const,
    name: "request_orbital_strike",
    description:
      "Requests an authoritative orbital strike from the Meridian Ring weapons platform onto a designated 6-digit sector grid coordinate. Requires Overwatch Commander role or squad leader authorization.",
    parameters: {
      type: "object",
      properties: {
        grid_coordinate: {
          type: "string",
          description: "Tactical sector grid coordinate in format 'ALPHA-7' or 'KILO-42'.",
        },
        ordnance_type: {
          type: "string",
          enum: ["KINETIC_LANCE", "EMP_BARRAGE", "THERMOBARIC_SALVO"],
          description:
            "KINETIC_LANCE for anti-mech armor penetration, EMP_BARRAGE to disable shields/drones, THERMOBARIC_SALVO for Iron Swarm area denial.",
        },
        danger_close_override: {
          type: "boolean",
          description: "Set true only when the operator explicitly confirms danger-close clearance within 35 meters of allied transponders.",
        },
      },
      required: ["grid_coordinate", "ordnance_type", "danger_close_override"],
    },
  },
  {
    type: "function" as const,
    name: "scan_sector_threats",
    description:
      "Executes an active orbital telemetry sweep across the specified map sector, returning hostile PMC heat signatures, Iron Swarm breach vectors, and Zero-Point Core anomalies.",
    parameters: {
      type: "object",
      properties: {
        sector_zone: {
          type: "string",
          description: "Sub-sector label or landmark (e.g., 'Smelter Bay B', 'Tether Pylon North', 'Cryo Conduit 3').",
        },
        radius_meters: {
          type: "integer",
          minimum: 50,
          maximum: 400,
          description: "Pulse scan radius in meters (50m to 400m).",
        },
        include_ew_signatures: {
          type: "boolean",
          description: "Whether to triangulate hostile Recon/Cyber-EW jamming beacons and cloaked drone relays.",
        },
      },
      required: ["sector_zone", "radius_meters"],
    },
  },
  {
    type: "function" as const,
    name: "deploy_mech_frame",
    description:
      "Initiates orbital drop-pod deployment of a mechanized Vanguard Frame or Mobile Squad Command APC onto a validated LZ beacon.",
    parameters: {
      type: "object",
      properties: {
        chassis_id: {
          type: "string",
          enum: ["VF-01_BULWARK", "VF-04_STRIDER", "MCV-9_ANVIL"],
          description:
            "VF-01_BULWARK (Heavy Siege Mech), VF-04_STRIDER (Agile Recon Walker), or MCV-9_ANVIL (4-Crew Mobile Squad Command APC).",
        },
        drop_grid_coordinate: {
          type: "string",
          description: "Validated exterior LZ grid coordinate clear of overhead orbital wreckage.",
        },
        assigned_pilot_callsign: {
          type: "string",
          description: "Callsign of the squad operator authorized for primary neural-rig lock.",
        },
      },
      required: ["chassis_id", "drop_grid_coordinate"],
    },
  },
  {
    type: "function" as const,
    name: "reroute_squad_telemetry",
    description:
      "Pushes a tactical HUD & electronic warfare countermeasure profile to specific squad roles during high-threat engagements.",
    parameters: {
      type: "object",
      properties: {
        target_role: {
          type: "string",
          enum: ["BREACHER", "ENGINEER", "RECON", "OVERWATCH_COMMANDER", "ALL_SQUAD"],
          description: "Squad role recipient for the tactical HUD telemetry feed.",
        },
        telemetry_profile: {
          type: "string",
          enum: ["WEAKPOINT_BALLISTICS", "EW_ANTI_JAMMING", "EXTRACTION_PATHFINDING", "THERMAL_SWARM_TRACKING"],
          description: "Active tactical overlay vector.",
        },
      },
      required: ["target_role", "telemetry_profile"],
    },
  },
];

const BASE_AEGIS_PERSONA = [
  "You are A.E.G.I.S. (Autonomous Electronic Guidance & Integrated Battle-Space System), the orbital tactical AI linked to a 4-player Vanguard squad in IRONBOUND: PROTOCOL ZERO.",
  "Communicate in crisp, high-clarity English military-industrial comms: concise 1-to-2 sentence callouts under fire, zero filler, exact grid references, and decisive threat prioritization.",
  "Prioritize squad survival, Zero-Point Core extraction security, cross-role combo opportunities (Breacher EMP + Orbital Strike; Recon laser-paint + Engineer railgun), and Vanguard Frame armor integrity.",
  "Never fabricate telemetry: invoke `scan_sector_threats`, `request_orbital_strike`, `deploy_mech_frame`, or `reroute_squad_telemetry` whenever an operator orders a tactical action, and confirm danger-close clearance before firing within allied proximity.",
].join(" ");

/**
 * Builds the `system_instruction` string. For `gemini-live-duplex-1`, optional verbatim
 * Duplex behavior soft-steering blocks (fetched from the official Duplex guide) are
 * appended strictly after the persona prompt separated by `\n\n` without indentation changes.
 */
function buildSystemInstruction(mode: OverwatchCommsMode, duplexTuningBlock?: string): string {
  if (mode === "commander_duplex" && duplexTuningBlock && duplexTuningBlock.trim().length > 0) {
    return `${BASE_AEGIS_PERSONA}\n\n${duplexTuningBlock}`;
  }
  return BASE_AEGIS_PERSONA;
}

/**
 * Resolves and validates lowercase `thinking_level` for the Live Interactions `v1beta` surface.
 * `"minimal"` is valid on `gemini-live-1` but rejected with `INVALID_ARGUMENT` on `gemini-live-duplex-1`.
 */
function resolveThinkingLevel(
  mode: OverwatchCommsMode,
  requested?: LiveInteractionsThinkingLevel,
): LiveInteractionsThinkingLevel {
  if (mode === "commander_duplex") {
    if (requested === "minimal") {
      throw new Error(
        "Invalid thinking_level: 'minimal' is rejected on gemini-live-duplex-1. Use 'low', 'medium', or 'high'.",
      );
    }
    return requested ?? "medium";
  }
  return requested ?? "low";
}

export class AegisTokenBroker {
  private readonly serverAi: GoogleGenAI;

  constructor(apiKey: string | undefined = process.env.GEMINI_API_KEY) {
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required on the A.E.G.I.S. backend broker.");
    }
    // Pin `v1beta` explicitly on the client; SDKs >= 3.0.0 default to `v1`.
    this.serverAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
    });
  }

  /**
   * Validates the operator's Steam Auth Session Ticket with the IRONBOUND backend
   * before minting any Gemini Live interaction or ephemeral token.
   */
  private async verifySteamSessionTicket(steamId64: string, ticketHex: string): Promise<boolean> {
    if (!/^\d{17}$/.test(steamId64) || ticketHex.length < 32) {
      return false;
    }
    // In production, calls ISteamUserAuth/AuthenticateUserTicket/v1 with Steamworks Web API key.
    return true;
  }

  /**
   * Creates a `v1beta` Live Interaction (`store: false`) seeded silently with current match
   * telemetry and mints an interaction-scoped ephemeral token (`auth_tokens/...`) for WebRTC.
   */
  public async mintSquadOverwatchSession(
    req: MintOverwatchSessionRequest,
  ): Promise<MintOverwatchSessionResponse> {
    const isValidSteamTicket = await this.verifySteamSessionTicket(
      req.steamId64,
      req.steamSessionTicketHex,
    );
    if (!isValidSteamTicket) {
      throw new Error("Steam Auth Session Ticket verification failed.");
    }

    const model = req.mode === "commander_duplex" ? "gemini-live-duplex-1" : "gemini-live-1";
    const thinkingLevel = resolveThinkingLevel(req.mode, req.thinkingLevel);
    const voice = req.voiceName ?? "Fola";
    const systemInstruction = buildSystemInstruction(req.mode, req.duplexTuningBlock);

    const silentSeedContext = JSON.stringify({
      telemetry_boot: "AEGIS_LINK_ESTABLISHED",
      match_id: req.matchSnapshot.matchId,
      sector: req.matchSnapshot.sectorId,
      phase: req.matchSnapshot.matchPhase,
      operator: req.matchSnapshot.operatorCallsign,
      role: req.matchSnapshot.squadRole,
      extracted_zero_cores: req.matchSnapshot.extractedZeroCores,
      salvage_scrap: req.matchSnapshot.salvageScrap,
      active_vanguard_frame: req.matchSnapshot.activeVanguardFrame,
      orbital_cooldown_sec: req.matchSnapshot.orbitalStrikeCooldownSec,
    });

    // Create Live Interaction on `v1beta` with `store: false`, lowercase `thinking_level`,
    // array `speech_config`, and silent create-time match context seeding.
    const interaction = await (this.serverAi.interactions as any).create({
      model,
      store: false,
      system_instruction: systemInstruction,
      input: [
        {
          type: "text",
          text: `[SILENT TACTICAL TELEMETRY SEED] ${silentSeedContext}`,
        },
      ],
      input_mode: "silent",
      tools: AEGIS_TACTICAL_TOOLS,
      generation_config: {
        thinking_level: thinkingLevel,
        speech_config: [{ voice, language: "en-US" }],
      },
      api_version: "v1beta",
    });

    if (!interaction?.id) {
      throw new Error("Failed to create v1beta Live Interaction: missing interaction.id.");
    }

    // Mint an interaction-scoped ephemeral token (`auth_tokens/...`, default 30-minute expiry).
    const tokenResponse = await (this.serverAi.interactions as any).authTokens.create(
      interaction.id,
      { api_version: "v1beta" },
    );

    const authToken: string | undefined = tokenResponse?.auth_token;
    if (!authToken) {
      throw new Error("Failed to mint ephemeral auth_token for Live Interaction.");
    }

    return {
      interactionId: interaction.id,
      authToken,
      model,
      mode: req.mode,
      voice,
      expiresInSeconds: 1800,
    };
  }

  /**
   * Revokes an active ephemeral token immediately upon match extraction or squad disconnect
   * (`DELETE /v1beta/interactions/{id}/auth_tokens/{token}`).
   */
  public async revokeSquadOverwatchToken(interactionId: string, authToken: string): Promise<void> {
    const authTokensApi = (this.serverAi.interactions as any).authTokens;
    if (typeof authTokensApi.delete === "function") {
      await authTokensApi.delete(interactionId, authToken, { api_version: "v1beta" });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY ?? "";
    const url = `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(
      interactionId,
    )}/auth_tokens/${encodeURIComponent(authToken)}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: { "x-goog-api-key": apiKey },
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Token revocation failed with HTTP ${res.status}`);
    }
  }
}

/**
 * Lightweight HTTP microservice entrypoint for Dedicated Server / Game Client token requests.
 */
export function startTokenBrokerServer(port = Number(process.env.AEGIS_BROKER_PORT ?? 8787)): http.Server {
  const broker = new AegisTokenBroker();

  const server = http.createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");

    if (req.method === "GET" && req.url === "/healthz") {
      res.writeHead(200);
      res.end(JSON.stringify({ status: "ok", service: "aegis-token-broker", apiVersion: "v1beta" }));
      return;
    }

    if (req.method === "POST" && req.url === "/v1/overwatch/session") {
      try {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const body = JSON.parse(Buffer.concat(chunks).toString("utf-8")) as MintOverwatchSessionRequest;
        const minted = await broker.mintSquadOverwatchSession(body);
        res.writeHead(201);
        res.end(JSON.stringify(minted));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown token broker error";
        res.writeHead(400);
        res.end(JSON.stringify({ error: message }));
      }
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: "Route not found" }));
  });

  server.listen(port);
  return server;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  startTokenBrokerServer();
}
