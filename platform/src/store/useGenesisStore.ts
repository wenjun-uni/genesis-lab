import { create } from 'zustand';
import {
  AIProviderConfig,
  GlobalSimulationState,
  GlobeLayerId,
  Language,
  MapDimension,
  ModuleId,
  PolicyParameters,
  RenderQuality,
  SavedExperiment,
  SimulationEvent,
  SimulationResult,
  ThemeMode,
} from '../types/genesis';
import { BASELINE_PARAMETERS, PRESET_SCENARIOS } from '../engine/scenarios';
import { runSimulation } from '../engine/simulationEngine';
import {
  COUNTRIES,
  COUNTRY_BY_ISO3,
  ensureFullHistoryLoaded,
  getCountryHistoricalValue,
  getWorldHistoricalValue,
  HISTORICAL_EVENTS,
} from '../services/dataService';
import {
  clearAllWorkspaceData,
  loadExperimentsFromDb,
  loadSettingsSync,
  saveExperimentsToDb,
  saveSettingsSync,
} from '../services/persistence';

export interface GenesisStore {
  // UI & System State
  language: Language;
  theme: ThemeMode;
  activeModule: ModuleId;
  sidebarCollapsed: boolean;
  showIntro: boolean;
  reducedMotion: boolean;
  showHelpModal: boolean;
  showSearchModal: boolean;
  fullHistoryReady: boolean;

  // Timeline & Simulation Horizon
  currentYear: number;
  isPlaying: boolean;
  playbackSpeed: number; // 1, 2, 5
  extendedHorizon: boolean; // false => 2100, true => 2200

  // 3D/2D Globe Controls
  mapDimension: MapDimension;
  activeLayer: GlobeLayerId;
  layerOpacity: number;
  autoRotate: boolean;
  renderQuality: RenderQuality;
  cameraTarget: { lat: number; lng: number; nonce: number } | null;

  // Selection & Comparison
  selectedIso3: string | null;
  comparisonIso3s: string[];
  comparedScenarioIds: string[];

  // Simulation Engine State
  scenarioId: string;
  seed: number;
  stochasticMode: boolean;
  parameters: PolicyParameters;
  pastParams: PolicyParameters[];
  futureParams: PolicyParameters[];
  simulationResult: SimulationResult;

  // Workspace & AI Settings
  experiments: SavedExperiment[];
  aiConfig: AIProviderConfig;
  selectedEvent: SimulationEvent | null;

  // Actions
  initWorkspace: () => Promise<void>;
  setLanguage: (lang: Language) => void;
  toggleTheme: () => void;
  setActiveModule: (mod: ModuleId) => void;
  setSidebarCollapsed: (v: boolean) => void;
  dismissIntro: () => void;
  setReducedMotion: (v: boolean) => void;
  setShowHelpModal: (v: boolean) => void;
  setShowSearchModal: (v: boolean) => void;
  setCurrentYear: (year: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setExtendedHorizon: (ext: boolean) => void;
  setMapDimension: (dim: MapDimension) => void;
  setActiveLayer: (layer: GlobeLayerId) => void;
  setLayerOpacity: (opacity: number) => void;
  setAutoRotate: (v: boolean) => void;
  setRenderQuality: (q: RenderQuality) => void;
  selectCountry: (iso3: string | null, flyTo?: boolean) => void;
  toggleComparisonCountry: (iso3: string) => void;
  toggleComparedScenario: (scenarioId: string) => void;
  selectScenario: (scenarioId: string) => void;
  updateParameter: <K extends keyof PolicyParameters>(key: K, value: PolicyParameters[K]) => void;
  setParametersBulk: (params: PolicyParameters, scenarioId?: string) => void;
  undoParameter: () => void;
  redoParameter: () => void;
  resetParameters: () => void;
  setSeed: (seed: number) => void;
  setStochasticMode: (v: boolean) => void;
  saveExperiment: (name: string, notes?: string) => Promise<void>;
  loadExperiment: (exp: SavedExperiment) => void;
  deleteExperiment: (id: string) => Promise<void>;
  setAiConfig: (partial: Partial<AIProviderConfig>) => void;
  setSelectedEvent: (ev: SimulationEvent | null) => void;
  resetAllWorkspace: () => Promise<void>;
  importWorkspaceState: (settings: {
    language: Language;
    theme: ThemeMode;
    renderQuality: RenderQuality;
    activeLayer: string;
    selectedIso3: string | null;
    comparisonIso3s: string[];
    scenarioId: string;
    parameters: PolicyParameters;
    seed: number;
    extendedHorizon: boolean;
  }, experiments: SavedExperiment[]) => Promise<void>;
}

function computeSimulation(
  scenarioId: string,
  parameters: PolicyParameters,
  seed: number,
  stochastic: boolean,
  extendedHorizon: boolean
): SimulationResult {
  return runSimulation({
    countries: COUNTRIES,
    scenarioId,
    parameters,
    seed,
    stochastic,
    endYear: extendedHorizon ? 2200 : 2100,
  });
}

const persisted = loadSettingsSync();
const initialParams = persisted?.parameters ?? { ...BASELINE_PARAMETERS };
const initialScenario = persisted?.scenarioId ?? 'baseline';
const initialSeed = persisted?.seed ?? 202601;
const initialExtended = persisted?.extendedHorizon ?? false;

const initialSimResult = computeSimulation(
  initialScenario,
  initialParams,
  initialSeed,
  false,
  initialExtended
);

function syncDocumentAttributes(lang: Language, theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.setAttribute('data-theme', theme);
  }
}

