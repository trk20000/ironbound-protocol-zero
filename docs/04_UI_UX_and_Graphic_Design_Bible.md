# IRONBOUND: PROTOCOL ZERO — Chapter 04: Graphic Design, Visual Identity & UI/UX Architecture Bible

> **Document Owner:** Art Director, Lead Graphic Designer & Principal UI/UX Architect (`@art-uiux-lead`)  
> **Project:** **IRONBOUND: PROTOCOL ZERO**  
> **Tagline:** *"Four Squads. One Shattered Orbital Ring. Outthink. Outgun. Outlast."*  
> **Target Platform:** PC / Steam (Windows Desktop 16:9 / 21:9 & Steam Deck 1280×800 16:10 Verified)  
> **Target Demographic:** Competitive & Co-op Tactical Strategy/Action Gamers (Ages 18–30, 100% English UI)  
> **Commercial Alignment:** $34.99 USD Standard Edition · $49.99 USD Vanguard Commander Deluxe Edition · $9.99 Non-Expiring Tactical Warbonds (Zero Pay-to-Win)

---

## 1. Visual Direction & North-Star Aesthetic Philosophy

### 1.1 Aesthetic Pillar: *"Tactical Brutalism Meets High-Contrast Cassette-Futurism"*

**IRONBOUND: PROTOCOL ZERO** rejects cluttered neon cyberpunk noise and generic soft-edged sci-fi minimalism. Set amidst the industrial ruin of the **Meridian Orbital Ring** following the Kessler Shatter, every surface—from a **VF-01 "Bulwark" Heavy Siege Mech** hull plate to a 2-pixel HUD azimuth tick—looks machined, load-bearing, mission-critical, and battle-scarred.

Our visual north star synthesizes four industry benchmarks:
1. **Industrial Cassette-Futurism (*ARC Raiders* / 1980s Aerospace Telemetry):** Physicalized tactical interfaces, anodized metal housings, high-contrast amber/cyan CRT vector lines, stencil serial codes, and tangible mechanical weight.
2. **High-Stakes Squad Clarity (*Helldivers 2*):** Instantaneous stratagem/orbital call-in readability under extreme chaos, unmistakable color-coded skybeams, and celebratory industrial extraction feedback.
3. **Competitive Silhouette & State Discipline (*Deadlock*):** Ruthless elimination of visual noise in the central combat sightcone, crisp team/threat readability at 50m+ engagement distances, and unambiguous cooldown/resource bars.
4. **Precision Military Graphic Systems (Ash Thorp / Maciej Kuciara):** Sharp chamfered 45° corners, micro-grid technical hairlines, tabular monospaced telemetry, and diegetic holographic projection anchored to world-space geometry.

### 1.2 Three Iron Laws of Visual Execution

| Law | Design Mandate | Anti-Pattern Prohibited |
| :--- | :--- | :--- |
| **1. Function Precedes Ornament** | Every line, tick, and glow communicates actionable combat state (azimuth, heat, armor plates, orbital timer, or EW jamming). | Decorative spinning sci-fi rings with no gameplay data binding. |
| **2. Contrast Carries Priority** | Obsidian Steel (`#0B0E14`) and Gunmetal (`#131924`) recede so Hazard Amber (`#F59E0B`), Tactical Cyan (`#06B6D4`), and Crimson Alert (`#EF4444`) command instant peripheral recognition. | Mid-tone gray-on-gray translucent panels that wash out over bright explosions or snow (*Sector 03: Cryo-Vault Helios*). |
| **3. Foveal Sacredness** | The central 15° sightcone around the reticle remains clear of modal banners, XP popups, and chat boxes during active combat. | Center-screen level-up ribbons or oversized kill-banners blocking ADS sightlines. |

---

## 2. Brand Identity, Logo Construction & Steam Capsule System

### 2.1 Official Vector Assets & Raster Key Art Inventory

All brand and UI visual assets reside in `d:\Game\assets\`:
- **Official Vector Logotype & Emblem:** `assets/ironbound_logo.svg`
- **Annotated 1080p / Steam Deck HUD Blueprint:** `assets/tactical_hud_wireframe.svg`
- **Official Emblem & Steam Capsule Key Art (Raster):** `assets/logo_emblem_keyart.png`
- **4-Player Squad + VF-01 Bulwark Combat Concept (Raster):** `assets/combat_gameplay_concept.png`
- **PC Tactical HUD & Mech Hangar Loadout UI Mockup (Raster):** `assets/hud_loadout_mockup.png`

### 2.2 Logo Construction Grid & Symbolism (`ironbound_logo.svg`)

The **IRONBOUND: PROTOCOL ZERO** mark is constructed on a strict **12×4 modular isometric/hexagonal grid** (`960×320` master artboard, `80px` base module `M`, `45°` and `30°` chamfer angles):

```mermaid
flowchart LR
    A["Outer Shattered Ring Arc\n(r = 1.4M, 30° Fracture Gaps)"] --> B["Hexagonal Aegis Chassis\n(r = 1.2M, 5px Titanium Bevel)"]
    B --> C["Split-Chevron '0' Core\n(Upper Titanium Shield + Lower Hazard Amber Vector)"]
    C --> D["Singularity Diamond\n(Zero-Point Core Focal Anchor)"]
    D --> E["Stencil Wordmark Lockup\n('IRONBOUND' + Chamfered 'PROTOCOL ZERO' Bar)"]
