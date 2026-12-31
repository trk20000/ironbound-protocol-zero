# IRONBOUND: PROTOCOL ZERO
## Chapter 02 — Combat Mechanics, Squad Synergy, Mechanized Hardware & Level Design Architecture

**Document Classification:** Master Systems & Level Design GDD (Production Baseline v1.0)  
**Platform:** PC / Steam (Windows & Steam Deck Verified — 60Hz Dedicated UE5.5+ Servers)  
**Target Demographic:** Ages 18–30 Competitive & Co-op Tactical Action/Strategy Players  
**Genre:** Squad-Based Tactical Mechanized Extraction & Territory Warfare (16-Player 4v4v4vE Contested Drops & 4–8 Player Co-op Orbital Raid Operations)

---

## 0. Combat & Systems Design Pillars

**IRONBOUND: PROTOCOL ZERO** bridges the gap between high-lethality tactical shooters (*Hunt: Showdown 1896*, *ARC Raiders*, *Delta Force*) and combined-arms mechanized co-op spectacle (*Helldivers 2*, *Titanfall 2*, *Space Marine 2*). Every combat mechanic, squad tool, mechanized chassis, and map sector obeys four non-negotiable pillars:

1. **Lethal Precision Without Randomness:** Gunplay rewards positioning, recoil mastery, and armor-tier knowledge. There is zero random bullet bloom while aiming down sights (ADS) and zero Pay-to-Win (P2W) stat inflation across progression.
2. **Earned Mechanized Escalation:** Matches begin as tense, acoustic-driven infantry recon ops and escalate into full combined-arms mechanized warfare as **Vanguard Frames** and **Support Rigs** drop from orbit—yet infantry always retain lethal asymmetrical counterplay via verticality, CQB interiors, electronic warfare (EW), and weak-point part destruction.
3. **Hard Squad Interdependence:** A lone wolf with high mechanical aim loses to a coordinated 4-player squad executing cross-role combos (e.g., *Recon* laser-designation + *Engineer* top-attack rail-mortar, or *Breacher* EMP stun + *Overwatch* orbital kinetic strike).
4. **Tactical Brutalism & Environmental Agency:** Built on Unreal Engine 5.5 Chaos server-authoritative destruction, environments are active tactical instruments—operators breach bulkheads, vent molten slag into mechanized lanes, sever artificial gravity relays, and weaponize dynamic storms.

---

## 1. Core Combat & Tactical Loop

### 1.1 Moment-to-Moment Gunplay & Hybrid Ballistics

To achieve crisp responsiveness on 60Hz dedicated servers while preserving long-range ballistic skill expression across 1.2 km+ sectors, **IRONBOUND: PROTOCOL ZERO** uses a **Two-Regime Hybrid Ballistic Solver**:

* **Near-Field Hitscan Threshold (`0m – 25m`):** Within CQB interiors and breach distance, projectiles resolve instantaneously via server-rewind hitscan, eliminating sub-frame trade frustration in tight vault corridors.
* **Far-Field Physicalized Ballistics (`> 25m`):** Beyond 25 meters, rounds transition seamlessly into deterministic rigid-body projectiles subject to velocity drag, gravity drop ($g = 9.81\text{ m/s}^2$ standard; dynamically scaled to $3.43\text{ m/s}^2$ inside `0.35g` orbital fracture zones), and material penetration checks.

#### Three-Stage Deterministic Recoil & Handling Model
Weapons never apply random cone-of-fire bloom when ADS. Instead, firing applies camera + weapon-rig physical displacement across three readable phases:
1. **First-Shot Impulse (`Shot 1`):** Distinct vertical kick ($1.35\times$ base pitch) rewarding crisp tap-firing and burst discipline at 60m+.
2. **Sustained Pattern Curve (`Shots 2–12`):** Weapon-specific deterministic pitch/yaw spline (e.g., up-right into flat horizontal drift) learnable by dedicated players.
3. **Thermal Barrel Harmonic (`Shots 13+`):** Micro-oscillation along the horizontal axis proportional to weapon heat, mitigated by **Weapon Mounting/Bracing** (`-55%` pitch/yaw recoil when braced against waist-high cover, deployable shields, or APC hulls).

| Handling State / Action | Standard Carbine Timing | Modifiers & Tactical Rules |
| :--- | :--- | :--- |
| **ADS Transition (In / Out)** | `210 ms` / `170 ms` | PDWs `145 ms`; Anti-Materiel Rail Rifles `390 ms` |
| **Sprint-to-Fire** | `240 ms` | Tactical Sprint-to-Fire `320 ms`; Slide-Cancel into ADS `260 ms` |
| **Tactical Reload (Chambered)** | `2.05 s` | Staged reload checkpoints (magazine out, mag seated, bolt release) |
| **Dry Reload (Empty Mag)** | `2.65 s` | Retains partial progress if interrupted by vaulting or melee bash |
| **Active Cover Brace** | `120 ms` snap | Auto-engages or manual toggle on 0.9m–1.3m ledges & Breacher Shields |
| **Armor Plate Swap (1 Cell)** | `2.40 s` (`1.60 s` w/ Rig Tech aura) | Restores `50 Kinetic Armor`; operator can walk at `2.8 m/s` while plating |

---

### 1.2 Health, Armor Mitigation Math & TTK Curves

Every human Operator has a fixed **100 Core Health (HP)** pool paired with **Modular Kinetic Armor Plating** determined by their Squad Role rig (`50` to `125` Armor Points, divided into 50-point replaceable ceramic-composite cells, plus a partial 25-point heavy collar on Breacher/Overwatch).

#### Exact Ballistic Damage Equation
For any incoming projectile hitting an armored or unarmored body zone at distance $d$:

$$D_{\text{final}} = D_{\text{base}} \times M_{\text{range}}(d) \times M_{\text{zone}} \times \text{Clamp}\Big(1 - \max\big(0,\; A_{\text{rating}} - P_{\text{ammo}}\big) \times 0.18,\; 0.20,\; 1.00\Big)$$

Where:
* $D_{\text{base}}$: Weapon intrinsic kinetic/energy damage per round.
* $M_{\text{range}}(d)$: Piecewise linear falloff multiplier (`1.0` up to $R_{\text{opt}}$, scaling linearly down to floor `0.60–0.75` at $R_{\text{max}}$).
* $M_{\text{zone}}$: Hitbox multiplier — **Head:** `1.75x` (`2.10x` for Precision Marksman/Rail weapons), **Upper Torso:** `1.00x`, **Stomach/Pelvis:** `0.90x`, **Extremities (Arms/Legs):** `0.75x` (extremities bypass chest plating entirely, creating a "leg-meta vs. center-mass" tactical trade-off).
* $A_{\text{rating}} \in \{1..5\}$: Target's Armor Class Tier (**Operators:** Tier 2 Standard / Tier 3 Heavy Breacher Front; **Light Walkers:** Tier 3; **Heavy Siege Mechs & APCs:** Tier 4; **Boss Plating:** Tier 5).
* $P_{\text{ammo}} \in \{1..5\}$: Projectile **Armor Penetration (AP) Tier**. Each tier deficit reduces damage by `18%` down to a `20%` structural floor (unless angle deflection causes a hard ricochet on Tier 4–5 vehicle plating). Damage absorbed by Armor depletes the target's active Armor Points at a `1:1` ratio (`1.35:1` for Shredder/Hollow-Core rounds) while passing `20%` blunt trauma directly to Core HP until the plate shatters.

#### Master Weapon Archetype & Optimal TTK Table
*Calculated against a Standard Operator (`100 Core HP + 100 Tier-2 Kinetic Armor = 200 Effective Hit Pool`) at Optimal Range ($M_{\text{range}} = 1.0$):*

| Weapon Class | Example Model | RPM | Muzzle Vel. | Base Dmg | AP Tier | Optimal Range | Body Shots to Kill (TTK) | Head Shots to Kill (TTK) | Tactical Role |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sub-Compact PDW** | *Kestrel VX-9* | 900 | 420 m/s | 22 | AP1 | 0–18 m | 11 shots (`0.67 s`) | 7 shots (`0.40 s`) | High-mobility CQB & interior vault clearing |
| **Assault Carbine** | *Aegis M42-K* | 720 | 780 m/s | 28 | AP2 | 0–42 m | 8 shots (`0.58 s`) | 5 shots (`0.33 s`) | Versatile all-range squad workhorse |
| **Heavy Battle Rifle** | *Valkyr BR-76* | 520 | 860 m/s | 39 | AP3 | 0–65 m | 6 shots (`0.58 s`) | 3 shots (`0.23 s`) | Armor-cracking mid-long overwatch |
| **Belt-Fed LMG** | *Vulcan SAW-12* | 650 | 810 m/s | 32 | AP3 | 0–55 m | 7 shots (`0.55 s`) | 4 shots (`0.28 s`) | Sustained lane suppression & drone swarm denial |
| **Marksman DMR** | *Longbow SR-10* | 260 | 980 m/s | 58 | AP3 | 0–95 m | 4 shots (`0.69 s`) | 2 shots (`0.23 s`) | Sensor/weak-point sniping & counter-overwatch |
| **Breach Shotgun** | *Hammerhead 12G* | 150 | 360 m/s | 16 × 9p | AP1 | 0–11 m | 2 shells (`0.40 s`) | 1–2 shells (`0.00–0.40 s`) | Instant CQB lethality & micro-drone swatting |
| **Anti-Materiel Rail** | *Helios AMR-X* | 55 (0.6s chg) | 1,450 m/s | 135 | AP5 | 0–180 m | 2 shots (`1.09 s`) | 1 shot (`0.00 s` post-chg) | Vanguard Frame actuator & reactor core breaker |
| **EMP / Plasma GL** | *Arc-Caster M3* | 90 | 115 m/s | 65 + 110 AoE | AP4 (EM) | 8–60 m | 2–3 grenades | N/A (AoE) | Shield stripping, EW disruption & Bunker flush |

