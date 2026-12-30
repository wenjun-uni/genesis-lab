/* ============================================================================
 * PROJECT GENESIS — Interactive Application State & UI Controller
 * ============================================================================
 * Coordinates deterministic simulation state, 3D Globe Engine, Chart.js
 * multi-scenario visualizations, Policy Lab sliders, Country Intelligence
 * Drawer, Timeline Playback, and localStorage / JSON State Persistence.
 * ============================================================================ */

(function (root) {
  'use strict';

  const STORAGE_KEY = 'genesis_saved_states_v1';

  const METRIC_META = {
    warmingC: { label: 'Global Warming (°C)', unit: '°C', prefix: '+' },
    gdpT: { label: 'Global GDP ($T)', unit: 'T', prefix: '$' },
    populationB: { label: 'Population (B)', unit: 'B', prefix: '' },
    co2Ppm: { label: 'Atmospheric CO₂ (ppm)', unit: ' ppm', prefix: '' },
    renewableShare: { label: 'Renewable Energy (%)', unit: '%', prefix: '' },
    aiIndex: { label: 'AI Capability Index', unit: '', prefix: '' },
    migrationM: { label: 'Climate Migration (M/yr)', unit: 'M', prefix: '' },
    foodWaterIndex: { label: 'Food & Water Security', unit: '', prefix: '' }
  };

  function safeStorageGet() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function safeStorageSet(list) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function showToast(msg, tone) {
    const el = document.getElementById('genesis-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-medium tracking-wide border backdrop-blur-xl transition-all duration-300 shadow-2xl ' +
      (tone === 'warn'
        ? 'bg-amber-950/85 border-amber-400/40 text-amber-100'
        : 'bg-slate-900/90 border-sky-400/40 text-sky-100');
    el.style.opacity = '1';
    el.style.pointerEvents = 'auto';
    clearTimeout(el._timer);
    el._timer = setTimeout(function () {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }, 2600);
  }

  function initApp() {
    const Data = root.GenesisData;
    const Sim = root.GenesisSim;
    const Globe = root.GenesisGlobe;

    if (!Data || !Sim || !Globe) return;

    // Application State
    const appState = {
      scenarioId: 'baseline',
      customScenarios: {},
      params: Object.assign({}, Data.SCENARIOS.baseline.params),
      presetRuns: Sim.runAllPresetScenarios(),
      activeRun: null,
      countryTrajectories: {},
      year: 2026,
      playing: false,
      speed: 2, // years per second
      playTimer: null,
      compareMode: false,
      activeMetric: 'warmingC',
      activeCountry: 'USA',
      countryMetric: 'gdpT',
      leftTab: 'telemetry',
      leftOpen: window.innerWidth >= 1024,
      rightOpen: window.innerWidth >= 1280
    };

    appState.activeRun = appState.presetRuns.baseline;

    function computeAllCountryTrajectories() {
      const map = {};
      for (let i = 0; i < Data.COUNTRIES.length; i++) {
        const c = Data.COUNTRIES[i];
        map[c.code] = Sim.simulateCountryTrajectory(c.code, appState.activeRun.timeline, appState.params);
      }
      appState.countryTrajectories = map;
    }
    computeAllCountryTrajectories();

    // Initialize 3D Globe
    const globeContainer = document.getElementById('globe-viewport');
    const tooltipEl = document.getElementById('globe-tooltip');

    const globeEngine = Globe.createGlobeEngine(globeContainer, Data.COUNTRIES, Data.TRADE_CORRIDORS, {
      onSelectCountry: function (code) {
        appState.activeCountry = code;
        appState.rightOpen = true;
        syncDrawerVisibility();
        renderCountryPanel();
      },
      onHoverCountry: function (code, x, y) {
        if (!tooltipEl) return;
        if (!code) {
          tooltipEl.classList.add('hidden');
          return;
        }
        const c = Data.COUNTRIES.find(function (item) { return item.code === code; });
        const snap = getCountrySnapshot(code);
        if (!c || !snap) return;
        tooltipEl.innerHTML =
          '<div class="font-semibold text-white text-xs">' + c.name + ' <span class="text-sky-400 font-mono">[' + c.code + ']</span></div>' +
          '<div class="text-[11px] text-slate-300 font-mono mt-0.5">GDP $' + snap.gdpT.toFixed(2) + 'T · Pop ' + snap.popM.toFixed(1) + 'M</div>' +
          '<div class="text-[10px] text-slate-400 mt-0.5">CO₂ ' + snap.co2Mt + ' Mt · Ren ' + snap.renewablePct + '% · Click to inspect</div>';
        tooltipEl.style.left = Math.min(window.innerWidth - 220, x + 14) + 'px';
        tooltipEl.style.top = Math.max(64, y - 16) + 'px';
        tooltipEl.classList.remove('hidden');
      },
      onHoverMove: function (x, y) {
        if (!tooltipEl || tooltipEl.classList.contains('hidden')) return;
        tooltipEl.style.left = Math.min(window.innerWidth - 220, x + 14) + 'px';
        tooltipEl.style.top = Math.max(64, y - 16) + 'px';
      }
    });

    if (globeEngine.isFallback2D) {
      showToast('WebGL unavailable on this hardware — running 2D orthographic globe fallback.', 'warn');
    }

    function getYearIndex() {
      return Math.max(0, Math.min(appState.activeRun.timeline.length - 1, appState.year - Sim.START_YEAR));
    }

    function getCurrentGlobal() {
      return appState.activeRun.timeline[getYearIndex()];
    }

    function getCountrySnapshot(code) {
      const traj = appState.countryTrajectories[code];
      if (!traj) return null;
      return traj[getYearIndex()];
    }

    function getCountrySnapshotMap() {
      const idx = getYearIndex();
      const out = {};
      for (let i = 0; i < Data.COUNTRIES.length; i++) {
        const code = Data.COUNTRIES[i].code;
        out[code] = appState.countryTrajectories[code][idx];
      }
      return out;
    }

    // Charts
    let globalChart = null;
    let countryChart = null;

    function initCharts() {
      if (typeof Chart === 'undefined') return;
      Chart.defaults.color = '#94a3b8';
      Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
      Chart.defaults.font.size = 10;

      const gCtx = document.getElementById('global-trend-chart');
      if (gCtx) {
        globalChart = new Chart(gCtx, {
          type: 'line',
          data: { labels: [], datasets: [] },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
              legend: { display: false, labels: { boxWidth: 8, color: '#cbd5e1', font: { size: 10 } } },
              tooltip: {
                backgroundColor: 'rgba(8, 12, 22, 0.94)',
                borderColor: 'rgba(56, 189, 248, 0.3)',
                borderWidth: 1,
                titleColor: '#f8fafc',
                bodyColor: '#cbd5e1'
              }
            },
            scales: {
              x: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { maxTicksLimit: 6 } },
              y: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { maxTicksLimit: 5 } }
            }
          }
        });
      }

      const cCtx = document.getElementById('country-trend-chart');
      if (cCtx) {
        countryChart = new Chart(cCtx, {
          type: 'line',
          data: { labels: [], datasets: [] },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: 'rgba(8, 12, 22, 0.94)',
                borderColor: 'rgba(56, 189, 248, 0.3)',
                borderWidth: 1
              }
            },
            scales: {
              x: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { maxTicksLimit: 5 } },
              y: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { maxTicksLimit: 4 } }
            }
          }
        });
      }
    }

    function updateGlobalChart() {
      if (!globalChart) return;
      const metric = appState.activeMetric;
      const years = appState.activeRun.timeline.map(function (r) { return r.year; });
      const datasets = [];

      if (appState.compareMode) {
        const ids = Object.keys(Data.SCENARIOS);
        for (let i = 0; i < ids.length; i++) {
          const sc = Data.SCENARIOS[ids[i]];
          const run = appState.presetRuns[ids[i]];
          datasets.push({
            label: sc.shortName,
            data: run.timeline.map(function (r) { return r[metric]; }),
            borderColor: sc.color,
            backgroundColor: sc.color + '22',
            borderWidth: ids[i] === appState.scenarioId ? 2.6 : 1.35,
            pointRadius: 0,
            tension: 0.25
          });
        }
        if (appState.scenarioId === 'custom' || appState.customScenarios[appState.scenarioId]) {
          datasets.push({
            label: 'Active Custom',
            data: appState.activeRun.timeline.map(function (r) { return r[metric]; }),
            borderColor: '#f8fafc',
            borderDash: [4, 3],
            borderWidth: 2.2,
            pointRadius: 0,
            tension: 0.25
          });
        }
        globalChart.options.plugins.legend.display = true;
      } else {
        const scMeta = Data.SCENARIOS[appState.scenarioId] || { shortName: 'Custom', color: '#38bdf8' };
        const idx = getYearIndex();
        datasets.push({
          label: scMeta.shortName,
          data: appState.activeRun.timeline.map(function (r) { return r[metric]; }),
          borderColor: scMeta.color,
          backgroundColor: scMeta.color + '22',
          fill: true,
          borderWidth: 2.2,
          pointRadius: years.map(function (_, i) { return i === idx ? 4 : 0; }),
          pointBackgroundColor: '#ffffff',
          tension: 0.25
        });
        globalChart.options.plugins.legend.display = false;
      }

      globalChart.data.labels = years;
      globalChart.data.datasets = datasets;
      globalChart.update('none');
    }

    function updateCountryChart() {
      if (!countryChart) return;
      const traj = appState.countryTrajectories[appState.activeCountry];
      if (!traj) return;
      const m = appState.countryMetric;
      const idx = getYearIndex();
      const colorMap = { gdpT: '#10b981', popM: '#38bdf8', co2Mt: '#f59e0b', renewablePct: '#06b6d4', climateRisk: '#ef4444' };
      const col = colorMap[m] || '#38bdf8';

      countryChart.data.labels = traj.map(function (r) { return r.year; });
      countryChart.data.datasets = [{
        label: m,
        data: traj.map(function (r) { return r[m]; }),
        borderColor: col,
        backgroundColor: col + '22',
        fill: true,
        borderWidth: 2,
        pointRadius: traj.map(function (_, i) { return i === idx ? 4 : 0; }),
        pointBackgroundColor: '#ffffff',
        tension: 0.25
      }];
      countryChart.update('none');
    }

    function renderGlobalTelemetry() {
      const g = getCurrentGlobal();
      const b = Data.GLOBAL_BASELINE_2026;
      const isBaseYear = g.year === 2026;

      // Top HUD & Timeline Year
      setText('hud-year', String(g.year));
      setText('timeline-year-badge', String(g.year));
      const era = g.year === 2026 ? 'Observed Baseline' : (g.year <= 2045 ? 'Near-Term Transition' : (g.year <= 2075 ? 'Mid-Century Divergence' : 'Late-Century Regime'));
      setText('timeline-era-label', era);

      const provPill = document.getElementById('data-status-pill');
      if (provPill) {
        provPill.textContent = isBaseYear ? '2026 BASELINE (PUBLIC + SYNTHETIC)' : 'HYPOTHETICAL SIMULATION (' + g.year + ')';
        provPill.className = 'hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono tracking-wider border ' +
          (isBaseYear ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300' : 'bg-sky-500/10 border-sky-400/30 text-sky-300');
      }

      // 4 Hero KPIs
      setText('kpi-pop', g.populationB.toFixed(2) + 'B');
      setText('kpi-pop-delta', fmtDelta(g.populationB - b.populationB, 'B'));
      setText('kpi-gdp', '$' + g.gdpT.toFixed(0) + 'T');
      setText('kpi-gdp-delta', fmtDelta(g.gdpT - b.gdpT, 'T', '$'));
      setText('kpi-warming', '+' + g.warmingC.toFixed(2) + '°C');
      setText('kpi-warming-delta', fmtDelta(g.warmingC - b.warmingC, '°C'));
      const warmEl = document.getElementById('kpi-warming');
      if (warmEl) {
        warmEl.className = 'text-lg font-semibold font-mono tabular-nums ' +
          (g.warmingC >= 3.0 ? 'text-rose-400' : (g.warmingC >= 2.2 ? 'text-amber-300' : 'text-emerald-300'));
      }
      setText('kpi-co2', g.co2Ppm.toFixed(1) + ' ppm');
      setText('kpi-co2-delta', fmtDelta(g.co2Ppm - b.co2Ppm, ' ppm'));

      // 11-Variable Interconnected Civilization Matrix
      const matrixEl = document.getElementById('civilization-matrix');
      if (matrixEl) {
        const items = [
          { name: 'Renewables', val: g.renewableShare.toFixed(1) + '%', pct: g.renewableShare, col: 'bg-emerald-400' },
          { name: 'CO₂ Emissions', val: g.co2EmissionsGt.toFixed(1) + ' Gt', pct: Math.min(100, Math.max(0, (g.co2EmissionsGt / 70) * 100)), col: g.co2EmissionsGt > 35 ? 'bg-rose-400' : 'bg-sky-400' },
          { name: 'Energy Demand', val: g.energyEJ.toFixed(0) + ' EJ', pct: Math.min(100, (g.energyEJ / 1400) * 100), col: 'bg-cyan-400' },
          { name: 'AI Capability', val: g.aiIndex.toFixed(1), pct: g.aiIndex, col: 'bg-purple-400' },
          { name: 'Tech Progress', val: g.techIndex.toFixed(1), pct: g.techIndex, col: 'bg-indigo-400' },
          { name: 'Global Trade', val: g.tradeIndex.toFixed(1), pct: g.tradeIndex, col: 'bg-sky-400' },
          { name: 'Urbanization', val: g.urbanizationPct.toFixed(1) + '%', pct: g.urbanizationPct, col: 'bg-teal-400' },
          { name: 'Food & Water', val: g.foodWaterIndex.toFixed(1), pct: g.foodWaterIndex, col: g.foodWaterIndex < 55 ? 'bg-amber-400' : 'bg-emerald-400' },
          { name: 'Public Health', val: g.healthIndex.toFixed(1), pct: g.healthIndex, col: 'bg-emerald-300' },
          { name: 'Education', val: g.educationIndex.toFixed(1), pct: g.educationIndex, col: 'bg-sky-300' },
          { name: 'Migration Flow', val: g.migrationM.toFixed(1) + 'M/yr', pct: Math.min(100, (g.migrationM / 320) * 100), col: g.migrationM > 120 ? 'bg-rose-400' : 'bg-amber-300' }
        ];
        matrixEl.innerHTML = items.map(function (it) {
          return '<div class="py-1">' +
            '<div class="flex justify-between text-[11px] mb-0.5"><span class="text-slate-400">' + it.name + '</span><span class="font-mono text-slate-100 tabular-nums">' + it.val + '</span></div>' +
            '<div class="h-1 bg-slate-800/90 rounded-full overflow-hidden"><div class="h-full ' + it.col + ' rounded-full transition-all duration-150" style="width:' + Math.max(2, Math.min(100, it.pct)).toFixed(1) + '%"></div></div>' +
            '</div>';
        }).join('');
      }

      // Sync scrubber
      const scrubber = document.getElementById('timeline-scrubber');
      if (scrubber) scrubber.value = String(g.year);

      // Update 3D Globe
      globeEngine.updateSimulationState(g, getCountrySnapshotMap());
      updateGlobalChart();
    }

    function renderCountryDirectory(filterText) {
      const listEl = document.getElementById('country-directory');
      if (!listEl) return;
      const q = (filterText || '').trim().toLowerCase();
      const filtered = Data.COUNTRIES.filter(function (c) {
        return !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.region.toLowerCase().includes(q);
      });
      if (filtered.length === 0) {
        listEl.innerHTML = '<div class="text-[11px] text-slate-500 py-2 text-center">No matching nations found.</div>';
        return;
      }
      listEl.innerHTML = filtered.map(function (c) {
        const active = c.code === appState.activeCountry;
        return '<button type="button" data-country-pick="' + c.code + '" class="px-2 py-1 rounded-md text-[11px] font-medium transition border ' +
          (active ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700') +
          '">' + c.code + '</button>';
      }).join('');
    }

    function renderCountryPanel() {
      const c = Data.COUNTRIES.find(function (x) { return x.code === appState.activeCountry; });
      const snap = getCountrySnapshot(appState.activeCountry);
      if (!c || !snap) return;

      renderCountryDirectory(document.getElementById('country-search') ? document.getElementById('country-search').value : '');
      globeEngine.selectCountry(c.code, false);

      setText('country-name', c.name);
      setText('country-subtitle', c.region + ' · ' + c.hub + ' · ' + snap.year);
      setText('country-pop', snap.popM.toFixed(1) + 'M');
      setText('country-gdp', '$' + snap.gdpT.toFixed(2) + 'T');
      setText('country-gdp-pc', '$' + snap.gdpPerCapita.toLocaleString());
      setText('country-co2', snap.co2Mt.toLocaleString() + ' Mt');
      setText('country-urban', snap.urbanPct.toFixed(1) + '%');
      setText('country-age', c.medianAge.toFixed(1) + ' yrs');
      setText('country-ai', snap.aiScore.toFixed(1) + ' / 100');
      setText('country-risk', snap.climateRisk.toFixed(1) + ' / 100');

      const riskEl = document.getElementById('country-risk');
      if (riskEl) {
        riskEl.className = 'text-sm font-semibold font-mono tabular-nums ' +
          (snap.climateRisk >= 65 ? 'text-rose-400' : (snap.climateRisk >= 40 ? 'text-amber-300' : 'text-emerald-300'));
      }

      // Energy mix stacked bar
      const barRen = document.getElementById('energy-bar-ren');
      const barNuc = document.getElementById('energy-bar-nuc');
      const barFos = document.getElementById('energy-bar-fos');
      if (barRen) barRen.style.width = snap.renewablePct + '%';
      if (barNuc) barNuc.style.width = snap.nuclearPct + '%';
      if (barFos) barFos.style.width = snap.fossilPct + '%';
      setText('energy-mix-labels', 'Ren ' + snap.renewablePct.toFixed(0) + '% · Nuc ' + snap.nuclearPct.toFixed(0) + '% · Fossil ' + snap.fossilPct.toFixed(0) + '%');

      // Provenance badge
      const provEl = document.getElementById('country-provenance');
      if (provEl) {
        if (snap.year === 2026) {
          provEl.innerHTML = '<span class="text-emerald-300">OBSERVED 2025–26:</span> IMF GDP, UN Pop' +
            (c.provenance.co2 === 'observed' ? ', GCB CO₂' : '') +
            (c.provenance.ndGain === 'observed' ? ', ND-GAIN' : '') +
            ' · <span class="text-amber-300">SYNTHETIC:</span> AI/Tech scores';
        } else {
          provEl.innerHTML = '<span class="text-sky-300">SIMULATED TRAJECTORY (' + snap.year + '):</span> Hypothetical model output coupled to global scenario.';
        }
      }

      // Trade partners
      const partnersEl = document.getElementById('country-partners');
      if (partnersEl) {
        partnersEl.innerHTML = c.partners.map(function (pCode) {
          const p = Data.COUNTRIES.find(function (x) { return x.code === pCode; });
          const label = p ? p.name : pCode;
          return '<button type="button" data-partner-fly="' + pCode + '" class="px-2 py-0.5 rounded-full text-[10px] bg-slate-800/80 border border-slate-700/80 text-slate-300 hover:border-sky-400/60 hover:text-sky-200 transition">' + label + '</button>';
        }).join('');
      }

      updateCountryChart();
    }

    function syncSlidersToParams() {
      const fields = ['aiInvestment', 'cleanEnergyPolicy', 'carbonTaxStrength', 'tradeOpenness', 'humanCapitalFunding', 'climateSensitivity'];
      for (let i = 0; i < fields.length; i++) {
        const k = fields[i];
        const inp = document.getElementById('param-' + k);
        const val = document.getElementById('val-' + k);
        if (inp) inp.value = String(appState.params[k]);
        if (val) val.textContent = Number(appState.params[k]).toFixed(2) + '×';
      }
      const seedInp = document.getElementById('param-seed');
      if (seedInp) seedInp.value = String(appState.params.seed);
    }

    function applyScenario(id) {
      const sc = Data.SCENARIOS[id] || appState.customScenarios[id];
      if (!sc) return;
      appState.scenarioId = id;
      appState.params = Object.assign({}, sc.params);
      appState.activeRun = appState.presetRuns[id] || Sim.runSimulation(appState.params);
      computeAllCountryTrajectories();
      syncSlidersToParams();
      setText('scenario-desc', sc.description || sc.tagline || 'Custom simulation scenario.');
      const sel = document.getElementById('scenario-select');
      if (sel) sel.value = id;
      renderGlobalTelemetry();
      renderCountryPanel();
    }

    function recomputeCustomParams() {
      appState.scenarioId = 'custom';
      appState.activeRun = Sim.runSimulation(appState.params);
      computeAllCountryTrajectories();
      const sel = document.getElementById('scenario-select');
      if (sel) sel.value = 'custom';
      setText('scenario-desc', 'Live custom parameter configuration. Save this configuration as a named scenario or snapshot.');
      renderGlobalTelemetry();
      renderCountryPanel();
    }

    function rebuildScenarioDropdown() {
      const sel = document.getElementById('scenario-select');
      if (!sel) return;
      let html = '';
      const presetIds = Object.keys(Data.SCENARIOS);
      for (let i = 0; i < presetIds.length; i++) {
        const s = Data.SCENARIOS[presetIds[i]];
        html += '<option value="' + s.id + '">' + s.name + '</option>';
      }
      const customIds = Object.keys(appState.customScenarios);
      for (let i = 0; i < customIds.length; i++) {
        const s = appState.customScenarios[customIds[i]];
        html += '<option value="' + s.id + '">★ ' + s.name + '</option>';
      }
      html += '<option value="custom">Custom (Live Sliders)</option>';
      sel.innerHTML = html;
      sel.value = appState.scenarioId;
    }

    // Playback Loop
    function setPlaying(shouldPlay) {
      appState.playing = !!shouldPlay;
      clearInterval(appState.playTimer);
      appState.playTimer = null;
      const playBtn = document.getElementById('btn-play-pause');
      if (playBtn) {
        playBtn.setAttribute('aria-label', appState.playing ? 'Pause simulation' : 'Play simulation');
        playBtn.innerHTML = appState.playing
          ? '<i data-lucide="pause" class="w-4 h-4"></i>'
          : '<i data-lucide="play" class="w-4 h-4"></i>';
        if (root.lucide) root.lucide.createIcons();
      }
      if (appState.playing) {
        if (appState.year >= Sim.END_YEAR) appState.year = Sim.START_YEAR;
        const intervalMs = Math.max(90, Math.round(1000 / appState.speed));
        appState.playTimer = setInterval(function () {
          if (appState.year >= Sim.END_YEAR) {
            setPlaying(false);
            return;
          }
          appState.year += 1;
          renderGlobalTelemetry();
          renderCountryPanel();
        }, intervalMs);
      }
    }

    function syncDrawerVisibility() {
      const left = document.getElementById('left-rail');
      const right = document.getElementById('right-drawer');
      if (left) left.classList.toggle('hidden', !appState.leftOpen);
      if (right) right.classList.toggle('hidden', !appState.rightOpen);
    }

    function switchLeftTab(tab) {
      appState.leftTab = tab;
      const tabs = ['telemetry', 'policy', 'layers'];
      for (let i = 0; i < tabs.length; i++) {
        const t = tabs[i];
        const pane = document.getElementById('pane-' + t);
        const btn = document.getElementById('tab-btn-' + t);
        if (pane) pane.classList.toggle('hidden', t !== tab);
        if (btn) {
          btn.className = 'flex-1 py-1.5 text-[11px] font-medium rounded-md transition ' +
            (t === tab ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40' : 'text-slate-400 hover:text-slate-200 border border-transparent');
        }
      }
      if (tab === 'telemetry') updateGlobalChart();
    }

    // Save / Restore Modal Logic
    function renderSavedStatesList() {
      const list = safeStorageGet();
      const el = document.getElementById('saved-states-list');
      if (!el) return;
      if (list.length === 0) {
        el.innerHTML = '<div class="text-xs text-slate-500 py-4 text-center">No saved snapshots yet. Save your current simulation state above.</div>';
        return;
      }
      el.innerHTML = list.map(function (item, idx) {
        return '<div class="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/70 border border-slate-800">' +
          '<div><div class="text-xs font-medium text-slate-100">' + escapeHtml(item.name) + '</div>' +
          '<div class="text-[10px] text-slate-400 font-mono">Year ' + item.year + ' · ' + escapeHtml(item.scenarioId) + ' · Seed ' + item.params.seed + '</div></div>' +
          '<div class="flex gap-1.5">' +
          '<button type="button" data-load-slot="' + idx + '" class="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px] hover:bg-sky-500/30">Load</button>' +
          '<button type="button" data-del-slot="' + idx + '" class="px-2 py-1 rounded bg-rose-500/15 border border-rose-400/30 text-rose-300 text-[11px] hover:bg-rose-500/25">Del</button>' +
          '</div></div>';
      }).join('');
    }

    function renderMethodologySources() {
      const el = document.getElementById('sources-registry-list');
      if (!el) return;
      el.innerHTML = Data.DATA_SOURCES_REGISTRY.map(function (src) {
        const isSyn = src.id === 'genesis_synthetic';
        return '<div class="p-3 rounded-lg bg-slate-900/70 border ' + (isSyn ? 'border-amber-500/30' : 'border-slate-800') + '">' +
          '<div class="flex items-center justify-between gap-2">' +
          '<span class="text-xs font-semibold text-slate-100">' + src.name + '</span>' +
          '<span class="text-[10px] font-mono px-2 py-0.5 rounded-full ' + (isSyn ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300') + '">' + src.license + '</span>' +
          '</div>' +
          '<div class="text-[11px] text-slate-300 mt-1">' + src.coverage + '</div>' +
          '<div class="text-[10px] text-slate-500 mt-1">Limitations: ' + src.limitations + '</div>' +
          '</div>';
      }).join('');
    }

    // Bind All Interactive Controls
    function bindEvents() {
      // Scenario selector
      const sel = document.getElementById('scenario-select');
      if (sel) {
        sel.addEventListener('change', function () {
          if (sel.value === 'custom') {
            switchLeftTab('policy');
            appState.leftOpen = true;
            syncDrawerVisibility();
          } else {
            applyScenario(sel.value);
          }
        });
      }

      // Left rail tabs
      ['telemetry', 'policy', 'layers'].forEach(function (t) {
        const btn = document.getElementById('tab-btn-' + t);
        if (btn) btn.addEventListener('click', function () { switchLeftTab(t); });
      });

      // Compare mode toggle
      const cmpBtn = document.getElementById('btn-compare-toggle');
      if (cmpBtn) {
        cmpBtn.addEventListener('click', function () {
          appState.compareMode = !appState.compareMode;
          cmpBtn.classList.toggle('bg-sky-500/25', appState.compareMode);
          cmpBtn.classList.toggle('border-sky-400/60', appState.compareMode);
          cmpBtn.classList.toggle('text-sky-200', appState.compareMode);
          appState.leftOpen = true;
          syncDrawerVisibility();
          switchLeftTab('telemetry');
          updateGlobalChart();
          showToast(appState.compareMode ? 'Comparing all 6 futures simultaneously' : 'Single scenario trend view');
        });
      }

      // Metric selector for Global Chart
      const mSel = document.getElementById('global-metric-select');
      if (mSel) {
        mSel.addEventListener('change', function () {
          appState.activeMetric = mSel.value;
          updateGlobalChart();
        });
      }

      // Country metric selector
      const cmSel = document.getElementById('country-metric-select');
      if (cmSel) {
        cmSel.addEventListener('change', function () {
          appState.countryMetric = cmSel.value;
          updateCountryChart();
        });
      }

      // Country search & click delegation
      const cSearch = document.getElementById('country-search');
      if (cSearch) {
        cSearch.addEventListener('input', function () {
          renderCountryDirectory(cSearch.value);
        });
      }

      const cDir = document.getElementById('country-directory');
      if (cDir) {
        cDir.addEventListener('click', function (e) {
          const btn = e.target.closest('[data-country-pick]');
          if (!btn) return;
          const code = btn.getAttribute('data-country-pick');
          appState.activeCountry = code;
          globeEngine.selectCountry(code, true);
          renderCountryPanel();
        });
      }

      const cPartners = document.getElementById('country-partners');
      if (cPartners) {
        cPartners.addEventListener('click', function (e) {
          const btn = e.target.closest('[data-partner-fly]');
          if (!btn) return;
          const code = btn.getAttribute('data-partner-fly');
          appState.activeCountry = code;
          globeEngine.selectCountry(code, true);
          renderCountryPanel();
        });
      }

      // Policy sliders
      ['aiInvestment', 'cleanEnergyPolicy', 'carbonTaxStrength', 'tradeOpenness', 'humanCapitalFunding', 'climateSensitivity'].forEach(function (k) {
        const inp = document.getElementById('param-' + k);
        if (!inp) return;
        inp.addEventListener('input', function () {
          appState.params[k] = Number(inp.value);
          setText('val-' + k, Number(inp.value).toFixed(2) + '×');
          recomputeCustomParams();
        });
      });

      const seedInp = document.getElementById('param-seed');
      if (seedInp) {
        seedInp.addEventListener('change', function () {
          appState.params.seed = Math.max(1, parseInt(seedInp.value, 10) || 202601);
          recomputeCustomParams();
          showToast('Simulation seed updated to ' + appState.params.seed);
        });
      }

      const saveCustomBtn = document.getElementById('btn-save-custom-scenario');
      if (saveCustomBtn) {
        saveCustomBtn.addEventListener('click', function () {
          const nameInp = document.getElementById('custom-scenario-name');
          const name = (nameInp && nameInp.value.trim()) || ('Custom Scenario ' + (Object.keys(appState.customScenarios).length + 1));
          const id = 'custom_' + Date.now();
          appState.customScenarios[id] = {
            id: id,
            name: name,
            shortName: name.slice(0, 14),
            color: '#f472b6',
            description: 'User-defined custom policy configuration.',
            params: Object.assign({}, appState.params)
          };
          appState.scenarioId = id;
          rebuildScenarioDropdown();
          if (nameInp) nameInp.value = '';
          showToast('Saved custom scenario: ' + name);
        });
      }

      const resetParamsBtn = document.getElementById('btn-reset-params');
      if (resetParamsBtn) {
        resetParamsBtn.addEventListener('click', function () {
          applyScenario('baseline');
          showToast('Reset parameters to Baseline Development');
        });
      }

      // Globe Layers & Lens
      ['clouds', 'atmosphere', 'cityLights', 'tradeArcs', 'satellites', 'particles', 'autoRotate', 'dayNightCycle'].forEach(function (layer) {
        const chk = document.getElementById('layer-' + layer);
        if (!chk) return;
        chk.addEventListener('change', function () {
          globeEngine.setLayer(layer, chk.checked);
        });
      });

      const lensBar = document.getElementById('lens-selector');
      if (lensBar) {
        lensBar.addEventListener('click', function (e) {
          const btn = e.target.closest('[data-lens]');
          if (!btn) return;
          const lens = btn.getAttribute('data-lens');
          globeEngine.setLens(lens);
          lensBar.querySelectorAll('[data-lens]').forEach(function (b) {
            const on = b.getAttribute('data-lens') === lens;
            b.className = 'px-2.5 py-1.5 rounded-md text-[11px] font-medium border transition ' +
              (on ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200');
          });
        });
      }

      // Timeline controls
      const playBtn = document.getElementById('btn-play-pause');
      if (playBtn) playBtn.addEventListener('click', function () { setPlaying(!appState.playing); });

      const rewindBtn = document.getElementById('btn-rewind');
      if (rewindBtn) {
        rewindBtn.addEventListener('click', function () {
          setPlaying(false);
          appState.year = Sim.START_YEAR;
          renderGlobalTelemetry();
          renderCountryPanel();
        });
      }

      const stepBack = document.getElementById('btn-step-back');
      if (stepBack) {
        stepBack.addEventListener('click', function () {
          setPlaying(false);
          appState.year = Math.max(Sim.START_YEAR, appState.year - 1);
          renderGlobalTelemetry();
          renderCountryPanel();
        });
      }

      const stepFwd = document.getElementById('btn-step-fwd');
      if (stepFwd) {
        stepFwd.addEventListener('click', function () {
          setPlaying(false);
          appState.year = Math.min(Sim.END_YEAR, appState.year + 1);
          renderGlobalTelemetry();
          renderCountryPanel();
        });
      }

      const scrubber = document.getElementById('timeline-scrubber');
      if (scrubber) {
        scrubber.addEventListener('input', function () {
          appState.year = parseInt(scrubber.value, 10) || Sim.START_YEAR;
          renderGlobalTelemetry();
          renderCountryPanel();
        });
      }

      document.querySelectorAll('[data-speed]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          appState.speed = Number(btn.getAttribute('data-speed')) || 2;
          document.querySelectorAll('[data-speed]').forEach(function (b) {
            const on = Number(b.getAttribute('data-speed')) === appState.speed;
            b.className = 'px-2 py-1 rounded text-[10px] font-mono transition ' +
              (on ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50' : 'text-slate-400 hover:text-slate-200 border border-transparent');
          });
          if (appState.playing) setPlaying(true);
        });
      });

      // Reset camera & drawer toggles
      const resetCamBtn = document.getElementById('btn-reset-camera');
      if (resetCamBtn) {
        resetCamBtn.addEventListener('click', function () {
          globeEngine.selectCountry(null, false);
          globeEngine.resetCamera();
          showToast('Camera reset to orbital overview');
        });
      }

      const toggleLeft = document.getElementById('btn-toggle-left');
      if (toggleLeft) {
        toggleLeft.addEventListener('click', function () {
          appState.leftOpen = !appState.leftOpen;
          syncDrawerVisibility();
        });
      }

      const toggleRight = document.getElementById('btn-toggle-right');
      if (toggleRight) {
        toggleRight.addEventListener('click', function () {
          appState.rightOpen = !appState.rightOpen;
          syncDrawerVisibility();
        });
      }

      // Modals
      const openSaveBtn = document.getElementById('btn-open-save');
      const saveModal = document.getElementById('modal-save');
      const closeSaveBtn = document.getElementById('btn-close-save');
      if (openSaveBtn && saveModal) {
        openSaveBtn.addEventListener('click', function () {
          renderSavedStatesList();
          saveModal.classList.remove('hidden');
        });
      }
      if (closeSaveBtn && saveModal) {
        closeSaveBtn.addEventListener('click', function () { saveModal.classList.add('hidden'); });
      }

      const saveSnapBtn = document.getElementById('btn-save-snapshot');
      if (saveSnapBtn) {
        saveSnapBtn.addEventListener('click', function () {
          const inp = document.getElementById('snapshot-name-input');
          const name = (inp && inp.value.trim()) || ('GENESIS Snapshot ' + appState.year);
          const list = safeStorageGet();
          list.unshift({
            name: name,
            savedAt: new Date().toISOString(),
            year: appState.year,
            scenarioId: appState.scenarioId,
            activeCountry: appState.activeCountry,
            params: Object.assign({}, appState.params)
          });
          safeStorageSet(list.slice(0, 12));
          if (inp) inp.value = '';
          renderSavedStatesList();
          showToast('Snapshot saved locally');
        });
      }

      const savedListEl = document.getElementById('saved-states-list');
      if (savedListEl) {
        savedListEl.addEventListener('click', function (e) {
          const loadBtn = e.target.closest('[data-load-slot]');
          const delBtn = e.target.closest('[data-del-slot]');
          const list = safeStorageGet();
          if (loadBtn) {
            const item = list[Number(loadBtn.getAttribute('data-load-slot'))];
            if (!item) return;
            appState.params = Object.assign({}, item.params);
            appState.year = item.year || 2026;
            appState.activeCountry = item.activeCountry || 'USA';
            appState.scenarioId = Data.SCENARIOS[item.scenarioId] ? item.scenarioId : 'custom';
            appState.activeRun = Sim.runSimulation(appState.params);
            computeAllCountryTrajectories();
            syncSlidersToParams();
            renderGlobalTelemetry();
            renderCountryPanel();
            if (saveModal) saveModal.classList.add('hidden');
            showToast('Restored snapshot: ' + item.name);
          } else if (delBtn) {
            list.splice(Number(delBtn.getAttribute('data-del-slot')), 1);
            safeStorageSet(list);
            renderSavedStatesList();
          }
        });
      }

      const exportBtn = document.getElementById('btn-export-json');
      if (exportBtn) {
        exportBtn.addEventListener('click', function () {
          const payload = JSON.stringify({
            platform: 'PROJECT GENESIS',
            year: appState.year,
            scenarioId: appState.scenarioId,
            params: appState.params,
            summary2100: appState.activeRun.summary
          }, null, 2);
          const ta = document.getElementById('json-io-area');
          if (ta) {
            ta.value = payload;
            ta.select();
            try { document.execCommand('copy'); } catch (e) {}
            showToast('State JSON generated and copied');
          }
        });
      }

      const importBtn = document.getElementById('btn-import-json');
      if (importBtn) {
        importBtn.addEventListener('click', function () {
          const ta = document.getElementById('json-io-area');
          if (!ta || !ta.value.trim()) {
            showToast('Paste valid GENESIS JSON first', 'warn');
            return;
          }
          try {
            const parsed = JSON.parse(ta.value);
            if (!parsed.params) throw new Error('Missing params');
            appState.params = Sim.sanitizeParams(parsed.params);
            appState.year = Math.max(Sim.START_YEAR, Math.min(Sim.END_YEAR, Number(parsed.year) || 2026));
            appState.scenarioId = 'custom';
            appState.activeRun = Sim.runSimulation(appState.params);
            computeAllCountryTrajectories();
            syncSlidersToParams();
            renderGlobalTelemetry();
            renderCountryPanel();
            if (saveModal) saveModal.classList.add('hidden');
            showToast('Imported simulation state');
          } catch (err) {
            showToast('Invalid JSON format', 'warn');
          }
        });
      }

      // Methodology Modal
      const openMethBtn = document.getElementById('btn-open-methodology');
      const methModal = document.getElementById('modal-methodology');
      const closeMethBtn = document.getElementById('btn-close-methodology');
      if (openMethBtn && methModal) {
        openMethBtn.addEventListener('click', function () {
          renderMethodologySources();
          methModal.classList.remove('hidden');
        });
      }
      if (closeMethBtn && methModal) {
        closeMethBtn.addEventListener('click', function () { methModal.classList.add('hidden'); });
      }

      // Keyboard shortcuts
      window.addEventListener('keydown', function (e) {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
        if (e.code === 'Space') {
          e.preventDefault();
          setPlaying(!appState.playing);
        } else if (e.code === 'ArrowRight') {
          setPlaying(false);
          appState.year = Math.min(Sim.END_YEAR, appState.year + 1);
          renderGlobalTelemetry();
          renderCountryPanel();
        } else if (e.code === 'ArrowLeft') {
          setPlaying(false);
          appState.year = Math.max(Sim.START_YEAR, appState.year - 1);
          renderGlobalTelemetry();
          renderCountryPanel();
        } else if (e.key === 'r' || e.key === 'R') {
          globeEngine.selectCountry(null, false);
          globeEngine.resetCamera();
        }
      });
    }

    // Helpers
    function setText(id, txt) {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    }

    function fmtDelta(d, suffix, prefix) {
      const sign = d >= 0 ? '+' : '';
      return sign + (prefix || '') + d.toFixed(1) + (suffix || '') + ' vs 2026';
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

    // Boot Sequence
    initCharts();
    rebuildScenarioDropdown();
    syncSlidersToParams();
    syncDrawerVisibility();
    switchLeftTab('telemetry');
    bindEvents();
    applyScenario('baseline');
    if (root.lucide) root.lucide.createIcons();
  }

  window.addEventListener('DOMContentLoaded', initApp);
}(typeof self !== 'undefined' ? self : this));
