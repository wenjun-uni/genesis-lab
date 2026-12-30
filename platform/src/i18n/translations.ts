import { Language, ModuleId, GlobeLayerId, DataClassification } from '../types/genesis';

export const MODULE_LIST: { id: ModuleId; num: string; zh: string; en: string }[] = [
  { id: 'overview', num: '01', zh: '全球总览', en: 'Global Overview' },
  { id: 'globe', num: '02', zh: '数字地球', en: 'Digital Earth' },
  { id: 'countries', num: '03', zh: '国家与地区档案', en: 'Country Profiles' },
  { id: 'economy', num: '04', zh: '全球经济', en: 'Global Economy' },
  { id: 'demographics', num: '05', zh: '人口与社会', en: 'Demographics & Society' },
  { id: 'energy', num: '06', zh: '能源与资源', en: 'Energy & Resources' },
  { id: 'climate', num: '07', zh: '气候与环境', en: 'Climate & Environment' },
  { id: 'ai_tech', num: '08', zh: '人工智能与科技', en: 'AI & Technology' },
  { id: 'trade', num: '09', zh: '全球贸易', en: 'Global Trade' },
  { id: 'simulation', num: '10', zh: '文明未来模拟', en: 'Future Simulation' },
  { id: 'policy_lab', num: '11', zh: '政策实验室', en: 'Policy Laboratory' },
  { id: 'scenarios', num: '12', zh: '未来情景对比', en: 'Scenario Comparison' },
  { id: 'ai_analyst', num: '13', zh: 'AI文明分析师', en: 'GENESIS Intelligence' },
  { id: 'reports', num: '14', zh: '数据报告中心', en: 'Report Center' },
  { id: 'settings', num: '15', zh: '系统设置', en: 'System Settings' },
];

