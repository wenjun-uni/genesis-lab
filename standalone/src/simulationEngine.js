/* ============================================================================
 * GENESIS 2.0 | 创世纪 — 重构版人类文明耦合数学模拟引擎 (2026–2100 / 2150 / 2200)
 * ============================================================================
 * 严格数学守恒与工程约束：
 * 1. 能源结构严格守恒：renewable + nuclear + fossil === 100.0%（全球及全部36国）
 * 2. UN WPP 2024 人口校准：基准情景下 2026(8.26B) -> 2080年代初达峰(~10.25B) -> 2100(~10.1B)
 * 3. 确定性可复现：Mulberry32 种子伪随机数生成器
 * 4. 灵敏度分析、不确定性区间与关键节点自动识别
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
  const DEFAULT_END_YEAR = 2100;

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

  /**
   * 严格保证三类能源占比非负且总和恒等于 100.0%
   */
  function conserveEnergyMix(renRaw, nucRaw, minFossil) {
    const floorFos = clamp(minFossil || 1.0, 0.5, 10.0);
    let nuc = clamp(Number(nucRaw) || 0, 0, 80);
    let ren = clamp(Number(renRaw) || 0, 1, 99 - floorFos);
    const maxClean = 100 - floorFos;
    if (ren + nuc > maxClean) {
      // 优先保持核能稳定占比（按比例微调），其余空间分配给可再生能源
      const excess = (ren + nuc) - maxClean;
      const renTrim = Math.min(ren - 1, excess * 0.75);
      ren -= renTrim;
      const rem = (ren + nuc) - maxClean;
      if (rem > 0) nuc = Math.max(0, nuc - rem);
    }
    const renR = Number(ren.toFixed(1));
    const nucR = Number(nuc.toFixed(1));
    const fosR = Number(Math.max(0, 100 - renR - nucR).toFixed(1));
    // 消除浮点舍入误差，确保三者精确相加为 100.0
    const diff = Number((100 - (renR + nucR + fosR)).toFixed(1));
    return {
      renewableShare: Number((renR + diff).toFixed(1)),
      nuclearShare: nucR,
      fossilShare: fosR
    };
  }

  function sanitizeParams(raw) {
    const p = Object.assign({}, Data.DEFAULT_PARAMS, raw || {});
    return {
      aiInvestment: clamp(Number(p.aiInvestment), 0.1, 3.0),
      automationAdoption: clamp(Number(p.automationAdoption), 0.1, 3.0),
      educationFunding: clamp(Number(p.educationFunding), 0.1, 2.8),
      healthcareFunding: clamp(Number(p.healthcareFunding), 0.1, 2.8),
      rdInvestment: clamp(Number(p.rdInvestment), 0.1, 3.0),
      carbonTaxStrength: clamp(Number(p.carbonTaxStrength), 0.0, 3.0),
      cleanEnergyPolicy: clamp(Number(p.cleanEnergyPolicy), 0.1, 3.0),
      fertilitySupport: clamp(Number(p.fertilitySupport), 0.1, 2.8),
      migrationOpenness: clamp(Number(p.migrationOpenness), 0.1, 2.8),
      tradeOpenness: clamp(Number(p.tradeOpenness), 0.1, 2.5),
      globalCooperation: clamp(Number(p.globalCooperation), 0.1, 2.8),
      climateGovernance: clamp(Number(p.climateGovernance), 0.1, 3.0),
      energyEfficiency: clamp(Number(p.energyEfficiency), 0.2, 2.8),
      urbanPolicy: clamp(Number(p.urbanPolicy), 0.2, 2.5),
      climateSensitivity: clamp(Number(p.climateSensitivity), 0.5, 2.2),
      seed: Math.floor(clamp(Number(p.seed), 1, 2147483647))
    };
  }

  function runSimulation(rawParams, endYearOpt) {
    const params = sanitizeParams(rawParams);
    const endYear = clamp(Math.floor(Number(endYearOpt) || DEFAULT_END_YEAR), 2050, 2200);
    const rand = createPRNG(params.seed);

    const b = Data.GLOBAL_BASELINE_2026;
    const baseMix = conserveEnergyMix(b.renewableShare, b.nuclearShare, 1.0);
    let state = Object.assign({}, b, baseMix, {
      gdpPerCapitaK: Number(((b.gdpT * 1000) / b.populationB).toFixed(2)),
      cumulativeCo2Gt: 0,
      climateDamagePct: 0.8
    });

    const timeline = [Object.assign({}, state)];
    let cumulativeCo2 = 0;

    for (let year = START_YEAR + 1; year <= endYear; year++) {
      const prev = state;
      const t = year - START_YEAR;
      const macroNoise = (rand() - 0.5) * 0.004;
      const weatherNoise = (rand() - 0.5) * 0.035;

      const gdpPerCap = (prev.gdpT * 1000) / Math.max(prev.populationB, 1.0);
      const wealthFactor = clamp(Math.log10(Math.max(gdpPerCap, 2)) / 2.2, 0.25, 1.35);

      // 1. 教育与公共基础设施
      const eduDelta = (0.42 * params.educationFunding * wealthFactor + 0.004 * prev.aiIndex + 0.06 * params.globalCooperation)
        * (1 - prev.educationIndex / 100) - Math.max(0, prev.warmingC - 2.7) * 0.11;
      const educationIndex = clamp(prev.educationIndex + eduDelta, 20, 99);

      const infraTarget = clamp(42 + 24 * params.urbanPolicy + 0.22 * prev.techIndex + 6 * params.globalCooperation - Math.max(0, prev.warmingC - 2.2) * 7.5, 20, 98);
      const infraIndex = clamp(prev.infraIndex + (infraTarget - prev.infraIndex) * 0.1, 18, 98);

      // 2. 全球贸易开放度
      const tradeTarget = clamp(24 + 28 * params.tradeOpenness + 14 * params.globalCooperation + 0.1 * prev.techIndex - Math.max(0, prev.warmingC - 2.3) * 7.5, 15, 98);
      const tradeIndex = clamp(prev.tradeIndex + (tradeTarget - prev.tradeIndex) * 0.11 + macroNoise * 14, 15, 98);

      // 3. 人工智能、自动化与科技创新
      const aiCeiling = clamp(68 + 15 * params.aiInvestment + 5 * params.rdInvestment + 0.12 * educationIndex, 45, 99.5);
      const aiRate = 0.052 * (0.65 * params.aiInvestment + 0.35 * params.rdInvestment) * (0.55 + 0.005 * educationIndex) * (0.7 + 0.004 * tradeIndex);
      const aiIndex = clamp(prev.aiIndex + aiRate * prev.aiIndex * (1 - prev.aiIndex / aiCeiling), 5, 99.5);

      const autoTarget = clamp(25 + 24 * params.automationAdoption + 0.48 * aiIndex, 15, 99);
      const automationIndex = clamp(prev.automationIndex + (autoTarget - prev.automationIndex) * 0.09, 10, 99);

      const techCeiling = clamp(76 + 0.2 * aiIndex + 4 * params.rdInvestment, 55, 99.5);
      const techDelta = (0.018 * (0.5 * params.rdInvestment + 0.5 * params.aiInvestment) + 0.0006 * aiIndex) * (techCeiling - prev.techIndex) * (0.7 + 0.004 * tradeIndex);
      const techIndex = clamp(prev.techIndex + techDelta, 15, 99.5);

      const employmentShiftPct = clamp(10 + 0.58 * automationIndex + 0.18 * aiIndex - 0.12 * educationIndex, 8, 86);

      // 4. 能源结构转型（严格守恒 100.0%）
      const cleanDriver = 0.45 * params.cleanEnergyPolicy + 0.3 * params.climateGovernance + 0.25 * params.globalCooperation;
      const renMax = clamp(34 + 34 * params.cleanEnergyPolicy + 12 * params.carbonTaxStrength + 8 * params.climateGovernance, 38, 93.0);
      const renRate = 0.022 * (0.35 + 0.65 * cleanDriver) * (1 + 0.28 * params.carbonTaxStrength) * (0.75 + 0.004 * techIndex);
      const rawRen = prev.renewableShare + renRate * (prev.renewableShare / 100) * (renMax - prev.renewableShare);
      const targetNuc = clamp(5.0 + 3.2 * (params.cleanEnergyPolicy - 1) + 2.0 * (params.rdInvestment - 1), 2.5, 16.0);
      const rawNuc = prev.nuclearShare + (targetNuc - prev.nuclearShare) * 0.04;
      const mix = conserveEnergyMix(rawRen, rawNuc, 1.5);

      // 5. 资源约束压力 & 一次能源消费
      const resTarget = clamp(26 + 0.22 * (prev.energyEJ / 10) + 0.25 * (mix.renewableShare - 30) * (1.2 - 0.3 * params.tradeOpenness) - 0.18 * techIndex - 8 * (params.energyEfficiency - 1), 10, 96);
      const resourceStressIndex = clamp(prev.resourceStressIndex + (resTarget - prev.resourceStressIndex) * 0.1, 8, 96);

      const aiComputeLoad = 1 + 0.0024 * aiIndex * (0.55 + 0.45 * params.aiInvestment);
      const effMult = clamp(1 - 0.0085 * params.energyEfficiency * (0.6 + 0.008 * techIndex), 0.94, 0.996);
      const targetEnergy = 630 * Math.pow(prev.gdpT / b.gdpT, 0.48) * aiComputeLoad * Math.pow(effMult, Math.min(t, 120) * 0.55);
      const energyEJ = clamp(prev.energyEJ + (targetEnergy - prev.energyEJ) * 0.24, 300, 2200);

      // 6. 碳排放、大气 CO2 与全球升温
      const fossilFrac = mix.fossilShare / 100;
      const carbonIntensity = 0.089 * (1 - 0.0022 * techIndex);
      const energyCo2 = energyEJ * fossilFrac * carbonIntensity;
      const nonEnergyCo2 = Math.max(1.0, 6.2 * (1 - 0.0045 * techIndex) * (1 - 0.14 * params.carbonTaxStrength));
      const carbonCapture = clamp((0.022 * techIndex * (params.carbonTaxStrength + params.climateGovernance * 0.5)) * Math.min(t / 74, 1.4) * 4.5, 0, 14);
      const co2EmissionsGt = clamp(energyCo2 + nonEnergyCo2 - carbonCapture, -5.0, 98.0);
      cumulativeCo2 = Math.max(0, cumulativeCo2 + Math.max(0, co2EmissionsGt));

      const naturalSinkPpm = 0.0048 * Math.max(0, prev.co2Ppm - 280);
      const dPpm = (co2EmissionsGt * 0.48) / 7.81 - naturalSinkPpm * 0.34;
      const co2Ppm = clamp(prev.co2Ppm + dPpm, 280, 1200);

      const eqWarming = 3.02 * params.climateSensitivity * Math.log2(co2Ppm / 280) + 0.18;
      const warmingC = clamp(prev.warmingC + (eqWarming - prev.warmingC) * 0.052 + weatherNoise * 0.14, 0.9, 6.8);
      const climateDamagePct = clamp(0.32 * Math.pow(Math.max(0, warmingC - 0.5), 2.15) * (1.15 - 0.15 * Math.min(params.climateGovernance, 2.0)), 0.1, 42.0);

      // 7. 城市化、粮食安全、水资源安全与公共医疗
      const urbanTarget = clamp(74 + 8 * (params.urbanPolicy - 1) + 0.11 * techIndex, 60, 92);
      const urbanizationPct = clamp(prev.urbanizationPct + 0.025 * (urbanTarget - prev.urbanizationPct), 45, 93);

      const heatStress = Math.pow(Math.max(0, warmingC - 1.5), 1.65) * 9.2;
      const popStress = Math.max(0, prev.populationB - 8.5) * 1.9;
      const foodTarget = clamp(48 + 0.32 * techIndex + 0.16 * educationIndex + 5 * params.globalCooperation - heatStress - popStress, 12, 98);
      const foodSecurityIndex = clamp(prev.foodSecurityIndex + (foodTarget - prev.foodSecurityIndex) * 0.13, 10, 98);

      const waterTarget = clamp(54 + 0.24 * infraIndex + 0.18 * techIndex - heatStress * 1.08 - popStress * 1.15, 10, 98);
      const waterSecurityIndex = clamp(prev.waterSecurityIndex + (waterTarget - prev.waterSecurityIndex) * 0.12, 10, 98);

      const pollutionPenalty = clamp(co2EmissionsGt * 0.13, 0, 12);
      const heatMortality = Math.pow(Math.max(0, warmingC - 1.8), 1.5) * 6.0;
      const healthTarget = clamp(36 + 0.22 * foodSecurityIndex + 0.12 * waterSecurityIndex + 0.24 * techIndex + 0.1 * aiIndex + 9.5 * params.healthcareFunding - pollutionPenalty - heatMortality, 18, 99);
      const healthIndex = clamp(prev.healthIndex + (healthTarget - prev.healthIndex) * 0.11, 15, 99);

      // 8. 人口与老龄化（严格校准至 UN WPP 2024：基准情景 2026: 8.26B -> 2080s 峰值 ~10.25B -> 2100: ~10.1B）
      const fertTarget = clamp(
        1.62 + 0.42 * (params.fertilitySupport - 1.0) - 0.008 * Math.max(0, educationIndex - 66) - 0.007 * Math.max(0, urbanizationPct - 58),
        0.95,
        3.1
      );
      const fertilityRate = clamp(prev.fertilityRate + (fertTarget - prev.fertilityRate) * 0.036, 0.9, 3.2);

      // 人口动量项 + 生育率偏离替代水平(2.08) + 医疗长寿增益 - 极端气候损耗
      const demographicMomentum = 0.0084 * Math.exp(-t / 31);
      const fertTerm = (fertilityRate - 2.02) * 0.0088;
      const longevityTerm = (healthIndex - 71) * 0.00014 + (params.healthcareFunding - 1.0) * 0.0012 * Math.exp(-t / 50);
      const crisisMortality = Math.max(0, warmingC - 2.9) * 0.0016 + Math.max(0, 48 - foodSecurityIndex) * 0.00015;
      const popGrowthRate = clamp(demographicMomentum + fertTerm + longevityTerm - crisisMortality, -0.014, 0.015);
      const populationB = clamp(prev.populationB * (1 + popGrowthRate), 3.0, 15.0);

      const agingTarget = clamp(10.4 + 0.24 * t * (1.22 - 0.22 * params.fertilitySupport) + (healthIndex - 71) * 0.22 - (fertilityRate - 2.0) * 6.5, 9.5, 44.0);
      const agingSharePct = clamp(prev.agingSharePct + (agingTarget - prev.agingSharePct) * 0.06, 9.5, 45.0);

      // 9. 宏观经济增长（考虑 AI、自动化、贸易、人力资本、老龄化拖累、资源压力与气候损害）
      const baseTfp = 0.0082;
      const aiProd = 0.00011 * Math.max(0, aiIndex - 22) * (0.4 + 0.6 * Math.min(params.aiInvestment, 2.2));
      const autoProd = 0.00008 * Math.max(0, automationIndex - 26) * (0.5 + 0.5 * Math.min(params.automationAdoption, 2.2));
      const techProd = 0.00006 * Math.max(0, techIndex - 38);
      const tradeBoost = (tradeIndex - 62) * 0.00022;
      const humanBoost = (educationIndex + healthIndex - 142) * 0.00011;
      const agingDrag = Math.max(0, agingSharePct - 16) * 0.00028 * (1.15 - 0.35 * Math.min(params.automationAdoption, 2.2));
      const resourceDrag = Math.max(0, resourceStressIndex - 55) * 0.00022;
      const climateDrag = (climateDamagePct / 100) * 0.145;
      const transitionDrag = params.carbonTaxStrength * 0.0014 * Math.exp(-t / 16);
      const gdpGrowthRate = clamp(
        baseTfp + aiProd + autoProd + techProd + tradeBoost + humanBoost - agingDrag - resourceDrag - climateDrag - transitionDrag + macroNoise,
        -0.032,
        0.042
      );
      const gdpT = clamp(prev.gdpT * (1 + gdpGrowthRate), 30.0, 4500.0);

      // 10. 年度人口迁移规模
      const migTarget = clamp(
        18 + Math.pow(Math.max(0, warmingC - 1.3), 1.82) * 32 + Math.max(0, 72 - (foodSecurityIndex + waterSecurityIndex) * 0.5) * 1.4 + (params.migrationOpenness - 1) * 10,
        10,
        420
      );
      const migrationM = clamp(prev.migrationM + (migTarget - prev.migrationM) * 0.16, 8, 420);

      state = {
        year,
        populationB: Number(populationB.toFixed(3)),
        fertilityRate: Number(fertilityRate.toFixed(2)),
        agingSharePct: Number(agingSharePct.toFixed(1)),
        gdpT: Number(gdpT.toFixed(2)),
        gdpPerCapitaK: Number(((gdpT * 1000) / populationB).toFixed(2)),
        energyEJ: Number(energyEJ.toFixed(1)),
        renewableShare: mix.renewableShare,
        nuclearShare: mix.nuclearShare,
        fossilShare: mix.fossilShare,
        co2EmissionsGt: Number(co2EmissionsGt.toFixed(2)),
        co2Ppm: Number(co2Ppm.toFixed(1)),
        warmingC: Number(warmingC.toFixed(2)),
        aiIndex: Number(aiIndex.toFixed(1)),
        automationIndex: Number(automationIndex.toFixed(1)),
        techIndex: Number(techIndex.toFixed(1)),
        tradeIndex: Number(tradeIndex.toFixed(1)),
        urbanizationPct: Number(urbanizationPct.toFixed(1)),
        foodSecurityIndex: Number(foodSecurityIndex.toFixed(1)),
        waterSecurityIndex: Number(waterSecurityIndex.toFixed(1)),
        healthIndex: Number(healthIndex.toFixed(1)),
        educationIndex: Number(educationIndex.toFixed(1)),
        employmentShiftPct: Number(employmentShiftPct.toFixed(1)),
        resourceStressIndex: Number(resourceStressIndex.toFixed(1)),
        infraIndex: Number(infraIndex.toFixed(1)),
        migrationM: Number(migrationM.toFixed(1)),
        cumulativeCo2Gt: Number(cumulativeCo2.toFixed(1)),
        climateDamagePct: Number(climateDamagePct.toFixed(2))
      };

      timeline.push(state);
    }

    let peakPop = timeline[0].populationB;
    let peakPopYear = START_YEAR;
    for (let i = 0; i < timeline.length; i++) {
      if (timeline[i].populationB > peakPop) {
        peakPop = timeline[i].populationB;
        peakPopYear = timeline[i].year;
      }
    }
    const end = timeline[timeline.length - 1];
    const y2100 = timeline[Math.min(74, timeline.length - 1)];

    return {
      params,
      endYear,
      timeline,
      milestones: detectMilestones(timeline),
      summary: {
        endYear,
        peakPopulationB: peakPop,
        peakPopulationYear: peakPopYear,
        y2100PopB: y2100.populationB,
        y2100GdpT: y2100.gdpT,
        y2100WarmingC: y2100.warmingC,
        y2100Co2Ppm: y2100.co2Ppm,
        y2100RenewableShare: y2100.renewableShare,
        y2100AiIndex: y2100.aiIndex,
        y2100MigrationM: y2100.migrationM,
        endGdpT: end.gdpT,
        endWarmingC: end.warmingC
      }
    };
  }

  /**
   * 耦合计算单国未来轨迹，严格保证各国能源结构 ren + nuc + fos === 100.0%
   */
  function simulateCountryTrajectory(countryCode, globalTimeline, rawParams) {
    const c = Data.COUNTRIES.find(function (x) { return x.code === countryCode; });
    if (!c || !Array.isArray(globalTimeline) || globalTimeline.length === 0) return [];
    const params = sanitizeParams(rawParams);

    const out = [];
    let popM = c.popM;
    let gdpT = c.gdpT;
    let co2Mt = c.co2Mt;
    let mix = conserveEnergyMix(c.renPct, c.nucPct, 1.0);
    let ai = c.aiScore;
    let tech = c.techScore;
    let auto = c.autoIdx;
    let urban = c.urbanPct;
    let lifeExp = c.lifeExp || 74.0;
    let gdpGrowthPct = c.growthBias * 100;
    let popGrowthPct = c.fertilityBias * 100;

    for (let i = 0; i < globalTimeline.length; i++) {
      const g = globalTimeline[i];
      if (i > 0) {
        const gPrev = globalTimeline[i - 1];
        const globalGdpRate = (g.gdpT - gPrev.gdpT) / Math.max(gPrev.gdpT, 1);
        const globalPopRate = (g.populationB - gPrev.populationB) / Math.max(gPrev.populationB, 1);
        const globalRenGain = g.renewableShare - gPrev.renewableShare;

        const localClimateDrag = Math.max(0, g.warmingC - 1.5) * c.climateVuln * 0.011;
        const localGdpRate = clamp(globalGdpRate + (c.growthBias - 0.021) * 0.5 - localClimateDrag, -0.04, 0.075);
        gdpT = clamp(gdpT * (1 + localGdpRate), 0.05, 850);
        gdpGrowthPct = localGdpRate * 100;

        const localPopRate = clamp(globalPopRate + c.fertilityBias * 0.55 - Math.max(0, g.warmingC - 3.0) * c.climateVuln * 0.003, -0.018, 0.025);
        popM = clamp(popM * (1 + localPopRate), 1.0, 2400);
        popGrowthPct = localPopRate * 100;

        // 严格守恒：仅在剩余化石份额空间内推进可再生能源转型
        const prevFos = mix.fossilShare;
        const roomForRen = Math.max(0, 99.0 - mix.nuclearShare - mix.renewableShare);
        const renStep = globalRenGain * (0.7 + 0.4 * (roomForRen / 100));
        mix = conserveEnergyMix(mix.renewableShare + renStep, mix.nuclearShare, 1.0);

        const co2Scale = (1 + localGdpRate * 0.42) * (mix.fossilShare / Math.max(prevFos, 1.5)) * (1 - 0.0035 * params.carbonTaxStrength);
        co2Mt = clamp(co2Mt * co2Scale, 4, 20000);

        ai = clamp(ai + (g.aiIndex - gPrev.aiIndex) * (0.55 + 0.0045 * c.techScore), 10, 99.5);
        tech = clamp(tech + (g.techIndex - gPrev.techIndex) * 0.85, 15, 99.5);
        auto = clamp(auto + (g.automationIndex - gPrev.automationIndex) * 0.8, 12, 99.5);
        urban = clamp(urban + (94 - urban) * 0.011, 20, 100);
        lifeExp = clamp(lifeExp + (g.healthIndex - gPrev.healthIndex) * 0.16, 48, 96);
      }

      const climateRisk = clamp(c.climateVuln * 54 + Math.max(0, g.warmingC - 1.4) * c.climateVuln * 24 - (g.techIndex - 38) * 0.14, 5, 99);
      const density = c.areaKm2 ? Number(((popM * 1e6) / c.areaKm2).toFixed(1)) : null;

      out.push({
        year: g.year,
        popM: Number(popM.toFixed(1)),
        density: density,
        gdpT: Number(gdpT.toFixed(2)),
        gdpPerCapita: Math.round((gdpT * 1e6) / Math.max(popM, 0.1)),
        gdpGrowthPct: Number(gdpGrowthPct.toFixed(2)),
        popGrowthPct: Number(popGrowthPct.toFixed(2)),
        co2Mt: Math.round(co2Mt),
        renewablePct: mix.renewableShare,
        nuclearPct: mix.nuclearShare,
        fossilPct: mix.fossilShare,
        aiScore: Number(ai.toFixed(1)),
        techScore: Number(tech.toFixed(1)),
        autoScore: Number(auto.toFixed(1)),
        urbanPct: Number(urban.toFixed(1)),
        lifeExp: Number(lifeExp.toFixed(1)),
        climateRisk: Number(climateRisk.toFixed(1))
      });
    }
    return out;
  }

  /**
   * 计算不确定性误差区间（随推演跨度增大而拓宽，2100年后显著放大）
   */
  function computeUncertaintyBands(timeline, metric) {
    const relUnc = {
      warmingC: 0.16,
      gdpT: 0.24,
      populationB: 0.11,
      co2Ppm: 0.13,
      renewableShare: 0.15,
      aiIndex: 0.18,
      migrationM: 0.28,
      foodSecurityIndex: 0.15
    };
    const baseSigma = relUnc[metric] || 0.18;
    return timeline.map(function (row) {
      const t = row.year - START_YEAR;
      const horizonMult = t <= 74 ? Math.pow(t / 74, 1.15) : (1.0 + Math.pow((t - 74) / 60, 1.35));
      const spread = Math.abs(row[metric]) * baseSigma * horizonMult;
      return {
        year: row.year,
        low: Number(Math.max(0, row[metric] - spread).toFixed(2)),
        mid: row[metric],
        high: Number((row[metric] + spread).toFixed(2))
      };
    });
  }

  /**
   * 参数灵敏度分析：对每项政策参数施加 +25% 扰动，计算对2100年目标指标的边际影响
   */
  function runSensitivityAnalysis(baseParams, targetMetric) {
    const metric = targetMetric || 'warmingC';
    const baseRun = runSimulation(baseParams, 2100);
    const baseVal = baseRun.timeline[74][metric];
    const results = [];

    for (let i = 0; i < Data.POLICY_SCHEMA.length; i++) {
      const field = Data.POLICY_SCHEMA[i];
      const perturbed = Object.assign({}, baseParams);
      const deltaStep = Math.max(0.25, Number(baseParams[field.key]) * 0.25);
      perturbed[field.key] = clamp(Number(baseParams[field.key]) + deltaStep, field.min, field.max);
      const testRun = runSimulation(perturbed, 2100);
      const newVal = testRun.timeline[74][metric];
      const delta = Number((newVal - baseVal).toFixed(3));
      results.push({
        key: field.key,
        zh: field.zh,
        en: field.en,
        delta: delta,
        absDelta: Math.abs(delta)
      });
    }
    results.sort(function (a, b) { return b.absDelta - a.absDelta; });
    return results.slice(0, 8);
  }

  /**
   * 文明发展关键节点自动检测（基于实际模型输出，非虚构预设）
   */
  function detectMilestones(timeline) {
    const events = [];
    if (!timeline || timeline.length < 2) return events;

    // 1. 人口达峰
    let peak = timeline[0];
    for (let i = 1; i < timeline.length; i++) {
      if (timeline[i].populationB > peak.populationB) peak = timeline[i];
    }
    if (peak.year > START_YEAR && peak.year < timeline[timeline.length - 1].year) {
      events.push({
        year: peak.year,
        type: 'demography',
        zh: `全球人口达峰（约 ${(peak.populationB * 10).toFixed(2)} 亿）后步入缓降通道`,
        en: `Global population peaks at ${peak.populationB.toFixed(2)}B before gradual decline`
      });
    }

    // 2. 可再生能源首次超过 50%
    const ren50 = timeline.find(function (r) { return r.renewableShare >= 50; });
    if (ren50) {
      events.push({
        year: ren50.year,
        type: 'energy',
        zh: `可再生能源占比突破 50%（${ren50.renewableShare}%），能源结构发生历史性转折`,
        en: `Renewable energy crosses 50% (${ren50.renewableShare}%), marking structural transition`
      });
    }

    // 3. 升温突破 +2.0°C / +3.0°C
    const w2 = timeline.find(function (r) { return r.warmingC >= 2.0; });
    if (w2) {
      events.push({
        year: w2.year,
        type: 'climate',
        zh: `全球平均升温突破 +2.0°C 阈值（+${w2.warmingC}°C），农业与水资源压力抬升`,
        en: `Global warming breaches +2.0°C (+${w2.warmingC}°C), elevating food/water stress`
      });
    }
    const w3 = timeline.find(function (r) { return r.warmingC >= 3.0; });
    if (w3) {
      events.push({
        year: w3.year,
        type: 'climate_high',
        zh: `全球升温突破 +3.0°C 高危临界线（+${w3.warmingC}°C），气候迁移显著放大`,
        en: `Global warming exceeds +3.0°C (+${w3.warmingC}°C), amplifying climate migration`
      });
    }

    // 4. AI 能力指数突破 80
    const ai80 = timeline.find(function (r) { return r.aiIndex >= 80; });
    if (ai80) {
      events.push({
        year: ai80.year,
        type: 'tech',
        zh: `人工智能指数突破 80（${ai80.aiIndex}），全要素生产率与自动化深度重构产业`,
        en: `AI Capability crosses 80 (${ai80.aiIndex}), reshaping productivity and automation`
      });
    }

    // 5. 全球 GDP 突破 300 万亿美元
    const gdp300 = timeline.find(function (r) { return r.gdpT >= 300; });
    if (gdp300) {
      events.push({
        year: gdp300.year,
        type: 'economy',
        zh: `全球国内生产总值突破 300 万亿美元（${gdp300.gdpT.toFixed(0)} 万亿美元）`,
        en: `Global GDP crosses $300T ($${gdp300.gdpT.toFixed(0)}T)`
      });
    }

    events.sort(function (a, b) { return a.year - b.year; });
    return events;
  }

  function runAllPresetScenarios(endYearOpt) {
    const results = {};
    const ids = Object.keys(Data.SCENARIOS);
    for (let i = 0; i < ids.length; i++) {
      results[ids[i]] = runSimulation(Data.SCENARIOS[ids[i]].params, endYearOpt);
    }
    return results;
  }

  return {
    START_YEAR,
    DEFAULT_END_YEAR,
    createPRNG,
    clamp,
    conserveEnergyMix,
    sanitizeParams,
    runSimulation,
    simulateCountryTrajectory,
    computeUncertaintyBands,
    runSensitivityAnalysis,
    detectMilestones,
    runAllPresetScenarios
  };
}));
