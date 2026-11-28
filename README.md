# Galactic War: The Last Stand

![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-r174-000000?style=for-the-badge&logo=three.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-128%20Passing-brightgreen?style=for-the-badge)

A high-performance, cinematic 3D space combat simulator and campaign game built with **Three.js**, **React**, and **TypeScript**. Engage in dogfights across 80km space theaters, battle multi-phase capital dreadnoughts, command allied wingmen, and navigate using military-grade tactical instruments.

---

## 📸 In-Game Screenshots & Tactical Systems

### Main Title Screen & Campaign Selection
*Cinematic orbital vantage above planet Aether Prime with direct deployment into the Standard Campaign (31 Levels) or the extreme Extinction Campaign (10 Operations).*
![Main Title Screen](docs/screenshots/title_screen.png)

### Flight Combat Perspective & Tactical HUD
*Mathematically centered lower-third flight view (horizontal offset strictly zero) with dark glass tactical mini-radar, relative elevation stems, and real-time weapon telemetry.*
![Combat Flight Perspective](docs/screenshots/combat_flight_view.png)

### Fleet Hangar & Starfighter Customization
*Fleet hangar interface with 3D starfighter inspection, ship class selection, performance statistics, modular upgrades, custom liveries, and pilot ranks.*
![Fleet Hangar](docs/screenshots/fleet_hangar.png)

### Interactive 2D Tactical Theater Map (`[M]`)
*Dedicated full-screen tactical theater interface featuring pan and zoom (25% to 450%), contact categorization, live target dossiers, and wingman flight orders.*
![Tactical Theater Map](docs/screenshots/tactical_theater_map.png)

### Extinction Campaign — Major Boss Combat
*High-stakes combat against legendary boss aces and capital-class flagships (e.g. The Executioner, Void Harvester) with alert rings and shield/hull breakdown.*
![Extinction Boss Encounter](docs/screenshots/extinction_boss_encounter.png)

### Strategic Operations & Sector Navigation Map
*Galactic command theater spanning 5 planetary sectors, 10 operations, and 31 curated combat levels with orbital deployment staging.*
![Campaign Operations Map](docs/screenshots/campaign_operations_map.png)

---

## 💥 Best Gameplay Moments & Combat Action

### 1. Capital Dreadnought Assault & Subsystem Detonation
*Engaging heavily armored Sovereign dreadnoughts in close-quarters attack runs. Crippling shield relays and command bridge structures amidst anti-fighter flak.*
![Dreadnought Assault](docs/screenshots/moment_capital_assault.png)

### 2. High-Speed Kinetic Dogfight & Shield Impact
*Pursuit combat with rapid-fire Pulse Cannons, consecutive hit multipliers, and dynamic plasma shield ripple effects.*
![Dogfight Action](docs/screenshots/moment_dogfight_action.png)

### 3. Alien Construct Encounter — The Void Harvester
*Approaching the colossal Void Harvester construct featuring counter-rotating magnetic rings and destructible glowing energy cores.*
![Void Harvester Encounter](docs/screenshots/moment_void_harvester.png)

### 4. Dense Asteroid Belt Slalom & Boost Evasion
*Threading through massive solid asteroid fields at afterburner speeds with active proximity collision telemetry.*
![Asteroid Slalom](docs/screenshots/moment_asteroid_slalom.png)

---

## 🚀 Key Features

### 1. Advanced 3D Flight Camera & Centering
- **Quaternion-Anchored Tracking**: Camera position and look-at target share a unified smoothed orientation (`smoothCamQuat`), guaranteeing zero horizontal offset (`X_ndc = 0.000`) across aggressive yaw, pitch, roll, and lateral strafe maneuvers.
- **Cinematic Lower-Third Framing**: Vertically offset (`Y_ndc ≈ -0.238`) to preserve clear reticle sightlines and forward horizon visibility.
- **Dynamic Flight Cam Effects**: Procedural camera banking, afterburner boost FOV flare, supercruise distortion, and anti-clipping obstacle avoidance.

### 2. Multi-Pass Solid Space Physics
- **Solid Asteroids & Debris**: Swept bounding geometry accounting for non-uniform 3D mesh scaling and rotation—no passing through asteroids or wreckage.
- **Solid Capital Ships & Mothership**: Compound oriented bounding spheres covering dreadnought hulls, hangars, bridge spires, and allied carrier superstructures.
- **Starfighter Collision & Ramming Physics**: High-speed physical collisions between player and hostile starfighters with momentum transfer, shield deflection, and zone-based ram damage.

### 3. Tactical Radar & 2D Theater Command Map
- **Military-Grade Mini-Radar HUD**:
  - Aerospace dark-glass styling with outer cardinal compass ticks (N, E, S, W).
  - Hairline range rings (33%, 66%, 100%) and 60° forward sensor cone.
  - Altitude elevation stems indicating relative vertical displacement.
  - Distinct tactical icons for fighters, interceptors, bombers, aces, capital warships, friendly wingmen, and bosses.
- **Interactive Tactical Theater Map (`[M]`)**:
  - Covers expansive 40 km × 40 km combat sectors.
  - Smooth drag-to-pan, mouse wheel zoom (25% to 450%), and `[C]` key to snap focus back onto the player ship.
  - Contact filters: `[ALL]`, `[HOSTILES]`, `[ALLIES]`, `[WAYPOINTS]`, `[HAZARDS]`.
  - Target Dossier: Distance, aviation bearing, relative elevation, shield/armor bars, and subsystem status.
  - Wingman Command Shortcuts: `F1` (Attack), `F2` (Defend), `F3` (Cover), `F4` (Regroup).

