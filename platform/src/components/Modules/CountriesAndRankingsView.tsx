import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  GlobalSimulationState,
  Language,
  SimulationResult,
  ThemeMode,
} from '../../types/genesis';
import {
  COUNTRIES,
  COUNTRY_BY_ISO3,
  DATA_PROVENANCE,
  getLatestAvailableValue,
} from '../../services/dataService';
import { exportCountryRankingsCsv } from '../../services/exportService';
import { formatCurrency, formatNumber, formatPercent, getClassificationBadge, UI_TEXT } from '../../i18n/translations';
import { EChartBox } from '../Charts/EChartBox';

interface CountriesAndRankingsViewProps {
  language: Language;
  theme: ThemeMode;
  selectedIso3: string | null;
  comparisonIso3s: string[];
  yearState: GlobalSimulationState;
  simulationResult: SimulationResult;
  onSelectCountry: (iso3: string) => void;
  onToggleCompare: (iso3: string) => void;
}

type SortKey = 'gdpRealUsd' | 'gdpPerCapitaUsd' | 'population' | 'gdpGrowthPct' | 'co2Mt' | 'nonFossil' | 'aiAdoptionPct';

export const CountriesAndRankingsView: React.FC<CountriesAndRankingsViewProps> = ({
  language,
  theme,
  selectedIso3,
  comparisonIso3s,
  yearState,
  simulationResult,
  onSelectCountry,
  onToggleCompare,
}) => {
  const t = UI_TEXT[language];
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('gdpRealUsd');
  const [subTab, setSubTab] = useState<'dossier' | 'compare' | 'rankings'>('dossier');

  const activeIso3 = selectedIso3 && COUNTRY_BY_ISO3[selectedIso3] ? selectedIso3 : 'CHN';
  const country = COUNTRY_BY_ISO3[activeIso3];
  const sim = yearState.countries[activeIso3];
  const clsBadge = getClassificationBadge(yearState.classification, language);

  const regions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of COUNTRIES) {
      if (c.regionId && !map.has(c.regionId)) {
        map.set(c.regionId, language === 'zh' ? c.regionZh : c.regionEn);
      }
    }
    return Array.from(map.entries());
  }, [language]);

  const rankedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COUNTRIES.filter((c) => {
      if (regionFilter !== 'ALL' && c.regionId !== regionFilter) return false;
      if (!q) return true;
      return (
        c.nameZh.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q)
      );
    })
      .map((c) => {
        const s = yearState.countries[c.iso3];
        const nonFossil = s ? 100 - s.energyMix.fossilPct : 0;
        return { country: c, sim: s, nonFossil };
      })
      .sort((a, b) => {
        const va = a.sim ? (sortKey === 'nonFossil' ? a.nonFossil : a.sim[sortKey]) : -Infinity;
        const vb = b.sim ? (sortKey === 'nonFossil' ? b.nonFossil : b.sim[sortKey]) : -Infinity;
        return vb - va;
      });
  }, [search, regionFilter, sortKey, yearState]);

  // Multi-country comparison line chart (2025-2100 GDP)
  const compareLineOption = useMemo(() => {
    const milestoneStates = simulationResult.yearlyStates.filter((s) => s.year % 5 === 0);
    const years = milestoneStates.map((s) => String(s.year));
    const series = comparisonIso3s
      .filter((iso) => COUNTRY_BY_ISO3[iso])
      .map((iso) => ({
        name: language === 'zh' ? COUNTRY_BY_ISO3[iso].nameZh : COUNTRY_BY_ISO3[iso].nameEn,
        type: 'line' as const,
        smooth: true,
        showSymbol: false,
        data: milestoneStates.map((st) => Number(((st.countries[iso]?.gdpRealUsd ?? 0) / 1e12).toFixed(3))),
      }));
    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 48, right: 20, top: 38, bottom: 28 },
      xAxis: { type: 'category', data: years },
      yAxis: { type: 'value', name: language === 'zh' ? '万亿美元 (2015$)' : 'T USD (2015$)' },
      series,
    };
  }, [comparisonIso3s, simulationResult, language]);

  // Standardized 0-100 multi-country radar chart (normalized explicitly to prevent mixed-unit distortion!)
  const compareRadarOption = useMemo(() => {
    const targets = comparisonIso3s.filter((iso) => yearState.countries[iso]).slice(0, 6);
    return {
      tooltip: {},
      legend: {
        top: 0,
        data: targets.map((iso) => (language === 'zh' ? COUNTRY_BY_ISO3[iso].nameZh : COUNTRY_BY_ISO3[iso].nameEn)),
      },
      radar: {
        radius: '62%',
        center: ['50%', '56%'],
        indicator: [
          { name: language === 'zh' ? '人均GDP指数(0-100)' : 'GDP/Cap Norm', max: 100 },
          { name: language === 'zh' ? '非化石能源(%)' : 'Clean Energy %', max: 100 },
          { name: language === 'zh' ? '城市化率(%)' : 'Urbanization %', max: 100 },
          { name: language === 'zh' ? '教育水平(0-100)' : 'Education', max: 100 },
          { name: language === 'zh' ? '医疗健康(0-100)' : 'Healthcare', max: 100 },
          { name: language === 'zh' ? 'AI指数(实验)' : 'AI Exp. Index', max: 100 },
        ],
      },
      series: [
        {
          type: 'radar',
          data: targets.map((iso) => {
            const s = yearState.countries[iso];
            return {
              name: language === 'zh' ? COUNTRY_BY_ISO3[iso].nameZh : COUNTRY_BY_ISO3[iso].nameEn,
              value: [
                Number(Math.min(100, (s.gdpPerCapitaUsd / 85000) * 100).toFixed(1)),
                Number((100 - s.energyMix.fossilPct).toFixed(1)),
                Number(s.urbanizationPct.toFixed(1)),
                Number(s.educationIndex.toFixed(1)),
                Number(s.healthIndex.toFixed(1)),
                Number(s.aiAdoptionPct.toFixed(1)),
              ],
            };
          }),
        },
      ],
    };
  }, [comparisonIso3s, yearState, language]);

  const obs = (key: string) => getLatestAvailableValue(country, key);

  return (
    <div className="module-scroll-view">
      <div className="module-header-bar">
        <div>
          <h2>{language === 'zh' ? '03 国家与地区档案 · 多国对比与全球排行' : '03 Country Profiles, Comparison & Rankings'}</h2>
          <p className="module-sub">
            {language === 'zh'
              ? `覆盖 ${COUNTRIES.length} 个国家与地区 · 统计基准来源：World Bank WDI (${DATA_PROVENANCE.license}) · 缺失数据如实标注`
              : `Covering ${COUNTRIES.length} countries & territories · World Bank WDI (${DATA_PROVENANCE.license}) · Missing values preserved`}
          </p>
        </div>

        <div className="tab-pill-row">
          <button type="button" className={`tab-pill ${subTab === 'dossier' ? 'active' : ''}`} onClick={() => setSubTab('dossier')}>
            {language === 'zh' ? '国家详细档案' : 'Country Dossier'}
          </button>
          <button type="button" className={`tab-pill ${subTab === 'compare' ? 'active' : ''}`} onClick={() => setSubTab('compare')}>
            {language === 'zh' ? `多国横向对比 (${comparisonIso3s.length})` : `Multi-Country (${comparisonIso3s.length})`}
          </button>
          <button type="button" className={`tab-pill ${subTab === 'rankings' ? 'active' : ''}`} onClick={() => setSubTab('rankings')}>
            {language === 'zh' ? '全球排行榜' : 'Global Rankings'}
          </button>
        </div>
      </div>

      {subTab === 'dossier' && country && sim && (
        <div className="dossier-grid">
          <div className="glass-card span-2">
            <div className="dossier-hero">
              <div>
                <span className={`data-class-badge ${clsBadge.color}`}>{clsBadge.label}</span>
                <h3>
                  {language === 'zh' ? country.nameZh : country.nameEn} ({country.nameEn} · {country.iso3})
                </h3>
                <div className="meta-row">
                  <span>{language === 'zh' ? '首都' : 'Capital'}: {language === 'zh' ? country.capitalZh || t.noData : country.capitalEn || t.noData}</span>
                  <span>{language === 'zh' ? '区域' : 'Region'}: {language === 'zh' ? country.regionZh : country.regionEn}</span>
                  <span>{language === 'zh' ? '收入组别' : 'Income'}: {language === 'zh' ? country.incomeLevelZh : country.incomeLevelEn}</span>
                  <span>{language === 'zh' ? '坐标' : 'Coords'}: {country.lat}°, {country.lng}°</span>
                  <span>{language === 'zh' ? '国土面积' : 'Area'}: {obs('landAreaKm2').value ? `${formatNumber(obs('landAreaKm2').value, language, 0)} km²` : t.noData}</span>
                </div>
              </div>
              <button type="button" className="btn-secondary" onClick={() => onToggleCompare(country.iso3)}>
                {comparisonIso3s.includes(country.iso3)
                  ? language === 'zh' ? '移出多国对比' : 'Remove from Compare'
                  : language === 'zh' ? '加入多国对比' : 'Add to Compare'}
              </button>
            </div>
          </div>

          {/* 6 Domain Sections */}
          <div className="glass-card">
            <h4>{language === 'zh' ? '人口与社会结构' : 'Demographics & Society'}</h4>
            <div className="kv-list">
              <div><span>{language === 'zh' ? '当前模拟/观察人口' : 'Population'} ({yearState.year})</span><strong>{formatNumber(sim.population, language)}</strong></div>
              <div><span>{language === 'zh' ? '0-14岁 / 15-64岁 / 65+岁' : 'Cohorts 0-14 / 15-64 / 65+'}</span><strong>{((sim.pop0_14 / Math.max(1, sim.population)) * 100).toFixed(1)}% / {((sim.pop15_64 / Math.max(1, sim.population)) * 100).toFixed(1)}% / {((sim.pop65Plus / Math.max(1, sim.population)) * 100).toFixed(1)}%</strong></div>
              <div><span>{language === 'zh' ? '总和生育率' : 'Total Fertility Rate'}</span><strong>{sim.fertilityRate.toFixed(2)}</strong></div>
              <div><span>{language === 'zh' ? '预期寿命' : 'Life Expectancy'}</span><strong>{sim.lifeExpectancy.toFixed(1)} {language === 'zh' ? '岁' : 'yrs'}</strong></div>
              <div><span>{language === 'zh' ? '城市化率' : 'Urbanization'}</span><strong>{sim.urbanizationPct.toFixed(1)}%</strong></div>
              <div><span>{language === 'zh' ? '净迁移 (模型)' : 'Net Migration (Model)'}</span><strong>{formatNumber(sim.netMigration, language, 0)}</strong></div>
            </div>
          </div>

          <div className="glass-card">
            <h4>{language === 'zh' ? '经济与产业结构' : 'Economy & Industry'}</h4>
            <div className="kv-list">
              <div><span>{language === 'zh' ? '实际GDP (2015不变价)' : 'Real GDP (2015 USD)'}</span><strong>{formatCurrency(sim.gdpRealUsd, language)}</strong></div>
              <div><span>{language === 'zh' ? '最新名义GDP (WDI)' : 'Latest Nominal GDP'} ({obs('gdpNominal').year ?? '-'})</span><strong>{formatCurrency(obs('gdpNominal').value, language)}</strong></div>
              <div><span>{language === 'zh' ? '最新PPP GDP (WDI)' : 'Latest PPP GDP'} ({obs('gdpPpp').year ?? '-'})</span><strong>{formatCurrency(obs('gdpPpp').value, language)}</strong></div>
              <div><span>{language === 'zh' ? '人均实际GDP' : 'Real GDP/Capita'}</span><strong>{formatCurrency(sim.gdpPerCapitaUsd, language, 0)}</strong></div>
              <div><span>{language === 'zh' ? '制造业 / 服务业 / 农业占GDP' : 'Mfg / Srv / Agr % GDP'}</span><strong>{formatPercent(obs('mfgPctGdp').value, language)} / {formatPercent(obs('srvPctGdp').value, language)} / {formatPercent(obs('agrPctGdp').value, language)}</strong></div>
              <div><span>{language === 'zh' ? '失业率 / 通胀 (最新WDI)' : 'Unemployment / CPI'}</span><strong>{formatPercent(obs('unemployment').value, language)} / {formatPercent(obs('inflation').value, language)}</strong></div>
            </div>
          </div>

          <div className="glass-card">
            <h4>{language === 'zh' ? '科技与人工智能' : 'Science, Tech & AI'}</h4>
            <div className="kv-list">
              <div><span>{language === 'zh' ? '研发投入占GDP (WDI)' : 'R&D % GDP (WDI)'} ({obs('rdPctGdp').year ?? '-'})</span><strong>{formatPercent(obs('rdPctGdp').value, language, 2)}</strong></div>
              <div><span>{language === 'zh' ? '互联网普及率 (WDI)' : 'Internet Users %'} ({obs('internetPct').year ?? '-'})</span><strong>{formatPercent(obs('internetPct').value, language)}</strong></div>
              <div><span>{language === 'zh' ? 'AI采用率 (实验指标)' : 'AI Adoption (Exp. Index)'}</span><strong>{sim.aiAdoptionPct.toFixed(1)} / 100</strong></div>
              <div><span>{language === 'zh' ? '自动化程度 (实验指标)' : 'Automation (Exp. Index)'}</span><strong>{sim.automationPct.toFixed(1)}%</strong></div>
              <div><span>{language === 'zh' ? '全要素生产率指数' : 'TFP Index (2025=100)'}</span><strong>{sim.tfpIndex.toFixed(1)}</strong></div>
            </div>
          </div>

          <div className="glass-card">
            <h4>{language === 'zh' ? '能源、气候与公共服务' : 'Energy, Climate & Human Capital'}</h4>
            <div className="kv-list">
              <div><span>{language === 'zh' ? '能源需求 (一次能源代理)' : 'Primary Energy Demand'}</span><strong>{sim.energyDemandTWh.toFixed(1)} TWh</strong></div>
              <div><span>{language === 'zh' ? '能源占比 (化/核/水/风光)' : 'Mix (Fos/Nuc/Hyd/SW)'}</span><strong>{sim.energyMix.fossilPct.toFixed(0)}% / {sim.energyMix.nuclearPct.toFixed(0)}% / {sim.energyMix.hydroPct.toFixed(0)}% / {sim.energyMix.solarWindOtherPct.toFixed(0)}%</strong></div>
              <div><span>{language === 'zh' ? 'CO₂ 排放' : 'CO₂ Emissions'}</span><strong>{sim.co2Mt.toFixed(1)} Mt</strong></div>
              <div><span>{language === 'zh' ? '气候风险 / 水资源压力 (模型)' : 'Climate / Water Risk (Model)'}</span><strong>{sim.climateRiskIndex.toFixed(1)} / {sim.waterStressIndex.toFixed(1)}</strong></div>
              <div><span>{language === 'zh' ? '教育 / 医疗支出占GDP (WDI)' : 'Edu / Health % GDP (WDI)'}</span><strong>{formatPercent(obs('eduPctGdp').value, language)} / {formatPercent(obs('healthPctGdp').value, language)}</strong></div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'compare' && (
        <div className="compare-layout">
          <div className="glass-card">
            <div className="compare-chips">
              <span>{language === 'zh' ? '已选对比国家：' : 'Compared Countries: '}</span>
              {['CHN', 'USA', 'IND', 'JPN', 'DEU', 'GBR', 'FRA', 'CAN', 'AUS', 'BRA'].map((iso) => {
                const c = COUNTRY_BY_ISO3[iso];
                if (!c) return null;
                const active = comparisonIso3s.includes(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    className={`chip-btn ${active ? 'active' : ''}`}
                    onClick={() => onToggleCompare(iso)}
                  >
                    {language === 'zh' ? c.nameZh : c.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="charts-2col">
            <div className="glass-card">
              <h4>{language === 'zh' ? '实际GDP推演轨迹对比 (2015不变价)' : 'Real GDP Trajectory Comparison'}</h4>
              <EChartBox option={compareLineOption as echarts.EChartsOption} height={310} theme={theme} />
            </div>
            <div className="glass-card">
              <h4>
                {language === 'zh'
                  ? `标准化多维能力雷达 (${yearState.year}年 · 0-100统一标度)`
                  : `Normalized 0-100 Profile Radar (${yearState.year})`}
              </h4>
              <EChartBox option={compareRadarOption as echarts.EChartsOption} height={310} theme={theme} />
            </div>
          </div>
        </div>
      )}

      {subTab === 'rankings' && (
        <div className="glass-card">
          <div className="rankings-toolbar">
            <div className="search-inline">
              <Search size={14} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={language === 'zh' ? '筛选国家/代码...' : 'Filter country/ISO3...'}
              />
            </div>

            <select className="glass-select" value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
              <option value="ALL">{language === 'zh' ? '全部地区' : 'All Regions'}</option>
              {regions.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>

            <select className="glass-select" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
              <option value="gdpRealUsd">{language === 'zh' ? '按实际GDP排序' : 'Sort: Real GDP'}</option>
              <option value="gdpPerCapitaUsd">{language === 'zh' ? '按人均GDP排序' : 'Sort: GDP/Capita'}</option>
              <option value="population">{language === 'zh' ? '按人口排序' : 'Sort: Population'}</option>
              <option value="gdpGrowthPct">{language === 'zh' ? '按经济增长率排序' : 'Sort: GDP Growth'}</option>
              <option value="nonFossil">{language === 'zh' ? '按非化石能源占比排序' : 'Sort: Clean Energy %'}</option>
              <option value="co2Mt">{language === 'zh' ? '按CO₂排放排序' : 'Sort: CO₂ Emissions'}</option>
              <option value="aiAdoptionPct">{language === 'zh' ? '按AI实验指数排序' : 'Sort: AI Exp. Index'}</option>
            </select>

            <span className={`data-class-badge ${clsBadge.color}`}>{clsBadge.label}</span>

            <button type="button" className="btn-secondary" onClick={() => exportCountryRankingsCsv(yearState, language)}>
              <Download size={14} />
              <span>CSV</span>
            </button>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{language === 'zh' ? '国家/地区' : 'Country'}</th>
                  <th>{language === 'zh' ? '人口' : 'Population'}</th>
                  <th>{language === 'zh' ? '实际GDP (2015$)' : 'Real GDP'}</th>
                  <th>{language === 'zh' ? '人均GDP' : 'GDP/Cap'}</th>
                  <th>{language === 'zh' ? '增速' : 'Growth'}</th>
                  <th>{language === 'zh' ? '非化石占比' : 'Clean %'}</th>
                  <th>CO₂ (Mt)</th>
                  <th>AI (Exp)</th>
                </tr>
              </thead>
              <tbody>
                {rankedRows.slice(0, 60).map((r, idx) => (
                  <tr
                    key={r.country.iso3}
                    className={r.country.iso3 === activeIso3 ? 'row-selected' : ''}
                    onClick={() => {
                      onSelectCountry(r.country.iso3);
                      setSubTab('dossier');
                    }}
                  >
                    <td className="mono-num">{idx + 1}</td>
                    <td>
                      <strong>{language === 'zh' ? r.country.nameZh : r.country.nameEn}</strong>{' '}
                      <small className="iso-pill">{r.country.iso3}</small>
                    </td>
                    <td className="mono-num">{r.sim && r.sim.population > 0 ? formatNumber(r.sim.population, language) : t.noData}</td>
                    <td className="mono-num">{r.sim && r.sim.gdpRealUsd > 0 ? formatCurrency(r.sim.gdpRealUsd, language) : t.noData}</td>
                    <td className="mono-num">{r.sim && r.sim.gdpPerCapitaUsd > 0 ? formatCurrency(r.sim.gdpPerCapitaUsd, language, 0) : t.noData}</td>
                    <td className="mono-num">{r.sim ? `${r.sim.gdpGrowthPct.toFixed(2)}%` : t.noData}</td>
                    <td className="mono-num">{r.sim ? `${r.nonFossil.toFixed(1)}%` : t.noData}</td>
                    <td className="mono-num">{r.sim ? r.sim.co2Mt.toFixed(1) : t.noData}</td>
                    <td className="mono-num">{r.sim ? r.sim.aiAdoptionPct.toFixed(1) : t.noData}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