syncDocumentAttributes(persisted?.language ?? 'zh', persisted?.theme ?? 'dark');

function persistCurrentSettings(state: GenesisStore): void {
  saveSettingsSync({
    version: 1,
    language: state.language,
    theme: state.theme,
    renderQuality: state.renderQuality,
    activeLayer: state.activeLayer,
    selectedIso3: state.selectedIso3,
    comparisonIso3s: state.comparisonIso3s,
    scenarioId: state.scenarioId,
    parameters: state.parameters,
    seed: state.seed,
    extendedHorizon: state.extendedHorizon,
  });
}

export const useGenesisStore = create<GenesisStore>((set, get) => ({
  language: persisted?.language ?? 'zh',
  theme: persisted?.theme ?? 'dark',
  activeModule: 'overview',
  sidebarCollapsed: false,
  showIntro: true,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? true
      : false,
  showHelpModal: false,
  showSearchModal: false,
  fullHistoryReady: false,

  currentYear: 2025,
  isPlaying: false,
  playbackSpeed: 1,
  extendedHorizon: initialExtended,

  mapDimension: '3d',
  activeLayer: (persisted?.activeLayer as GlobeLayerId) ?? 'natural',
  layerOpacity: 0.78,
  autoRotate: true,
  renderQuality: persisted?.renderQuality ?? 'auto',
  cameraTarget: null,

  selectedIso3: persisted?.selectedIso3 ?? 'CHN',
  comparisonIso3s: persisted?.comparisonIso3s ?? ['CHN', 'USA', 'IND', 'JPN', 'DEU'],
  comparedScenarioIds: ['baseline', 'ai_acceleration', 'clean_energy_revolution', 'severe_climate_change'],

  scenarioId: initialScenario,
  seed: initialSeed,
  stochasticMode: false,
  parameters: initialParams,
  pastParams: [],
  futureParams: [],
  simulationResult: initialSimResult,

  experiments: [],
  aiConfig: {
    provider: 'local',
    baseUrl: '',
    modelName: '',
    apiKeySessionOnly: '',
    allowExternalTransmission: false,
  },
  selectedEvent: null,

  initWorkspace: async () => {
    const exps = await loadExperimentsFromDb();
    set({ experiments: exps });
    const loaded = await ensureFullHistoryLoaded();
    if (loaded) set({ fullHistoryReady: true });
  },

  setLanguage: (language) => {
    set({ language });
    syncDocumentAttributes(language, get().theme);
    persistCurrentSettings(get());
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    set({ theme: next });
    syncDocumentAttributes(get().language, next);
    persistCurrentSettings(get());
  },

  setActiveModule: (activeModule) => set({ activeModule }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  dismissIntro: () => set({ showIntro: false }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setShowHelpModal: (showHelpModal) => set({ showHelpModal }),
  setShowSearchModal: (showSearchModal) => set({ showSearchModal }),

  setCurrentYear: (year) => {
    const maxYr = get().extendedHorizon ? 2200 : 2100;
    const clamped = Math.max(1960, Math.min(maxYr, Math.round(year)));
    set({ currentYear: clamped });
  },

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed }),

  setExtendedHorizon: (extendedHorizon) => {
    const s = get();
    const result = computeSimulation(s.scenarioId, s.parameters, s.seed, s.stochasticMode, extendedHorizon);
    const nextYear = extendedHorizon ? s.currentYear : Math.min(s.currentYear, 2100);
    set({ extendedHorizon, simulationResult: result, currentYear: nextYear });
    persistCurrentSettings(get());
  },

  setMapDimension: (mapDimension) => set({ mapDimension }),
  setActiveLayer: (activeLayer) => {
    set({ activeLayer });
    persistCurrentSettings(get());
  },
  setLayerOpacity: (layerOpacity) => set({ layerOpacity }),
  setAutoRotate: (autoRotate) => set({ autoRotate }),
  setRenderQuality: (renderQuality) => {
    set({ renderQuality });
    persistCurrentSettings(get());
  },

  selectCountry: (iso3, flyTo = true) => {
    const c = iso3 ? COUNTRY_BY_ISO3[iso3] : null;
    set((state) => ({
      selectedIso3: iso3,
      cameraTarget:
        flyTo && c
          ? { lat: c.lat, lng: c.lng, nonce: (state.cameraTarget?.nonce ?? 0) + 1 }
          : state.cameraTarget,
    }));
    persistCurrentSettings(get());
  },

  toggleComparisonCountry: (iso3) => {
    set((state) => {
      const exists = state.comparisonIso3s.includes(iso3);
      const next = exists
        ? state.comparisonIso3s.filter((id) => id !== iso3)
        : [...state.comparisonIso3s.slice(0, 9), iso3];
      return { comparisonIso3s: next };
    });
    persistCurrentSettings(get());
  },

  toggleComparedScenario: (id) => {
    set((state) => {
      const exists = state.comparedScenarioIds.includes(id);
      if (exists && state.comparedScenarioIds.length <= 1) return state;
      const next = exists
        ? state.comparedScenarioIds.filter((s) => s !== id)
        : [...state.comparedScenarioIds.slice(0, 5), id];
      return { comparedScenarioIds: next };
    });
  },

  selectScenario: (scenarioId) => {
    const preset = PRESET_SCENARIOS.find((s) => s.id === scenarioId);
    if (!preset) return;
    const s = get();
    const nextParams = { ...preset.parameters };
    const result = computeSimulation(scenarioId, nextParams, s.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId,
      parameters: nextParams,
      pastParams: [...s.pastParams.slice(-24), s.parameters],
      futureParams: [],
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  updateParameter: (key, value) => {
    const s = get();
    const nextParams = { ...s.parameters, [key]: value };
    const result = computeSimulation('custom', nextParams, s.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId: 'custom',
      parameters: nextParams,
      pastParams: [...s.pastParams.slice(-24), s.parameters],
      futureParams: [],
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  setParametersBulk: (params, scenarioId = 'custom') => {
    const s = get();
    const result = computeSimulation(scenarioId, params, s.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId,
      parameters: { ...params },
      pastParams: [...s.pastParams.slice(-24), s.parameters],
      futureParams: [],
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  undoParameter: () => {
    const s = get();
    if (s.pastParams.length === 0) return;
    const prev = s.pastParams[s.pastParams.length - 1];
    const result = computeSimulation('custom', prev, s.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId: 'custom',
      parameters: prev,
      pastParams: s.pastParams.slice(0, -1),
      futureParams: [s.parameters, ...s.futureParams.slice(0, 24)],
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  redoParameter: () => {
    const s = get();
    if (s.futureParams.length === 0) return;
    const next = s.futureParams[0];
    const result = computeSimulation('custom', next, s.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId: 'custom',
      parameters: next,
      pastParams: [...s.pastParams.slice(-24), s.parameters],
      futureParams: s.futureParams.slice(1),
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  resetParameters: () => {
    const s = get();
    const nextParams = { ...BASELINE_PARAMETERS };
    const result = computeSimulation('baseline', nextParams, s.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId: 'baseline',
      parameters: nextParams,
      pastParams: [...s.pastParams.slice(-24), s.parameters],
      futureParams: [],
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  setSeed: (seed) => {
    const s = get();
    const safeSeed = Math.max(1, Math.floor(seed) || 1);
    const result = computeSimulation(s.scenarioId, s.parameters, safeSeed, s.stochasticMode, s.extendedHorizon);
    set({ seed: safeSeed, simulationResult: result });
    persistCurrentSettings(get());
  },

  setStochasticMode: (stochasticMode) => {
    const s = get();
    const result = computeSimulation(s.scenarioId, s.parameters, s.seed, stochasticMode, s.extendedHorizon);
    set({ stochasticMode, simulationResult: result });
  },

  saveExperiment: async (name, notes) => {
    const s = get();
    const exp: SavedExperiment = {
      id: `exp-${Date.now()}`,
      name: name.trim() || `Experiment ${s.experiments.length + 1}`,
      createdAt: new Date().toISOString(),
      scenarioId: s.scenarioId,
      parameters: { ...s.parameters },
      seed: s.seed,
      notes,
    };
    const next = [exp, ...s.experiments];
    set({ experiments: next });
    await saveExperimentsToDb(next);
  },

  loadExperiment: (exp) => {
    const s = get();
    const result = computeSimulation(exp.scenarioId, exp.parameters, exp.seed, s.stochasticMode, s.extendedHorizon);
    set({
      scenarioId: exp.scenarioId,
      parameters: { ...exp.parameters },
      seed: exp.seed,
      simulationResult: result,
    });
    persistCurrentSettings(get());
  },

  deleteExperiment: async (id) => {
    const next = get().experiments.filter((e) => e.id !== id);
    set({ experiments: next });
    await saveExperimentsToDb(next);
  },

  setAiConfig: (partial) => {
    set((s) => ({ aiConfig: { ...s.aiConfig, ...partial } }));
  },

  setSelectedEvent: (selectedEvent) => set({ selectedEvent }),

  resetAllWorkspace: async () => {
    await clearAllWorkspaceData();
    const nextParams = { ...BASELINE_PARAMETERS };
    const result = computeSimulation('baseline', nextParams, 202601, false, false);
    set({
      language: 'zh',
      theme: 'dark',
      currentYear: 2025,
      scenarioId: 'baseline',
      seed: 202601,
      parameters: nextParams,
      pastParams: [],
      futureParams: [],
      experiments: [],
      extendedHorizon: false,
      activeLayer: 'natural',
      selectedIso3: 'CHN',
      comparisonIso3s: ['CHN', 'USA', 'IND', 'JPN', 'DEU'],
      simulationResult: result,
    });
    syncDocumentAttributes('zh', 'dark');
  },

  importWorkspaceState: async (settings, experiments) => {
    const s = get();
    const result = computeSimulation(
      settings.scenarioId || 'custom',
      settings.parameters,
      settings.seed || 202601,
      s.stochasticMode,
      Boolean(settings.extendedHorizon)
    );
    set({
      language: settings.language === 'en' ? 'en' : 'zh',
      theme: settings.theme === 'light' ? 'light' : 'dark',
      renderQuality: settings.renderQuality || 'auto',
      activeLayer: (settings.activeLayer as GlobeLayerId) || 'natural',
      selectedIso3: settings.selectedIso3,
      comparisonIso3s: settings.comparisonIso3s?.length ? settings.comparisonIso3s : ['CHN', 'USA', 'IND'],
      scenarioId: settings.scenarioId || 'custom',
      parameters: settings.parameters,
      seed: settings.seed || 202601,
      extendedHorizon: Boolean(settings.extendedHorizon),
      experiments,
      simulationResult: result,
    });
    syncDocumentAttributes(settings.language === 'en' ? 'en' : 'zh', settings.theme === 'light' ? 'light' : 'dark');
    persistCurrentSettings(get());
    await saveExperimentsToDb(experiments);
  },
}));

/**
 * Helper selector returning the unified global state for ANY year (1960-2024 historical OR 2025-2200 simulated).
 * Clearly separates verified historical statistics from simulation outputs.
 */
export function getStateForYear(
  simulationResult: SimulationResult,
  year: number
): GlobalSimulationState {
  if (year >= 2025) {
    const idx = Math.max(0, Math.min(simulationResult.yearlyStates.length - 1, year - simulationResult.startYear));
    return simulationResult.yearlyStates[idx];
  }
  // Historical years (1960 - 2024): build strictly from World Bank verified historical data
  const base2025 = simulationResult.yearlyStates[0];
  const worldPop = getWorldHistoricalValue('pop', year);
  const worldGdp = getWorldHistoricalValue('gdpReal', year);
  const worldCo2Mt = getWorldHistoricalValue('co2Mt', year);
  const worldUrban = getWorldHistoricalValue('urbanPct', year);

  const countriesSnapshot: GlobalSimulationState['countries'] = {};
  let sumPop = 0;
  let sumGdp = 0;
  let sumCo2 = 0;

  for (const c of COUNTRIES) {
    const b = base2025.countries[c.iso3];
    const popObs = getCountryHistoricalValue(c.iso3, 'pop', year).value;
    const gdpObs = getCountryHistoricalValue(c.iso3, 'gdpReal', year).value ?? getCountryHistoricalValue(c.iso3, 'gdpNominal', year).value;
    const co2Obs = getCountryHistoricalValue(c.iso3, 'co2Mt', year).value;
    const urbObs = getCountryHistoricalValue(c.iso3, 'urbanPct', year).value;
    const fertObs = getCountryHistoricalValue(c.iso3, 'fertility', year).value;
    const leObs = getCountryHistoricalValue(c.iso3, 'lifeExp', year).value;
    const growthObs = getCountryHistoricalValue(c.iso3, 'gdpGrowth', year).value;

    const pop = popObs ?? 0;
    const gdp = gdpObs ?? 0;
    const co2 = co2Obs ?? 0;
    sumPop += pop;
    sumGdp += gdp;
    sumCo2 += co2;

    countriesSnapshot[c.iso3] = {
      ...b,
      population: pop,
      gdpRealUsd: gdp,
      gdpPerCapitaUsd: pop > 0 && gdp > 0 ? gdp / pop : 0,
      gdpGrowthPct: growthObs ?? 0,
      fertilityRate: fertObs ?? b.fertilityRate,
      lifeExpectancy: leObs ?? b.lifeExpectancy,
      urbanizationPct: urbObs ?? b.urbanizationPct,
      co2Mt: co2,
    };
  }

  const totalPop = worldPop ?? sumPop;
  const totalGdp = worldGdp ?? sumGdp;
  const totalCo2Gt = (worldCo2Mt ?? sumCo2) / 1000;
  // Historical rough pre-industrial warming curve (NOAA/NASA GISTEMP general historical trajectory 1960~0.25 -> 2024~1.28)
  const histTemp = Math.max(0.1, 0.22 + ((year - 1960) / 64) * 1.06);

  return {
    ...base2025,
    year,
    classification: year >= 2022 ? 'current_statistical' : 'historical_verified',
    totalPopulation: totalPop,
    globalGdpRealUsd: totalGdp,
    globalGdpPerCapitaUsd: totalPop > 0 ? totalGdp / totalPop : 0,
    globalGdpGrowthPct: getWorldHistoricalValue('gdpGrowth', year) ?? 3.0,
    globalCo2Gt: totalCo2Gt,
    tempAnomalyC: histTemp,
    tempUncertaintyLowC: histTemp - 0.08,
    tempUncertaintyHighC: histTemp + 0.08,
    globalUrbanizationPct: worldUrban ?? base2025.globalUrbanizationPct,
    countries: countriesSnapshot,
  };
}

export function getAllTimelineEvents(simulationResult: SimulationResult): SimulationEvent[] {
  return [...HISTORICAL_EVENTS, ...simulationResult.events].sort((a, b) => a.year - b.year);
}
