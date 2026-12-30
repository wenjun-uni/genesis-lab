# System Architecture — PROJECT GENESIS

## 1. Architectural Principles
GENESIS is architected as a **strictly decoupled, zero-backend, modular browser platform** that runs both as a modular ES/CommonJS repository (for automated Node.js verification) and as a single self-contained HTML bundle for sandboxed preview environments.

```text
+-------------------------------------------------------------------+
|                     UI Controller (uiController.js)               |
|  Top Command Bar | Left Rail (Telemetry/Policy/Layers) | Timeline |
|  Right Country Drawer | Save/Restore Modal | Methodology Modal    |
+--------------------+---------------------------+------------------+
                     |                           |
         State & Events                   Sim Snapshots (2026..2100)
                     v                           v
+---------------------------------+  +------------------------------+
|  Simulation Engine              |  |  3D Globe Engine             |
|  (simulationEngine.js)          |  |  (globeEngine.js)            |
|  - Mulberry32 deterministic RNG |  |  - Procedural 1024x512 PBR   |
|  - 15 coupled global variables  |  |  - Custom GLSL Day/Night     |
|  - 16 coupled nation solvers    |  |  - BackSide Rayleigh Halo    |
|  - Strict finite/clamp guards   |  |  - Volumetric Cloud Shell    |
+---------------------------------+  |  - Trade Arcs & Satellites   |
                     ^               |  - Ocean/Wind Particles      |
                     |               |  - Graceful 2D Fallback      |
+---------------------------------+  +------------------------------+
|  Grounded Dataset (data.js)     |
|  - Observed 2025/2026 baselines |
|  - Explicitly tagged synthetics |
|  - 6 preset scenario vectors    |
+---------------------------------+
```

## 2. State Management & Conflict Prevention
- **Single Source of Truth**: `appState` in `uiController.js` owns the active `scenarioId`, `params`, `year`, `activeRun`, `countryTrajectories`, and UI drawer/tab state.
- **Deterministic Re-Computation**: Any change to policy sliders or PRNG seed invokes `Sim.runSimulation(appState.params)` synchronously (completing in ~2–3 ms for all 75 years + 16 nations), eliminating race conditions between timeline playback and parameter edits.
- **Persistence**: Snapshots are saved to `localStorage` inside `try/catch` blocks (safe for restricted iframes) and can be exported/imported as portable JSON payloads.

## 3. Graphics Pipeline & Hardware Fallbacks
- **Procedural Texture Synthesis**: Continental outlines, biome elevation, ocean bathymetry, specular masks, megacity night lights, and swirling cloud layers are synthesized once on startup via offscreen 2D canvases (no external texture CORS dependencies).
- **Custom GLSL Shaders**:
  - *Earth Surface Shader*: Computes real-time solar incidence, Blinn-Phong ocean specular reflection, warm twilight scattering at the terminator, dynamic warming arid-tint feedback, and data-lens overlays.
  - *Atmosphere Halo Shader*: BackSide additive Fresnel scattering with warming-linked haze shift.
- **Graceful Fallback**: If WebGL context creation fails or Three.js is unavailable, `create2DFallbackEngine` automatically renders an interactive 2D orthographic globe projection with country selection.
