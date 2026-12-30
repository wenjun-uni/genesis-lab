export type Language = 'zh' | 'en';
export type ThemeMode = 'dark' | 'light';
export type RenderQuality = 'auto' | 'ultra' | 'high' | 'standard' | 'low';
export type MapDimension = '3d' | '2d';

export type ModuleId =
  | 'overview'
  | 'globe'
  | 'countries'
  | 'economy'
  | 'demographics'
  | 'energy'
  | 'climate'
  | 'ai_tech'
  | 'trade'
  | 'simulation'
  | 'policy_lab'
  | 'scenarios'
  | 'ai_analyst'
  | 'reports'
  | 'settings';

export type GlobeLayerId =
  | 'natural'
  | 'borders'
  | 'population_density'
  | 'gdp_total'
  | 'gdp_per_capita'
  | 'urbanization'
  | 'energy_consumption'
  | 'renewable_share'
  | 'co2_emissions'
  | 'climate_risk'
  | 'water_stress'
  | 'tech_rd'
  | 'ai_index'
  | 'trade_openness'
  | 'migration_pressure'
  | 'education'
  | 'healthcare'
  | 'infrastructure';

export type DataClassification =
  | 'historical_verified'
  | 'current_statistical'
  | 'model_estimate'
  | 'future_simulation';

export interface IndicatorProvenance {
  id: string;
  nameEn: string;
  nameZh: string;
  unit: string;
  institution: string;
  url: string;
  license: string;
}

export interface CountryRecord {
  iso3: string;
  iso2: string;
  isoNumeric: string;
  nameEn: string;
  nameZh: string;
  capitalEn: string;
  capitalZh: string;
  regionId: string;
  regionEn: string;
  regionZh: string;
  incomeLevelEn: string;
  incomeLevelZh: string;
  lat: number;
  lng: number;
  latest: Record<string, number | undefined>;
  latestYears: Record<string, number | undefined>;
}

/**
 * Policy parameters controlling the coupled civilization simulation engine (2026-2100/2200).
 * Every parameter has explicit domain bounds and unit semantics.
 */
export interface PolicyParameters {
  // Economy
  capitalInvestmentRate: number; // 0.12 - 0.45 (fraction of GDP invested)
  infrastructureInvestment: number; // 0.0 - 1.0 (normalized policy intensity, baseline 0.5)
  tradeOpenness: number; // 0.0 - 1.0 (0 = fragmented, 1 = deep multilateral integration)
  industrialEfficiency: number; // 0.5 - 1.5 (TFP baseline multiplier)

  // AI & Technology
  aiRdIntensity: number; // 0.0 - 1.0 (AI R&D acceleration factor, baseline 0.45)
  automationAdoption: number; // 0.0 - 1.0 (target automation penetration speed)
  techDiffusionSpeed: number; // 0.2 - 1.5 (cross-border technology spillover rate)
  digitalEdTechInvestment: number; // 0.0 - 1.0 (workforce reskilling & digital literacy)

  // Demographics & Society
  fertilitySupport: number; // 0.0 - 1.0 (childcare/family policy effect on TFR)
  migrationOpenness: number; // 0.0 - 1.0 (cross-border skilled & demographic migration)
  educationInvestment: number; // 0.0 - 1.0 (human capital growth driver)
  healthcareInvestment: number; // 0.0 - 1.0 (life expectancy & morbidity improvement)
  laborParticipationPolicy: number; // 0.0 - 1.0 (elder/female labor force participation)

  // Energy & Resources
  cleanEnergyInvestment: number; // 0.0 - 1.0 (solar/wind/grid deployment push)
  fossilReliancePolicy: number; // 0.0 - 1.0 (1 = prolonged fossil lock-in, 0 = phase-out)
  nuclearExpansion: number; // 0.0 - 1.0 (nuclear baseload buildout)
  energyEfficiencyGain: number; // 0.0 - 1.0 (annual energy intensity decline boost)
  storageDeployment: number; // 0.0 - 1.0 (grid battery & storage scaling)
  carbonTaxUsdPerTon: number; // 0 - 300 ($/tCO2 real 2024 USD)

  // Climate & Environment
  emissionsAbatement: number; // 0.0 - 1.0 (industrial/non-energy abatement)
  climateAdaptationFunding: number; // 0.0 - 1.0 (resilience reducing climate damage)
  carbonCaptureScale: number; // 0.0 - 1.0 (CCUS / DAC capacity scale-up)
  resourceCircularity: number; // 0.0 - 1.0 (water & material recycling efficiency)

  // International Cooperation
  globalTechCooperation: number; // 0.0 - 1.0 (open science & AI safety standards)
  climateCooperation: number; // 0.0 - 1.0 (Paris+ coordinated mitigation)
}