```

1. **The Shattered Meridian Arc:** Two fractured orbital ring segments (`#06B6D4` upper telemetry arc, `#F59E0B` lower hazard arc) frame the emblem, symbolizing the broken Meridian Orbital Ring and four rival squads converging on a contested drop sector.
2. **The Hexagonal Vanguard Chassis:** A heavy 6-sided ballistic shield (`stroke-width: 5px`, Burnished Titanium gradient `#F8FAFC -> #94A3B8`) referencing modular mech armor plating on Vanguard Frames.
3. **The Split-Chevron `"0"` (Zero-Point Core):** The interior icon forms both a downward orbital drop-pod chevron and a stenciled numeral **`0`** (Protocol Zero), split horizontally by a negative-space laser cut (`10px` gap) around a glowing Hazard Amber singularity diamond.
4. **The Stencil Wordmark (`IRONBOUND`):** Heavy geometric grotesque capitals (`800` weight, `+0.08em` tracking) bisected by a `3.5px` horizontal CNC laser-cut channel at `58%` cap-height, paired with a high-contrast chamfered Hazard Amber ribbon carrying **`PROTOCOL ZERO`** in Obsidian Steel capitals.

### 2.3 Clear-Space, Minimum Sizing & Misuse Rules

- **Minimum Clear Space:** Maintain `0.5M` (equal to half the emblem hexagon height) around all four sides, free of borders, Steam rating badges, or partner logos.
- **Minimum Display Thresholds:**
  - **Full Horizontal Lockup:** Minimum `180px` width (`1280×800` Steam Deck menus and web headers).
  - **Standalone Hexagonal Emblem (`Icon-Only`):** Minimum `24×24px` (Windows taskbar icon, Discord Rich Presence badge, HUD faction watermark). Below `32px`, omit outer dashed orbital arcs and micro-telemetry text.
- **Prohibited Treatments:** Never apply rainbow/neon gradients, drop shadows over light backgrounds without the Obsidian Steel backing plate, perspective skews, or outline-only low-contrast strokes over busy gameplay footage.

### 2.4 Steam Store Capsule Graphic Hierarchy (CTR-Optimized)

Designed specifically to maximize click-through rate (CTR) among 18–30 tactical shooter/strategy buyers browsing Steam Discovery Queues and Next Fest pages:

| Steam Asset | Resolution | Visual Composition & Focal Rule |
| :--- | :--- | :--- |
| **Header Capsule** | `460 × 215 px` | Left 58%: High-contrast `IRONBOUND: PROTOCOL ZERO` wordmark over dark Obsidian vignette; Right 42%: VF-01 Bulwark Mech silhouette + glowing Hazard Amber Zero-Point Core. Zero micro-text smaller than `16px`. |
| **Small Capsule** | `231 × 87 px` | Top-search & wishlist thumbnail: Tight crop on Hexagonal Emblem + `IRONBOUND` primary wordmark at `82%` width fill; `#F59E0B` left edge accent bar pops against Steam's dark blue (`#171A21`) background. |
| **Main Capsule** | `616 × 353 px` | Full 4-player squad + VF-01 Bulwark framing (`combat_gameplay_concept.png` composition), logo anchored lower-left with clear sky/orbital ring separation. |
| **Library Hero & Vertical** | `600 × 900 px` | Vertical orbital drop composition: Shattered Meridian Ring at top -> 4 drop-pod trails -> Squad & Bulwark Mech holding extraction beacon at bottom. |

---

## 3. Typography System & Optical Hierarchy

All in-game UI, marketing materials, and diegetic world signage use a 3-tier English typeface stack engineered for sub-200ms glanceability and zero digit-jitter.

### 3.1 Typeface Stack & Role Assignment

| Role | Primary Typeface | Fallback Stack | Weights | Required OpenType / CSS Features |
| :--- | :--- | :--- | :--- | :--- |
| **Display & Tactical Headers** | **Chakra Petch** *(Secondary: Rajdhani)* | `'Bahnschrift', 'DIN Alternate', sans-serif` | `600`, `700` | `text-transform: uppercase; letter-spacing: 0.08em–0.14em` |
| **Diegetic Telemetry & Numerals** | **JetBrains Mono** | `'Consolas', 'Cascadia Mono', monospace` | `500`, `700` | `font-variant-numeric: tabular-nums slashed-zero` |
| **Body Copy, Lore & Subtitles** | **Inter** | `'Segoe UI', system-ui, sans-serif` | `400`, `500`, `600` | `cv05`, `cv11` (disambiguated `I`/`l`/`1`), `line-height: 1.45` |

### 3.2 Multi-Resolution Type Scale (PC 1080p/1440p vs. Steam Deck 1280×800)

Because a 7-inch Steam Deck screen held at 45cm subtends a smaller angular pixel size for raw 1080p downscales, **IRONBOUND: PROTOCOL ZERO** switches from proportional viewport scaling to an **Optical Floor Curve** at `<= 1366px` width:

