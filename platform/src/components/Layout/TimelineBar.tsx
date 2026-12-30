import React from 'react';
import {
  FastForward,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { Language, SimulationEvent } from '../../types/genesis';
import { UI_TEXT } from '../../i18n/translations';

interface TimelineBarProps {
  language: Language;
  currentYear: number;
  isPlaying: boolean;
  playbackSpeed: number;
  extendedHorizon: boolean;
  events: SimulationEvent[];
  selectedEvent: SimulationEvent | null;
  onYearChange: (year: number) => void;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onToggleExtended: (ext: boolean) => void;
  onSelectEvent: (ev: SimulationEvent | null) => void;
}

export const TimelineBar: React.FC<TimelineBarProps> = ({
  language,
  currentYear,
  isPlaying,
  playbackSpeed,
  extendedHorizon,
  events,
  selectedEvent,
  onYearChange,
  onTogglePlay,
  onStep,
  onReset,
  onChangeSpeed,
  onToggleExtended,
  onSelectEvent,
}) => {
  const t = UI_TEXT[language];
  const minYear = 1960;
  const maxYear = extendedHorizon ? 2200 : 2100;
  const simStartPct = ((2025 - minYear) / (maxYear - minYear)) * 100;

  return (
    <footer className="timeline-bar glass-panel">
      <div className="timeline-controls">
        <button
          type="button"
          className="tl-btn"
          onClick={() => onStep(-1)}
          title={t.stepBack}
          aria-label={t.stepBack}
        >
          <SkipBack size={14} />
        </button>
        <button
          type="button"
          className="tl-btn tl-play"
          onClick={onTogglePlay}
          title={isPlaying ? t.pause : t.play}
          aria-label={isPlaying ? t.pause : t.play}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <button
          type="button"
          className="tl-btn"
          onClick={() => onStep(1)}
          title={t.stepForward}
          aria-label={t.stepForward}
        >
          <SkipForward size={14} />
        </button>
        <button
          type="button"
          className="tl-btn"
          onClick={onReset}
          title={t.resetSim}
          aria-label={t.resetSim}
        >
          <RotateCcw size={14} />
        </button>

        <button
          type="button"
          className="tl-speed-btn"
          onClick={() => {
            const next = playbackSpeed === 1 ? 2 : playbackSpeed === 2 ? 5 : 1;
            onChangeSpeed(next);
          }}
          title={t.speed}
        >
          <FastForward size={12} />
          <span>{playbackSpeed}x</span>
        </button>
      </div>

      <div className="timeline-track-wrap">
        <div className="timeline-ticks">
          <span>1960 ({language === 'zh' ? '历史' : 'Hist'})</span>
          <span>2025 ({language === 'zh' ? '推演起点' : 'Sim Base'})</span>
          <span>2050</span>
          <span>2100</span>
          {extendedHorizon && <span>2200 ({language === 'zh' ? '超长期探索' : 'Extended'})</span>}
        </div>

        <div className="timeline-slider-container">
          <div
            className="timeline-sim-region"
            style={{ left: `${simStartPct}%`, width: `${100 - simStartPct}%` }}
          />
          <input
            type="range"
            className="timeline-slider"
            min={minYear}
            max={maxYear}
            value={currentYear}
            onChange={(e) => onYearChange(Number(e.target.value))}
            aria-label={t.simYear}
          />
          <div className="timeline-event-pins">
            {events.map((ev) => {
              const pct = ((ev.year - minYear) / (maxYear - minYear)) * 100;
              if (pct < 0 || pct > 100) return null;
              return (
                <button
                  key={ev.id}
                  type="button"
                  className={`event-pin ${ev.type}`}
                  style={{ left: `${pct}%` }}
                  title={`${ev.year}: ${language === 'zh' ? ev.titleZh : ev.titleEn}`}
                  onClick={() => {
                    onYearChange(ev.year);
                    onSelectEvent(ev);
                  }}
                >
                  <Sparkles size={10} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="timeline-right">
        <button
          type="button"
          className={`horizon-toggle ${extendedHorizon ? 'active' : ''}`}
          onClick={() => onToggleExtended(!extendedHorizon)}
          title={t.explorationWarning}
        >
          {extendedHorizon
            ? language === 'zh'
              ? '探索模式: 2200'
              : 'Extended: 2200'
            : language === 'zh'
            ? '标准推演: 2100'
            : 'Horizon: 2100'}
        </button>

        {currentYear > 2100 && (
          <span className="uncertainty-pill" title={t.explorationWarning}>
            {language === 'zh' ? '高不确定性区间' : 'High Uncertainty'}
          </span>
        )}
      </div>

      {selectedEvent && (
        <div className="event-popover glass-panel">
          <div className="event-popover-head">
            <span className={`event-badge ${selectedEvent.type}`}>
              {selectedEvent.type === 'historical' ? t.historicalEventTag : t.simulatedEventTag}
            </span>
            <strong>{selectedEvent.year}</strong>
            <button type="button" className="mini-btn" onClick={() => onSelectEvent(null)}>
              ×
            </button>
          </div>
          <h4>{language === 'zh' ? selectedEvent.titleZh : selectedEvent.titleEn}</h4>
          <p>{language === 'zh' ? selectedEvent.descriptionZh : selectedEvent.descriptionEn}</p>
          <div className="event-meta">
            <span>
              {language === 'zh' ? '触发条件：' : 'Trigger: '}
              {language === 'zh' ? selectedEvent.triggerConditionZh : selectedEvent.triggerConditionEn}
            </span>
            {selectedEvent.source && (
              <span>
                {language === 'zh' ? '来源：' : 'Source: '}
                {selectedEvent.source}
              </span>
            )}
          </div>
        </div>
      )}
    </footer>
  );
};
