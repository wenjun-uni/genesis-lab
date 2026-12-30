import React from 'react';
import {
  Activity,
  Bot,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Cpu,
  FileSpreadsheet,
  Flag,
  GitCompare,
  Globe2,
  LayoutDashboard,
  Settings,
  Ship,
  Sliders,
  Users,
  Zap,
} from 'lucide-react';
import { Language, ModuleId } from '../../types/genesis';
import { MODULE_LIST } from '../../i18n/translations';

interface SidebarNavProps {
  activeModule: ModuleId;
  collapsed: boolean;
  language: Language;
  onSelectModule: (id: ModuleId) => void;
  onToggleCollapse: () => void;
}

const MODULE_ICONS: Record<ModuleId, React.ReactNode> = {
  overview: <LayoutDashboard size={16} />,
  globe: <Globe2 size={16} />,
  countries: <Flag size={16} />,
  economy: <Activity size={16} />,
  demographics: <Users size={16} />,
  energy: <Zap size={16} />,
  climate: <CloudSun size={16} />,
  ai_tech: <Cpu size={16} />,
  trade: <Ship size={16} />,
  simulation: <Activity size={16} />,
  policy_lab: <Sliders size={16} />,
  scenarios: <GitCompare size={16} />,
  ai_analyst: <Bot size={16} />,
  reports: <FileSpreadsheet size={16} />,
  settings: <Settings size={16} />,
};

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeModule,
  collapsed,
  language,
  onSelectModule,
  onToggleCollapse,
}) => {
  return (
    <aside className={`sidebar-nav glass-panel ${collapsed ? 'collapsed' : ''}`} aria-label="Module Navigation">
      <div className="sidebar-header">
        {!collapsed && (
          <span className="sidebar-kicker">
            {language === 'zh' ? '文明推演工作台' : 'SIMULATION WORKBENCH'}
          </span>
        )}
        <button
          type="button"
          className="collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      <nav className="sidebar-list">
        {MODULE_LIST.map((mod) => {
          const active = mod.id === activeModule;
          return (
            <button
              key={mod.id}
              type="button"
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => onSelectModule(mod.id)}
              title={`${mod.num} ${language === 'zh' ? mod.zh : mod.en}`}
            >
              <span className="nav-icon">{MODULE_ICONS[mod.id]}</span>
              {!collapsed && (
                <>
                  <span className="nav-num">{mod.num}</span>
                  <span className="nav-label">{language === 'zh' ? mod.zh : mod.en}</span>
                </>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