| UI Token | Usage Context | Desktop 1080p (`1x`) | Desktop 1440p (`1.33x`) | Steam Deck `1280×800` (Effective Floor) |
| :--- | :--- | :--- | :--- | :--- |
| `type-hero` | Match Phase / Extraction Victory Banner | `48 px` (`700`) | `64 px` | `36 px` |
| `type-hud-ammo` | Primary Magazine & HP Counter (`tabular-nums`) | `38 px` (`700`) | `50 px` | `28 px` *(never `< 24px`)* |
| `type-h1` | Hangar Bay / Sector Screen Title | `28 px` (`700`) | `36 px` | `22 px` |
| `type-h2` | Loadout Card Header / Squad Role Name | `18 px` (`700`) | `24 px` | `16 px` |
| `type-telemetry` | Compass Azimuth, Cooldowns, Ping Distance | `13 px` (`700`) | `17 px` | **`14 px` minimum floor** |
| `type-body` | Weapon Perk Descriptions, Warbond Lore, Subtitles | `15 px` (`400`) | `20 px` | **`14.5 px` minimum floor** |

> **Hard Readability Gate:** No gameplay-relevant string or numeral may ever render below **`13px` on 1080p Desktop** or **`14px` on Steam Deck `1280×800`**. Micro-serial stencils (`10px`) are strictly decorative world/border chrome and carry zero required player information.

---

## 4. Signature Color Tokens & WCAG 2.1 AA/AAA Contrast Matrix

### 4.1 Semantic Color Architecture (Dark Default + Ceramic Daylight Mode)

Every color in **IRONBOUND: PROTOCOL ZERO** carries strict semantic exclusivity. **Hazard Amber (`#F59E0B`)** is never used for lethal enemy fire; **Crimson Alert (`#EF4444`)** is never used for friendly UI chrome; **Tactical Cyan (`#06B6D4` / `#22D3EE`)** is reserved exclusively for allied squadmates, shields, and **Gemini Live A.E.G.I.S.** voice telemetry.

| Semantic Token | Hex (Dark / Default) | sRGB `(R, G, B)` | Relative Luminance `L` | Combat & UI Semantic Role |
| :--- | :--- | :--- | :--- | :--- |
| `--ib-bg-obsidian` | `#0B0E14` | `(11, 14, 20)` | `0.0075` | Primary HUD backing plate, Hangar abyss, Steam capsule dark anchor |
| `--ib-surface-gunmetal` | `#131924` | `(19, 25, 36)` | `0.0195` | Loadout cards, minimap housing, A.E.G.I.S. comms frame (`90%` alpha in HUD) |
| `--ib-fg-titanium` | `#E2E8F0` | `(226, 232, 240)` | `0.7852` | Primary body copy, reticle crosshairs, local health fill |
| `--ib-fg-slate` | `#94A3B8` | `(148, 163, 184)` | `0.3564` | Secondary labels, reserve ammo denominator, inactive tabs |
| `--ib-accent-amber` | `#F59E0B` | `(245, 158, 11)` | `0.4389` | **Primary Brand Accent:** Vanguard Frame call-ins, Zero-Point Cores, primary CTAs |
| `--ib-telemetry-cyan` | `#06B6D4` / `#22D3EE` | `(6, 182, 212)` / `(34, 211, 238)` | `0.3480` / `0.5621` | **Allied & AI Link:** Squad IFF, kinetic armor plates, Gemini Live A.E.G.I.S. duplex stream |
| `--ib-threat-crimson` | `#EF4444` / `#F87171` | `(239, 68, 68)` / `(248, 113, 113)` | `0.2257` / `0.3051` | **Hostile & Breach:** Enemy gunfire chevrons, Iron Swarm locks, reactor overheat, ring collapse |
| `--ib-extract-emerald` | `#10B981` / `#34D399` | `(16, 185, 129)` / `(52, 211, 153)` | `0.3820` / `0.5512` | Extraction shuttle clearance, safe drop-pod landing zone, voice link connected |

### 4.2 Verified WCAG 2.1 Contrast Audit Table

Contrast ratios are computed via standard WCAG 2.1 relative luminance `(L1 + 0.05) / (L2 + 0.05)` and verified across both our in-game HUD and our companion Antigravity UI Theme Plugin (`ironbound-theme`):

| Foreground Token | Surface Background | Contrast Ratio | WCAG Threshold | Compliance Grade |
| :--- | :--- | :--- | :--- | :--- |
| Burnished Titanium `#E2E8F0` | Obsidian Steel `#0B0E14` | **14.52 : 1** | `>= 4.5 : 1` (Body Text) | **PASS (AAA)** |
| Burnished Titanium `#E2E8F0` | Gunmetal Card `#131924` | **12.02 : 1** | `>= 4.5 : 1` (Card Text) | **PASS (AAA)** |
| Obsidian Steel `#0B0E14` | Hazard Amber CTA `#F59E0B` | **8.50 : 1** | `>= 4.5 : 1` (Primary Button) | **PASS (AAA)** |
| Slate Telemetry `#94A3B8` | Obsidian Steel `#0B0E14` | **7.07 : 1** | `>= 4.5 : 1` (Secondary Copy) | **PASS (AAA)** |
| Slate Telemetry `#94A3B8` | Gunmetal Card `#131924` | **5.85 : 1** | `>= 4.5 : 1` (Secondary Copy) | **PASS (AA)** |
| Tactical Cyan Bright `#22D3EE` | Gunmetal Card `#131924` | **8.81 : 1** | `>= 4.5 : 1` (Code / Comms Text) | **PASS (AAA)** |
| Tactical Cyan Base `#06B6D4` | Gunmetal Card `#131924` | **5.73 : 1** | `>= 3.0 : 1` (HUD Graphic / Icon) | **PASS (AA)** |
| Crimson Alert Text `#F87171` | Gunmetal Card `#131924` | **5.11 : 1** | `>= 4.5 : 1` (Alert Text) | **PASS (AA)** |
| Crimson Alert Badge `#EF4444` | Obsidian Steel `#0B0E14` | **4.79 : 1** | `>= 3.0 : 1` (Threat Chevron) | **PASS (AA)** |
| *Light Preset* `#0F172A` | Ceramic Titanium `#F1F5F9` | **14.06 : 1** | `>= 4.5 : 1` (Light Body Text) | **PASS (AAA)** |
| *Light Preset* `#FFFFFF` | Anodized Amber `#B45309` | **5.28 : 1** | `>= 4.5 : 1` (Light Primary CTA) | **PASS (AA)** |

