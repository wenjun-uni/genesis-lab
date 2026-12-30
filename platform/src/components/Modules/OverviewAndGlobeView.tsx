import React from 'react';
import { Layers, RotateCw, Box, Map } from 'lucide-react';
import {
  GlobalSimulationState,
  GlobeLayerId,
  Language,
  MapDimension,
  RenderQuality,
  ThemeMode,
} from '../../types/genesis';
import { GLOBE_LAYERS, UI_TEXT, formatCurrency, formatNumber } from '../../i18n/translations';
import { EarthEngine } from '../Globe/EarthEngine';

interface OverviewAndGlobeViewProps {
  mode: 'overview' | 'globe';
  language: Language;
  theme: ThemeMode;
  yearState: GlobalSimulationState;
  activeLayer: GlobeLayerId;
  layerOpacity: number;
  selectedIso3: string | null;
  mapDimension: MapDimension;
  autoRotate: boolean;
  renderQuality: RenderQuality;
  reducedMotion: boolean;
  cameraTarget: { lat: number; lng: number; nonce: number } | null;
  onSelectLayer: (l: GlobeLayerId) => void;
  onChangeOpacity: (v: number) => void;
  onToggleDimension: (d: MapDimension) => void;
  onToggleAutoRotate: (v: boolean) => void;
  onSelectCountry: (iso3: string | null) => void;
}

export const OverviewAndGlobeView: React.FC<OverviewAndGlobeViewProps> = ({
  mode,
  language,
  theme,
  yearState,
  activeLayer,
  layerOpacity,
  selectedIso3,
  mapDimension,
  autoRotate,
  renderQuality,
  reducedMotion,
  cameraTarget,
  onSelectLayer,
  onChangeOpacity,
  onToggleDimension,
  onToggleAutoRotate,
  onSelectCountry,
}) => {
  const t = UI_TEXT[language];
  const nonFossilPct = 100 - yearState.globalEnergyMix.fossilPct;

  const hudCards = [
    { label: t.globalPopulation, value: formatNumber(yearState.totalPopulation, language), sub: yearState.year >= 2025 ? `${((yearState.pop65Plus / Math.max(1, yearState.totalPopulation)) * 100).toFixed(1)}% 65+` : 'World Bank WDI' },
    { label: t.globalGdp, value: formatCurrency(yearState.globalGdpRealUsd, language), sub: `${yearState.globalGdpGrowthPct >= 0 ? '+' : ''}${yearState.globalGdpGrowthPct.toFixed(2)}% / yr` },
    { label: t.tempAnomaly, value: `+${yearState.tempAnomalyC.toFixed(2)} °C`, sub: `${yearState.tempUncertaintyLowC.toFixed(2)} ~ ${yearState.tempUncertaintyHighC.toFixed(2)} °C` },
    { label: t.energyDemand, value: `${formatNumber(yearState.globalEnergyTWh, language, 0)} TWh`, sub: `${nonFossilPct.toFixed(1)}% ${language === 'zh' ? '非化石' : 'Non-fossil'}` },
    { label: t.co2Emissions, value: `${yearState.globalCo2Gt.toFixed(2)} Gt`, sub: `${yearState.atmosphericCo2Ppm.toFixed(0)} ppm CO₂` },
    { label: t.renewableShare, value: `${nonFossilPct.toFixed(1)}%`, sub: `${language === 'zh' ? '风光水核合计' : 'Clean + Nuclear'}` },
    { label: t.urbanization, value: `${yearState.globalUrbanizationPct.toFixed(1)}%`, sub: `${language === 'zh' ? '全球城镇人口比例' : 'Global Urban Share'}` },
    { label: t.aiIndex, value: `${yearState.globalAiIndex.toFixed(1)} / 100`, sub: t.experimentalIndex },
  ];

  return (
    <div className="globe-workspace">
      {/* Top Floating Globe Toolbar */}
      <div className="globe-toolbar glass-panel">
        <div className="toolbar-group">
          <Layers size={14} />
          <label htmlFor="globe-layer-select">{t.dataLayer}</label>
          <select
            id="globe-layer-select"
            className="glass-select"
            value={activeLayer}
            onChange={(e) => onSelectLayer(e.target.value as GlobeLayerId)}
          >
            {GLOBE_LAYERS.map((l) => (
              <option key={l.id} value={l.id}>
                {language === 'zh' ? l.zh : l.en}
              </option>
            ))}
          </select>
        </div>

        {activeLayer !== 'natural' && activeLayer !== 'borders' && (
          <div className="toolbar-group">
            <span>{t.opacity}</span>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={layerOpacity}
              onChange={(e) => onChangeOpacity(Number(e.target.value))}
            />
          </div>
        )}

        <div className="toolbar-group">
          <button
            type="button"
            className={`mini-btn ${mapDimension === '3d' ? 'active' : ''}`}
            onClick={() => onToggleDimension('3d')}
          >
            <Box size={13} />
            <span>{t.mode3D}</span>
          </button>
          <button
            type="button"
            className={`mini-btn ${mapDimension === '2d' ? 'active' : ''}`}
            onClick={() => onToggleDimension('2d')}
          >
            <Map size={13} />
            <span>{t.mode2D}</span>
          </button>
          <button
            type="button"
            className={`mini-btn ${autoRotate ? 'active' : ''}`}
            onClick={() => onToggleAutoRotate(!autoRotate)}
          >
            <RotateCw size={13} />
            <span>{t.autoRotate}</span>
          </button>
        </div>
      </div>

      {/* Main 3D/2D Earth Canvas */}
      <EarthEngine
        yearState={yearState}
        activeLayer={activeLayer}
        layerOpacity={layerOpacity}
        selectedIso3={selectedIso3}
        mapDimension={mapDimension}
        autoRotate={autoRotate}
        renderQuality={renderQuality}
        reducedMotion={reducedMotion}
        cameraTarget={cameraTarget}
        language={language}
        theme={theme}
        onSelectCountry={onSelectCountry}
        onFallbackTo2D={() => onToggleDimension('2d')}
      />

      {/* Surrounding Telemetry HUD Cards in Overview Mode */}
      {mode === 'overview' && (
        <div className="overview-hud-strip">
          {hudCards.map((card) => (
            <div key={card.label} className="hud-kpi-card glass-panel">
              <div className="hud-kpi-label">{card.label}</div>
              <div className="hud-kpi-val mono-num">{card.value}</div>
              <div className="hud-kpi-sub">{card.sub}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
