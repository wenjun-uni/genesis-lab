/* ============================================================================
 * PROJECT GENESIS — Grounded Planetary & National Baseline Dataset (2025–2026)
 * ============================================================================
 * Provenance Policy:
 *   - "observed": Sourced directly from public datasets (IMF WEO Oct 2026,
 *     UN WPP 2024, World Bank WDI 2025, NOAA Mauna Loa 2026, Global Carbon
 *     Budget 2024/2025, Ember Global Electricity Review 2025, ND-GAIN 2024).
 *   - "synthetic": Explicitly labeled modeled/synthetic baseline indicators
 *     where standardized global public indices are unavailable.
 * ============================================================================ */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GenesisData = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GLOBAL_BASELINE_2026 = {
    year: 2026,
    populationB: 8.26,          // UN WPP 2024 (8.2B in 2024 -> ~8.26B in 2026)
    gdpT: 128.0,                // IMF WEO Oct 2026 nominal global GDP ($128.00T)
    energyEJ: 630.0,            // Modeled primary energy consumption (EJ/yr)
    renewableShare: 34.0,       // Clean/renewable share (Ember 2025: 40.9% clean electricity)
    co2EmissionsGt: 41.6,       // Global Carbon Budget 2024 total anthropogenic CO2 (38.6 Gt fossil + LULUCF)
    co2Ppm: 426.7,              // NOAA Mauna Loa Oct 2026 average (426.69 ppm)
    warmingC: 1.48,             // Global mean temperature anomaly vs 1850-1900 (°C)
    aiIndex: 22.0,              // Synthetic AI capability & deployment index (0-100)
    techIndex: 38.0,            // Synthetic general technological progress index (0-100)
    tradeIndex: 64.0,           // Synthetic international trade openness index (0-100)
    urbanizationPct: 58.1,      // World Bank WDI 2025 (57.8% in 2025 -> ~58.1% in 2026)
    foodWaterIndex: 68.0,       // Synthetic global food & water security index (0-100)
    healthIndex: 71.0,          // Synthetic global public health index (0-100)
    educationIndex: 66.0,       // Synthetic global education index (0-100)
    migrationM: 28.0            // Synthetic annual climate/economic migration (Millions/yr)
  };

  const DATA_SOURCES_REGISTRY = [
    {
      id: 'imf_weo_2026',
      name: 'IMF World Economic Outlook (Oct 2026)',
      coverage: 'Nominal GDP (2026 projections) for World and 16 flagship nations',
      license: 'Public Data / IMF Terms of Use',
      limitations: 'Nominal USD reflects exchange-rate fluctuations; 2026 values are IMF projections.'
    },
    {
      id: 'un_wpp_2024',
      name: 'UN DESA World Population Prospects 2024',
      coverage: '2025–2026 national populations, global peak (~10.3B in 2080s), median age & age brackets',
      license: 'CC BY 3.0 IGO',
      limitations: 'Medium-variant projections; fertility trajectories after 2040 carry wide uncertainty.'
    },
    {
      id: 'gcp_2025',
      name: 'Global Carbon Project / Budget 2024 & 2025',
      coverage: 'Global fossil (38.6 Gt) & total (41.6 Gt) CO2 emissions; territorial CO2 for major emitters',
      license: 'CC BY 4.0',
      limitations: 'Territorial inventories exclude international aviation/shipping and embodied trade transfers.'
    },
    {
      id: 'noaa_gml_2026',
      name: 'NOAA Global Monitoring Laboratory (Mauna Loa)',
      coverage: 'Atmospheric CO2 concentration (426.69 ppm Oct 2026; 432 ppm May 2026 peak)',
      license: 'Public Domain (U.S. Government)',
      limitations: 'Single northern-hemisphere baseline station; seasonal amplitude ~6 ppm.'
    },
    {
      id: 'ember_2025',
      name: 'Ember Global Electricity Review 2025',
      coverage: '2024 global clean electricity share (40.9%) and fossil decline (59.1%)',
      license: 'CC BY-SA 4.0',
      limitations: 'Electricity generation share differs from total primary energy share (transport/heat).'
    },
    {
      id: 'wb_wdi_2025',
      name: 'World Bank World Development Indicators (2025)',
      coverage: 'Global (57.8%) and national urbanization rates; 2025 GDP benchmarks',
      license: 'CC BY 4.0',
      limitations: 'National statistical definitions of "urban" vary across countries.'
    },
    {
      id: 'nd_gain_2024',
      name: 'Notre Dame Global Adaptation Initiative (ND-GAIN 2024)',
      coverage: 'Climate readiness & vulnerability index scores for OECD and global economies',
      license: 'CC BY 4.0',
      limitations: 'Composite index; national averages mask acute sub-national coastal/arid exposure.'
    },
    {
      id: 'genesis_synthetic',
      name: 'GENESIS Synthetic / Modeled Indicators',
      coverage: 'AI Index, Tech Index, Trade Openness, Food/Water, Health, Education, Migration & 2027–2100 projections',
      license: 'MIT (Simulation Output)',
      limitations: 'Hypothetical system-dynamics constructs—NOT empirical forecasts or verified facts.'
    }
  ];

  const DEFAULT_PARAMS = {
    aiInvestment: 1.0,          // 0.2 to 2.5
    cleanEnergyPolicy: 1.0,     // 0.2 to 2.5
    carbonTaxStrength: 0.8,     // 0.0 to 2.5
    tradeOpenness: 1.0,         // 0.2 to 2.0
    humanCapitalFunding: 1.0,   // 0.3 to 2.2
    climateSensitivity: 1.0,    // 0.6 to 1.8 (multiplier on equilibrium climate sensitivity)
    seed: 202601                // Deterministic PRNG seed
  };

  const SCENARIOS = {
    baseline: {
      id: 'baseline',
      name: 'Baseline Development',
      shortName: 'Baseline',
      color: '#38bdf8',
      tagline: 'Current policy trajectory with steady AI adoption and gradual energy transition.',
      description: 'Extends 2026 policy commitments: renewables reach ~65%, AI boosts productivity steadily, global GDP approaches ~$489T, and warming reaches ~+2.65°C by 2100.',
      params: {
        aiInvestment: 1.0,
        cleanEnergyPolicy: 1.0,
        carbonTaxStrength: 0.75,
        tradeOpenness: 1.0,
        humanCapitalFunding: 1.0,
        climateSensitivity: 1.0,
        seed: 202601
      }
    },
    ai_accel: {
      id: 'ai_accel',
      name: 'Accelerated Artificial Intelligence',
      shortName: 'AI Accel',
      color: '#a855f7',
      tagline: 'Breakthrough AI productivity boom coupled with surging compute energy demand.',
      description: 'Massive capital flows into frontier AI and robotics accelerate GDP and scientific breakthroughs, but data-center energy demand strains grids unless paired with clean power.',
      params: {
        aiInvestment: 2.25,
        cleanEnergyPolicy: 1.15,
        carbonTaxStrength: 0.7,
        tradeOpenness: 1.25,
        humanCapitalFunding: 1.25,
        climateSensitivity: 1.0,
        seed: 202602
      }
    },
    clean_rev: {
      id: 'clean_rev',
      name: 'Clean Energy Revolution',
      shortName: 'Clean Energy',
      color: '#10b981',
      tagline: 'Aggressive solar, storage, nuclear, and carbon pricing drive rapid decarbonization.',
      description: 'Coordinated industrial policy and steep carbon pricing push renewables past 85% before 2070, stabilizing atmospheric CO2 and limiting end-of-century warming well below 2.0°C.',
      params: {
        aiInvestment: 1.2,
        cleanEnergyPolicy: 2.35,
        carbonTaxStrength: 2.2,
        tradeOpenness: 1.15,
        humanCapitalFunding: 1.2,
        climateSensitivity: 1.0,
        seed: 202603
      }
    },
    recession: {
      id: 'recession',
      name: 'Global Economic Recession',
      shortName: 'Recession',
      color: '#f59e0b',
      tagline: 'Trade fragmentation, capital contraction, and stalled technological diffusion.',
      description: 'Geopolitical decoupling and prolonged financial deleveraging suppress trade, R&D, and clean-tech capex. Lower output slows emissions slightly, but human development and resilience lag.',
      params: {
        aiInvestment: 0.45,
        cleanEnergyPolicy: 0.55,
        carbonTaxStrength: 0.3,
        tradeOpenness: 0.4,
        humanCapitalFunding: 0.55,
        climateSensitivity: 1.0,
        seed: 202604
      }
    },
    climate_crisis: {
      id: 'climate_crisis',
      name: 'Severe Climate Crisis',
      shortName: 'Climate Crisis',
      color: '#ef4444',
      tagline: 'Fossil lock-in and high climate sensitivity trigger compounding ecological shocks.',
      description: 'Delayed decarbonization and high climate feedback sensitivity push warming past +3.5°C, eroding agricultural yields, water security, GDP, and driving mass climate migration.',
      params: {
        aiInvestment: 0.8,
        cleanEnergyPolicy: 0.3,
        carbonTaxStrength: 0.1,
        tradeOpenness: 0.7,
        humanCapitalFunding: 0.75,
        climateSensitivity: 1.55,
        seed: 202605
      }
    },
    global_coop: {
      id: 'global_coop',
      name: 'Sustainable Global Cooperation',
      shortName: 'Global Coop',
      color: '#06b6d4',
      tagline: 'Multilateral governance aligns AI, open trade, human capital, and net-zero transition.',
      description: 'Harmonized climate treaties, open scientific exchange, and equitable education/health investments maximize planetary resilience, shared prosperity, and rapid decarbonization.',
      params: {
        aiInvestment: 1.65,
        cleanEnergyPolicy: 2.1,
        carbonTaxStrength: 1.9,
        tradeOpenness: 1.75,
        humanCapitalFunding: 1.85,
        climateSensitivity: 0.95,
        seed: 202606
      }
    }
  };

  // 16 Flagship Nations covering all 6 inhabited continents
  // Coordinates are real capital/economic-hub [lat, lon]
  const COUNTRIES = [
    {
      code: 'USA',
      name: 'United States',
      region: 'North America',
      hub: 'New York / Washington',
      lat: 38.9,
      lon: -77.0,
      popM: 347.3,          // UN WPP 2024 (2025)
      gdpT: 32.64,          // IMF WEO Oct 2026
      co2Mt: 4904,          // Global Carbon Budget 2025 (2024)
      renewablePct: 24,     // Modeled primary/clean mix baseline
      nuclearPct: 18,
      fossilPct: 58,
      urbanPct: 80.2,       // World Bank WDI 2025
      medianAge: 38.7,      // UN WPP 2024 (North America ref)
      ndGain: 65.7,         // ND-GAIN 2024 observed
      aiScore: 94,          // Synthetic
      techScore: 92,        // Synthetic
      growthBias: 0.019,
      fertilityBias: -0.002,
      climateVuln: 0.28,    // 0 (low) to 1 (extreme)
      partners: ['CHN', 'CAN', 'DEU', 'JPN', 'GBR', 'KOR'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'observed', urban: 'observed', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'CHN',
      name: 'China',
      region: 'East Asia',
      hub: 'Beijing / Shanghai',
      lat: 31.2,
      lon: 121.5,
      popM: 1416.0,         // UN WPP 2024 (2025)
      gdpT: 21.55,          // IMF WEO Oct 2026
      co2Mt: 12289,         // Global Carbon Budget 2025 (2024)
      renewablePct: 35,
      nuclearPct: 5,
      fossilPct: 60,
      urbanPct: 66.3,       // World Bank WDI 2025
      medianAge: 40.6,      // UN WPP 2024 (2026)
      ndGain: 59.5,         // Modeled
      aiScore: 88,
      techScore: 86,
      growthBias: 0.031,
      fertilityBias: -0.008,
      climateVuln: 0.42,
      partners: ['USA', 'JPN', 'KOR', 'DEU', 'AUS', 'IDN'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'observed', urban: 'observed', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'IND',
      name: 'India',
      region: 'South Asia',
      hub: 'New Delhi / Mumbai',
      lat: 28.6,
      lon: 77.2,
      popM: 1464.0,         // UN WPP 2024 (2025)
      gdpT: 4.06,           // IMF WEO Oct 2026
      co2Mt: 3193,          // Global Carbon Budget 2025 (2024)
      renewablePct: 22,
      nuclearPct: 3,
      fossilPct: 75,
      urbanPct: 35.7,       // World Bank WDI 2025
      medianAge: 28.8,      // Modeled from UN WPP 2024
      ndGain: 46.2,         // Modeled
      aiScore: 68,
      techScore: 65,
      growthBias: 0.052,
      fertilityBias: 0.006,
      climateVuln: 0.68,
      partners: ['USA', 'CHN', 'SAU', 'GBR', 'DEU', 'IDN'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'observed', urban: 'observed', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'DEU',
      name: 'Germany',
      region: 'Europe',
      hub: 'Berlin / Frankfurt',
      lat: 52.5,
      lon: 13.4,
      popM: 84.1,           // UN WPP 2024 (2025)
      gdpT: 5.47,           // IMF WEO Oct 2026
      co2Mt: 596,           // Modeled GCB 2024
      renewablePct: 52,
      nuclearPct: 0,
      fossilPct: 48,
      urbanPct: 82.1,       // World Bank WDI 2025
      medianAge: 46.8,      // UN WPP 2024 (2026)
      ndGain: 69.2,         // ND-GAIN 2024 observed
      aiScore: 76,
      techScore: 85,
      growthBias: 0.012,
      fertilityBias: -0.005,
      climateVuln: 0.22,
      partners: ['USA', 'CHN', 'FRA', 'GBR', 'JPN'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'observed', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'JPN',
      name: 'Japan',
      region: 'East Asia',
      hub: 'Tokyo',
      lat: 35.7,
      lon: 139.7,
      popM: 123.1,          // UN WPP 2024 (2025)
      gdpT: 4.34,           // IMF WEO Oct 2026
      co2Mt: 988,           // Modeled GCB 2024
      renewablePct: 26,
      nuclearPct: 9,
      fossilPct: 65,
      urbanPct: 92.0,       // Modeled WDI
      medianAge: 51.1,      // UN WPP 2024 (2026)
      ndGain: 65.7,         // ND-GAIN 2024 observed
      aiScore: 78,
      techScore: 88,
      growthBias: 0.009,
      fertilityBias: -0.009,
      climateVuln: 0.34,
      partners: ['USA', 'CHN', 'KOR', 'AUS', 'DEU'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'GBR',
      name: 'United Kingdom',
      region: 'Europe',
      hub: 'London',
      lat: 51.5,
      lon: -0.1,
      popM: 69.6,           // UN WPP 2024 (2025)
      gdpT: 4.27,           // IMF WEO Oct 2026
      co2Mt: 305,           // Modeled GCB 2024
      renewablePct: 48,
      nuclearPct: 14,
      fossilPct: 38,
      urbanPct: 84.6,
      medianAge: 40.6,
      ndGain: 68.6,         // ND-GAIN 2024 observed
      aiScore: 84,
      techScore: 84,
      growthBias: 0.015,
      fertilityBias: -0.003,
      climateVuln: 0.24,
      partners: ['USA', 'DEU', 'FRA', 'CHN', 'IND'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'FRA',
      name: 'France',
      region: 'Europe',
      hub: 'Paris',
      lat: 48.9,
      lon: 2.35,
      popM: 66.7,           // UN WPP 2024 (2025)
      gdpT: 3.55,           // IMF WEO Oct 2026
      co2Mt: 282,           // Modeled GCB 2024
      renewablePct: 28,
      nuclearPct: 62,
      fossilPct: 10,
      urbanPct: 81.8,
      medianAge: 42.4,
      ndGain: 65.9,         // ND-GAIN 2024 observed
      aiScore: 79,
      techScore: 82,
      growthBias: 0.014,
      fertilityBias: -0.002,
      climateVuln: 0.25,
      partners: ['DEU', 'GBR', 'USA', 'CHN'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'BRA',
      name: 'Brazil',
      region: 'South America',
      hub: 'São Paulo',
      lat: -23.5,
      lon: -46.6,
      popM: 212.8,          // UN WPP 2024 (2025)
      gdpT: 2.65,           // IMF WEO Oct 2026
      co2Mt: 486,           // Modeled GCB 2024
      renewablePct: 84,     // High hydro + wind + solar (Ember 2025)
      nuclearPct: 2,
      fossilPct: 14,
      urbanPct: 88.2,       // World Bank WDI 2025
      medianAge: 34.7,
      ndGain: 51.4,
      aiScore: 54,
      techScore: 58,
      growthBias: 0.023,
      fertilityBias: 0.001,
      climateVuln: 0.52,
      partners: ['CHN', 'USA', 'DEU', 'ZAF'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'observed', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'CAN',
      name: 'Canada',
      region: 'North America',
      hub: 'Toronto / Ottawa',
      lat: 43.7,
      lon: -79.4,
      popM: 40.1,           // UN WPP 2024 (2025)
      gdpT: 2.49,           // IMF WEO Oct 2026
      co2Mt: 549,           // Modeled GCB 2024
      renewablePct: 68,     // High hydro + wind (Ember 2025)
      nuclearPct: 14,
      fossilPct: 18,
      urbanPct: 81.9,
      medianAge: 40.9,
      ndGain: 68.0,         // ND-GAIN 2024 observed
      aiScore: 82,
      techScore: 81,
      growthBias: 0.017,
      fertilityBias: 0.002,
      climateVuln: 0.27,
      partners: ['USA', 'CHN', 'GBR', 'JPN'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'KOR',
      name: 'South Korea',
      region: 'East Asia',
      hub: 'Seoul',
      lat: 37.6,
      lon: 127.0,
      popM: 51.7,           // UN WPP 2024 (2025)
      gdpT: 2.25,           // IMF WEO Oct 2026
      co2Mt: 577,           // Modeled GCB 2024
      renewablePct: 12,
      nuclearPct: 30,
      fossilPct: 58,
      urbanPct: 81.5,
      medianAge: 47.3,      // UN WPP 2024 (2026)
      ndGain: 68.3,         // ND-GAIN 2024 observed
      aiScore: 85,
      techScore: 90,
      growthBias: 0.020,
      fertilityBias: -0.011,
      climateVuln: 0.29,
      partners: ['CHN', 'USA', 'JPN', 'AUS'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'AUS',
      name: 'Australia',
      region: 'Oceania',
      hub: 'Sydney / Canberra',
      lat: -33.9,
      lon: 151.2,
      popM: 27.0,           // Modeled UN WPP 2024
      gdpT: 2.11,           // IMF WEO Oct 2026
      co2Mt: 382,           // Modeled GCB 2024
      renewablePct: 39,
      nuclearPct: 0,
      fossilPct: 61,
      urbanPct: 86.6,
      medianAge: 38.0,
      ndGain: 67.9,         // ND-GAIN 2024 observed
      aiScore: 73,
      techScore: 79,
      growthBias: 0.021,
      fertilityBias: 0.003,
      climateVuln: 0.38,
      partners: ['CHN', 'JPN', 'KOR', 'USA', 'IDN'],
      provenance: { gdp: 'observed', pop: 'synthetic', co2: 'synthetic', urban: 'synthetic', ndGain: 'observed', ai: 'synthetic' }
    },
    {
      code: 'IDN',
      name: 'Indonesia',
      region: 'Southeast Asia',
      hub: 'Jakarta',
      lat: -6.2,
      lon: 106.8,
      popM: 285.7,          // UN WPP 2024 (2025)
      gdpT: 1.48,           // IMF WEO Oct 2026
      co2Mt: 733,           // Modeled GCB 2024
      renewablePct: 16,
      nuclearPct: 0,
      fossilPct: 84,
      urbanPct: 59.0,       // World Bank WDI 2025
      medianAge: 30.2,
      ndGain: 48.5,
      aiScore: 48,
      techScore: 52,
      growthBias: 0.044,
      fertilityBias: 0.005,
      climateVuln: 0.64,
      partners: ['CHN', 'JPN', 'USA', 'IND', 'AUS'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'observed', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'SAU',
      name: 'Saudi Arabia',
      region: 'Middle East',
      hub: 'Riyadh',
      lat: 24.7,
      lon: 46.7,
      popM: 34.6,           // Modeled UN WPP 2024
      gdpT: 1.34,           // IMF WEO Oct 2026
      co2Mt: 705,           // Modeled from GCB 2025 (20.4 t/capita)
      renewablePct: 5,
      nuclearPct: 0,
      fossilPct: 95,
      urbanPct: 85.0,
      medianAge: 29.6,
      ndGain: 56.2,
      aiScore: 66,
      techScore: 68,
      growthBias: 0.028,
      fertilityBias: 0.008,
      climateVuln: 0.56,
      partners: ['CHN', 'IND', 'JPN', 'USA', 'EGY'],
      provenance: { gdp: 'observed', pop: 'synthetic', co2: 'synthetic', urban: 'synthetic', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'ZAF',
      name: 'South Africa',
      region: 'Southern Africa',
      hub: 'Johannesburg',
      lat: -26.2,
      lon: 28.0,
      popM: 64.7,           // UN WPP 2024 (2025)
      gdpT: 0.49,           // IMF WEO Oct 2026
      co2Mt: 405,           // Modeled GCB 2024
      renewablePct: 14,
      nuclearPct: 4,
      fossilPct: 82,
      urbanPct: 68.8,
      medianAge: 28.4,
      ndGain: 46.8,
      aiScore: 44,
      techScore: 51,
      growthBias: 0.022,
      fertilityBias: 0.008,
      climateVuln: 0.58,
      partners: ['CHN', 'DEU', 'USA', 'GBR', 'BRA'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'EGY',
      name: 'Egypt',
      region: 'North Africa',
      hub: 'Cairo',
      lat: 30.0,
      lon: 31.2,
      popM: 118.4,          // UN WPP 2024 (2025)
      gdpT: 0.44,           // IMF WEO Oct 2026
      co2Mt: 266,           // Modeled GCB 2024
      renewablePct: 13,
      nuclearPct: 0,
      fossilPct: 87,
      urbanPct: 43.2,
      medianAge: 24.5,
      ndGain: 45.1,
      aiScore: 41,
      techScore: 47,
      growthBias: 0.036,
      fertilityBias: 0.013,
      climateVuln: 0.69,
      partners: ['SAU', 'CHN', 'DEU', 'USA', 'NGA'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'synthetic', ai: 'synthetic' }
    },
    {
      code: 'NGA',
      name: 'Nigeria',
      region: 'West Africa',
      hub: 'Lagos / Abuja',
      lat: 6.5,
      lon: 3.4,
      popM: 237.5,          // UN WPP 2024 (2025)
      gdpT: 0.39,           // IMF WEO Oct 2026
      co2Mt: 132,           // Modeled GCB 2024
      renewablePct: 21,
      nuclearPct: 0,
      fossilPct: 79,
      urbanPct: 54.3,
      medianAge: 18.1,      // UN WPP Africa youth structure
      ndGain: 38.4,
      aiScore: 36,
      techScore: 42,
      growthBias: 0.048,
      fertilityBias: 0.020,
      climateVuln: 0.78,
      partners: ['IND', 'CHN', 'GBR', 'USA', 'EGY'],
      provenance: { gdp: 'observed', pop: 'observed', co2: 'synthetic', urban: 'synthetic', ndGain: 'synthetic', ai: 'synthetic' }
    }
  ];

  // Key global trade & transport corridors for 3D arc visualization
  const TRADE_CORRIDORS = [
    ['USA', 'CHN'], ['USA', 'DEU'], ['USA', 'GBR'], ['USA', 'JPN'], ['USA', 'CAN'],
    ['CHN', 'DEU'], ['CHN', 'JPN'], ['CHN', 'KOR'], ['CHN', 'AUS'], ['CHN', 'IDN'], ['CHN', 'BRA'],
    ['DEU', 'FRA'], ['DEU', 'GBR'], ['IND', 'USA'], ['IND', 'SAU'], ['IND', 'IDN'],
    ['BRA', 'USA'], ['SAU', 'CHN'], ['SAU', 'EGY'], ['GBR', 'NGA'], ['ZAF', 'CHN'], ['EGY', 'DEU']
  ];

  return {
    GLOBAL_BASELINE_2026,
    DATA_SOURCES_REGISTRY,
    DEFAULT_PARAMS,
    SCENARIOS,
    COUNTRIES,
    TRADE_CORRIDORS
  };
}));