---

## 5. 3D Art Pipeline, PBR Materials & 50m+ Combat Readability

### 5.1 Unreal Engine 5.5+ PBR & Substrate Material Discipline

To maintain crisp tactical target acquisition across high-contrast orbital lighting (harsh directional solar shafts in vacuum breaches vs. molten foundry bounce light in *Sector 01: Foundry Tartarus*):

1. **Albedo Value Clamping (`35–215 sRGB`):** No "pure black" (`0,0,0`) materials that swallow shadow normal detail, and no blown-out snow/ceramic whites (`>215 sRGB`) in *Sector 03: Cryo-Vault Helios* that destroy reticle contrast.
2. **3-Layer Material Separation on Characters & Mechs:**
   - **Primary Structural Mass (65% surface area):** Matte ablative ceramic or painted ballistic composite (`Roughness 0.55–0.75`, low-frequency shape readability).
   - **Secondary Mechanical Skeleton (25% surface area):** Brushed titanium actuators, hydraulic pistons, heat-blued gun barrels (`Metallic 1.0`, `Roughness 0.25–0.42`, catches rim-light silhouettes).
   - **Tertiary Gameplay Emissives & Hazard Markings (10% surface area):** Stenciled yellow/amber hazard stripes around entry hatches and eject ports, plus **strictly functional** emissive shaders (`2.5–6.0 nit` bloom clamp) tied exclusively to real weak points, IFF beacons, and active shields.
3. **Dynamic Battle-Scarring & Thermal Shaders:** Vanguard Frames accumulate procedural carbon scoring, armor-plate spalling, and glowing thermal-vent radiance mapped directly to their live HP and reactor heat state—reinforcing diegetic combat reading without forcing players to stare at health bars.

### 5.2 Silhouette & Faction IFF Readability at 50m+

In a 16-player (`4v4v4vE`) contested sector, an operator must identify **Role**, **Faction**, and **Threat State** within **250 milliseconds at 50+ meters** before firing:

| Unit / Archetype | Primary Silhouette Signature (50m+ Outline) | Diegetic Visual Telegraph |
| :--- | :--- | :--- |
| **Breacher / Assault** | Broad trapezoidal ballistic mantle, heavy left-arm projector gauntlet, low center-of-gravity stance. | Hexagonal cyan/amber hard-light shield plane when braced; loud bass shockwave on EMP breach. |
| **Tactical Engineer / Rig Tech** | Asymmetric dorsal servo-crane arm over right shoulder + heavy utility pack & welding visor. | Hovering repair micro-drone orbiting shoulder; amber tether beam when servicing a mech. |
| **Recon / Cyber-EW Specialist** | Lean stealth chassis, twin swept-back EW antenna fins on backpack, articulated ghillie-cloak cape. | Thin pulsing cyan laser-paint line visible only to squadmates; subtle static shimmer when spoofing radar. |
| **Overwatch Commander** | Upright command silhouette, halo-collar orbital uplink array, chest holographic battle-slate. | Vertical Hazard Amber orbital designator beam projecting skyward during strike call-ins. |
| **VF-01 "Bulwark" Siege Mech** | `5.4m` towering brutalist block-hull, twin shoulder autocannon pods, recessed slit cockpit, glowing rear cryo-vents. | Heavy hydraulic footstep dust plumes; rear vent louvers open and glow bright orange-red above `75%` heat. |
| **VF-04 "Strider" Recon Walker** | `4.2m` reverse-joint digitigrade chicken-walker legs, narrow needle nose, dorsal railgun boom. | High-mounted binocular sensor flash prior to railgun discharge (0.65s dodge window). |
| **Autonomous Iron Swarm (PvE)** | Non-humanoid multi-limbed industrial cutters, hunched radial symmetry, jagged salvaged saws. | Unmistakable `#EF4444` Crimson optical clusters and erratic sparking arc-welders. |

### 5.3 VFX Clarity Hierarchy in Chaotic 4-Squad Firefights

Four squads, two deployed Vanguard Frames, orbital strikes, and thirty Iron Swarm crawlers can easily degenerate into "particle soup" without strict VFX governance. Every particle system in **IRONBOUND: PROTOCOL ZERO** is assigned to one of three budget tiers:

