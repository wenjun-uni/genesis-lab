import React, { useMemo, useState } from 'react';
import { Redo2, RotateCcw, Save, Trash2, Undo2 } from 'lucide-react';
import {
  Language,
  PolicyParameters,
  SavedExperiment,
  SimulationResult,
  ThemeMode,
} from '../../types/genesis';
import { COUNTRIES } from '../../services/dataService';
import { PRESET_SCENARIOS } from '../../engine/scenarios';
import { MODEL_VARIABLE_SPECS } from '../../engine/variableDocs';
import { runMonteCarloSimulation, runSensitivityAnalysis, runSimulation } from '../../engine/simulationEngine';
import { formatCurrency, formatNumber } from '../../i18n/translations';
import { EChartBox } from '../Charts/EChartBox';

interface SimulationAndPolicyViewsProps {
  mode: 'simulation' | 'policy_lab' | 'scenarios';
  language: Language;
  theme: ThemeMode;
  scenarioId: string;
  seed: number;
  stochasticMode: boolean;
  extendedHorizon: boolean;
  parameters: PolicyParameters;
  canUndo: boolean;
  canRedo: boolean;
  simulationResult: SimulationResult;
  comparedScenarioIds: string[];
  experiments: SavedExperiment[];
  onUpdateParameter: <K extends keyof PolicyParameters>(k: K, v: PolicyParameters[K]) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetParams: () => void;
  onSetSeed: (seed: number) => void;
  onSetStochastic: (v: boolean) => void;
  onSelectScenario: (id: string) => void;
  onToggleCompareScenario: (id: string) => void;
  onSaveExperiment: (name: string) => Promise<void>;
  onLoadExperiment: (exp: SavedExperiment) => void;
  onDeleteExperiment: (id: string) => Promise<void>;
}

const SLIDER_GROUPS: {
  titleZh: string;
  titleEn: string;
  items: { key: keyof PolicyParameters; zh: string; en: string; min: number; max: number; step: number; suffix?: string }[];
}[] = [
  {
    titleZh: '经济政策杠杆',
    titleEn: 'Economic Policy Levers',
    items: [
      { key: 'capitalInvestmentRate', zh: '资本投资率', en: 'Capital Investment Rate', min: 0.12, max: 0.45, step: 0.01 },
      { key: 'infrastructureInvestment', zh: '基础设施投入', en: 'Infrastructure Investment', min: 0, max: 1, step: 0.02 },
      { key: 'tradeOpenness', zh: '国际贸易开放度', en: 'Trade Openness', min: 0, max: 1, step: 0.02 },
      { key: 'industrialEfficiency', zh: '工业与生产率系数', en: 'Industrial Efficiency', min: 0.5, max: 1.5, step: 0.02 },
    ],
  },
  {
    titleZh: '人工智能与科技政策',
    titleEn: 'AI & Technology Policy',
    items: [
      { key: 'aiRdIntensity', zh: 'AI研发投入强度', en: 'AI R&D Intensity', min: 0, max: 1, step: 0.02 },
      { key: 'automationAdoption', zh: '自动化普及目标', en: 'Automation Adoption', min: 0, max: 1, step: 0.02 },
      { key: 'techDiffusionSpeed', zh: '跨国技术扩散速率', en: 'Tech Diffusion Speed', min: 0.2, max: 1.5, step: 0.05 },
      { key: 'digitalEdTechInvestment', zh: '数字技能与再培训', en: 'Digital EdTech & Reskilling', min: 0, max: 1, step: 0.02 },
    ],
  },
  {
    titleZh: '人口与社会政策',
    titleEn: 'Demographics & Human Capital',
    items: [
      { key: 'fertilitySupport', zh: '生育与家庭支持', en: 'Fertility & Family Support', min: 0, max: 1, step: 0.02 },
      { key: 'migrationOpenness', zh: '跨国人口迁移开放度', en: 'Migration Openness', min: 0, max: 1, step: 0.02 },
      { key: 'educationInvestment', zh: '教育投入强度', en: 'Education Investment', min: 0, max: 1, step: 0.02 },
      { key: 'healthcareInvestment', zh: '医疗健康投入', en: 'Healthcare Investment', min: 0, max: 1, step: 0.02 },
      { key: 'laborParticipationPolicy', zh: '劳动参与率激励', en: 'Labor Participation Policy', min: 0, max: 1, step: 0.02 },
    ],
  },
  {
    titleZh: '能源与资源政策',
    titleEn: 'Energy & Resource Policy',
    items: [
      { key: 'cleanEnergyInvestment', zh: '清洁能源投资', en: 'Clean Energy Investment', min: 0, max: 1, step: 0.02 },
      { key: 'fossilReliancePolicy', zh: '化石能源依赖度', en: 'Fossil Reliance', min: 0, max: 1, step: 0.02 },
      { key: 'nuclearExpansion', zh: '核能扩展强度', en: 'Nuclear Expansion', min: 0, max: 1, step: 0.02 },
      { key: 'energyEfficiencyGain', zh: '能效提升速率', en: 'Energy Efficiency Gain', min: 0, max: 1, step: 0.02 },
      { key: 'storageDeployment', zh: '储能与电网部署', en: 'Grid & Storage Scaling', min: 0, max: 1, step: 0.02 },
      { key: 'carbonTaxUsdPerTon', zh: '碳税 ($/吨CO₂)', en: 'Carbon Tax ($/tCO₂)', min: 0, max: 300, step: 5, suffix: '$' },
    ],
  },
  {
    titleZh: '气候治理与国际合作',
    titleEn: 'Climate & Global Cooperation',
    items: [
      { key: 'emissionsAbatement', zh: '工业减排力度', en: 'Industrial Abatement', min: 0, max: 1, step: 0.02 },
      { key: 'climateAdaptationFunding', zh: '气候适应投入', en: 'Climate Adaptation Funding', min: 0, max: 1, step: 0.02 },
      { key: 'carbonCaptureScale', zh: '碳捕获(CCUS/DAC)', en: 'Carbon Capture Scale', min: 0, max: 1, step: 0.02 },
      { key: 'resourceCircularity', zh: '资源与水循环利用', en: 'Resource Circularity', min: 0, max: 1, step: 0.02 },
      { key: 'globalTechCooperation', zh: '全球科技开放合作', en: 'Global Tech Cooperation', min: 0, max: 1, step: 0.02 },
      { key: 'climateCooperation', zh: '全球气候多边合作', en: 'Global Climate Cooperation', min: 0, max: 1, step: 0.02 },
    ],
  },
];