export interface EnergyMix {
  fossilPct: number; // coal + oil + gas (% of primary energy, >= 0)
  nuclearPct: number; // nuclear (% of primary energy, >= 0)
  hydroPct: number; // hydro (% of primary energy, >= 0)
  solarWindOtherPct: number; // solar, wind, geothermal, modern bio (% of primary energy, >= 0)
}

export interface SimulatedCountryState {
  iso3: string;
  population: number; // persons (>= 0)
  pop0_14: number;
  pop15_64: number;
  pop65Plus: number;
  fertilityRate: number; // births/woman
  lifeExpectancy: number; // years
  urbanizationPct: number; // 0-100
  gdpRealUsd: number; // constant 2015 USD (>= 0)
  gdpPerCapitaUsd: number; // constant 2015 USD
  gdpGrowthPct: number; // annual %
  laborForce: number; // persons
  tfpIndex: number; // Total Factor Productivity (2025 = 100)
  aiAdoptionPct: number; // 0-100 (Experimental Model Index)
  automationPct: number; // 0-100 (Experimental Model Index)
  energyDemandTWh: number; // TWh/yr primary energy equivalent
  energyMix: EnergyMix; // always sums to 100
  co2Mt: number; // Mt CO2/yr
  educationIndex: number; // 0-100
  healthIndex: number; // 0-100
  climateRiskIndex: number; // 0-100 (Model Risk Index)
  waterStressIndex: number; // 0-100 (Model Risk Index)
  foodSecurityIndex: number; // 0-100
  tradeVolumeUsd: number; // constant 2015 USD
  netMigration: number; // persons/yr (sums to 0 globally)
}

export interface GlobalSimulationState {
  year: number;
  classification: DataClassification;
  totalPopulation: number;
  pop0_14: number;
  pop15_64: number;
  pop65Plus: number;
  globalGdpRealUsd: number;
  globalGdpPerCapitaUsd: number;
  globalGdpGrowthPct: number;
  globalEnergyTWh: number;
  globalEnergyMix: EnergyMix; // always sums to 100
  globalCo2Gt: number; // Gt CO2/yr
  cumulativeCo2GtFrom1850: number; // Gt CO2
  atmosphericCo2Ppm: number; // ppm
  tempAnomalyC: number; // °C above 1850-1900 pre-industrial baseline
  tempUncertaintyLowC: number;
  tempUncertaintyHighC: number;
  globalAiIndex: number; // 0-100 (Experimental)
  globalAutomationPct: number; // 0-100
  globalUrbanizationPct: number; // 0-100
  globalTradeUsd: number; // exports + imports (balanced)
  globalClimateDamagePctGdp: number; // % GDP impact
  globalFoodSecurityIndex: number; // 0-100
  countries: Record<string, SimulatedCountryState>;
}

export interface SimulationEvent {
  id: string;
  year: number;
  type: 'historical' | 'simulated';
  category: 'demographics' | 'economy' | 'energy' | 'climate' | 'ai_tech' | 'policy';
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  descriptionEn: string;
  countryIso3?: string;
  triggerConditionZh: string;
  triggerConditionEn: string;
  relatedVariables: string[];
  source?: string;
}

export interface ScenarioDefinition {
  id: string;
  number: string;
  nameZh: string;
  nameEn: string;
  category: 'baseline' | 'tech' | 'energy_climate' | 'demographics' | 'economy' | 'custom';
  summaryZh: string;
  summaryEn: string;
  assumptionsZh: string[];
  assumptionsEn: string[];
  risksZh: string[];
  risksEn: string[];
  benefitsZh: string[];
  benefitsEn: string[];
  parameters: PolicyParameters;
}

export interface SimulationResult {
  scenarioId: string;
  seed: number;
  modelVersion: string;
  startYear: number;
  endYear: number;
  parameters: PolicyParameters;
  yearlyStates: GlobalSimulationState[];
  events: SimulationEvent[];
}

export interface MonteCarloSummary {
  years: number[];
  gdpP10: number[];
  gdpP50: number[];
  gdpP90: number[];
  popP10: number[];
  popP50: number[];
  popP90: number[];
  tempP10: number[];
  tempP50: number[];
  tempP90: number[];
  co2P10: number[];
  co2P50: number[];
  co2P90: number[];
  runs: number;
}

export interface AIProviderConfig {
  provider: 'local' | 'gemini' | 'openai' | 'anthropic' | 'deepseek' | 'custom';
  baseUrl: string;
  modelName: string;
  /** Session-only key stored in memory or explicitly user-provided in Settings; never hardcoded in source. */
  apiKeySessionOnly: string;
  allowExternalTransmission: boolean;
}

export interface SavedExperiment {
  id: string;
  name: string;
  createdAt: string;
  scenarioId: string;
  parameters: PolicyParameters;
  seed: number;
  notes?: string;
}