1. **Tier 1 — Lethal Telegraphs & Squad Combos (Highest Contrast, Never Culled):**
   - Orbital strike targeting columns, VF-04 railgun charge lines, Breacher EMP blast spheres, and Recon laser-painted lock rings.
   - **Shader Rule:** High-luminance core wrapped in a subtle dark-absorption Fresnel rim so the telegraph remains 100% legible over both dark foundry slag and blinding cosmodrome snow.
2. **Tier 2 — Active Tactical States & Ballistics (Bounded Screen-Space Opacity):**
   - Directional kinetic shields (`max 22%` center fill opacity, `90%` crisp hex border), tracer rounds, suppression sparks, and EW jamming fields.
   - **ADS Foveal Culling Shader:** When the local player aims down sights (ADS), friendly shield meshes and allied muzzle smoke within a `6°` cone around the screen center smoothly dither down to `8%` opacity.
3. **Tier 3 — Environmental & Destruction Ambience (Aggressively Budgeted):**
   - Chaos destruction concrete dust, molten sparks, and lingering propellant smoke.
   - **Lifespan Cap:** Lingering opaque smoke from non-smoke-grenade explosions dissipates below `20%` density within `1.1 seconds` so gunfights stay skill-based rather than RNG thermal-hunting.

---

## 6. End-to-End UI/UX Architecture & Player Wireflows

### 6.1 Macro Session UX Wireflow

Every session transitions seamlessly from low-friction social preparation to high-intensity tactical deployment with zero jarring immersion breaks:

```mermaid
flowchart TD
    Boot["1. Boot & Fast Resume\n(<4s Splash, Async PSO Pre-Warm, Steam Auto-Auth)"] --> Hub["2. Social Hangar Hub\n(3D Aegis Carrier Deck — Walkable or Instant Tab Menu)"]
    Hub --> Squad["3. Squad Loadout & Vanguard Frame Bay\n(4-Role Synergy Matrix, Mech Hardpoints, Warbonds)"]
    Squad --> DropMap["4. Orbital Drop Map (35s Tactical Briefing)\n(3D Holographic Sector Map, Drop-Pod Insertion & Role Lock)"]
    DropMap --> CombatHUD["5. Diegetic + Minimal Combat HUD\n(Phase 1 Recon -> Phase 2 Mech Escalation -> Phase 3 Collapse)"]
    CombatHUD --> VoiceAI["Gemini Live 'A.E.G.I.S.' Overwatch\n(PTT 'V' Barge-In or Duplex Co-op Stream -> 3D World Pings)"]
    VoiceAI --> CombatHUD
    CombatHUD --> Summary["6. Extraction & Warbond Summary\n(Zero-Core Salvage, Operator Mastery, Squad MVP & Clip Export)"]
    Summary --> Hub
```

### 6.2 Screen-by-Screen Functional UX Breakdown

#### A. Boot -> Social Hangar Hub (*Aegis Carrier Deck*)
- **Zero-Friction Rule:** Players hate walking 45 seconds across a 3D hub just to change a rifle scope. While the 3D Hangar Deck showcases the squad's live Operators standing beneath their towering **VF-01 Bulwark** or **VF-04 Strider** on gantry cranes, pressing **`Tab`** or clicking the top navigation bar (`PLAY · SQUAD & LOADOUT · MECH BAY · WARBONDS · REGIMENT`) jumps instantaneously between camera-framed stations in `< 180ms`.
- **Persistent Top Squad Strip:** Always displays all 4 Steam party members (`[A1]`–`[A4]`), their selected Role icon, chosen Vanguard Frame, mic activity indicator, and a single high-contrast Hazard Amber **`READY FOR DROP`** button.

#### B. Squad Loadout & Vanguard Frame Mech Bay (`hud_loadout_mockup.png`)
- **3-Column Modular Architecture:**
  - **Left Column (`24%` width):** Operator Role Selector (*Breacher, Engineer, Recon-EW, Overwatch*) + Primary/Secondary/Gadget slots with horizontal sidegrade comparison bars (strictly zero P2W stat inflation).
  - **Center Interactive Viewport (`50%` width):** 360° orbital gantry camera around the Operator or Vanguard Frame with **3D holographic hardpoint callout lines** tethered directly to Dorsal Mounts, Chassis Armor, Mobility Servos, and the Zero-Point Reactor Core.
  - **Right Column (`26%` width):** **Live Squad Synergy Analyzer**—automatically highlights active cross-role combos in Tactical Cyan (e.g., *"SYNERGY ACTIVE: Recon Laser-Paint + Engineer Rail-Mortar Lock"*) and warns in Hazard Amber if the 4-player squad lacks anti-armor or extraction defense.

#### C. Orbital Drop Map (*35-Second Pre-Drop Briefing*)
- Presents the target stage (e.g., *Sector 01: Foundry Tartarus* or *Sector 04: Orbital Tether Aegis*) as a top-down tilted 3D topographic hologram.
- Squadmates click to vote/lock an insertion grid cell; known high-tier Zero-Point Core vaults, orbital debris hazards, and extraction beacons pulse on the grid while rival squad drop zones remain obscured by EW fog-of-war (preventing spawn-rushing while rewarding Phase 1 recon).

