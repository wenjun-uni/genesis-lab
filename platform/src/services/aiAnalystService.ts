import { AIProviderConfig, GlobalSimulationState, Language, PolicyParameters, SimulationResult } from '../types/genesis';
import { COUNTRY_BY_ISO3 } from './dataService';
import { PRESET_SCENARIOS } from '../engine/scenarios';
import { formatCurrency, formatNumber } from '../i18n/translations';

export interface AnalystResponse {
  text: string;
  mode: 'local' | 'external';
  providerLabel: string;
  error?: string;
}

/**
 * Generates an accurate, grounded local analytical response derived strictly
 * from the active simulation state, selected country, and parameters — never pretending to be an external LLM.
 */
export function buildLocalAnalyticalResponse(
  query: string,
  lang: Language,
  result: SimulationResult,
  currentState: GlobalSimulationState,
  selectedIso3: string | null,
  parameters: PolicyParameters
): string {
  const q = query.toLowerCase();
  const scenario = PRESET_SCENARIOS.find((s) => s.id === result.scenarioId);
  const scenarioName = scenario ? (lang === 'zh' ? scenario.nameZh : scenario.nameEn) : result.scenarioId;
  const nonFossil = 100 - currentState.globalEnergyMix.fossilPct;
  const baseState = result.yearlyStates[0];
  const endState = result.yearlyStates[result.yearlyStates.length - 1];

  const selectedCountry = selectedIso3 ? COUNTRY_BY_ISO3[selectedIso3] : null;
  const selectedSim = selectedIso3 ? currentState.countries[selectedIso3] : null;

  const header =
    lang === 'zh'
      ? `【本地数据分析模式 · 未调用外部AI模型】\n基于当前模拟状态（情景「${scenarioName}」，目标年份 ${currentState.year} 年，随机种子 ${result.seed}）：`
      : `[Local Analytical Mode · No External LLM Active]\nBased on live simulation state (Scenario "${scenarioName}", Year ${currentState.year}, Seed ${result.seed}):`;

  const lines: string[] = [header, ''];

  // Demographics query
  if (/人口|生育|老龄|population|fertility|aging|demograph/.test(q)) {
    const popGrowthRatio = ((currentState.totalPopulation - baseState.totalPopulation) / Math.max(1, baseState.totalPopulation)) * 100;
    const agingShare = (currentState.pop65Plus / Math.max(1, currentState.totalPopulation)) * 100;
    if (lang === 'zh') {
      lines.push(`• **人口趋势解析**：全球人口在 ${currentState.year} 年模拟值为 **${formatNumber(currentState.totalPopulation, 'zh')}**（较2025年基准变化 ${popGrowthRatio >= 0 ? '+' : ''}${popGrowthRatio.toFixed(1)}%）。`);
      lines.push(`• **结构老龄化**：65岁及以上人口占比达到 **${agingShare.toFixed(1)}%**，15-64岁劳动年龄人口为 ${formatNumber(currentState.pop15_64, 'zh')}。`);
      lines.push(`• **驱动机制**：当前生育支持政策强度为 ${(parameters.fertilitySupport * 100).toFixed(0)}%，医疗投入为 ${(parameters.healthcareInvestment * 100).toFixed(0)}%。随着城市化率升至 ${currentState.globalUrbanizationPct.toFixed(1)}%，内生生育率收敛推动增长放缓。`);
    } else {
      lines.push(`• **Demographic Trajectory**: Modeled global population in ${currentState.year} is **${formatNumber(currentState.totalPopulation, 'en')}** (${popGrowthRatio >= 0 ? '+' : ''}${popGrowthRatio.toFixed(1)}% vs 2025).`);
      lines.push(`• **Aging Structure**: Age 65+ share reaches **${agingShare.toFixed(1)}%**; working-age cohort (15-64) is ${formatNumber(currentState.pop15_64, 'en')}.`);
      lines.push(`• **Causal Drivers**: Fertility support=${(parameters.fertilitySupport * 100).toFixed(0)}%, healthcare=${(parameters.healthcareInvestment * 100).toFixed(0)}%, urbanization=${currentState.globalUrbanizationPct.toFixed(1)}%.`);
    }
  }

  // Climate & Energy query
  if (/气候|碳|能源|清洁|温|climate|energy|carbon|co2|clean|warm/.test(q)) {
    if (lang === 'zh') {
      lines.push(`• **能源结构与碳排**：${currentState.year} 年全球一次能源需求为 **${currentState.globalEnergyTWh.toFixed(0)} TWh**，其中非化石能源占比 **${nonFossil.toFixed(1)}%**（化石 ${currentState.globalEnergyMix.fossilPct.toFixed(1)}% / 核能 ${currentState.globalEnergyMix.nuclearPct.toFixed(1)}% / 水电 ${currentState.globalEnergyMix.hydroPct.toFixed(1)}% / 风光等 ${currentState.globalEnergyMix.solarWindOtherPct.toFixed(1)}%）。`);
      lines.push(`• **气候温升估算**：年排放 **${currentState.globalCo2Gt.toFixed(2)} GtCO₂**，自1850年累计排放 **${currentState.cumulativeCo2GtFrom1850.toFixed(0)} GtCO₂**，简化TCRE模型温升为 **+${currentState.tempAnomalyC.toFixed(2)}°C**（不确定性区间 +${currentState.tempUncertaintyLowC.toFixed(2)}°C ~ +${currentState.tempUncertaintyHighC.toFixed(2)}°C）。`);
      lines.push(`• **政策杠杆**：清洁能源投资 ${(parameters.cleanEnergyInvestment * 100).toFixed(0)}%，碳税 **$${parameters.carbonTaxUsdPerTon}/tCO₂**，化石能源依赖度 ${(parameters.fossilReliancePolicy * 100).toFixed(0)}%。`);
    } else {
      lines.push(`• **Energy Mix & Emissions**: Primary demand is **${currentState.globalEnergyTWh.toFixed(0)} TWh** with **${nonFossil.toFixed(1)}%** non-fossil share.`);
      lines.push(`• **Warming Estimate**: Annual CO₂ **${currentState.globalCo2Gt.toFixed(2)} Gt**, cumulative **${currentState.cumulativeCo2GtFrom1850.toFixed(0)} GtCO₂**, TCRE warming **+${currentState.tempAnomalyC.toFixed(2)}°C** (band +${currentState.tempUncertaintyLowC.toFixed(2)}°C to +${currentState.tempUncertaintyHighC.toFixed(2)}°C).`);
    }
  }

  // AI & Economy query
  if (/ai|人工智能|经济|gdp|自动化|中美|china|usa|growth|econom|risk|风险|报告|report/.test(q) || lines.length <= 2) {
    if (lang === 'zh') {
      lines.push(`• **宏观经济与AI影响**：${currentState.year} 年全球实际GDP为 **${formatCurrency(currentState.globalGdpRealUsd, 'zh')}**（年增速 ${currentState.globalGdpGrowthPct.toFixed(2)}%），AI采用实验指数为 **${currentState.globalAiIndex.toFixed(1)}/100**，自动化率 **${currentState.globalAutomationPct.toFixed(1)}%**。`);
      lines.push(`• **主要风险评估**：模型估算当前温升导致的宏观气候损害约占GDP的 **${currentState.globalClimateDamagePctGdp.toFixed(2)}%**；至 ${endState.year} 年模拟末期温升预计达 **+${endState.tempAnomalyC.toFixed(2)}°C**。`);
    } else {
      lines.push(`• **Macroeconomy & AI**: In ${currentState.year}, modeled global real GDP is **${formatCurrency(currentState.globalGdpRealUsd, 'en')}** (${currentState.globalGdpGrowthPct.toFixed(2)}%/yr), AI Experimental Index **${currentState.globalAiIndex.toFixed(1)}/100**, automation **${currentState.globalAutomationPct.toFixed(1)}%**.`);
      lines.push(`• **Risk Assessment**: Estimated climate damage drag is **${currentState.globalClimateDamagePctGdp.toFixed(2)}%** of GDP; end-of-horizon (${endState.year}) warming reaches **+${endState.tempAnomalyC.toFixed(2)}°C**.`);
    }
  }

  // Country comparison or selected country context
  if (/中美|中国|美国|china|usa|compare|对比/.test(q) || (selectedCountry && selectedSim)) {
    const chn = currentState.countries['CHN'];
    const usa = currentState.countries['USA'];
    if (/中美|中国.*美国|china.*usa/i.test(q) && chn && usa) {
      lines.push(
        lang === 'zh'
          ? `• **中美路径对比 (${currentState.year}年模拟)**：中国模拟GDP ${formatCurrency(chn.gdpRealUsd, 'zh')}（人均 ${formatCurrency(chn.gdpPerCapitaUsd, 'zh', 0)}，人口 ${formatNumber(chn.population, 'zh')}，非化石 ${(100 - chn.energyMix.fossilPct).toFixed(1)}%）；美国模拟GDP ${formatCurrency(usa.gdpRealUsd, 'zh')}（人均 ${formatCurrency(usa.gdpPerCapitaUsd, 'zh', 0)}，人口 ${formatNumber(usa.population, 'zh')}，非化石 ${(100 - usa.energyMix.fossilPct).toFixed(1)}%）。`
          : `• **China vs USA (${currentState.year} Simulated)**: China GDP ${formatCurrency(chn.gdpRealUsd, 'en')} (per-capita ${formatCurrency(chn.gdpPerCapitaUsd, 'en', 0)}, pop ${formatNumber(chn.population, 'en')}); USA GDP ${formatCurrency(usa.gdpRealUsd, 'en')} (per-capita ${formatCurrency(usa.gdpPerCapitaUsd, 'en', 0)}, pop ${formatNumber(usa.population, 'en')}).`
      );
    } else if (selectedCountry && selectedSim) {
      lines.push(
        lang === 'zh'
          ? `• **当前选中地区 (${selectedCountry.nameZh})**：人口 ${formatNumber(selectedSim.population, 'zh')}，实际GDP ${formatCurrency(selectedSim.gdpRealUsd, 'zh')}，非化石能源占比 ${(100 - selectedSim.energyMix.fossilPct).toFixed(1)}%，气候风险指数 ${selectedSim.climateRiskIndex.toFixed(1)}/100。`
          : `• **Selected Country (${selectedCountry.nameEn})**: Pop ${formatNumber(selectedSim.population, 'en')}, Real GDP ${formatCurrency(selectedSim.gdpRealUsd, 'en')}, Non-fossil ${(100 - selectedSim.energyMix.fossilPct).toFixed(1)}%, Climate Risk ${selectedSim.climateRiskIndex.toFixed(1)}/100.`
      );
    }
  }

  lines.push('');
  lines.push(
    lang === 'zh'
      ? '注：以上分析完全由本地数学模型状态实时计算生成，所有未来年份指标均属条件模拟而非事实预测。如需接入外部大语言模型（Gemini / OpenAI / Claude / DeepSeek），请在「15 系统设置」中自行配置并明确授权外发数据。'
      : 'Note: This analysis is computed strictly from live local model state; future metrics are conditional simulations, not factual forecasts. External LLMs (Gemini/OpenAI/Claude/DeepSeek) can be configured explicitly in Module 15 Settings.'
  );

  return lines.join('\n');
}

