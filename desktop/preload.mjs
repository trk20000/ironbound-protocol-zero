/**
 * IRONBOUND: PROTOCOL ZERO — Minimal Secure Electron Preload Bridge
 *
 * Runs with `contextIsolation: true` and exposes read-only desktop environment telemetry
 * onto `window.ironboundDesktop` without leaking Node.js primitives into the game client.
 */

import { contextBridge } from "electron";

contextBridge.exposeInMainWorld(
  "ironboundDesktop",
  Object.freeze({
    isElectron: true,
    platform: process.platform,
    isSteamDeck: process.env.SteamDeck === "1" || process.env.STEAM_DECK === "1",
  }),
);
