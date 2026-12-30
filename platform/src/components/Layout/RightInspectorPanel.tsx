import React, { useMemo } from 'react';
import { ArrowUpRight, Bot, MapPin, PlusCircle, ShieldAlert } from 'lucide-react';
import { GlobalSimulationState, Language, ModuleId, SimulationResult, ThemeMode } from '../../types/genesis';
import { COUNTRY_BY_ISO3, DATA_PROVENANCE, getLatestAvailableValue } from '../../services/dataService';
import { PRESET_SCENARIOS } from '../../engine/scenarios';
import { formatCurrency, formatNumber, getClassificationBadge, UI_TEXT } from '../../i18n/translations';
import { EChartBox } from '../Charts/EChartBox';

interface RightInspectorPanelProps {
  language: Language;
  theme: ThemeMode;
  selectedIso3: string | null;
  yearState: GlobalSimulationState;
  simulationResult: SimulationResult;
  comparisonIso3s: string[];
  onNavigate: (mod: ModuleId) => void;
  onToggleCompare: (iso3: string) => void;
}

export const RightInspectorPanel: React.FC<RightInspectorPanelProps> = ({
  language,
  theme,
  selectedIso3,
  yearState,
  simulationResult,
  comparisonIso3s,
  onNavigate,
  onToggleCompare,
}) => {
  const t = UI_TEXT[language];
  const country = selectedIso3 ? COUNTRY_BY_ISO3[selectedIso3] : null;
  const sim = selectedIso3 ? yearState.countries[selectedIso3] : null;
  const clsBadge = getClassificationBadge(yearState.classification, language);
  const scenario = PRESET_SCENARIOS.find((s) => s.id === simulationResult.scenarioId);

  const trajectoryOption = useMemo(() => {
    if (!selectedIso3) return {};
    const years = simulationResult.yearlyStates.filter((s) => s.year % 5 === 0).map((s) => String(s.year));
    const gdps = simulationResult.yearlyStates
      .filter((s) => s.year % 5 === 0)
      .map((s) => Number(((s.countries[selectedIso3]?.gdpRealUsd ?? 0) / 1e12).toFixed(3)));
    const pops = simulationResult.yearlyStates
      .filter((s) => s.year % 5 === 0)
      .map((s) => Number(((s.countries[selectedIso3]?.population ?? 0) / 1e6).toFixed(2)));
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 38, right: 38, top: 24, bottom: 24 },
      legend: {
        data: [language === 'zh' ? 'GDP(万亿$)' : 'GDP (T$)', language === 'zh' ? '人口(百万)' : 'Pop (M)'],
        textStyle: { fontSize: 10 },
        top: 0,
      },
      xAxis: { type: 'category', data: years, axisLabel: { fontSize: 10 } },
      yAxis: [
        { type: 'value', axisLabel: { fontSize: 10 }, splitLine: { lineStyle: { opacity: 0.15 } } },
        { type: 'value', axisLabel: { fontSize: 10 }, splitLine: { show: false } },
      ],
      series: [
        { name: language === 'zh' ? 'GDP(万亿$)' : 'GDP (T$)', type: 'line', smooth: true, data: gdps, showSymbol: false, lineStyle: { width: 2, color: '#38bdf8' } },
        { name: language === 'zh' ? '人口(百万)' : 'Pop (M)', type: 'line', smooth: true, yAxisIndex: 1, data: pops, showSymbol: false, lineStyle: { width: 2, color: '#34d399' } },
      ],
    };
  }, [selectedIso3, simulationResult, language]);

  if (!country || !sim) {
    return (
      <aside className="right-inspector glass-panel">
        <div className="panel-head">
          <h3>{t.rightPanelTitle}</h3>
        </div>
        <div className="empty-inspector">
          <MapPin size={28} />
          <p>{t.selectCountryHint}</p>
        </div>
      </aside>
    );
  }

  const latestGdpObs = getLatestAvailableValue(country, 'gdpReal');
  const latestPopObs = getLatestAvailableValue(country, 'pop');
  const isCompared = comparisonIso3s.includes(country.iso3);
  const nonFossilPct = 100 - sim.energyMix.fossilPct;

  return (
    <aside className="right-inspector glass-panel">
      <div className="panel-head">
        <div>
          <span className="inspector-region">{language === 'zh' ? country.regionZh : country.regionEn}</span>
          <h3>
            {language === 'zh' ? country.nameZh : country.nameEn}{' '}
            <span className="iso-pill">{country.iso3}</span>
          </h3>
          <div className="inspector-sub">
            <span>
              {language === 'zh' ? '首都：' : 'Capital: '}
              {language === 'zh' ? country.capitalZh || t.noData : country.capitalEn || t.noData}
            </span>
            <span>
              {country.lat.toFixed(1)}°, {country.lng.toFixed(1)}°
            </span>
          </div>
        </div>
        <span className={`data-class-badge ${clsBadge.color}`}>{clsBadge.label}</span>
      </div>

      <div className="inspector-actions">
        <button type="button" className="mini-btn" onClick={() => onNavigate('countries')}>
          <ArrowUpRight size={13} />
          <span>{language === 'zh' ? '完整国家档案' : 'Full Profile'}</span>
        </button>
        <button type="button" className="mini-btn" onClick={() => onToggleCompare(country.iso3)}>
          <PlusCircle size={13} />
          <span>{isCompared ? (language === 'zh' ? '移出对比' : 'Uncompare') : language === 'zh' ? '加入对比' : 'Compare'}</span>
        </button>
        <button type="button" className="mini-btn" onClick={() => onNavigate('ai_analyst')}>
          <Bot size={13} />
          <span>{language === 'zh' ? 'AI解析' : 'AI Insight'}</span>
        </button>
      </div>

      <div className="inspector-kpi-grid">
        <div className="ikpi">
          <label>{language === 'zh' ? '人口' : 'Population'}</label>
          <strong className="mono-num">
            {sim.population > 0 ? formatNumber(sim.population, language) : t.noData}
          </strong>
          {latestPopObs.value && (
            <small>
              {language === 'zh' ? '基准' : 'Base'} ({latestPopObs.year}): {formatNumber(latestPopObs.value, language)}
            </small>
          )}
        </div>
        <div className="ikpi">
          <label>{language === 'zh' ? '实际GDP (2015$)' : 'Real GDP (2015$)'}</label>
          <strong className="mono-num">
            {sim.gdpRealUsd > 0 ? formatCurrency(sim.gdpRealUsd, language) : t.noData}
          </strong>
          {latestGdpObs.value && (
            <small>
              {language === 'zh' ? '基准' : 'Base'} ({latestGdpObs.year}): {formatCurrency(latestGdpObs.value, language)}
            </small>
          )}
        </div>
        <div className="ikpi">
          <label>{language === 'zh' ? '人均GDP' : 'GDP/Capita'}</label>
          <strong className="mono-num">
            {sim.gdpPerCapitaUsd > 0 ? formatCurrency(sim.gdpPerCapitaUsd, language, 0) : t.noData}
          </strong>
        </div>
        <div className="ikpi">
          <label>{language === 'zh' ? '预期寿命 / 生育率' : 'Life Exp / TFR'}</label>
          <strong className="mono-num">
            {sim.lifeExpectancy.toFixed(1)}{language === 'zh' ? '岁' : 'y'} / {sim.fertilityRate.toFixed(2)}
          </strong>
        </div>
        <div className="ikpi">
          <label>{language === 'zh' ? '非化石能源占比' : 'Non-Fossil Share'}</label>
          <strong className="mono-num">{nonFossilPct.toFixed(1)}%</strong>
        </div>
        <div className="ikpi">
          <label>{language === 'zh' ? 'CO₂排放 / 气候风险' : 'CO₂ / Climate Risk'}</label>
          <strong className="mono-num">
            {sim.co2Mt.toFixed(1)} Mt / {sim.climateRiskIndex.toFixed(0)}
          </strong>
        </div>
      </div>

      {/* Energy mix stacked micro-bar */}
      <div className="inspector-section">
        <div className="section-mini-head">
          <span>{language === 'zh' ? '模拟能源结构 (总和100%)' : 'Simulated Energy Mix (100%)'}</span>
          <span className="mono-num">{sim.energyDemandTWh.toFixed(0)} TWh</span>
        </div>
        <div className="energy-stacked-bar" aria-label="Energy Mix Bar">
          <div style={{ width: `${sim.energyMix.fossilPct}%`, background: '#ef4444' }} title={`Fossil ${sim.energyMix.fossilPct.toFixed(1)}%`} />
          <div style={{ width: `${sim.energyMix.nuclearPct}%`, background: '#a855f7' }} title={`Nuclear ${sim.energyMix.nuclearPct.toFixed(1)}%`} />
          <div style={{ width: `${sim.energyMix.hydroPct}%`, background: '#3b82f6' }} title={`Hydro ${sim.energyMix.hydroPct.toFixed(1)}%`} />
          <div style={{ width: `${sim.energyMix.solarWindOtherPct}%`, background: '#10b981' }} title={`Solar/Wind ${sim.energyMix.solarWindOtherPct.toFixed(1)}%`} />
        </div>
        <div className="energy-legend-row">
          <span><i style={{ background: '#ef4444' }} />{language === 'zh' ? '化石' : 'Fossil'} {sim.energyMix.fossilPct.toFixed(0)}%</span>
          <span><i style={{ background: '#a855f7' }} />{language === 'zh' ? '核能' : 'Nuc'} {sim.energyMix.nuclearPct.toFixed(0)}%</span>
          <span><i style={{ background: '#3b82f6' }} />{language === 'zh' ? '水电' : 'Hydro'} {sim.energyMix.hydroPct.toFixed(0)}%</span>
          <span><i style={{ background: '#10b981' }} />{language === 'zh' ? '风光' : 'S/W'} {sim.energyMix.solarWindOtherPct.toFixed(0)}%</span>
        </div>
      </div>

      {/* 2025-2100 Trajectory Sparkchart */}
      <div className="inspector-section">
        <div className="section-mini-head">
          <span>{language === 'zh' ? '推演轨迹 (GDP & 人口)' : 'Simulated Trajectory (GDP & Pop)'}</span>
          <span className="scenario-tag-mini">{scenario ? (language === 'zh' ? scenario.nameZh : scenario.nameEn) : ''}</span>
        </div>
        <EChartBox option={trajectoryOption as echarts.EChartsOption} height={155} theme={theme} />
      </div>

      {/* Provenance & Uncertainty Box */}
      <div className="inspector-provenance">
        <div className="prov-row">
          <ShieldAlert size={13} />
          <span>{t.uncertaintyDisclaimer}</span>
        </div>
        <div className="prov-source">
          {language === 'zh' ? '数据源：' : 'Source: '}
          {DATA_PROVENANCE.institution} ({DATA_PROVENANCE.license})
        </div>
      </div>
    </aside>
  );
};