#### D. Diegetic & Minimal Combat HUD (`tactical_hud_wireframe.svg`)
- Built on **Six Ergonomic Peripheral Zones** keeping the central sightcone pristine:
  1. **Top-Center (`Azimuth & 3-Phase 26-Min Escalation Bar`):** Bearing ticks (`000°–359°`), pinned squad pings, synchronized 26-minute match phase tracker (*Phase 1 `00:00–07:00`: Recon & Insertion*, *Phase 2 `07:00–19:00`: Sector Control & Mechanized Escalation*, *Phase 3 `19:00–26:00`: Protocol Zero Collapse & 75s Extraction*), countdown timer, and remaining rival squad/operator count.
  2. **Top-Left (`Gemini Live A.E.G.I.S. Overwatch Module`):** Compact `410×118px` telemetry card bound to `v1beta` Live Interactions (`speech_config` voice `"Fola"`, `en-US`) showing live WebRTC connection dot, animated audio waveform, 3-row rolling tactical captions buffer (keyed by `transcript_id:source`), and `[PTT: V]` `mode: "immediate"` barge-in / authoritative tool status (`scan_sector_threats`, `request_orbital_strike`, `deploy_mech_frame`, `reroute_squad_telemetry`) with full `0.18s` radial-wheel parity for silent operators. Auto-collapses to a `32px` status pill after 4 seconds of silence!
  3. **Top-Right (`Tactical Minimap & Contested Directives`):** `168×168px` rotating radar with local EW-jamming percentage readout + concise 2-item objective tracker (extracted Zero-Point Cores, Encrypted Orbital Bunkers yielding up to `350 Aegis Credits/week`, & nearest unlocked Extraction Beacon distance).
  4. **Center Foveal Micro-Arcs (`Diegetic Reticle`):** Ultra-thin `5px` curved brackets `84px` left and right of the crosshair supporting 60Hz hybrid ballistics (`0–25m` hitscan / `>25m` projectile + `62°` glancing ricochet sparks)—Left Arc displays Exo-Rig Stamina/Heat (`90–99%` Active Coolant Purge window in `#06B6D4`) only when active; Right Arc displays Magazine/Weapon Heat (`#F59E0B` -> `#EF4444`) during firing or reload. Fades to `0%` opacity when sprinting out of combat.
  5. **Bottom-Left (`4-Player Squad Stack & Local Biometrics`):** Compact 3-ally status bars (`HP`, `Role`, active state such as `IN VF-01 MECH` or `UNDER FIRE`) stacked above the local player's segmented **Kinetic Armor Tier bar** (`AP1–AP5` vs. `Tier 1–5` mitigation in `#06B6D4`), numeric HP (`#E2E8F0`), and quick-heal bindings (`[4] Plate Kit`, `[G] Trauma Stim`).
  6. **Bottom-Right (`Ballistics, Abilities & Squad T-Watts Mech Call-In`):** Fixed-width `JetBrains Mono` magazine/reserve counter (`24 / 150`), 3 tactical gadget cooldown boxes (`[Q]`, `[E]`, `[C]`), and the high-salience Hazard Amber **Squad T-Watts Vanguard Frame Call-In Banner** (**`VF-01 BULWARK / VF-04 STRIDER / MCV-9 ANVIL / GOLIATH READY [KEY: X]`**) when Squad T-Watts reach deployment threshold (enforcing max 1 Heavy Frame + 1 Support Rig per squad).

#### E. Extraction & Non-Expiring Warbond Summary
- Plays out seamlessly over the ascending extraction dropship ramp:
  1. **Loot & Core Ledger (0–4s):** Physicalized tally of extracted Salvage Scrap, Zero-Point Cores, and earned in-world **Aegis Credits**.
  2. **Squad Tactical Timeline (4–8s):** Mini replay map showing the squad's drop point, mech call-ins, squad wipes survived, and cross-role combo assists.
  3. **Non-Expiring Warbond Allocation:** Direct 1-click unlock on the player's active Warbond page without routing through 4 nested store popups.

---

## 7. Cognitive Load Management Under Fire & Gemini Live Voice UX

### 7.1 Dynamic HUD State Machine

To prevent sensory overload during Phase 3 extraction ambushes, the UI controller dynamically scales information density across four runtime states:

| Runtime Combat State | Trigger Condition | Elements Elevated | Elements Suppressed / Auto-Hidden |
| :--- | :--- | :--- | :--- |
| **1. Recon & Traversal** | No gunfire within `80m` for `>6s` | Compass pings, Minimap terrain, Sector directives, Squad positions | Reticle stamina/heat arcs (`0%` alpha), weapon slot keybind hints, A.E.G.I.S. transcript box |
| **2. Active Firefight** | Weapon fired, damage taken, or suppression `>20%` | Center heat/mag arc, segmented armor plates, directional threat chevrons, ally `UNDER FIRE` pulse | Secondary lore/contract sub-tasks, Warbond challenge trackers, non-urgent salvage notifications |
| **3. Vanguard Frame Cockpit** | Entering VF-01 Bulwark, VF-04 Strider, or MCV-9 Anvil | Diegetic armored canopy frame, chassis directional armor diagram (Front/Flank/Rear Cryo-Vent), reactor heat gauge, co-op gunner seat indicator | Infantry stamina arc, infantry quick-plate hotkeys (replaced by `[F] Vent Heat` & `[Hold X] Emergency Eject`) |
| **4. Protocol Zero Collapse** | Phase 3 orbital ring destabilization | Extraction shuttle countdown & 3D beacon distance, incoming orbital debris warning vectors | All completed secondary objectives and non-critical salvage icons beyond `150m` |

