import {
  CountryRecord,
  EnergyMix,
  GlobalSimulationState,
  MonteCarloSummary,
  PolicyParameters,
  SimulatedCountryState,
  SimulationEvent,
  SimulationResult,
} from '../types/genesis';
import { clamp, createSeededRng, nonNegative, normalizeEnergyMix, safeFinite, sampleNormal } from './mathUtils';

export const SIMULATION_MODEL_VERSION = 'genesis-sim-1.0.0';
export const SIMULATION_BASE_YEAR = 2025;

// Pre-industrial (1850-2024) cumulative CO2 baseline ~2580 GtCO2 (Global Carbon Budget)
const BASE_CUMULATIVE_CO2_GT_2024 = 2580;
// 2024 baseline warming ~1.28 °C above 1850-1900 (WMO / Copernicus)
const BASE_TEMP_ANOMALY_2024 = 1.28;
// 2024 baseline atmospheric CO2 ~422 ppm (NOAA Mauna Loa)
const BASE_ATMOSPHERIC_CO2_PPM_2024 = 422;

interface InternalCountryRuntime extends SimulatedCountryState {
  capitalStockUsd: number;
  rdIntensityPct: number;
  baseTradePctGdp: number;
  landAreaKm2: number;
  baselineLat: number;
}

function initializeCountryState(c: CountryRecord): InternalCountryRuntime {
  const pop = nonNegative(c.latest.pop ?? 5_000_000, 5_000_000);
  const p0Share = c.latest.pop0_14 ?? 24;
  const p1Share = c.latest.pop15_64 ?? 65;
  const p2Share = c.latest.pop65_up ?? 11;
  const shareSum = Math.max(1e-6, p0Share + p1Share + p2Share);

  const pop0_14 = pop * (p0Share / shareSum);
  const pop15_64 = pop * (p1Share / shareSum);
  const pop65Plus = Math.max(0, pop - pop0_14 - pop15_64);

  const fertilityRate = clamp(c.latest.fertility ?? 2.1, 0.65, 7.5);
  const lifeExpectancy = clamp(c.latest.lifeExp ?? 72, 48, 88);
  const urbanizationPct = clamp(c.latest.urbanPct ?? 58, 8, 100);

  const gdpReal = nonNegative(
    c.latest.gdpReal ?? c.latest.gdpNominal ?? pop * 6500,
    pop * 6500
  );
  const gdpPerCapita = pop > 0 ? gdpReal / pop : 0;
  const gdpGrowthPct = clamp(c.latest.gdpGrowth ?? 2.5, -15, 18);

  // Primary energy proxy: WDI energy use (kgoe/capita) * pop -> TWh (1 kgoe = 11.63 kWh = 1.163e-8 TWh)
  const kgoePerCap = clamp(c.latest.energyPerCap ?? (400 + gdpPerCapita * 0.085), 150, 14000);
  const energyDemandTWh = nonNegative(kgoePerCap * pop * 1.163e-8, 0.01);

  // Energy mix proxy from WDI electricity & final renewable share
  const rawRenewFinal = clamp(c.latest.renewFinalPct ?? 18, 0, 95);
  const rawNuclear = clamp((c.latest.elecNuclearPct ?? 4) * 0.45, 0, 40);
  const rawHydro = clamp((c.latest.elecHydroPct ?? 12) * 0.45, 0, 55);
  const rawSw = clamp(Math.max(rawRenewFinal * 0.45, (c.latest.elecRenewExHydroPct ?? 8) * 0.6), 1, 75);
  const rawFossil = Math.max(5, 100 - rawNuclear - rawHydro - rawSw);
  const energyMix = normalizeEnergyMix({
    fossilPct: rawFossil,
    nuclearPct: rawNuclear,
    hydroPct: rawHydro,
    solarWindOtherPct: rawSw,
  });

  const co2Mt = nonNegative(
    c.latest.co2Mt ?? energyDemandTWh * (energyMix.fossilPct / 100) * 0.27,
    0.1
  );

  const rdPct = clamp(c.latest.rdPctGdp ?? (gdpPerCapita > 25000 ? 1.8 : 0.55), 0.05, 6.0);
  const internetPct = clamp(c.latest.internetPct ?? (gdpPerCapita > 20000 ? 85 : 52), 5, 99);
  const eduPct = clamp(c.latest.eduPctGdp ?? 4.2, 1.2, 10);
  const healthPct = clamp(c.latest.healthPctGdp ?? 6.0, 1.5, 18);

  const educationIndex = clamp(25 + eduPct * 7.5 + Math.log10(Math.max(500, gdpPerCapita)) * 10, 15, 96);
  const healthIndex = clamp(((lifeExpectancy - 45) / 42) * 85 + healthPct * 0.9, 15, 98);

  // Experimental AI adoption proxy (explicitly marked experimental in UI)
  const aiAdoptionPct = clamp(
    (rdPct * 11) + (internetPct * 0.25) + Math.min(25, gdpPerCapita / 2500),
    2,
    68
  );
  const automationPct = clamp(aiAdoptionPct * 0.72 + (gdpPerCapita > 15000 ? 8 : 2), 2, 65);

  const absLat = Math.abs(c.lat || 20);
  const latitudeRisk = absLat < 25 ? 18 : absLat < 45 ? 10 : 5;
  const climateRiskIndex = clamp(22 + latitudeRisk + (1 - Math.min(1, gdpPerCapita / 45000)) * 28, 10, 88);
  const waterStressIndex = clamp(18 + (absLat >= 15 && absLat <= 35 ? 25 : 8) + Math.min(25, (pop / Math.max(1, c.latest.landAreaKm2 ?? 50000)) * 0.08), 5, 90);
  const foodSecurityIndex = clamp(45 + Math.min(35, gdpPerCapita / 1200) - climateRiskIndex * 0.18, 20, 96);

  const baseTradePctGdp = clamp(c.latest.tradePctGdp ?? 65, 15, 280);
  const tradeVolumeUsd = gdpReal * (baseTradePctGdp / 100);
  const capitalStockUsd = gdpReal * 3.1; // standard K/Y ~ 3.1 capital-output ratio

  return {
    iso3: c.iso3,
    population: pop,
    pop0_14,
    pop15_64,
    pop65Plus,
    fertilityRate,
    lifeExpectancy,
    urbanizationPct,
    gdpRealUsd: gdpReal,
    gdpPerCapitaUsd: gdpPerCapita,
    gdpGrowthPct,
    laborForce: pop15_64 * 0.66,
    tfpIndex: 100,
    aiAdoptionPct,
    automationPct,
    energyDemandTWh,
    energyMix,
    co2Mt,
    educationIndex,
    healthIndex,
    climateRiskIndex,
    waterStressIndex,
    foodSecurityIndex,
    tradeVolumeUsd,
    netMigration: 0,
    capitalStockUsd,
    rdIntensityPct: rdPct,
    baseTradePctGdp,
    landAreaKm2: Math.max(10, c.latest.landAreaKm2 ?? 50_000),
    baselineLat: c.lat,
  };
}

