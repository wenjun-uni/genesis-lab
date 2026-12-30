import React, { useMemo, useState } from 'react';
import {
  GlobalSimulationState,
  Language,
  ModuleId,
  SimulationResult,
  ThemeMode,
} from '../../types/genesis';
import { COUNTRIES, COUNTRY_BY_ISO3, WORLD_HISTORY } from '../../services/dataService';
import { formatCurrency, formatNumber, getClassificationBadge } from '../../i18n/translations';
import { EChartBox } from '../Charts/EChartBox';

interface ThematicDomainViewsProps {
  moduleId: Extract<ModuleId, 'economy' | 'demographics' | 'energy' | 'climate' | 'ai_tech' | 'trade'>;
  language: Language;
  theme: ThemeMode;
  yearState: GlobalSimulationState;
  simulationResult: SimulationResult;
  onSelectCountry: (iso3: string) => void;
}

export const ThematicDomainViews: React.FC<ThematicDomainViewsProps> = ({
  moduleId,
  language,
  theme,
  yearState,
  simulationResult,
  onSelectCountry,
}) => {
  const clsBadge = getClassificationBadge(yearState.classification, language);
  const [gdpBasis, setGdpBasis] = useState<'real' | 'nominal' | 'ppp'>('real');

  const milestones = useMemo(
    () => simulationResult.yearlyStates.filter((s) => s.year % 5 === 0 || s.year === simulationResult.endYear),
    [simulationResult]
  );

  // 04 Economy Charts
  const economyTopBarOption = useMemo(() => {
    const top12 = COUNTRIES.map((c) => {
      const s = yearState.countries[c.iso3];
      let val = s?.gdpRealUsd ?? 0;
      if (yearState.year <= 2024) {
        if (gdpBasis === 'nominal') val = c.latest.gdpNominal ?? 0;
        else if (gdpBasis === 'ppp') val = c.latest.gdpPpp ?? 0;
      }
      return {
        name: language === 'zh' ? c.nameZh : c.nameEn,
        iso3: c.iso3,
        val: Number((val / 1e12).toFixed(3)),
      };
    })
      .sort((a, b) => b.val - a.val)
      .slice(0, 12)
      .reverse();

    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 105, right: 24, top: 18, bottom: 26 },
      xAxis: { type: 'value', name: language === 'zh' ? '万亿美元' : 'T USD' },
      yAxis: { type: 'category', data: top12.map((d) => d.name) },
      series: [
        {
          type: 'bar',
          data: top12.map((d) => d.val),
          itemStyle: { color: '#38bdf8', borderRadius: [0, 4, 4, 0] },
        },
      ],
    };
  }, [yearState, gdpBasis, language]);

  const economyGrowthScatterOption = useMemo(() => {
    const pts = COUNTRIES.slice(0, 140)
      .map((c) => {
        const s = yearState.countries[c.iso3];
        if (!s || s.gdpPerCapitaUsd <= 0) return null;
        return {
          name: language === 'zh' ? c.nameZh : c.nameEn,
          value: [Number(s.gdpPerCapitaUsd.toFixed(0)), Number(s.gdpGrowthPct.toFixed(2)), Math.max(8, Math.sqrt(s.population / 1e6) * 2.5)],
        };
      })
      .filter(Boolean) as { name: string; value: number[] }[];

    return {
      tooltip: {
        formatter: (p: { data: { name: string; value: number[] } }) =>
          `${p.data.name}<br/>${language === 'zh' ? '人均GDP' : 'GDP/Cap'}: $${p.data.value[0]}<br/>${language === 'zh' ? '增速' : 'Growth'}: ${p.data.value[1]}%`,
      },
      grid: { left: 48, right: 24, top: 24, bottom: 38 },
      xAxis: { type: 'value', name: language === 'zh' ? '人均实际GDP ($)' : 'GDP/Capita ($)' },
      yAxis: { type: 'value', name: '%' },
      series: [
        {
          type: 'scatter',
          data: pts,
          symbolSize: (v: number[]) => Math.min(34, Math.max(6, v[2])),
          itemStyle: { color: 'rgba(56, 189, 248, 0.72)' },
        },
      ],
    };
  }, [yearState, language]);

  // 05 Demographics Charts
  const demoCohortOption = useMemo(() => {
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 52, right: 20, top: 34, bottom: 28 },
      xAxis: { type: 'category', data: milestones.map((s) => String(s.year)) },
      yAxis: { type: 'value', name: language === 'zh' ? '十亿人 (B)' : 'Billion' },
      series: [
        {
          name: '0-14',
          type: 'line',
          stack: 'pop',
          areaStyle: {},
          showSymbol: false,
          data: milestones.map((s) => Number((s.pop0_14 / 1e9).toFixed(3))),
        },
        {
          name: '15-64',
          type: 'line',
          stack: 'pop',
          areaStyle: {},
          showSymbol: false,
          data: milestones.map((s) => Number((s.pop15_64 / 1e9).toFixed(3))),
        },
        {
          name: '65+',
          type: 'line',
          stack: 'pop',
          areaStyle: {},
          showSymbol: false,
          data: milestones.map((s) => Number((s.pop65Plus / 1e9).toFixed(3))),
        },
      ],
    };
  }, [milestones, language]);

  const demoPyramidOption = useMemo(() => {
    const p0 = yearState.pop0_14 / 1e9;
    const p1 = yearState.pop15_64 / 1e9;
    const p2 = yearState.pop65Plus / 1e9;
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { top: 0 },
      grid: { left: 65, right: 32, top: 32, bottom: 26 },
      xAxis: { type: 'value', name: language === 'zh' ? '十亿人 (左男/右女对称近似)' : 'Billions (Symmetric Proxy)' },
      yAxis: { type: 'category', data: ['0-14', '15-64', '65+'] },
      series: [
        { name: language === 'zh' ? '男性代理(49.5%)' : 'Male Proxy (49.5%)', type: 'bar', stack: 'pyr', data: [-Number((p0 * 0.51).toFixed(2)), -Number((p1 * 0.50).toFixed(2)), -Number((p2 * 0.45).toFixed(2))], itemStyle: { color: '#38bdf8' } },
        { name: language === 'zh' ? '女性代理(50.5%)' : 'Female Proxy (50.5%)', type: 'bar', stack: 'pyr', data: [Number((p0 * 0.49).toFixed(2)), Number((p1 * 0.50).toFixed(2)), Number((p2 * 0.55).toFixed(2))], itemStyle: { color: '#f472b6' } },
      ],
    };
  }, [yearState, language]);

  // 06 Energy Charts
  const energyMixAreaOption = useMemo(() => {
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 48, right: 20, top: 34, bottom: 28 },
      xAxis: { type: 'category', data: milestones.map((s) => String(s.year)) },
      yAxis: { type: 'value', min: 0, max: 100, name: '%' },
      series: [
        { name: language === 'zh' ? '化石能源' : 'Fossil', type: 'line', stack: 'mix', areaStyle: {}, showSymbol: false, itemStyle: { color: '#ef4444' }, data: milestones.map((s) => Number(s.globalEnergyMix.fossilPct.toFixed(1))) },
        { name: language === 'zh' ? '核能' : 'Nuclear', type: 'line', stack: 'mix', areaStyle: {}, showSymbol: false, itemStyle: { color: '#a855f7' }, data: milestones.map((s) => Number(s.globalEnergyMix.nuclearPct.toFixed(1))) },
        { name: language === 'zh' ? '水电' : 'Hydro', type: 'line', stack: 'mix', areaStyle: {}, showSymbol: false, itemStyle: { color: '#3b82f6' }, data: milestones.map((s) => Number(s.globalEnergyMix.hydroPct.toFixed(1))) },
        { name: language === 'zh' ? '风光等清洁能源' : 'Solar/Wind/Other', type: 'line', stack: 'mix', areaStyle: {}, showSymbol: false, itemStyle: { color: '#10b981' }, data: milestones.map((s) => Number(s.globalEnergyMix.solarWindOtherPct.toFixed(1))) },
      ],
    };
  }, [milestones, language]);

  // 07 Climate TCRE Uncertainty Chart
  const climateTempOption = useMemo(() => {
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 48, right: 24, top: 34, bottom: 28 },
      xAxis: { type: 'category', data: milestones.map((s) => String(s.year)) },
      yAxis: { type: 'value', name: '°C vs 1850-1900' },
      series: [
        { name: language === 'zh' ? '不确定性上限' : 'Upper Band', type: 'line', showSymbol: false, lineStyle: { type: 'dashed', width: 1, color: '#fb923c' }, data: milestones.map((s) => Number(s.tempUncertaintyHighC.toFixed(2))) },
        { name: language === 'zh' ? '中位温升 (TCRE)' : 'Central Warming', type: 'line', smooth: true, showSymbol: false, lineStyle: { width: 3, color: '#ef4444' }, data: milestones.map((s) => Number(s.tempAnomalyC.toFixed(2))) },
        { name: language === 'zh' ? '不确定性下限' : 'Lower Band', type: 'line', showSymbol: false, lineStyle: { type: 'dashed', width: 1, color: '#38bdf8' }, data: milestones.map((s) => Number(s.tempUncertaintyLowC.toFixed(2))) },
      ],
    };
  }, [milestones, language]);

  // 08 AI & Tech Chart
  const aiTrajectoryOption = useMemo(() => {
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0 },
      grid: { left: 48, right: 48, top: 34, bottom: 28 },
      xAxis: { type: 'category', data: milestones.map((s) => String(s.year)) },
      yAxis: [
        { type: 'value', name: 'Index / %', max: 100 },
        { type: 'value', name: 'TWh' },
      ],
      series: [
        { name: language === 'zh' ? 'AI采用实验指数' : 'AI Exp. Index', type: 'line', smooth: true, showSymbol: false, itemStyle: { color: '#38bdf8' }, data: milestones.map((s) => Number(s.globalAiIndex.toFixed(1))) },
        { name: language === 'zh' ? '自动化率 (%)' : 'Automation %', type: 'line', smooth: true, showSymbol: false, itemStyle: { color: '#a855f7' }, data: milestones.map((s) => Number(s.globalAutomationPct.toFixed(1))) },
        { name: language === 'zh' ? '总电力/能源需求(TWh)' : 'Energy Demand (TWh)', type: 'bar', yAxisIndex: 1, itemStyle: { color: 'rgba(16,185,129,0.35)' }, data: milestones.map((s) => Math.round(s.globalEnergyTWh)) },
      ],
    };
  }, [milestones, language]);

  // 09 Trade Treemap
  const tradeTreemapOption = useMemo(() => {
    const items = COUNTRIES.map((c) => {
      const s = yearState.countries[c.iso3];
      return {
        name: language === 'zh' ? `${c.nameZh} (${c.iso3})` : `${c.nameEn} (${c.iso3})`,
        value: Math.round((s?.tradeVolumeUsd ?? 0) / 1e9),
      };
    })
      .sort((a, b) => b.value - a.value)
      .slice(0, 24);
    return {
      tooltip: { formatter: (p: { name: string; value: number }) => `${p.name}: $${p.value}B` },
      series: [{ type: 'treemap', roam: false, data: items, breadcrumb: { show: false } }],
    };
  }, [yearState, language]);

  const histPop1960 = WORLD_HISTORY.pop?.['1960'];

  return (
    <div className="module-scroll-view">
      <div className="module-header-bar">
        <div>
          <h2>
            {moduleId === 'economy' && (language === 'zh' ? '04 全球经济分析系统' : '04 Global Economy Analytics')}
            {moduleId === 'demographics' && (language === 'zh' ? '05 人口与社会模拟系统' : '05 Demographics & Society')}
            {moduleId === 'energy' && (language === 'zh' ? '06 全球能源与资源系统' : '06 Global Energy & Resources')}
            {moduleId === 'climate' && (language === 'zh' ? '07 全球气候与环境模拟' : '07 Climate & Environment')}
            {moduleId === 'ai_tech' && (language === 'zh' ? '08 人工智能与科技发展系统' : '08 AI & Technological Evolution')}
            {moduleId === 'trade' && (language === 'zh' ? '09 全球国际贸易网络' : '09 Global Trade Dynamics')}
          </h2>
          <p className="module-sub">
            {language === 'zh' ? `当前视角年份：${yearState.year} 年` : `Active Year: ${yearState.year}`} ·{' '}
            <span className={`data-class-badge ${clsBadge.color}`}>{clsBadge.label}</span>
          </p>
        </div>
      </div>

      {moduleId === 'economy' && (
        <div className="domain-grid">
          <div className="glass-card span-2">
            <div className="card-head-row">
              <h4>{language === 'zh' ? '全球主要经济体动态排名 (Top 12)' : 'Dynamic Leading Economies (Top 12)'}</h4>
              <div className="tab-pill-row">
                <button type="button" className={`tab-pill ${gdpBasis === 'real' ? 'active' : ''}`} onClick={() => setGdpBasis('real')}>
                  {language === 'zh' ? '实际GDP (2015不变价)' : 'Real GDP (2015$)'}
                </button>
                <button type="button" className={`tab-pill ${gdpBasis === 'nominal' ? 'active' : ''}`} onClick={() => setGdpBasis('nominal')} disabled={yearState.year >= 2025}>
                  {language === 'zh' ? '名义GDP (仅历史统计)' : 'Nominal (Hist Only)'}
                </button>
                <button type="button" className={`tab-pill ${gdpBasis === 'ppp' ? 'active' : ''}`} onClick={() => setGdpBasis('ppp')} disabled={yearState.year >= 2025}>
                  {language === 'zh' ? '购买力平价 PPP (仅历史)' : 'PPP (Hist Only)'}
                </button>
              </div>
            </div>
            <p className="method-note">
              {language === 'zh'
                ? '口径说明：未来模拟统一采用2015年不变价美元（实际GDP）以剔除通胀扭曲；名义GDP与PPP仅在历史统计口径下展示，不混合不同基准年。'
                : 'Accounting Note: Future simulations strictly use constant 2015 USD (Real GDP) to avoid inflation distortion; Nominal and PPP are restricted to verified historical statistics.'}
            </p>
            <EChartBox option={economyTopBarOption as echarts.EChartsOption} height={320} theme={theme} />
          </div>

          <div className="glass-card span-2">
            <h4>{language === 'zh' ? '人均GDP vs 经济增长率分布 (气泡大小代表人口规模)' : 'GDP per Capita vs Growth Rate (Bubble = Population)'}</h4>
            <EChartBox option={economyGrowthScatterOption as echarts.EChartsOption} height={290} theme={theme} />
          </div>
        </div>
      )}

      {moduleId === 'demographics' && (
        <div className="domain-grid">
          <div className="glass-card">
            <h4>{language === 'zh' ? '全球三年龄队列演进 (2025-2100/2200)' : 'Global Age Cohort Transition'}</h4>
            <EChartBox option={demoCohortOption as echarts.EChartsOption} height={300} theme={theme} />
          </div>
          <div className="glass-card">
            <h4>{language === 'zh' ? `全球人口结构金字塔代理 (${yearState.year}年)` : `Global Cohort Pyramid Proxy (${yearState.year})`}</h4>
            <EChartBox option={demoPyramidOption as echarts.EChartsOption} height={300} theme={theme} />
          </div>
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? '人口模型校准与机制说明' : 'Demographic Calibration & Mechanism Note'}</h4>
            <p className="method-note">
              {language === 'zh'
                ? `基准统计由世界银行 SP.POP.TOTL（1960年全球 ${histPop1960 ? formatNumber(histPop1960, 'zh') : '30.3亿'}）衔接联合国 WPP 三年龄队列转移模型；采用三组大队列而非单岁龄队列，已内置全球净迁移零和守恒。`
                : `Calibrated from World Bank SP.POP.TOTL (1960 world: ${histPop1960 ? formatNumber(histPop1960, 'en') : '3.03B'}) into a 3-cohort transition model with exact zero-sum global net migration.`}
            </p>
          </div>
        </div>
      )}

      {moduleId === 'energy' && (
        <div className="domain-grid">
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? '全球一次能源结构演变 (严格归一化恒等于100%)' : 'Global Primary Energy Mix (Normalized = 100%)'}</h4>
            <EChartBox option={energyMixAreaOption as echarts.EChartsOption} height={330} theme={theme} />
          </div>
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? `${yearState.year} 年能源平衡审计` : `${yearState.year} Energy Balance Audit`}</h4>
            <div className="kpi-4row">
              <div><span>{language === 'zh' ? '一次能源总需求' : 'Primary Demand'}</span><strong>{yearState.globalEnergyTWh.toFixed(0)} TWh</strong></div>
              <div><span>{language === 'zh' ? '化石能源' : 'Fossil'}</span><strong>{yearState.globalEnergyMix.fossilPct.toFixed(2)}%</strong></div>
              <div><span>{language === 'zh' ? '核能 + 水电' : 'Nuclear + Hydro'}</span><strong>{(yearState.globalEnergyMix.nuclearPct + yearState.globalEnergyMix.hydroPct).toFixed(2)}%</strong></div>
              <div><span>{language === 'zh' ? '风光等非水可再生' : 'Solar/Wind/Other'}</span><strong>{yearState.globalEnergyMix.solarWindOtherPct.toFixed(2)}%</strong></div>
            </div>
          </div>
        </div>
      )}

      {moduleId === 'climate' && (
        <div className="domain-grid">
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? '全球平均温升轨迹与不确定性区间 (教学级简化TCRE模型)' : 'Global Mean Warming & Uncertainty Band (Reduced TCRE Model)'}</h4>
            <p className="method-note">
              {language === 'zh'
                ? '科学边界声明：本模块采用基于 IPCC AR6 TCRE（约0.45°C/1000 GtCO₂）的探索级简化气候响应方程，提供教学与政策敏感性洞察，不能替代全耦合地球系统模型（ESM）。'
                : 'Scientific Scope: Uses an exploratory IPCC AR6-calibrated TCRE reduced-complexity response (~0.45°C/1000 GtCO₂) for educational policy exploration; does not replace full ESMs.'}
            </p>
            <EChartBox option={climateTempOption as echarts.EChartsOption} height={330} theme={theme} />
          </div>
          <div className="glass-card span-2">
            <div className="kpi-4row">
              <div><span>{language === 'zh' ? '年CO₂排放' : 'Annual CO₂'}</span><strong>{yearState.globalCo2Gt.toFixed(2)} Gt</strong></div>
              <div><span>{language === 'zh' ? '1850年起累计CO₂' : 'Cumulative CO₂'}</span><strong>{yearState.cumulativeCo2GtFrom1850.toFixed(0)} Gt</strong></div>
              <div><span>{language === 'zh' ? '大气CO₂浓度' : 'Atmospheric CO₂'}</span><strong>{yearState.atmosphericCo2Ppm.toFixed(0)} ppm</strong></div>
              <div><span>{language === 'zh' ? '气候GDP损害估算' : 'Climate GDP Drag'}</span><strong>{yearState.globalClimateDamagePctGdp.toFixed(2)}%</strong></div>
            </div>
          </div>
        </div>
      )}

      {moduleId === 'ai_tech' && (
        <div className="domain-grid">
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? '人工智能扩散、自动化率与能源需求耦合轨迹 (实验指标)' : 'AI Diffusion, Automation & Energy Coupling (Experimental)'}</h4>
            <p className="method-note">
              {language === 'zh'
                ? '实验指标声明：AI采用指数与自动化率为基于研发投入、互联网普及率与政策算力假设构建的实验性模型指标，不代表任何外部商业机构官方排名。'
                : 'Experimental Metric Notice: AI Adoption & Automation indices are explicit model constructs combining R&D, digital connectivity, and policy levers.'}
            </p>
            <EChartBox option={aiTrajectoryOption as echarts.EChartsOption} height={320} theme={theme} />
          </div>
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? '领先经济体AI与研发基准对比' : 'Leading Economies AI & R&D Snapshot'}</h4>
            <div className="chip-grid">
              {['USA', 'CHN', 'KOR', 'JPN', 'DEU', 'GBR', 'SGP', 'IND'].map((iso) => {
                const c = COUNTRY_BY_ISO3[iso];
                const s = yearState.countries[iso];
                if (!c || !s) return null;
                return (
                  <button key={iso} type="button" className="mini-country-card" onClick={() => onSelectCountry(iso)}>
                    <strong>{language === 'zh' ? c.nameZh : c.nameEn}</strong>
                    <span>AI: {s.aiAdoptionPct.toFixed(1)} | Auto: {s.automationPct.toFixed(1)}%</span>
                    <small>TFP: {s.tfpIndex.toFixed(1)}</small>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {moduleId === 'trade' && (
        <div className="domain-grid">
          <div className="glass-card span-2">
            <h4>{language === 'zh' ? `全球主要贸易经济体规模矩形树图 (${yearState.year}年 · 十亿美元)` : `Global Trade Scale Treemap (${yearState.year} · B USD)`}</h4>
            <p className="method-note">
              {language === 'zh'
                ? `全球模型总贸易流量：${formatCurrency(yearState.globalTradeUsd, 'zh')}（进出口双边平衡口径，受“贸易开放度”政策杠杆调节）。`
                : `Modeled balanced global trade volume: ${formatCurrency(yearState.globalTradeUsd, 'en')} (governed by trade openness policy lever).`}
            </p>
            <EChartBox option={tradeTreemapOption as echarts.EChartsOption} height={360} theme={theme} />
          </div>
        </div>
      )}
    </div>
  );
};
