import React, { useEffect, useMemo } from 'react';
import {
  getAllTimelineEvents,
  getStateForYear,
  useGenesisStore,
} from './store/useGenesisStore';
import { IntroOverlay } from './components/Layout/IntroOverlay';
import { TopBar } from './components/Layout/TopBar';
import { SidebarNav } from './components/Layout/SidebarNav';
import { TimelineBar } from './components/Layout/TimelineBar';
import { RightInspectorPanel } from './components/Layout/RightInspectorPanel';
import { SearchModal } from './components/Modals/SearchModal';
import { HelpModal } from './components/Modals/HelpModal';
import { OverviewAndGlobeView } from './components/Modules/OverviewAndGlobeView';
import { CountriesAndRankingsView } from './components/Modules/CountriesAndRankingsView';
import { ThematicDomainViews } from './components/Modules/ThematicDomainViews';
import { SimulationAndPolicyViews } from './components/Modules/SimulationAndPolicyViews';
import { IntelligenceReportsSettingsView } from './components/Modules/IntelligenceReportsSettingsView';

export const App: React.FC = () => {
  const store = useGenesisStore();

  useEffect(() => {
    void store.initWorkspace();
  }, []);

  // Timeline playback loop
  useEffect(() => {
    if (!store.isPlaying) return;
    const intervalMs = Math.max(120, Math.round(700 / store.playbackSpeed));
    const maxYear = store.extendedHorizon ? 2200 : 2100;
    const timer = setInterval(() => {
      const current = useGenesisStore.getState().currentYear;
      if (current >= maxYear) {
        useGenesisStore.getState().setIsPlaying(false);
      } else {
        useGenesisStore.getState().setCurrentYear(current + 1);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [store.isPlaying, store.playbackSpeed, store.extendedHorizon]);

  // Global keyboard shortcuts (Cmd/Ctrl+K search, Space play/pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        useGenesisStore.getState().setShowSearchModal(true);
      } else if (
        e.code === 'Space' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName ?? '')
      ) {
        e.preventDefault();
        const s = useGenesisStore.getState();
        s.setIsPlaying(!s.isPlaying);
      } else if (e.key === 'Escape') {
        useGenesisStore.getState().setShowSearchModal(false);
        useGenesisStore.getState().setShowHelpModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const yearState = useMemo(
    () => getStateForYear(store.simulationResult, store.currentYear),
    [store.simulationResult, store.currentYear]
  );

  const timelineEvents = useMemo(
    () => getAllTimelineEvents(store.simulationResult),
    [store.simulationResult]
  );

  const renderCentralWorkspace = () => {
    const m = store.activeModule;
    if (m === 'overview' || m === 'globe') {
      return (
        <OverviewAndGlobeView
          mode={m}
          language={store.language}
          theme={store.theme}
          yearState={yearState}
          activeLayer={store.activeLayer}
          layerOpacity={store.layerOpacity}
          selectedIso3={store.selectedIso3}
          mapDimension={store.mapDimension}
          autoRotate={store.autoRotate}
          renderQuality={store.renderQuality}
          reducedMotion={store.reducedMotion}
          cameraTarget={store.cameraTarget}
          onSelectLayer={store.setActiveLayer}
          onChangeOpacity={store.setLayerOpacity}
          onToggleDimension={store.setMapDimension}
          onToggleAutoRotate={store.setAutoRotate}
          onSelectCountry={(iso) => store.selectCountry(iso, false)}
        />
      );
    }

    if (m === 'countries') {
      return (
        <CountriesAndRankingsView
          language={store.language}
          theme={store.theme}
          selectedIso3={store.selectedIso3}
          comparisonIso3s={store.comparisonIso3s}
          yearState={yearState}
          simulationResult={store.simulationResult}
          onSelectCountry={(iso) => store.selectCountry(iso, true)}
          onToggleCompare={store.toggleComparisonCountry}
        />
      );
    }

    if (
      m === 'economy' ||
      m === 'demographics' ||
      m === 'energy' ||
      m === 'climate' ||
      m === 'ai_tech' ||
      m === 'trade'
    ) {
      return (
        <ThematicDomainViews
          moduleId={m}
          language={store.language}
          theme={store.theme}
          yearState={yearState}
          simulationResult={store.simulationResult}
          onSelectCountry={(iso) => {
            store.selectCountry(iso, true);
            store.setActiveModule('countries');
          }}
        />
      );
    }

    if (m === 'simulation' || m === 'policy_lab' || m === 'scenarios') {
      return (
        <SimulationAndPolicyViews
          mode={m}
          language={store.language}
          theme={store.theme}
          scenarioId={store.scenarioId}
          seed={store.seed}
          stochasticMode={store.stochasticMode}
          extendedHorizon={store.extendedHorizon}
          parameters={store.parameters}
          canUndo={store.pastParams.length > 0}
          canRedo={store.futureParams.length > 0}
          simulationResult={store.simulationResult}
          comparedScenarioIds={store.comparedScenarioIds}
          experiments={store.experiments}
          onUpdateParameter={store.updateParameter}
          onUndo={store.undoParameter}
          onRedo={store.redoParameter}
          onResetParams={store.resetParameters}
          onSetSeed={store.setSeed}
          onSetStochastic={store.setStochasticMode}
          onSelectScenario={store.selectScenario}
          onToggleCompareScenario={store.toggleComparedScenario}
          onSaveExperiment={store.saveExperiment}
          onLoadExperiment={store.loadExperiment}
          onDeleteExperiment={store.deleteExperiment}
        />
      );
    }

    return (
      <IntelligenceReportsSettingsView
        mode={m}
        language={store.language}
        theme={store.theme}
        renderQuality={store.renderQuality}
        reducedMotion={store.reducedMotion}
        extendedHorizon={store.extendedHorizon}
        activeLayer={store.activeLayer}
        selectedIso3={store.selectedIso3}
        comparisonIso3s={store.comparisonIso3s}
        scenarioId={store.scenarioId}
        seed={store.seed}
        parameters={store.parameters}
        yearState={yearState}
        simulationResult={store.simulationResult}
        experiments={store.experiments}
        aiConfig={store.aiConfig}
        onSetAiConfig={store.setAiConfig}
        onSetLanguage={store.setLanguage}
        onToggleTheme={store.toggleTheme}
        onSetRenderQuality={store.setRenderQuality}
        onSetReducedMotion={store.setReducedMotion}
        onResetWorkspace={store.resetAllWorkspace}
        onImportWorkspace={store.importWorkspaceState}
      />
    );
  };

  return (
    <div className={`genesis-shell ${store.reducedMotion ? 'reduced-motion' : ''}`}>
      {store.showIntro && (
        <IntroOverlay
          language={store.language}
          reducedMotion={store.reducedMotion}
          onDismiss={store.dismissIntro}
        />
      )}

      <TopBar
        language={store.language}
        theme={store.theme}
        currentYear={store.currentYear}
        classification={yearState.classification}
        scenarioId={store.scenarioId}
        onToggleLanguage={() => store.setLanguage(store.language === 'zh' ? 'en' : 'zh')}
        onToggleTheme={store.toggleTheme}
        onOpenSearch={() => store.setShowSearchModal(true)}
        onOpenHelp={() => store.setShowHelpModal(true)}
        onNavigate={store.setActiveModule}
        onSelectScenario={store.selectScenario}
      />

      <div className={`workbench-body ${store.sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        <SidebarNav
          activeModule={store.activeModule}
          collapsed={store.sidebarCollapsed}
          language={store.language}
          onSelectModule={store.setActiveModule}
          onToggleCollapse={() => store.setSidebarCollapsed(!store.sidebarCollapsed)}
        />

        <main className="central-stage">{renderCentralWorkspace()}</main>

        <RightInspectorPanel
          language={store.language}
          theme={store.theme}
          selectedIso3={store.selectedIso3}
          yearState={yearState}
          simulationResult={store.simulationResult}
          comparisonIso3s={store.comparisonIso3s}
          onNavigate={store.setActiveModule}
          onToggleCompare={store.toggleComparisonCountry}
        />
      </div>

      <TimelineBar
        language={store.language}
        currentYear={store.currentYear}
        isPlaying={store.isPlaying}
        playbackSpeed={store.playbackSpeed}
        extendedHorizon={store.extendedHorizon}
        events={timelineEvents}
        selectedEvent={store.selectedEvent}
        onYearChange={store.setCurrentYear}
        onTogglePlay={() => store.setIsPlaying(!store.isPlaying)}
        onStep={(delta) => store.setCurrentYear(store.currentYear + delta)}
        onReset={() => {
          store.setIsPlaying(false);
          store.setCurrentYear(2025);
        }}
        onChangeSpeed={store.setPlaybackSpeed}
        onToggleExtended={store.setExtendedHorizon}
        onSelectEvent={store.setSelectedEvent}
      />

      <SearchModal
        open={store.showSearchModal}
        language={store.language}
        onClose={() => store.setShowSearchModal(false)}
        onSelectCountry={(iso) => store.selectCountry(iso, true)}
        onSelectScenario={store.selectScenario}
        onNavigate={store.setActiveModule}
      />

      <HelpModal
        open={store.showHelpModal}
        language={store.language}
        onClose={() => store.setShowHelpModal(false)}
      />
    </div>
  );
};

export default App;