function aggregateGlobalState(
  year: number,
  countryMap: Record<string, InternalCountryRuntime>,
  cumulativeCo2Gt: number,
  tempAnomalyC: number,
  tempLowC: number,
  tempHighC: number,
  atmosphericCo2Ppm: number,
  prevGlobalGdp: number | null,
  climateDamagePct: number
): GlobalSimulationState {
  let totalPopulation = 0;
  let pop0_14 = 0;
  let pop15_64 = 0;
  let pop65Plus = 0;
  let globalGdpRealUsd = 0;
  let globalEnergyTWh = 0;
  let fossilTWh = 0;
  let nuclearTWh = 0;
  let hydroTWh = 0;
  let swTWh = 0;
  let globalCo2Mt = 0;
  let weightedAi = 0;
  let weightedAuto = 0;
  let weightedUrban = 0;
  let weightedFood = 0;
  let globalTradeUsd = 0;

  const publicCountries: Record<string, SimulatedCountryState> = {};

  for (const [iso3, s] of Object.entries(countryMap)) {
    totalPopulation += s.population;
    pop0_14 += s.pop0_14;
    pop15_64 += s.pop15_64;
    pop65Plus += s.pop65Plus;
    globalGdpRealUsd += s.gdpRealUsd;
    globalEnergyTWh += s.energyDemandTWh;
    fossilTWh += s.energyDemandTWh * (s.energyMix.fossilPct / 100);
    nuclearTWh += s.energyDemandTWh * (s.energyMix.nuclearPct / 100);
    hydroTWh += s.energyDemandTWh * (s.energyMix.hydroPct / 100);
    swTWh += s.energyDemandTWh * (s.energyMix.solarWindOtherPct / 100);
    globalCo2Mt += s.co2Mt;
    weightedAi += s.aiAdoptionPct * s.gdpRealUsd;
    weightedAuto += s.automationPct * s.gdpRealUsd;
    weightedUrban += s.urbanizationPct * s.population;
    weightedFood += s.foodSecurityIndex * s.population;
    globalTradeUsd += s.tradeVolumeUsd;

    publicCountries[iso3] = {
      iso3: s.iso3,
      population: s.population,
      pop0_14: s.pop0_14,
      pop15_64: s.pop15_64,
      pop65Plus: s.pop65Plus,
      fertilityRate: s.fertilityRate,
      lifeExpectancy: s.lifeExpectancy,
      urbanizationPct: s.urbanizationPct,
      gdpRealUsd: s.gdpRealUsd,
      gdpPerCapitaUsd: s.gdpPerCapitaUsd,
      gdpGrowthPct: s.gdpGrowthPct,
      laborForce: s.laborForce,
      tfpIndex: s.tfpIndex,
      aiAdoptionPct: s.aiAdoptionPct,
      automationPct: s.automationPct,
      energyDemandTWh: s.energyDemandTWh,
      energyMix: { ...s.energyMix },
      co2Mt: s.co2Mt,
      educationIndex: s.educationIndex,
      healthIndex: s.healthIndex,
      climateRiskIndex: s.climateRiskIndex,
      waterStressIndex: s.waterStressIndex,
      foodSecurityIndex: s.foodSecurityIndex,
      tradeVolumeUsd: s.tradeVolumeUsd,
      netMigration: s.netMigration,
    };
  }

  const globalEnergyMix: EnergyMix =
    globalEnergyTWh > 0
      ? normalizeEnergyMix({
          fossilPct: (fossilTWh / globalEnergyTWh) * 100,
          nuclearPct: (nuclearTWh / globalEnergyTWh) * 100,
          hydroPct: (hydroTWh / globalEnergyTWh) * 100,
          solarWindOtherPct: (swTWh / globalEnergyTWh) * 100,
        })
      : { fossilPct: 75, nuclearPct: 5, hydroPct: 10, solarWindOtherPct: 10 };

  const globalGdpPerCapitaUsd = totalPopulation > 0 ? globalGdpRealUsd / totalPopulation : 0;
  const globalGdpGrowthPct =
    prevGlobalGdp && prevGlobalGdp > 0
      ? ((globalGdpRealUsd - prevGlobalGdp) / prevGlobalGdp) * 100
      : 2.8;

  return {
    year,
    classification: year <= 2025 ? 'model_estimate' : 'future_simulation',
    totalPopulation,
    pop0_14,
    pop15_64,
    pop65Plus,
    globalGdpRealUsd,
    globalGdpPerCapitaUsd,
    globalGdpGrowthPct,
    globalEnergyTWh,
    globalEnergyMix,
    globalCo2Gt: globalCo2Mt / 1000,
    cumulativeCo2GtFrom1850: cumulativeCo2Gt,
    atmosphericCo2Ppm,
    tempAnomalyC,
    tempUncertaintyLowC: tempLowC,
    tempUncertaintyHighC: tempHighC,
    globalAiIndex: globalGdpRealUsd > 0 ? weightedAi / globalGdpRealUsd : 0,
    globalAutomationPct: globalGdpRealUsd > 0 ? weightedAuto / globalGdpRealUsd : 0,
    globalUrbanizationPct: totalPopulation > 0 ? weightedUrban / totalPopulation : 0,
    globalTradeUsd,
    globalClimateDamagePctGdp: climateDamagePct,
    globalFoodSecurityIndex: totalPopulation > 0 ? weightedFood / totalPopulation : 65,
    countries: publicCountries,
  };
}