> **TTK Design Rationale (`0.33s – 0.69s` Core Window):** Fast enough that flanking and crossfires punish poor positioning decisively, yet long enough (with 60Hz tick precision, directional shield abilities, and `0.35s` dash-to-cover reaction time) that coordinated squads can pop reactive countermeasures instead of dying to unseen single-frame bodyshots.

#### Downed-But-Not-Out (DBNO) & Squad Reboot Economy
* **DBNO State:** Lethal kinetic/explosive damage drops an operator into DBNO with `120 Bleedout HP`, decaying at `3.4 HP/s` (`35.3 seconds` total bleedout window). Downed operators crawl at `0.85 m/s` and can ping exact visual bearings (`Tactical Cyan #06B6D4` micro-marker), but cannot fire weapons. Excess overkill damage (`> 140` single-instance AP5 rail headshot or direct heavy siege howitzer impact) triggers instant termination, skipping DBNO.
* **Field Defibrillation:** Any squadmate can revive in `3.50 s` (`2.10 s` for *Tactical Engineer* repair-rig boost or inside *MCV-9 Anvil* medical aura), restoring the operator at `50 Core HP` and `0 Armor`.
* **Blackbox Tag & Orbital Reboot:** Eliminated operators drop an encrypted **Neural Blackbox Tag**. A surviving teammate who retrieves the tag within `120 s` (or hacks it remotely via *Recon* drone within `15m`) can upload it at any active **Sector Relay Terminal** or anchored **MCV-9 Anvil APC** (`6.0 s` channel). An orbital drop-pod deploys the revived operator `18.0 s` later with basic sidearm/carbine kit, drawing an audible sonic trail visible across a `250m` radius.

---

### 1.3 Directional Armor & Weak-Point Part Destruction

Both **Vanguard Frames** and **Iron Swarm** mechanized PvE units replace monolithic HP bars with a **Multi-Zone Structural & Part-Break Architecture**:

1. **Glancing Angle Deflection (Ricochet Physics):** Against `AP4–AP5` sloped vehicle armor (`VF-01 Bulwark` glacis, `MCV-9 Anvil` V-hull), kinetic rounds striking at an incidence angle $\theta > 62^\circ$ from surface normal ricochet harmlessly with visible `Hazard Amber #F59E0B` sparks and an unmistakable metallic whine, dealing `0` structural damage. Operators must flank, elevate to high catwalks for top-attack angles, or strip plating first.
2. **Ablative Plating vs. Exposed Sub-Systems:** Heavy zones carry outer **Ablative Armor Plates**. Once a plate's local HP reaches `0`, Chaos physics shears the metal panel off the chassis, exposing glowing internal wiring/actuators (`1.6x – 2.2x` critical multiplier to all weapon tiers, down to `AP2` carbines!).
3. **Deterministic Functional Part Breaks:** Destroying specific sub-components dynamically alters enemy/vehicle combat capability:
   * **Leg / Myomer Knee Actuator Break:** Reduces walk speed by `45%`, disables thruster-dash for `8.0 s`, and forces a `1.4 s` kneel stagger.
   * **Dorsal Optical / Radar Mast Break:** Narrows pilot HUD threat highlights to a `45°` forward cone and disables automated missile lock-on.
   * **Weapon Pod Severance (PvE Iron Swarm & Mechs):** Disables the specific heavy weapon arm until repaired by an *Engineer* weld-beam (`5.0 s` channel).
   * **Rear Thermal Radiator Breach:** Causes passive heat dissipation to drop by `60%` and exposes the **Zero-Point Reactor Core** to `2.2x` critical hits whenever the machine exceeds `70%` heat.

---

### 1.4 Suppression, Acoustic Telemetry & Electronic Warfare (EW)

* **Skill-Preserving Tactical Suppression:** Near-miss heavy caliber rounds (`LMGs`, `30mm Autocannons`, `Snipers`) passing within `1.4m` of an operator's head accumulate **Suppression Stress (`0–100%`)**. At `> 60%`, peripheral vision sharpens into high-contrast monochrome vignette, low-priority ambient audio ducks beneath heartbeat/radio static, and incoming hit-flinch increases by `25%`—**crucially without adding random ADS bullet spread**, ensuring a calm marksman can still return accurate fire. Suppressed enemies also emit a faint `1.5s` delayed stress chevron to the suppressing squad's *Overwatch Commander*.
* **Acoustic & EM Signature Model:** There is **no permanent free 2D enemy dot minimap**. Instead, the top-edge Tactical Compass and Overwatch Holographic Map track targets exclusively via **Acoustic Decibel Radius** and **Electromagnetic (EM) Emission**:
  * *Crouch-Walk / Subsonic Suppressor:* `12m` acoustic, `0m` EM.
  * *Unsuppressed Rifle Fire:* `95m` directional acoustic spike.
  * *Exo-Rig Thruster Boost / Active Shield:* `45m` EM spike (detectable through walls by *Recon* EW sensors).
  * *Active Vanguard Frame Reactor:* `160m` seismic & EM signature (unless masked inside a *Cryo-Vault* blizzard or *Recon* ECM dome).
* **Electronic Warfare Status Matrix:**

| EW Effect | Trigger Source | Duration | Gameplay Impact & Counterplay |
| :--- | :--- | :--- | :--- |
| **Radar Spoofed** | Recon Decoy Emitter | `14.0 s` | Projects false gunfire/mech signatures on hostile compass & A.E.G.I.S. sweeps |
| **HUD Glitched (EM Tier 1)** | EMP Grenade / Arc-Caster | `4.0 s` | Scrambles crosshairs, ammo counter & IFF tags; disables active energy shields |
| **Actuator Lock (EM Tier 2)** | Breacher EMP Charge / Blackout | `2.5 s` | Freezes mech/exo-rig movement thrusters & forces rear heat-vents ajar |
| **Hardline Override** | Recon Cyber-Deck (`3.0–8.0s`) | Permanent / `45s` | Converts Iron Swarm turrets, seals blast doors, or triggers foundry/cryo hazards |

---

### 1.5 Environmental Physics & Server-Authoritative Chaos Destructibility

To maintain deterministic competitive parity across 16 players at 60Hz, Unreal Engine 5.5 Chaos destruction is categorized into **Four Replicated Structural Tiers**:

| Destruction Tier | Material Examples | Required Force / AP | Tactical Consequence |
| :--- | :--- | :--- | :--- |
| **Tier 0: Orbital Spine** | Primary ring Titanium girders, Vault outer shells | Indestructible | Preserves macro map flow, spawn safety, and hard line-of-sight anchors |
| **Tier 1: Micro-Cover** | Concrete jersey barriers, server racks, crate stacks | `AP2–AP3` sustained fire / Grenades | Edges spall and chip dynamically; campers lose head-glitch cover over `4–6 s` of LMG fire |
| **Tier 2: Breach Bulkheads** | Reinforced drywall, catwalk floor grates, ice walls, security doors | Breacher Charge, Goliath Crawler, `AP4+` Mech Cannon | Creates new squad entry vectors, drops enemies from elevated gantries, opens mech sightlines |
| **Tier 3: Dynamic Hazard Nodes** | Molten slag valves, liquid-$N_2$ pipes, vacuum observation glass, mag-cranes | Precision shot (`350 HP` valve) or Recon remote hack | Reshapes whole arenas: floods trenches with `400 DPS` slag, creates `18m` cryo-fog zones, or triggers `4s` vacuum pull |

---

### 1.6 Stamina & Exo-Rig Thermal (Heat) Management

Every operator manages two orthogonal personal micro-resources rendered cleanly along the lower-center diegetic HUD arc:

1. **Kinetic Stamina (`0 – 100 pts`):**
   * *Base Walk / Strafe:* `4.1 m/s` (`0` drain).
   * *Standard Sprint:* `5.8 m/s` (`6 pts/s` drain).
   * *Tactical Over-Sprint:* `6.6 m/s` (`16 pts/s` drain, lowers weapon).
   * *Combat Slide / Dynamic Vault / Shield Bash:* Instant `18 pts` cost.
   * *Regeneration:* `22 pts/s` after a `0.90 s` exhaustion delay (`0.45 s` if crouched/stationary). At `0 Stamina`, operators can still standard-jog at `5.0 m/s` and ADS normally, preventing sluggish movement lockouts.

2. **Exo-Rig Thermal Load (`0% – 100% Heat`):**
   Powers advanced rig systems—micro-jump thrusters (`+22% Heat`), Breacher Kinetic Shield absorption (`+1% Heat per 40 dmg blocked`), Recon ECM Cloak (`+8% Heat/s`), and directed-energy/rail weapons.
   * **0% – 65% (Nominal — `Burnished Titanium #E2E8F0`):** Passive cooling at `12%/s` (`15%/s` in *Cryo-Vault Helios*; `9%/s` near *Foundry Tartarus* furnaces).
   * **66% – 89% (Thermal Warning — `Hazard Amber #F59E0B`):** Audible rig-vent hiss (`18m` acoustic cue); ability cooldowns tick `15%` slower.
   * **90% – 99% (Redline Vent Window — Skill Mechanic):** Pressing `[R]` during a `0.35 s` precision bracket triggers an **Active Coolant Purge**, instantly dumping `55% Heat` in a `4m` steam cloud that briefly breaks hostile thermal locks. Missing the bracket locks manual venting for `2.0 s`.
   * **100% (Thermal Shutdown — `Crimson Alert #EF4444`):** Forced `3.2 s` emergency radiator pop. All powered rig abilities disable, sprint caps at `5.0 m/s`, and the operator's dorsal pack flares brightly on enemy thermal/Recon optics within `60m`.

