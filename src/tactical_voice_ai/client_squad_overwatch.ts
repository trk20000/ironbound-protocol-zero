/**
 * IRONBOUND: PROTOCOL ZERO — Client Squad Overwatch WebRTC Controller
 *
 * Executes inside IRONBOUND's embedded tactical comms UI layer (CEF / WebRTC bridge to UE5.5).
 * Connects directly to the `v1beta` Live Interactions API over WebRTC using an interaction-scoped
 * ephemeral `auth_token` (`auth_tokens/...`) minted by `server_token_mint.ts`.
 *
 * Key Compliance Guarantees (`gemini-live-api-dev`):
 * - Uses `@google/genai >= 3.11.0` with `apiVersion: "v1beta"` everywhere.
 * - Supports `gemini-live-1` (push-to-talk + `mode: "immediate"` tactical barge-in & `output.interrupted` flush)
 *   and `gemini-live-duplex-1` (opt-in full-duplex Co-op Raid Commander stream with 3-row Rolling Captions).
 * - Handles `interaction.requires_reconnection` seamlessly by preserving `MediaStream` tracks,
 *   calling `session.detach()`, and reconnecting to the same `interactionId`.
 * - Stops and removes video tracks cleanly when tactical HUD sharing is disabled (never muting tracks in-place).
 * - Enforces `< 48 KiB` raw JPEG frame cap on WebRTC DataChannel `input.video.append` events.
 */

import { GoogleGenAI, InteractionWebRTCTransport } from "@google/genai";
import type {
  MintOverwatchSessionRequest,
  MintOverwatchSessionResponse,
  OverwatchCommsMode,
} from "./server_token_mint.js";

/** Maximum raw JPEG byte size (~48 KiB) to stay safely below the 64 KiB WebRTC SCTP DataChannel frame ceiling. */
const MAX_DATACHANNEL_JPEG_BYTES = 48 * 1024;

export interface RollingCaptionRow {
  key: string;
  transcriptId: string;
  source: "user" | "model";
  transcriptionType: "interim" | "final";
  text: string;
  updatedAtMs: number;
}

export interface TacticalToolExecutionResult {
  approved: boolean;
  serverTick: number;
  summary: string;
  telemetryPayload?: Record<string, unknown>;
}

/**
 * Bridge interface implemented by the Unreal Engine 5.5 C++ GameInstance / PlayerController
 * to forward Gemini `function_call` orders to the 60Hz Authoritative Dedicated Server.
 */
export interface UnrealEngineTacticalBridge {
  executeAuthoritativeToolCall(
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<TacticalToolExecutionResult>;
  onRollingCaptionsUpdated(rows: ReadonlyArray<RollingCaptionRow>): void;
  onAudioInterrupted(): void;
  onInteractionStatusChanged(status: string, cumulativeUsage?: unknown): void;
  onCommsError(code: string, message: string): void;
}

export interface SquadOverwatchClientOptions {
  tokenBrokerUrl: string;
  audioElement: HTMLAudioElement;
  ueBridge: UnrealEngineTacticalBridge;
  /** Explicit player opt-in required before opening continuous capture on `gemini-live-duplex-1`. */
  duplexCaptureConsentGranted?: boolean;
  enableTacticalMinimapVideo?: boolean;
  captureMinimapStream?: () => Promise<MediaStreamTrack>;
}

/**
 * Maintains a 3-row Rolling Captions HUD buffer keyed by `transcript_id` + `source`
 * so overlapping full-duplex speech (`gemini-live-duplex-1`) and rapid squad callouts
 * remain legible under combat fire without caption flicker.
 */
export class ThreeRowRollingCaptionsBuffer {
  private readonly rows = new Map<string, RollingCaptionRow>();
  private readonly maxRows = 3;

  public upsert(
    transcriptId: string,
    source: "user" | "model",
    transcriptionType: "interim" | "final",
    deltaOrText: string,
    isDelta: boolean,
  ): ReadonlyArray<RollingCaptionRow> {
    const key = `${transcriptId}:${source}`;
    const existing = this.rows.get(key);
    const nextText =
      existing && isDelta ? `${existing.text}${deltaOrText}` : deltaOrText;

    this.rows.set(key, {
      key,
      transcriptId,
      source,
      transcriptionType,
      text: nextText,
      updatedAtMs: Date.now(),
    });

    if (this.rows.size > this.maxRows) {
      const oldestKey = [...this.rows.entries()].sort(
        (a, b) => a[1].updatedAtMs - b[1].updatedAtMs,
      )[0]?.[0];
      if (oldestKey) {
        this.rows.delete(oldestKey);
      }
    }

    return this.snapshot();
  }

