# IRONBOUND: PROTOCOL ZERO — Steamworks & SteamPipe Upload Guide

This runbook takes **IRONBOUND: PROTOCOL ZERO (`v2.0.0`)** from your local workspace (`d:\Game`) to a live, downloadable Steam build on Windows 64-bit (and Steam Deck via Proton / native Linux).

---

## Step 1 — Steamworks Partner Account & `$100` Steam Direct AppID

1. Sign in to [Steamworks Partner](https://partner.steamgames.com/) and complete company/tax/bank verification.
2. Pay the **$100 USD Steam Direct Fee** to mint your official **Steam AppID** (replace `<YOUR_STEAM_APP_ID>` in all scripts below).
3. Inside **App Admin → SteamPipe → Depots**:
   - Create a **Windows 64-bit Depot** (Valve defaults this to `AppID + 1`, e.g., `3140901`). Record this as your `DEPOT_ID`.
   - Under **Packages**, attach the new Depot to your **Developer Comp** and **Store Release** packages.
4. Inside **App Admin → Installation → General Installation → Launch Options**:
   - **Executable:** `IronboundProtocolZero.exe`
   - **Operating System:** `Windows`
   - **CPU Architecture:** `64-bit only`
   - **Launch Type:** `Launch Default (Option 1)`
5. *(Recommended)* Create a dedicated **Steamworks Build Account** under **Users & Permissions** with `Edit App Metadata` + `Publish App Changes to Steam` privileges so your personal Steam account is never locked out during SteamCMD uploads.

---

## Step 2 — Build the Unpacked Windows Steam Binary (`npm run build:steam`)

Run the following commands from `d:\Game` in PowerShell or Command Prompt (Node.js `>= 20` required):

```powershell
# 1. Verify all 7 E2E & unit test suites pass (208 assertions)
npm test

# 2. Install Electron & electron-builder dependencies
npm install

# 3. Package the unpacked Windows 64-bit executable for SteamPipe
npm run build:steam
```

This creates `d:\Game\dist\win-unpacked\IronboundProtocolZero.exe` bundling:
- Electron native desktop & Steam Deck wrapper (`desktop/main.mjs` + `desktop/preload.mjs`)
- Complete 12-stage playable client (`game/`)
- Authoritative 60Hz multiplayer, HMAC wallet ledger, Steamworks v1.61 bridge & Gemini Live `v1beta` server (`server/`)
- All official SVG & PNG visual assets (`assets/` & `showcase/`)

*(Optional: To test the desktop executable locally before uploading, double-click `dist\win-unpacked\IronboundProtocolZero.exe` or run `npm run desktop:dev`.)*

---

## Step 3 — Upload to SteamPipe via `upload_to_steam.bat`

1. Download the **Steamworks SDK** from Steamworks Partner and extract `tools\ContentBuilder\builder\steamcmd.exe`.
2. Add `steamcmd.exe` to your Windows `PATH` (or set `STEAMCMD_PATH=C:\path\to\steamcmd.exe`).
3. Run the 1-click uploader:
   ```cmd
   cd d:\Game\steam_pipe
   upload_to_steam.bat
   ```
   You can also supply variables non-interactively:
   ```cmd
   set STEAM_USER=your_build_account
   set APP_ID=3140900
   set DEPOT_ID=3140901
   upload_to_steam.bat
   ```
4. Enter your Steam Guard code when prompted. Once finished, open **Steamworks Partner → SteamPipe → Builds** to confirm the build is set live on the `default` branch (or assign it to a `beta` / `playtest` branch first).

---

## Step 4 — Upload Store Page Copy, Capsules & Controller Manifest

1. **Store Page Copy & Tags:** Open [`d:\Game\steam_store_kit\steam_store_copy.md`](../steam_store_kit/steam_store_copy.md) and paste the Short Description, BBCode About This Game, Top 15 Tags, System Requirements, and Content Survey answers into **Edit Store Page**.
2. **Exact Valve-Dimensioned Capsules:** Upload all PNGs from `d:\Game\steam_store_kit\capsules\` (`920×430` Header, `462×174` Small, `1232×706` Main, `600×900` Library Vertical, `3840×1240` Library Hero, and `1920×1080` Screenshots) under **Graphical Assets**.
3. **Steam Input & Steam Deck (`1280×800`):** Upload `server/steam_input_manifest.vdf` under **Application → Steam Input** to enable all 4 native Action Sets (`Infantry_Tactical`, `Vanguard_Frame_Cockpit`, `Orbital_Command_Map`, `Hangar_Menu`) + Gyro Aim.
4. **36 Steam Achievements:** Register the 36 achievement IDs from `server/steamworks_bridge.mjs` under **Stats & Achievements → Achievements**.
5. **Final Review:** Submit both the **Store Page** and **Build** for Valve's standard 3–5 business day review, then schedule your **Coming Soon** page (`250,000+` Steam Next Fest wishlist push) and Global 1.0 Launch!
