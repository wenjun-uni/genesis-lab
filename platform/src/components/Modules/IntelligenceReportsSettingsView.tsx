import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, Send, ShieldCheck, Upload } from 'lucide-react';
import {
  AIProviderConfig,
  GlobalSimulationState,
  Language,
  PolicyParameters,
  RenderQuality,
  SavedExperiment,
  SimulationResult,
  ThemeMode,
} from '../../types/genesis';
import { queryGenesisAnalyst } from '../../services/aiAnalystService';
import {
  exportScenarioJson,
  exportSimulationCsv,
  exportSimulationXlsx,
  generateReportHtml,
} from '../../services/exportService';
import { PersistedWorkspace, validateImportedWorkspace } from '../../services/persistence';
import { DATA_PROVENANCE } from '../../services/dataService';
import { UI_TEXT } from '../../i18n/translations';

interface IntelligenceReportsSettingsViewProps {
  mode: 'ai_analyst' | 'reports' | 'settings';
  language: Language;
  theme: ThemeMode;
  renderQuality: RenderQuality;
  reducedMotion: boolean;
  extendedHorizon: boolean;
  activeLayer: string;
  selectedIso3: string | null;
  comparisonIso3s: string[];
  scenarioId: string;
  seed: number;
  parameters: PolicyParameters;
  yearState: GlobalSimulationState;
  simulationResult: SimulationResult;
  experiments: SavedExperiment[];
  aiConfig: AIProviderConfig;
  onSetAiConfig: (p: Partial<AIProviderConfig>) => void;
  onSetLanguage: (l: Language) => void;
  onToggleTheme: () => void;
  onSetRenderQuality: (q: RenderQuality) => void;
  onSetReducedMotion: (v: boolean) => void;
  onResetWorkspace: () => Promise<void>;
  onImportWorkspace: (settings: PersistedWorkspace['settings'], experiments: SavedExperiment[]) => Promise<void>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  providerLabel?: string;
}

const REPORT_TYPES = [
  { id: 'civ', zh: '全球文明发展综合报告', en: 'Global Civilization Development Report' },
  { id: 'econ', zh: '全球经济发展分析报告', en: 'Global Economic Analysis Report' },
  { id: 'country', zh: '重点国家深度分析报告', en: 'Focus Country Analysis Report' },
  { id: 'demo', zh: '全球人口发展研究报告', en: 'Global Demographic Research Report' },
  { id: 'energy', zh: '全球能源转型研究报告', en: 'Global Energy Transition Report' },
  { id: 'climate', zh: '气候变化模拟评估报告', en: 'Climate Simulation Assessment Report' },
  { id: 'ai', zh: '人工智能与自动化分析报告', en: 'AI & Automation Impact Report' },
  { id: 'compare', zh: '多国发展路径对比报告', en: 'Multi-Country Trajectory Report' },
  { id: 'scenario', zh: '未来情景对比研究报告', en: 'Future Scenario Comparison Report' },
  { id: 'policy', zh: '政策实验研究总结报告', en: 'Policy Lab Experiment Report' },
];