export interface RunSimulationOptions {
  countries: CountryRecord[];
  scenarioId: string;
  parameters: PolicyParameters;
  seed?: number;
  startYear?: number;
  endYear?: number;
  stochastic?: boolean;
  tcreOverride?: number; // °C per 1000 GtCO2 (IPCC central = 0.45)
}

export function runSimulation(options: RunSimulationOptions): SimulationResult {
  const {
    countries,
    scenarioId,
    parameters: rawParams,
    seed = 202601,
    startYear = SIMULATION_BASE_YEAR,
    endYear = 2100,
    stochastic = false,
    tcreOverride = 0.45,
  } = options;

  // Sanitize parameters strictly inside valid bounds
  const p: PolicyParameters = {
    capitalInvestmentRate: clamp(rawParams.capitalInvestmentRate, 0.10, 0.50),
    infrastructureInvestment: clamp(rawParams.infrastructureInvestment, 0, 1),
    tradeOpenness: clamp(rawParams.tradeOpenness, 0, 1),
    industrialEfficiency: clamp(rawParams.industrialEfficiency, 0.4, 1.8),
    aiRdIntensity: clamp(rawParams.aiRdIntensity, 0, 1),
    automationAdoption: clamp(rawParams.automationAdoption, 0, 1),
    techDiffusionSpeed: clamp(rawParams.techDiffusionSpeed, 0.1, 2.0),
    digitalEdTechInvestment: clamp(rawParams.digitalEdTechInvestment, 0, 1),
    fertilitySupport: clamp(rawParams.fertilitySupport, 0, 1),
    migrationOpenness: clamp(rawParams.migrationOpenness, 0, 1),
    educationInvestment: clamp(rawParams.educationInvestment, 0, 1),
    healthcareInvestment: clamp(rawParams.healthcareInvestment, 0, 1),
    laborParticipationPolicy: clamp(rawParams.laborParticipationPolicy, 0, 1),
    cleanEnergyInvestment: clamp(rawParams.cleanEnergyInvestment, 0, 1),
    fossilReliancePolicy: clamp(rawParams.fossilReliancePolicy, 0, 1),
    nuclearExpansion: clamp(rawParams.nuclearExpansion, 0, 1),
    energyEfficiencyGain: clamp(rawParams.energyEfficiencyGain, 0, 1),
    storageDeployment: clamp(rawParams.storageDeployment, 0, 1),
    carbonTaxUsdPerTon: clamp(rawParams.carbonTaxUsdPerTon, 0, 500),
    emissionsAbatement: clamp(rawParams.emissionsAbatement, 0, 1),
    climateAdaptationFunding: clamp(rawParams.climateAdaptationFunding, 0, 1),
    carbonCaptureScale: clamp(rawParams.carbonCaptureScale, 0, 1),
    resourceCircularity: clamp(rawParams.resourceCircularity, 0, 1),
    globalTechCooperation: clamp(rawParams.globalTechCooperation, 0, 1),
    climateCooperation: clamp(rawParams.climateCooperation, 0, 1),
  };

  const rng = createSeededRng(seed);

  const runtime: Record<string, InternalCountryRuntime> = {};
  for (const c of countries) {
    runtime[c.iso3] = initializeCountryState(c);
  }

  let cumulativeCo2Gt = BASE_CUMULATIVE_CO2_GT_2024;
  let tempAnomalyC = BASE_TEMP_ANOMALY_2024;
  let atmosphericCo2Ppm = BASE_ATMOSPHERIC_CO2_PPM_2024;
  let prevGlobalGdp: number | null = null;

  const yearlyStates: GlobalSimulationState[] = [];
  const events: SimulationEvent[] = [];

  // Flags to avoid duplicate milestone events
  let firedWarming15 = false;
  let firedWarming20 = false;
  let firedClean50 = false;
  let firedAi60 = false;
  let firedGdpDouble = false;
  let peakPopValue = 0;
  let peakPopYear = startYear;
  let peakPopReported = false;

  const baseState = aggregateGlobalState(
    startYear,
    runtime,
    cumulativeCo2Gt,
    tempAnomalyC,
    tempAnomalyC - 0.12,
    tempAnomalyC + 0.12,
    atmosphericCo2Ppm,
    null,
    0.4
  );
  yearlyStates.push(baseState);
  prevGlobalGdp = baseState.globalGdpRealUsd;
  peakPopValue = baseState.totalPopulation;

  const isoList = Object.keys(runtime);
  const baseGlobalGdp2025 = Math.max(1, baseState.globalGdpRealUsd);

  for (let year = startYear + 1; year <= endYear; year++) {
    const dtFromStart = year - startYear;
    const globalMacroShock = stochastic ? sampleNormal(rng) * 0.008 : 0;
    const fertilityNoise = stochastic ? sampleNormal(rng) * 0.03 : 0;

    // Frontier AI / TFP level across top tech leaders
    let frontierAi = 0;
    for (const iso of isoList) {
      if (runtime[iso].aiAdoptionPct > frontierAi) frontierAi = runtime[iso].aiAdoptionPct;
    }

    // 1. Compute zero-sum migration propensity across countries
    const migrationScores: Record<string, number> = {};
    let meanMigScore = 0;
    let totalPopWeight = 0;
    for (const iso of isoList) {
      const s = runtime[iso];
      const incomePull = Math.log10(Math.max(800, s.gdpPerCapitaUsd)) - 3.9;
      const agingPull = (s.pop65Plus / Math.max(1, s.population) - 0.14) * 2.2;
      const climatePush = (s.climateRiskIndex - 45) * 0.015;
      const score = (incomePull + agingPull - climatePush) * (0.2 + p.migrationOpenness * 0.9);
      migrationScores[iso] = score;
      meanMigScore += score * s.population;
      totalPopWeight += s.population;
    }
    const weightedMeanScore = totalPopWeight > 0 ? meanMigScore / totalPopWeight : 0;

    let rawNetSum = 0;
    const rawMigrations: Record<string, number> = {};
    for (const iso of isoList) {
      const s = runtime[iso];
      const migRate = clamp((migrationScores[iso] - weightedMeanScore) * 0.0018, -0.0045, 0.0055);
      // Cap emigration to a tiny fraction of working-age population so cohorts stay safe
      const proposed = clamp(s.population * migRate, -s.pop15_64 * 0.02, s.population * 0.01);
      rawMigrations[iso] = proposed;
      rawNetSum += proposed;
    }
    // Exact zero-sum adjustment proportional to population
    for (const iso of isoList) {
      const s = runtime[iso];
      const share = totalPopWeight > 0 ? s.population / totalPopWeight : 0;
      s.netMigration = rawMigrations[iso] - rawNetSum * share;
    }

    // Global climate damage factor based on current tempAnomalyC
    const excessWarming = Math.max(0, tempAnomalyC - 1.0);
    const adaptationFactor = 1 - 0.42 * p.climateAdaptationFunding;
    const globalDamageFrac = clamp(0.0032 * excessWarming * excessWarming * adaptationFactor, 0, 0.35);

    // 2. Step each country forward 1 year
    for (const iso of isoList) {
      const s = runtime[iso];
      const prevY = s.gdpRealUsd;

      // --- Demographics (3-cohort transition) ---
      const urbTarget = clamp(s.urbanizationPct + (0.28 + 0.35 * p.infrastructureInvestment) * (1 - s.urbanizationPct / 96), 8, 97);
      s.urbanizationPct = urbTarget;

      // Education & Health human capital updates
      const eduTarget = clamp(38 + p.educationInvestment * 52 + p.digitalEdTechInvestment * 8, 20, 99);
      s.educationIndex = clamp(s.educationIndex + (eduTarget - s.educationIndex) * 0.04, 15, 99);

      const healthTarget = clamp(45 + p.healthcareInvestment * 45 + p.aiRdIntensity * 6, 20, 99.5);
      s.healthIndex = clamp(s.healthIndex + (healthTarget - s.healthIndex) * 0.035, 15, 99.5);

      // Fertility rate convergence: income/urbanization suppress TFR, fertilitySupport lifts it
      const naturalTfrFloor = clamp(2.15 - Math.max(0, (s.gdpPerCapitaUsd - 4000) / 35000) * 0.65 - (s.urbanizationPct - 45) * 0.008, 1.05, 4.8);
      const policyTfrBoost = (p.fertilitySupport - 0.35) * 0.85;
      const tfrTarget = clamp(naturalTfrFloor + policyTfrBoost + fertilityNoise, 0.75, 6.2);
      s.fertilityRate = clamp(s.fertilityRate + (tfrTarget - s.fertilityRate) * 0.055, 0.7, 6.8);

      // Life expectancy convergence
      const climateMortalityDrag = Math.max(0, tempAnomalyC - 1.8) * (1 - p.climateAdaptationFunding * 0.6) * 0.45;
      const leTarget = clamp(68 + p.healthcareInvestment * 16 + p.aiRdIntensity * 3.5 + (s.educationIndex / 100) * 4 - climateMortalityDrag, 50, 94);
      s.lifeExpectancy = clamp(s.lifeExpectancy + (leTarget - s.lifeExpectancy) * 0.045, 48, 95);

      const births = nonNegative(s.pop15_64 * 0.48 * (s.fertilityRate / 30));
      const youthMortality = s.pop0_14 * clamp(0.006 - (s.lifeExpectancy - 55) * 0.00014, 0.0006, 0.015);
      const adultMortality = s.pop15_64 * clamp(0.0055 - (s.lifeExpectancy - 60) * 0.00011, 0.0012, 0.012);
      const elderSpan = Math.max(4.5, s.lifeExpectancy - 61);
      const elderMortality = s.pop65Plus * clamp(1 / elderSpan, 0.028, 0.18);

      const aging0to15 = Math.max(0, (s.pop0_14 - youthMortality) / 15);
      const aging15to65 = Math.max(0, (s.pop15_64 - adultMortality) / 50);

      let nextP0 = nonNegative(s.pop0_14 + births - youthMortality - aging0to15 + s.netMigration * 0.18);
      let nextP1 = nonNegative(s.pop15_64 + aging0to15 - adultMortality - aging15to65 + s.netMigration * 0.74);
      let nextP2 = nonNegative(s.pop65Plus + aging15to65 - elderMortality + s.netMigration * 0.08);

      s.pop0_14 = nextP0;
      s.pop15_64 = nextP1;
      s.pop65Plus = nextP2;
      s.population = nonNegative(nextP0 + nextP1 + nextP2);

      // Labor force with participation policy & automation adaptation
      const participationRate = clamp(0.58 + p.laborParticipationPolicy * 0.16 + (s.educationIndex / 100) * 0.04, 0.45, 0.82);
      const elderWorkContrib = s.pop65Plus * clamp(p.laborParticipationPolicy * 0.18, 0.02, 0.25);
      s.laborForce = nonNegative(s.pop15_64 * participationRate + elderWorkContrib);

      // --- AI, Automation & Technology ---
      const absorptiveCap = clamp(0.35 + (s.educationIndex / 100) * 0.45 + p.digitalEdTechInvestment * 0.2, 0.2, 1.15);
      const aiTarget = clamp(12 + p.aiRdIntensity * 72 + p.globalTechCooperation * 12, 5, 98);
      const spillover = Math.max(0, frontierAi - s.aiAdoptionPct) * 0.032 * p.techDiffusionSpeed * (0.4 + 0.6 * p.globalTechCooperation);
      const aiDelta = ((aiTarget - s.aiAdoptionPct) * 0.045 * absorptiveCap) + spillover;
      s.aiAdoptionPct = clamp(s.aiAdoptionPct + aiDelta, 1, 99);

      const autoTarget = clamp(8 + p.automationAdoption * 78 + p.aiRdIntensity * 10, 4, 96);
      s.automationPct = clamp(s.automationPct + (autoTarget - s.automationPct) * 0.042 * absorptiveCap, 1, 97);

      // --- TFP & Augmented Solow-Romer Production ---
      const tfpGrowthRate = clamp(
        0.004 * p.industrialEfficiency +
          (s.aiAdoptionPct / 100) * (0.011 + 0.008 * p.aiRdIntensity) +
          (p.tradeOpenness - 0.5) * 0.006 +
          (s.educationIndex / 100) * 0.005 +
          (p.infrastructureInvestment - 0.5) * 0.004 +
          globalMacroShock,
        -0.025,
        0.055
      );
      s.tfpIndex = clamp(s.tfpIndex * (1 + tfpGrowthRate), 20, 1500);

      // Effective labor augmented by human capital and automation capital substitution
      const humanCapMult = 0.65 + (s.educationIndex / 100) * 0.75 + (s.healthIndex / 100) * 0.25;
      const autoLaborAugment = 1 + (s.automationPct / 100) * 0.55;
      const effectiveLabor = Math.max(1000, s.laborForce * humanCapMult * autoLaborAugment);

      // Capital accumulation (Solow)
      const localInvestRate = clamp(p.capitalInvestmentRate * (0.85 + 0.3 * p.infrastructureInvestment), 0.08, 0.52);
      const depreciationRate = 0.052;
      s.capitalStockUsd = nonNegative(s.capitalStockUsd * (1 - depreciationRate) + localInvestRate * prevY);

      // Cobb-Douglas output anchor calibrated cleanly to initial year so t=0 matches base GDP
      const alpha = 0.35;
      const rawOutputIndex = Math.pow(Math.max(1, s.capitalStockUsd), alpha) * Math.pow(effectiveLabor, 1 - alpha);
      // Use growth-ratio formulation anchored at baseline productivity to keep national levels realistic
      const prevCapitalApprox = Math.max(1, prevY * 3.1);
      const capGrowth = Math.pow(Math.max(1, s.capitalStockUsd) / prevCapitalApprox, alpha);
      // Adjust smoothly toward Solow steady-state
      const solowBlend = 0.06;
      const countryClimateDrag = globalDamageFrac * (0.6 + (s.climateRiskIndex / 100) * 0.85);
      const resourceCostDrag = (1 - p.resourceCircularity) * 0.003 * (1 - p.energyEfficiencyGain * 0.6);

      const candidateGdp =
        prevY * (1 + tfpGrowthRate - countryClimateDrag * 0.12 - resourceCostDrag) * Math.pow(capGrowth, 0.22);
      const scaledReference = (s.tfpIndex / 100) * rawOutputIndex * 220;
      const blendedGdp = candidateGdp * (1 - solowBlend) + Math.max(prevY * 0.92, Math.min(prevY * 1.12, scaledReference)) * solowBlend;

      s.gdpRealUsd = nonNegative(blendedGdp * (1 - countryClimateDrag * 0.04));
      s.gdpPerCapitaUsd = s.population > 0 ? s.gdpRealUsd / s.population : 0;
      s.gdpGrowthPct = prevY > 0 ? clamp(((s.gdpRealUsd - prevY) / prevY) * 100, -25, 25) : 0;

      // Trade balance consistent with tradeOpenness
      const tradeMultiplier = 0.45 + p.tradeOpenness * 0.95;
      s.tradeVolumeUsd = nonNegative(s.gdpRealUsd * (s.baseTradePctGdp / 100) * tradeMultiplier);

      // --- Energy Demand & Energy Mix ---
      const gdpRatio = prevY > 0 ? s.gdpRealUsd / prevY : 1;
      const incomeElasticity = s.gdpPerCapitaUsd > 25000 ? 0.15 : 0.45;
      const effSaving = 0.008 + p.energyEfficiencyGain * 0.018 + p.resourceCircularity * 0.004;
      const aiComputeLoad = (s.aiAdoptionPct / 100) * 0.0055;
      const energyFactor = clamp(Math.pow(Math.max(0.5, gdpRatio), incomeElasticity) * (1 - effSaving + aiComputeLoad), 0.92, 1.09);
      s.energyDemandTWh = nonNegative(s.energyDemandTWh * energyFactor);

      // Energy mix transition
      const carbonPricePull = Math.min(0.45, p.carbonTaxUsdPerTon / 280);
      const cleanPush = (p.cleanEnergyInvestment * 0.65 + p.storageDeployment * 0.2 + p.climateCooperation * 0.15 + carbonPricePull) * (1 - p.fossilReliancePolicy * 0.65);
      const targetSw = clamp(8 + cleanPush * 72, 2, 85);
      const targetNuclear = clamp(3 + p.nuclearExpansion * 22, 0, 32);
      const targetHydro = clamp(s.energyMix.hydroPct * (0.98 + 0.04 * p.cleanEnergyInvestment), 1, 50);
      const targetFossil = clamp(92 - targetSw - targetNuclear - targetHydro + p.fossilReliancePolicy * 28, 2, 92);

      const transitionRate = clamp(0.03 + 0.045 * (p.cleanEnergyInvestment + carbonPricePull), 0.015, 0.11);
      s.energyMix = normalizeEnergyMix({
        fossilPct: s.energyMix.fossilPct + (targetFossil - s.energyMix.fossilPct) * transitionRate,
        nuclearPct: s.energyMix.nuclearPct + (targetNuclear - s.energyMix.nuclearPct) * transitionRate,
        hydroPct: s.energyMix.hydroPct + (targetHydro - s.energyMix.hydroPct) * (transitionRate * 0.4),
        solarWindOtherPct: s.energyMix.solarWindOtherPct + (targetSw - s.energyMix.solarWindOtherPct) * transitionRate,
      });

      // CO2 emissions (Mt)
      const fossilTWh = s.energyDemandTWh * (s.energyMix.fossilPct / 100);
      const emissionIntensityMtPerTWh = 0.255 * (1 - 0.35 * p.emissionsAbatement) * (1 - 0.32 * p.carbonCaptureScale);
      const nonEnergyProcessMt = (s.gdpRealUsd / 1e12) * 140 * (1 - 0.55 * p.emissionsAbatement) * (1 - 0.3 * p.resourceCircularity);
      s.co2Mt = nonNegative(fossilTWh * emissionIntensityMtPerTWh + nonEnergyProcessMt);

      // --- Climate Risk, Water Stress, Food Security ---
      const latFactor = Math.abs(s.baselineLat) < 25 ? 1.2 : 0.85;
      s.climateRiskIndex = clamp(
        20 + (tempAnomalyC - 1.0) * 18 * latFactor - p.climateAdaptationFunding * 14 + (1 - Math.min(1, s.gdpPerCapitaUsd / 50000)) * 12,
        5,
        98
      );
      s.waterStressIndex = clamp(
        s.waterStressIndex + ((tempAnomalyC - 1.28) * 1.4 - p.resourceCircularity * 0.9) * 0.25,
        4,
        98
      );
      s.foodSecurityIndex = clamp(
        48 + Math.min(32, s.gdpPerCapitaUsd / 1400) + p.aiRdIntensity * 4 - s.climateRiskIndex * 0.24 - s.waterStressIndex * 0.12 + p.climateAdaptationFunding * 8,
        15,
        99
      );

      // Ensure finite guards
      s.population = safeFinite(s.population, 0);
      s.gdpRealUsd = safeFinite(s.gdpRealUsd, 0);
      s.co2Mt = safeFinite(s.co2Mt, 0);
      s.energyDemandTWh = safeFinite(s.energyDemandTWh, 0);
    }

    // 3. Global Climate & Carbon Cycle Step (Reduced-complexity TCRE model)
    let annualGlobalCo2Mt = 0;
    for (const iso of isoList) {
      annualGlobalCo2Mt += runtime[iso].co2Mt;
    }
    const annualGlobalCo2Gt = annualGlobalCo2Mt / 1000;
    // Ocean + land carbon sink absorbs ~48% of anthropogenic emissions initially, saturating slightly at higher warming
    const airborneFraction = clamp(0.47 + (tempAnomalyC - 1.2) * 0.04, 0.38, 0.65);
    cumulativeCo2Gt = nonNegative(cumulativeCo2Gt + annualGlobalCo2Gt);
    atmosphericCo2Ppm = clamp(atmosphericCo2Ppm + (annualGlobalCo2Gt * airborneFraction) / 7.8, 280, 1400);

    // TCRE central 0.45°C per 1000 GtCO2 + non-CO2 co-forcing scalar (1.12)
    const cumulativeDeltaGt = cumulativeCo2Gt - BASE_CUMULATIVE_CO2_GT_2024;
    tempAnomalyC = clamp(BASE_TEMP_ANOMALY_2024 + (tcreOverride / 1000) * cumulativeDeltaGt * 1.12, 0.8, 6.5);

    const uncertaintyRadius = 0.12 + Math.abs(tempAnomalyC - BASE_TEMP_ANOMALY_2024) * 0.28 + dtFromStart * 0.0022;
    const tempLowC = clamp(tempAnomalyC - uncertaintyRadius, 0.8, 6.5);
    const tempHighC = clamp(tempAnomalyC + uncertaintyRadius, 0.8, 7.5);

    const stepState = aggregateGlobalState(
      year,
      runtime,
      cumulativeCo2Gt,
      tempAnomalyC,
      tempLowC,
      tempHighC,
      atmosphericCo2Ppm,
      prevGlobalGdp,
      globalDamageFrac * 100
    );
    yearlyStates.push(stepState);
    prevGlobalGdp = stepState.globalGdpRealUsd;

    // Track peak population
    if (stepState.totalPopulation > peakPopValue) {
      peakPopValue = stepState.totalPopulation;
      peakPopYear = year;
    } else if (!peakPopReported && year > startYear + 3 && stepState.totalPopulation < peakPopValue * 0.9985) {
      peakPopReported = true;
      events.push({
        id: `sim-pop-peak-${peakPopYear}`,
        year: peakPopYear,
        type: 'simulated',
        category: 'demographics',
        titleZh: `模拟全球人口在 ${peakPopYear} 年达峰 (${(peakPopValue / 1e9).toFixed(2)}B)`,
        titleEn: `Simulated Global Population Peak (${(peakPopValue / 1e9).toFixed(2)}B)`,
        descriptionZh: `在本情景参数下，全球人口于 ${peakPopYear} 年达到阶段性峰值并进入缓慢下行区间（模拟事件，非事实预测）。`,
        descriptionEn: `Under active parameters, modeled global population peaks around ${peakPopYear} before gradual contraction (simulated event).`,
        triggerConditionZh: `全球总人口连续下滑且低于历史峰值 ${(peakPopValue / 1e9).toFixed(2)}B。`,
        triggerConditionEn: `Global population turns negative below modeled peak ${(peakPopValue / 1e9).toFixed(2)}B.`,
        relatedVariables: ['population', 'fertilityRate', 'lifeExpectancy'],
      });
    }

    const nonFossilPct = 100 - stepState.globalEnergyMix.fossilPct;
    if (!firedClean50 && nonFossilPct >= 50) {
      firedClean50 = true;
      events.push({
        id: `sim-clean50-${year}`,
        year,
        type: 'simulated',
        category: 'energy',
        titleZh: `全球非化石能源一次能源占比突破 50%`,
        titleEn: `Non-Fossil Energy Surpasses 50% of Primary Supply`,
        descriptionZh: `清洁能源投资与碳定价推动全球非化石一次能源占比达到 ${nonFossilPct.toFixed(1)}%（模拟事件，非事实预测）。`,
        descriptionEn: `Clean investment and carbon pricing push non-fossil share to ${nonFossilPct.toFixed(1)}% (simulated event).`,
        triggerConditionZh: `globalEnergyMix 非化石占比 >= 50%。`,
        triggerConditionEn: `Non-fossil primary energy share >= 50%.`,
        relatedVariables: ['energyMix', 'co2Mt'],
      });
    }

    if (!firedWarming15 && stepState.tempAnomalyC >= 1.5) {
      firedWarming15 = true;
      events.push({
        id: `sim-temp15-${year}`,
        year,
        type: 'simulated',
        category: 'climate',
        titleZh: `模型估算全球温升突破 +1.5°C 阈值`,
        titleEn: `Modeled Global Warming Crosses +1.5°C Threshold`,
        descriptionZh: `累计碳排放达到 ${stepState.cumulativeCo2GtFrom1850.toFixed(0)} GtCO₂，简化TCRE模型温升触及 +1.5°C（模拟事件，非事实预测）。`,
        descriptionEn: `Cumulative CO₂ reaches ${stepState.cumulativeCo2GtFrom1850.toFixed(0)} GtCO₂, crossing +1.5°C in reduced TCRE model (simulated).`,
        triggerConditionZh: `tempAnomalyC >= 1.5°C。`,
        triggerConditionEn: `tempAnomalyC >= 1.5°C.`,
        relatedVariables: ['tempAnomalyC', 'cumulativeCo2GtFrom1850'],
      });
    }

    if (!firedWarming20 && stepState.tempAnomalyC >= 2.0) {
      firedWarming20 = true;
      events.push({
        id: `sim-temp20-${year}`,
        year,
        type: 'simulated',
        category: 'climate',
        titleZh: `模型估算全球温升突破 +2.0°C 风险阈值`,
        titleEn: `Modeled Global Warming Crosses +2.0°C Risk Threshold`,
        descriptionZh: `气候损害函数显著上升，农业与水资源压力加剧（模拟事件，非事实预测）。`,
        descriptionEn: `Quadratic climate damage escalates across agriculture and water security (simulated event).`,
        triggerConditionZh: `tempAnomalyC >= 2.0°C。`,
        triggerConditionEn: `tempAnomalyC >= 2.0°C.`,
        relatedVariables: ['tempAnomalyC', 'globalClimateDamagePctGdp'],
      });
    }

    if (!firedAi60 && stepState.globalAiIndex >= 60) {
      firedAi60 = true;
      events.push({
        id: `sim-ai60-${year}`,
        year,
        type: 'simulated',
        category: 'ai_tech',
        titleZh: `全球AI采用实验指数达到 60 普及临界点`,
        titleEn: `Global AI Experimental Index Crosses 60 Threshold`,
        descriptionZh: `人工智能与自动化进入跨行业规模化普及阶段，加速全要素生产率与算力电力需求（模拟事件，非事实预测）。`,
        descriptionEn: `AI and automation enter broad cross-sector scaling, lifting TFP and compute electricity demand (simulated).`,
        triggerConditionZh: `globalAiIndex >= 60。`,
        triggerConditionEn: `globalAiIndex >= 60.`,
        relatedVariables: ['aiAdoptionPct', 'tfpIndex', 'energyDemandTWh'],
      });
    }

    if (!firedGdpDouble && stepState.globalGdpRealUsd >= baseGlobalGdp2025 * 2) {
      firedGdpDouble = true;
      events.push({
        id: `sim-gdp2x-${year}`,
        year,
        type: 'simulated',
        category: 'economy',
        titleZh: `全球实际GDP总量相对2025年翻倍`,
        titleEn: `Global Real GDP Doubles Relative to 2025 Baseline`,
        descriptionZh: `按2015年不变价美元计算，全球经济产出达到2025年基准的两倍（模拟事件，非事实预测）。`,
        descriptionEn: `In constant 2015 USD, modeled global output reaches 2x the 2025 baseline (simulated event).`,
        triggerConditionZh: `globalGdpRealUsd >= 2 × GDP(2025)。`,
        triggerConditionEn: `globalGdpRealUsd >= 2 × GDP(2025).`,
        relatedVariables: ['gdpRealUsd', 'tfpIndex'],
      });
    }
  }

  return {
    scenarioId,
    seed,
    modelVersion: SIMULATION_MODEL_VERSION,
    startYear,
    endYear,
    parameters: p,
    yearlyStates,
    events,
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] * (1 - (idx - lo)) + sorted[hi] * (idx - lo);
}

