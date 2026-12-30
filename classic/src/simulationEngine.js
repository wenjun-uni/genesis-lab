/* ============================================================================
 * PROJECT GENESIS — Coupled Civilization Mathematical Simulation Engine
 * ============================================================================
 * Pure, deterministic, seeded system-dynamics solver (2026–2100).
 * Models 15 coupled planetary state variables + 16 national trajectories.
 * Zero DOM dependencies: runs identically in Browser, Web Worker, and Node.js.
 * ============================================================================ */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const data = require('./data.js');
    module.exports = factory(data);
  } else {
    root.GenesisSim = factory(root.GenesisData);
  }
}(typeof self !== 'undefined' ? self : this, function (Data) {
  'use strict';

  const START_YEAR = 2026;
  const END_YEAR = 2100;

  // Deterministic 32-bit PRNG (Mulberry32) for reproducible stochastic perturbations
  function createPRNG(seed) {
    let a = (Number(seed) || 202601) >>> 0;
    return function nextRand() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    return val < min ? min : (val > max ? max : val);
  }

  function sanitizeParams(rawParams) {
    const p = Object.assign({}, Data.DEFAULT_PARAMS, rawParams || {});
    return {
      aiInvestment: clamp(Number(p.aiInvestment), 0.1, 3.0),
      cleanEnergyPolicy: clamp(Number(p.cleanEnergyPolicy), 0.1, 3.0),
      carbonTaxStrength: clamp(Number(p.carbonTaxStrength), 0.0, 3.0),
      tradeOpenness: clamp(Number(p.tradeOpenness), 0.1, 2.5),
      humanCapitalFunding: clamp(Number(p.humanCapitalFunding), 0.1, 2.5),
      climateSensitivity: clamp(Number(p.climateSensitivity), 0.5, 2.2),
      seed: Math.floor(clamp(Number(p.seed), 1, 2147483647))
    };
  }

  /**
   * Runs a full 2026–2100 planetary simulation for a given parameter vector.
   * Returns { params, timeline: Array<GlobalYearState>, summary }
   */
  function runSimulation(rawParams) {
    const params = sanitizeParams(rawParams);
    const rand = createPRNG(params.seed);

    const timeline = [];
    let state = Object.assign({}, Data.GLOBAL_BASELINE_2026, {
      gdpPerCapitaK: Number((Data.GLOBAL_BASELINE_2026.gdpT * 1000 / Data.GLOBAL_BASELINE_2026.populationB).toFixed(2)),
      cumulativeCo2Gt: 0,
      climateDamagePct: 0.8
    });
    timeline.push(Object.assign({}, state));

    let cumulativeCo2 = 0;

    for (let year = START_YEAR + 1; year <= END_YEAR; year++) {
      const prev = state;
      const t = year - START_YEAR; // 1..74

      // Small deterministic macro volatility (+/- 0.25%)
      const macroNoise = (rand() - 0.5) * 0.005;
      const weatherNoise = (rand() - 0.5) * 0.04;

      // 1. Education & Human Capital (driven by funding, GDP/cap, AI tutoring; hurt by extreme warming)
      const gdpPerCap = (prev.gdpT * 1000) / Math.max(prev.populationB, 1.0); // $k/person
      const wealthFactor = clamp(Math.log10(Math.max(gdpPerCap, 2)) / 2.2, 0.2, 1.3);
      const eduGrowth = (0.38 * params.humanCapitalFunding * wealthFactor + 0.004 * prev.aiIndex)
        * (1 - prev.educationIndex / 100)
        - Math.max(0, prev.warmingC - 2.6) * 0.12;
      const educationIndex = clamp(prev.educationIndex + eduGrowth, 20, 99);

      // 2. Trade Openness & Global Integration (policy + tech logistics - climate disruption)
      const tradeTarget = clamp(32 + 34 * params.tradeOpenness + 0.12 * prev.techIndex - Math.max(0, prev.warmingC - 2.3) * 8.5, 18, 98);
      const tradeIndex = clamp(prev.tradeIndex + (tradeTarget - prev.tradeIndex) * 0.12 + macroNoise * 18, 15, 98);

      // 3. AI Development (logistic S-curve driven by investment, education, trade, and capital)
      const aiCeiling = clamp(72 + 16 * params.aiInvestment + 0.15 * educationIndex, 45, 99.5);
      const aiRate = 0.055 * params.aiInvestment * (0.5 + 0.005 * educationIndex) * (0.65 + 0.005 * tradeIndex);
      const aiDelta = aiRate * prev.aiIndex * (1 - prev.aiIndex / aiCeiling);
      const aiIndex = clamp(prev.aiIndex + aiDelta, 5, 99.5);

      // 4. General Technological Progress (AI spillovers + R&D + trade diffusion)
      const techCeiling = clamp(78 + 0.22 * aiIndex, 55, 99.5);
      const techDelta = (0.022 * (0.6 + 0.4 * params.aiInvestment) + 0.0007 * aiIndex) * (techCeiling - prev.techIndex) * (0.7 + 0.004 * tradeIndex);
      const techIndex = clamp(prev.techIndex + techDelta, 15, 99.5);

      // 5. Renewable Energy Adoption (S-curve accelerated by clean policy, carbon tax, and tech cost drop)
      const renMax = clamp(36 + 34 * params.cleanEnergyPolicy + 10 * params.carbonTaxStrength, 40, 97.0);
      const renRate = 0.024 * (0.35 + 0.65 * params.cleanEnergyPolicy) * (1 + 0.32 * params.carbonTaxStrength) * (0.72 + 0.005 * techIndex);
      const renDelta = renRate * (prev.renewableShare / 100) * (renMax - prev.renewableShare);
      const renewableShare = clamp(prev.renewableShare + renDelta, 8, 97.5);

      // 6. Energy Demand (scales with GDP + AI compute load, reduced by tech efficiency & carbon price)
      const aiComputeLoad = 1 + 0.0022 * aiIndex * (0.6 + 0.4 * params.aiInvestment);
      const efficiencyGain = 1 - 0.0105 * (0.5 + 0.01 * techIndex) - 0.003 * params.carbonTaxStrength;
      const gdpEnergyElast = Math.pow(prev.gdpT / Data.GLOBAL_BASELINE_2026.gdpT, 0.52);
      const targetEnergy = 630 * gdpEnergyElast * aiComputeLoad * Math.pow(Math.max(efficiencyGain, 0.96), t * 0.55);
      const energyEJ = clamp(prev.energyEJ + (targetEnergy - prev.energyEJ) * 0.28, 320, 1850);

      // 7. Carbon Emissions (fossil energy + industrial/land-use - carbon capture)
      const fossilFrac = clamp(1 - renewableShare / 100, 0.015, 0.95);
      const carbonIntensity = 0.088 * (1 - 0.0025 * techIndex); // Gt CO2 per fossil EJ
      const energyCo2 = energyEJ * fossilFrac * carbonIntensity;
      const nonEnergyCo2 = Math.max(1.2, 6.2 * (1 - 0.005 * techIndex) * (1 - 0.14 * params.carbonTaxStrength));
      const carbonCapture = clamp((0.025 * techIndex * params.carbonTaxStrength + 0.015 * params.cleanEnergyPolicy * techIndex) * (t / 74) * 5.2, 0, 12);
      const co2EmissionsGt = clamp(energyCo2 + nonEnergyCo2 - carbonCapture, -4.0, 95.0);
      cumulativeCo2 = Math.max(0, cumulativeCo2 + Math.max(0, co2EmissionsGt));

      // 8. Atmospheric CO2 (ppm) — airborne fraction ~48% minus ocean/biosphere drawdown
      const naturalSinkPpm = 0.0045 * Math.max(0, prev.co2Ppm - 280);
      const dPpm = (co2EmissionsGt * 0.48) / 7.81 - naturalSinkPpm * 0.32;
      const co2Ppm = clamp(prev.co2Ppm + dPpm, 280, 1050);

      // 9. Global Warming Anomaly (°C vs 1850–1900)
      // Equilibrium forcing ~ 3.0 * sensitivity * log2(co2Ppm / 280), with thermal inertia
      const eqWarming = 3.05 * params.climateSensitivity * Math.log2(co2Ppm / 280) + 0.18;
      const warmingLag = (eqWarming - prev.warmingC) * 0.055;
      const warmingC = clamp(prev.warmingC + warmingLag + weatherNoise * 0.18, 0.9, 6.2);

      // 10. Climate Damage Function (Nordhaus-inspired quadratic damage % of GDP)
      const climateDamagePct = clamp(0.32 * Math.pow(Math.max(0, warmingC - 0.5), 2.15), 0.1, 38.0);

      // 11. Urbanization (logistic convergence toward ~82-88%, accelerated by GDP & tech)
      const urbanTarget = clamp(76 + 0.12 * techIndex, 64, 89);
      const urbanizationPct = clamp(prev.urbanizationPct + 0.028 * (urbanTarget - prev.urbanizationPct), 45, 92);

      // 12. Food & Water Security Index (agri-tech + irrigation vs warming & population stress)
      const heatStress = Math.pow(Math.max(0, warmingC - 1.5), 1.65) * 9.5;
      const popStress = Math.max(0, prev.populationB - 8.5) * 2.2;
      const agriBoost = 0.34 * techIndex + 0.18 * educationIndex + 6.5 * params.humanCapitalFunding;
      const foodTarget = clamp(46 + agriBoost - heatStress - popStress, 12, 98);
      const foodWaterIndex = clamp(prev.foodWaterIndex + (foodTarget - prev.foodWaterIndex) * 0.14, 10, 98);

      // 13. Public Health Index (biotech/AI medicine + nutrition + funding - heat/pollution)
      const pollutionPenalty = clamp(co2EmissionsGt * 0.14, 0, 12);
      const heatMortality = Math.pow(Math.max(0, warmingC - 1.8), 1.5) * 6.5;
      const healthTarget = clamp(36 + 0.30 * foodWaterIndex + 0.25 * techIndex + 0.12 * aiIndex + 7.5 * params.humanCapitalFunding - pollutionPenalty - heatMortality, 18, 99);
      const healthIndex = clamp(prev.healthIndex + (healthTarget - prev.healthIndex) * 0.12, 15, 99);

      // 14. Population Dynamics (UN WPP 2024 calibrated: 8.26B in 2026 -> peak ~10.2B around 2078-2085)
      const demographicMomentum = 0.0092 * Math.exp(-t / 42);
      const transitionDrag = 0.00011 * Math.max(0, educationIndex - 62) + 0.00012 * Math.max(0, urbanizationPct - 56) + 0.00003 * Math.min(gdpPerCap, 90);
      const mortalityAdjust = (healthIndex - 71) * 0.00007 - Math.max(0, warmingC - 2.6) * 0.0016;
      const popGrowthRate = clamp(demographicMomentum - transitionDrag + mortalityAdjust, -0.009, 0.014);
      const populationB = clamp(prev.populationB * (1 + popGrowthRate), 3.5, 13.5);

      // 15. Economic Growth (Real-equivalent GDP Trillions USD, 2026 baseline $128T)
      const baseTfp = 0.0085;
      const aiProdBoost = 0.00011 * Math.max(0, aiIndex - 20) * (0.4 + 0.6 * Math.min(params.aiInvestment, 2.2));
      const techProdBoost = 0.00007 * Math.max(0, techIndex - 38);
      const tradeBoost = (tradeIndex - 62) * 0.00022;
      const humanCapBoost = (educationIndex + healthIndex - 142) * 0.00011;
      const climateDrag = (climateDamagePct / 100) * 0.15;
      const carbonTransitionDrag = params.carbonTaxStrength * 0.0015 * Math.exp(-t / 16);
      const gdpGrowthRate = clamp(
        baseTfp + aiProdBoost + techProdBoost + tradeBoost + humanCapBoost - climateDrag - carbonTransitionDrag + macroNoise,
        -0.032,
        0.039
      );
      const gdpT = clamp(prev.gdpT * (1 + gdpGrowthRate), 30.0, 1800.0);

      // 16. Human Migration (climate stress + food/water deficit + urbanization friction)
      const migrationTarget = clamp(
        18 + Math.pow(Math.max(0, warmingC - 1.3), 1.85) * 34 + Math.max(0, 72 - foodWaterIndex) * 1.45 - (tradeIndex - 50) * 0.12,
        10,
        360
      );
      const migrationM = clamp(prev.migrationM + (migrationTarget - prev.migrationM) * 0.18, 8, 380);

      state = {
        year,
        populationB: Number(populationB.toFixed(3)),
        gdpT: Number(gdpT.toFixed(2)),
        gdpPerCapitaK: Number(((gdpT * 1000) / populationB).toFixed(2)),
        energyEJ: Number(energyEJ.toFixed(1)),
        renewableShare: Number(renewableShare.toFixed(1)),
        co2EmissionsGt: Number(co2EmissionsGt.toFixed(2)),
        co2Ppm: Number(co2Ppm.toFixed(1)),
        warmingC: Number(warmingC.toFixed(2)),
        aiIndex: Number(aiIndex.toFixed(1)),
        techIndex: Number(techIndex.toFixed(1)),
        tradeIndex: Number(tradeIndex.toFixed(1)),
        urbanizationPct: Number(urbanizationPct.toFixed(1)),
        foodWaterIndex: Number(foodWaterIndex.toFixed(1)),
        healthIndex: Number(healthIndex.toFixed(1)),
        educationIndex: Number(educationIndex.toFixed(1)),
        migrationM: Number(migrationM.toFixed(1)),
        cumulativeCo2Gt: Number(cumulativeCo2.toFixed(1)),
        climateDamagePct: Number(climateDamagePct.toFixed(2))
      };

      timeline.push(state);
    }

    const end = timeline[timeline.length - 1];
    let peakPop = timeline[0].populationB;
    let peakPopYear = START_YEAR;
    for (let i = 0; i < timeline.length; i++) {
      if (timeline[i].populationB > peakPop) {
        peakPop = timeline[i].populationB;
        peakPopYear = timeline[i].year;
      }
    }

    return {
      params,
      timeline,
      summary: {
        endYear: END_YEAR,
        peakPopulationB: peakPop,
        peakPopulationYear: peakPopYear,
        endGdpT: end.gdpT,
        endWarmingC: end.warmingC,
        endCo2Ppm: end.co2Ppm,
        endRenewableShare: end.renewableShare,
        endAiIndex: end.aiIndex,
        endMigrationM: end.migrationM
      }
    };
  }

  /**
   * Computes a deterministic 2026–2100 trajectory for a specific country coupled
   * to the global simulation timeline.
   */
  function simulateCountryTrajectory(countryCode, globalTimeline, rawParams) {
    const country = Data.COUNTRIES.find(function (c) { return c.code === countryCode; });
    if (!country || !Array.isArray(globalTimeline) || globalTimeline.length === 0) return [];

    const params = sanitizeParams(rawParams);
    const out = [];
    let popM = country.popM;
    let gdpT = country.gdpT;
    let co2Mt = country.co2Mt;
    let renPct = country.renewablePct;
    let nucPct = country.nuclearPct;
    let ai = country.aiScore;
    let tech = country.techScore;
    let urban = country.urbanPct;

    for (let i = 0; i < globalTimeline.length; i++) {
      const g = globalTimeline[i];
      if (i > 0) {
        const gPrev = globalTimeline[i - 1];
        const globalGdpRatio = g.gdpT / Math.max(gPrev.gdpT, 1);
        const globalRenGain = (g.renewableShare - gPrev.renewableShare);

        // Local climate impact scales with national climateVuln
        const localClimateDrag = Math.max(0, g.warmingC - 1.5) * country.climateVuln * 0.011;
        const localGdpGrowth = clamp((globalGdpRatio - 1) + (country.growthBias - 0.022) * 0.55 - localClimateDrag, -0.04, 0.085);
        gdpT = clamp(gdpT * (1 + localGdpGrowth), 0.1, 350);

        const globalPopRate = (g.populationB - gPrev.populationB) / Math.max(gPrev.populationB, 1);
        const localPopRate = clamp(globalPopRate + country.fertilityBias * 0.65 - Math.max(0, g.warmingC - 3.0) * country.climateVuln * 0.003, -0.018, 0.026);
        popM = clamp(popM * (1 + localPopRate), 5, 2200);

        renPct = clamp(renPct + globalRenGain * (0.75 + 0.35 * (1 - renPct / 100)), 4, 96);
        const fossilPct = clamp(100 - renPct - nucPct, 2, 95);
        const prevFossil = clamp(100 - (renPct - globalRenGain * 0.8) - nucPct, 2, 95);
        const co2Scale = (1 + localGdpGrowth * 0.45) * (fossilPct / Math.max(prevFossil, 2)) * (1 - 0.004 * params.carbonTaxStrength);
        co2Mt = clamp(co2Mt * co2Scale, 8, 18000);

        ai = clamp(ai + (g.aiIndex - gPrev.aiIndex) * (0.55 + 0.005 * country.techScore), 10, 99.5);
        tech = clamp(tech + (g.techIndex - gPrev.techIndex) * 0.85, 15, 99.5);
        urban = clamp(urban + (94 - urban) * 0.012, 20, 96);
      }

      const fossilPctNow = clamp(100 - renPct - nucPct, 2, 96);
      const riskScore = clamp((country.climateVuln * 55) + Math.max(0, g.warmingC - 1.4) * country.climateVuln * 24 - (g.techIndex - 38) * 0.15, 5, 99);

      out.push({
        year: g.year,
        popM: Number(popM.toFixed(1)),
        gdpT: Number(gdpT.toFixed(2)),
        gdpPerCapita: Math.round((gdpT * 1e6) / Math.max(popM, 0.1)),
        co2Mt: Math.round(co2Mt),
        renewablePct: Number(renPct.toFixed(1)),
        nuclearPct: Number(nucPct.toFixed(1)),
        fossilPct: Number(fossilPctNow.toFixed(1)),
        aiScore: Number(ai.toFixed(1)),
        techScore: Number(tech.toFixed(1)),
        urbanPct: Number(urban.toFixed(1)),
        climateRisk: Number(riskScore.toFixed(1))
      });
    }
    return out;
  }

  /**
   * Computes all 6 preset scenarios at once for instant multi-scenario comparison.
   */
  function runAllPresetScenarios() {
    const results = {};
    const keys = Object.keys(Data.SCENARIOS);
    for (let i = 0; i < keys.length; i++) {
      const id = keys[i];
      results[id] = runSimulation(Data.SCENARIOS[id].params);
    }
    return results;
  }

  return {
    START_YEAR,
    END_YEAR,
    createPRNG,
    clamp,
    sanitizeParams,
    runSimulation,
    simulateCountryTrajectory,
    runAllPresetScenarios
  };
}));
