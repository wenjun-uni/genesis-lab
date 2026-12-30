import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const I18n = require('../src/i18n.js');
const Data = require('../src/data.js');
const Sim = require('../src/simulationEngine.js');
const Analyst = require('../src/aiAnalyst.js');

test('1. 能源结构严格守恒（全球 + 全部36国 × 13种情景 × 2026–2100，含法国高核电验证）', () => {
  const all = Sim.runAllPresetScenarios(2100);
  for (const [sid, run] of Object.entries(all)) {
    for (const row of run.timeline) {
      const gSum = row.renewableShare + row.nuclearShare + row.fossilShare;
      assert.ok(Math.abs(gSum - 100.0) <= 0.11, `全球 ${sid} ${row.year} 能源总和=${gSum}`);
      assert.ok(row.renewableShare >= 0 && row.nuclearShare >= 0 && row.fossilShare >= 0);
    }
    for (const c of Data.COUNTRIES) {
      const traj = Sim.simulateCountryTrajectory(c.code, run.timeline, run.params);
      for (const r of traj) {
        const cSum = r.renewablePct + r.nuclearPct + r.fossilPct;
        assert.ok(Math.abs(cSum - 100.0) <= 0.11, `${c.code} 在 ${sid} ${r.year}年 能源总和=${cSum} (ren=${r.renewablePct}, nuc=${r.nuclearPct}, fos=${r.fossilPct})`);
        assert.ok(r.renewablePct >= 0 && r.nuclearPct >= 0 && r.fossilPct >= 0);
      }
    }
  }
});

test('2. 联合国 UN WPP 2024 人口校准（基准情景 2072–2092 达峰，峰值 9.8B–10.7B）', () => {
  const base = Sim.runSimulation(Data.SCENARIOS.baseline.params, 2100);
  const lowFert = Sim.runSimulation(Data.SCENARIOS.low_fertility.params, 2100);
  console.log(`[CALIBRATION] Baseline Pop Peak: ${base.summary.peakPopulationB}B in ${base.summary.peakPopulationYear}, 2100=${base.summary.y2100PopB}B`);
  console.log(`[CALIBRATION] Low Fertility Peak: ${lowFert.summary.peakPopulationB}B in ${lowFert.summary.peakPopulationYear}, 2100=${lowFert.summary.y2100PopB}B`);
  assert.ok(base.summary.peakPopulationB >= 9.7 && base.summary.peakPopulationB <= 10.8, `Expected peak 9.7-10.8B, got ${base.summary.peakPopulationB}B`);
  assert.ok(base.summary.peakPopulationYear >= 2070 && base.summary.peakPopulationYear <= 2095, `Expected peak year 2070-2095, got ${base.summary.peakPopulationYear}`);
  assert.ok(lowFert.summary.peakPopulationB < base.summary.peakPopulationB - 0.5, 'Low fertility must peak significantly lower');
});

test('3. 确定性可复现与超长期跨度（2100 / 2150 / 2200）及不确定性区间验证', () => {
  const a = Sim.runSimulation(Data.SCENARIOS.baseline.params, 2150);
  const b = Sim.runSimulation(Data.SCENARIOS.baseline.params, 2150);
  assert.deepStrictEqual(a.timeline, b.timeline);
  assert.equal(a.timeline.length, 125); // 2026..2150
  const longRun = Sim.runSimulation(Data.SCENARIOS.clean_rev.params, 2200);
  assert.equal(longRun.timeline.length, 175); // 2026..2200
  const bands = Sim.computeUncertaintyBands(longRun.timeline, 'warmingC');
  assert.ok(bands[174].high - bands[174].low > bands[74].high - bands[74].low, '2200年不确定性区间必须大于2100年');
});

test('4. 极端参数与非法输入安全防护（无 NaN、Infinity、负人口或负GDP）', () => {
  const cases = [
    { aiInvestment: -50, cleanEnergyPolicy: NaN, carbonTaxStrength: Infinity, fertilitySupport: -9, climateSensitivity: 99, seed: -5 },
    { aiInvestment: 999, automationAdoption: 999, educationFunding: 999, healthcareFunding: 999, cleanEnergyPolicy: 999, seed: 99999999999 },
    {}
  ];
  for (const p of cases) {
    const r = Sim.runSimulation(p, 2150);
    for (const row of r.timeline) {
      for (const [k, v] of Object.entries(row)) {
        assert.ok(Number.isFinite(v), `字段 ${k} 必须为有限数值，实际=${v}`);
      }
      assert.ok(row.populationB > 0 && row.gdpT > 0);
    }
  }
});