export const SimulationAndPolicyViews: React.FC<SimulationAndPolicyViewsProps> = ({
  mode,
  language,
  theme,
  scenarioId,
  seed,
  stochasticMode,
  extendedHorizon,
  parameters,
  canUndo,
  canRedo,
  simulationResult,
  comparedScenarioIds,
  experiments,
  onUpdateParameter,
  onUndo,
  onRedo,
  onResetParams,
  onSetSeed,
  onSetStochastic,
  onSelectScenario,
  onToggleCompareScenario,
  onSaveExperiment,
  onLoadExperiment,
  onDeleteExperiment,
}) => {
  const [expName, setExpName] = useState('');
  const [mcSummary, setMcSummary] = useState<ReturnType<typeof runMonteCarloSimulation> | null>(null);
  const [sensitivityRows, setSensitivityRows] = useState<ReturnType<typeof runSensitivityAnalysis> | null>(null);

  const scenarioComparisons = useMemo(() => {
    if (mode !== 'scenarios') return [];
    return comparedScenarioIds
      .map((id) => {
        const def = PRESET_SCENARIOS.find((s) => s.id === id);
        if (!def) return null;
        const res = runSimulation({
          countries: COUNTRIES,
          scenarioId: def.id,
          parameters: def.id === 'custom' ? parameters : def.parameters,
          seed,
          endYear: extendedHorizon ? 2200 : 2100,
        });
        return { def, res };
      })
      .filter(Boolean) as { def: (typeof PRESET_SCENARIOS)[number]; res: SimulationResult }[];
  }, [mode, comparedScenarioIds, parameters, seed, extendedHorizon]);

  const compareGdpOption = useMemo(() => {
    if (scenarioComparisons.length === 0) return {};
    const yrs = scenarioComparisons[0].res.yearlyStates.filter((s) => s.year % 5 === 0).map((s) => String(s.year));
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 52, right: 20, top: 36, bottom: 26 },
      xAxis: { type: 'category', data: yrs },
      yAxis: { type: 'value', name: language === 'zh' ? '万亿美元' : 'T USD' },
      series: scenarioComparisons.map(({ def, res }) => ({
        name: language === 'zh' ? def.nameZh : def.nameEn,
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: res.yearlyStates.filter((s) => s.year % 5 === 0).map((s) => Number((s.globalGdpRealUsd / 1e12).toFixed(1))),
      })),
    };
  }, [scenarioComparisons, language]);

  const compareTempOption = useMemo(() => {
    if (scenarioComparisons.length === 0) return {};
    const yrs = scenarioComparisons[0].res.yearlyStates.filter((s) => s.year % 5 === 0).map((s) => String(s.year));
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 52, right: 20, top: 36, bottom: 26 },
      xAxis: { type: 'category', data: yrs },
      yAxis: { type: 'value', name: '°C' },
      series: scenarioComparisons.map(({ def, res }) => ({
        name: language === 'zh' ? def.nameZh : def.nameEn,
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: res.yearlyStates.filter((s) => s.year % 5 === 0).map((s) => Number(s.tempAnomalyC.toFixed(2))),
      })),
    };
  }, [scenarioComparisons, language]);

  const mcChartOption = useMemo(() => {
    if (!mcSummary) return {};
    const stepIdx = mcSummary.years.map((y, i) => ({ y, i })).filter((x) => x.y % 5 === 0);
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 50, right: 24, top: 34, bottom: 26 },
      xAxis: { type: 'category', data: stepIdx.map((x) => String(x.y)) },
      yAxis: { type: 'value', name: '°C' },
      series: [
        { name: 'P90', type: 'line', showSymbol: false, lineStyle: { type: 'dashed' }, data: stepIdx.map((x) => Number(mcSummary.tempP90[x.i].toFixed(2))) },
        { name: 'P50', type: 'line', showSymbol: false, lineStyle: { width: 3 }, data: stepIdx.map((x) => Number(mcSummary.tempP50[x.i].toFixed(2))) },
        { name: 'P10', type: 'line', showSymbol: false, lineStyle: { type: 'dashed' }, data: stepIdx.map((x) => Number(mcSummary.tempP10[x.i].toFixed(2))) },
      ],
    };
  }, [mcSummary]);

  return (
    <div className="module-scroll-view">
      {mode === 'simulation' && (
        <>
          <div className="module-header-bar">
            <div>
              <h2>{language === 'zh' ? '10 文明未来模拟引擎 · 数学架构与概率蒙特卡洛' : '10 Future Simulation Engine & Monte Carlo'}</h2>
              <p className="module-sub">
                {language === 'zh'
                  ? `模型版本：${simulationResult.modelVersion} · 确定性/随机种子可复现 · 强制执行人口非负与能源100%守恒`
                  : `Model: ${simulationResult.modelVersion} · Seed-reproducible · Enforces non-negative cohorts & 100% energy mix`}
              </p>
            </div>
            <div className="toolbar-group">
              <label>{language === 'zh' ? '随机种子' : 'Seed'}</label>
              <input
                type="number"
                className="glass-input-sm"
                value={seed}
                onChange={(e) => onSetSeed(Number(e.target.value))}
              />
              <button
                type="button"
                className={`mini-btn ${stochasticMode ? 'active' : ''}`}
                onClick={() => onSetStochastic(!stochasticMode)}
              >
                {stochasticMode
                  ? language === 'zh' ? '概率随机扰动: 开' : 'Stochastic: ON'
                  : language === 'zh' ? '确定性模式' : 'Deterministic'}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setMcSummary(runMonteCarloSimulation(COUNTRIES, scenarioId, parameters, seed, 16, extendedHorizon ? 2200 : 2100))}
              >
                {language === 'zh' ? '运行16次蒙特卡洛分析' : 'Run 16x Monte Carlo'}
              </button>
            </div>
          </div>

          {mcSummary && (
            <div className="glass-card">
              <h4>
                {language === 'zh'
                  ? `蒙特卡洛温升不确定性扇形图 (${mcSummary.runs} 次耦合采样 · IPCC TCRE范围)`
                  : `Monte Carlo Warming Fan (${mcSummary.runs} runs · IPCC TCRE distribution)`}
              </h4>
              <EChartBox option={mcChartOption as echarts.EChartsOption} height={260} theme={theme} />
            </div>
          )}

          <div className="glass-card">
            <h4>{language === 'zh' ? '核心状态变量数学定义与模型局限' : 'Core Variable Specifications & Model Limitations'}</h4>
            <div className="var-spec-list">
              {MODEL_VARIABLE_SPECS.map((v) => (
                <div key={v.key} className="var-spec-item">
                  <div className="var-spec-head">
                    <strong>{language === 'zh' ? v.nameZh : v.nameEn}</strong>
                    <code>{v.unit}</code>
                    <span className="iso-pill">{v.validRange}</span>
                  </div>
                  <div className="var-formula"><code>{v.mathSymbol}</code></div>
                  <p>{language === 'zh' ? v.updateFormulaZh : v.updateFormulaEn}</p>
                  <small className="var-limit">
                    {language === 'zh' ? '模型局限：' : 'Limitations: '}
                    {language === 'zh' ? v.limitationsZh : v.limitationsEn} ({v.referenceBasis})
                  </small>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {mode === 'policy_lab' && (
        <>
          <div className="module-header-bar">
            <div>
              <h2>{language === 'zh' ? '11 人类文明政策实验室 (25项实时耦合参数)' : '11 Civilization Policy Laboratory (25 Coupled Levers)'}</h2>
              <p className="module-sub">
                {language === 'zh'
                  ? '调节任意滑块将立即重算211个国家与全球2025-2100/2200年耦合模拟轨迹。'
                  : 'Adjusting any slider immediately recalculates all 211 countries and global trajectories.'}
              </p>
            </div>
            <div className="toolbar-group">
              <button type="button" className="mini-btn" disabled={!canUndo} onClick={onUndo}>
                <Undo2 size={14} /> {language === 'zh' ? '撤销' : 'Undo'}
              </button>
              <button type="button" className="mini-btn" disabled={!canRedo} onClick={onRedo}>
                <Redo2 size={14} /> {language === 'zh' ? '重做' : 'Redo'}
              </button>
              <button type="button" className="mini-btn" onClick={onResetParams}>
                <RotateCcw size={14} /> {language === 'zh' ? '恢复默认' : 'Reset'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSensitivityRows(runSensitivityAnalysis(COUNTRIES, parameters, 2100))}
              >
                {language === 'zh' ? '运行参数敏感性分析' : 'Run Sensitivity'}
              </button>
            </div>
          </div>

          <div className="policy-save-bar glass-card">
            <input
              type="text"
              className="glass-input"
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              placeholder={language === 'zh' ? '输入政策实验方案名称以保存至本地工作空间...' : 'Name this policy experiment to save...'}
            />
            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                await onSaveExperiment(expName || `${scenarioId}-${new Date().toLocaleTimeString()}`);
                setExpName('');
              }}
            >
              <Save size={14} /> {language === 'zh' ? '保存实验方案' : 'Save Experiment'}
            </button>
          </div>

          {sensitivityRows && (
            <div className="glass-card">
              <h4>{language === 'zh' ? '2100年单因子+20%政策扰动敏感性分析' : '2100 One-at-a-Time +20% Sensitivity'}</h4>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{language === 'zh' ? '参数' : 'Parameter'}</th>
                    <th>{language === 'zh' ? '2100 GDP变化' : '2100 GDP Δ%'}</th>
                    <th>{language === 'zh' ? '2100 温升变化' : '2100 Temp Δ°C'}</th>
                    <th>{language === 'zh' ? '2100 人口变化' : '2100 Pop Δ%'}</th>
                  </tr>
                </thead>
                <tbody>
                  {sensitivityRows.map((r) => (
                    <tr key={r.paramKey}>
                      <td><code>{r.paramKey}</code></td>
                      <td className="mono-num">{r.gdpDeltaPct >= 0 ? '+' : ''}{r.gdpDeltaPct.toFixed(2)}%</td>
                      <td className="mono-num">{r.tempDeltaC >= 0 ? '+' : ''}{r.tempDeltaC.toFixed(3)}°C</td>
                      <td className="mono-num">{r.popDeltaPct >= 0 ? '+' : ''}{r.popDeltaPct.toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="policy-groups-grid">
            {SLIDER_GROUPS.map((grp) => (
              <div key={grp.titleEn} className="glass-card">
                <h4>{language === 'zh' ? grp.titleZh : grp.titleEn}</h4>
                <div className="slider-stack">
                  {grp.items.map((item) => {
                    const val = parameters[item.key];
                    return (
                      <div key={item.key} className="policy-slider-row">
                        <div className="slider-label-row">
                          <span>{language === 'zh' ? item.zh : item.en}</span>
                          <strong className="mono-num">
                            {item.suffix === '$' ? `$${val}` : val.toFixed(2)}
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={item.min}
                          max={item.max}
                          step={item.step}
                          value={val}
                          onChange={(e) => onUpdateParameter(item.key, Number(e.target.value))}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {experiments.length > 0 && (
            <div className="glass-card">
              <h4>{language === 'zh' ? '已保存的本地实验方案 (IndexedDB持久化)' : 'Saved Local Experiments (IndexedDB)'}</h4>
              <div className="exp-list">
                {experiments.map((exp) => (
                  <div key={exp.id} className="exp-row">
                    <div>
                      <strong>{exp.name}</strong>
                      <small> · {exp.scenarioId} · seed {exp.seed} · {exp.createdAt.slice(0, 16)}</small>
                    </div>
                    <div className="toolbar-group">
                      <button type="button" className="mini-btn" onClick={() => onLoadExperiment(exp)}>
                        {language === 'zh' ? '载入' : 'Load'}
                      </button>
                      <button type="button" className="mini-btn" onClick={() => onDeleteExperiment(exp.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {mode === 'scenarios' && (
        <>
          <div className="module-header-bar">
            <div>
              <h2>{language === 'zh' ? '12 未来情景沙盒与多路径对比 (20种预设情景)' : '12 Future Scenarios Sandbox & Comparison (20 Scenarios)'}</h2>
              <p className="module-sub">
                {language === 'zh'
                  ? '选择任意情景作为当前主推演路径，或勾选最多6个情景在同一坐标系下横向对比。'
                  : 'Activate any scenario as primary simulation or select up to 6 scenarios for side-by-side comparison.'}
              </p>
            </div>
          </div>

          <div className="charts-2col">
            <div className="glass-card">
              <h4>{language === 'zh' ? '多情景全球实际GDP对比 (2015不变价)' : 'Multi-Scenario Global Real GDP'}</h4>
              <EChartBox option={compareGdpOption as echarts.EChartsOption} height={280} theme={theme} />
            </div>
            <div className="glass-card">
              <h4>{language === 'zh' ? '多情景全球温升对比 (°C vs 1850-1900)' : 'Multi-Scenario Warming Comparison'}</h4>
              <EChartBox option={compareTempOption as echarts.EChartsOption} height={280} theme={theme} />
            </div>
          </div>

          <div className="scenario-cards-grid">
            {PRESET_SCENARIOS.map((sc) => {
              const isCurrent = sc.id === scenarioId;
              const isCompared = comparedScenarioIds.includes(sc.id);
              const compItem = scenarioComparisons.find((x) => x.def.id === sc.id);
              const endS = compItem?.res.yearlyStates[compItem.res.yearlyStates.length - 1];

              return (
                <div key={sc.id} className={`glass-card scenario-card ${isCurrent ? 'active-scenario' : ''}`}>
                  <div className="scenario-card-head">
                    <span className="iso-pill">{sc.number}</span>
                    <strong>{language === 'zh' ? sc.nameZh : sc.nameEn}</strong>
                  </div>
                  <p>{language === 'zh' ? sc.summaryZh : sc.summaryEn}</p>
                  <div className="scenario-bullets">
                    <div>
                      <small>{language === 'zh' ? '关键假设：' : 'Assumptions: '}</small>
                      <span>{(language === 'zh' ? sc.assumptionsZh : sc.assumptionsEn)[0]}</span>
                    </div>
                    <div>
                      <small>{language === 'zh' ? '主要风险：' : 'Risks: '}</small>
                      <span>{(language === 'zh' ? sc.risksZh : sc.risksEn)[0]}</span>
                    </div>
                  </div>
                  {endS && (
                    <div className="scenario-end-kpi mono-num">
                      {endS.year}: {formatCurrency(endS.globalGdpRealUsd, language)} · {formatNumber(endS.totalPopulation, language)} · +{endS.tempAnomalyC.toFixed(2)}°C
                    </div>
                  )}
                  <div className="scenario-card-actions">
                    <button type="button" className={isCurrent ? 'btn-primary' : 'btn-secondary'} onClick={() => onSelectScenario(sc.id)}>
                      {isCurrent ? (language === 'zh' ? '当前运行中' : 'Active') : language === 'zh' ? '设为当前情景' : 'Activate'}
                    </button>
                    <button type="button" className={`mini-btn ${isCompared ? 'active' : ''}`} onClick={() => onToggleCompareScenario(sc.id)}>
                      {isCompared ? (language === 'zh' ? '已对比' : 'Compared') : language === 'zh' ? '+ 加入对比' : '+ Compare'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
