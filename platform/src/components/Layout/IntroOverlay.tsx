import React, { useEffect } from 'react';
import { Language } from '../../types/genesis';
import { UI_TEXT } from '../../i18n/translations';

interface IntroOverlayProps {
  language: Language;
  reducedMotion: boolean;
  onDismiss: () => void;
}

export const IntroOverlay: React.FC<IntroOverlayProps> = ({ language, reducedMotion, onDismiss }) => {
  const t = UI_TEXT[language];

  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss();
    }, reducedMotion ? 900 : 3400);
    return () => clearTimeout(timer);
  }, [onDismiss, reducedMotion]);

  return (
    <div className="intro-overlay" role="dialog" aria-label="GENESIS Startup">
      <div className="intro-cosmos" />
      <div className="intro-horizon-arc" />
      <div className="intro-content">
        <div className="intro-eyebrow">GLOBAL CIVILIZATION INTELLIGENCE &amp; FUTURE SIMULATION</div>
        <h1 className="intro-title">
          {t.brandTitle} <span>— {t.brandSubtitle}</span>
        </h1>
        <p className="intro-tagline">{t.tagline}</p>
        <div className="intro-actions">
          <button type="button" className="btn-primary" onClick={onDismiss}>
            {t.enterConsole}
          </button>
          <button type="button" className="btn-ghost" onClick={onDismiss}>
            {t.skipIntro}
          </button>
        </div>
      </div>
    </div>
  );
};