---

### 1.7 The 3-Phase Match Structure (26-Minute Contested Drop)

Every standard **16-Player Contested Drop** (4 Squads of 4 Operators vs. Autonomous Iron Swarm defenders) follows a tightly paced **26-minute 3-Phase Escalation Curve**:

```mermaid
flowchart LR
    subgraph P1["PHASE 1: Recon & Orbital Insertion (00:00 - 07:00)"]
        A1["Orbital Drop-Pod Bidding\n(Select Outer/Mid Drop Grid)"] --> A2["Sub-Relay Decryption\n& Salvage Harvesting"]
        A2 --> A3["Build Squad T-Watts\n& Locate Zero-Point Vaults"]
    end

    subgraph P2["PHASE 2: Sector Control & Mechanized Escalation (07:00 - 19:00)"]
        B1["Orbital Heavy Window Opens\n(Vanguard Frames & APCs Online)"] --> B2["High-Yield Zero-Point Core\nVaults & Apex Swarm Bosses Unlock"]
        B2 --> B3["Multi-Squad Combined-Arms\nTerritory & Core Battles"]
    end

    subgraph P3["PHASE 3: Protocol Zero Collapse & Extraction (19:00 - 26:00)"]
        C1["Protocol Zero Ring Purge\n(Outer Sectors Depressurize/Burn)"] --> C2["2 Heavy Extraction Shuttles\n(75s Contested Beacon Hold)"]
        C2 --> C3["Final Emergency Tether\n(Last-Chance 30s Sudden Death)"]
    end

    P1 --> P2 --> P3
```

| Match Phase | Clock Window | Active Systems & Escalation Rules | Strategic Objective |
| :--- | :--- | :--- | :--- |
| **Phase 1: Recon & Orbital Insertion** | `00:00 – 07:00` | Squads steer orbital drop-pods onto outer/mid grid tiles (overlapping drops reveal rival pod contrails at `300m` altitude). Heavy Mech orbital space lanes are **jammed**; only light Autonomous Drones/Crawlers (`<= 300 T-Watts`) are available. Iron Swarm light patrols guard Sub-Relays. | Secure early **Salvage Scrap**, decrypt 2+ Sub-Relays to pinpoint **Zero-Point Core (ZPC)** vault coordinates, and bank **600–1,000 Squad Tactical Watts (T-Watts)**. |
| **Phase 2: Sector Control & Mechanized Escalation** | `07:00 – 19:00` | At `07:00`, orbital jamming clears (`"HEAVY DROP LANE GREEN"`). Squads spend T-Watts to call in **Vanguard Frames (`VF-01`, `VF-04`)** and **`MCV-9 Anvil` APCs**. Tier-3 Zero-Point Core Vaults unseal, guarded by Iron Swarm Siege Waves and the map's **Apex Mechanized Boss**. | Crack ZPC Vaults (each core requires physical trunk transport, Goliath Crawler cradle, or Operator back-harness carrying `-12%` sprint penalty), control **Recharge Gantries**, and destroy rival Vanguard Frames for high-tier chassis salvage. |
| **Phase 3: Protocol Zero Collapse & Contested Extraction** | `19:00 – 26:00` | At `19:00`, **Protocol Zero** triggers: outer sectors suffer cascading orbital radiation, slag flooding, or hull depressurization (`15 True DPS` escalating to `40 True DPS`), funneling survivors toward two **Heavy Extraction Landing Pads**. Calling a shuttle fires a map-wide `Crimson Alert` orbital beacon requiring a **75-second contested perimeter hold**. | Extract alive with **Zero-Point Cores**, **Salvage Scrap**, and—for a `+35% Engineering Bonus`—dock an intact **Vanguard Frame** onto the shuttle's heavy underside mag-clamps before `26:00` ring termination. |

* **Extraction Risk-Reward & Economy Tie-In (`Aligned with Chapter 03`):** Squads wiped during Phase 2 or Phase 3 still retain **35% Blackbox Scrap Insurance** on collected **Salvage Scrap (SS)** via orbital telemetry uplink, preventing punitive rage-quit spirals, whereas physical **Zero-Point Cores (ZPC)** must be physically carried aboard an extraction shuttle. Additionally, every Contested Drop spawns 1–2 dual-key **Encrypted Orbital Bunkers** (requiring two squadmates to trigger synchronized breach levers `12m` apart), rewarding small caches of earnable **Aegis Credits (AC)** (up to `350 AC/week` account cap) and War Medals!

---

## 2. 4-Player Squad Roles & Team Synergy Matrix

Squads can flexibly stack up to 2 of a standard role in casual unranked drops, while **Protocol Trials (Ranked)** enforces a **1-1-1-1 Role Lock** where full four-class synergy shines brightest. All Operators access the shared weapon pool, while each role unlocks bespoke **Rig Passives, Tactical `[Q]`, Signature `[E]`, and Ultimate Protocol `[X]`** hardware.

### 2.1 Operator Class Profiles & Exact Specifications

#### 1. Breacher / Assault — *"Vanguard Anchor"*
* **Base Vital Profile:** `100 Core HP` + `125 Kinetic Armor` (2× 50-pt Heavy Plates + 25-pt Blast Collar; **Frontal Chest Tier 3**, Flanks Tier 2). Base Sprint: `5.6 m/s`.
* **Passive — *Shock-Absorptive Exo-Frame*:** `-25%` explosive/concussive knockback, immunity to Tier-1 barbed/debris slow, and melee/shield bashes shatter Tier-1 cracked cover in one strike.
* **Tactical `[Q]` — *Aegis-VII Kinetic Barrier* (`Cooldown: 14s recharge after stow / 28s if broken`):** Projects a heavy wrist-mounted composite + hard-light directional riot shield (`1,200 Shield HP`, `1.8m` wide; expands to `3.2m` squad-wide barricade when **Mag-Planted** `[Alt-Fire]` into the floor). Operator can fire sidearms or hip-fire braced SMGs/Shotguns through the ballistic viewport while advancing at `3.8 m/s`.
* **Signature `[E]` — *Dual-Mode Thermite/EMP Breach Charge* (`2 Charges`, `22s/charge`):** Throwable or surface-planted shaped charge (`1.2s` fuse). **Mode A (Thermite):** Instantaneously blows a `2.4m × 2.4m` squad entry hole through Tier-2 bulkheads and deals `650 AP5` burn damage over `3s` to pinned mech plating. **Mode B (EMP Shaped Blast):** Emits an `8m` directional shockwave through the breached wall, stripping operator shields and inflicting `2.5s Actuator Lock` on mechs/turrets behind it.
* **Ultimate `[X]` — *Juggernaut Overdrive* (`150s Base CD`, accelerated by damage mitigated):** Vents exo-capacitors for `12.0 s`, granting the Breacher and allies within `12m` a `+75 Temporary Kinetic Overshield`, resetting thermal heat to `0%`, and enabling **Exo-Ram Charge** (a `11 m/s` shoulder-thruster slam that ragdolls enemy infantry, shatters ice/doors, and staggers `VF-04 Strider` walkers).

#### 2. Tactical Engineer / Rig Tech — *"Ironwright"*
* **Base Vital Profile:** `100 Core HP` + `100 Kinetic Armor` (Tier 2). Base Sprint: `5.8 m/s`.
* **Passive — *Master Mechanist*:** Repairs Vanguard Frames/APCs `40%` faster, carries `+2` spare Kinetic Armor Cells (`6` max vs. `4` standard), swaps ally/self plates in `1.60 s`, and sees friendly & hostile mech structural HP + heat gauges at up to `100m`.
* **Tactical `[Q]` — *Smart-Weld Repair Drone ("Spark")* (`Cooldown: 18s`):** Autonomous hovering micro-drone that tethers to a targeted friendly Operator (restoring `25 Armor/s` up to cap + reducing heat by `15%/s` for `6s`) **OR** latches onto a friendly Vanguard Frame/APC hull to weld `140 Structural HP/s` for `7s` (`980 HP` total; drone has `90 HP` and emits a visible `Tactical Cyan` weld arc).
* **Signature `[E]` — *Modular Hardpoint Fabricator* (`Shared Pool: Max 2 active constructs`, `25s/charge`):** Deploys one of three hot-swappable field constructs (`2.2s` build animation):
  1. *20mm "Sentinel" Autoloader Turret* (`450 HP`, `120°` arc, `45m` range, `AP2` suppressive bursts).
  2. *"Javelin-M" Guided Rail-Mortar* (`380 HP`, fires `420 AP5` top-attack shells at `30m–140m`; requires manual sighting **or** auto-locks onto *Recon* Laser-Painted targets across obstacles!).
  3. *"Dome-APS" Trophy Interceptor* (`300 HP`, `7m` radius, intercepts up to `4` incoming grenades, mortar shells, or micro-missiles before burning out).
