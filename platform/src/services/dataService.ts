import coreDataRaw from '../data/world_data_core.json';
import { CountryRecord, IndicatorProvenance, SimulationEvent } from '../types/genesis';

interface CoreDataPayload {
  provenance: {
    institution: string;
    url: string;
    apiUrl: string;
    license: string;
    retrievedAt: string;
    yearRange: string;
    missingValuePolicy: string;
    indicators: Record<string, { id: string; nameEn: string; nameZh: string; unit: string }>;
  };
  worldHistory: Record<string, Record<string, number>>;
  countries: CountryRecord[];
  anchors: Record<string, Record<string, Record<string, number>>>;
}

const coreData = coreDataRaw as CoreDataPayload;

let fullHistoryCache: Record<string, Record<string, Record<string, number>>> | null = null;
let fullHistoryLoading: Promise<void> | null = null;

export const DATA_PROVENANCE = coreData.provenance;
export const COUNTRIES: CountryRecord[] = coreData.countries;
export const COUNTRY_BY_ISO3: Record<string, CountryRecord> = Object.fromEntries(
  COUNTRIES.map((c) => [c.iso3, c])
);
export const COUNTRY_BY_NUMERIC: Record<string, CountryRecord> = Object.fromEntries(
  COUNTRIES.filter((c) => c.isoNumeric).map((c) => [c.isoNumeric, c])
);

export const WORLD_HISTORY: Record<string, Record<string, number>> = coreData.worldHistory;

export function getIndicatorProvenance(key: string): IndicatorProvenance | null {
  const ind = coreData.provenance.indicators[key];
  if (!ind) return null;
  return {
    ...ind,
    institution: coreData.provenance.institution,
    url: `${coreData.provenance.url}indicator/${ind.id}`,
    license: coreData.provenance.license,
  };
}

/**
 * Loads full 1960-2024 annual resolution JSON asynchronously without blocking first paint.
 */
export async function ensureFullHistoryLoaded(): Promise<boolean> {
  if (fullHistoryCache) return true;
  if (fullHistoryLoading) {
    await fullHistoryLoading;
    return fullHistoryCache !== null;
  }
  fullHistoryLoading = (async () => {
    try {
      const resp = await fetch('/data/world_history_full.json');
      if (!resp.ok) return;
      const json = (await resp.json()) as {
        series?: Record<string, Record<string, Record<string, number>>>;
      };
      if (json && json.series) {
        fullHistoryCache = json.series;
      }
    } catch {
      // Offline or test environment fallback to embedded anchors
    }
  })();
  await fullHistoryLoading;
  return fullHistoryCache !== null;
}

/**
 * Returns verified historical observation for a country, indicator, and year.
 * Returns null if no observation is available (never fabricates zero).
 */
export function getCountryHistoricalValue(
  iso3: string,
  indicatorKey: string,
  year: number
): { value: number | null; exactYear: number | null; isInterpolated: boolean } {
  const yearStr = String(year);
  const fullSeries = fullHistoryCache?.[iso3]?.[indicatorKey];
  if (fullSeries) {
    if (fullSeries[yearStr] !== undefined) {
      return { value: fullSeries[yearStr], exactYear: year, isInterpolated: false };
    }
    // Find nearest prior verified year within 3 years without fabricating distant data
    for (let offset = 1; offset <= 3; offset++) {
      const prior = fullSeries[String(year - offset)];
      if (prior !== undefined) {
        return { value: prior, exactYear: year - offset, isInterpolated: false };
      }
    }
  }

  const anchorSeries = coreData.anchors[iso3]?.[indicatorKey];
  if (anchorSeries) {
    if (anchorSeries[yearStr] !== undefined) {
      return { value: anchorSeries[yearStr], exactYear: year, isInterpolated: false };
    }
    const years = Object.keys(anchorSeries).map(Number).sort((a, b) => a - b);
    if (years.length >= 2 && year >= years[0] && year <= years[years.length - 1]) {
      let lo = years[0];
      let hi = years[years.length - 1];
      for (let i = 0; i < years.length - 1; i++) {
        if (years[i] <= year && year <= years[i + 1]) {
          lo = years[i];
          hi = years[i + 1];
          break;
        }
      }
      if (hi > lo && hi - lo <= 10) {
        const t = (year - lo) / (hi - lo);
        const v = anchorSeries[String(lo)] * (1 - t) + anchorSeries[String(hi)] * t;
        return { value: v, exactYear: null, isInterpolated: true };
      }
    }
  }

  // Fallback to latest if requested year is 2024-2025 and latest is >= 2021
  const c = COUNTRY_BY_ISO3[iso3];
  const latestVal = c?.latest[indicatorKey];
  const latestYr = c?.latestYears[indicatorKey];
  if (latestVal !== undefined && latestYr !== undefined && year >= 2022 && latestYr >= 2020) {
    return { value: latestVal, exactYear: latestYr, isInterpolated: false };
  }

  return { value: null, exactYear: null, isInterpolated: false };
}

