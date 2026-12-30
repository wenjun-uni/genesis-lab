# Data Sources & Provenance — PROJECT GENESIS

All baseline figures in `src/data.js` are explicitly tagged as `observed` (public international datasets) or `synthetic` (modeled baseline constructs). No paid external APIs are required.

| Dataset | Release / Date | Fields Grounded in GENESIS | License | Known Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **IMF World Economic Outlook** | Oct 2026 | Global nominal GDP ($128.0T) & 16 national nominal GDPs | Public Data | Nominal USD reflects FX rates; 2026 values are projections |
| **UN DESA World Population Prospects** | 2024 Revision (2025/2026) | Global population (~8.26B), 14+ national populations, median ages | CC BY 3.0 IGO | Medium-variant demographic assumptions |
| **Global Carbon Project (GCB)** | 2024 & 2025 | Global fossil (38.6 Gt) & total (41.6 Gt) CO₂; China, USA, India CO₂ | CC BY 4.0 | Territorial accounting excludes aviation/shipping & embodied trade |
| **NOAA Global Monitoring Lab** | Oct / May 2026 | Mauna Loa atmospheric CO₂ (426.69 ppm Oct 2026; 432 ppm May peak) | Public Domain | Single northern-hemisphere baseline station |
| **Ember Global Electricity Review** | 2025 (2024 data) | Global clean electricity share (40.9%) & fossil share (59.1%) | CC BY-SA 4.0 | Electricity mix differs from total primary energy |
| **World Bank WDI** | 2025 | Global (57.8%) & major national urbanization rates | CC BY 4.0 | National definitions of "urban" vary |
| **ND-GAIN Country Index** | 2024 | Climate readiness/resilience scores (DEU, GBR, KOR, CAN, AUS, FRA, JPN, USA) | CC BY 4.0 | National averages mask local coastal/arid extremes |
| **GENESIS Synthetic Layer** | 2026 | AI/Tech indices, Trade Openness, Food/Water, Health, Education, Migration, & 2027–2100 outputs | MIT | Exploratory model constructs, not empirical facts |