### 7.2 Designing for Gemini Live `"A.E.G.I.S."` Multimodal Squad Comms

Traditional tactical shooters force Overwatch leaders to open full-screen maps or memorize 4-level nested radial menus while getting shot. **IRONBOUND: PROTOCOL ZERO** uses the **Gemini Live API** (`gemini-live-1` for instant push-to-talk barge-in queries and `gemini-live-duplex-1` for the Overwatch Commander's full-duplex tactical stream) to **shift cognitive load from visual-manual menus to natural voice + 3D world-space projection**:

1. **Sub-Second Barge-In Feedback (`mode: "immediate"`):** The instant the player speaks or presses `[V]`, the top-left A.E.G.I.S. border shifts from idle Slate (`#334155`) to active Tactical Cyan (`#06B6D4`), cutting off any ongoing AI speech immediately so the player always owns the comms channel.
2. **Spatialized Output Over Text Walls:** When A.E.G.I.S. executes `scan_sector_threats` or `request_orbital_strike`, it never dumps a paragraph of text onto the screen. Instead:
   - Spoken response is capped at crisp military brevity (`<= 12 words`, e.g., *"Bulwark eighty meters East, rear vent critical. Target painted."*).
   - A 3D world-space diamond marker (`assets/tactical_hud_wireframe.svg`) snaps directly onto the hostile unit in the viewport for all 4 squadmates, accompanied by a concise 2-line caption for deaf/hard-of-hearing or muted-audio players.

---

## 8. Accessibility Architecture & Inclusive Competitive Design

Competitive integrity and accessibility reinforce one another. No critical tactical cue in **IRONBOUND: PROTOCOL ZERO** relies on color or audio alone.

### 8.1 Dual-Channel Encoding & Color-Vision Deficiency (CVD) Palettes

Every faction/state marker combines **Distinct Geometry + Semantic Color**:
- **Allies:** Circle / Upward Chevron (`●` / `▲`)
- **Squad Objectives & Vanguard Call-Ins:** Hexagon / Diamond (`⬡` / `◆`)
- **Hostile Threats & Iron Swarm:** Inverted Triangle / Barbed Bracket (`▼` / `⟪⟫`)

Players can switch among four calibrated CVD presets with live preview in Settings:

| Semantic Channel | Default Tactical | Deuteranopia (Red-Green) | Protanopia (Red-Weak) | Tritanopia (Blue-Yellow) |
| :--- | :--- | :--- | :--- | :--- |
| **Primary / Vanguard Accent** | Hazard Amber `#F59E0B` | Solar Gold `#FACC15` | Bright Gold `#EAB308` | Electric Cyan `#22D3EE` |
| **Allied / A.E.G.I.S. Comms** | Tactical Cyan `#06B6D4` | Sky Azure `#38BDF8` | Cobalt Blue `#60A5FA` | Mint Teal `#2DD4BF` |
| **Hostile / Lethal Threat** | Crimson Alert `#EF4444` | Vivid Magenta `#EC4899` | High-Vis Orange-Pink `#F43F5E` | Deep Crimson `#FB7185` |
| **Extraction / Safe Zone** | Emerald `#10B981` | Ice Cyan-White `#A5F3FC` | Sky Violet `#C084FC` | Crisp Lime `#A3E635` |

### 8.2 Visualized 3D Audio Radar & Sensory Comfort Controls

- **Tactical Audio Radar Ring (Optional Accessibility Toggle, Tournament-Legal):** Renders a subtle `140px`-radius segmented arc ring around the central sightcone encoding sound class via distinct icons (Boot = Footsteps, Gear = Vanguard Frame Hydraulics, Reticle = Sniper/Railgun Charge, Beacon = Orbital Strike) so deaf and hard-of-hearing operators retain full 360° situational awareness without revealing exact wallhack coordinates beyond standard acoustic attenuation thresholds.
- **Sensory & Motor Controls:**
  - Independent **HUD Scale Slider (`80%` to `140%`)** and **Safe-Zone Inset (`0%` to `10%`)** for 21:9 ultrawide monitors (pulls minimap and vitals inward to `16:9` eye-travel bounds).
  - **Camera Motion Clamps:** Independent sliders (`0%–100%`) for explosion screen-shake, weapon recoil camera roll, sprint head-bob, and EMP chromatic aberration flashes.
  - **Hold-to-Toggle Remapping:** Independent toggle/hold options for ADS, Sprint, Crouch, PTT Voice, and Radial Ping Wheel.

---

## 9. Steam Deck (`1280×800` 16:10) Ergonomics & Controller UX

**IRONBOUND: PROTOCOL ZERO** targets **Steam Deck Verified** status from Day 1 (Alpha Gate onward), treating `1280×800` OLED/LCD handheld ergonomics as a first-class layout target rather than a shrunk 1080p desktop viewport:

1. **Native `16:10` Vertical Breathing Room (Zero Black Bars):** All UMG/Slate HUD anchors use normalized corner/edge pins with aspect-aware safe margins. The extra `80px` vertical height of `1280×800` (vs. `1280×720`) increases vertical FOV clarity between the top compass and bottom vitals plate.
2. **Automatic Handheld Optical Profile:** When Steamworks `ISteamUtils::IsSteamRunningOnSteamDeck()` returns `true` (or the user enables *Handheld UI Mode*):
   - Enforces the `14px` text floor and `28px` ammo/HP numeral floor (Section 3.2).
   - Widens interactive menu touch/focus targets to a minimum `44×44px` hit box with high-contrast `2px` `#F59E0B` focus borders.
   - Replaces multi-key PC call-in chords with a **4-Direction Radial Tactical Wheel** (`Hold LB` + Right Stick or Right Trackpad touch-grid) and binds **`L4` / `R4` rear grip paddles** by default to *A.E.G.I.S. Voice Push-to-Talk* and *Quick Armor Plate*.
   - Integrates native **Steam Input Gyro-on-ADS / Touch-Capacitive Thumbstick** prompts using official Steam Deck glyphs (`STEAM_INPUT_GLYPH_STYLE_DARK`).
3. **UI Rendering Performance Budget:**
   - Total HUD Slate/UMG CPU + GPU cost strictly capped at **`<= 0.55 ms` per frame** on Steam Deck APU (`45–60 FPS` target) and **`<= 0.25 ms`** on RTX 3060 Desktop (`60–144+ FPS`).
   - Achieved via retainer-box caching (`30Hz` update on static squad banners, `60Hz+` direct material parameter collection updates on reticle arcs and compass bearings) and zero runtime Canvas text re-layout during gunfire.

---

## 10. Interactive Web Showcase & Antigravity UI Theme Plugin

### 10.1 Interactive English Web Showcase & HUD Prototype (`showcase/index.html`)

Located at `d:\Game\showcase\index.html`, our standalone interactive prototype validates the entire **IRONBOUND: PROTOCOL ZERO** visual identity and UX architecture directly in any browser:
- **Brand & Visual Art Gallery:** Embeds `assets/ironbound_logo.svg`, `assets/tactical_hud_wireframe.svg`, `assets/logo_emblem_keyart.png`, `assets/combat_gameplay_concept.png`, and `assets/hud_loadout_mockup.png`.
- **Interactive 4-Player Squad & Vanguard Frame Configurator:** Live switching across all 4 Operator Roles and all 4 Mechanized Units (*VF-01 Bulwark*, *VF-04 Strider*, *MCV-9 Anvil*, *Goliath Breaching Crawler*) with real-time synergy calculation and ballistic telemetry bars.
- **Live Simulated Combat HUD Sandbox:** Interactive firing/heat simulation, suppression threat chevrons, **Gemini Live A.E.G.I.S.** voice barge-in simulation with 3D target painting, Vanguard Frame cockpit toggle, **PC `16:9` vs. Steam Deck `1280×800` (`16:10`)** viewport frame toggle, and live **Colorblind CVD Palette** switching.
- **Steam Store Capsule & Non-Expiring Warbond Preview:** Exact `460×215` Header and `231×87` Small Capsule previews plus `$34.99` / `$49.99` edition breakdown.

### 10.2 Antigravity UI Theme Plugin (`ironbound-theme`)

To bring the **IRONBOUND: PROTOCOL ZERO** aesthetic directly into the studio's development environment, the paired Dark + Light UI Theme Plugin is authored at `C:\Users\tarek\.gemini\config\plugins\ironbound-theme\` under the unified preset label **`"Ironbound Protocol"`**:

- **Theme Presets:**
  - `themes/ironbound-dark.json` (`mode: "dark"`, `label: "Ironbound Protocol"`): Obsidian Steel `#0B0E14` background, Gunmetal `#131924` cards, Burnished Titanium `#E2E8F0` foreground, Hazard Amber `#F59E0B` primary controls (`#0B0E14` primaryForeground — `8.50:1` AAA), Tactical Cyan `#22D3EE` code/links (`8.81:1` AAA).
  - `themes/ironbound-light.json` (`mode: "light"`, `label: "Ironbound Protocol"`): Ceramic Titanium `#F1F5F9` background, `#FFFFFF` cards, Obsidian Slate `#0F172A` foreground (`14.06:1` AAA), Anodized Amber `#B45309` primary controls (`#FFFFFF` primaryForeground — `5.28:1` AA), Deep Tactical Cyan `#0E7490` code (`4.66:1` AA).
- **Self-Contained XML SVG Wallpapers (`<= 512 KiB`, reduced-motion compliant):**
  - `assets/ironbound-home.svg`: Shattered Meridian Orbital Ring geometry with subtle `@keyframes` amber arc pulse (`@media (prefers-reduced-motion: reduce)` honored).
  - `assets/ironbound-chat.svg`: Peripheral micro-telemetry rails keeping the central reading column crisp and distraction-free.
  - `assets/logo.svg`: Square `256×256` hexagonal Vanguard emblem with `10%` safe inset margin.
- **Plugin Manifest (`plugin.json` specification):**
  ```json
  {
    "name": "ironbound-theme",
    "displayName": "Ironbound Protocol",
    "description": "Tactical Brutalism & Orbital Military Industrial UI theme presets (Dark & Light modes with Meridian Ring telemetry wallpapers) crafted for IRONBOUND: PROTOCOL ZERO.",
    "version": "1.0.0",
    "author": "Ironbound Studio — Art & UI/UX Direction",
    "logo": "assets/logo.svg"
  }
  ```
