# IRONBOUND: PROTOCOL ZERO — Progression, In-Game Economy, Monetization & Steam Publishing Strategy

**Document ID:** `IBPZ-GDD-03`  
**Owner:** Head of Progression, Game Economy, In-Game Sales & Steam Publishing (`@economy-lead`)  
**Platform:** PC / Steam (Windows & Steam Deck Verified)  
**Target Demographic:** Ages 18–30 Hardcore & Tactical Co-op / PvPvE Multiplayer Gamers  
**Base Price Architecture:** Standard Edition **$34.99 USD** | Vanguard Commander Deluxe Edition **$49.99 USD** *(with Valve PPP / Multi-Variable Regional Pricing)*  
**Core Philosophy:** *"Earn Every Edge. Pay Only for Identity. Zero FOMO. Zero Pay-to-Win."*

---

## Executive Summary & Design Mandate

The 18–30 PC tactical multiplayer audience on Steam is hyper-literate, fiercely protective of competitive integrity, and unforgiving toward predatory monetization. Recent Steam market history (2024–2026) proves that mid-priced AA+ squad games ($29.99–$39.99) achieve massive organic virality, 85%+ Positive review scores, and multi-year retention tails when they **respect player time and skill**. Conversely, tactical shooters that sell power advantages, weapon stat inflation, stash-size paywalls, or expiring Battle Pass chores suffer rapid review-bombing and 80%+ 30-day churn.

**IRONBOUND: PROTOCOL ZERO** is engineered around four non-negotiable economic pillars:
1. **Strict Combat Parity (0% Pay-to-Win):** Every weapon attachment, ballistic tune, and Vanguard Frame chassis module operates on a **Zero-Sum Horizontal Trade-Off Budget**. No real-money transaction can purchase damage, armor, cooldown speed, extraction insurance, or stash capacity.
2. **Goodwill-First Triple Currency Loop:** Players earn **Salvage Scrap (SS)** and **Zero-Point Cores (ZPC)** strictly through combat and extraction, while premium **Aegis Credits (AC)** can be both purchased directly *and* scavenged organically in limited quantities from high-risk orbital vaults during live missions—mirroring the community goodwill engine pioneered by *Helldivers 2*.
3. **Non-Expiring Tactical Warbonds ($9.99 USD / 1,000 AC):** Battle Passes never expire. Eliminating artificial FOMO reduces player burnout while turning every seasonal Warbond into **compounding evergreen DLC catalog revenue** for late-adopting Steam buyers in Years 2 and 3.
4. **Liquidity-Driven Global Steam Pricing:** Deploying Valve's updated PPP/Multi-Variable regional pricing across **MENA, LATAM, South Asia, CIS, and East Asia** maximizes global concurrent users (CCU), ensuring sub-45-second matchmaking queues for 16-player (4v4v4vE) Contested Drops and 4-to-8 player Co-op Siege Raids around the clock.

---

## 1. Multi-Layered Progression Architecture

To sustain 300–1,000+ hours of engagement across both competitive PvPvE extraction squads and co-op raid grinders without breaking combat balance against Day-1 recruits, progression is partitioned into **four interlocking horizontal and prestige layers**.

```mermaid
flowchart TD
    subgraph CoreMatch["Core Match Loop (4v4v4vE Contested Drops & Co-op Siege Raids)"]
        M1["Phase 1: Recon & Orbital Insertion"] --> M2["Phase 2: Sector Control & Mechanized Escalation"]
        M2 --> M3["Phase 3: Protocol Zero Collapse & Extraction"]
    end

    M3 -->|"Match XP & Role Telemetry"| P1["1. Operator Mastery\nRanks 1-100 + Role Tracks\nZero-Sum Weapon Sidegrades"]
    M3 -->|"Salvage Scrap + Extracted Zero-Point Cores"| P2["2. Vanguard Frame Hangar\nModular Mech/APC Chassis\nDiegetic Battle-Scarring"]
    M3 -->|"Regiment Supply & Sector Points"| P3["3. Clan / Regiment Command\n64-Player Strike Cruiser\nMeridian Orbital War Map"]
    M3 -->|"Skill Rating (SR) Delta"| P4["4. Protocol Trials (Ranked)\nIron Initiate -> Apex Archon\nSeasonal Insignia & Frames"]

    P1 -.->|"Tactical Flexibility (No Raw DPS Gain)"| CoreMatch
    P2 -.->|"Role Specialization (VF-01 / VF-04 / MCV-9)"| CoreMatch
    P3 -.->|"War Medals & Global Map Modifiers"| CoreMatch
    P4 -.->|"Matchmaking Integrity & Prestige"| CoreMatch
```

### 1.1 Operator Mastery & Zero-Sum Ballistic Tuning

Operator Mastery governs personal combat identity across Account Ranks **1 through 100**, paired with four dedicated **Squad Role Mastery Tracks** (Levels 1–25 each for **Breacher / Assault**, **Tactical Engineer / Rig Tech**, **Recon / Cyber-EW Specialist**, and **Overwatch Commander**).

#### Account XP Curve & Pacing Targets
The Account Rank XP requirement follows a smooth quadratic curve designed to deliver rapid early unlocks during a player's first 10 hours while pacing Rank 100 at **~100 hours** of active tactical play:

$$\text{XP}_{\text{Required}}(L) = 1,500 + 350(L - 1) + 12(L - 1)^2$$

| Milestone Tier | Account Rank Range | Cumulative XP Required | Est. Playtime | Core Unlocks & Progression Rewards |
| :--- | :--- | :--- | :--- | :--- |
| **Orbital Recruit** | Ranks 1 – 15 | 0 – 48,650 XP | 0 – 10 hrs | All 4 base Squad Roles, core weapon archetypes, VF-01 & VF-04 standard call-ins, Safe-Pocket Blackbox |
| **Vanguard Specialist** | Ranks 16 – 30 | 48,651 – 139,400 XP | 10 – 26 hrs | **Unlocks *Protocol Trials* Ranked Queue (Rank 20)**, Ballistic Tuning Workbench, Role Cross-Combo Perks |
| **Meridian Centurion** | Ranks 31 – 60 | 139,401 – 441,500 XP | 26 – 62 hrs | Full horizontal weapon attachment pool, Specialized Tactical Gadgets, Custom Loadout Presets (Slots 5–10) |
| **Zero-Point Veteran** | Ranks 61 – 100 | 441,501 – 1,073,000 XP | 62 – 105 hrs | Master Operator Titanium Shaders, Diegetic Kill-Counter Receivers, "Protocol Zero" Animated Calling Card |
| **Commendation Prestige** | Prestige I – X | +250,000 XP / Tier | 105 – 500+ hrs | **100% Cosmetic Prestige:** Holographic shoulder rank projections, scarred visor variants, Hangar Honor Statue |

> [!IMPORTANT]
> **The Zero-Sum Sidegrade Rule:** A Rank 1 Operator firing a stock `MK-4 Kestrel Carbine` has the **exact same baseline Time-to-Kill (TTK)** within its intended engagement envelope as a Rank 100 Apex Archon. Attachments and Ballistic Tuning shift *where* and *how* a weapon excels—never raising unconditional DPS.

