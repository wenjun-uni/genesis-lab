import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../services/dataService';
import { PRESET_SCENARIOS, BASELINE_PARAMETERS } from '../engine/scenarios';
import { runSimulation, runMonteCarloSimulation } from '../engine/simulationEngine';
import { energyMixSum, normalizeEnergyMix } from '../engine/mathUtils';
import { formatNumber } from '../i18n/translations';
import { buildSimulationCsv, buildXlsxBlob } from '../services/exportService';
import { validateImportedWorkspace } from '../services/persistence';
import { findCountryAtLatLng } from '../components/Globe/geoUtils';

describe('GENESIS Simulation Engine & Mathematical Invariants', () => {
  it('loads authentic World Bank country dataset with > 180 countries', () => {
    expect(COUNTRIES.length).toBeGreaterThan(180);
    const chn = COUNTRIES.find((c) => c.iso3 === 'CHN');
    expect(chn).toBeDefined();
    expect(chn?.nameZh).toBe('中国');
    expect(chn?.latest.pop).toBeGreaterThan(1e9);
  });

  it('produces bit-reproducible trajectories for identical seed and parameters', () => {
    const runA = runSimulation({
      countries: COUNTRIES,
      scenarioId: 'baseline',
      parameters: BASELINE_PARAMETERS,
      seed: 123456,
      stochastic: true,
      endYear: 2100,
    });
    const runB = runSimulation({
      countries: COUNTRIES,
      scenarioId: 'baseline',
      parameters: BASELINE_PARAMETERS,
      seed: 123456,
      stochastic: true,
      endYear: 2100,
    });
    expect(runA.yearlyStates.length).toBe(76); // 2025..2100
    const endA = runA.yearlyStates[runA.yearlyStates.length - 1];
    const endB = runB.yearlyStates[runB.yearlyStates.length - 1];
    expect(endA.globalGdpRealUsd).toBe(endB.globalGdpRealUsd);
    expect(endA.totalPopulation).toBe(endB.totalPopulation);
    expect(endA.tempAnomalyC).toBe(endB.tempAnomalyC);
  });

  it('produces meaningfully distinct outcomes across different scenarios', () => {
    const cleanDef = PRESET_SCENARIOS.find((s) => s.id === 'clean_energy_revolution')!;
    const severeDef = PRESET_SCENARIOS.find((s) => s.id === 'severe_climate_change')!;
    const aiDef = PRESET_SCENARIOS.find((s) => s.id === 'ai_acceleration')!;

    const cleanRes = runSimulation({ countries: COUNTRIES, scenarioId: cleanDef.id, parameters: cleanDef.parameters });
    const severeRes = runSimulation({ countries: COUNTRIES, scenarioId: severeDef.id, parameters: severeDef.parameters });
    const aiRes = runSimulation({ countries: COUNTRIES, scenarioId: aiDef.id, parameters: aiDef.parameters });

    const clean2100 = cleanRes.yearlyStates[cleanRes.yearlyStates.length - 1];
    const severe2100 = severeRes.yearlyStates[severeRes.yearlyStates.length - 1];
    const ai2100 = aiRes.yearlyStates[aiRes.yearlyStates.length - 1];

    expect(clean2100.tempAnomalyC).toBeLessThan(severe2100.tempAnomalyC - 0.5);
    expect(clean2100.globalEnergyMix.fossilPct).toBeLessThan(severe2100.globalEnergyMix.fossilPct - 20);
    expect(ai2100.globalAiIndex).toBeGreaterThan(severe2100.globalAiIndex);
  });

  it('enforces non-negative population, finite numbers, exact global sums, zero-sum migration, and 100% energy mix across all years and extreme parameters', () => {
    const extremeHigh = {
      ...BASELINE_PARAMETERS,
      capitalInvestmentRate: 0.99, // intentionally out-of-range to test boundary clamping
      carbonTaxUsdPerTon: 9999,
      cleanEnergyInvestment: 5,
      fossilReliancePolicy: -2,
      fertilitySupport: 3,
      migrationOpenness: 1,
    };

    const res = runSimulation({
      countries: COUNTRIES,
      scenarioId: 'extreme-test',
      parameters: extremeHigh,
      endYear: 2200,
    });

    for (const st of res.yearlyStates) {
      expect(Number.isFinite(st.totalPopulation)).toBe(true);
      expect(st.totalPopulation).toBeGreaterThan(0);
      expect(Number.isFinite(st.globalGdpRealUsd)).toBe(true);
      expect(st.globalGdpRealUsd).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(st.tempAnomalyC)).toBe(true);
      expect(energyMixSum(st.globalEnergyMix)).toBeCloseTo(100, 6);

      let popSum = 0;
      let gdpSum = 0;
      let migSum = 0;
      for (const cs of Object.values(st.countries)) {
        if (cs.population < 0 || cs.pop0_14 < 0 || cs.pop15_64 < 0 || cs.pop65Plus < 0) {
          throw new Error(`Negative population in ${cs.iso3} at ${st.year}`);
        }
        if (!Number.isFinite(cs.gdpRealUsd) || cs.gdpRealUsd < 0) {
          throw new Error(`Invalid GDP in ${cs.iso3} at ${st.year}`);
        }
        const sumMix = energyMixSum(cs.energyMix);
        if (
          cs.energyMix.fossilPct < 0 ||
          cs.energyMix.nuclearPct < 0 ||
          cs.energyMix.hydroPct < 0 ||
          cs.energyMix.solarWindOtherPct < 0 ||
          Math.abs(sumMix - 100) > 1e-4
        ) {
          throw new Error(`Invalid energy mix (${sumMix}) in ${cs.iso3} at ${st.year}`);
        }

        popSum += cs.population;
        gdpSum += cs.gdpRealUsd;
        migSum += cs.netMigration;
      }

      expect(st.totalPopulation).toBeCloseTo(popSum, 1);
      expect(st.globalGdpRealUsd).toBeCloseTo(gdpSum, 0);
      expect(Math.abs(migSum)).toBeLessThan(1e-3);
    }
  });

  it('normalizes arbitrary energy mixes cleanly without NaN', () => {
    const m = normalizeEnergyMix({ fossilPct: -10, nuclearPct: 20, hydroPct: 20, solarWindOtherPct: 60 });
    expect(m.fossilPct).toBe(0);
    expect(energyMixSum(m)).toBeCloseTo(100, 6);
  });

  it('runs Monte Carlo ensemble with ordered percentiles P10 <= P50 <= P90', () => {
    const mc = runMonteCarloSimulation(COUNTRIES, 'baseline', BASELINE_PARAMETERS, 77, 8, 2060);
    expect(mc.years.length).toBe(36);
    for (let i = 0; i < mc.years.length; i++) {
      expect(mc.tempP10[i]).toBeLessThanOrEqual(mc.tempP50[i] + 1e-9);
      expect(mc.tempP50[i]).toBeLessThanOrEqual(mc.tempP90[i] + 1e-9);
    }
  });

  it('formats Chinese and English numeric scales consistently without mutating underlying units', () => {
    expect(formatNumber(100_000_000, 'zh', 0)).toBe('1亿');
    expect(formatNumber(1_000_000_000_000, 'zh', 0)).toBe('1万亿');
    expect(formatNumber(1_000_000_000_000, 'en', 0)).toBe('1T');
    expect(formatNumber(null, 'zh')).toBe('暂无可靠数据');
    expect(formatNumber(undefined, 'en')).toBe('No reliable data');
  });

  it('picks real Natural Earth country polygons accurately via lat/lng', () => {
    const beijing = findCountryAtLatLng(39.9, 116.4);
    expect(beijing?.iso3).toBe('CHN');
    const dc = findCountryAtLatLng(38.9, -77.0);
    expect(dc?.iso3).toBe('USA');
    const ocean = findCountryAtLatLng(0, -140);
    expect(ocean).toBeNull();
  });

  it('generates valid CSV and OOXML XLSX exports and rejects malformed workspace imports', () => {
    const res = runSimulation({ countries: COUNTRIES, scenarioId: 'baseline', parameters: BASELINE_PARAMETERS, endYear: 2035 });
    const csv = buildSimulationCsv(res);
    expect(csv).toContain('Total_Population_Persons');
    expect(csv).toContain('2035,future_simulation');

    const xlsx = buildXlsxBlob(res, 'zh');
    expect(xlsx.size).toBeGreaterThan(500);

    expect(validateImportedWorkspace('not-json')).toBeNull();
    expect(validateImportedWorkspace('{"version": 99}')).toBeNull();
  });
});