export const GLOBE_LAYERS: {
  id: GlobeLayerId;
  zh: string;
  en: string;
  unitZh: string;
  unitEn: string;
  resolution: 'country' | 'natural';
  palette: string[];
  domain: [number, number];
}[] = [
  { id: 'natural', zh: '真实地球地表', en: 'Natural Earth Surface', unitZh: '物理地形/夜间灯光', unitEn: 'Physical & Nightlights', resolution: 'natural', palette: ['#0a2540', '#2b5876', '#4e7942', '#d4c29a'], domain: [0, 1] },
  { id: 'borders', zh: '国家与地区边界', en: 'Country & Region Borders', unitZh: '主权边界矢量', unitEn: 'Sovereign Vectors', resolution: 'country', palette: ['#112233', '#38bdf8'], domain: [0, 1] },
  { id: 'population_density', zh: '全球人口密度', en: 'Population Density', unitZh: '人/平方公里', unitEn: 'people/km²', resolution: 'country', palette: ['#0f172a', '#1e3a8a', '#0284c7', '#f59e0b', '#ef4444'], domain: [0, 500] },
  { id: 'gdp_total', zh: '全球GDP分布', en: 'Total GDP Distribution', unitZh: '亿美元 (2015不变价)', unitEn: '100M USD (2015 const)', resolution: 'country', palette: ['#0f172a', '#134e4a', '#0d9488', '#34d399', '#fde047'], domain: [0, 25000] },
  { id: 'gdp_per_capita', zh: '人均GDP分布', en: 'GDP per Capita', unitZh: '美元/人', unitEn: 'USD/person', resolution: 'country', palette: ['#1e1b4b', '#4338ca', '#3b82f6', '#22d3ee', '#fef08a'], domain: [1000, 80000] },
  { id: 'urbanization', zh: '全球城市化', en: 'Urbanization Rate', unitZh: '%', unitEn: '%', resolution: 'country', palette: ['#18181b', '#52525b', '#a855f7', '#ec4899', '#fde047'], domain: [15, 95] },
  { id: 'energy_consumption', zh: '全球能源消费', en: 'Energy Consumption', unitZh: '人均千克油当量', unitEn: 'kgoe/capita', resolution: 'country', palette: ['#0f172a', '#7c2d12', '#ea580c', '#fb923c', '#fef08a'], domain: [200, 8000] },
  { id: 'renewable_share', zh: '可再生能源发展', en: 'Renewable Energy Share', unitZh: '%', unitEn: '%', resolution: 'country', palette: ['#1e293b', '#065f46', '#10b981', '#6ee7b7', '#ecfdf5'], domain: [0, 90] },
  { id: 'co2_emissions', zh: '二氧化碳排放', en: 'CO₂ Emissions', unitZh: '百万吨 CO₂e', unitEn: 'Mt CO₂e', resolution: 'country', palette: ['#0f172a', '#7f1d1d', '#dc2626', '#f97316', '#fde047'], domain: [0, 2500] },
  { id: 'climate_risk', zh: '全球气候风险 (模型)', en: 'Climate Risk (Model)', unitZh: '风险指数 (0-100)', unitEn: 'Risk Index (0-100)', resolution: 'country', palette: ['#064e3b', '#ca8a04', '#ea580c', '#dc2626', '#7f1d1d'], domain: [10, 85] },
  { id: 'water_stress', zh: '水资源压力 (模型)', en: 'Water Stress (Model)', unitZh: '压力指数 (0-100)', unitEn: 'Stress Index (0-100)', resolution: 'country', palette: ['#0c4a6e', '#0284c7', '#eab308', '#dc2626'], domain: [5, 90] },
  { id: 'tech_rd', zh: '全球科技发展 (研发)', en: 'R&D Intensity', unitZh: '占GDP %', unitEn: '% of GDP', resolution: 'country', palette: ['#0f172a', '#1e3a8a', '#6366f1', '#38bdf8', '#e0f2fe'], domain: [0, 4.5] },
  { id: 'ai_index', zh: '人工智能发展 (实验)', en: 'AI Development (Exp.)', unitZh: '实验指数 (0-100)', unitEn: 'Exp. Index (0-100)', resolution: 'country', palette: ['#09090b', '#312e81', '#7c3aed', '#06b6d4', '#a5f3fc'], domain: [0, 90] },
  { id: 'trade_openness', zh: '全球国际贸易', en: 'International Trade', unitZh: '贸易占GDP %', unitEn: 'Trade % of GDP', resolution: 'country', palette: ['#0f172a', '#0f766e', '#14b8a6', '#5eead4', '#fef9c3'], domain: [20, 180] },
  { id: 'migration_pressure', zh: '全球人口迁移 (模型)', en: 'Net Migration (Model)', unitZh: '千人/年', unitEn: 'k people/yr', resolution: 'country', palette: ['#991b1b', '#f87171', '#334155', '#38bdf8', '#0284c7'], domain: [-500, 500] },
  { id: 'education', zh: '全球教育水平', en: 'Education Expenditure/Index', unitZh: '指数 / %', unitEn: 'Index / %', resolution: 'country', palette: ['#1e1b4b', '#3730a3', '#0ea5e9', '#34d399'], domain: [20, 95] },
  { id: 'healthcare', zh: '全球医疗水平 (寿命)', en: 'Healthcare (Life Exp.)', unitZh: '岁', unitEn: 'Years', resolution: 'country', palette: ['#450a0a', '#b45309', '#0d9488', '#38bdf8'], domain: [55, 85] },
  { id: 'infrastructure', zh: '全球基础设施 (互联)', en: 'Digital & Infra Reach', unitZh: '互联网普及率 %', unitEn: 'Internet %', resolution: 'country', palette: ['#0f172a', '#475569', '#0284c7', '#22d3ee', '#f0f9ff'], domain: [10, 98] },
];