export function getWorldHistoricalValue(indicatorKey: string, year: number): number | null {
  const ym = WORLD_HISTORY[indicatorKey];
  if (!ym) return null;
  if (ym[String(year)] !== undefined) return ym[String(year)];
  for (let offset = 1; offset <= 3; offset++) {
    if (ym[String(year - offset)] !== undefined) return ym[String(year - offset)];
  }
  return null;
}

export function getLatestAvailableValue(
  country: CountryRecord,
  indicatorKey: string
): { value: number | null; year: number | null } {
  const val = country.latest[indicatorKey];
  const yr = country.latestYears[indicatorKey];
  if (val === undefined || yr === undefined || !Number.isFinite(val)) {
    return { value: null, year: null };
  }
  return { value: val, year: yr };
}

export const HISTORICAL_EVENTS: SimulationEvent[] = [
  {
    id: 'hist-1960',
    year: 1960,
    type: 'historical',
    category: 'demographics',
    titleZh: '世界人口突破30亿',
    titleEn: 'Global Population Reaches 3 Billion',
    descriptionZh: '战后医疗卫生普及与婴儿死亡率下降推动全球人口进入高速增长期。',
    descriptionEn: 'Post-war public health expansion and declining infant mortality accelerated global population growth.',
    triggerConditionZh: '联合国与世界银行历史人口统计突破 30.3 亿。',
    triggerConditionEn: 'UN / World Bank historical statistics cross 3.03 billion.',
    relatedVariables: ['pop', 'lifeExp'],
    source: 'World Bank SP.POP.TOTL / UN WPP',
  },
  {
    id: 'hist-1978',
    year: 1978,
    type: 'historical',
    category: 'economy',
    titleZh: '中国开启改革开放',
    titleEn: 'China Initiates Economic Reform & Opening-Up',
    descriptionZh: '东亚工业化与全球制造业供应链重构的重要历史节点。',
    descriptionEn: 'Landmark structural shift reshaping East Asian industrialization and global trade networks.',
    countryIso3: 'CHN',
    triggerConditionZh: '历史政策里程碑事件。',
    triggerConditionEn: 'Verified historical economic policy milestone.',
    relatedVariables: ['gdpReal', 'tradePctGdp', 'urbanPct'],
    source: 'World Bank WDI / Historical Archive',
  },
  {
    id: 'hist-1991',
    year: 1991,
    type: 'historical',
    category: 'ai_tech',
    titleZh: '万维网向公众开放',
    titleEn: 'World Wide Web Opens to the Public',
    descriptionZh: '全球数字连接与信息基础设施进入指数级普及阶段。',
    descriptionEn: 'Catalyst for exponential global digital connectivity and knowledge diffusion.',
    triggerConditionZh: 'CERN 公开释放万维网协议标准。',
    triggerConditionEn: 'CERN publicly releases WWW protocols.',
    relatedVariables: ['internetPct', 'rdPctGdp'],
    source: 'CERN / ITU / World Bank IT.NET.USER.ZS',
  },
  {
    id: 'hist-2015',
    year: 2015,
    type: 'historical',
    category: 'climate',
    titleZh: '《巴黎协定》达成',
    titleEn: 'Paris Climate Agreement Adopted',
    descriptionZh: '全球近200个缔约方确立将全球平均温升控制在远低于2°C并努力限制在1.5°C以内的框架。',
    descriptionEn: 'Nearly 200 parties established a multilateral framework to limit warming well below 2°C and pursue 1.5°C.',
    triggerConditionZh: 'COP21 联合国气候变化大会正式通过。',
    triggerConditionEn: 'Adopted at UNFCCC COP21.',
    relatedVariables: ['co2Mt', 'renewFinalPct'],
    source: 'UNFCCC',
  },
  {
    id: 'hist-2020',
    year: 2020,
    type: 'historical',
    category: 'economy',
    titleZh: '全球公共卫生冲击与供应链重构',
    titleEn: 'Global Pandemic Shock & Supply Chain Reset',
    descriptionZh: '全球实际GDP出现自二战后罕见收缩，加速数字化与远程协作普及。',
    descriptionEn: 'Rare global real GDP contraction accompanied by accelerated digital transformation.',
    triggerConditionZh: '世界银行2020年全球GDP增长率录得负值。',
    triggerConditionEn: 'World Bank 2020 global GDP growth recorded negative.',
    relatedVariables: ['gdpGrowth', 'internetPct', 'tradePctGdp'],
    source: 'World Bank NY.GDP.MKTP.KD.ZG',
  },
  {
    id: 'hist-2022',
    year: 2022,
    type: 'historical',
    category: 'demographics',
    titleZh: '世界人口达到80亿里程碑',
    titleEn: 'World Population Crosses 8 Billion',
    descriptionZh: '联合国统计确认全球人口突破80亿，同时多个人口大国生育率低于更替水平。',
    descriptionEn: 'UN confirmed 8 billion global population milestone amid sub-replacement fertility in major economies.',
    triggerConditionZh: '世界银行/联合国2022年人口统计约80亿。',
    triggerConditionEn: 'UN / World Bank 2022 population reaches ~8.0B.',
    relatedVariables: ['pop', 'fertility'],
    source: 'UN WPP / World Bank SP.POP.TOTL',
  },
];
