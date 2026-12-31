/**
 * IRONBOUND: PROTOCOL ZERO (v2.0) — Electron Native Desktop & Steam Deck Shell
 *
 * Boots the authoritative local 60Hz Node.js server (`../server/index.mjs`) on an ephemeral
 * loopback port, launches a borderless/fullscreen hardware-accelerated BrowserWindow
 * (`1920x1080` on PC or `1280x800` fullscreen on Steam Deck), and tears down the server
 * cleanly upon exit so Steam tracks playtime accurately with zero orphan processes.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, screen, shell } from "electron";
import { startServer } from "../server/index.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let serverHandle = null;
let isShuttingDown = false;

function detectSteamDeck() {
  if (process.env.SteamDeck === "1" || process.env.STEAM_DECK === "1") {
    return true;
  }
  const primary = screen.getPrimaryDisplay();
  return (
    process.platform === "linux" &&
    primary.size.width === 1280 &&
    primary.size.height === 800
  );
}

async function createGameWindow() {
  const isDeck = detectSteamDeck();
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: workW, height: workH } = primaryDisplay.workAreaSize;

  const targetWidth = isDeck ? 1280 : Math.min(1920, workW);
  const targetHeight = isDeck ? 800 : Math.min(1080, workH);

  serverHandle = await startServer(0, "127.0.0.1");

  mainWindow = new BrowserWindow({
    title: "IRONBOUND: PROTOCOL ZERO",
    width: targetWidth,
    height: targetHeight,
    minWidth: 1024,
    minHeight: 640,
    fullscreen: isDeck,
    autoHideMenuBar: true,
    backgroundColor: "#0B0E14",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  if (typeof mainWindow.removeMenu === "function") {
    mainWindow.removeMenu();
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.once("ready-to-show", () => {
    if (!mainWindow) return;
    mainWindow.show();
    if (!isDeck && workW >= 1920 && workH >= 1080) {
      mainWindow.maximize();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await mainWindow.loadURL(`${serverHandle.url}/game/index.html`);
}

async function shutdownServer() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  if (serverHandle && typeof serverHandle.stop === "function") {
    try {
      await serverHandle.stop();
    } catch {
      // Best-effort clean shutdown
    }
    serverHandle = null;
  }
}

app.whenReady().then(async () => {
  try {
    await createGameWindow();
  } catch (err) {
    console.error("[IRONBOUND DESKTOP FATAL]", err);
    await shutdownServer();
    app.quit();
  }
});

app.on("window-all-closed", async () => {
  await shutdownServer();
  app.quit();
});

app.on("before-quit", async () => {
  await shutdownServer();
});