export function formatNumber(value: number | null | undefined, lang: Language, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return lang === 'zh' ? '暂无可靠数据' : 'No reliable data';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (lang === 'zh') {
    if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(decimals)}万亿`;
    if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(decimals)}亿`;
    if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(decimals)}万`;
    return `${sign}${abs.toLocaleString('zh-CN', { maximumFractionDigits: decimals })}`;
  }
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(decimals)}T`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(decimals)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(decimals)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(decimals)}K`;
  return `${sign}${abs.toLocaleString('en-US', { maximumFractionDigits: decimals })}`;
}

export function formatCurrency(value: number | null | undefined, lang: Language, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return lang === 'zh' ? '暂无可靠数据' : 'No reliable data';
  }
  return `$${formatNumber(value, lang, decimals)}`;
}

export function formatPercent(value: number | null | undefined, lang: Language, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return lang === 'zh' ? '暂无可靠数据' : 'No reliable data';
  }
  return `${value.toFixed(decimals)}%`;
}

export function getClassificationBadge(cls: DataClassification, lang: Language): { label: string; color: string } {
  switch (cls) {
    case 'historical_verified':
      return { label: lang === 'zh' ? '历史统计数据' : 'Historical Statistics', color: 'badge-historical' };
    case 'current_statistical':
      return { label: lang === 'zh' ? '近期公开统计' : 'Recent Statistics', color: 'badge-statistical' };
    case 'model_estimate':
      return { label: lang === 'zh' ? '模型基线估算' : 'Model Estimate', color: 'badge-estimate' };
    case 'future_simulation':
      return { label: lang === 'zh' ? '假设性模拟 (非事实预测)' : 'Hypothetical Simulation (Not Fact)', color: 'badge-simulation' };
  }
}

export const UI_TEXT = {
  zh: {
    brandTitle: 'GENESIS',
    brandSubtitle: '创世纪',
    tagline: '重新认识我们的世界，探索人类文明的未来。',
    skipIntro: '跳过启动动画',
    enterConsole: '进入控制台',
    simYear: '模拟年份',
    scenarioLabel: '当前情景',
    dataUpdated: '数据基准',
    searchPlaceholder: '搜索国家、地区、城市或指标 (⌘K)...',
    themeDark: '深空暗色',
    themeLight: '科学浅色',
    fullscreen: '全屏模式',
    helpCenter: '帮助中心',
    noData: '暂无可靠数据',
    experimentalIndex: '实验性模型指标',
    simulatedEventTag: '模拟事件，非事实预测',
    historicalEventTag: '可验证历史事件',
    localAnalysisMode: '本地数据分析模式（未连接外部付费API）',
    uncertaintyDisclaimer: '所有未来模拟结果均取决于模型假设与参数设定，不构成对现实未来的确定性预测。',
    explorationWarning: '2100年后进入超长期探索模式，参数不确定性显著放大。',
    play: '播放',
    pause: '暂停',
    stepBack: '回退一年',
    stepForward: '推演一年',
    resetSim: '重置模拟',
    speed: '倍速',
    mode3D: '三维地球',
    mode2D: '二维地图',
    autoRotate: '自动自转',
    resetCamera: '重置视角',
    dataLayer: '数据图层',
    opacity: '图层透明度',
    countryResolutionNote: '当前图层基于国家级统计/模型数据着色，不伪造城市级精细热力分布。',
    globalPopulation: '世界人口',
    globalGdp: '全球实际GDP',
    tempAnomaly: '全球平均升温',
    energyDemand: '全球能源需求',
    co2Emissions: '二氧化碳排放',
    renewableShare: '非化石/可再生占比',
    urbanization: '全球城市化率',
    aiIndex: 'AI发展实验指数',
    rightPanelTitle: '动态分析与国家透视',
    selectCountryHint: '点击地球上的任意国家或通过顶部搜索栏选择国家，查看详细档案与推演轨迹。',
  },
  en: {
    brandTitle: 'GENESIS',
    brandSubtitle: 'Global Civilization System',
    tagline: 'Reimagine our world. Explore the trajectories of human civilization.',
    skipIntro: 'Skip Intro',
    enterConsole: 'Enter Console',
    simYear: 'Year',
    scenarioLabel: 'Scenario',
    dataUpdated: 'Data Baseline',
    searchPlaceholder: 'Search country, capital, or metric (⌘K)...',
    themeDark: 'Deep Space',
    themeLight: 'Scientific Light',
    fullscreen: 'Fullscreen',
    helpCenter: 'Help Center',
    noData: 'No reliable data',
    experimentalIndex: 'Experimental Model Metric',
    simulatedEventTag: 'Simulated Event — Not a Factual Forecast',
    historicalEventTag: 'Verified Historical Event',
    localAnalysisMode: 'Local Analytical Mode (No external paid API active)',
    uncertaintyDisclaimer: 'All future outputs represent conditional model simulations under explicit assumptions, not factual predictions.',
    explorationWarning: 'Post-2100 extended horizon: epistemic and parametric uncertainty expands substantially.',
    play: 'Play',
    pause: 'Pause',
    stepBack: 'Step Back',
    stepForward: 'Step Forward',
    resetSim: 'Reset',
    speed: 'Speed',
    mode3D: '3D Globe',
    mode2D: '2D Map',
    autoRotate: 'Auto-Rotate',
    resetCamera: 'Reset View',
    dataLayer: 'Data Layer',
    opacity: 'Layer Opacity',
    countryResolutionNote: 'Country-level coloring reflects national statistical/model resolution without fabricating sub-national heatmaps.',
    globalPopulation: 'World Population',
    globalGdp: 'Global Real GDP',
    tempAnomaly: 'Global Warming',
    energyDemand: 'Primary Energy',
    co2Emissions: 'CO₂ Emissions',
    renewableShare: 'Clean/Renewable Share',
    urbanization: 'Urbanization Rate',
    aiIndex: 'AI Exp. Index',
    rightPanelTitle: 'Dynamic Analytical Inspector',
    selectCountryHint: 'Click any country on the 3D globe/2D map or use global search to inspect national trajectories.',
  },
} as const;