/**
 * Calls an external AI provider ONLY when the user has explicitly enabled external transmission
 * and supplied an API key for their session. Falls back safely on timeout or error.
 */
export async function queryGenesisAnalyst(
  userPrompt: string,
  config: AIProviderConfig,
  lang: Language,
  result: SimulationResult,
  currentState: GlobalSimulationState,
  selectedIso3: string | null,
  parameters: PolicyParameters
): Promise<AnalystResponse> {
  if (config.provider === 'local' || !config.allowExternalTransmission || !config.apiKeySessionOnly.trim()) {
    return {
      text: buildLocalAnalyticalResponse(userPrompt, lang, result, currentState, selectedIso3, parameters),
      mode: 'local',
      providerLabel: lang === 'zh' ? '本地数据分析模式' : 'Local Analytical Mode',
    };
  }

  const sanitizedPrompt = userPrompt.slice(0, 2000);
  const contextSummary = {
    year: currentState.year,
    scenarioId: result.scenarioId,
    globalPopulation: Math.round(currentState.totalPopulation),
    globalGdpRealUsd2015: Math.round(currentState.globalGdpRealUsd),
    tempAnomalyC: Number(currentState.tempAnomalyC.toFixed(2)),
    nonFossilPct: Number((100 - currentState.globalEnergyMix.fossilPct).toFixed(1)),
    globalCo2Gt: Number(currentState.globalCo2Gt.toFixed(2)),
    globalAiExpIndex: Number(currentState.globalAiIndex.toFixed(1)),
    selectedCountry: selectedIso3,
    policyParameters: parameters,
  };

  const systemInstruction =
    lang === 'zh'
      ? '你是 GENESIS（创世纪）全球文明数字孪生系统的智能分析师。必须严格依据提供的实时模拟状态 JSON 回答问题，明确区分历史统计与未来假设模拟，禁止将模拟结果表述为已证实的事实预测。'
      : 'You are GENESIS Intelligence. Answer strictly from the provided live simulation state JSON. Explicitly distinguish verified statistics from conditional simulations, never claiming future forecasts as proven facts.';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    if (config.provider === 'gemini') {
      const model = config.modelName || 'gemini-2.5-flash';
      const base = (config.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
      const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKeySessionOnly.trim())}`;
      const resp = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nState:\n${JSON.stringify(contextSummary)}\n\nQuestion:\n${sanitizedPrompt}` }],
            },
          ],
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty response from Gemini');
      return { text, mode: 'external', providerLabel: `Gemini (${model})` };
    }

    if (config.provider === 'anthropic') {
      const model = config.modelName || 'claude-3-5-sonnet-latest';
      const base = (config.baseUrl || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
      const resp = await fetch(`${base}/messages`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.apiKeySessionOnly.trim(),
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          system: systemInstruction,
          messages: [{ role: 'user', content: `State:\n${JSON.stringify(contextSummary)}\n\nQuestion:\n${sanitizedPrompt}` }],
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const text = json?.content?.[0]?.text;
      if (!text) throw new Error('Empty response from Anthropic');
      return { text, mode: 'external', providerLabel: `Anthropic (${model})` };
    }

    // OpenAI / DeepSeek / OpenAI-compatible custom endpoint
    const defaultBases: Record<string, string> = {
      openai: 'https://api.openai.com/v1',
      deepseek: 'https://api.deepseek.com/v1',
      custom: config.baseUrl || 'https://api.openai.com/v1',
    };
    const base = (config.baseUrl || defaultBases[config.provider]).replace(/\/+$/, '');
    const model = config.modelName || (config.provider === 'deepseek' ? 'deepseek-chat' : 'gpt-4o-mini');
    const resp = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKeySessionOnly.trim()}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: `State:\n${JSON.stringify(contextSummary)}\n\nQuestion:\n${sanitizedPrompt}` },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    const text = json?.choices?.[0]?.message?.content;
    if (!text) throw new Error('Empty response from model API');
    return { text, mode: 'external', providerLabel: `${config.provider.toUpperCase()} (${model})` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    const localFallback = buildLocalAnalyticalResponse(userPrompt, lang, result, currentState, selectedIso3, parameters);
    return {
      text: `${lang === 'zh' ? `⚠️ 外部模型请求失败 (${msg})，已自动降级为本地数据分析：\n\n` : `⚠️ External API failed (${msg}); fell back to local analysis:\n\n`}${localFallback}`,
      mode: 'local',
      providerLabel: lang === 'zh' ? '本地数据分析模式 (降级)' : 'Local Analytical Mode (Fallback)',
      error: msg,
    };
  } finally {
    clearTimeout(timer);
  }
}