/**
 * Runs a seeded Monte Carlo ensemble perturbing climate sensitivity (IPCC TCRE range)
 * and stochastic macro/demographic trajectories.
 */
export function runMonteCarloSimulation(
  countries: CountryRecord[],
  scenarioId: string,
  parameters: PolicyParameters,
  baseSeed = 42,
  runs = 16,
  endYear = 2100
): MonteCarloSummary {
  const rng = createSeededRng(baseSeed);
  const allRuns: SimulationResult[] = [];
  for (let i = 0; i < runs; i++) {
    const tcreSample = clamp(0.45 + sampleNormal(rng) * 0.11, 0.27, 0.65);
    allRuns.push(
      runSimulation({
        countries,
        scenarioId,
        parameters,
        seed: baseSeed + i * 97 + 1,
        endYear,
        stochastic: true,
        tcreOverride: tcreSample,
      })
    );
  }

  const years = allRuns[0].yearlyStates.map((s) => s.year);
  const gdpP10: number[] = [];
  const gdpP50: number[] = [];
  const gdpP90: number[] = [];
  const popP10: number[] = [];
  const popP50: number[] = [];
  const popP90: number[] = [];
  const tempP10: number[] = [];
  const tempP50: number[] = [];
  const tempP90: number[] = [];
  const co2P10: number[] = [];
  const co2P50: number[] = [];
  const co2P90: number[] = [];

  for (let yi = 0; yi < years.length; yi++) {
    const gdps = allRuns.map((r) => r.yearlyStates[yi].globalGdpRealUsd).sort((a, b) => a - b);
    const pops = allRuns.map((r) => r.yearlyStates[yi].totalPopulation).sort((a, b) => a - b);
    const temps = allRuns.map((r) => r.yearlyStates[yi].tempAnomalyC).sort((a, b) => a - b);
    const co2s = allRuns.map((r) => r.yearlyStates[yi].globalCo2Gt).sort((a, b) => a - b);

    gdpP10.push(percentile(gdps, 0.1));
    gdpP50.push(percentile(gdps, 0.5));
    gdpP90.push(percentile(gdps, 0.9));
    popP10.push(percentile(pops, 0.1));
    popP50.push(percentile(pops, 0.5));
    popP90.push(percentile(pops, 0.9));
    tempP10.push(percentile(temps, 0.1));
    tempP50.push(percentile(temps, 0.5));
    tempP90.push(percentile(temps, 0.9));
    co2P10.push(percentile(co2s, 0.1));
    co2P50.push(percentile(co2s, 0.5));
    co2P90.push(percentile(co2s, 0.9));
  }

  return {
    years,
    gdpP10,
    gdpP50,
    gdpP90,
    popP10,
    popP50,
    popP90,
    tempP10,
    tempP50,
    tempP90,
    co2P10,
    co2P50,
    co2P90,
    runs,
  };
}

