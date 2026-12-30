import React from 'react';
import {
  Globe,
  HelpCircle,
  Languages,
  Maximize2,
  Moon,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { DataClassification, Language, ModuleId, ThemeMode } from '../../types/genesis';
import { DATA_PROVENANCE } from '../../services/dataService';
import { PRESET_SCENARIOS } from '../../engine/scenarios';
import { getClassificationBadge, UI_TEXT } from '../../i18n/translations';

interface TopBarProps {
  language: Language;
  theme: ThemeMode;
  currentYear: number;
  classification: DataClassification;
  scenarioId: string;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenHelp: () => void;
  onNavigate: (mod: ModuleId) => void;
  onSelectScenario: (id: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  language,
  theme,
  currentYear,
  classification,
  scenarioId,
  onToggleLanguage,
  onToggleTheme,
  onOpenSearch,
  onOpenHelp,
  onNavigate,
  onSelectScenario,
}) => {
  const t = UI_TEXT[language];
  const badge = getClassificationBadge(classification, language);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <header className="top-bar glass-panel">
      <div className="top-bar-left">
        <button
          type="button"
          className="brand-button"
          onClick={() => onNavigate('overview')}
          title="GENESIS — 创世纪"
        >
          <span className="brand-orb">
            <Globe size={18} />
          </span>
          <span className="brand-text">
            <strong>{t.brandTitle}</strong>
            <small>{t.brandSubtitle}</small>
          </span>
        </button>

        <div className="top-pill-group">
          <div className="year-pill">
            <span className="pill-label">{t.simYear}</span>
            <strong className="mono-num">{currentYear}</strong>
          </div>
          <span className={`data-class-badge ${badge.color}`}>{badge.label}</span>
        </div>
      </div>

      <div className="top-bar-center">
        <button type="button" className="global-search-trigger" onClick={onOpenSearch}>
          <Search size={14} />
          <span>{t.searchPlaceholder}</span>
        </button>

        <div className="scenario-selector-wrap">
          <label htmlFor="top-scenario-select" className="pill-label">
            {t.scenarioLabel}
          </label>
          <select
            id="top-scenario-select"
            className="glass-select"
            value={scenarioId}
            onChange={(e) => onSelectScenario(e.target.value)}
          >
            {PRESET_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.number} {language === 'zh' ? s.nameZh : s.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="top-bar-right">
        <span className="provenance-chip" title={DATA_PROVENANCE.institution}>
          {t.dataUpdated}: WDI ({DATA_PROVENANCE.retrievedAt.slice(0, 10)})
        </span>

        <button
          type="button"
          className="icon-action-btn"
          onClick={onToggleLanguage}
          title={language === 'zh' ? 'Switch to English' : '切换为简体中文'}
          aria-label="Language Switch"
        >
          <Languages size={15} />
          <span>{language === 'zh' ? '中 / EN' : 'EN / 中'}</span>
        </button>

        <button
          type="button"
          className="icon-action-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? t.themeLight : t.themeDark}
          aria-label="Theme Switch"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button
          type="button"
          className="icon-action-btn"
          onClick={toggleFullscreen}
          title={t.fullscreen}
          aria-label={t.fullscreen}
        >
          <Maximize2 size={15} />
        </button>

        <button
          type="button"
          className="icon-action-btn"
          onClick={onOpenHelp}
          title={t.helpCenter}
          aria-label={t.helpCenter}
        >
          <HelpCircle size={15} />
        </button>

        <button
          type="button"
          className="icon-action-btn"
          onClick={() => onNavigate('settings')}
          title={language === 'zh' ? '系统设置' : 'Settings'}
          aria-label="Settings"
        >
          <Settings size={15} />
        </button>
      </div>
    </header>
  );
};