### 4. Weapon Ballistics & Beginner/Precision Aiming
- **Five Weapon Systems**:
  - **Pulse Cannon**: Rapid-fire kinetic cannon with consecutive hit streak multiplier.
  - **Heavy Plasma**: High-yield thermal plasma bolts with distance falloff.
  - **Homing Missiles**: Radar-guided ordnance requiring physical lock-on and evadable by tight counter-maneuvers.
  - **Rail Cannon**: High-velocity charge-up projectile capable of piercing capital ship bridges and armor plating.
  - **EMP Cannon**: Electrical discharge disabling starfighter avionics and overloading capital ship shields.
- **Aim Modes (Configurable in Settings)**:
  - **Beginner Auto-Aim**: Dynamic angular target acquisition and lead-prediction targeting for novice pilots.
  - **Precision Aim**: Pure 0-assist manual flight control for competitive pilots.

### 5. Acoustic Engineering — Twin-Cylinder Exhaust Sound Profile
- Custom Web Audio synthesizer inspired by the deep, punchy exhaust note of the **Royal Enfield Continental GT 650 twin-cylinder motorcycle**:
  - Sub-bass thump (38Hz–55Hz) with mechanical attack crack.
  - Short, punchy exhaust decay avoiding electronic laser beeps.
  - Positional 3D spatial audio attenuation and rear-hemisphere cockpit muffling.

### 6. The Extinction Campaign (10 Operations / 31 Levels)
- 10 full operations comprising 31 curated combat missions.
- 6 unique boss encounters featuring dedicated AI state machines:
  - **The Executioner (`Vaelen Korr`)**: Ultra-maneuverable ace fighter with phase-shifting combat tactics.
  - **The Carrier Warden**: Heavy cruiser deploying interceptor escort wings until hangars are suppressed.
  - **Siege Breaker & Iron Revenant**: Armored assault dreadnoughts with prow rams and reinforced battery sponsons.
  - **Void Harvester**: Non-human mechanical construct protected by counter-rotating rings and 3 destructible energy cores.
  - **The Sovereign Flagship**: Three-phase apex capital dreadnought with orbital pylon relays and 10-step collapse sequence.

---

## 🎮 Flight Controls

| Key / Input | Action |
| :--- | :--- |
| **Mouse / Pointer Lock** | Pitch & Yaw Steering |
| **W / S** | Throttle Up / Down (Speed Control) |
| **A / D** | Lateral Strafe (Port / Starboard) |
| **Q / E** | Roll Left / Roll Right |
| **Shift** | Afterburner Boost |
| **Space** | Supercruise / Vertical Lift |
| **Left Click** | Fire Active Primary Weapon |
| **Right Click** | Launch Homing Missile (when locked) |
| **1 / 2 / 3 / 4 / 5** | Select Weapon (Pulse, Plasma, Missiles, Rail, EMP) |
| **Tab** | Cycle Target Lock |
| **M** | Toggle Tactical Theater Map |
| **C** *(in Map)* | Center View on Player Ship |
| **F1 / F2 / F3 / F4** | Wingman Commands (Attack, Defend, Cover, Regroup) |
| **V** | Cycle Camera View Mode (Chase / Cockpit) |
| **Esc / P** | Pause & Settings Menu |

---

## 🛠️ Tech Stack & Architecture

- **Engine**: Three.js (r174) with custom GLSL shaders (procedural nebula, shield ripples, starfields).
- **Framework**: React 19 + TypeScript.
- **Bundler**: Vite 8 with native Rolldown code-splitting.
- **Audio**: Web Audio API (procedural synthesized sound design, spatial 3D panning).
- **Physics**: Custom multi-pass swept sphere-box solid collision pipeline with spatial hash partitioning.
- **Testing**: Node.js test runner (`npx tsx --test`) with 128 automated unit tests.

### Directory Structure

```
├── docs/
│   └── screenshots/              # In-game capture documentation
├── public/                       # Static assets & audio
├── src/
│   ├── components/               # React HUD & Tactical UI
│   │   ├── GameHud.tsx           # Military mini-radar & instrument telemetry
│   │   ├── TacticalTheaterMap.tsx# Full 2D interactive theater command map
│   │   ├── StrategicCommandModal.tsx
│   │   └── PauseModal.tsx        # Settings (Aim mode, Audio, Controls)
│   ├── scene/                    # Three.js 3D Rendering & Combat
│   │   ├── AetherPrimeEngine.ts  # Game engine state coordinator
│   │   ├── spaceCombat.ts        # Space combat simulation, AI, & encounters
│   │   ├── spacecraft.ts         # Player flight dynamics & camera rig
│   │   └── materials.ts          # Shader & material library
│   └── world/                    # Pure Math, Physics & Campaign Systems
│       ├── ballistics.ts         # Ballistic trajectories, falloff & auto-aim
│       ├── solidCollisions.ts    # Multi-pass solid collision engine
│       ├── extinctionCampaign.ts # 31-level campaign configuration
│       ├── bossStateMachines.ts  # Multi-phase boss state machines
│       └── tacticalNav.test.ts   # Aviation bearing & map projection tests
```

---

## 📦 Getting Started

### Prerequisites

- **Node.js**: 18.0.0 or higher
- **npm**: 9.0.0 or higher

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/RahulGowda26/Galactic-War.git
   cd Galactic-War
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the local development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to:
   ```
   http://localhost:3000/
   ```

---

## 🧪 Testing & Verification

Run the full automated test suite (128 passing tests covering ballistics, solid collision resolution, boss state machines, save reconciliation, and tactical navigation math):

```bash
npx tsx --test src/world/*.test.ts
```

Run TypeScript verification and production build:

```bash
npm run lint && npm run build
```

---

## 📄 License

This project is licensed under the MIT License — see the repository for full details.