* **Ultimate `[X]` — *Orbital Fab-Drop & Core Overclock* (`165s Base CD`):** Calls a rapid `3.5 s` micro-pod (`600 HP` cover anvil on impact) stocking 4 Full Ammo/Plate Crates and **1 Portable Zero-Point Battery Cell** (plugging it into a friendly Vanguard Frame instantly restores `+120s` reactor lifespan, clears `100%` heat, and grants `10s` `+20%` weapon fire rate).

#### 3. Recon / Cyber-EW Specialist — *"Spectre-EW"*
* **Base Vital Profile:** `100 Core HP` + `50 Kinetic Armor` (Tier 2) + `25 Regenerating Adaptive Shield` (recharges `10/s` after `4s` out of combat). Base Sprint: `6.15 m/s` (fastest class).
* **Passive — *Low-Observable Telemetry*:** Footstep acoustic radius halved (`-50%`), immune to passive Iron Swarm motion sensors unless sprinting, and automatically highlights enemy acoustic/EM pings `25%` longer on the squad compass.
* **Tactical `[Q]` — *MQ-9 "Nightjar" Telemetry & Designator Drone* (`Cooldown: 16s if recalled / 32s if destroyed`, `75 HP`):** Pocket quad-rotor controllable manually or commanded via single-tap smart-ping (`[Q]` tap sends drone to hover above pinged ridge). Provides live `45m` unobstructed line-of-sight silhouette outlines and projects a **Continuous Laser-Designator Beam** (`+15%` incoming weak-point damage + enables top-attack lock-ons for *Engineer* Rail-Mortars, *Strider* Seeker Pods, and *Overwatch* precision munitions).
* **Signature `[E]` — *Spectrum Spoofer & Cyber-Deck* (`Cooldown: 24s`):**
  * *Throw Mode:* Deploys an EW puck creating a `14m` **ECM Refraction Bubble** for `11.0 s` (hides allied thermal/EM/radar signatures from drones, A.E.G.I.S. orbital scans, and mech targeting computers, while broadcasting fake gunfire/footstep pings `30m` offset).
  * *Aim-Hack Mode (`25m` line-of-sight, `3.0s` channel):* Remotely overrides map infrastructure (crucible valves, blast shutters, cryo-vents, mag-bridges) or hijacks a single Iron Swarm turret/drone for `35s`.
* **Ultimate `[X]` — *Blackout Sovereignty Pulse* (`160s Base CD`):** Unleashes an expanding `60m` spherical electromagnetic burst (`0.8s` wave travel). Instantly destroys all hostile micro-drones/APS trophies in range, strips `100%` of energy shields, inflicts `6.5 s` **HUD Glitch + Comms Static** on rival operators, and locks hostile Vanguard Frame targeting optics & jump-jets for `4.0 s`.

#### 4. Overwatch Commander — *"Tactical Lead & A.E.G.I.S. Uplink"*
* **Base Vital Profile:** `100 Core HP` + `75 Kinetic Armor` (Tier 2) + `25 Tactical Comms Rig`. Base Sprint: `5.85 m/s`.
* **Passive — *A.E.G.I.S. Live Neural Uplink (Gemini Live AI Tactical Comms)*:** Equipped with the orbital command transceiver linking the squad directly to **A.E.G.I.S.** (Autonomous Executive Grid & Intelligence System, powered by `gemini-live-1` push-to-talk immediate barge-in and `gemini-live-duplex-1` co-op commander stream). While keeping both hands on their rifle under heavy fire, the Overwatch Commander can issue natural voice commands (e.g., *"AEGIS, scan Sector B slag bridge for mech signatures"* or *"AEGIS, arm kinetic rod on Recon's laser mark!"*) to trigger server-validated tactical tool calls (`scan_sector_threats`, `request_orbital_strike`, `deploy_mech_frame`, `reroute_squad_telemetry`), **or** execute identical commands via a `0.18s` radial stratagem wheel (`[Alt]`) for silent/non-mic parity (`100%` competitive accessibility). Also reduces squad Vanguard Frame T-Watt call-in costs by `10%`.
* **Tactical `[Q]` — *Tactical Command Pulse & Rally Banner* (`Cooldown: 22s`):** Plants or pulses an orbital transponder (`20m` squad aura for `8.0 s`) granting `+15%` reload/handling speed, `+25%` Exo-Rig heat dissipation, and instant suppression recovery to all 4 squadmates.
* **Signature `[E]` — *Orbital Stratagem Uplink* (`Shared Orbital Capacitor: 100 T-Charge`, regenerates `1.25/s` + `+10` per squad objective/assist):** Calls precision orbital support from the *Meridian* defense array (`1.8s – 2.8s` telegraphed atmospheric laser beam before impact):
  1. *Kinetic Tungsten Rod (`45 T-Charge`, `1.8s` arrival):* `950 AP5` direct-impact armor-buster (`4m` core, `10m` shockwave) designed to crack pinned mechs or Tier-2 roofs.
  2. *Thermal Chaff & Smoke Curtain (`30 T-Charge`, `1.2s` arrival):* `28m` wide line of IR-blocking smoke + radar chaff lasting `14s` for safe extraction/revives.
  3. *High-Altitude LIDAR Sweep (`35 T-Charge`, `1.0s` arrival):* Pings non-cloaked moving hostiles & active ZPC carriers within an `85m` sector cone twice over `4s`.
* **Ultimate `[X]` — *Hammer of Meridian* (`180s Base CD`):** Designates a `32m` orbital kill-box. Stage 1 (`+1.5s`): An orbital EMP airburst slows hostile vehicles by `35%`. Stage 2 (`+3.2s` to `+6.5s`): Six staggered `750 AP5` orbital rail-shells saturate the grid, demolishing all Tier-1/2 fortifications while granting the squad `+30%` tactical ability cooldown speed for `15s`.

---

### 2.2 Cross-Role Combo Mechanics & 4x4 Team Synergy Matrix

When two or more role abilities overlap within a deterministic **Synergy Window (`3.0s – 6.0s`)**, the server triggers an upgraded **Protocol Combo Event** (accompanied by distinct HUD confirmation telemetry and bonus T-Watt generation):

```mermaid
sequenceDiagram
    participant R as Recon (Spectre-EW)
    participant B as Breacher (Vanguard)
    participant E as Engineer (Ironwright)
    participant O as Overwatch (A.E.G.I.S.)
    participant M as Hostile VF-01 Bulwark Mech

    R->>M: [Q] Nightjar Drone Laser-Paints Dorsal Reactor
    B->>M: [E] Shaped EMP Charge -> 2.5s Actuator Lock & Vents Forced Open!
    par Synchronized Top-Attack Window (2.5s)
        E->>M: [E] Rail-Mortar Auto-Locks Laser -> Bypass Frontal AP4 (+65% Crit!)
        O->>M: Voice/Wheel -> A.E.G.I.S. Kinetic Tungsten Rod (1.8s Impact!)
    end
    M-->>O: Reactor Core Shattered! (+250 Squad T-Watts & Salvage Core Drop)
```

| Combo Codename | Initiator Role + Ability | Finisher Role + Ability | Deterministic Synergy Mechanic & Exact Math |
| :--- | :--- | :--- | :--- |
| **1. "Painted Sky"** | **Recon** `[Q]` Nightjar Laser-Paint | **Engineer** `[E]` Javelin-M Rail-Mortar | Mortar shells switch from ballistic arc to **guided top-attack dive**, ignoring frontal `AP4` mech shields/slopes and dealing **`+65%` Weak-Point Crit Damage (`693 AP5`)**. |
| **2. "Shock & Shatter"** | **Breacher** `[E]` EMP Breach Charge | **Overwatch** `[E]` Kinetic Tungsten Rod / `[X]` Hammer | Breacher's `2.5s Actuator Lock` exceeds the Kinetic Rod's `1.8s` drop delay, guaranteeing a direct dorsal hit for **`1,425 AP5` shatter damage** (`1.5x` EMP-conductive bonus). |
| **3. "Iron Phalanx"** | **Breacher** `[Q]` Mag-Planted Aegis Shield | **Engineer** `[E]` Dome-APS + **Recon** `[E]` ECM Bubble | Interlocks into a **`3.2m` Mobile Siege Bunker**: immune to frontal gunfire (`1,200 HP`), immune to grenades/mortars (`4` intercepts), and invisible to orbital LIDAR/drone locks for `11s`. |
| **4. "Hot-Swap Pitstop"** | **Engineer** `[Q]` Spark Weld Drone + `[X]` Battery Cell | **Overwatch** `[Q]` Command Pulse | Restores **`1,800` Vanguard Frame HP**, purges `100%` mech heat, and supercharges mech weapon fire rate by **`+30%`** in just **`4.0 seconds`** mid-battle. |
| **5. "Ghost Breach"** | **Recon** `[E]` Cyber-Deck Door/Valve Override | **Breacher** `[X]` Juggernaut Exo-Ram | Recon remotely unseals or depressurizes a locked vault door (`0s` explosive telegraph), allowing Breacher to instant-ram inside with `+75` squad overshields before defenders react. |
| **6. "Blind Ambush"** | **Overwatch** `[E]` Thermal Chaff Smoke Curtain | **Recon** `[Q]` Nightjar Drone / `[X]` Blackout | Overwatch's chaff blocks standard thermal optics for enemies, while Recon's encrypted squad IFF link renders **full `Tactical Cyan` enemy outlines through the smoke** exclusively for teammates. |
| **7. "Overwatch Relay"** | **Recon** `[Q]` Nightjar Drone (Extended Range) | **Overwatch** A.E.G.I.S. Gemini Live Link | Overwatch can call orbital stratagems anywhere within **Recon's drone camera LOS (`up to 160m` away)** without needing personal line-of-sight! |
| **8. "Anvil Fortress"** | **Engineer** Driving/Anchoring `MCV-9 Anvil` | **All 4 Roles** Seated/Tethered | Anchored APC acts as a mobile Reboot Relay, auto-reloads Engineer turrets within `10m`, extends Recon drone range to `200m`, and cuts Overwatch orbital stratagem charge cost by `20%`. |

