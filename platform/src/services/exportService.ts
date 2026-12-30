import { zipSync, strToU8 } from 'fflate';
import { GlobalSimulationState, Language, PolicyParameters, SimulationResult } from '../types/genesis';
import { COUNTRIES, COUNTRY_BY_ISO3, DATA_PROVENANCE } from './dataService';
import { formatCurrency, formatNumber } from '../i18n/translations';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSimulationCsv(result: SimulationResult): string {
  const headers = [
    'Year',
    'Classification',
    'Total_Population_Persons',
    'Pop_0_14',
    'Pop_15_64',
    'Pop_65Plus',
    'Global_Real_GDP_USD2015',
    'Global_GDP_Per_Capita_USD2015',
    'Global_GDP_Growth_Pct',
    'Global_Energy_TWh',
    'Fossil_Pct',
    'Nuclear_Pct',
    'Hydro_Pct',
    'SolarWindOther_Pct',
    'Global_CO2_Gt',
    'Cumulative_CO2_Gt_1850',
    'Atmospheric_CO2_ppm',
    'Temp_Anomaly_C',
    'Temp_Low_C',
    'Temp_High_C',
    'AI_Exp_Index',
    'Urbanization_Pct',
  ];
  const rows = result.yearlyStates.map((s) =>
    [
      s.year,
      s.classification,
      Math.round(s.totalPopulation),
      Math.round(s.pop0_14),
      Math.round(s.pop15_64),
      Math.round(s.pop65Plus),
      s.globalGdpRealUsd.toFixed(0),
      s.globalGdpPerCapitaUsd.toFixed(2),
      s.globalGdpGrowthPct.toFixed(3),
      s.globalEnergyTWh.toFixed(1),
      s.globalEnergyMix.fossilPct.toFixed(2),
      s.globalEnergyMix.nuclearPct.toFixed(2),
      s.globalEnergyMix.hydroPct.toFixed(2),
      s.globalEnergyMix.solarWindOtherPct.toFixed(2),
      s.globalCo2Gt.toFixed(3),
      s.cumulativeCo2GtFrom1850.toFixed(1),
      s.atmosphericCo2Ppm.toFixed(1),
      s.tempAnomalyC.toFixed(3),
      s.tempUncertaintyLowC.toFixed(3),
      s.tempUncertaintyHighC.toFixed(3),
      s.globalAiIndex.toFixed(2),
      s.globalUrbanizationPct.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
}

export function exportSimulationCsv(result: SimulationResult): void {
  const csv = buildSimulationCsv(result);
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `genesis_${result.scenarioId}_${result.startYear}-${result.endYear}.csv`);
}

export function exportCountryRankingsCsv(state: GlobalSimulationState, lang: Language): void {
  const headers = [
    'ISO3',
    lang === 'zh' ? '国家/地区(中文)' : 'Country_ZH',
    'Country_EN',
    'Year',
    'Classification',
    'Population',
    'GDP_Real_USD2015',
    'GDP_Per_Capita_USD2015',
    'GDP_Growth_Pct',
    'Energy_TWh',
    'Fossil_Pct',
    'NonFossil_Pct',
    'CO2_Mt',
    'AI_Exp_Index',
  ];
  const rows = COUNTRIES.map((c) => {
    const s = state.countries[c.iso3];
    if (!s) return null;
    return [
      c.iso3,
      c.nameZh,
      c.nameEn,
      state.year,
      state.classification,
      Math.round(s.population),
      s.gdpRealUsd.toFixed(0),
      s.gdpPerCapitaUsd.toFixed(2),
      s.gdpGrowthPct.toFixed(2),
      s.energyDemandTWh.toFixed(2),
      s.energyMix.fossilPct.toFixed(2),
      (100 - s.energyMix.fossilPct).toFixed(2),
      s.co2Mt.toFixed(2),
      s.aiAdoptionPct.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
  }).filter(Boolean);
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `genesis_countries_${state.year}.csv`);
}

export function exportScenarioJson(
  result: SimulationResult,
  parameters: PolicyParameters
): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'GENESIS — 创世纪',
    modelVersion: result.modelVersion,
    scenarioId: result.scenarioId,
    seed: result.seed,
    disclaimer: 'Future trajectories are conditional model simulations under explicit assumptions, not factual predictions.',
    provenance: DATA_PROVENANCE,
    parameters,
    summaryMilestones: result.yearlyStates.filter((s) => s.year % 5 === 0 || s.year === result.endYear),
    events: result.events,
  };
  const jsonStr = JSON.stringify(payload, null, 2);
  triggerDownload(new Blob([jsonStr], { type: 'application/json;charset=utf-8' }), `genesis_scenario_${result.scenarioId}.json`);
}

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a valid, zero-dependency Office Open XML (.xlsx) workbook using fflate ZIP compression.
 */
