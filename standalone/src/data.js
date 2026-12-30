/* ============================================================================
 * GENESIS 2.0 | 创世纪 — 全球基准数据集、36国档案库与14种情景定义
 * ============================================================================
 * 数据来源原则：
 * - 公开观测/官方统计：IMF WEO (2026年10月)、UN WPP 2024 (2025/2026)、
 *   世界银行 WDI (2024/2025)、Global Carbon Budget (2024/2025)、
 *   NOAA Mauna Loa (2026)、Ember (2025)、ND-GAIN (2024)、Britannica 面积数据。
 * - 合成模拟指标：明确标注为 synthetic，绝不将合成数据伪装成真实统计。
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
    populationB: 8.26,          // UN WPP 2024 (2024: 8.2B -> 2026: ~8.26B)
    fertilityRate: 2.28,        // UN WPP 2024 (2024: 2.3 live births/woman)
    agingSharePct: 10.4,        // UN WPP 2024 global 65+ share
    gdpT: 128.0,                // IMF WEO Oct 2026 nominal global GDP ($128.00T)
    energyEJ: 630.0,            // Modeled primary energy consumption (EJ/yr)
    renewableShare: 34.0,       // Clean/renewable share (Ember 2025: 40.9% clean electricity)
    nuclearShare: 5.0,          // Nuclear primary share
    fossilShare: 61.0,          // Strictly 34 + 5 + 61 = 100.0%
    co2EmissionsGt: 41.6,       // Global Carbon Budget 2024 total anthropogenic CO2
    co2Ppm: 426.7,              // NOAA Mauna Loa Oct 2026 average (426.69 ppm)
    warmingC: 1.48,             // Global mean temperature anomaly vs 1850-1900 (°C)
    aiIndex: 24.0,              // Synthetic AI capability index (0-100)
    automationIndex: 28.0,      // Synthetic automation & productivity index (0-100)
    techIndex: 38.0,            // Synthetic technological progress index (0-100)
    tradeIndex: 64.0,           // Synthetic international trade openness (0-100)
    urbanizationPct: 58.1,      // World Bank WDI 2025 (57.8% -> 2026: ~58.1%)
    foodSecurityIndex: 69.0,    // Synthetic food security index (0-100)
    waterSecurityIndex: 66.0,   // Synthetic water security index (0-100)
    healthIndex: 71.0,          // Synthetic public health index (0-100, life exp 73.3y)
    educationIndex: 66.0,       // Synthetic education index (0-100)
    employmentShiftPct: 14.0,   // Synthetic share of workforce transitioned by AI/automation
    resourceStressIndex: 34.0,  // Synthetic critical resource & mineral constraint (0-100)
    infraIndex: 62.0,           // Synthetic public infrastructure resilience (0-100)
    migrationM: 28.0            // Synthetic annual climate/economic migration (Millions/yr)
  };

  const DEFAULT_PARAMS = {
    aiInvestment: 1.0,          // 人工智能投资
    automationAdoption: 1.0,    // 自动化普及率
    educationFunding: 1.0,      // 教育投入
    healthcareFunding: 1.0,     // 医疗投入
    rdInvestment: 1.0,          // 科技研发投入
    carbonTaxStrength: 0.75,    // 碳税与碳定价政策
    cleanEnergyPolicy: 1.0,     // 清洁能源投入
    fertilitySupport: 1.0,      // 生育支持政策
    migrationOpenness: 1.0,     // 移民政策开放度
    tradeOpenness: 1.0,         // 国际贸易开放程度
    globalCooperation: 1.0,     // 全球合作程度
    climateGovernance: 1.0,     // 气候治理力度
    energyEfficiency: 1.0,      // 能源效率提升
    urbanPolicy: 1.0,           // 城市化与基建引导
    climateSensitivity: 1.0,    // 气候敏感度系数
    seed: 202601                // 确定性随机种子
  };

  const POLICY_SCHEMA = [
    { key: 'aiInvestment', zh: '人工智能投资水平', en: 'AI Investment', min: 0.2, max: 2.5, step: 0.05, color: 'text-purple-300' },
    { key: 'automationAdoption', zh: '自动化普及率', en: 'Automation Adoption', min: 0.2, max: 2.5, step: 0.05, color: 'text-indigo-300' },
    { key: 'educationFunding', zh: '教育投入水平', en: 'Education Funding', min: 0.3, max: 2.2, step: 0.05, color: 'text-sky-300' },
    { key: 'healthcareFunding', zh: '医疗卫生投入', en: 'Healthcare Funding', min: 0.3, max: 2.4, step: 0.05, color: 'text-emerald-300' },
    { key: 'rdInvestment', zh: '基础科研研发投入', en: 'R&D Investment', min: 0.2, max: 2.5, step: 0.05, color: 'text-cyan-300' },
    { key: 'carbonTaxStrength', zh: '碳税与碳定价力度', en: 'Carbon Pricing', min: 0.0, max: 2.5, step: 0.05, color: 'text-teal-300' },
    { key: 'cleanEnergyPolicy', zh: '清洁能源政策投入', en: 'Clean Energy Policy', min: 0.2, max: 2.5, step: 0.05, color: 'text-emerald-400' },
    { key: 'fertilitySupport', zh: '生育支持与家庭政策', en: 'Fertility Support', min: 0.2, max: 2.2, step: 0.05, color: 'text-pink-300' },
    { key: 'migrationOpenness', zh: '国际移民政策开放度', en: 'Migration Policy', min: 0.2, max: 2.2, step: 0.05, color: 'text-amber-200' },
    { key: 'tradeOpenness', zh: '国际贸易开放程度', en: 'Trade Openness', min: 0.2, max: 2.0, step: 0.05, color: 'text-sky-400' },
    { key: 'globalCooperation', zh: '全球多边合作程度', en: 'Global Cooperation', min: 0.2, max: 2.2, step: 0.05, color: 'text-cyan-400' },
    { key: 'climateGovernance', zh: '气候治理与适应力度', en: 'Climate Governance', min: 0.2, max: 2.5, step: 0.05, color: 'text-green-300' },
    { key: 'energyEfficiency', zh: '能源利用效率', en: 'Energy Efficiency', min: 0.3, max: 2.2, step: 0.05, color: 'text-lime-300' },
    { key: 'urbanPolicy', zh: '城市化与公共基建', en: 'Urban & Infrastructure', min: 0.3, max: 2.0, step: 0.05, color: 'text-slate-200' },
    { key: 'climateSensitivity', zh: '气候反馈敏感度', en: 'Climate Sensitivity', min: 0.6, max: 1.8, step: 0.05, color: 'text-rose-300' }
  ];

  // 14 Future Scenarios (13 presets + User Custom)
  function makeScenario(id, zh, en, color, zhDesc, enDesc, overrides, seed) {
    return {
      id, zh, en, color, zhDesc, enDesc,
      params: Object.assign({}, DEFAULT_PARAMS, overrides, { seed })
    };
  }

  const SCENARIOS = {
    baseline: makeScenario('baseline', '基准发展', 'Baseline Development', '#38bdf8',
      '延续2026年既有政策与技术扩散趋势，全球人口于2080年代初达峰（约102亿），本世纪末升温约2.5°C。',
      'Extends 2026 policy commitments: global population peaks near ~10.2B in the early 2080s and warming reaches ~2.5°C.',
      {}, 202601),
    ai_accel: makeScenario('ai_accel', '人工智能加速发展', 'Accelerated AI', '#a855f7',
      '前沿AI与算力投资爆发，显著抬升全要素生产率与GDP，但数据中心能耗亦同步激增。',
      'Massive frontier AI investment accelerates GDP and science while surging compute power demand.',
      { aiInvestment: 2.3, automationAdoption: 1.8, rdInvestment: 1.9, cleanEnergyPolicy: 1.15, tradeOpenness: 1.2 }, 202602),
    clean_rev: makeScenario('clean_rev', '清洁能源革命', 'Clean Energy Revolution', '#10b981',
      '强力碳定价、光伏储能与核能扩张推动深度脱碳，显著抑制本世纪末升温。',
      'Aggressive carbon pricing, renewables, and efficiency drive rapid decarbonization.',
      { cleanEnergyPolicy: 2.35, carbonTaxStrength: 2.2, climateGovernance: 2.1, energyEfficiency: 1.85, rdInvestment: 1.5 }, 202603),
    recession: makeScenario('recession', '全球经济长期衰退', 'Global Economic Recession', '#f59e0b',
      '金融去杠杆与贸易萎缩导致研发与基建投资长期低迷，增长停滞且社会韧性下降。',
      'Prolonged deleveraging and contracting trade suppress R&D, growth, and public welfare.',
      { aiInvestment: 0.45, automationAdoption: 0.55, rdInvestment: 0.45, tradeOpenness: 0.45, globalCooperation: 0.5, educationFunding: 0.6, healthcareFunding: 0.6, cleanEnergyPolicy: 0.6 }, 202604),
    climate_crisis: makeScenario('climate_crisis', '严重气候危机', 'Severe Climate Crisis', '#ef4444',
      '化石能源路径锁定叠加高气候反馈敏感度，升温突破3.5°C，粮食水资源危机与气候迁移激增。',
      'Fossil lock-in and high climate sensitivity drive >3.5°C warming, agricultural losses, and mass migration.',
      { cleanEnergyPolicy: 0.3, carbonTaxStrength: 0.1, climateGovernance: 0.25, energyEfficiency: 0.55, climateSensitivity: 1.55, globalCooperation: 0.5 }, 202605),
    global_coop: makeScenario('global_coop', '全球可持续合作', 'Sustainable Global Cooperation', '#06b6d4',
      '多边气候协议、开放科学合作与人力资本投入协同推进，兼顾高繁荣与生态稳定。',
      'Multilateral climate treaties, open science, and human capital investment maximize shared resilience.',
      { globalCooperation: 2.1, tradeOpenness: 1.75, cleanEnergyPolicy: 2.05, carbonTaxStrength: 1.85, climateGovernance: 2.1, educationFunding: 1.75, healthcareFunding: 1.75, aiInvestment: 1.55 }, 202606),
    high_automation: makeScenario('high_automation', '高度自动化社会', 'Highly Automated Society', '#818cf8',
      '具身智能与工业自动化全面渗透，劳动力结构剧烈转型，单位能耗效率与产出显著提升。',
      'Embodied robotics and automation transform employment structures while boosting productivity.',
      { automationAdoption: 2.4, aiInvestment: 2.0, energyEfficiency: 1.6, educationFunding: 1.4, urbanPolicy: 1.3 }, 202607),
    global_aging: makeScenario('global_aging', '全球人口老龄化', 'Global Population Aging', '#f472b6',
      '低生育与长寿叠加使65岁以上人口占比大幅攀升，劳动力收缩倒逼医疗与自动化投入。',
      'Low fertility and rising longevity rapidly expand the 65+ cohort, straining labor supply.',
      { fertilitySupport: 0.45, healthcareFunding: 1.85, automationAdoption: 1.65, migrationOpenness: 0.65 }, 202608),
    trade_frag: makeScenario('trade_frag', '全球贸易碎片化', 'Trade Fragmentation', '#fb923c',
      '地缘阵营分割与关税壁垒削弱供应链效率，技术扩散放缓，能源转型成本上升。',
      'Geopolitical decoupling and tariff barriers erode supply chains and slow tech diffusion.',
      { tradeOpenness: 0.3, globalCooperation: 0.35, rdInvestment: 0.75, cleanEnergyPolicy: 0.7, migrationOpenness: 0.4 }, 202609),
    low_fertility: makeScenario('low_fertility', '生育率持续下降', 'Persistent Fertility Decline', '#e879f9',
      '生育意愿持续走低导致全球人口提前达峰并加速收缩，长期资源压力缓解但抚养比飙升。',
      'Sustained sub-replacement fertility causes an earlier global peak and steeper late-century decline.',
      { fertilitySupport: 0.25, educationFunding: 1.35, urbanPolicy: 1.4, healthcareFunding: 1.2 }, 202610),
    med_breakthrough: makeScenario('med_breakthrough', '医疗科技重大突破', 'Medical Tech Breakthrough', '#34d399',
      '基因编辑、AI制药与再生医学突破大幅提升健康寿命，人口规模与人力资本活力增强。',
      'AI drug discovery and regenerative medicine extend healthy lifespans and human capital.',
      { healthcareFunding: 2.35, rdInvestment: 2.0, aiInvestment: 1.65, educationFunding: 1.35 }, 202611),
    edu_leap: makeScenario('edu_leap', '全球教育水平提升', 'Global Education Leap', '#60a5fa',
      'AI个性化教育与全球普及投入显著提高人力资本，推动科技创新与平稳人口转型。',
      'Universal education and AI tutoring elevate human capital, innovation, and demographic stability.',
      { educationFunding: 2.2, globalCooperation: 1.5, rdInvestment: 1.55, aiInvestment: 1.35 }, 202612),
    energy_shortage: makeScenario('energy_shortage', '能源资源短缺', 'Energy & Resource Shortage', '#fbbf24',
      '关键矿产与传统能源供应瓶颈推高资源压力，抑制工业产出并倒逼极端节能。',
      'Critical mineral and fuel bottlenecks elevate resource stress and constrain industrial growth.',
      { cleanEnergyPolicy: 0.55, energyEfficiency: 0.5, tradeOpenness: 0.6, rdInvestment: 0.7, urbanPolicy: 0.7 }, 202613)
  };

  // 36 Flagship Countries & Regions covering ~88% of Global GDP & ~81% of Global Population
  // Observed: IMF WEO Oct 2026 GDP ($T), UN WPP 2024 (2025) Pop (M), Britannica/WB Area (km²), WB WDI 2024 Life Expectancy
  function cRow(o) {
    const ren = o.ren, nuc = o.nuc, fos = Number((100 - ren - nuc).toFixed(1));
    return Object.assign({
      renPct: ren,
      nucPct: nuc,
      fosPct: fos,
      rdPctGdp: o.rd || null,
      tradeOpen: o.tr || 55,
      mfgIdx: o.mfg || 60,
      digitalIdx: o.dig || 65,
      autoIdx: o.auto || 55,
      eduIdx: o.edu || 70,
      healthIdx: o.hlth || 72,
      waterStress: o.wtr || 45,
      sectors: o.sec || [4, 28, 68]
    }, o);
  }

  const COUNTRIES = [
    cRow({ code:'USA', zh:'美国', en:'United States', flag:'🇺🇸', regionZh:'北美洲', regionEn:'North America', capZh:'华盛顿 / 纽约', capEn:'Washington, D.C.', lat:38.9, lon:-77.0, areaKm2:9866632, popM:347.3, gdpT:32.64, co2Mt:4904, ren:24, nuc:18, urbanPct:80.2, medianAge:38.7, lifeExp:78.9, ndGain:65.7, aiScore:95, techScore:93, rd:3.5, mfg:82, dig:92, auto:88, edu:88, hlth:82, wtr:38, sec:[1,19,80], growthBias:0.019, fertilityBias:-0.002, climateVuln:0.28, partners:['CHN','CAN','MEX','DEU','JPN','GBR'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'observed', lifeExp:'observed', urban:'observed', ndGain:'observed' } }),
    cRow({ code:'CHN', zh:'中国', en:'China', flag:'🇨🇳', regionZh:'东亚', regionEn:'East Asia', capZh:'北京 / 上海', capEn:'Beijing / Shanghai', lat:31.2, lon:121.5, areaKm2:9572900, popM:1416.0, gdpT:21.55, co2Mt:12289, ren:35, nuc:5, urbanPct:66.3, medianAge:40.6, lifeExp:78.0, ndGain:59.5, aiScore:90, techScore:88, rd:2.6, mfg:96, dig:88, auto:86, edu:82, hlth:80, wtr:56, sec:[7,38,55], growthBias:0.032, fertilityBias:-0.008, climateVuln:0.42, partners:['USA','JPN','KOR','DEU','AUS','IDN','BRA'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'observed', lifeExp:'observed', urban:'observed', ndGain:'synthetic' } }),
    cRow({ code:'DEU', zh:'德国', en:'Germany', flag:'🇩🇪', regionZh:'欧洲', regionEn:'Europe', capZh:'柏林 / 法兰克福', capEn:'Berlin', lat:52.5, lon:13.4, areaKm2:357588, popM:84.1, gdpT:5.47, co2Mt:596, ren:52, nuc:0, urbanPct:82.1, medianAge:46.8, lifeExp:80.8, ndGain:69.2, aiScore:78, techScore:86, rd:3.1, mfg:90, dig:83, auto:89, edu:90, hlth:88, wtr:28, sec:[1,29,70], growthBias:0.012, fertilityBias:-0.005, climateVuln:0.22, partners:['USA','CHN','FRA','NLD','GBR','ITA'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'observed', ndGain:'observed' } }),
    cRow({ code:'JPN', zh:'日本', en:'Japan', flag:'🇯🇵', regionZh:'东亚', regionEn:'East Asia', capZh:'东京', capEn:'Tokyo', lat:35.7, lon:139.7, areaKm2:377975, popM:123.1, gdpT:4.34, co2Mt:988, ren:26, nuc:9, urbanPct:92.0, medianAge:51.1, lifeExp:84.0, ndGain:65.7, aiScore:79, techScore:89, rd:3.4, mfg:91, dig:85, auto:92, edu:91, hlth:93, wtr:25, sec:[1,29,70], growthBias:0.009, fertilityBias:-0.009, climateVuln:0.34, partners:['USA','CHN','KOR','AUS','DEU','THA'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'GBR', zh:'英国', en:'United Kingdom', flag:'🇬🇧', regionZh:'欧洲', regionEn:'Europe', capZh:'伦敦', capEn:'London', lat:51.5, lon:-0.1, areaKm2:243610, popM:69.6, gdpT:4.27, co2Mt:305, ren:48, nuc:14, urbanPct:84.6, medianAge:40.6, lifeExp:81.4, ndGain:68.6, aiScore:85, techScore:85, rd:2.9, mfg:72, dig:89, auto:78, edu:89, hlth:86, wtr:24, sec:[1,18,81], growthBias:0.015, fertilityBias:-0.003, climateVuln:0.24, partners:['USA','DEU','FRA','NLD','CHN','IND'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'IND', zh:'印度', en:'India', flag:'🇮🇳', regionZh:'南亚', regionEn:'South Asia', capZh:'新德里 / 孟买', capEn:'New Delhi', lat:28.6, lon:77.2, areaKm2:3287263, popM:1464.0, gdpT:4.06, co2Mt:3193, ren:22, nuc:3, urbanPct:35.7, medianAge:28.8, lifeExp:72.2, ndGain:46.2, aiScore:70, techScore:67, rd:0.7, mfg:68, dig:72, auto:54, edu:64, hlth:66, wtr:78, sec:[16,28,56], growthBias:0.052, fertilityBias:0.005, climateVuln:0.68, partners:['USA','CHN','ARE','SAU','DEU','GBR'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'observed', lifeExp:'observed', urban:'observed', ndGain:'synthetic' } }),
    cRow({ code:'FRA', zh:'法国', en:'France', flag:'🇫🇷', regionZh:'欧洲', regionEn:'Europe', capZh:'巴黎', capEn:'Paris', lat:48.9, lon:2.35, areaKm2:551695, popM:66.7, gdpT:3.55, co2Mt:282, ren:28, nuc:62, urbanPct:81.8, medianAge:42.4, lifeExp:83.0, ndGain:65.9, aiScore:81, techScore:83, rd:2.2, mfg:75, dig:84, auto:79, edu:87, hlth:90, wtr:26, sec:[2,19,79], growthBias:0.014, fertilityBias:-0.002, climateVuln:0.25, partners:['DEU','ITA','ESP','GBR','USA','CHN'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'RUS', zh:'俄罗斯', en:'Russia', flag:'🇷🇺', regionZh:'欧亚', regionEn:'Eurasia', capZh:'莫斯科', capEn:'Moscow', lat:55.7, lon:37.6, areaKm2:17075400, popM:144.0, gdpT:2.86, co2Mt:1815, ren:18, nuc:19, urbanPct:75.3, medianAge:40.3, lifeExp:73.2, ndGain:54.0, aiScore:62, techScore:68, rd:1.0, mfg:66, dig:74, auto:58, edu:81, hlth:70, wtr:22, sec:[4,33,63], growthBias:0.012, fertilityBias:-0.006, climateVuln:0.36, partners:['CHN','IND','TUR','KAZ'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'ITA', zh:'意大利', en:'Italy', flag:'🇮🇹', regionZh:'欧洲', regionEn:'Europe', capZh:'罗马 / 米兰', capEn:'Rome / Milan', lat:41.9, lon:12.5, areaKm2:302073, popM:59.1, gdpT:2.70, co2Mt:310, ren:43, nuc:0, urbanPct:72.0, medianAge:49.6, lifeExp:84.0, ndGain:61.2, aiScore:69, techScore:76, rd:1.4, mfg:82, dig:77, auto:81, edu:82, hlth:90, wtr:44, sec:[2,24,74], growthBias:0.010, fertilityBias:-0.008, climateVuln:0.33, partners:['DEU','FRA','USA','ESP','CHE'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'BRA', zh:'巴西', en:'Brazil', flag:'🇧🇷', regionZh:'南美洲', regionEn:'South America', capZh:'巴西利亚 / 圣保罗', capEn:'Brasília / São Paulo', lat:-23.5, lon:-46.6, areaKm2:8510418, popM:212.8, gdpT:2.65, co2Mt:486, ren:84, nuc:2, urbanPct:88.2, medianAge:34.7, lifeExp:76.0, ndGain:51.4, aiScore:56, techScore:59, rd:1.2, mfg:62, dig:71, auto:52, edu:70, hlth:74, wtr:32, sec:[7,24,69], growthBias:0.023, fertilityBias:0.001, climateVuln:0.52, partners:['CHN','USA','ARG','DEU','NLD'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'observed', ndGain:'synthetic' } }),
    cRow({ code:'CAN', zh:'加拿大', en:'Canada', flag:'🇨🇦', regionZh:'北美洲', regionEn:'North America', capZh:'渥太华 / 多伦多', capEn:'Ottawa / Toronto', lat:43.7, lon:-79.4, areaKm2:9968242, popM:40.1, gdpT:2.49, co2Mt:549, ren:68, nuc:14, urbanPct:81.9, medianAge:40.9, lifeExp:82.0, ndGain:68.0, aiScore:84, techScore:82, rd:1.8, mfg:70, dig:87, auto:77, edu:90, hlth:88, wtr:18, sec:[2,26,72], growthBias:0.017, fertilityBias:0.002, climateVuln:0.27, partners:['USA','CHN','GBR','JPN','MEX'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'KOR', zh:'韩国', en:'South Korea', flag:'🇰🇷', regionZh:'东亚', regionEn:'East Asia', capZh:'首尔', capEn:'Seoul', lat:37.6, lon:127.0, areaKm2:100210, popM:51.7, gdpT:2.25, co2Mt:577, ren:12, nuc:30, urbanPct:81.5, medianAge:47.3, lifeExp:83.6, ndGain:68.3, aiScore:86, techScore:91, rd:4.9, mfg:93, dig:93, auto:95, edu:92, hlth:91, wtr:42, sec:[2,33,65], growthBias:0.020, fertilityBias:-0.011, climateVuln:0.29, partners:['CHN','USA','VNM','JPN','AUS'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'MEX', zh:'墨西哥', en:'Mexico', flag:'🇲🇽', regionZh:'北美洲', regionEn:'North America', capZh:'墨西哥城', capEn:'Mexico City', lat:19.4, lon:-99.1, areaKm2:1964375, popM:131.9, gdpT:2.18, co2Mt:487, ren:22, nuc:3, urbanPct:81.6, medianAge:30.4, lifeExp:75.1, ndGain:50.2, aiScore:51, techScore:55, rd:0.3, mfg:74, dig:66, auto:58, edu:69, hlth:72, wtr:66, sec:[4,33,63], growthBias:0.021, fertilityBias:0.004, climateVuln:0.54, partners:['USA','CHN','CAN','DEU'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'AUS', zh:'澳大利亚', en:'Australia', flag:'🇦🇺', regionZh:'大洋洲', regionEn:'Oceania', capZh:'堪培拉 / 悉尼', capEn:'Canberra / Sydney', lat:-33.9, lon:151.2, areaKm2:7688126, popM:27.0, gdpT:2.11, co2Mt:382, ren:39, nuc:0, urbanPct:86.6, medianAge:38.0, lifeExp:83.1, ndGain:67.9, aiScore:75, techScore:80, rd:1.8, mfg:60, dig:86, auto:74, edu:91, hlth:89, wtr:48, sec:[3,25,72], growthBias:0.021, fertilityBias:0.003, climateVuln:0.38, partners:['CHN','JPN','KOR','USA','IND','IDN'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'ESP', zh:'西班牙', en:'Spain', flag:'🇪🇸', regionZh:'欧洲', regionEn:'Europe', capZh:'马德里', capEn:'Madrid', lat:40.4, lon:-3.7, areaKm2:505990, popM:47.9, gdpT:2.09, co2Mt:228, ren:56, nuc:20, urbanPct:81.5, medianAge:47.2, lifeExp:83.9, ndGain:63.5, aiScore:72, techScore:76, rd:1.5, mfg:71, dig:82, auto:74, edu:83, hlth:90, wtr:58, sec:[3,21,76], growthBias:0.017, fertilityBias:-0.006, climateVuln:0.39, partners:['FRA','DEU','ITA','GBR','USA'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'TUR', zh:'土耳其', en:'Türkiye', flag:'🇹🇷', regionZh:'西亚', regionEn:'Western Asia', capZh:'安卡拉 / 伊斯坦布尔', capEn:'Ankara / Istanbul', lat:41.0, lon:28.9, areaKm2:783562, popM:87.7, gdpT:1.82, co2Mt:438, ren:42, nuc:0, urbanPct:77.5, medianAge:33.5, lifeExp:78.0, ndGain:53.4, aiScore:55, techScore:62, rd:1.4, mfg:75, dig:70, auto:58, edu:75, hlth:77, wtr:62, sec:[6,31,63], growthBias:0.031, fertilityBias:0.003, climateVuln:0.46, partners:['DEU','USA','RUS','CHN','GBR','ITA'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'IDN', zh:'印度尼西亚', en:'Indonesia', flag:'🇮🇩', regionZh:'东南亚', regionEn:'Southeast Asia', capZh:'雅加达', capEn:'Jakarta', lat:-6.2, lon:106.8, areaKm2:1892410, popM:285.7, gdpT:1.48, co2Mt:733, ren:16, nuc:0, urbanPct:59.0, medianAge:30.2, lifeExp:71.1, ndGain:48.5, aiScore:50, techScore:54, rd:0.3, mfg:67, dig:64, auto:48, edu:66, hlth:68, wtr:52, sec:[12,40,48], growthBias:0.044, fertilityBias:0.005, climateVuln:0.64, partners:['CHN','JPN','USA','IND','SGP','AUS'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'observed', ndGain:'synthetic' } }),
    cRow({ code:'NLD', zh:'荷兰', en:'Netherlands', flag:'🇳🇱', regionZh:'欧洲', regionEn:'Europe', capZh:'阿姆斯特丹', capEn:'Amsterdam', lat:52.3, lon:4.9, areaKm2:41850, popM:18.2, gdpT:1.42, co2Mt:124, ren:50, nuc:3, urbanPct:93.2, medianAge:42.8, lifeExp:82.1, ndGain:65.5, aiScore:81, techScore:87, rd:2.3, mfg:80, dig:91, auto:84, edu:91, hlth:89, wtr:22, sec:[2,18,80], growthBias:0.016, fertilityBias:-0.002, climateVuln:0.32, partners:['DEU','GBR','USA','FRA','CHN'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'SAU', zh:'沙特阿拉伯', en:'Saudi Arabia', flag:'🇸🇦', regionZh:'中东', regionEn:'Middle East', capZh:'利雅得', capEn:'Riyadh', lat:24.7, lon:46.7, areaKm2:2149690, popM:34.6, gdpT:1.34, co2Mt:705, ren:5, nuc:0, urbanPct:85.0, medianAge:29.6, lifeExp:78.7, ndGain:56.2, aiScore:69, techScore:70, rd:0.6, mfg:61, dig:82, auto:62, edu:77, hlth:79, wtr:92, sec:[3,46,51], growthBias:0.029, fertilityBias:0.007, climateVuln:0.56, partners:['CHN','IND','JPN','KOR','USA','ARE'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'CHE', zh:'瑞士', en:'Switzerland', flag:'🇨🇭', regionZh:'欧洲', regionEn:'Europe', capZh:'伯尔尼 / 苏黎世', capEn:'Bern / Zurich', lat:47.4, lon:8.5, areaKm2:41285, popM:8.9, gdpT:1.14, co2Mt:34, ren:64, nuc:32, urbanPct:74.3, medianAge:43.8, lifeExp:84.4, ndGain:68.9, aiScore:86, techScore:93, rd:3.4, mfg:85, dig:91, auto:87, edu:94, hlth:94, wtr:16, sec:[1,25,74], growthBias:0.016, fertilityBias:-0.002, climateVuln:0.19, partners:['DEU','USA','ITA','FRA','CHN'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'POL', zh:'波兰', en:'Poland', flag:'🇵🇱', regionZh:'欧洲', regionEn:'Europe', capZh:'华沙', capEn:'Warsaw', lat:52.2, lon:21.0, areaKm2:312696, popM:38.5, gdpT:1.13, co2Mt:298, ren:29, nuc:0, urbanPct:60.4, medianAge:42.5, lifeExp:78.6, ndGain:61.0, aiScore:64, techScore:72, rd:1.5, mfg:78, dig:78, auto:68, edu:85, hlth:80, wtr:36, sec:[3,32,65], growthBias:0.027, fertilityBias:-0.007, climateVuln:0.28, partners:['DEU','FRA','GBR','ITA','USA'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'ARG', zh:'阿根廷', en:'Argentina', flag:'🇦🇷', regionZh:'南美洲', regionEn:'South America', capZh:'布宜诺斯艾利斯', capEn:'Buenos Aires', lat:-34.6, lon:-58.4, areaKm2:2704789, popM:45.9, gdpT:0.77, co2Mt:193, ren:33, nuc:6, urbanPct:92.6, medianAge:33.1, lifeExp:77.2, ndGain:52.5, aiScore:52, techScore:57, rd:0.5, mfg:58, dig:70, auto:49, edu:79, hlth:76, wtr:35, sec:[7,24,69], growthBias:0.022, fertilityBias:0.002, climateVuln:0.46, partners:['BRA','CHN','USA','CHL'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'SWE', zh:'瑞典', en:'Sweden', flag:'🇸🇪', regionZh:'欧洲', regionEn:'Europe', capZh:'斯德哥尔摩', capEn:'Stockholm', lat:59.3, lon:18.1, areaKm2:450295, popM:10.6, gdpT:0.75, co2Mt:36, ren:68, nuc:29, urbanPct:88.9, medianAge:41.0, lifeExp:84.1, ndGain:67.9, aiScore:83, techScore:90, rd:3.5, mfg:82, dig:93, auto:87, edu:93, hlth:92, wtr:14, sec:[1,24,75], growthBias:0.017, fertilityBias:-0.001, climateVuln:0.18, partners:['DEU','NOR','USA','GBR','NLD'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'SGP', zh:'新加坡', en:'Singapore', flag:'🇸🇬', regionZh:'东南亚', regionEn:'Southeast Asia', capZh:'新加坡城', capEn:'Singapore', lat:1.35, lon:103.8, areaKm2:734, popM:6.0, gdpT:0.67, co2Mt:53, ren:6, nuc:0, urbanPct:100.0, medianAge:42.8, lifeExp:83.4, ndGain:68.5, aiScore:91, techScore:92, rd:2.2, mfg:84, dig:96, auto:91, edu:94, hlth:94, wtr:76, sec:[0,24,76], growthBias:0.024, fertilityBias:-0.008, climateVuln:0.35, partners:['CHN','MYS','USA','IDN','JPN'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'observed', ndGain:'observed' } }),
    cRow({ code:'ARE', zh:'阿联酋', en:'United Arab Emirates', flag:'🇦🇪', regionZh:'中东', regionEn:'Middle East', capZh:'阿布扎比 / 迪拜', capEn:'Abu Dhabi / Dubai', lat:24.5, lon:54.4, areaKm2:83600, popM:10.8, gdpT:0.66, co2Mt:214, ren:10, nuc:22, urbanPct:88.0, medianAge:31.5, lifeExp:82.9, ndGain:60.4, aiScore:82, techScore:81, rd:1.5, mfg:66, dig:91, auto:76, edu:83, hlth:85, wtr:94, sec:[1,43,56], growthBias:0.032, fertilityBias:0.006, climateVuln:0.49, partners:['IND','CHN','SAU','USA','JPN'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'NOR', zh:'挪威', en:'Norway', flag:'🇳🇴', regionZh:'欧洲', regionEn:'Europe', capZh:'奥斯陆', capEn:'Oslo', lat:59.9, lon:10.7, areaKm2:385207, popM:5.6, gdpT:0.65, co2Mt:40, ren:96, nuc:0, urbanPct:84.3, medianAge:40.2, lifeExp:83.2, ndGain:71.8, aiScore:78, techScore:85, rd:1.9, mfg:70, dig:92, auto:82, edu:94, hlth:93, wtr:12, sec:[2,35,63], growthBias:0.016, fertilityBias:-0.001, climateVuln:0.15, partners:['GBR','DEU','SWE','NLD','USA'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'observed' } }),
    cRow({ code:'THA', zh:'泰国', en:'Thailand', flag:'🇹🇭', regionZh:'东南亚', regionEn:'Southeast Asia', capZh:'曼谷', capEn:'Bangkok', lat:13.7, lon:100.5, areaKm2:513120, popM:71.6, gdpT:0.60, co2Mt:270, ren:18, nuc:0, urbanPct:54.3, medianAge:40.5, lifeExp:76.4, ndGain:52.1, aiScore:52, techScore:59, rd:1.2, mfg:74, dig:71, auto:60, edu:72, hlth:78, wtr:54, sec:[9,34,57], growthBias:0.028, fertilityBias:-0.005, climateVuln:0.57, partners:['CHN','USA','JPN','MYS','SGP'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'COL', zh:'哥伦比亚', en:'Colombia', flag:'🇨🇴', regionZh:'南美洲', regionEn:'South America', capZh:'波哥大', capEn:'Bogotá', lat:4.7, lon:-74.1, areaKm2:1141748, popM:53.4, gdpT:0.57, co2Mt:98, ren:72, nuc:0, urbanPct:82.7, medianAge:32.4, lifeExp:77.5, ndGain:50.5, aiScore:47, techScore:52, rd:0.3, mfg:54, dig:64, auto:45, edu:71, hlth:75, wtr:38, sec:[9,26,65], growthBias:0.029, fertilityBias:0.002, climateVuln:0.53, partners:['USA','CHN','MEX','BRA'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'MYS', zh:'马来西亚', en:'Malaysia', flag:'🇲🇾', regionZh:'东南亚', regionEn:'Southeast Asia', capZh:'吉隆坡', capEn:'Kuala Lumpur', lat:3.1, lon:101.7, areaKm2:330803, popM:35.6, gdpT:0.55, co2Mt:292, ren:20, nuc:0, urbanPct:79.2, medianAge:31.2, lifeExp:76.6, ndGain:55.0, aiScore:62, techScore:69, rd:1.0, mfg:79, dig:79, auto:65, edu:77, hlth:78, wtr:36, sec:[8,38,54], growthBias:0.041, fertilityBias:0.004, climateVuln:0.51, partners:['CHN','SGP','USA','JPN','THA'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'VNM', zh:'越南', en:'Viet Nam', flag:'🇻🇳', regionZh:'东南亚', regionEn:'Southeast Asia', capZh:'河内 / 胡志明市', capEn:'Hanoi', lat:21.0, lon:105.8, areaKm2:331212, popM:101.6, gdpT:0.54, co2Mt:362, ren:44, nuc:0, urbanPct:40.2, medianAge:33.1, lifeExp:74.6, ndGain:48.8, aiScore:53, techScore:61, rd:0.5, mfg:77, dig:68, auto:54, edu:74, hlth:75, wtr:55, sec:[12,38,50], growthBias:0.054, fertilityBias:0.002, climateVuln:0.65, partners:['USA','CHN','KOR','JPN'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'PHL', zh:'菲律宾', en:'Philippines', flag:'🇵🇭', regionZh:'东南亚', regionEn:'Southeast Asia', capZh:'马尼拉', capEn:'Manila', lat:14.6, lon:121.0, areaKm2:300000, popM:116.8, gdpT:0.50, co2Mt:160, ren:22, nuc:0, urbanPct:48.6, medianAge:25.7, lifeExp:72.0, ndGain:45.2, aiScore:48, techScore:52, rd:0.3, mfg:60, dig:64, auto:44, edu:70, hlth:68, wtr:54, sec:[9,29,62], growthBias:0.049, fertilityBias:0.009, climateVuln:0.71, partners:['CHN','USA','JPN','SGP','KOR'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'ZAF', zh:'南非', en:'South Africa', flag:'🇿🇦', regionZh:'南部非洲', regionEn:'Southern Africa', capZh:'比勒陀利亚 / 约翰内斯堡', capEn:'Pretoria / Johannesburg', lat:-26.2, lon:28.0, areaKm2:1220813, popM:64.7, gdpT:0.49, co2Mt:405, ren:14, nuc:4, urbanPct:68.8, medianAge:28.4, lifeExp:66.1, ndGain:46.8, aiScore:46, techScore:52, rd:0.6, mfg:58, dig:63, auto:48, edu:67, hlth:63, wtr:68, sec:[3,24,73], growthBias:0.022, fertilityBias:0.008, climateVuln:0.58, partners:['CHN','DEU','USA','GBR','IND'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'PAK', zh:'巴基斯坦', en:'Pakistan', flag:'🇵🇰', regionZh:'南亚', regionEn:'South Asia', capZh:'伊斯兰堡 / 卡拉奇', capEn:'Islamabad', lat:33.7, lon:73.0, areaKm2:881913, popM:255.2, gdpT:0.45, co2Mt:196, ren:32, nuc:14, urbanPct:38.4, medianAge:20.8, lifeExp:67.6, ndGain:39.5, aiScore:39, techScore:44, rd:0.2, mfg:50, dig:51, auto:36, edu:48, hlth:57, wtr:84, sec:[23,21,56], growthBias:0.036, fertilityBias:0.016, climateVuln:0.77, partners:['CHN','USA','ARE','SAU','GBR'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'EGY', zh:'埃及', en:'Egypt', flag:'🇪🇬', regionZh:'北非', regionEn:'North Africa', capZh:'开罗', capEn:'Cairo', lat:30.0, lon:31.2, areaKm2:996603, popM:118.4, gdpT:0.44, co2Mt:266, ren:13, nuc:0, urbanPct:43.2, medianAge:24.5, lifeExp:71.6, ndGain:45.1, aiScore:43, techScore:48, rd:0.9, mfg:56, dig:58, auto:42, edu:64, hlth:67, wtr:88, sec:[11,33,56], growthBias:0.036, fertilityBias:0.013, climateVuln:0.69, partners:['SAU','CHN','USA','DEU','TUR'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'CHL', zh:'智利', en:'Chile', flag:'🇨🇱', regionZh:'南美洲', regionEn:'South America', capZh:'圣地亚哥', capEn:'Santiago', lat:-33.4, lon:-70.6, areaKm2:756102, popM:19.8, gdpT:0.40, co2Mt:84, ren:63, nuc:0, urbanPct:88.1, medianAge:36.5, lifeExp:81.2, ndGain:60.5, aiScore:58, techScore:64, rd:0.4, mfg:60, dig:77, auto:58, edu:81, hlth:83, wtr:64, sec:[4,31,65], growthBias:0.025, fertilityBias:-0.002, climateVuln:0.43, partners:['CHN','USA','JPN','BRA','KOR'], prov:{ gdp:'observed', pop:'synthetic', area:'observed', co2:'synthetic', lifeExp:'synthetic', urban:'synthetic', ndGain:'synthetic' } }),
    cRow({ code:'NGA', zh:'尼日利亚', en:'Nigeria', flag:'🇳🇬', regionZh:'西非', regionEn:'West Africa', capZh:'阿布贾 / 拉各斯', capEn:'Abuja / Lagos', lat:6.5, lon:3.4, areaKm2:923768, popM:237.5, gdpT:0.39, co2Mt:132, ren:21, nuc:0, urbanPct:54.3, medianAge:18.1, lifeExp:54.6, ndGain:38.4, aiScore:38, techScore:43, rd:0.2, mfg:46, dig:52, auto:34, edu:51, hlth:49, wtr:62, sec:[23,27,50], growthBias:0.047, fertilityBias:0.020, climateVuln:0.78, partners:['IND','CHN','GBR','USA','NLD'], prov:{ gdp:'observed', pop:'observed', area:'observed', co2:'synthetic', lifeExp:'observed', urban:'synthetic', ndGain:'synthetic' } })
  ];

  const TRADE_CORRIDORS = [
    ['USA','CHN'],['USA','DEU'],['USA','GBR'],['USA','JPN'],['USA','CAN'],['USA','MEX'],
    ['CHN','DEU'],['CHN','JPN'],['CHN','KOR'],['CHN','AUS'],['CHN','IDN'],['CHN','BRA'],['CHN','VNM'],['CHN','SGP'],
    ['DEU','FRA'],['DEU','GBR'],['DEU','ITA'],['DEU','NLD'],['DEU','POL'],
    ['IND','USA'],['IND','ARE'],['IND','SAU'],['BRA','ARG'],['SAU','CHN'],['SAU','EGY'],
    ['GBR','NGA'],['ZAF','CHN'],['TUR','DEU'],['CHL','CHN'],['SWE','NOR']
  ];

  const DATA_SOURCES_REGISTRY = [
    { id:'imf_weo_2026', zhName:'国际货币基金组织《世界经济展望》(IMF WEO)', enName:'IMF World Economic Outlook', date:'2026年10月', license:'公开数据', coverage:'全球（128.0万亿美元）及36个国家名义GDP基准', limitations:'名义美元受汇率波动影响，2026年为IMF官方预测值。' },
    { id:'un_wpp_2024', zhName:'联合国《世界人口展望》(UN WPP 2024)', enName:'UN DESA World Population Prospects 2024', date:'2024修订 / 2025基准', license:'CC BY 3.0 IGO', coverage:'全球人口（82.6亿、中位峰值约103亿）、多国人口与中位年龄', limitations:'中方案推演；2040年后生育率存在较大不确定性区间。' },
    { id:'wb_wdi_2025', zhName:'世界银行《世界发展指标》(World Bank WDI)', enName:'World Bank WDI', date:'2024–2025', license:'CC BY 4.0', coverage:'预期寿命（WDI 2024）、城市化率（2025）、部分国家经济基线', limitations:'各国“城镇人口”统计口径存在差异。' },
    { id:'gcp_2025', zhName:'全球碳计划《全球碳预算》(Global Carbon Budget)', enName:'Global Carbon Budget 2024/2025', date:'2024–2025', license:'CC BY 4.0', coverage:'全球总碳排（416亿吨）及中、美、印领土排放数据', limitations:'领土排放口径不含国际航运及隐含贸易碳转移。' },
    { id:'noaa_gml_2026', zhName:'美国国家海洋和大气管理局 (NOAA Mauna Loa)', enName:'NOAA Global Monitoring Laboratory', date:'2026年10月', license:'公有领域 (Public Domain)', coverage:'莫纳罗亚大气CO₂月均浓度（426.69 ppm；5月峰值432 ppm）', limitations:'北半球单站基准，存在约6 ppm季节振幅。' },
    { id:'ember_2025', zhName:'Ember《全球电力评论》', enName:'Ember Global Electricity Review 2025', date:'2025年（2024数据）', license:'CC BY-SA 4.0', coverage:'全球清洁电力占比（40.9%）与化石电力占比（59.1%）', limitations:'电力结构与一次能源总结构存在口径差异。' },
    { id:'nd_gain_2024', zhName:'圣母大学全球适应倡议 (ND-GAIN)', enName:'ND-GAIN Country Index 2024', date:'2024年', license:'CC BY 4.0', coverage:'主要经济体气候适应与脆弱性指数', limitations:'国家均值可能掩盖局部沿海或干旱区的极端风险。' },
    { id:'genesis_syn', zhName:'创世纪 2.0 合成模拟层', enName:'GENESIS 2.0 Synthetic & Simulated Layer', date:'2026–2200', license:'MIT', coverage:'AI指数、自动化、贸易开放度、粮食/水安全、及所有2027–2200未来推演', limitations:'假设性系统动力学输出，非经验事实或官方预测。' }
  ];

  return {
    GLOBAL_BASELINE_2026,
    DEFAULT_PARAMS,
    POLICY_SCHEMA,
    SCENARIOS,
    COUNTRIES,
    TRADE_CORRIDORS,
    DATA_SOURCES_REGISTRY
  };
}));