export const IntelligenceReportsSettingsView: React.FC<IntelligenceReportsSettingsViewProps> = ({
  mode,
  language,
  theme,
  renderQuality,
  reducedMotion,
  extendedHorizon,
  activeLayer,
  selectedIso3,
  comparisonIso3s,
  scenarioId,
  seed,
  parameters,
  yearState,
  simulationResult,
  experiments,
  aiConfig,
  onSetAiConfig,
  onSetLanguage,
  onToggleTheme,
  onSetRenderQuality,
  onSetReducedMotion,
  onResetWorkspace,
  onImportWorkspace,
}) => {
  const t = UI_TEXT[language];
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        language === 'zh'
          ? '您好，我是 GENESIS Intelligence（创世纪智能分析师）。我将直接读取您当前的模拟年份、政策参数、情景与所选国家状态进行因果与量化分析。默认采用本地数据分析模式，不向外部传输数据。'
          : 'Welcome to GENESIS Intelligence. I analyze your live simulation year, policy levers, scenario, and selected country state. Defaulting to Local Analytical Mode with zero external transmission.',
      providerLabel: t.localAnalysisMode,
    },
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [isSending, setIsSending] = useState(false);

  const [reportType, setReportType] = useState(REPORT_TYPES[0].id);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSendPrompt = async (promptText?: string) => {
    const q = (promptText ?? inputQuery).trim();
    if (!q || isSending) return;
    setInputQuery('');
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);
    try {
      const resp = await queryGenesisAnalyst(
        q,
        aiConfig,
        language,
        simulationResult,
        yearState,
        selectedIso3,
        parameters
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: resp.text,
          providerLabel: resp.providerLabel,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const selectedReportSpec = REPORT_TYPES.find((r) => r.id === reportType) ?? REPORT_TYPES[0];
  const reportTitle = language === 'zh' ? selectedReportSpec.zh : selectedReportSpec.en;
  const previewHtml = generateReportHtml(reportTitle, simulationResult, yearState, selectedIso3, language);

  const handlePrintReport = () => {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (win) {
      win.document.write(previewHtml);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 300);
    }
  };

  const handleExportChartPng = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) {
      setStatusMessage(language === 'zh' ? '当前视图暂无可导出画布，请先打开带有图表或地球的模块。' : 'No canvas found in view.');
      return;
    }
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `genesis_snapshot_${yearState.year}.png`;
      a.click();
    } catch {
      setStatusMessage(language === 'zh' ? 'PNG 导出失败（跨域或渲染限制）。' : 'PNG export unavailable.');
    }
  };

  const handleExportWorkspaceJson = () => {
    const payload: PersistedWorkspace = {
      version: 1,
      savedAt: new Date().toISOString(),
      settings: {
        version: 1,
        language,
        theme,
        renderQuality,
        activeLayer,
        selectedIso3,
        comparisonIso3s,
        scenarioId,
        parameters,
        seed,
        extendedHorizon,
      },
      experiments,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genesis_workspace_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage(language === 'zh' ? '导入文件过大（超过5MB限制）。' : 'File exceeds 5MB limit.');
      return;
    }
    const text = await file.text();
    const valid = validateImportedWorkspace(text);
    if (!valid) {
      setStatusMessage(language === 'zh' ? '工作空间文件格式校验失败，请确认版本为 GENESIS v1 JSON。' : 'Invalid workspace JSON schema.');
      return;
    }
    await onImportWorkspace(valid.settings, valid.experiments);
    setStatusMessage(language === 'zh' ? '已安全校验并导入工作空间。' : 'Workspace validated and restored.');
  };

  const quickQuestions =
    language === 'zh'
      ? [
          '为什么2050年的人口增长开始放缓？',
          '清洁能源政策如何影响当前经济与温升？',
          '中国和美国在当前模型中有什么不同的发展路径？',
          '请分析当前情景的主要风险与不确定性。',
        ]
      : [
          'Why does population growth slow down by 2050?',
          'How does clean energy policy affect GDP and warming?',
          'Compare China and USA trajectories under current model.',
          'Analyze key risks and uncertainties in this scenario.',
        ];

  return (
    <div className="module-scroll-view">
      {mode === 'ai_analyst' && (
        <div className="analyst-layout">
          <div className="module-header-bar">
            <div>
              <h2>{language === 'zh' ? '13 GENESIS Intelligence · AI文明分析师' : '13 GENESIS Intelligence · AI Analyst'}</h2>
              <p className="module-sub">
                {aiConfig.provider === 'local' || !aiConfig.allowExternalTransmission
                  ? t.localAnalysisMode
                  : `${language === 'zh' ? '外部模型已授权' : 'External Model Active'}: ${aiConfig.provider.toUpperCase()} (${aiConfig.modelName || 'default'})`}
              </p>
            </div>
          </div>

          <div className="quick-prompts-row">
            {quickQuestions.map((q) => (
              <button key={q} type="button" className="chip-btn" onClick={() => handleSendPrompt(q)}>
                {q}
              </button>
            ))}
          </div>

          <div className="glass-card chat-window">
            <div className="chat-messages">
              {messages.map((m) => (
                <div key={m.id} className={`chat-bubble ${m.role}`}>
                  {m.providerLabel && <div className="bubble-meta">{m.providerLabel}</div>}
                  <div className="bubble-body">{m.text}</div>
                </div>
              ))}
            </div>

            <div className="chat-input-bar">
              <input
                type="text"
                className="glass-input"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendPrompt()}
                placeholder={language === 'zh' ? '向 GENESIS Intelligence 提问当前模拟结果...' : 'Ask GENESIS Intelligence about current simulation...'}
              />
              <button type="button" className="btn-primary" disabled={isSending} onClick={() => handleSendPrompt()}>
                <Send size={14} />
                <span>{isSending ? '...' : language === 'zh' ? '分析' : 'Ask'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'reports' && (
        <>
          <div className="module-header-bar">
            <div>
              <h2>{language === 'zh' ? '14 数据报告中心与多格式导出' : '14 Data Report Center & Multi-Format Export'}</h2>
              <p className="module-sub">
                {language === 'zh'
                  ? '所有导出文件均严格同步当前模拟年份、参数与情景状态，实时生成真实可打开文件。'
                  : 'All exports reflect live simulation year, parameters, and scenario state in real downloadable files.'}
              </p>
            </div>
          </div>

          <div className="glass-card export-toolbar">
            <select className="glass-select" value={reportType} onChange={(e) => setReportType(e.target.value)}>
              {REPORT_TYPES.map((r) => (
                <option key={r.id} value={r.id}>
                  {language === 'zh' ? r.zh : r.en}
                </option>
              ))}
            </select>

            <button type="button" className="btn-secondary" onClick={() => exportSimulationCsv(simulationResult)}>
              <Download size={14} /> CSV
            </button>
            <button type="button" className="btn-secondary" onClick={() => exportSimulationXlsx(simulationResult, language)}>
              <FileSpreadsheet size={14} /> Excel (.xlsx)
            </button>
            <button type="button" className="btn-secondary" onClick={() => exportScenarioJson(simulationResult, parameters)}>
              <FileText size={14} /> JSON
            </button>
            <button type="button" className="btn-secondary" onClick={handleExportChartPng}>
              <Download size={14} /> PNG
            </button>
            <button type="button" className="btn-primary" onClick={handlePrintReport}>
              <Printer size={14} /> {language === 'zh' ? '打印 / 导出 PDF' : 'Print / PDF'}
            </button>
          </div>

          {statusMessage && <div className="status-banner">{statusMessage}</div>}

          <div className="glass-card report-preview-frame">
            <iframe title="GENESIS Report Preview" srcDoc={previewHtml} className="report-iframe" />
          </div>
        </>
      )}

      {mode === 'settings' && (
        <>
          <div className="module-header-bar">
            <div>
              <h2>{language === 'zh' ? '15 系统设置、AI模型接口与工作空间持久化' : '15 System Settings, AI Providers & Workspace'}</h2>
              <p className="module-sub">{DATA_PROVENANCE.institution} · {DATA_PROVENANCE.license}</p>
            </div>
          </div>

          <div className="settings-grid">
            <div className="glass-card">
              <h4>{language === 'zh' ? '界面、语言与三维渲染画质' : 'UI, Localization & 3D Quality'}</h4>
              <div className="settings-row">
                <span>{language === 'zh' ? '界面语言' : 'Language'}</span>
                <div className="tab-pill-row">
                  <button type="button" className={`tab-pill ${language === 'zh' ? 'active' : ''}`} onClick={() => onSetLanguage('zh')}>简体中文</button>
                  <button type="button" className={`tab-pill ${language === 'en' ? 'active' : ''}`} onClick={() => onSetLanguage('en')}>English</button>
                </div>
              </div>

              <div className="settings-row">
                <span>{language === 'zh' ? '外观主题' : 'Theme'}</span>
                <button type="button" className="btn-secondary" onClick={onToggleTheme}>
                  {theme === 'dark' ? (language === 'zh' ? '当前：深空暗色' : 'Dark Space') : language === 'zh' ? '当前：科学浅色' : 'Scientific Light'}
                </button>
              </div>

              <div className="settings-row">
                <span>{language === 'zh' ? '地球纹理画质' : 'Earth Texture Quality'}</span>
                <select className="glass-select" value={renderQuality} onChange={(e) => onSetRenderQuality(e.target.value as RenderQuality)}>
                  <option value="auto">{language === 'zh' ? '自动画质 (推荐)' : 'Auto (Recommended)'}</option>
                  <option value="ultra">{language === 'zh' ? '超高画质 (4K)' : 'Ultra (4K)'}</option>
                  <option value="high">{language === 'zh' ? '高画质 (2K)' : 'High (2K)'}</option>
                  <option value="standard">{language === 'zh' ? '标准画质 (1K)' : 'Standard (1K)'}</option>
                  <option value="low">{language === 'zh' ? '低画质 (512px省电)' : 'Low (512px)'}</option>
                </select>
              </div>

              <div className="settings-row">
                <span>{language === 'zh' ? '减少动态效果 (无障碍)' : 'Reduced Motion (a11y)'}</span>
                <input type="checkbox" checked={reducedMotion} onChange={(e) => onSetReducedMotion(e.target.checked)} />
              </div>
            </div>

            <div className="glass-card">
              <h4>{language === 'zh' ? 'AI文明分析师模型接入配置' : 'AI Provider Adapter Configuration'}</h4>
              <div className="security-notice">
                <ShieldCheck size={15} />
                <span>
                  {language === 'zh'
                    ? '安全策略：源码中不包含任何硬编码API密钥。外部请求需您显式授权并自行承担对应平台API费用；密钥仅留存于当前浏览器会话内存。'
                    : 'Security Policy: Zero hardcoded keys. External requests require explicit opt-in and user-supplied session-only keys.'}
                </span>
              </div>

              <div className="settings-form">
                <label>{language === 'zh' ? '模型提供商' : 'Provider'}</label>
                <select
                  className="glass-select"
                  value={aiConfig.provider}
                  onChange={(e) => onSetAiConfig({ provider: e.target.value as AIProviderConfig['provider'] })}
                >
                  <option value="local">{language === 'zh' ? '本地数据分析模式 (免费/离线)' : 'Local Analytical Mode (Free/Offline)'}</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="deepseek">DeepSeek</option>
                  <option value="custom">{language === 'zh' ? '自定义 OpenAI 兼容服务' : 'Custom OpenAI-Compatible'}</option>
                </select>

                {aiConfig.provider !== 'local' && (
                  <>
                    <label>API Base URL ({language === 'zh' ? '留空使用官方默认' : 'Optional override'})</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={aiConfig.baseUrl}
                      onChange={(e) => onSetAiConfig({ baseUrl: e.target.value })}
                      placeholder="https://..."
                    />
                    <label>{language === 'zh' ? '模型名称' : 'Model Name'}</label>
                    <input
                      type="text"
                      className="glass-input"
                      value={aiConfig.modelName}
                      onChange={(e) => onSetAiConfig({ modelName: e.target.value })}
                      placeholder="gemini-2.5-flash / gpt-4o-mini / deepseek-chat"
                    />
                    <label>{language === 'zh' ? '会话级 API Key (不持久化落盘)' : 'Session-Only API Key'}</label>
                    <input
                      type="password"
                      className="glass-input"
                      value={aiConfig.apiKeySessionOnly}
                      onChange={(e) => onSetAiConfig({ apiKeySessionOnly: e.target.value })}
                      placeholder="sk-... / AIza..."
                    />
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={aiConfig.allowExternalTransmission}
                        onChange={(e) => onSetAiConfig({ allowExternalTransmission: e.target.checked })}
                      />
                      <span>
                        {language === 'zh'
                          ? '我明确知晓并同意将当前模拟摘要发送至上述外部模型服务'
                          : 'I explicitly consent to sending simulation summary to external API'}
                      </span>
                    </label>
                  </>
                )}
              </div>
            </div>

            <div className="glass-card span-2">
              <h4>{language === 'zh' ? '本地工作空间管理与数据许可证' : 'Local Workspace & Data Licensing'}</h4>
              <div className="toolbar-group">
                <button type="button" className="btn-secondary" onClick={handleExportWorkspaceJson}>
                  <Download size={14} /> {language === 'zh' ? '导出工作空间 (.json)' : 'Export Workspace (.json)'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={14} /> {language === 'zh' ? '导入工作空间 (.json)' : 'Import Workspace (.json)'}
                </button>
                <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImportFile} />
                <button type="button" className="btn-danger" onClick={onResetWorkspace}>
                  {language === 'zh' ? '恢复全部默认设置' : 'Reset All Defaults'}
                </button>
              </div>
              {statusMessage && <div className="status-banner">{statusMessage}</div>}
              <p className="method-note" style={{ marginTop: 12 }}>
                {language === 'zh'
                  ? `数据来源声明：国家统计时间序列来自 ${DATA_PROVENANCE.institution}（${DATA_PROVENANCE.license}，抓取时间 ${DATA_PROVENANCE.retrievedAt}）；地理边界与海岸线矢量来自 Natural Earth / world-atlas（Public Domain）。所有未观测年份显示“暂无可靠数据”，绝不伪造统计值。`
                  : `Data Attribution: Statistical series from ${DATA_PROVENANCE.institution} (${DATA_PROVENANCE.license}, retrieved ${DATA_PROVENANCE.retrievedAt}); vector coastlines/borders from Natural Earth / world-atlas (Public Domain). Missing observations are never fabricated.`}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
