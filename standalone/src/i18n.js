/* ============================================================================
 * GENESIS 2.0 | 创世纪 — 统一国际化语言资源与单位格式化系统 (zh-CN / en-US)
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GenesisI18n = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DICT = {
    'zh-CN': {
      appTitle: 'GENESIS 2.0 | 创世纪 · 人类文明未来推演系统',
      brandMain: '创世纪 2.0',
      brandSub: '人类文明未来推演系统',
      badgeBaseline: '2026 基准态（公开数据 + 合成指标）',
      badgeSimulated: '假设性推演（{year}年 · 非事实预测）',
      badgeUltraLong: '超长期探索（{year}年 · 高不确定性）',
      // 8 Core Modules
      navOverview: '全球总览',
      navSimulation: '文明模拟',
      navCountries: '国家档案',
      navPolicy: '政策实验室',
      navScenarios: '情景对比',
      navAnalyst: 'AI分析师',
      navReports: '数据报告',
      navSettings: '系统设置',
      // Top controls
      modeSimple: '简洁模式',
      modePro: '专业模式',
      btnFullscreen: '全屏探索',
      btnResetCam: '视角重置',
      btnTutorial: '新手引导',
      btnLangToggle: 'EN / 中文',
      // Global KPIs
      kpiPop: '全球人口',
      kpiGdp: '国内生产总值',
      kpiWarming: '全球升温幅度',
      kpiCo2Ppm: '大气二氧化碳浓度',
      kpiRenewable: '可再生能源占比',
      kpiAi: '人工智能指数',
      kpiEnergy: '能源总消费',
      kpiCo2Gt: '二氧化碳排放量',
      kpiFertility: '总和生育率',
      kpiAging: '65岁以上老龄占比',
      kpiAutomation: '自动化与生产力',
      kpiTech: '科技创新指数',
      kpiTrade: '全球贸易开放度',
      kpiUrban: '全球城市化率',
      kpiFood: '粮食安全指数',
      kpiWater: '水资源安全指数',
      kpiHealth: '医疗健康指数',
      kpiEdu: '教育发展指数',
      kpiEmployment: '就业结构转型率',
      kpiResource: '资源约束压力',
      kpiInfra: '公共基础设施',
      kpiMigration: '年度人口迁移规模',
      kpiGdpPc: '人均国内生产总值',
      vs2026: '较 2026 年',
      // Globe Layers & Lenses
      lensTitle: '地球数据热力图层',
      lensNatural: '自然卫星地表',
      lensPopulation: '人口密度热力',
      lensCarbon: '碳排放热力',
      lensGdp: '经济活动热力',
      lensRisk: '气候风险热力',
      lensTech: '科技发展热力',
      layersTitle: '三维视觉图层控制',
      layerClouds: '动态大气云层',
      layerAtmosphere: '物理启发式大气散射',
      layerCityLights: '夜间城市灯光',
      layerTradeArcs: '国际贸易流动航线',
      layerSatellites: '全球卫星轨道',
      layerParticles: '洋流与大气风场',
      layerDayNight: '动态昼夜交替',
      layerAutoRotate: '地球自动旋转',
      // Timeline
      eraBaseline: '公开基准年',
      eraNear: '近期转型期',
      eraMid: '中叶分化期',
      eraLate: '世纪末格局',
      eraUltra: '超长期探索（高不确定性）',
      btnPlay: '播放模拟',
      btnPause: '暂停模拟',
      btnRewind: '重置至2026年',
      btnStepBack: '后退一年',
      btnStepFwd: '前进一年',
      horizonLabel: '推演跨度',
      // Countries Workspace
      tabProfile: '国家档案',
      tabLeaderboard: '全球排行榜',
      tabMultiCompare: '多国对比',
      searchCountryPh: '搜索36个国家、首都或地区...',
      noMatchCountry: '未找到匹配的国家或地区。',
      secBasic: '基础信息',
      secEcon: '经济信息',
      secTech: '科技信息',
      secEnergy: '能源与环境',
      secSocial: '社会发展',
      lblCapital: '首都 / 行政中心',
      lblArea: '国土面积',
      lblPop: '人口数量',
      lblDensity: '人口密度',
      lblUrban: '城市化率',
      lblGdp: '国内生产总值',
      lblGdpPc: '人均国内生产总值',
      lblGrowth: '经济增长率',
      lblSector: '产业结构（农/工/服）',
      lblTradeVol: '进出口规模',
      lblMfg: '制造业发展水平',
      lblPartners: '主要贸易伙伴（点击飞抵）',
      lblAiIdx: '人工智能发展指标',
      lblRd: '科研投入占比',
      lblDigital: '数字化水平',
      lblTechIdx: '科技创新指标',
      lblAutoIdx: '自动化发展水平',
      lblEnergyUse: '能源消费量',
      lblEnergyMix: '能源结构（严格守恒100%）',
      lblRen: '可再生能源',
      lblNuc: '核能',
      lblFos: '化石能源',
      lblCo2: '二氧化碳排放量',
      lblClimateRisk: '气候风险指数',
      lblWaterStress: '水资源压力',
      lblMedianAge: '中位年龄',
      lblEdu: '教育水平',
      lblHealth: '医疗卫生水平',
      lblLifeExp: '预期寿命',
      lblPopGrowth: '人口增长率',
      lblMigration: '年度净迁移趋势',
      noReliableData: '暂无可靠数据',
      provObserved: '公开数据',
      provSynthetic: '合成模拟',
      provSimulated: '假设推演',
      // Policy Lab
      policyIntro: '拖动滑块实时调整文明发展关键参数，所有20项全球指标与36国轨迹将同步重新计算。',
      btnUndo: '撤销',
      btnRedo: '重做',
      btnResetPolicy: '恢复默认',
      btnSaveCustom: '保存自定义情景',
      customNamePh: '输入自定义情景名称...',
      lblSeed: '确定性随机种子',
      causalTitle: '变量因果关联与变化归因',
      sensitivityTitle: '参数敏感性分析（对2100年目标的影响）',
      // Scenarios
      scenariosTitle: '14种人类文明未来情景并行对比',
      scenariosNotice: '所有未来轨迹均由统一数学引擎基于不同参数实时推演生成，属于假设性分析而非真实预测。',
      showUncertainty: '显示不确定性误差区间',
      // AI Analyst
      analystModeBadge: '本地分析模式（基于实时模拟数据推理 · 未连接外部大模型）',
      analystPlaceholder: '输入中文或英文问题，例如：为什么人口在某一年开始下降？',
      analystSend: '分析',
      analystQuickTitle: '快捷分析问题',
      // Reports
      reportsTitle: '自动分析报告与数据导出',
      reportGlobal: '全球文明发展报告',
      reportCountry: '当前国家深度分析报告',
      reportScenarios: '多情景对比分析报告',
      reportEnergy: '全球能源转型报告',
      reportClimate: '全球气候变化模拟报告',
      btnExportCsv: '导出 CSV 表格',
      btnExportJson: '导出 JSON 数据',
      btnPrintPdf: '打印 / 导出 PDF 报告',
      // Settings
      settingsLang: '界面语言',
      settingsQuality: '三维图形画质',
      qualityHigh: '高画质（2K纹理 + 完整粒子）',
      qualityMed: '中画质（均衡性能）',
      qualityLow: '低画质（省电 / 低配设备）',
      settingsHorizon: '模拟时间跨度',
      settingsLlmTitle: '大模型接入接口配置（可扩展 · 默认本地模式）',
      settingsLlmNotice: '安全提示：请勿在静态网页或公开源码中硬编码API密钥。生产环境应通过您自托管的服务端代理转发请求。',
      settingsSnapshots: '本地存档与状态恢复',
      btnSaveSnap: '保存当前状态',
      snapNamePh: '存档名称（如：清洁能源2075）...',
      // Milestones
      milestonesTitle: '文明发展关键演化节点（模型实时识别）',
      milestonesDisclaimer: '以上节点由当前参数推演自动检测，非既定现实事件。',
      // Tutorial
      tutTitle: '欢迎进入创世纪 GENESIS 2.0',
      tutStep1: '1. 探索真实三维地球：拖拽旋转、滚轮缩放，点击任意国家信标即可飞抵并查看36国完整档案，或切换6种全球热力图层。',
      tutStep2: '2. 推演2026–2200文明演进：使用底部时间轴播放/拖动年份，在「情景对比」中同时比较14种截然不同的未来路径。',
      tutStep3: '3. 政策实验室与AI分析师：在「政策实验室」调整14项核心政策（支持撤销/重做与归因解释），并在「AI分析师」中实时追问推演原因。',
      tutClose: '开始探索地球',
      // Units
      unitBillion: '亿',
      unitTenThousand: '万',
      unitTrillionUsd: '万亿美元',
      unitUsd: '美元',
      unitMt: '百万吨',
      unitGt: '十亿吨',
      unitKm2: '平方公里',
      unitPerKm2: '人/平方公里',
      unitYears: '岁',
      unitDegC: '°C'
    },
    'en-US': {
      appTitle: 'GENESIS 2.0 — Planetary Intelligence & Civilization Simulator',
      brandMain: 'GENESIS 2.0',
      brandSub: 'Civilization Future Simulator',
      badgeBaseline: '2026 BASELINE (PUBLIC + SYNTHETIC)',
      badgeSimulated: 'HYPOTHETICAL SIMULATION ({year})',
      badgeUltraLong: 'ULTRA-LONG HORIZON ({year} · HIGH UNCERTAINTY)',
      navOverview: 'Overview',
      navSimulation: 'Simulation',
      navCountries: 'Countries',
      navPolicy: 'Policy Lab',
      navScenarios: 'Scenarios',
      navAnalyst: 'AI Analyst',
      navReports: 'Reports',
      navSettings: 'Settings',
      modeSimple: 'Simple',
      modePro: 'Pro',
      btnFullscreen: 'Fullscreen',
      btnResetCam: 'Reset View',
      btnTutorial: 'Guide',
      btnLangToggle: '中文 / EN',
      kpiPop: 'Population',
      kpiGdp: 'Global GDP',
      kpiWarming: 'Global Warming',
      kpiCo2Ppm: 'Atmospheric CO₂',
      kpiRenewable: 'Renewable Share',
      kpiAi: 'AI Capability',
      kpiEnergy: 'Primary Energy',
      kpiCo2Gt: 'CO₂ Emissions',
      kpiFertility: 'Fertility Rate',
      kpiAging: 'Age 65+ Share',
      kpiAutomation: 'Automation & TFP',
      kpiTech: 'Tech Progress',
      kpiTrade: 'Trade Openness',
      kpiUrban: 'Urbanization',
      kpiFood: 'Food Security',
      kpiWater: 'Water Security',
      kpiHealth: 'Public Health',
      kpiEdu: 'Education',
      kpiEmployment: 'Job Transition',
      kpiResource: 'Resource Stress',
      kpiInfra: 'Infrastructure',
      kpiMigration: 'Annual Migration',
      kpiGdpPc: 'GDP per Capita',
      vs2026: 'vs 2026',
      lensTitle: 'Planetary Heatmap Lens',
      lensNatural: 'Natural Satellite',
      lensPopulation: 'Population Density',
      lensCarbon: 'Carbon Emissions',
      lensGdp: 'Economic Activity',
      lensRisk: 'Climate Risk',
      lensTech: 'Tech Frontier',
      layersTitle: '3D Visual Layers',
      layerClouds: 'Dynamic Cloud Layer',
      layerAtmosphere: 'Atmospheric Scattering',
      layerCityLights: 'Night City Lights',
      layerTradeArcs: 'Global Trade Flows',
      layerSatellites: 'Satellite Orbits',
      layerParticles: 'Ocean & Jet Streams',
      layerDayNight: 'Day/Night Cycle',
      layerAutoRotate: 'Auto-Rotate Earth',
      eraBaseline: 'Observed Baseline',
      eraNear: 'Near-Term Transition',
      eraMid: 'Mid-Century Divergence',
      eraLate: 'Late-Century Regime',
      eraUltra: 'Ultra-Long Horizon',
      btnPlay: 'Play',
      btnPause: 'Pause',
      btnRewind: 'Rewind to 2026',
      btnStepBack: 'Step Back',
      btnStepFwd: 'Step Forward',
      horizonLabel: 'Horizon',
      tabProfile: 'Profile',
      tabLeaderboard: 'Leaderboard',
      tabMultiCompare: 'Compare Nations',
      searchCountryPh: 'Search 36 countries, capitals or regions...',
      noMatchCountry: 'No matching countries or regions.',
      secBasic: 'Basic Profile',
      secEcon: 'Economy',
      secTech: 'Technology & AI',
      secEnergy: 'Energy & Climate',
      secSocial: 'Society & Demographics',
      lblCapital: 'Capital / Hub',
      lblArea: 'Land Area',
      lblPop: 'Population',
      lblDensity: 'Pop Density',
      lblUrban: 'Urbanization',
      lblGdp: 'Nominal GDP',
      lblGdpPc: 'GDP per Capita',
      lblGrowth: 'GDP Growth',
      lblSector: 'Sectors (Ag/Ind/Svc)',
      lblTradeVol: 'Trade Volume',
      lblMfg: 'Manufacturing Index',
      lblPartners: 'Key Trade Partners (Click to Fly)',
      lblAiIdx: 'AI Development Index',
      lblRd: 'R&D Spend (% GDP)',
      lblDigital: 'Digitalization',
      lblTechIdx: 'Tech Innovation',
      lblAutoIdx: 'Automation Index',
      lblEnergyUse: 'Energy Demand',
      lblEnergyMix: 'Energy Mix (Conserved 100%)',
      lblRen: 'Renewable',
      lblNuc: 'Nuclear',
      lblFos: 'Fossil',
      lblCo2: 'CO₂ Emissions',
      lblClimateRisk: 'Climate Risk',
      lblWaterStress: 'Water Stress',
      lblMedianAge: 'Median Age',
      lblEdu: 'Education Level',
      lblHealth: 'Healthcare Index',
      lblLifeExp: 'Life Expectancy',
      lblPopGrowth: 'Pop Growth Rate',
      lblMigration: 'Migration Trend',
      noReliableData: 'No reliable data',
      provObserved: 'Observed',
      provSynthetic: 'Synthetic',
      provSimulated: 'Simulated',
      policyIntro: 'Adjust key systemic drivers below. All 20 planetary indicators and 36 national trajectories recompute deterministically.',
      btnUndo: 'Undo',
      btnRedo: 'Redo',
      btnResetPolicy: 'Reset Default',
      btnSaveCustom: 'Save Custom Scenario',
      customNamePh: 'Custom scenario name...',
      lblSeed: 'Deterministic PRNG Seed',
      causalTitle: 'Causal Network & Change Attribution',
      sensitivityTitle: 'Sensitivity Analysis (Impact on 2100 Target)',
      scenariosTitle: '14 Future Scenarios Comparison',
      scenariosNotice: 'All trajectories are generated dynamically by the mathematical engine as hypothetical explorations, not forecasts.',
      showUncertainty: 'Show Uncertainty Envelope',
      analystModeBadge: 'Local Analysis Mode (Live Simulation Data · No External LLM Connected)',
      analystPlaceholder: 'Ask in Chinese or English, e.g. Why does population peak and decline?',
      analystSend: 'Analyze',
      analystQuickTitle: 'Suggested Questions',
      reportsTitle: 'Automated Analytical Reports & Export',
      reportGlobal: 'Global Civilization Report',
      reportCountry: 'Selected Country Report',
      reportScenarios: 'Multi-Scenario Comparison Report',
      reportEnergy: 'Energy Transition Report',
      reportClimate: 'Climate Change Simulation Report',
      btnExportCsv: 'Export CSV',
      btnExportJson: 'Export JSON',
      btnPrintPdf: 'Print / Save PDF',
      settingsLang: 'Interface Language',
      settingsQuality: '3D Graphics Quality',
      qualityHigh: 'High (2K Textures + Full Particles)',
      qualityMed: 'Medium (Balanced)',
      qualityLow: 'Low (Battery / Low-End GPU)',
      settingsHorizon: 'Simulation Horizon',
      settingsLlmTitle: 'LLM Provider Interface (Extensible · Local by Default)',
      settingsLlmNotice: 'Security Notice: Never hardcode API keys in static HTML. Use a self-hosted backend proxy for production LLM calls.',
      settingsSnapshots: 'Local Snapshots & State Recovery',
      btnSaveSnap: 'Save Snapshot',
      snapNamePh: 'Snapshot label...',
      milestonesTitle: 'Detected Civilization Milestones',
      milestonesDisclaimer: 'Automatically detected from current model run; not factual predictions.',
      tutTitle: 'Welcome to GENESIS 2.0',
      tutStep1: '1. Explore 3D Earth: Drag to orbit, scroll to zoom, click any of 36 nation beacons to fly in, or toggle 6 planetary heatmap lenses.',
      tutStep2: '2. Simulate 2026–2200: Scrub or play the timeline and compare 14 distinct futures with uncertainty envelopes.',
      tutStep3: '3. Policy Lab & AI Analyst: Tune 14 policy levers with Undo/Redo and causal attribution, then query the AI Analyst on live results.',
      tutClose: 'Enter GENESIS',
      unitBillion: 'B',
      unitTenThousand: '10k',
      unitTrillionUsd: 'T USD',
      unitUsd: 'USD',
      unitMt: 'Mt',
      unitGt: 'Gt',
      unitKm2: 'km²',
      unitPerKm2: '/km²',
      unitYears: 'yrs',
      unitDegC: '°C'
    }
  };

  let currentLang = 'zh-CN';

  function setLang(lang) {
    currentLang = (lang === 'en-US') ? 'en-US' : 'zh-CN';
    return currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function t(key, vars) {
    const pack = DICT[currentLang] || DICT['zh-CN'];
    let str = (pack[key] !== undefined) ? pack[key] : (DICT['en-US'][key] || key);
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return str;
  }

  // Chinese-aware number formatters (strict mathematical conversion!)
  // popB: billions (1B = 10亿)
  function fmtGlobalPop(popB, lang) {
    const l = lang || currentLang;
    if (!Number.isFinite(popB)) return t('noReliableData');
    if (l === 'zh-CN') return (popB * 10).toFixed(2) + '亿';
    return popB.toFixed(2) + 'B';
  }

  // popM: millions (100M = 1亿, 1M = 100万)
  function fmtCountryPop(popM, lang) {
    const l = lang || currentLang;
    if (!Number.isFinite(popM)) return t('noReliableData');
    if (l === 'zh-CN') {
      if (popM >= 100) return (popM / 100).toFixed(2) + '亿';
      return Math.round(popM * 100).toLocaleString('zh-CN') + '万';
    }
    if (popM >= 1000) return (popM / 1000).toFixed(2) + 'B';
    return popM.toFixed(1) + 'M';
  }

  // gdpT: Trillions USD (1T = 1万亿美元)
  function fmtGdp(gdpT, lang) {
    const l = lang || currentLang;
    if (!Number.isFinite(gdpT)) return t('noReliableData');
    if (l === 'zh-CN') {
      if (gdpT >= 1) return gdpT.toFixed(2) + '万亿美元';
      return Math.round(gdpT * 10000).toLocaleString('zh-CN') + '亿美元';
    }
    if (gdpT >= 1) return '$' + gdpT.toFixed(2) + 'T';
    return '$' + Math.round(gdpT * 1000) + 'B';
  }

  // gdpPc: USD per capita
  function fmtGdpPc(usd, lang) {
    const l = lang || currentLang;
    if (!Number.isFinite(usd)) return t('noReliableData');
    if (l === 'zh-CN') {
      if (usd >= 10000) return (usd / 10000).toFixed(2) + '万美元';
      return Math.round(usd).toLocaleString('zh-CN') + '美元';
    }
    return '$' + Math.round(usd).toLocaleString('en-US');
  }

  // co2Mt: Million tonnes
  function fmtCo2Mt(mt, lang) {
    const l = lang || currentLang;
    if (!Number.isFinite(mt)) return t('noReliableData');
    if (l === 'zh-CN') {
      if (mt >= 100) return (mt / 100).toFixed(2) + '亿吨';
      return Math.round(mt) + '百万吨';
    }
    return Math.round(mt).toLocaleString('en-US') + ' Mt';
  }

  function fmtArea(km2, lang) {
    const l = lang || currentLang;
    if (!Number.isFinite(km2)) return t('noReliableData');
    if (l === 'zh-CN') {
      if (km2 >= 10000) return (km2 / 10000).toFixed(1) + '万 km²';
      return Math.round(km2).toLocaleString('zh-CN') + ' km²';
    }
    return Math.round(km2).toLocaleString('en-US') + ' km²';
  }

  return {
    DICT,
    setLang,
    getLang,
    t,
    fmtGlobalPop,
    fmtCountryPop,
    fmtGdp,
    fmtGdpPc,
    fmtCo2Mt,
    fmtArea
  };
}));