  public clear(): void {
    this.rows.clear();
  }

  public snapshot(): ReadonlyArray<RollingCaptionRow> {
    return [...this.rows.values()].sort((a, b) => a.updatedAtMs - b.updatedAtMs);
  }
}

export class SquadOverwatchWebRTCClient {
  private readonly options: SquadOverwatchClientOptions;
  private readonly captions = new ThreeRowRollingCaptionsBuffer();

  private clientAi: GoogleGenAI | null = null;
  private transport: InteractionWebRTCTransport | null = null;
  private mediaStream: MediaStream | null = null;
  private session: any = null;

  private interactionId: string | null = null;
  private activeMode: OverwatchCommsMode | null = null;
  private activeModel: "gemini-live-1" | "gemini-live-duplex-1" | null = null;
  private isClosing = false;
  private isMuted = false;

  constructor(options: SquadOverwatchClientOptions) {
    this.options = options;
  }

  /**
   * Requests an ephemeral interaction token from the IRONBOUND backend broker, initializes
   * WebRTC audio (with AEC/NS/AGC), and opens the `v1beta` Live Interactions stream.
   */
  public async connectSquadOverwatch(mintRequest: MintOverwatchSessionRequest): Promise<void> {
    if (
      mintRequest.mode === "commander_duplex" &&
      !this.options.duplexCaptureConsentGranted
    ) {
      throw new Error(
        "Explicit player audio/video capture consent is required before activating full-duplex Overwatch (`gemini-live-duplex-1`).",
      );
    }

    this.isClosing = false;

    const brokerRes = await fetch(`${this.options.tokenBrokerUrl}/v1/overwatch/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mintRequest),
    });

    if (!brokerRes.ok) {
      const errText = await brokerRes.text();
      throw new Error(`A.E.G.I.S. token mint failed (HTTP ${brokerRes.status}): ${errText}`);
    }

    const minted = (await brokerRes.json()) as MintOverwatchSessionResponse;
    this.interactionId = minted.interactionId;
    this.activeMode = minted.mode;
    this.activeModel = minted.model;

    // Acquire hardware-processed voice microphone stream (mandatory AEC/NS/AGC for Duplex WebRTC).
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    if (this.options.enableTacticalMinimapVideo && this.options.captureMinimapStream) {
      const videoTrack = await this.options.captureMinimapStream();
      this.mediaStream.addTrack(videoTrack);
    }

    // Authenticate purely with the interaction-scoped ephemeral `auth_token` on `v1beta`.
    this.clientAi = new GoogleGenAI({
      apiKey: minted.authToken,
      apiVersion: "v1beta",
    });

    await this.establishWebRTCSession();
  }

  /**
   * Connects (or reconnects after `interaction.requires_reconnection`) to `this.interactionId`
   * while keeping existing `MediaStream` tracks alive.
   */
  private async establishWebRTCSession(): Promise<void> {
    if (!this.clientAi || !this.interactionId || !this.mediaStream) {
      throw new Error("Cannot establish WebRTC session before initialization.");
    }

    this.transport = new InteractionWebRTCTransport({
      mediaStream: this.mediaStream,
      audioElement: this.options.audioElement,
    });

    this.session = await (this.clientAi.interactions as any).connect(
      this.interactionId,
      {
        transport: this.transport,
        api_version: "v1beta",
      },
      { timeout_ms: 30_000 },
    );

    if (this.isMuted) {
      this.setMicrophoneMuted(true);
    }

    void this.runEventLoop();
  }

  /**
   * Processes incoming `v1beta` Live Interactions events, including seamless maintenance
   * reconnection, `output.interrupted` flushes, rolling transcripts, and authoritative tool calls.
   */
  private async runEventLoop(): Promise<void> {
    const activeSession = this.session;
    if (!activeSession) return;

    try {
      for await (const event of activeSession.receive()) {
        if (this.isClosing) break;

        switch (event.event_type) {
          case "interaction.requires_reconnection": {
            // Keep MediaStream tracks alive, detach current transport, and reconnect to same interaction.id.
            activeSession.detach();
            await this.reconnectWithBackoff();
            return;
          }

          case "output.interrupted": {
            // Emitted on `gemini-live-1` when voice or `mode: "immediate"` barge-in interrupts speech.
            // (`gemini-live-duplex-1` intentionally omits `output.interrupted`; never hard-cut Duplex on client VAD.)
            this.flushClientAudioBuffer();
            this.options.ueBridge.onAudioInterrupted();
            break;
          }

          case "output.transcript.start":
          case "output.transcript.delta":
          case "output.transcript.stop": {
            const transcriptId = String(event.transcript_id ?? "default");
            const source: "user" | "model" = event.source === "user" ? "user" : "model";
            const transcriptionType: "interim" | "final" =
              event.transcription_type === "final" || event.event_type === "output.transcript.stop"
                ? "final"
                : "interim";
            const text = String(event.text ?? event.delta ?? "");
            const isDelta = event.event_type === "output.transcript.delta";

            if (text.length > 0 || event.event_type === "output.transcript.stop") {
              const snapshot = this.captions.upsert(
                transcriptId,
                source,
                transcriptionType,
                text,
                isDelta,
              );
              this.options.ueBridge.onRollingCaptionsUpdated(snapshot);
            }
            break;
          }

          case "function_call": {
            // Execute tool asynchronously (< 15s target) via UE5.5 Dedicated Server RPC and return `function_result`.
            void this.handleTacticalFunctionCall(
              String(event.call_id),
              String(event.name),
              (event.arguments as Record<string, unknown>) ?? {},
            );
            break;
          }

          case "interaction.status_update": {
            // Under low/medium/high thinking, wait for `status === "idle"` to mark full turn completion.
            this.options.ueBridge.onInteractionStatusChanged(
              String(event.status ?? "unknown"),
              event.usage,
            );
            break;
          }

          case "error": {
            const errCode = String(event.error?.code ?? "unknown_live_error");
            const errMsg = String(event.error?.message ?? "Live Interaction stream error");
            this.options.ueBridge.onCommsError(errCode, errMsg);
            break;
          }

          default:
            // Ignore `step.*` echoes, `media.standby` / `media.active`, and lifecycle acks safely.
            break;
        }
      }
    } catch (err) {
      if (!this.isClosing) {
        const msg = err instanceof Error ? err.message : String(err);
        this.options.ueBridge.onCommsError("webrtc_stream_exception", msg);
      }
    }
  }

  private async reconnectWithBackoff(maxAttempts = 3): Promise<void> {
    let delayMs = 400;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (this.isClosing) return;
      try {
        await this.establishWebRTCSession();
        return;
      } catch (err) {
        if (attempt === maxAttempts) {
          const msg = err instanceof Error ? err.message : String(err);
          this.options.ueBridge.onCommsError("reconnection_failed", msg);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        delayMs *= 2;
      }
    }
  }

  /**
   * Dispatches a Gemini `function_call` to the UE5.5 Dedicated Server authority bridge
   * and returns the structured `function_result` wire event.
   */
  private async handleTacticalFunctionCall(
    callId: string,
    name: string,
    args: Record<string, unknown>,
  ): Promise<void> {
    if (!this.session) return;
    try {
      const outcome = await this.options.ueBridge.executeAuthoritativeToolCall(name, args);
      await this.session.send({
        event_type: "function_result",
        call_id: callId,
        name,
        is_error: !outcome.approved,
        result: outcome,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Dedicated server RPC timeout";
      await this.session.send({
        event_type: "function_result",
        call_id: callId,
        name,
        is_error: true,
        result: { error: errorMessage },
      });
    }
  }

  /**
   * Triggers immediate text/tactical macro barge-in (`mode: "immediate"`) on `gemini-live-1`,
   * interrupting active model speech immediately (e.g., sudden Iron Swarm breach alert or quick-ping macro).
   * Guarded: `gemini-live-duplex-1` does not support mid-session discrete `input` turns.
   */
  public async sendImmediateTacticalBargeIn(urgentAlertText: string): Promise<void> {
    if (!this.session) {
      throw new Error("No active Overwatch session.");
    }
    if (this.activeModel === "gemini-live-duplex-1") {
      throw new Error(
        "Discrete mid-session `input` turns (`mode: 'immediate'`) are supported on `gemini-live-1` only, not `gemini-live-duplex-1`.",
      );
    }

    await this.session.send({
      event_type: "input",
      content: [{ type: "text", text: urgentAlertText }],
      mode: "immediate",
    });
  }

  /**
   * Sends a non-interrupting queued tactical telemetry note (`mode: "queue"`) on `gemini-live-1`
   * that waits for active A.E.G.I.S. speech to finish before responding.
   */
  public async sendQueuedTacticalTelemetry(telemetryNote: string): Promise<void> {
    if (!this.session || this.activeModel === "gemini-live-duplex-1") {
      return;
    }
    await this.session.send({
      event_type: "input",
      content: [{ type: "text", text: telemetryNote }],
      mode: "queue",
    });
  }

  /**
   * Pushes an on-demand tactical minimap / Mech visor snapshot (`<= 1 FPS`, `< 48 KiB` raw JPEG)
   * over the WebRTC `"events"` DataChannel.
   */
  public async sendTacticalHudSnapshotJpeg(jpegBytes: Uint8Array): Promise<void> {
    if (!this.session) return;
    if (jpegBytes.byteLength > MAX_DATACHANNEL_JPEG_BYTES) {
      throw new Error(
        `HUD snapshot (${jpegBytes.byteLength} bytes) exceeds 48 KiB WebRTC DataChannel limit.`,
      );
    }

    let binary = "";
    for (let i = 0; i < jpegBytes.byteLength; i++) {
      binary += String.fromCharCode(jpegBytes[i]!);
    }
    const base64Jpeg = btoa(binary);

    await this.session.send({
      event_type: "input.video.append",
      data: base64Jpeg,
      mime_type: "image/jpeg",
    });
  }

  /**
   * Soft-mutes or unmutes the squad operator's microphone via `InteractionWebRTCTransport`.
   */
  public setMicrophoneMuted(muted: boolean): void {
    this.isMuted = muted;
    const anyTransport = this.session?.transport ?? this.transport;
    if (anyTransport && typeof anyTransport.setAudioEnabled === "function") {
      anyTransport.setAudioEnabled(!muted);
    }
  }

  /**
   * Stops tactical minimap video streaming cleanly.
   * CRITICAL (`gemini-live-duplex-1` billing rule): Always call `track.stop()` and `removeTrack(track)`
   * rather than disabling or soft-muting a live video track in place, which would continue transmitting
   * 1 FPS black frames and keep audio+video per-second billing active.
   */
  public disableTacticalVideoFeed(): void {
    if (!this.mediaStream) return;
    for (const track of this.mediaStream.getVideoTracks()) {
      track.stop();
      this.mediaStream.removeTrack(track);
    }
  }

  private flushClientAudioBuffer(): void {
    const el = this.options.audioElement;
    if (!el.paused && this.activeModel === "gemini-live-1") {
      // Reset buffered playback queue on `gemini-live-1` interruption while preserving WebRTC srcObject attachment.
      const attachedStream = el.srcObject;
      if (attachedStream) {
        el.srcObject = null;
        el.srcObject = attachedStream;
        void el.play().catch(() => undefined);
      }
    }
  }

  /**
   * Gracefully completes the `v1beta` Live Interaction upon match extraction or squad leave,
   * stopping all hardware media tracks so no background capture or idle billing continues.
   */
  public async disconnectSquadOverwatch(): Promise<void> {
    this.isClosing = true;
    try {
      if (this.session && typeof this.session.complete === "function") {
        await this.session.complete();
      }
    } catch {
      // Best-effort completion if transport already closed.
    } finally {
      if (this.mediaStream) {
        for (const track of this.mediaStream.getTracks()) {
          track.stop();
        }
      }
      this.captions.clear();
      this.session = null;
      this.transport = null;
      this.mediaStream = null;
      this.interactionId = null;
      this.activeMode = null;
      this.activeModel = null;
    }
  }
}