---

## 3. Mechanized Units, Vehicles & Tactical Hardware ("Vanguard Frames & Support Rigs")

### 3.1 Call-In Economy, Fuel Lifecycle & Anti-Snowball Rules

Mechanized units are **not random map spawns or pay-to-unlock advantages**; they are tactical assets earned dynamically inside each match through **Squad Tactical Watts (T-Watts)**:

* **Earning T-Watts (Shared Squad Pool):**
  * Decrypting Sub-Relay Terminal: `+180 T-Watts`
  * Eliminating Iron Swarm Heavy Patrol / Sub-Boss: `+120` to `+350 T-Watts`
  * Extracting/Securing a Zero-Point Core Vault: `+300 T-Watts`
  * Destroying a Rival Vanguard Frame or APC: `+250 T-Watts` (Anti-snowball bounty!)
  * Passive Orbital Collector Tick: `+25 T-Watts / min` (`+40 / min` if holding a Sector Uplink)
* **Squad Fleet Cap (Preventing Mech Zerging):** At any given moment, a 4-player squad may field **at most ONE Heavy Vanguard Frame (`VF-01` or `VF-04`) AND ONE Support/Autonomous Rig (`MCV-9 Anvil` or `Goliath/Swarm Pack`)**. This guarantees that at least 2–3 operators per squad remain active infantry/co-crew, keeping combined-arms interplay vibrant.
* **8-Second Orbital Drop-Cradle Telegraph:** Calling a mech or APC fires a `Hazard Amber` sky-beam and sonic reentry boom lasting `8.0 seconds` before touchdown. Infantry are never crushed unfairly out of nowhere, and rival squads get immediate counter-positioning intel.
* **Zero-Point Reactor Lifecycle & Rodeo Counterplay:**
  * Every heavy chassis drops with **`300 Seconds` (5:00) of Active Combat Reactor Charge** (idling stationary consumes `0.4x` charge; thruster-dashing and heavy energy fire consume `1.5x` charge). Squads extend lifespan via **Engineer `[X]` Battery Cells (`+120s`)** or map **Sector Recharge Gantries (`+15s/sec` loud channel)**.
  * **Infantry Rodeo Hatch Breach:** If an infantry operator sprints/grapples onto the back of an enemy mech whose **Rear Radiator or Knee Actuator is broken (or stalled via EMP)**, a `2.2 s` physical rodeo interaction pulls an auxiliary coolant rod (`1,100 True Damage` + `100% Heat Stall`) or plants a grenade in the hatch—ensuring bold CQB infantry punish isolated, unsupported mech pilots!

---

### 3.2 Master Mechanized Specifications Matrix

| Specification | VF-01 "Bulwark" Heavy Siege Mech | VF-04 "Strider" Recon Walker | MCV-9 "Anvil" Squad Command APC | "Goliath" Crawler & HIVE-12 Swarm |
| :--- | :--- | :--- | :--- | :--- |
| **Classification** | Bipedal Heavy Siege Vanguard Frame | Digitigrade Agile Recon/Sniper Frame | 6×6 Armored Mobile FOB & Transport | Autonomous Tactical Hardware Pack |
| **Call-In Cost** | `950 T-Watts` (`855` w/ Overwatch) | `750 T-Watts` (`675` w/ Overwatch) | `650 T-Watts` (`585` w/ Overwatch) | `300 T-Watts` (Available Phase 1!) |
| **Drop Cooldown** | `180 s` post-destruction | `140 s` post-destruction | `130 s` post-destruction | `75 s` post-destruction |
| **Structural HP** | `4,800 HP` + `1,600 Frontal AP4 Plate` | `2,400 HP` + `600 AP3` + `400 Shield` | `5,500 HP` + `2,000 Side-Skirt AP4` | Goliath: `1,800 HP` (`AP4` Blade) / Swarm: `12×60 HP` |
| **Top Speed** | `4.4 m/s` Walk / `7.2 m/s` Thruster Dash | `9.8 m/s` Sprint / `14m` Jump-Jet | `18.5 m/s` Drive / `0 m/s` Anchored FOB | Goliath: `5.2 m/s` Tracked / Swarm: `16 m/s` Flight |
| **Crew Capacity** | `1 Pilot` + `1 Dorsal Pintle Tech` + `2 Side-Grips` | `1 Pilot` + `1 Rear Recon EW Harness` | `4 Full Interior Stations` (Entire Squad) | Unmanned (Remote Ping / Autonomous AI) |
| **Reactor / Fuel** | `300 s` Zero-Point Cell | `270 s` High-Output Cell | `420 s` Hybrid Hydrogen-Zero Cell | `180 s` Field Battery |

---

### 3.3 Deep Hardware Profiles, Weak Spots & Co-op Crew Mechanics

#### 1. VF-01 "Bulwark" Heavy Siege Mech
* **Battlefield Role:** Frontline lane breaker, mobile cover anchor for advancing infantry, and rival frame duelist. Too massive (`5.4m` tall, `3.8m` wide) to enter interior CQB Zero-Point Vaults—must hold the courtyard while infantry breach inside.
* **Armament Suite:**
  * *Primary:* **Twin 35mm Rotary Autocannon** (`420 RPM`, `55 AP3/round`, `120-round thermal drum`) *OR* **105mm Siege Howitzer** (`45 RPM`, `480 AP4` direct + `4.5m` Tier-2 wall-breaching splash; hangar loadout choice).
  * *Secondary / Defensive:* **Left-Arm Magnetic Vortex Shield** (projects a `4.5m` electromagnetic cone for up to `4.5 s` that catches incoming kinetic rounds & micro-missiles, converting absorbed mass into a close-range `12m` shrapnel blast!).
  * *Auxiliary:* **Seismic Stomp** (`8m` shockwave dealing `140` damage and knocking back rodeo/CQB rushers; `12s` CD).
* **Weak Spots & Part-Break Thresholds:**
  1. *Rear Dorsal Radiator Fins (`950 Part HP`, `AP2` vulnerable):* Glows bright `Hazard Amber` above `70%` reactor heat, taking **`2.2x` critical damage**. Breaking cuts cooling by `60%`.
  2. *Bilateral Knee Myomer Actuators (`800 Part HP` each, `AP3`):* Breaking forces a `1.4s` kneel, cuts walk speed to `2.4 m/s`, and locks out thruster-dash for `8.0 s`.
  3. *Crown Optical Sensor Pod (`600 Part HP`, `AP3`):* Shattering removes digital IFF threat boxes and shrinks pilot peripheral camera zoom.
* **Co-op Crew Mechanics:**
  * **Dorsal Pintle Cradle (`Seat 2`):** An allied operator (ideally the **Tactical Engineer**) can mount the armored upper-right shoulder cradle, operating a `360°` **Point-Defense Pulse Laser** (zaps incoming RPGs/drones and swats rodeo climbers) while gaining a direct **Hardline Hull-Weld Socket** (`+35%` repair efficiency and manual coolant venting for the pilot!).
  * **Exterior Breach Stirrups (`Slots 3 & 4`):** Two operators can mag-latch onto the Bulwark's side hip-rails for rapid shielded crossing across molten/open lanes, firing one-handed weapons freely.

#### 2. VF-04 "Strider" Recon Walker
* **Battlefield Role:** High-elevation flanker, long-range anti-mech/anti-turret sniper, and rapid core-interdiction hunter. Digitigrade reverse-joint legs (`4.2m` tall, narrow `2.1m` profile) allow it to leap onto elevated Sector gantries and **Mag-Perch** on vertical industrial pillars for up to `6.0 s` to take unexpected firing angles.
* **Armament Suite:**
  * *Primary:* **Helios-XL Coil-Railgun** (`0.9s` charge -> `680 AP5` hyper-velocity slug at `1,800 m/s`, capable of severing a `VF-01` knee actuator in two clean hits).
  * *Secondary:* **6-Tube Micro-Seeker Pod** (`14s` CD; dumb-fires in a tight volley **or** curves over roofs onto any target painted by *Recon*'s laser or the Strider's own pulse).
  * *Tactical:* **Vector Jump-Jets & Horizon Pulse** (`14m` vertical / `22m` horizontal leap + `65m` directional acoustic/mech chassis ping).
* **Weak Spots & Part-Break Thresholds:**
  1. *Pelvis Gyro-Stabilizer Ring (`700 Part HP`, `AP2`):* `1.8x` damage multiplier; breaking causes severe aim-sway during movement and prevents wall mag-perching.
  2. *Twin Jump-Jet Thruster Nacelles (`550 Part HP` each, `AP2`):* Destroying reduces jump height by `60%` and leaks volatile plasma (`300` explosion damage when ruptured).
