/* ============================================================================
 * GENESIS 2.0 | 创世纪 — AI 文明分析师（本地实时数据推理 + 可扩展大模型接口）
 * ============================================================================
 * 透明原则：
 * - 未配置真实后端代理时，始终明确标识「本地分析模式」，绝不伪装为外部大模型。
 * - 所有回答均实时读取当前模拟参数、时间轴、灵敏度分析与国家对比数据。
 * - 支持扩展配置 Gemini / OpenAI / Claude / DeepSeek / 自定义兼容接口（通过安全代理）。
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const sim = require('./simulationEngine.js');
    const data = require('./data.js');
    module.exports = factory(sim, data);
  } else {
    root.GenesisAnalyst = factory(root.GenesisSim, root.GenesisData);
  }
}(typeof self !== 'undefined' ? self : this, function (Sim, Data) {
  'use strict';

  const LLM_PROVIDERS = [
    { id: 'local', zh: '本地规则与数据推理引擎（默认·免费离线）', en: 'Local Simulation Reasoning Engine (Default)' },
    { id: 'gemini', zh: 'Google Gemini（需服务端代理）', en: 'Google Gemini (Backend Proxy)' },
    { id: 'openai', zh: 'OpenAI GPT（需服务端代理）', en: 'OpenAI GPT (Backend Proxy)' },
    { id: 'claude', zh: 'Anthropic Claude（需服务端代理）', en: 'Anthropic Claude (Backend Proxy)' },
    { id: 'deepseek', zh: 'DeepSeek（需服务端代理）', en: 'DeepSeek (Backend Proxy)' },
    { id: 'custom', zh: '兼容 OpenAI 协议自定义接口', en: 'Custom OpenAI-Compatible Endpoint' }
  ];

  const QUICK_PROMPTS = {
    'zh-CN': [
      '为什么这个情景下全球GDP增长更快或更慢？',
      '为什么全球人口会在某一年开始下降？',
      '人工智能如何影响全球能源需求与碳排放？',
      '清洁能源政策对碳排放与升温有什么影响？',
      '哪些变量对全球气候变化影响最大？',
      '中国和美国在当前情景下的发展有什么区别？'
    ],
    'en-US': [
      'Why does global GDP grow faster or slower in this scenario?',
      'Why does global population peak and start declining?',
      'How does AI affect global energy demand and emissions?',
      'How do clean energy policies impact CO2 and warming?',
      'Which parameters have the largest impact on climate change?',
      'How do China and the United States compare in this scenario?'
    ]
  };

  function analyzeLocally(question, ctx) {
    const q = String(question || '').trim().toLowerCase();
    const lang = (ctx && ctx.lang) || 'zh-CN';
    const isZh = lang === 'zh-CN';
    const run = ctx.activeRun;
    const baseRun = ctx.presetRuns && ctx.presetRuns.baseline ? ctx.presetRuns.baseline : run;
    const params = ctx.params || run.params;
    const cur = run.timeline[Math.min(run.timeline.length - 1, Math.max(0, (ctx.year || 2026) - Sim.START_YEAR))];
    const y2100 = run.timeline[Math.min(74, run.timeline.length - 1)];
    const base2100 = baseRun.timeline[Math.min(74, baseRun.timeline.length - 1)];
    const scObj = Data.SCENARIOS[ctx.scenarioId];
    const scName = scObj ? (isZh ? scObj.zh : scObj.en) : (isZh ? '用户自定义情景' : 'Custom Scenario');

    // 1. 中国 vs 美国对比
    if (q.includes('中国') && q.includes('美国') || (q.includes('china') && (q.includes('us') || q.includes('united states')))) {
      const chnTraj = Sim.simulateCountryTrajectory('CHN', run.timeline, params);
      const usaTraj = Sim.simulateCountryTrajectory('USA', run.timeline, params);
      const c26 = chnTraj[0], cEnd = chnTraj[Math.min(74, chnTraj.length - 1)];
      const u26 = usaTraj[0], uEnd = usaTraj[Math.min(74, usaTraj.length - 1)];
      if (isZh) {
        return `【本地分析模式 · 中美对比（${scName}）】\n` +
          `• 国内生产总值（2026 → 2100）：美国从 ${u26.gdpT.toFixed(2)} 万亿美元推演至 ${uEnd.gdpT.toFixed(2)} 万亿美元（人均约 ${(uEnd.gdpPerCapita / 10000).toFixed(2)} 万美元）；中国从 ${c26.gdpT.toFixed(2)} 万亿美元推演至 ${cEnd.gdpT.toFixed(2)} 万亿美元（人均约 ${(cEnd.gdpPerCapita / 10000).toFixed(2)} 万美元）。\n` +
          `• 人口演化：中国受较低初始生育趋势影响，人口从 ${(c26.popM / 100).toFixed(2)} 亿演变至 ${(cEnd.popM / 100).toFixed(2)} 亿；美国从 ${(u26.popM / 100).toFixed(2)} 亿演变至 ${(uEnd.popM / 100).toFixed(2)} 亿。\n` +
          `• 能源与碳排：至2100年，中国可再生能源占比达 ${cEnd.renewablePct}%（碳排 ${(cEnd.co2Mt / 100).toFixed(2)} 亿吨），美国可再生能源达 ${uEnd.renewablePct}%、核能 ${uEnd.nuclearPct}%（碳排 ${(uEnd.co2Mt / 100).toFixed(2)} 亿吨）。\n` +
          `• 提示：以上为耦合模型假设推演结果，反映两国不同的基准增速、老龄化斜率与气候脆弱性差异。`;
      }
      return `[Local Analysis · China vs USA (${scName})]\n` +
        `• GDP (2026 → 2100): USA moves from $${u26.gdpT}T to $${uEnd.gdpT}T ($${uEnd.gdpPerCapita.toLocaleString()}/cap); China moves from $${c26.gdpT}T to $${cEnd.gdpT}T ($${cEnd.gdpPerCapita.toLocaleString()}/cap).\n` +
        `• Population: China evolves from ${c26.popM}M to ${cEnd.popM}M; USA from ${u26.popM}M to ${uEnd.popM}M.\n` +
        `• Decarbonization (2100): China reaches ${cEnd.renewablePct}% renewables (${cEnd.co2Mt} Mt CO₂); USA reaches ${uEnd.renewablePct}% renewables + ${uEnd.nuclearPct}% nuclear (${uEnd.co2Mt} Mt CO₂).`;
    }

    // 2. 人口达峰与下降原因
    if (q.includes('人口') || q.includes('生育') || q.includes('population') || q.includes('decline') || q.includes('peak')) {
      const pk = run.summary.peakPopulationB;
      const pkYr = run.summary.peakPopulationYear;
      if (isZh) {
        return `【本地分析模式 · 人口演化归因（${scName}）】\n` +
          `• 推演峰值：全球人口在 ${pkYr} 年达到约 ${(pk * 10).toFixed(2)} 亿（2026年基准为 82.6 亿），至 2100 年演变至 ${(y2100.populationB * 10).toFixed(2)} 亿。\n` +
          `• 下降核心机制：1）教育发展指数（2100年达 ${y2100.educationIndex}）与全球城市化率（${y2100.urbanizationPct}%）持续抬升，推动总和生育率从 2.28 降至 ${y2100.fertilityRate}（低于 2.08 替代水平）；2）初期年轻人口结构带来的人口增长惯性在 2070–2085 年间逐步耗尽；3）当前生育支持政策系数为 ${params.fertilitySupport.toFixed(2)}×。\n` +
          `• 老龄化联动：65岁以上人口占比将升至 ${y2100.agingSharePct}%，对劳动力供给与养老医疗提出长期挑战。`;
      }
      return `[Local Analysis · Population Dynamics (${scName})]\n` +
        `• Peak Trajectory: Global population peaks at ${pk.toFixed(2)}B in ${pkYr} (from 8.26B in 2026) and reaches ${y2100.populationB.toFixed(2)}B by 2100.\n` +
        `• Causal Drivers: Rising education (${y2100.educationIndex}) and urbanization (${y2100.urbanizationPct}%) lower total fertility from 2.28 to ${y2100.fertilityRate} (below replacement), while demographic momentum fades by the 2080s (Fertility Support = ${params.fertilitySupport.toFixed(2)}×).\n` +
        `• Aging Impact: Age 65+ share rises to ${y2100.agingSharePct}% by 2100.`;
    }

    // 3. AI 对能源需求的影响
    if (q.includes('人工智能') || q.includes('ai') || q.includes('算力')) {
      const diffEj = (y2100.energyEJ - base2100.energyEJ).toFixed(1);
      if (isZh) {
        return `【本地分析模式 · 人工智能与能源耦合（${scName}）】\n` +
          `• 当前参数：AI投资 ${params.aiInvestment.toFixed(2)}×、自动化普及 ${params.automationAdoption.toFixed(2)}×、能源效率 ${params.energyEfficiency.toFixed(2)}×。\n` +
          `• 双向效应：2100年 AI 能力指数达 ${y2100.aiIndex}，一方面通过算力中心直接抬升一次能源需求至 ${y2100.energyEJ} EJ（较基准情景 ${Number(diffEj) >= 0 ? '+' : ''}${diffEj} EJ）；另一方面 AI 溢出效应推动科技创新指数升至 ${y2100.techIndex}，进而降低单位GDP能耗并加速清洁能源成本下降。\n` +
          `• 净碳排结果：在可再生能源占比达 ${y2100.renewableShare}% 的条件下，2100年全球碳排放为 ${y2100.co2EmissionsGt} 十亿吨。若只提高AI投资而不配套清洁能源政策，碳排将显著上升。`;
      }
      return `[Local Analysis · AI & Energy Coupling (${scName})]\n` +
        `• Active Levers: AI Investment ${params.aiInvestment.toFixed(2)}×, Automation ${params.automationAdoption.toFixed(2)}×, Efficiency ${params.energyEfficiency.toFixed(2)}×.\n` +
        `• Dual Effect: AI reaches ${y2100.aiIndex} by 2100, pushing primary energy to ${y2100.energyEJ} EJ (${Number(diffEj) >= 0 ? '+' : ''}${diffEj} EJ vs Baseline) via compute load, while lifting Tech Progress (${y2100.techIndex}) to improve efficiency.\n` +
        `• Emissions Outcome: With renewables at ${y2100.renewableShare}%, 2100 emissions reach ${y2100.co2EmissionsGt} Gt CO₂.`;
    }

    // 4. 哪些变量对气候变化影响最大（调用实时灵敏度分析）
    if (q.includes('气候') || q.includes('升温') || q.includes('最大') || q.includes('climate') || q.includes('warming') || q.includes('clean') || q.includes('清洁能源')) {
      const sens = Sim.runSensitivityAnalysis(params, 'warmingC').slice(0, 4);
      if (isZh) {
        const lines = sens.map(function (s, i) {
          return `${i + 1}. ${s.zh}（上调25%后，2100年升温变化 ${s.delta >= 0 ? '+' : ''}${s.delta.toFixed(3)}°C）`;
        }).join('\n');
        return `【本地分析模式 · 气候变化灵敏度与清洁能源效应（${scName}）】\n` +
          `• 当前情景2100年推演：大气CO₂ ${y2100.co2Ppm} ppm，全球升温 +${y2100.warmingC}°C，可再生能源 ${y2100.renewableShare}%，核能 ${y2100.nuclearShare}%，化石能源 ${y2100.fossilShare}%（严格守恒100%）。\n` +
          `• 实时偏导灵敏度排序（对2100年升温影响最大的4项参数）：\n${lines}\n` +
          `• 结论：清洁能源政策投入与碳税定价通过压缩化石能源份额直接削减累计碳排，而气候反馈敏感度决定了同等CO₂浓度下的长期平衡升温幅度。`;
      }
      const linesEn = sens.map(function (s, i) {
        return `${i + 1}. ${s.en} (+25% lever shifts 2100 warming by ${s.delta >= 0 ? '+' : ''}${s.delta.toFixed(3)}°C)`;
      }).join('\n');
      return `[Local Analysis · Climate Sensitivity & Clean Energy (${scName})]\n` +
        `• 2100 State: CO₂ ${y2100.co2Ppm} ppm, Warming +${y2100.warmingC}°C, Mix ${y2100.renewableShare}% Ren / ${y2100.nuclearShare}% Nuc / ${y2100.fossilShare}% Fossil.\n` +
        `• Top 4 Most Influential Levers on 2100 Warming:\n${linesEn}`;
    }

    // 5. GDP 增长原因 / 综合诊断
    const gdpDiff = y2100.gdpT - base2100.gdpT;
    const gdpSens = Sim.runSensitivityAnalysis(params, 'gdpT').slice(0, 3);
    if (isZh) {
      return `【本地分析模式 · 宏观经济与文明状态综合诊断（${scName} · ${cur.year}年）】\n` +
        `• GDP轨迹：当前年份（${cur.year}年）全球GDP为 ${cur.gdpT.toFixed(1)} 万亿美元，2100年推演至 ${y2100.gdpT.toFixed(1)} 万亿美元（较基准情景 ${gdpDiff >= 0 ? '+' : ''}${gdpDiff.toFixed(1)} 万亿美元）。\n` +
        `• 增长驱动与拖累：正向动力来自 AI 指数（${y2100.aiIndex}）、自动化（${y2100.automationIndex}）与贸易开放度（${y2100.tradeIndex}）；主要拖累来自气候经济损害（${y2100.climateDamagePct}% GDP/年）、老龄化占比（${y2100.agingSharePct}%）与资源压力（${y2100.resourceStressIndex}）。\n` +
        `• 当前对GDP最敏感的3项参数：${gdpSens.map(function (x) { return x.zh + '(' + (x.delta >= 0 ? '+' : '') + x.delta.toFixed(1) + '万亿)'; }).join('、')}。`;
    }
    return `[Local Analysis · Macroeconomic Diagnosis (${scName}, Year ${cur.year})]\n` +
      `• GDP Trajectory: Global GDP is $${cur.gdpT.toFixed(1)}T in ${cur.year} and reaches $${y2100.gdpT.toFixed(1)}T by 2100 (${gdpDiff >= 0 ? '+' : ''}$${gdpDiff.toFixed(1)}T vs Baseline).\n` +
      `• Key Drivers & Drags: Boosted by AI (${y2100.aiIndex}), Automation (${y2100.automationIndex}), and Trade (${y2100.tradeIndex}); dragged by Climate Damage (${y2100.climateDamagePct}%/yr), Aging (${y2100.agingSharePct}%), and Resource Stress (${y2100.resourceStressIndex}).\n` +
      `• Top GDP Levers: ${gdpSens.map(function (x) { return x.en + ' (' + (x.delta >= 0 ? '+' : '') + '$' + x.delta.toFixed(1) + 'T)'; }).join(', ')}.`;
  }

  return {
    LLM_PROVIDERS,
    QUICK_PROMPTS,
    analyzeLocally
  };
}));