#### Horizontal Attachment & Ballistic Tuning Trade-Off Matrix
Every attachment unlocked via Operator Mastery adheres to strict positive-to-negative stat budgeting:

| Attachment / Tuning Node | Tactical Advantage (Upside) | Mandatory Counter-Balance (Downside) | Ideal Squad Role Synergy |
| :--- | :--- | :--- | :--- |
| **Subsonic Whisper Barrel** | Eliminates acoustic minimap ping beyond 22m; removes muzzle flash | `-20%` muzzle velocity; `+15%` ballistic drop beyond 75m; `-8%` armor chip | **Recon / Cyber-EW** flanking enemy Overwatch |
| **Tungsten Sabot Receiver** | `+24%` structural damage vs. Vanguard Frame weak-point joints & shields | `-20%` magazine capacity; `+22%` vertical recoil impulse per shot | **Tactical Engineer** anti-mech support fire |
| **CQB Breaching Short-Stroke** | `+18%` ADS speed; `+15%` sprint-to-fire recovery in tight corridors | `+28%` horizontal dispersion beyond 35m; `-12%` effective range falloff | **Breacher / Assault** leading interior room clears |
| **Telemetry Smart-Link Optic** | Auto-tags spotted targets into Overwatch Commander's A.E.G.I.S. HUD feed | Projects faint cyan laser glint visible to enemy Recon optics when ADS > 1.5s | **Overwatch Commander** squad target focus |
| **Overclocked Cryo-Capacitor** | `+25%` EMP build-up against Autonomous Iron Swarm & drone shields | `+18%` weapon heat accumulation; `+0.45s` emergency thermal vent reload | Co-op Siege Raid crowd control (*Cryo-Vault Helios*) |

---

### 1.2 Vanguard Frame Hangar Engineering & Visual Battle-Scarring

The mechanized centerpiece of **IRONBOUND: PROTOCOL ZERO** is the player's **Orbital Hangar Bay**, housing their customizable tactical hardware:
* **VF-01 "Bulwark" Heavy Siege Mech** (Frontline kinetic bastion & twin-autocannon suppression)
* **VF-04 "Strider" Recon Walker** (High-mobility vertical flanker, jump-thrusters & rail-lance)
* **MCV-9 "Anvil" Mobile Squad Command APC** (4-crew armored transport, mobile Trophy APS & rearm station)
* **Autonomous Drone Swarms / Goliath Breaching Crawlers** (Remote siege demolition & sector denial hardware)