* **Co-op Crew Mechanics:**
  * **Rear EW Tandem Saddle (`Seat 2`):** Built specifically for the **Recon / Cyber-EW Specialist** (though any teammate can ride). Plugging a Recon's Cyber-Deck into the Strider's high-gain dorsal mast **doubles Nightjar Drone & Cyber-Hack range (`140m` / `50m`)** and lets the rider fire a `360°` rear-guard carbine + laser-paint targets while the Pilot focuses on high-speed evasion and AP5 railgun shots.

#### 3. MCV-9 "Anvil" Mobile Squad Command APC
* **Battlefield Role:** Full-squad high-speed armored rotation transport that transforms into a **Deployable Forward Operating Base (FOB)** for Phase 2 vault sieges and Phase 3 extraction holds.
* **Armament & Transformation Suite:**
  * *Mobile Mode (`18.5 m/s` 6×6 Mag-Wheel Drive):* Sloped `AP4` V-hull shrugs off small arms and crushes light Iron Swarm barricades.
  * *Siege Anchor Mode (`3.0s` Hydraulic Lockdown `[F]`):* Drops four tungsten outrigger jacks and unfolds `2.2m` side ballistic wing-shields (`1,400 HP` each), converting the APC into an immovable fortified bunker!
  * *Turret:* **Remote 30mm Chain-Gun** (`300 RPM`, `75 AP3` HE-Frag) + **Coaxial EMP Burst Emitter** (`25m` cone disabling hostile drones/mines; `16s` CD).
* **Weak Spots & Part-Break Thresholds:**
  1. *Rear Hydraulic Troop Ramp (`900 Part HP`, `AP3`):* Breaking forces the rear ramp ajar (`25%` open gap), allowing precise snipers or grenades to hit interior crew stations!
  2. *Roof CROWS Sensor Turret (`650 Part HP`, `AP3`):* Blinds the Remote Gunner's thermal optics for `10s` auto-reboot cycle.
  3. *Undercarriage Drive Capacitor (`800 Part HP`, vulnerable to mines/crawlers):* Immobilizes wheels for `8s`.
* **Full 4-Player Co-op Crew Integration:**
  * **Station 1 (Driver):** Controls 6×6 drive, Siege Anchor toggle, and 360° Chaff/Smoke launchers.
  * **Station 2 (Remote Weapons Officer):** Operates the roof 30mm Chain-Gun & Coaxial EMP with `3x` thermal zoom.
  * **Station 3 (Command & Reboot Suite — Active in Siege Anchor Mode):** Functions as an **on-field Neural Blackbox Reboot Relay** (reviving fallen squadmates without trekking to a public map relay!), fabricates `1` Armor Plate every `12s`, and gives *Overwatch* a wide-screen tactical holographic map + `-20%` orbital charge discount.
  * **Station 4 (Rear Breacher Hatch & Cargo Cradle):** Houses up to **2 Zero-Point Cores** safely inside shielded internal racks (masking their map EM carrier ping until the APC takes `> 50%` hull damage!) and lets the *Breacher* pop top-hatch cover fire.

#### 4. Autonomous Drone Swarms & "Goliath" Breaching Crawlers
Available even in **Phase 1 (`300 T-Watts`)** to bridge infantry skirmishes into mechanized tactics, while rogue corrupted variants also serve as signature **Iron Swarm** PvE enemy hazards:

* **Goliath Mk.IV Tracked Breaching Crawler:**
  * *Profile:* Compact (`1.1m` tall × `1.4m` wide) heavy-tracked robot (`1,800 HP`, `AP4` front dozer shield, `AP1` vulnerable rear battery pack `2.0x` crit). Follows squad smart-pings at `5.2 m/s` and fits inside all CQB interior tunnels and airlocks where mechs cannot go!
  * *3 Modular Payload Modes (Chosen on Call-In):*
    1. **Cargo Mule Cradle:** Carries `1 Heavy Zero-Point Core` autonomously behind the squad so all 4 operators keep full sprint speed and primary weapons ready, while providing knee-high mobile cover.
    2. **Shaped Demolition Ram:** Drives straight into an enemy fortification, Tier-2 wall, or anchored APC and detonates a directional `1,100 AP5` shaped charge (`2.0s` audible siren telegraph).
    3. **Med-Evac Drag Sled:** Latches onto a DBNO squadmate under sniper fire and drags them back behind cover at `3.8 m/s` behind its `AP4` front shield!
* **HIVE-12 Autonomous Micro-Drone Swarm:**
  * *Profile:* Canister launching **12 networked loitering rotor-drones** (`60 HP` each; vulnerable to `12G Shotguns`, `Dome-APS`, `EMP`, and `Coaxial bursts`).
  * *3 Command Behaviors:* **Perimeter Orbit** (guards a `20m` radius around an extraction beacon, alerting and stinging flankers for `18 DPS/drone`), **Suppressive Harass** (forces enemy snipers out of elevated nests), or **Synchronized Dive-Strike** (all surviving drones dive onto a *Recon* Laser-Painted target for up to `12 × 55 = 660 AP3` burst damage).

---

## 4. Stage & Level Design Architecture

### 4.1 Macro & Micro Level Design Philosophy

To ensure neither Vanguard Frames nor Infantry ever render the other obsolete, every launch stage in **IRONBOUND: PROTOCOL ZERO** is engineered around a **Three-Strata Asymmetric Combined-Arms Matrix**:

```mermaid
flowchart TD
    subgraph S3["STRATUM +1/+2: Elevated Infantry Gantries & Sniper Catwalks (+6m to +18m)"]
        U1["Ziplines, Mag-Lifts & VF-04 Strider Perches"]
        U2["Top-Attack Angles on Heavy Mechs & Hazard Valve Controls"]
    end

    subgraph S2["STRATUM 0: Asymmetric 3-Lane Mechanized Arterials (Ground / Deck Level)"]
        M1["Lane A: Wide Heavy Convoy Highway\n(18m-24m wide: MCV-9 & VF-01 Clashes)"]
        M2["Center Hub: High-Yield Zero-Point Vault\n(Infantry-Only CQB Core <2.6m Doors!)"]
        M3["Lane C: Broken Industrial Courtyard\n(Destructible Tier-1/2 Cover & Recharge Gantries)"]
    end

    subgraph S1["STRATUM -1: Sub-Deck Maintenance & Conduit Tunnels (-4m to -8m)"]
        L1["1.8m Clearance Stealth Flank Routes\n(Infantry & Goliath Crawlers ONLY)"]
        L2["Hardline Cyber-Hack Terminals & Vault Under-Breach Hatches"]
    end

    S3 <-->|"Drop Shafts / Rapel Cables"| S2
    S2 <-->|"Blast Grates / Service Stairs"| S1
    M1 <-->|"Cross-Cut Choke Conduits"| M2
    M3 <-->|"Cross-Cut Choke Conduits"| M2
```

#### Core Architectural Rules Enforced Across All Maps
1. **The "Vault Threshold Rule" (`2.6m` Bulkhead Limit):** Every high-value **Zero-Point Core Vault** sits inside an interior CQB structure (`0m–25m` sightlines) whose entrances are physically capped at `2.6m` height. Heavy mechs (`VF-01`, `VF-04`) and `MCV-9` APCs can dominate the exterior plaza (`25m–150m`), bombard outer Tier-2 walls, and guard the getaway—but **human operators (and Goliath Crawlers) must always dismount and breach inside to extract the Core**.
2. **Sightline Rule of Thirds:** Map playspace is strictly budgeted into **30% Long-Range Mechanized Arterials (`75m–160m`)**, **45% Mid-Range Combined-Arms Courtyards (`25m–75m`)**, and **25% Interior CQB Vaults & Sub-Conduits (`0m–25m`)**.
3. **Asymmetric 3-Lane Macro Flow + Cross-Cut Conduits:** Each PvPvE map features an open/fast vehicular lane (favoring `MCV-9 Anvil` rotations and `VF-04 Strider` railguns), a dense industrial heavy-cover lane (favoring `VF-01 Bulwark` brawls), and a vertical/interior central spine connected by hackable cross-cut blast doors and bridges so squads can pivot away from third-party pinches.
4. **Telegraphed Dynamic Orbital & Environmental Hazards:** Weather, gravity anomalies, and industrial traps always broadcast a **6-second audio-visual & A.E.G.I.S. voice warning** before activation, turning hazards from frustrating RNG deaths into high-IQ tactical crowd-control tools.

---

### 4.2 Complete Launch Map & Raid Portfolio (5 Stages)

| Stage ID & Name | Mode & Player Count | Footprint | Mech Weight Allowance | Signature Dynamic Hazard | Apex PvE Boss Hazard |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sector 01: Foundry Tartarus** | PvPvE Contested Drop (`16P`: 4×4 + Swarm) | `1.2 × 1.2 km` | Full Fleet (`VF-01`, `VF-04`, `MCV-9`) | Operator-Triggered Molten Slag Floods (`+15%` Ambient Heat) | **Hephaestus-09** (Furnace Siege Excavator) |
| **Sector 02: Glassed Cosmodrome** | PvPvE Contested Drop (`16P`: 4×4 + Swarm) | `1.4 × 1.3 km` | Full Fleet (High-Speed Vehicular Meta) | Silica Lightning Squalls (`45m` Vis) & Static Booster Test-Fires | **Swarm "Valkyrie"** Airborne Drone-Carrier |
| **Sector 03: Cryo-Vault Helios** | PvPvE Contested Drop (`16P`: 4×4 + Swarm) | `1.1 × 1.1 km` | Full Fleet (Breakable Ice Basin Weight Limit!) | Flash-Freeze Blizzards & `-25%` Passive Rig/Mech Cooling | **Wendigo Pack** (Cloaked Thermal-Stalkers) |
| **Sector 04: Orbital Tether Aegis** | PvPvE Contested Drop (`16P`: 4×4 + Swarm) | `1.5 × 0.75 km` | Agile/Medium Focus (Narrow Spine Bridges) | `0.35g` Low-Gravity Fracture Domes & Hull Decompression Airlocks | **Corrupted Rail-Battery & Armored Mag-Train** |
| **Endgame Raid: The Zero Core** | Co-op Orbital Raid (`4` or `8P`: 1–2 Squads) | `2.2 km` Multi-Stage | Staged Convoy -> Split Hull/Core -> Boss Arena | Kessler Debris Bombardment & Rotating Singularity Cutters | **ARCHON-ZERO** (3-Phase Swarm Sovereign) |

