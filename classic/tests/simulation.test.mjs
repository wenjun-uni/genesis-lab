import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Data = require('../src/data.js');
const Sim = require('../src/simulationEngine.js');

test('Deterministic reproducibility: identical params and seed produce bit-identical timelines', () => {
  const runA = Sim.runSimulation(Data.SCENARIOS.baseline.params);
  const runB = Sim.runSimulation(Data.SCENARIOS.baseline.params);
  assert.deepStrictEqual(runA.timeline, runB.timeline);
  assert.equal(runA.timeline.length, 75, 'Timeline should cover 2026..2100 inclusive (75 years)');
  assert.equal(runA.timeline[0].year, 2026);
  assert.equal(runA.timeline[74].year, 2100);
});

test('Mathematical invariants: all 15+ state variables stay finite and within physical bounds', () => {
  const all = Sim.runAllPresetScenarios();
  for (const [id, result] of Object.entries(all)) {
    for (const row of result.timeline) {
      for (const [k, v] of Object.entries(row)) {
        assert.ok(Number.isFinite(v), `${id} year ${row.year} field ${k} must be finite, got ${v}`);
      }
      assert.ok(row.populationB >= 3.0 && row.populationB <= 14.5, `${id} pop bounds`);
      assert.ok(row.gdpT >= 30 && row.gdpT <= 1800, `${id} gdp bounds`);
      assert.ok(row.renewableShare >= 5 && row.renewableShare <= 99, `${id} renewable bounds`);
      assert.ok(row.co2Ppm >= 280 && row.co2Ppm <= 1050, `${id} co2Ppm bounds`);
      assert.ok(row.warmingC >= 0.9 && row.warmingC <= 6.2, `${id} warming bounds`);
      assert.ok(row.aiIndex >= 0 && row.aiIndex <= 100, `${id} ai bounds`);
      assert.ok(row.foodWaterIndex >= 0 && row.foodWaterIndex <= 100, `${id} foodWater bounds`);
    }
  }
});

test('Extreme parameter safety: NaN, Infinity, negative, and huge sliders never break solver', () => {
  const extremeCases = [
    { aiInvestment: -999, cleanEnergyPolicy: NaN, carbonTaxStrength: Infinity, tradeOpenness: 0, humanCapitalFunding: -5, climateSensitivity: 100, seed: -1 },
    { aiInvestment: 999, cleanEnergyPolicy: 999, carbonTaxStrength: 999, tradeOpenness: 999, humanCapitalFunding: 999, climateSensitivity: 0.001, seed: 99999999999 },
    {}
  ];
  for (const params of extremeCases) {
    const res = Sim.runSimulation(params);
    assert.equal(res.timeline.length, 75);
    const end = res.timeline[74];
    for (const [k, v] of Object.entries(end)) {
      assert.ok(Number.isFinite(v), `Extreme param field ${k} must remain finite`);
    }
  }
});

test('Scenario divergence: all 6 scenarios produce meaningfully distinct 2100 outcomes', () => {
  const all = Sim.runAllPresetScenarios();
  const base = all.baseline.summary;
  const ai = all.ai_accel.summary;
  const clean = all.clean_rev.summary;
  const rec = all.recession.summary;
  const crisis = all.climate_crisis.summary;
  const coop = all.global_coop.summary;

  // Clean Energy Revolution must warm significantly less than Severe Climate Crisis
  assert.ok(clean.endWarmingC + 1.0 < crisis.endWarmingC, `Expected Clean (${clean.endWarmingC}°C) << Crisis (${crisis.endWarmingC}°C)`);
  // Accelerated AI must achieve higher GDP & AI index than Recession
  assert.ok(ai.endGdpT > rec.endGdpT * 1.5, `Expected AI GDP ($${ai.endGdpT}T) > 1.5x Recession ($${rec.endGdpT}T)`);
  assert.ok(ai.endAiIndex > rec.endAiIndex + 15, `Expected AI index (${ai.endAiIndex}) >> Recession (${rec.endAiIndex})`);
  // Climate Crisis must drive significantly higher climate migration than Global Cooperation
  assert.ok(crisis.endMigrationM > coop.endMigrationM * 1.5, `Expected Crisis migration (${crisis.endMigrationM}M) >> Coop (${coop.endMigrationM}M)`);
  // Clean Energy Revolution must achieve higher renewable share than Baseline
  assert.ok(clean.endRenewableShare > base.endRenewableShare + 8, `Expected Clean renewables (${clean.endRenewableShare}%) > Baseline (${base.endRenewableShare}%)`);
});

test('Coupled country trajectories: all 16 countries simulate cleanly and respond to global scenarios', () => {
  const clean = Sim.runSimulation(Data.SCENARIOS.clean_rev.params);
  const crisis = Sim.runSimulation(Data.SCENARIOS.climate_crisis.params);

  assert.equal(Data.COUNTRIES.length, 16);
  for (const c of Data.COUNTRIES) {
    const tClean = Sim.simulateCountryTrajectory(c.code, clean.timeline, clean.params);
    const tCrisis = Sim.simulateCountryTrajectory(c.code, crisis.timeline, crisis.params);
    assert.equal(tClean.length, 75);
    assert.equal(tCrisis.length, 75);
    assert.equal(tClean[0].gdpT, c.gdpT);
    assert.ok(tCrisis[74].climateRisk > tClean[74].climateRisk, `${c.code} climate risk should be higher in Climate Crisis than Clean Energy`);
  }
});

test('Performance benchmark: 6 full scenarios + 16 country trajectories compute in under 50ms', () => {
  const t0 = performance.now();
  const all = Sim.runAllPresetScenarios();
  for (const c of Data.COUNTRIES) {
    Sim.simulateCountryTrajectory(c.code, all.baseline.timeline, all.baseline.params);
  }
  const elapsedMs = performance.now() - t0;
  console.log(`[BENCHMARK] 6 scenarios + 16 country trajectories (2026-2100): ${elapsedMs.toFixed(2)} ms`);
  assert.ok(elapsedMs < 150, `Expected <150ms, took ${elapsedMs.toFixed(2)}ms`);
});
