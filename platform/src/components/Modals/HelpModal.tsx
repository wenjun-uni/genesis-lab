import React from 'react';
import { X } from 'lucide-react';
import { Language } from '../../types/genesis';

interface HelpModalProps {
  open: boolean;
  language: Language;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, language, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel help-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Help Center">
        <div className="modal-head">
          <h2>{language === 'zh' ? 'GENESIS 创世纪 · 帮助与方法论中心' : 'GENESIS Help & Methodology Center'}</h2>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="help-body">
          <section>
            <h3>{language === 'zh' ? '1. 科学透明度与数据区分原则' : '1. Scientific Transparency & Data Separation'}</h3>
            <p>
              {language === 'zh'
                ? 'GENESIS 严格区分：(A) 1960–2024 历史与近期公开统计（源自世界银行 WDI，采用 CC BY 4.0 许可，缺失值保留显示“暂无可靠数据”）；(B) 2025 模型基线估算；(C) 2026–2100/2200 条件数学模拟。未来输出属于模型推演而非事实预测。'
                : 'GENESIS strictly separates: (A) 1960–2024 verified historical statistics (World Bank WDI, CC BY 4.0, missing values preserved); (B) 2025 baseline model estimates; (C) 2026–2100/2200 conditional mathematical simulations, never presented as factual predictions.'}
            </p>
          </section>

          <section>
            <h3>{language === 'zh' ? '2. 交互与快捷键指南' : '2. Interactions & Keyboard Shortcuts'}</h3>
            <ul>
              <li><code>⌘K / Ctrl+K</code>: {language === 'zh' ? '打开全局搜索（国家、首都、情景、模块）' : 'Open Global Search'}</li>
              <li><code>Space</code>: {language === 'zh' ? '时间轴播放 / 暂停（非输入框聚焦时）' : 'Play / Pause Timeline'}</li>
              <li>{language === 'zh' ? '地球拖拽 / 滚轮缩放 / 双击定位 / 单击精确多边形选国' : 'Globe drag / Wheel zoom / Double-click fly-to / Click exact polygon picking'}</li>
            </ul>
          </section>

          <section>
            <h3>{language === 'zh' ? '3. AI分析师与隐私安全' : '3. AI Analyst & Key Safety'}</h3>
            <p>
              {language === 'zh'
                ? '默认运行“本地数据分析模式”，不依赖任何付费外部API。若您在「15 系统设置」中自愿填入 Gemini / OpenAI / Claude / DeepSeek API 密钥并勾选授权外发，密钥仅保留在浏览器当前会话内存中，绝不硬编码于源码。'
                : 'Runs in Local Analytical Mode by default with zero external API dependencies. Optional session-only API keys configured in Module 15 remain strictly in volatile memory and are never hardcoded.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