---

#### Stage 1 — *Sector 01: Foundry Tartarus*
* **Setting & Visual Identity:** An active zero-point alloy smelting complex carved into the Meridian Ring's inner industrial girdle. Monolithic obsidian blast furnaces (`#0B0E14`) frame glowing rivers of `1,600°C` molten titanium (`Hazard Amber #F59E0B`), overhead crucible cranes, and soot-choked catwalks.
* **Three Macro Sectors:**
  1. **The Crucible Spine (Center Core):** Multi-tier circular foundry housing two Tier-3 Zero-Point Core Vaults beneath a suspended 80-ton ladle crane. Infantry fight across three concentric rings of steel catwalks (`+8m`, `+14m`) directly above the central mech pit.
  2. **Slag Rail Yard (West Lane):** `22m`-wide heavy ore-hauler tracks with armored flatcars providing Tier-0 anchor blocks and destructible Tier-1 slag-brick walls—prime `VF-01 Bulwark` vs. `Bulwark` dueling ground.
  3. **Turbine Cooling Stacks (East Vertical Labyrinth):** Six cylindrical cooling towers linked by zip-cables and subterranean exhaust tunnels (`Stratum -1`) where *Recon* and *Breacher* squads slip behind heavy armor lines unscathed.
* **Choke Points & Tactical Levers:**
  * **Crucible Pour Valves (Tier-3 Hazard):** Hacking (`3.0s`) or shooting (`350 HP` red-hot locking pins) the overhead ladle dumps molten slag down the West/Center underpass trench for `20.0 s`, inflicting `400 DPS` and `+40% Heat/s` on trapped mechs while creating a temporary glowing wall of convective shimmer that blocks thermal optics.
  * **Electromagnetic Ore Bridge:** Connects the North Extraction Pad to the Crucible Spine; can be retracted for `25s` to cut off a pursuing squad, forcing them to either jump across with a `VF-04 Strider` or fight through the sub-floor pipework.
* **Apex PvE Boss Hazard — *Hephaestus-09 (The Furnace Titan)*:** A rogue 9-meter Iron Swarm four-legged industrial slag-excavator guarding the Center Crucible Vault (`14,000 HP`, `Tier-5` front plow). Fires sweeping molten plasma arcs and spawns suicide Welding Mites. **Tactical Takedown:** Squads lure it beneath a Cooling Stack cryo-pipe or crack its two dorsal Slag Hoppers (`AP4+`) to douse and brittle-fracture its `Tier-5` front armor down to `Tier-2`, dropping **2 High-Purity Zero-Point Cores** on destruction.

---

#### Stage 2 — *Sector 02: Glassed Cosmodrome*
* **Setting & Visual Identity:** A surface equatorial orbital launch facility shattered during the opening salvo of the Kessler Shatter. Vitrified black-glass impact craters glisten around half-collapsed `120m` rocket gantries, underground ICBM/shuttle silos, and sweeping `250m` crawlerways.
* **Three Macro Sectors:**
  1. **Silo Complex Omega (Subterranean CQB Core):** Four interconnected cylindrical launch silos (`-18m` depth) linked by blast-proof bunker blast doors. Vehicles can fire *down* through the blown open silo roof hatches from ground level, while infantry battle across spiral service stairs around the suspended Zero-Point booster cores.
  2. **The Vitrified Crawlerway (South/East Open Highway):** Expansive glassed tarmac scarred by cooled lava fissures—the fastest `MCV-9 Anvil` convoy & `VF-04 Strider` long-range railgun theater in the game.
  3. **Collapsed Gantry Alpha (North Vertical Skeleton):** Diagonal fallen steel super-truss acting as an asymmetric `35°` ramp climbing `+28m` above the map, giving Marksmen and *Overwatch Commanders* commanding orbital sightlines—at the risk of zero overhead cover against airstrikes.
* **Choke Points & Tactical Levers:**
  * **Static Booster Test-Fire Trenches:** Silo flame-deflector trenches offer the safest subterranean rotation shortcut across the open tarmac—until a rival operator triggers a **Static Engine Purge (`6.0s` klaxon warning)** from the Launch Control Tower, flooding the `80m` flame trench with `1,500 DPS` rocket exhaust for `8.0 s`!
  * **Dynamic Silica Dust & Dry-Lightning Squalls (Occurs twice per match, `90s` duration):** Cuts naked optical visibility across the Crawlerway from `200m+` down to `45m` and randomly arcs static discharges onto the highest ungrounded metal antenna unless squads activate local Lightning Arrestor Pylons. Elevates acoustic discipline, *Overwatch* LIDAR sweeps, and *Recon* Nightjar drones into match-deciding tools.
* **Apex PvE Boss Hazard — *Iron Swarm "Valkyrie" Airborne Carrier*:** A twin-tiltjet autonomous gunship (`9,500 HP`, `AP4` belly hull) patrolling the Crawlerway airspace, dropping HIVE-12 swarms and firing twin `25mm` chin cannons. **Tactical Takedown:** Infantry/Engineers capture one of two Cosmodrome **Flak-SAM Batteries** (or pair *Recon* laser-paint with `VF-04 Strider` AP5 rail-shots into its twin tilt-rotors) to crash-land the gunship onto the runway, creating a dynamic smoking wreck POI filled with rare Warbond/Salvage crates!

---

#### Stage 3 — *Sector 03: Cryo-Vault Helios*
* **Setting & Visual Identity:** A sub-zero quantum AI server bank and liquid-nitrogen reservoir situated on the dark, shadowed hemisphere of an orbital hab-plate. Stark white-and-gunmetal cleanroom brutalism contrasts vibrantly against cascading `Tactical Cyan #06B6D4` liquid-$N_2$ coolant waterfalls and translucent structural ice sheets.
* **Three Macro Sectors:**
  1. **Quantum Core Atrium (Central Vault):** Hexagonal three-floor cleanroom housing supercooled Zero-Point server blades. Tier-1 frosted glass partitions shatter dynamically during firefights, turning stealthy flanking hallways into wide crossfire arenas.
  2. **The Frozen Coolant Basin (North Mechanized Arena):** A `140m` flash-frozen nitrogen lake dotted with protruding intake manifolds. **Weight-Physics Mechanic:** Light infantry, `Goliath Crawlers`, and agile `VF-04 Striders` cross the `0.8m` blue-ice sheets safely—but if a 45-ton `VF-01 Bulwark` lingers stationary or two heavy rigs stack on the same fracturable ice tile (`2,500 Tile HP`), the ice cracks and plunges the mech waist-deep into `-196°C` liquid nitrogen (`100%` instant mobility freeze for `5s` + `250 Cold Brittle DPS`)!
  3. **Thermal Exchange Towers (South/West Heated Sanctuaries):** Massive geothermal heat-exchangers radiating warm `Hazard Amber` steam domes (`22m` radius).
* **Choke Points & Tactical Levers:**
  * **Global Cryo-Thermodynamics Modifier:** Across all outdoor Helios zones, operator Exo-Rigs and Vanguard Frames gain **`-25%` Passive Heat Buildup** (allowing aggressive railgun, shield, and thruster overclocking!).
  * **Cryo-Vent Whiteout Cycle (Phase 2 & 3 Event, `60s`):** Emergency coolant vents burst across the Atrium perimeter. Operators and mechs fighting *outside* the **Thermal Exchange Domes** or away from burning wreck fires accumulate **Cryo-Frost (`0–100%`)**, slowing reload/movement by up to `30%` unless cleared by sprinting near a Thermal Vent, Breacher Thermite charge, or friendly mech exhaust!
* **Apex PvE Boss Hazard — *Sub-Zero Sentinel Pack ("Wendigo Units")*:** Three synchronized 3.2-meter quadrupedal Iron Swarm assassin frames (`3,200 HP` each) equipped with active optical-refraction cloaks and cryo-blade pounces that hunt isolated squads during whiteout cycles. **Tactical Takedown:** *Overwatch* Thermal Chaff, *Recon* `Blackout` pulses, or rupturing nearby pressurized nitrogen pipes coats the Wendigos in visible frost rime, stripping their cloak and exposing their dorsal quantum cores.

---

#### Stage 4 — *Sector 04: Orbital Tether Aegis*
* **Setting & Visual Identity:** The crown counterweight dock of Space Elevator Tether 04—a dramatic `1.5 km × 0.75 km` linear-vertical orbital fortress suspended directly above Earth's glowing terminator line and swirling Kessler debris fields. High-contrast cassette-futurist airlocks, mag-lev cargo rails, and vertigo-inducing void chasms.
* **Three Macro Sectors:**
  1. **Counterweight Anchor Bay (North Heavy Hangar):** Dual-deck mechanized staging bay with overhead gantry cranes and full clearance for `VF-01 Bulwark` siege pushes.
  2. **The Mag-Lev Transit Spine (Central Arterial):** Twin magnetic cargo tracks bisecting the entire map. Automated flatcars glide every `45 seconds` at `12 m/s`, offering dynamic moving Tier-0 cover for squads riding them across sniper lanes!
  3. **Docking Ring Promenade (South Fracture Zone):** Shattered panoramic observation decks where the orbital ring's artificial gravity plating has ruptured.