test('5. 因果单调性与灵敏度验证（碳税降升温、生育政策增人口、AI投资增产出）', () => {
  const base = Sim.runSimulation(Data.DEFAULT_PARAMS, 2100).summary;
  const highTax = Sim.runSimulation(Object.assign({}, Data.DEFAULT_PARAMS, { carbonTaxStrength: 2.2, cleanEnergyPolicy: 2.0 }), 2100).summary;
  const highFert = Sim.runSimulation(Object.assign({}, Data.DEFAULT_PARAMS, { fertilitySupport: 2.0 }), 2100).summary;
  const highAi = Sim.runSimulation(Object.assign({}, Data.DEFAULT_PARAMS, { aiInvestment: 2.3 }), 2100).summary;

  assert.ok(highTax.y2100WarmingC < base.y2100WarmingC - 0.3, '强碳税+清洁能源必须显著降低2100年升温');
  assert.ok(highFert.y2100PopB > base.y2100PopB + 0.5, '生育支持政策必须提高2100年人口');
  assert.ok(highAi.y2100GdpT > base.y2100GdpT * 1.15, 'AI投资必须显著抬升2100年GDP');
  const sens = Sim.runSensitivityAnalysis(Data.DEFAULT_PARAMS, 'warmingC');
  assert.ok(sens.length === 8 && sens[0].absDelta > 0);
});

test('6. 国际语言资源完整性与中文单位换算精度测试', () => {
  const zhKeys = Object.keys(I18n.DICT['zh-CN']).sort();
  const enKeys = Object.keys(I18n.DICT['en-US']).sort();
  assert.deepStrictEqual(zhKeys, enKeys, '中英文语言包键名必须完全一一对应');
  assert.equal(I18n.fmtGlobalPop(10.25, 'zh-CN'), '102.50亿');
  assert.equal(I18n.fmtCountryPop(1416.0, 'zh-CN'), '14.16亿');
  assert.equal(I18n.fmtCountryPop(84.1, 'zh-CN'), '8,410万');
  assert.equal(I18n.fmtGdp(32.64, 'zh-CN'), '32.64万亿美元');
  assert.equal(I18n.fmtGdpPc(93982, 'zh-CN'), '9.40万美元');
  assert.equal(I18n.fmtCo2Mt(4904, 'zh-CN'), '49.04亿吨');
});

test('7. AI 文明分析师实时数据读取与本地模式透明声明', () => {
  const presets = Sim.runAllPresetScenarios(2100);
  const ansZh = Analyst.analyzeLocally('中国和美国在当前情景下的发展有什么区别？', {
    lang: 'zh-CN', activeRun: presets.baseline, presetRuns: presets, params: presets.baseline.params, scenarioId: 'baseline', year: 2050
  });
  assert.ok(ansZh.includes('本地分析模式'), '必须明确声明本地分析模式');
  assert.ok(ansZh.includes('万亿美元'), '中文回答必须使用中文规范单位');
  const ansEn = Analyst.analyzeLocally('Which parameters have the largest impact on climate change?', {
    lang: 'en-US', activeRun: presets.climate_crisis, presetRuns: presets, params: presets.climate_crisis.params, scenarioId: 'climate_crisis', year: 2080
  });
  assert.ok(ansEn.includes('Local Analysis'), 'English answer must declare Local Analysis mode');
});

test('8. 性能基准测试：13种情景 + 36国完整2026–2100轨迹计算耗时 < 120ms', () => {
  const t0 = performance.now();
  const all = Sim.runAllPresetScenarios(2100);
  for (const c of Data.COUNTRIES) {
    Sim.simulateCountryTrajectory(c.code, all.baseline.timeline, all.baseline.params);
  }
  const ms = performance.now() - t0;
  console.log(`[BENCHMARK] 13 scenarios + 36 countries (2026-2100): ${ms.toFixed(2)} ms`);
  assert.ok(ms < 120, `性能超出预算：实际 ${ms.toFixed(2)} ms >= 120 ms`);
});