export function buildXlsxBlob(result: SimulationResult, lang: Language): Blob {
  const headers = [
    lang === 'zh' ? '年份' : 'Year',
    lang === 'zh' ? '数据类别' : 'Classification',
    lang === 'zh' ? '世界人口(人)' : 'Population',
    lang === 'zh' ? '全球实际GDP(2015美元)' : 'Global Real GDP (2015 USD)',
    lang === 'zh' ? '人均GDP(美元)' : 'GDP per Capita (USD)',
    lang === 'zh' ? '一次能源(TWh)' : 'Primary Energy (TWh)',
    lang === 'zh' ? '化石能源(%)' : 'Fossil (%)',
    lang === 'zh' ? '非化石能源(%)' : 'Non-Fossil (%)',
    lang === 'zh' ? 'CO2排放(Gt)' : 'CO2 (Gt)',
    lang === 'zh' ? '温升(°C)' : 'Warming (°C)',
    lang === 'zh' ? 'AI实验指数' : 'AI Exp. Index',
  ];

  const rowsXml = [
    `<row r="1">${headers
      .map((h) => `<c t="inlineStr"><is><t>${xmlEscape(h)}</t></is></c>`)
      .join('')}</row>`,
    ...result.yearlyStates.map((s, idx) => {
      const rIdx = idx + 2;
      const nonFossil = 100 - s.globalEnergyMix.fossilPct;
      return `<row r="${rIdx}">
        <c t="n"><v>${s.year}</v></c>
        <c t="inlineStr"><is><t>${xmlEscape(s.classification)}</t></is></c>
        <c t="n"><v>${Math.round(s.totalPopulation)}</v></c>
        <c t="n"><v>${Math.round(s.globalGdpRealUsd)}</v></c>
        <c t="n"><v>${s.globalGdpPerCapitaUsd.toFixed(2)}</v></c>
        <c t="n"><v>${s.globalEnergyTWh.toFixed(2)}</v></c>
        <c t="n"><v>${s.globalEnergyMix.fossilPct.toFixed(2)}</v></c>
        <c t="n"><v>${nonFossil.toFixed(2)}</v></c>
        <c t="n"><v>${s.globalCo2Gt.toFixed(3)}</v></c>
        <c t="n"><v>${s.tempAnomalyC.toFixed(3)}</v></c>
        <c t="n"><v>${s.globalAiIndex.toFixed(2)}</v></c>
      </row>`;
    }),
  ].join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="GENESIS_Simulation" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const zipped = zipSync({
    '[Content_Types].xml': strToU8(contentTypesXml),
    '_rels/.rels': strToU8(rootRelsXml),
    'xl/workbook.xml': strToU8(workbookXml),
    'xl/_rels/workbook.xml.rels': strToU8(wbRelsXml),
    'xl/worksheets/sheet1.xml': strToU8(sheetXml),
  });
  return new Blob([zipped], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportSimulationXlsx(result: SimulationResult, lang: Language): void {
  const blob = buildXlsxBlob(result, lang);
  triggerDownload(blob, `genesis_${result.scenarioId}_${result.startYear}-${result.endYear}.xlsx`);
}

export function generateReportHtml(
  reportTitle: string,
  result: SimulationResult,
  currentState: GlobalSimulationState,
  selectedIso3: string | null,
  lang: Language
): string {
  const safeTitle = xmlEscape(reportTitle);
  const safeScenario = xmlEscape(result.scenarioId);
  const c = selectedIso3 ? COUNTRY_BY_ISO3[selectedIso3] : null;
  const cs = selectedIso3 ? currentState.countries[selectedIso3] : null;
  const nonFossil = 100 - currentState.globalEnergyMix.fossilPct;
  const countryBlock =
    c && cs
      ? `<section>
          <h2>${lang === 'zh' ? `重点观察国家：${xmlEscape(c.nameZh)} (${xmlEscape(c.iso3)})` : `Focus Country: ${xmlEscape(c.nameEn)} (${xmlEscape(c.iso3)})`}</h2>
          <ul>
            <li>${lang === 'zh' ? '模拟人口' : 'Simulated Population'}: ${formatNumber(cs.population, lang)}</li>
            <li>${lang === 'zh' ? '模拟实际GDP (2015不变价)' : 'Simulated Real GDP'}: ${formatCurrency(cs.gdpRealUsd, lang)}</li>
            <li>${lang === 'zh' ? '人均GDP' : 'GDP per Capita'}: ${formatCurrency(cs.gdpPerCapitaUsd, lang, 0)}</li>
            <li>${lang === 'zh' ? '非化石能源占比' : 'Non-Fossil Share'}: ${(100 - cs.energyMix.fossilPct).toFixed(1)}%</li>
            <li>${lang === 'zh' ? 'CO₂ 排放' : 'CO₂ Emissions'}: ${cs.co2Mt.toFixed(1)} Mt</li>
          </ul>
        </section>`
      : '';

  return `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif; color: #111827; padding: 32px; max-width: 860px; margin: 0 auto; line-height: 1.65; }
  h1 { font-size: 24px; border-bottom: 2px solid #0ea5e9; padding-bottom: 8px; }
  h2 { font-size: 17px; margin-top: 22px; color: #0f172a; }
  .meta { background: #f1f5f9; padding: 12px 16px; border-radius: 6px; font-size: 13px; margin-bottom: 18px; }
  .warn { background: #fef3c7; border-left: 4px solid #d97706; padding: 10px 14px; font-size: 13px; margin: 16px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
  th { background: #f8fafc; }
</style>
</head>
<body>
  <h1>GENESIS — ${safeTitle}</h1>
  <div class="meta">
    <div><strong>${lang === 'zh' ? '生成时间' : 'Generated'}:</strong> ${new Date().toISOString()}</div>
    <div><strong>${lang === 'zh' ? '情景与随机种子' : 'Scenario & Seed'}:</strong> ${safeScenario} (seed=${result.seed}, model=${result.modelVersion})</div>
    <div><strong>${lang === 'zh' ? '研究年份' : 'Target Year'}:</strong> ${currentState.year}</div>
    <div><strong>${lang === 'zh' ? '基线数据来源' : 'Baseline Provenance'}:</strong> ${DATA_PROVENANCE.institution} (${DATA_PROVENANCE.license})</div>
  </div>
  <div class="warn">
    ${lang === 'zh'
      ? '免责声明：本报告中的未来年份数值为基于显式假设的条件数学模拟结果（非事实预测），不构成对真实世界未来状态的确定性承诺。'
      : 'Disclaimer: Future-year values are conditional mathematical simulation outputs under explicit assumptions, not factual predictions.'}
  </div>
  <h2>${lang === 'zh' ? '全球核心指标快照' : 'Global Core Snapshot'}</h2>
  <table>
    <tr><th>${lang === 'zh' ? '指标' : 'Metric'}</th><th>${lang === 'zh' ? '数值' : 'Value'}</th></tr>
    <tr><td>${lang === 'zh' ? '世界人口' : 'World Population'}</td><td>${formatNumber(currentState.totalPopulation, lang)}</td></tr>
    <tr><td>${lang === 'zh' ? '全球实际GDP (2015不变价)' : 'Global Real GDP (2015 USD)'}</td><td>${formatCurrency(currentState.globalGdpRealUsd, lang)}</td></tr>
    <tr><td>${lang === 'zh' ? '全球平均温升 (vs 1850-1900)' : 'Global Warming (vs 1850-1900)'}</td><td>+${currentState.tempAnomalyC.toFixed(2)} °C (${currentState.tempUncertaintyLowC.toFixed(2)} ~ ${currentState.tempUncertaintyHighC.toFixed(2)} °C)</td></tr>
    <tr><td>${lang === 'zh' ? '全球一次能源需求' : 'Primary Energy Demand'}</td><td>${currentState.globalEnergyTWh.toFixed(0)} TWh</td></tr>
    <tr><td>${lang === 'zh' ? '非化石能源占比' : 'Non-Fossil Energy Share'}</td><td>${nonFossil.toFixed(1)}%</td></tr>
    <tr><td>${lang === 'zh' ? '全球二氧化碳排放' : 'Global CO₂ Emissions'}</td><td>${currentState.globalCo2Gt.toFixed(2)} GtCO₂</td></tr>
    <tr><td>${lang === 'zh' ? 'AI发展实验指数' : 'AI Experimental Index'}</td><td>${currentState.globalAiIndex.toFixed(1)} / 100</td></tr>
  </table>
  ${countryBlock}
  <h2>${lang === 'zh' ? '模型局限性与不确定性' : 'Model Limitations & Uncertainty'}</h2>
  <p>${lang === 'zh'
    ? '1. 气候温升基于简化TCRE瞬态响应模型，未包含地球系统复杂反馈（如永久冻土甲烷突变）。2. 人口采用三年龄队列转移，未精细刻画单岁龄波动。3. 长期（2050-2200）轨迹高度依赖技术扩散与政策连续性假设。'
    : '1. Warming uses a reduced-complexity TCRE response model excluding complex tipping points. 2. Demographics uses 3 age cohorts. 3. Long-run trajectories depend heavily on policy continuity and technology diffusion assumptions.'}</p>
</body>
</html>`;
}