* **Choke Points & Tactical Levers:**
  * **Localized `0.35g` Low-Gravity Fracture Zones:** Marked by floating titanium debris motes and subtle cyan floor emitters. Inside `0.35g` domes, jump height triples (`4.8m` infantry vaulting onto second-story catwalks without ladders!), projectile drop flattens, and falling damage disappears—yet airborne operators follow predictable ballistic arcs unless they engage **Mag-Boot Down-Thrust (`[Crouch]` mid-air, `15 Stamina`)** to slam instantly back onto steel decking!
  * **Decompression Airlock Shutters:** Breaching exterior reinforced viewport glass (`800 HP`, `AP3+`) triggers a **`4.0-Second` Vacuum Decompression Pull** (`Crimson Alert` klaxon + violent wind drag toward the breach knocking unbraced infantry off their feet before automated hard-light emergency shutters seal the hull!). Breachers Mag-Planting their Aegis Shield and Heavy Mechs anchor immune to the pull, turning window-breaching into a signature high-skill crowd-control play.
* **Apex PvE Boss Hazard — *Armored Mag-Track Zero-Train & Corrupted Orbital Rail-Battery*:** At `09:00` (Phase 2), a heavily armored Iron Swarm **Mag-Lev Supply Train** (`3 Cars`, `5,000 HP/car`) locks down in the Central Spine guarded by automated AA Rail-Turrets. Squads must fight car-to-car (or intercept via `MCV-9 Anvil` parallel chase along the service road) to blow the armored Vault Couplers before the train departs at `18:30`!

---

#### Stage 5 — *Endgame Co-op Raid: The Zero Core*
* **Mode & Structure:** **4-to-8 Player Synchronized PvE Siege Operation** (`38–45 Minutes`, scaling deterministically for either 1 Elite 4-Player Squad or **2 Coordinated 4-Player Squads: Squad Alpha "Spearhead" & Squad Bravo "Breaker"** linked via dual-channel **A.E.G.I.S. Gemini Live Tactical Overwatch**). Zero PvP griefing; pure pinnacle tactical mastery, mechanized coordination, and high-tier Vanguard Frame blueprint/cosmetic rewards.

```mermaid
flowchart LR
    E1["ENCOUNTER 1 (00:00 - 12:00)\nThe Kessler Gauntlet\n(Dual MCV-9 Convoy & 3 AA Phase-Towers)"] --> E2["ENCOUNTER 2 (12:00 - 26:00)\nTwin Conduit Synchronization\n(Split CQB Tunnels vs. Exterior Hull Mechs)"]
    E2 --> E3["ENCOUNTER 3 (26:00 - 40:00)\nARCHON-ZERO: Swarm Sovereign\n(3-Phase Boss + 120s Escape Run)"]
```

##### Encounter 1: *The Kessler Gauntlet (Mechanized Convoy Breach — `12 Mins`)*
* **Setup:** Both squads deploy onto an exposed `900m` exterior ring causeway pounded every `22 seconds` by hyper-velocity **Kessler Orbital Debris Showers**, escorting an armored **Zero-Point Siege Ram (`MCV-9 Heavy Variant`)** toward the Singularity Bulkhead.
* **Mechanics:** Three Iron Swarm **Phase-Shield Pylons** project an invulnerable barrier across the gate while orbital debris threatens to shred the convoy.
  * **Overwatch Commanders** use A.E.G.I.S. LIDAR telemetry (`6s` pre-impact trajectory projections) to call safe shadow-pockets behind orbital shield monoliths where the convoy must anchor during debris waves.
  * **Infantry Breach Teams** dismount into lateral bunker complexes to drop all three Phase-Shield Pylons within a **`20-second` recharge window** so **Vanguard Frames (`VF-01` / `VF-04`)** can shatter the main Singularity Bulkhead.

##### Encounter 2: *Twin Conduit Synchronization (Asymmetric Split-Squad Puzzle & Siege — `14 Mins`)*
* **Setup:** The arena splits physically across the ring's hull boundary:
  * **Interior Team (Squad Alpha — Infantry + Goliath Crawlers):** Fights inside tight, high-heat CQB **Reactor Coolant Conduits (`<2.4m` ceiling)** swarming with Wendigo stalkers and automated laser grids.
  * **Exterior Team (Squad Bravo — Vanguard Frames in `0.35g` Vacuum Deck):** Pilots `VF-01 Bulwarks` and `VF-04 Striders` across the magnetized outer hull, fending off Iron Swarm Valkyrie gunships.
* **Synchronized Puzzle Loop (Repeated across 3 Harmonic Nodes):** Exterior cooling towers are shielded by `Tier-5` shutters. Squad Alpha must fight to the matching interior terminal, have **Recon** hack the harmonic lock while **Breacher & Engineer** hold off waves in a crossfire tunnel, and call out the **4-Digit Conduit Sector Code** over voice/ping (relayed instantaneously by **A.E.G.I.S. Duplex Overwatch**). Opening the shutter gives Squad Bravo's exterior `VF-04 Striders` and `Overwatch` Orbital Rods a **`12.0-second` window** to snipe the exposed glowing Zero-Point Rod before interior heat spikes to lethal levels!

##### Encounter 3: *Final Boss — ARCHON-ZERO, The Swarm Sovereign (`14 Mins`)*
* **Boss Profile:** A colossal `24-meter` suspended-and-ambulatory mechanized AI core (`85,000 Raid HP` for 8-player; `46,000 Raid HP` for 4-player) anchored in the Spherical Singularity Chamber, surrounded by three rotating concentric catwalk rings and lower mech bays.
* **Phase 1 (`100% – 65% HP` — *Aegis Carapace*):** Archon-Zero wears six `Tier-5` hexagonal carapace plates and sweeps the lower mech deck with twin **Rotating Plasma Cutters** (requiring mechs to dash/jump-jet or duck into hydraulic trench depressions while infantry on upper gantries shoot overhead **Cryo-Coolant Pods** down onto Archon-Zero's carapace, thermal-shocking plates from `Tier-5` down to `AP3` breakable!).
* **Phase 2 (`65% – 25% HP` — *Swarm Singularity & Rodeo Core Pull*):** Archon-Zero detaches from its ceiling umbilical, walking across the arena on six titan legs while summoning HIVE-12 drone clouds and jamming unshielded HUDs (`Blackout` waves countered by standing inside *Recon*'s ECM bubble or *Engineer*'s anchored `MCV-9` ward). Breaking two leg actuators drops Archon-Zero to one knee for **`9.0 seconds`**, allowing infantry operators to zip-grapple onto its upper chassis and physically wrench out **3 Auxiliary Zero-Point Cores**!
* **Phase 3 (`25% – 0% HP` + *120-Second Protocol Zero Escape Run*):** With its central red-giant singularity core permanently exposed (`2.5x` weak-point multiplier), Archon-Zero floods the outer rings with rising slag and fires rapid orbital convergence beams. Squads burn every Ultimate (`Hammer of Meridian`, `Juggernaut Overdrive`, `Core Overclocked Bulwarks`) to shatter the core—immediately triggering a **120-second collapsing-ring sprint** aboard `MCV-9 Anvils` and `VF-04 Striders` out the launch tube into waiting orbital dropships as the sector implodes behind them!

---

## 5. Cross-Document Alignment & Production Verification Checklist

To guarantee seamless integration across all five **IRONBOUND: PROTOCOL ZERO** studio departments:

* **Zero Pay-to-Win Guarantee (`Aligned with Chapter 03 — Economy Lead`):** Every weapon attachment, Vanguard Frame modular sidegrade (e.g., `35mm Autocannon` vs. `105mm Howitzer`), and Warbond unlock alters *tactical profile* with strict Trade-Off Budgets—never increasing base HP, Armor Tier, or T-Watt generation speed over a Day-1 `$34.99` Standard Edition player.
* **Visual & HUD Telemetry Discipline (`Aligned with Chapter 04 — Art & UI/UX Lead`):** All combat states map 1:1 onto the studio's WCAG-compliant color grammar—`Obsidian Steel #0B0E14` / `Burnished Titanium #E2E8F0` nominal HUD, `Hazard Amber #F59E0B` for 66%+ thermal warning & orbital drop telegraphs, `Tactical Cyan #06B6D4` for allied IFF, Spark welds & Nightjar laser-paints, and `Crimson Alert #EF4444` for 100% thermal shutdown, sniper/missile locks & Phase 3 Protocol Zero collapse.
* **60Hz Network & Gemini Live API Parity (`Aligned with Chapter 05 — Tech & Live-Ops Lead`):** Hybrid 25m hitscan/ballistic threshold, 4-tier deterministic Chaos destruction buckets, and `Overwatch Commander` voice tool bindings (`scan_sector_threats`, `request_orbital_strike`, `deploy_mech_frame`, `reroute_squad_telemetry` via `gemini-live-1` / `gemini-live-duplex-1` on `v1beta`) are engineered directly for 60Hz UE5.5 dedicated server validation with full radial-wheel parity.