#### Modular Chassis Engineering & Salvage Crafting
Players customize four functional hardpoints per machine (**Reactor Core**, **Primary Armature**, **Defensive Countermeasure**, and **Locomotion Actuators**) using **Salvage Scrap (SS)** and extracted **Zero-Point Cores (ZPC)**. Like infantry weapons, all chassis modules represent horizontal tactical specializations (e.g., swapping the *VF-01 Bulwark*'s Directional Dome Shield for a Thermal Siege Mortar sacrifices frontline squad cover for anti-fortification artillery).

| Engineering Tier | Crafting Cost | Extraction Requirement | Tactical Functionality & Hangar Output |
| :--- | :--- | :--- | :--- |
| **Tier 1: Standard Issue** | Free (Default) | Unlocked by Account Rank 10 | Factory military configuration for all 4 mechanized platforms |
| **Tier 2: Field Refit** | `1,800 SS` + `2 ZPC` | 3 successful Sector Extractions | Unlocks alternate tactical sub-roles (e.g., *VF-04 Strider* ECM Stealth Pod vs. High-G Thruster Pack) |
| **Tier 3: Prototype Spec** | `4,500 SS` + `6 ZPC` | 10 Extractions or 2 Raid Clears | Unlocks dual-synergy co-op crew modules (e.g., *MCV-9 Anvil* dorsal Engineer remote-repair crane) |
| **Mastery Overhaul** | `10,000 SS` + `15 ZPC` | 50 Extractions in specific Frame | **Purely Cosmetic Masterwork:** Exposed glowing Zero-Point reactor housing, custom hydraulic audio & cockpit HUD |

> [!TIP]
> **Anti-Rage-Quit Extraction Insurance ("Blackbox Telemetry Pod"):** Every Operator carries an indestructible waist-mounted Blackbox. Even if a squad is wiped during Phase 3 (*Protocol Zero Collapse*), operators retain **35% of earned Salvage Scrap**, **100% of Match XP**, and **100% of discovered Aegis Credits**. Only physical **Zero-Point Cores** require live heli-tether/drop-ship extraction—preserving adrenaline-pumping stakes without punishing casual 9-to-5 players with total loss.

#### Dynamic Visual Battle-Scarring & Prestige Patina
Instead of sterile pristine skins, every Vanguard Frame tracks a **Persistent Hull Survival Streak**:
* **Streaks 1–5 Extractions:** Authentic orbital re-entry soot, micro-ricochet dents along frontal armor plates, and hydraulic grease streaks.
* **Streaks 6–15 Extractions:** Field-welded titanium patch plates, carbonized plasma scorch marks from survived railgun hits, and diegetic chalk/stencil kill tallies painted beneath the cockpit canopy by Hangar deck crews.
* **Streaks 25 / 50 / 100 Milestones:** Permanently unlocks **Combat-Forged Prestige Finishes** (*Tempered Damascus Titanium*, *Kessler Glassed Carbon*, and *Sovereign Gold-Tungsten Weld*). Players can toggle between *Live Battle-Scarred*, *Factory Fresh*, or *Locked Milestone Patina* freely in the Hangar UI.

---

### 1.3 Clan / Regiment Command Base & Meridian Orbital War Map

Solo and 4-stack squads can band together into **Regiments** of up to **64 Operators** (16 active 4-player squads) aboard a shared **Regiment Strike Cruiser** social command hub.

1. **Strike Cruiser Meta-Progression (Tiers I–V):** Members donate surplus **Salvage Scrap** and **Zero-Point Cores** to expand five cruiser wings:
   * *Tactical Holo-Deck:* Live 3D tactical replay table reviewing past match movement paths and engagements.
   * *Ballistic & Mech Proving Grounds:* Live-fire 4-player co-op testing arena with spawnable Iron Swarm targets to practice role combos.
   * *Quartermaster Research Lab:* Reduces Salvage Scrap refit costs by up to `10%` and unlocks Regiment-branded hull stencils and shoulder patches.
   * *Orbital Telemetry Array:* Unlocks weekly Regiment Contracts yielding bonus **War Medals** for Warbond progression.
2. **Weekly Galactic / Orbital Ring War Map ("The Meridian Campaign"):**
   * All player squads contribute in real time to a shared community war map spanning **18 contested sectors** of the shattered Meridian Orbital Ring (anchoring *Foundry Tartarus*, *Glassed Cosmodrome*, *Cryo-Vault Helios*, *Orbital Tether Aegis*, and *The Zero Core*).
   * Our Live-Ops Game Master team issues dynamic **7-Day Protocol Directives** (e.g., *"Extract 1,250,000 Zero-Point Cores from Cryo-Vault Helios before the Iron Swarm completes its Leviathan Assembly"*).
   * Community success permanently alters seasonal lore, unlocks global weekend modifiers (e.g., free experimental *VF-01 Bulwark* cooldown reductions across all unranked drops), and awards every participating player **45 War Medals**.

---

### 1.4 Ranked Competitive Ladder ("Protocol Trials")

Unlocked at **Account Rank 20** (plus Steam Guard / phone verification and 25 completed unranked Contested Drops), **Protocol Trials** is the pinnacle competitive 4-squad (`4v4v4vE`, 16-player) mode.

#### Skill Rating (SR) Calculation Formula
To reward tactical objective play and extraction survival over reckless kill-farming, match SR delta is calculated across four weighted components adjusted by Lobby MMR disparity:

$$\Delta\text{SR} = \left( W_{\text{Place}} + W_{\text{Extract}} + W_{\text{Combat}} + W_{\text{Objective}} - \text{EntryCost}_{\text{Tier}} \right) \times M_{\text{LobbyMMR}}$$

* **Squad Extraction & Placement ($W_{\text{Place}} + W_{\text{Extract}}$ — 55% weight):** Extracting alive with at least one Zero-Point Core guarantees positive SR up to Platinum Tier; full 4-man squad extraction grants a `+15%` Cohesion Bonus.
* **Tactical Combat Efficiency ($W_{\text{Combat}}$ — 25% weight):** Squad kills, assists, revives, and Vanguard Frame disables (equalized across all 4 roles so Overwatch Commanders and Engineers earn identical combat credit to Breachers for assists, repairs, and EW hacks).
* **Sector Control Objectives ($W_{\text{Objective}}$ — 20% weight):** Phase 2 orbital relay captures and high-value boss vault breaches.

#### Competitive Tiers, Population Distribution & Decay Rules

| Ranked Tier | SR Threshold | Target Pop. % | Match Entry Cost | Inactivity Decay Rule | Seasonal Prestige Rewards |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Iron Initiate** | `0 – 999 SR` | 18.0% | `0 SR` | None | Tier Emblem & 1,500 Salvage Scrap |
| **2. Bronze Vanguard** | `1,000 – 1,499 SR` | 24.0% | `-10 SR` | None | Bronze Weapon Charm & Emblem |
| **3. Silver Centurion** | `1,500 – 1,999 SR` | 23.0% | `-20 SR` | None | Silver Drop-Pod Decal & 50 War Medals |
| **4. Gold Praetorian** | `2,000 – 2,499 SR` | 17.0% | `-32 SR` | None | **Seasonal Praetorian Weapon Skin** + 75 War Medals |
| **5. Platinum Sentinel** | `2,500 – 2,999 SR` | 10.0% | `-45 SR` | `-25 SR/wk` after 14d idle | Platinum Visor Glow + VF-04 Ranked Decal |
| **6. Diamond Warden** | `3,000 – 3,499 SR` | 5.2% | `-60 SR` | `-50 SR/wk` after 10d idle | Diamond Drop-Pod Plasma Wake + 125 War Medals |
| **7. Master Sovereign** | `3,500 – 3,999 SR` | 2.3% | `-75 SR` | `-75 SR/wk` after 7d idle | **Animated Sovereign Mech Chassis Coating** |
| **8. Apex Archon** | `4,000+ SR` *(Top 500)* | 0.5% | `-95 SR` | `-100 SR/wk` (<5 games/wk)* | **Live Leaderboard Rank Stencil on Mech Hull** + Archon Title |

*\*Seasonal Reset & Decay Floor: Decay cannot demote a player below `2,500 SR` (Platinum IV floor) or `3,900 SR` for Apex Archons. At each 12-week seasonal rollover, players undergo a soft 1.5-tier compression reset alongside 5 placement matches.*

#### Squad-Queue Fairness & Anti-Smurf Safeguards
* **Premade Queue Parity:** Premade 4-player squads are matched strictly against other 4-stacks (or 3+1 stacks within a 90-second queue window). Mixed Solo/Duo squads receive a `+6%` Entry Cost discount when placed into lobbies containing full 4-stacks.
* **Party SR Disparity Cap:** In Platinum and above, premade squadmates must be within `500 SR` of one another (Master/Apex Archon queues require strict `300 SR` proximity) to eliminate boosting services.
* **Smurf Velocity Accelerator:** Accounts exhibiting anomalous performance telemetry (`>3.2 KDA`, `>68%` head/weak-point accuracy, and `>70%` extraction win rate across 4 consecutive games) trigger an automated **Uncertainty K-Factor Multiplier (`2.8x`)**, propelling alt accounts out of lower brackets within 6–8 matches while flagging hardware IDs for Easy Anti-Cheat / VAC behavioral review.

---

## 2. In-Game Economy & Ethical High-Converting Monetization

### 2.1 Triple-Currency Sink-and-Source Architecture

Our economy isolates **combat progression currencies** from **monetized identity currencies** via a rigid one-way firewall, supplemented by **War Medals (WM)** as the universal Warbond unlock token.

```mermaid
flowchart LR
    subgraph Sources["Gameplay & Store Sources"]
        S1["Contested Drops & Co-op Raids\n(22-28 Min Sessions)"]
        S2["Meridian War Map Directives\n& Daily Role Orders"]
        S3["Orbital High-Risk Vaults\n(In-Mission Scavenging)"]
        S4["Steam Store Purchase\n(Fiat USD / Regional PPP)"]
    end

    subgraph Currencies["Player Wallet (Zero P2W Firewall)"]
        C1["Salvage Scrap (SS)\nSoft Earned Currency"]
        C2["Zero-Point Cores (ZPC)\nEndgame Extracted Currency\n(Hard Cap: Non-Purchasable)"]
        C3["War Medals (WM)\nProgression Tokens\n(Cap: 250 Held)"]
        C4["Aegis Credits (AC)\nPremium Currency\n($1.00 = 100 AC)"]
    end

    subgraph Sinks["Healthy Economic Sinks"]
        K1["Weapon Sidegrades &\nBallistic Tuning Bench"]
        K2["Vanguard Frame Chassis\nModules & Prestige Refits"]
        K3["Regiment Strike Cruiser\nShared Wing Upgrades"]
        K4["Non-Expiring Tactical\nWarbonds (1,000 AC)"]
        K5["Quartermaster Storefront\n(Direct Cosmetics Only)"]
    end

    S1 -->|"450-1,100 SS / match"| C1
    S1 -->|"1-8 ZPC / extraction"| C2
    S1 -->|"6-14 WM / match"| C3
    S2 -->|"15-45 WM"| C3
    S3 -->|"10-30 AC per cache\n(Max 350 AC/week)"| C4
    S4 -->|"500 - 6,500 AC Packs"| C4

    C1 --> K1
    C1 --> K2
    C1 --> K3
    C2 --> K2
    C2 --> K3
    C4 -->|"Unlocks Warbond Track"| K4
    C4 --> K5
    C3 -->|"Claims Items Inside\nUnlocked Warbonds"| K4
    K4 -.->|"300 AC Rebate\nper Warbond"| C4
```

#### Complete Currency Telemetry & Anti-Inflation Controls

| Currency | Earn Rate (Active Play) | Wallet Cap | Primary Sinks | Real-Money Purchasable? | Anti-Exploit / Anti-Inflation Valve |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Salvage Scrap (`SS`)** | `1,600 – 2,400 SS / hr` | `100,000 SS` | Attachments, Ballistic Tuning, Frame Tier 2–3 Refits, Regiment Donations | **NO (Strictly Earned)** | Surplus SS funnels into Regiment Strike Cruiser community wings & seasonal Prestige hull finishes |
| **Zero-Point Cores (`ZPC`)** | `2 – 6 ZPC / hr` *(requires extraction or Raid clear)* | `150 ZPC` | Vanguard Frame Chassis Modules, Mastery Overhauls, Regiment Beacons | **NO (Strictly Earned)** | Requires physical extraction; prevents passive AFK farming |
| **War Medals (`WM`)** | `20 – 32 WM / hr` *(matches + daily orders)* | `250 WM` | Unlocking pages & reward nodes inside owned Tactical Warbonds | **NO (Play-to-Claim)** | Hard `250 WM` cap prevents veteran players from instantly auto-completing new Warbonds on Day 1 without playing |
| **Aegis Credits (`AC`)** | `60 – 120 AC / hr` via encrypted orbital bunkers | Unlimited | Non-Expiring Tactical Warbonds (`1,000 AC`), Quartermaster Cosmetics | **YES (`$1.00 = 100 AC`)** | **Weekly Field Scavenge Cap (`350 AC/wk`)** + requires squad co-op dual-key bunker breach & match completion (eliminates solo bot/quit-farming exploits) |

> [!NOTE]
> **Why Earnable Premium Currency Drives *Higher* Lifetime Revenue:** Allowing players to scavenge up to `350 AC/week` in-game (plus `700 AC` inside the free Launch Warbond and `300 AC` rebates per Premium Warbond) eliminates the psychological friction between "non-payers" and "payers." When a player naturally accumulates `650 AC` through normal gameplay, their resistance to spending **$4.99 (`500 AC`)** to immediately unlock a new `$9.99 (1,000 AC)` Warbond drops dramatically—converting traditional non-spenders into high-retention repeat buyers while generating overwhelmingly positive Steam word-of-mouth.

#### Aegis Credit (AC) Pack Pricing — Zero Odd-Currency Dark Patterns
Unlike predatory storefronts that sell `850` or `1,100` currency packs to force leftover balances for `1,000`-cost items, our **1,000 AC Pack costs exactly $9.99 USD**—a 1:1 transparent match for any Tactical Warbond.

| Aegis Credit SKU | Base AC | Bonus AC | Total AC | Price (USD) | Effective Bonus % | Primary Buyer Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Tactical Top-Up** | 500 AC | +0 AC | **500 AC** | **$4.99** | 0% | Topping off scavenged AC to grab a Warbond or Drop-Pod trail |
| **Warbond Standard Pack** | 1,000 AC | +0 AC | **1,000 AC** | **$9.99** | **Exact 1:1 Match** | Direct 1-click purchase of 1 Non-Expiring Tactical Warbond |
| **Squad Vanguard Pack** | 2,000 AC | +200 AC | **2,200 AC** | **$19.99** | +10% | 2 Warbonds OR 1 Legendary Mech Skin + Voice Pack |
| **Commander Reserve** | 3,500 AC | +450 AC | **3,950 AC** | **$34.99** | +13% | Catching up on 3–4 Warbonds + Quartermaster Cosmetics |
| **Archon Armory Vault** | 5,000 AC | +900 AC | **5,900 AC** | **$49.99** | +18% | High-affinity collectors & seasonal Regiment leaders |

---

### 2.2 Non-Expiring Tactical Warbonds ($9.99 / 1,000 AC)

Expiring Battle Passes punish players for having jobs, exams, or playing other games—creating "sunk-cost resentment" where a player who misses two weeks of a season quits the game permanently rather than buying the next pass. **IRONBOUND: PROTOCOL ZERO** replaces expiring passes with **Permanent Tactical Warbonds**.

* **100% Permanent Catalog:** Once released, a Tactical Warbond stays in the Warbond Archive forever. A new Steam buyer joining during a Year-2 Steam Summer Sale is greeted by **9+ distinct thematic Warbonds** (*Founders of Meridian*, *Cryo-Breachers*, *Kestrel Black-Ops*, *Foundry Siege Corps*, etc.) they can purchase and progress through in any order they choose.
* **Included Free Launch Warbond (*"Protocol Initiate"*):** Every $34.99 Standard Edition includes an 8-page foundational progression Warbond (`0 AC` unlock cost) containing 8 tactical armor rigs, 4 Vanguard Frame patterns, emotes, banners, and **`700 AC` in free premium currency milestones**.
* **Premium Warbond Anatomy (`1,000 AC` / `$9.99 USD` — Released Every 6 Weeks):**
  * **3 Pages / 24 Total Reward Nodes** unlocked by spending **War Medals (`420 WM` total to complete, ~16–20 hours of gameplay)**.
  * **2 Complete Operator Armor Sets** (Helmet, Chest Rig, Exo- Cape/Pack across distinct faction aesthetics).
  * **1 Full Vanguard Frame Chassis Coating & Decal Kit** (for *VF-01 Bulwark*, *VF-04 Strider*, or *MCV-9 Anvil*).
  * **2 Custom Weapon Blueprints** *(Pre-styled tactical receivers with custom holo-reticles and tracer colors; the exact mechanical attachment combinations are simultaneously unlockable for free via Operator Rank challenges—zero paywalled gameplay items).*
  * **1 Synchronized Squad Drop-Pod Re-Entry Trail + 1 Tactical Execution Animation + 1 A.E.G.I.S. Comms Filter / Clan Banner Set.**
  * **`300 AC` Built-In Rebate (`3 × 100 AC` nodes across Pages 1–3):** Reduces net effective cost to **`700 AC` ($6.99)** for players who complete the track!

---

### 2.3 Cosmetic Storefront ("The Quartermaster Exchange")

The **Quartermaster Exchange** offers curated, lore-authentic military sci-fi cosmetics (strictly respecting `@art-uiux-lead`'s *"Tactical Brutalism / Orbital Military Industrial"* aesthetic—**zero immersion-breaking neon cartoon mascots** that compromise 50m+ silhouette readability). No RNG loot boxes exist anywhere in the game.

| Cosmetic Category | Price Range (AC / USD) | Silhouette & Fair-Play Guardrail | Visual & Experiential Appeal |
| :--- | :--- | :--- | :--- |
| **Vanguard Frame Legendary Skins** | `1,200 – 1,600 AC` ($12–$16) | Preserves exact hitbox & glowing weak-point radiator vents | Reactive thermal vents, custom cockpit boot-up sequence, industrial hull geometry (*VF-01 "Tartarus Slag-Breaker"*) |
| **Operator Tactical Rig Sets** | `800 – 1,200 AC` ($8–$12) | Enforces role backpack/silhouette markers for enemy readability | Faction-specific armor plating (*Aegis Orbital Shock*, *Kestrel Recon Ghost*) |
| **Squad Drop-Pod Atmospheric Trails** | `500 – 700 AC` ($5–$7) | Visible only during orbital insertion & initial landing blast | *Amber Plasma Wake*, *Kessler Ion Lightning*, *Cryo-Vapor Entry* (if Squad Leader equips, option to sync all 4 pods!) |
| **A.E.G.I.S. HUD Voice & Comms Packs** | `600 AC` ($6) | Client-side + squad radio flavor only; identical tactical callout latency | Alternate military voice personas & cassette-futurist analog radio squelch profiles for Overwatch tactical callouts |
| **Weapon Blueprints & Tracer Kits** | `600 – 900 AC` ($6–$9) | Identical zero-sum ballistic stats to free workbench equivalents | Custom machined titanium receivers, diegetic ammo counters, subtle muzzle flash & tracer tints |
| **Tactical Executions & Hangar Stances** | `500 AC` ($5) | Fixed `2.10s` execution lock duration across all animations (no fast-kill P2W) | Brutal CQB takedowns (EMP knife overload, wrist-grapple slam) & post-match MVP squad poses |
| **Regiment Banners & Cruiser Liveries** | `400 – 800 AC` ($4–$8) | Displayed in Hangar, Scoreboards, and captured Sector Holo-Flags | High-contrast geometric vector emblems, metallic trims, and Strike Cruiser exterior hull markings |

---

### 2.4 Steam Editions & Global Regional Pricing Strategy

To maximize both Tier-1 revenue and global matchmaking liquidity across emerging territories, **IRONBOUND: PROTOCOL ZERO** launches with two clear SKUs priced using **Valve's Multi-Variable / Purchasing Power Parity (PPP)** benchmarks:

* **Standard Edition (`$34.99 USD`):** Full game access (all Contested Drop sectors, Co-op Siege Raids, Protocol Trials Ranked, Gemini Live A.E.G.I.S. Voice Overwatch, and the 8-page Free *"Protocol Initiate"* Warbond).
* **Vanguard Commander Deluxe Edition (`$49.99 USD` — $66+ standalone value):** Full game + **1 Premium Tactical Warbond Token** (`1,000 AC` value, redeemable on Season 1 *"Founders of Meridian"* or any future Warbond) + **"Obsidian Bastion" VF-01 Bulwark Siege Mech Skin** + **"Kessler Veteran" Amber Drop-Pod Trail** + **"Command Overwatch" A.E.G.I.S. Voice Pack** + **"First Drop" Animated Title** + Digital Artbook & Original Synth-Industrial Soundtrack. *(Standalone Deluxe Upgrade DLC available permanently at **$17.99 USD**).*

#### Global Steam Regional Pricing Matrix (PPP-Calibrated for CCU Liquidity)

| Steam Pricing Region / Currency | Standard Edition | Vanguard Commander Deluxe | % of Base USD | Strategic Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **United States (`USD`)** | **$34.99** | **$49.99** | 100% | Sweet-spot AA+ impulse price for 4-friend squad adoption |
| **Eurozone (`EUR`)** | **€34.99** | **€49.99** | ~108% *(incl. VAT)* | Standard European parity psychological threshold |
| **United Kingdom (`GBP`)** | **£29.99** | **£42.99** | ~107% *(incl. VAT)* | Keeps Standard Edition cleanly under the £30 psychological barrier |
| **MENA-USD (`USD_MENA` — Turkey, Egypt, North Africa, Levant)** | **$15.99** | **$22.99** | **45.7%** | Avoids the "Default USD 0% Conversion Trap"; unlocks massive Turkish/MENA tactical shooter player pools for EU/MENA servers |
| **GCC Gulf States (`AED` / `SAR`)** | **AED 105 / SAR 109** | **AED 149 / SAR 155** | ~82% | Tailored to higher GCC purchasing power while remaining competitive vs. $70 AAA releases |
| **LATAM-USD (`USD_LATAM` — Argentina, Andean/Central America)** | **$14.99** | **$21.99** | **42.8%** | Converts high-volume LATAM wishlists into active SA-East server matchmaking liquidity |
| **Brazil (`BRL`)** | **R$ 94.99** | **R$ 134.99** | ~48% | Sub-R$100 psychological sweet spot for Brazil's hardcore FPS/extraction community |
| **CIS-USD (`USD_CIS`)** | **$16.99** | **$24.99** | **48.6%** | Captures core PC tactical/extraction audience across Eastern Europe & Central Asia |
| **Mainland China (`CNY`)** | **¥128** | **¥188** | ~51% | Proven Steam China sweet spot (matching breakout co-op/mech hits) |
| **South Asia (`USD_SASIA`) & SEA (`PHP`/`IDR`/`VND`/`THB` eq.)** | **$12.99 – $16.99** | **$18.99 – $24.99** | **37% – 48%** | Populates Singapore / APAC 60Hz dedicated servers during off-peak hours |
| **Japan (`JPY`) & South Korea (`KRW`)** | **¥3,980 / ₩38,500** | **¥5,680 / ₩54,800** | ~78% – 82% | Strong mech/tactical affinity markets (Armored Core / Apex / PUBG crossover audience) |

*(Note: In-game Aegis Credit packs mirror regional PPP adjustments capped at a `45%` maximum discount floor via bound Steam Wallet authentication so cross-region arbitrage/gifting exploits are impossible.)*

---

### 2.5 3-Year Revenue, ARPDAU, Conversion & LTV Forecast Model

The financial forecast models three distinct commercial trajectories across Years 1–3 (**36 months post-1.0 launch**). Notice how **Non-Expiring Warbonds** cause Live-Ops MTX revenue share and ARPDAU to **increase** from Year 1 to Year 3 as the permanent Warbond catalog grows from 2 tracks at launch to **20+ non-expiring tracks by Year 3**.

```mermaid
xychart-beta
    title "3-Year Cumulative Gross Revenue by Scenario ($ Millions USD)"
    x-axis ["Conservative (650k Units)", "Base Target (1.70M Units)", "Breakout Hit (4.75M Units)"]
    y-axis "Gross Revenue ($M USD)" 0 --> 220
    bar [15.81, 42.55, 125.05]
    bar [20.80, 63.30, 211.41]
```
*(Bar 1 = Cumulative Box & Deluxe Sales; Bar 2 = Total Gross Revenue incl. Warbonds & Quartermaster MTX).*

#### Detailed 3-Year P&L, Engagement & Unit Economics Table

| Financial & Engagement Metric | Conservative Scenario *(Niche Tactical Hit)* | Base Target Scenario *(250k+ Wishlist Plan)* | Breakout Scenario *(Viral Squad Phenomenon)* |
| :--- | :--- | :--- | :--- |
| **Pre-Launch Steam Wishlists** | 140,000 | **280,000** *(Target Gate: 250k+)* | 600,000+ |
| **Deluxe Edition ($49.99) Attach Rate** | 16.0% | **22.0%** | 28.0% |
| **Year 1 Units Sold** | 350,000 | **850,000** | 2,400,000 |
| **Year 2 Units Sold** *(Seasonal Drops + 20–30% Sales)* | 180,000 | **500,000** | 1,400,000 |
| **Year 3 Units Sold** *(Evergreen Catalog + 35% Sales)* | 120,000 | **350,000** | 950,000 |
| **3-Year Cumulative Units Sold** | **650,000** | **1,700,000** | **4,750,000** |
| **Blended Global Gross Box Rev / Unit (Y1 / Y2 / Y3)** *(after regional PPP & Deluxe mix)* | $27.50 / $22.00 / $18.50 | **$28.50 / $23.00 / $19.50** | $29.50 / $24.50 / $21.00 |
| **Average Daily Active Users (DAU: Y1 / Y2 / Y3)** | 14,000 / 11,000 / 8,500 | **38,000 / 34,000 / 28,000** | 125,000 / 110,000 / 90,000 |
| **Monthly MTX Payer Conversion (% of MAU: Y1 / Y2 / Y3)** | 14.0% / 15.5% / 16.0% | **18.5% / 21.0% / 22.5%** | 24.0% / 26.5% / 28.0% |
| **Lifetime MTX Payer Attach (% of All Buyers)** | 34.0% | **46.0%** | 58.0% |
| **Live-Ops MTX ARPDAU (Y1 / Y2 / Y3)** | $0.38 / $0.42 / $0.44 | **$0.52 / $0.58 / $0.62** | $0.68 / $0.74 / $0.78 |
| **Year 1 Gross Revenue** *(Box + MTX)* | $9.63M + $1.94M = **$11.57M** | $24.23M + $7.21M = **$31.44M** | $70.80M + $31.03M = **$101.83M** |
| **Year 2 Gross Revenue** *(Box + MTX)* | $3.96M + $1.69M = **$5.65M** | $11.50M + $7.20M = **$18.70M** | $34.30M + $29.71M = **$64.01M** |
| **Year 3 Gross Revenue** *(Box + MTX)* | $2.22M + $1.37M = **$3.59M** | $6.83M + $6.34M = **$13.16M** | $19.95M + $25.62M = **$45.57M** |
| **3-Year Total Gross Box Revenue** | **$15.81M** (`76.0%`) | **$42.55M** (`67.2%`) | **$125.05M** (`59.2%`) |
| **3-Year Total Gross Live-Ops MTX Revenue** | **$4.99M** (`24.0%`) | **$20.75M** (`32.8%`) | **$86.36M** (`40.8%`) |
| **3-Year Cumulative Gross Revenue** | **$20.80M** | **$63.30M** | **$211.41M** |
| **3-Year Net Studio Revenue** *(after Valve 30%/25%/20% tiered share + ~5% VAT/refunds)* | **~$14.85M** | **~$47.60M** | **~$165.80M** |
| **3-Year Gross LTV per Player** *(Box + MTX)* | **$32.00** *($24.32 + $7.68)* | **$37.23** *($25.03 + $12.20)* | **$44.51** *($26.33 + $18.18)* |

*Mathematical Verification Note: In every scenario and year, $\text{Gross MTX Revenue} = \text{Avg DAU} \times 365 \times \text{ARPDAU}$ and $\text{Gross Box Revenue} = \text{Units Sold} \times \text{Blended Global Gross Box Price}$. Valve's Steam revenue share automatically steps down from `30%` on the first `$10M` to `25%` (`$10M–$50M`) and `20%` above `$50M`, substantially boosting net margins in Base and Breakout cases.*

---

## 3. Steam Go-To-Market, Wishlist & Live-Ops Roadmap

### 3.1 Steam Store Page Conversion & Algorithmic Optimization

Steam's recommendation engine clusters new releases based on **Tag Similarity**, **Capsule Click-Through Rate (CTR)**, **Wishlist Velocity**, and **Demo Median Playtime**. Our store page is engineered from Day 1 to trigger algorithmic cross-promotion on the store pages of *Helldivers 2*, *ARC Raiders*, *Warhammer 40,000: Space Marine 2*, *Hunt: Showdown 1896*, and *Titanfall 2*.

#### 1. Priority Steam Tag Architecture (Ordered by Algorithmic Weight)
1. `Extraction Shooter` *(High-intent core genre anchor)*
2. `Mechs` *(High-conversion visual & mechanical differentiator)*
3. `Tactical` *(Attracts 18–30 hardcore PC squad audience)*
4. `Co-op` & 5. `Online Co-Op` *(Broadens funnel to PvE siege raid friend groups)*
6. `PvPvE` *(Sets crystal-clear Contested Drop expectations — prevents mismatched reviews)*
7. `Multiplayer` & 8. `Team-Based`
9. `Sci-Fi` & 10. `Shooter`
11. `Vehicular Combat` *(Captures *MCV-9 Anvil* & *VF-01 Bulwark* combined-arms fans)*
12. `Strategy` *(Captures Overwatch Commander & Gemini Live tactical voice players)*
13. `Destruction` *(Highlights UE5 Chaos tactical cover destruction)*
14. `Military` & 15. `Action`

#### 2. Capsule CTR Strategy (Targeting `7.5% – 9.5%` CTR vs. `4.2%` Steam Median)
* ** Micro-Scale Readability (`231×87px` Small Capsule Rule):** Most indie/AA capsules fail because dark sci-fi armor blends into dark backgrounds. Our capsule places the towering **VF-01 "Bulwark" Heavy Siege Mech** backlit by a **Hazard Amber (`#F59E0B`)** orbital ring fracture against deep **Obsidian Steel (`#0B0E14`)**, flanked by **Tactical Cyan (`#06B6D4`)** visor optics of a 4-operator squad. Even at thumbnail size, a browsing player instantly reads: **"Squad + Giant Tactical Mech + High-Stakes Sci-Fi Combat."**
* **Iterative A/B Impression Testing:** Utilizing Steamworks UTM & Store Traffic Breakdown across 3 regional festival beats prior to Next Fest to test three capsule compositions (Mech-Dominant vs. 4-Squad Breach vs. Orbital Ring Destruction) and lock the highest-converting asset.
* **Above-the-Fold Short Description Formula:** Zero lore dumps in the first 300 characters. Strictly action verbs and USP hooks:
  > *"Drop into a shattered orbital ring with your 4-player tactical squad. Pilot heavy Vanguard Frame mechs, command real-time AI voice overwatch, outmaneuver rival squads and rogue machine swarms, and extract priceless Zero-Point Cores. Zero expiring passes. Zero pay-to-win."*

#### 3. 60-Second Gameplay Trailer Beat Sheet ("HUD-On Action Within 3.0 Seconds")
Steam trailer analytics confirm 45% of viewers drop off within 6 seconds if shown studio logos or slow cinematic text fades. Our primary trailer auto-plays directly into visceral in-engine gameplay:

| Timestamp | Visual & Audio Beat | Conversion Purpose |
| :--- | :--- | :--- |
| **`0:00 – 0:04`** | **Cold-Open Orbital Insertion:** 4 drop-pods slam through atmospheric debris into *Foundry Tartarus* at 60 FPS; cockpit hatches blow open into active crossfire. | Immediate visceral hook; establishes 4-player co-op scale in <4s. |
| **`0:04 – 0:18`** | **Tactical Gunplay & Cross-Role Combo:** HUD-on firefights showing directional armor shattering; Recon drone laser-paints an enemy APC -> Engineer & Overwatch execute a synchronized rail-mortar breach. | Proves crisp gunplay, fast TTK, and deep 4-role tactical synergy. |
| **`0:18 – 0:34`** | **Mechanized Escalation:** A *VF-01 Bulwark Siege Mech* hot-drops onto the bridge, shielding infantry behind its kinetic barrier while shredding an Iron Swarm Goliath through destructible concrete columns. | Delivers the "Wait, you pilot mechs with your squad?!" viral clip moment. |
| **`0:34 – 0:47`** | **Gemini Live A.E.G.I.S. Voice Overwatch:** Live player comms (*"AEGIS, scan east airlock and drop orbital smoke on our extraction!"*) answered instantaneously in full-duplex by A.E.G.I.S. tactical comms + real-time orbital smoke barrage. | Showcases industry-first next-gen tactical AI immersion. |
| **`0:47 – 0:55`** | **Protocol Zero Collapse & Fair-Play Pledge:** Zero-G tether extraction shootout cutting to bold Hazard Amber title card: **`NO EXPIRING WARBONDS. NO PAY-TO-WIN. EARN EVERY EDGE.`** | Directly addresses 18–30 gamer skepticism; triggers instant trust & social sharing. |
| **`0:55 – 1:00`** | **Endslate CTA:** Official **IRONBOUND: PROTOCOL ZERO** emblem, Steam Deck Verified target badge, **"WISHLIST NOW & PLAY THE STEAM NEXT FEST DEMO."** | Clear conversion call-to-action. |

---

### 3.2 Pre-Launch Wishlist Acquisition Funnel (250,000+ Target Gate)

To unlock Steam's **"Popular Upcoming"** front-page banner and achieve sustainable matchmaking liquidity across all global regions at 1.0 launch, our marketing campaign is reverse-engineered around a **280,000 Pre-Launch Wishlist Target** (providing a +12% safety buffer above our **250,000 mandatory launch gate**).

```mermaid
flowchart LR
    P1["T-9 Months\nReveal Trailer &\nCreator Briefing\n35,000 WL"] --> P2["T-6 Months\nClosed Tactical Alpha\n(1+3 Squad Key Tree)\n85,000 WL"]
    P2 --> P3["T-3 Months\nOpen Contested Beta\n(48h Stress Test + Drops)\n155,000 WL"]
    P3 --> P4["T-6 Weeks\nSteam Next Fest\nHeadline Demo Push\n280,000+ WL"]
    P4 --> P5["Launch Week\n$100k Creator Squad\nInvitational + 1.0 Drop\n140k+ Wk-1 Units"]
```

| Campaign Phase | Timing | Execution Mechanics & Viral Growth Loops | Incremental Wishlists | Cumulative Wishlists | Key Conversion KPI Gate |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Reveal & Store Live** | `T-9 Months` | Gameplay Reveal Trailer during PC Gaming Show / IGN showcase; press hands-on preview of Gemini Live A.E.G.I.S. Overwatch + Mech combat. | `+35,000` | **35,000** | Store CTR `>= 7.0%`; Follower-to-Wishlist ratio `1:7.5` |
| **2. Closed Tactical Alpha** | `T-6 Months` | **NDA-Free Steam Playtest (`15,000` initial invites)** powered by a **"Squad Chain Referral"**: every accepted player unlocks **3 friend invite keys** after completing 2 drops (`60,000` total testers). Clipping contest on TikTok/YouTube Shorts/Reddit. | `+50,000` | **85,000** | Median Alpha playtime `>= 3.2 hrs`; D3 Retention `>= 48%` |
| **3. Open Contested Beta** | `T-3 Months` | **72-Hour Open Weekend Stress Test** (60Hz server scaling + Ranked *Protocol Trials* preview on *Foundry Tartarus* & *Cryo-Vault Helios*). Twitch Drops enabled; Beta participants earn permanent *"Meridian Vanguard"* mech stencil for 1.0. | `+70,000` | **155,000** | Peak Beta CCU `>= 28,000`; Server crash-free session rate `>= 99.2%` |
| **4. Steam Next Fest Push** | `T-6 Weeks` | **Polished 2-Sector Vertical Slice** (*Foundry Tartarus* Contested Drop + 4-player Co-op Mini-Raid + *VF-01 Bulwark* & *VF-04 Strider* playable). 24/7 pinned developer & creator squad livestreams on Steam Store Page. | `+125,000` | **280,000+** *(Exceeds 250k Gate)* | **Top 10 Most-Played Next Fest Demo**; Demo-to-Wishlist conversion `>= 24%` |
| **5. 1.0 Launch Week** | `Launch (W1)` | `10%` Launch Week Loyalty Discount (`$31.49` Standard / `$44.99` Deluxe for 7 days) + **$100,000 Creator Squad Invitational** + Steam Front-Page *New & Trending* takeover. | `14.5%` W1 WL Conv. + `2.5x` Organic | **~142,000 W1 Units** *(850k Y1 Base Path)* | Steam Review Score **`>= 86% Very Positive`**; Peak Launch CCU `>= 75,000` |

---

### 3.3 Launch Week Ignition: The "$100,000 Protocol Zero Creator Squad Invitational"

Because **IRONBOUND: PROTOCOL ZERO** is built around 4-player role synergy, solo-streamer sponsorships underperform compared to **full 4-creator squad rivalries** where four overlapping audiences watch simultaneous multi-POV comms chaos.

* **Format (Launch Day +2 & +3 — Peak Friday/Saturday Window):**
  * **16 Invited 4-Player Creator Squads (64 Creators across NA, EU, LATAM, MENA, and APAC)** mixing tactical extraction titans, FPS IGLs, and high-energy co-op squads.
  * **Stage 1 (PvPvE Contested Drop Gauntlet — $65,000 Prize Pool):** 4 custom tournament lobbies battling across *Foundry Tartarus*, *Glassed Cosmodrome*, and *Orbital Tether Aegis* scored on Zero-Point Core extractions and Vanguard Frame eliminations.
  * **Stage 2 (World-First Co-op Raid Speedrun — $35,000 Bounty):** Head-to-head race through Endgame Raid ***The Zero Core***, forcing squads to master A.E.G.I.S. Gemini Live voice callouts and *MCV-9 Anvil* / *VF-01 Bulwark* crew coordination live in front of 250,000+ concurrent Twitch/YouTube/Steam viewers.
* **Viewer-to-Buyer Conversion Hooks:**
  1. **Tiered Twitch & Steam Broadcast Drops:** Watch 60m (*"Telemetry Pulse"* Weapon Charm), 120m (*"Orbital Caution"* Hazard Amber Drop-Pod Smoke), 180m (`150 War Medals` head-start voucher).
  2. **In-Client "Recruit Your Fireteam" Launch Mission:** Any 1.0 owner who squads up with 1–3 friends on their Steam Friends list during Launch Month earns `+25% Bonus Role Mastery XP` and unlocks the synchronized **4-Man "Iron Brotherhood" Hangar Formation Banner**—turning every solo purchaser into an active evangelist recruiting their Discord group.

---

### 3.4 Year 1 Seasonal Live-Ops Calendar (Seasons 1 – 4)

Post-launch retention runs on a predictable, high-cadence **12-Week Seasonal Heartbeat** split into a **Major `.0` Season Launch** and a **Week-6 `.5` Mid-Season Reinforcement Update**.

> [!IMPORTANT]
> **Zero Community Fragmentation Guarantee:** 100% of playable maps, Co-op Siege Raids, Vanguard Frame variants, weapons, enemies, and Meridian Galactic War events are **permanently free for all owners**. Monetization comes exclusively from **2 Non-Expiring Tactical Warbonds per Season (`$9.99` each)** and fresh Quartermaster cosmetic drops.

| Season & Window | Narrative & Meridian War Arc | Free Gameplay Content (100% All Players) | Non-Expiring Warbonds ($9.99 / 1,000 AC Each) | Ranked & Live Event Beats |
| :--- | :--- | :--- | :--- | :--- |
| **Season 1: *Shattered Meridian***<br>*(Months 1 – 3 / Launch)* | Initial Kessler Shatter scramble; Aegis Vanguard & Kestrel PMCs clash over the 5 core sectors while Iron Swarm awakens. | • **5 Launch Sectors/Maps** (*Foundry Tartarus*, *Glassed Cosmodrome*, *Cryo-Vault Helios*, *Orbital Tether Aegis*, Raid: *The Zero Core*)<br>• **4 Signature Machines** (*VF-01*, *VF-04*, *MCV-9*, *Goliath/Drones*)<br>• *Mid-Season 1.5:* Night-Blackout Weather Variant + Hardcore Raid Mode | • **Free Launch Warbond:** *Protocol Initiate* (`0 AC`, 8 pages, `700 AC` reward)<br>• **Warbond #01 (W1):** *Founders of Meridian*<br>• **Warbond #02 (W7):** *Tartarus Slag-Corps* | • *Protocol Trials* Season 1 Ladder Kickoff<br>• `$100k` Creator Invitational (W1)<br>• Community Directive: *Operation Cinder Lock* (W8) |
| **Season 2: *Kestrel Uprising***<br>*(Months 4 – 6)* | Rogue Kestrel Syndicate hijacks orbital rail-shipyards, deploying stealth EW jammer towers across the outer ring. | • **New Contested Map:** *Sector 05: Shipyard Vespera* (Zero-G drydock bays)<br>• **New Mechanized Variant:** *VF-06 "Specter"* Electronic-Warfare Light Mech<br>• **2 New Base Weapons** (Free Mastery unlock)<br>• *Mid-Season 2.5:* Regiment vs. Regiment War Leaderboard | • **Warbond #03 (M4):** *Kestrel Black-Ops* (Stealth/Cyber-EW rigs)<br>• **Warbond #04 (M5.5):** *Zero-G Breachers* (EVA vacuum-armored sets) | • *Protocol Trials* S2 Soft Reset & Sovereign Mech Skin<br>• **Steam First Major Sale (`-20%` / `$27.99`)** synced with S2 trailer |
| **Season 3: *Iron Eclipse***<br>*(Months 7 – 9)* | The Autonomous Iron Swarm launches a self-replicating dreadnought tendril into the ring's solar collector array. | • **New 8-Player Co-op Siege Raid:** *The Swarm Forge* (Multi-stage boss Leviathan)<br>• **New Contested Map:** *Sector 06: Solar Array Icarus* (Dynamic solar-flare radiation sweeps)<br>• **New Squad Support Hardware:** Heavy Orbital Rail-Turret Call-In | • **Warbond #05 (M7):** *Solaris Hazmat Guard* (Thermal-shielded armor & plasma trails)<br>• **Warbond #06 (M8.5):** *Swarm-Hunter Trophy Kits* (Armor grafted with Iron Swarm plating) | • *Protocol Trials* S3 Ladder<br>• **Free Steam Play Weekend #1** + `-25%` Sale (`$26.24`) driving massive mid-year CCU surge |
| **Season 4: *Zero Horizon***<br>*(Months 10 – 12 / Year 1 Finale)* | Meridian's central gravity anchor destabilizes; parts of the shattered ring crash toward planetary low-orbit atmospheric burn. | • **New Contested Map:** *Sector 07: Falling Bastion* (Dynamic atmospheric re-entry tilt events)<br>• **New Heavy Crew Vehicle:** *MCV-12 "Colossus"* Dual-Turret Siege Crawler<br>• **Hangar Prestige 2.0:** Strike Cruiser Trophy Hall & Year-1 Replay Vault | • **Warbond #07 (M10):** *Orbital Drop Shock Veterans*<br>• **Warbond #08 (M11.5):** *First Anniversary Archon Collection* | • *Protocol Trials* Year-1 World Championship Qualifier<br>• **1-Year Anniversary Festival** (`-30%` Steam Feature Banner + Returning Veteran `200 AC` Gift) |

---

## 4. Summary Verification Matrix (Cross-Swarm Alignment Check)

To ensure seamless alignment across `@market-director`, `@combat-architect`, `@art-uiux-lead`, `@tech-live-ops`, and `@verifier`, all parameters in this specification adhere strictly to the studio master baseline:

| Cross-Swarm Parameter | Locked Specification Value | Verified Alignment |
| :--- | :--- | :--- |
| **Official Title** | **IRONBOUND: PROTOCOL ZERO** | Matches `01` – `05` |
| **Platform & Audience** | PC / Steam (Windows + Steam Deck Verified), Ages 18–30, 100% English | Matches `01` – `05` |
| **Standard / Deluxe Price** | **$34.99 USD** Standard / **$49.99 USD** Vanguard Commander Deluxe (+ Valve PPP Regional Pricing) | Matches Shared Pillars |
| **Squad & Mode Structure** | 4-Player Squads (Breacher, Tactical Engineer, Recon/Cyber-EW, Overwatch Commander) in 16p `4v4v4vE` + 4–8p Co-op Raids | Matches `@combat-architect` |
| **Mechanized Hardware** | *VF-01 "Bulwark"*, *VF-04 "Strider"*, *MCV-9 "Anvil"*, *Autonomous Drone Swarms / Goliath Crawlers* | Matches `@combat-architect` |
| **Launch Maps Referenced** | *Foundry Tartarus*, *Glassed Cosmodrome*, *Cryo-Vault Helios*, *Orbital Tether Aegis*, Raid: *The Zero Core* | Matches `@combat-architect` |
| **Visual Palette & UI Tokens** | Obsidian Steel `#0B0E14`, Burnished Titanium `#E2E8F0`, Hazard Amber `#F59E0B`, Tactical Cyan `#06B6D4`, Crimson `#EF4444` | Matches `@art-uiux-lead` |
| **AI Voice Integration** | Gemini Live API bidirectional *A.E.G.I.S. Tactical Overwatch* featured in trailer, Overwatch role, and HUD Voice Packs | Matches `@tech-live-ops` |
| **Pre-Launch Wishlist Gate** | **280,000+ Projected** (exceeding **250,000+** Steam Next Fest gate) | Matches Brief #3 |
| **Monetization Integrity** | **0% Pay-to-Win**, Triple Currency (`SS` / `ZPC` / `AC` w/ `350 AC/wk` scavenge cap), **$9.99 Non-Expiring Warbonds** (`300 AC` rebate) | Matches Brief #3 |
