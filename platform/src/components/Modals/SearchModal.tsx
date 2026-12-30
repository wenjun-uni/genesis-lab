import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Language, ModuleId } from '../../types/genesis';
import { COUNTRIES } from '../../services/dataService';
import { PRESET_SCENARIOS } from '../../engine/scenarios';
import { MODULE_LIST } from '../../i18n/translations';

interface SearchModalProps {
  open: boolean;
  language: Language;
  onClose: () => void;
  onSelectCountry: (iso3: string) => void;
  onSelectScenario: (id: string) => void;
  onNavigate: (mod: ModuleId) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  language,
  onClose,
  onSelectCountry,
  onSelectScenario,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedCountries = COUNTRIES.filter((c) => {
      if (!q) return ['CHN', 'USA', 'IND', 'JPN', 'DEU', 'GBR', 'FRA', 'BRA'].includes(c.iso3);
      return (
        c.nameZh.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q) ||
        c.capitalZh.toLowerCase().includes(q) ||
        c.capitalEn.toLowerCase().includes(q)
      );
    }).slice(0, 10);

    const matchedScenarios = PRESET_SCENARIOS.filter((s) =>
      !q ? false : s.nameZh.toLowerCase().includes(q) || s.nameEn.toLowerCase().includes(q)
    ).slice(0, 5);

    const matchedModules = MODULE_LIST.filter((m) =>
      !q ? false : m.zh.toLowerCase().includes(q) || m.en.toLowerCase().includes(q)
    ).slice(0, 5);

    return { matchedCountries, matchedScenarios, matchedModules };
  }, [query]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel search-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Global Search">
        <div className="search-input-row">
          <Search size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === 'zh' ? '输入国家名、首都、ISO代码、情景或功能模块...' : 'Type country, capital, ISO3, scenario, or module...'}
          />
          <button type="button" className="mini-btn" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div className="search-results-body">
          <div className="search-group-title">
            {language === 'zh' ? '国家与地区 (点击定位地球并打开档案)' : 'Countries & Regions (Fly to & Inspect)'}
          </div>
          {results.matchedCountries.map((c) => (
            <button
              key={c.iso3}
              type="button"
              className="search-result-row"
              onClick={() => {
                onSelectCountry(c.iso3);
                onClose();
              }}
            >
              <span>
                <strong>{language === 'zh' ? c.nameZh : c.nameEn}</strong>
                <small> · {language === 'zh' ? c.capitalZh || c.regionZh : c.capitalEn || c.regionEn}</small>
              </span>
              <span className="iso-pill">{c.iso3}</span>
            </button>
          ))}

          {results.matchedScenarios.length > 0 && (
            <>
              <div className="search-group-title">{language === 'zh' ? '未来情景' : 'Scenarios'}</div>
              {results.matchedScenarios.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="search-result-row"
                  onClick={() => {
                    onSelectScenario(s.id);
                    onClose();
                  }}
                >
                  <span>
                    <strong>{s.number} {language === 'zh' ? s.nameZh : s.nameEn}</strong>
                  </span>
                </button>
              ))}
            </>
          )}

          {results.matchedModules.length > 0 && (
            <>
              <div className="search-group-title">{language === 'zh' ? '功能模块' : 'Modules'}</div>
              {results.matchedModules.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="search-result-row"
                  onClick={() => {
                    onNavigate(m.id);
                    onClose();
                  }}
                >
                  <span>
                    <strong>{m.num} {language === 'zh' ? m.zh : m.en}</strong>
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