export interface SensitivityRow {
  paramKey: keyof PolicyParameters;
  gdpDeltaPct: number;
  tempDeltaC: number;
  popDeltaPct: number;
}

/**
 * One-at-a-time sensitivity analysis (+20% policy shift) evaluating 2100 GDP, Temperature, and Population impact.
 */
export function runSensitivityAnalysis(
  countries: CountryRecord[],
  baseParams: PolicyParameters,
  targetYear = 2100
): SensitivityRow[] {
  const baseRes = runSimulation({
    countries,
    scenarioId: 'sensitivity-base',
    parameters: baseParams,
    endYear: targetYear,
  });
  const baseFinal = baseRes.yearlyStates[baseRes.yearlyStates.length - 1];

  const keys: (keyof PolicyParameters)[] = [
    'aiRdIntensity',
    'cleanEnergyInvestment',
    'carbonTaxUsdPerTon',
    'fertilitySupport',
    'tradeOpenness',
    'educationInvestment',
    'healthcareInvestment',
    'automationAdoption',
    'fossilReliancePolicy',
  ];

  return keys.map((k) => {
    const perturbed = { ...baseParams };
    if (k === 'carbonTaxUsdPerTon') {
      perturbed[k] = Math.min(300, baseParams[k] + 60);
    } else {
      perturbed[k] = Math.min(1, baseParams[k] + 0.2);
    }
    const res = runSimulation({
      countries,
      scenarioId: `sens-${k}`,
      parameters: perturbed,
      endYear: targetYear,
    });
    const fin = res.yearlyStates[res.yearlyStates.length - 1];
    return {
      paramKey: k,
      gdpDeltaPct: ((fin.globalGdpRealUsd - baseFinal.globalGdpRealUsd) / Math.max(1, baseFinal.globalGdpRealUsd)) * 100,
      tempDeltaC: fin.tempAnomalyC - baseFinal.tempAnomalyC,
      popDeltaPct: ((fin.totalPopulation - baseFinal.totalPopulation) / Math.max(1, baseFinal.totalPopulation)) * 100,
    };
  });
}
