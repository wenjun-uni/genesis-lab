export interface VariableSpec {
  key: string;
  nameZh: string;
  nameEn: string;
  mathSymbol: string;
  dataType: string;
  unit: string;
  initialSource: string;
  validRange: string;
  updateFormulaZh: string;
  updateFormulaEn: string;
  referenceBasis: string;
  limitationsZh: string;
  limitationsEn: string;
}

export const MODEL_VARIABLE_SPECS: VariableSpec[] = [
  {
    key: 'population',
    nameZh: '国家/全球总人口',
    nameEn: 'Total Population',
    mathSymbol: 'P_{c,t} = P^{(0-14)}_{c,t} + P^{(15-64)}_{c,t} + P^{(65+)}_{c,t}',
    dataType: 'float64 (>= 0)',
    unit: 'persons (人)',
    initialSource: 'World Bank SP.POP.TOTL & age shares (2023/2024)',
    validRange: '[0, +∞)',
    updateFormulaZh: '三年龄队列 (0-14, 15-64, 65+) 年龄转移模型：出生数由育龄女性代理群体与动态总和生育率决定，死亡率由医疗与气候风险调整后的预期寿命决定，跨国净迁移保持全球零和守恒。',
    updateFormulaEn: 'Three-cohort (0-14, 15-64, 65+) demographic transition: births from fertile cohort & dynamic TFR, cohort mortality from life expectancy, and zero-sum cross-border migration.',
    referenceBasis: 'UN World Population Prospects 2024 cohort structure',
    limitationsZh: '采用三组大队列而非单岁龄队列，无法捕捉特定5岁龄人口波峰（如婴儿潮回声波）的精细震荡。',
    limitationsEn: 'Uses 3 broad age brackets rather than single-year Lexis cohorts, smoothing out sharp 5-year baby-boom echo waves.',
  },
  {
    key: 'gdpRealUsd',
    nameZh: '实际国内生产总值',
    nameEn: 'Real GDP (Constant 2015 USD)',
    mathSymbol: 'Y_{c,t} = A_{c,t} \\cdot K_{c,t}^{\\alpha} \\cdot (H_{c,t} L_{c,t})^{1-\\alpha} \\cdot (1 - D_{clim}(T_t))',
    dataType: 'float64 (>= 0)',
    unit: 'Constant 2015 USD',
    initialSource: 'World Bank NY.GDP.MKTP.KD',
    validRange: '[0, +∞)',
    updateFormulaZh: '基于扩展索洛-罗默生产函数：资本存量按投资率与折旧率积累，全要素生产率受研发/AI采用率/贸易开放度/技术溢出驱动，并乘以气候损害函数与资源约束因子。',
    updateFormulaEn: 'Augmented Solow-Romer production function with capital accumulation, TFP driven by AI/R&D/trade/diffusion, adjusted by climate damage and energy cost drag.',
    referenceBasis: 'Solow (1956), Romer (1990), Nordhaus DICE-style damage factor',
    limitationsZh: '使用统一基准年不变价USD，未内生模拟短期货币金融危机、汇率波动或资产泡沫。',
    limitationsEn: 'Measured in constant 2015 USD; excludes short-term monetary cycles, exchange-rate swings, and financial crises.',
  },
  {
    key: 'energyMix',
    nameZh: '一次能源结构占比',
    nameEn: 'Primary Energy Mix Shares',
    mathSymbol: '\\sum_{k \\in \\{F,N,H,R\\}} s_{c,k,t} = 100\\%,\\; s_{c,k,t} \\ge 0',
    dataType: 'EnergyMix (4 floats)',
    unit: '% (total = 100%)',
    initialSource: 'World Bank electricity/renewable baseline proxies',
    validRange: '[0, 100] per source, exact sum = 100',
    updateFormulaZh: '清洁能源投资、碳税与核能政策推动非化石装机份额Logistic演进，随后执行严格比例归一化确保四类能源之和恒为100%。',
    updateFormulaEn: 'Clean investment, carbon price, and nuclear policy drive logistic transition from fossil to non-fossil sources, strictly normalized proportionally to sum to 100%.',
    referenceBasis: 'IEA Net Zero / World Energy Outlook structural transition curves',
    limitationsZh: '部分国家最新一次能源细分缺失时由电力结构与终端可再生占比代理估算，已在界面明确标注为模型基线估算。',
    limitationsEn: 'Where primary energy split is missing in WDI, initialized via electricity mix & final renewable proxies and labeled as Model Estimate.',
  },
  {
    key: 'tempAnomalyC',
    nameZh: '全球平均地表温升',
    nameEn: 'Global Mean Surface Warming',
    mathSymbol: '\\Delta T_t = \\Delta T_{2024} + \\text{TCRE} \\cdot \\sum_{\\tau=2025}^{t} E_\\tau',
    dataType: 'float64',
    unit: '°C above 1850-1900',
    initialSource: 'IPCC AR6 / WMO 2024 baseline (~1.28°C above 1850-1900)',
    validRange: '[0.8, 6.5] °C',
    updateFormulaZh: '基于IPCC AR6瞬态气候响应对累计排放(TCRE ≈ 0.45°C / 1000 GtCO2，含非CO2辐射强迫协同系数与不确定性带宽±25%)估算教学级气候温升。',
    updateFormulaEn: 'Based on IPCC AR6 Transient Climate Response to Cumulative Emissions (TCRE ~0.45°C per 1000 GtCO2 with non-CO2 forcing scalar and ±25% uncertainty band).',
    referenceBasis: 'IPCC AR6 WG1 SPM (TCRE central estimate 1.65°C per 1000 GtC = 0.45°C per 1000 GtCO2)',
    limitationsZh: '教学与探索级简化能量/碳循环响应模型，不可替代GCM地球系统模型或IAM专业气候预测。',
    limitationsEn: 'Educational/exploratory reduced-complexity TCRE model; cannot replace full ESMs or professional IAM climate projections.',
  },
  {
    key: 'aiAdoptionPct',
    nameZh: '人工智能采用率 (实验指标)',
    nameEn: 'AI Adoption Rate (Experimental Index)',
    mathSymbol: 'AI_{c,t} \\in [0, 100]',
    dataType: 'float64',
    unit: 'Index (0-100, Experimental)',
    initialSource: 'Composite proxy from R&D % GDP, Internet %, & GDP/capita (Model Index)',
    validRange: '[0, 100]',
    updateFormulaZh: '受AI研发强度、数字教育、技术扩散速度、全球科技合作及本国研发与算力电力承载力共同驱动的S型扩散曲线。',
    updateFormulaEn: 'Logistic S-curve diffusion driven by AI R&D intensity, digital EdTech, spillover speed, global tech cooperation, and domestic absorptive capacity.',
    referenceBasis: 'GENESIS Experimental Technology Diffusion Specification v1.0',
    limitationsZh: '属于明确标注的实验性模型指标，非任何外部商业机构的真实世界官方排名。',
    limitationsEn: 'Explicitly labeled Experimental Model Metric; not an official real-world ranking.',
  },
];
