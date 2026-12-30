# Performance Measurements & Transparent Limitations

## 1. Actual Measured Performance (Node.js v18.20.4)
Executed via `node --test tests/simulation.test.mjs`:
- **6 full planetary scenarios (2026–2100, 75 years each) + 16 coupled national trajectories**: **8.59 – 19.24 ms** total wall-clock time.
- **Single-scenario recomputation on live slider drag**: **~1.5 – 2.5 ms**, enabling smooth 60 FPS interactive parameter exploration without main-thread stutter.
- **Automated Test Suite**: **6 / 6 tests passing** (determinism, mathematical bounds, extreme parameter safety, 6-scenario divergence, 16-country coupling, performance budget).
- **Static & Visual Verification**: `check_web_app.py` passed with `0 errors, 0 warnings`; headless Chromium desktop render verified via visual inspection with zero runtime JavaScript errors.

## 2. Transparent Report of Remaining Limitations
1. **Reduced-Form Climate & Economic Model**: GENESIS uses a coupled 15-variable system-dynamics model rather than a full General Circulation Model (GCM) or multi-sector CGE trade matrix. Sub-national spatial climate tipping points (e.g., AMOC collapse, Greenland ice-sheet dynamics) are not modeled.
2. **Country Coverage**: Detailed national intelligence profiles cover 16 flagship nations (~70%+ of global GDP and ~65% of global population across all 6 inhabited continents) rather than all 195 UN member states.
3. **Procedural Continental Geometry**: To guarantee zero external texture CORS failures and fast startup in sandboxed browser iframes, Earth albedo/night/cloud maps are procedurally synthesized at `1024×512` from simplified continental polygons rather than multi-gigabyte NASA Blue Marble satellite tiles.
4. **CDN Runtime Libraries**: The standalone `genesis.html` loads Three.js r128, Chart.js 4.4.1, Tailwind CSS 3.4.17, and Lucide 0.460.0 from pinned public CDNs; offline execution without internet requires bundling those 4 libraries locally.
