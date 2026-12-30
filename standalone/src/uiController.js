/* ============================================================================
 * GENESIS 2.0 | 创世纪 — 八大核心模块交互控制器与可视化引擎
 * ============================================================================ */
(function (root) {
  'use strict';

  const SNAPSHOT_KEY = 'genesis2_snapshots_v1';
  const LLM_STORAGE_SLOT = 'genesis2_llm_cfg_v1';

  function safeRead(key, fallback) {
    try { const raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function safeWrite(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]; });
  }

  function showToast(msg, warn) {
    const el = document.getElementById('genesis-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-medium border backdrop-blur-xl transition-all duration-300 shadow-2xl ' +
      (warn ? 'bg-amber-950/90 border-amber-400/40 text-amber-100' : 'bg-slate-900/90 border-sky-400/40 text-sky-100');
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; }, 2600);
  }

  // 图表渲染封装：优先 Chart.js，离线/CDN不可用时自动使用纯 Canvas2D 降级绘制
  const activeCharts = {};
  function renderLineChart(canvasId, labels, datasets, opts) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (activeCharts[canvasId]) {
      try { activeCharts[canvasId].destroy(); } catch (e) {}
      delete activeCharts[canvasId];
    }
    if (typeof Chart !== 'undefined') {
      activeCharts[canvasId] = new Chart(canvas, {
        type: 'line',
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: !!(opts && opts.legend), labels: { color: '#cbd5e1', boxWidth: 10, font: { size: 10 } } },
            tooltip: { backgroundColor: 'rgba(7,11,20,0.95)', borderColor: 'rgba(56,189,248,0.35)', borderWidth: 1 }
          },
          scales: {
            x: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { color: '#94a3b8', maxTicksLimit: 7 } },
            y: { grid: { color: 'rgba(148,163,184,0.08)' }, ticks: { color: '#94a3b8', maxTicksLimit: 5 } }
          }
        }
      });
    } else {
      // 离线纯 Canvas2D 折线图降级
      const ctx = canvas.getContext('2d');
      const w = canvas.width = canvas.parentElement.clientWidth || 400;
      const h = canvas.height = canvas.parentElement.clientHeight || 180;
      ctx.fillStyle = '#070b14'; ctx.fillRect(0, 0, w, h);
      let minV = Infinity, maxV = -Infinity;
      datasets.forEach(function (d) { d.data.forEach(function (v) { if (v < minV) minV = v; if (v > maxV) maxV = v; }); });
      if (!Number.isFinite(minV)) { minV = 0; maxV = 1; }
      if (maxV === minV) maxV = minV + 1;
      datasets.forEach(function (d) {
        ctx.strokeStyle = d.borderColor || '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath();
        d.data.forEach(function (v, idx) {
          const x = 32 + (idx / Math.max(1, d.data.length - 1)) * (w - 48);
          const y = h - 22 - ((v - minV) / (maxV - minV)) * (h - 38);
          if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
      });
    }
  }

  function initApp() {
    const I18n = root.GenesisI18n;
    const Data = root.GenesisData;
    const Sim = root.GenesisSim;
    const Globe = root.GenesisGlobe;
    const Analyst = root.GenesisAnalyst;
    if (!I18n || !Data || !Sim || !Globe || !Analyst) return;

    const state = {
      lang: 'zh-CN',
      proMode: true,
      workspace: 'overview', // overview | simulation | countries | policy | scenarios | analyst | reports | settings
      horizon: 2100,
      scenarioId: 'baseline',
      customScenarios: {},
      params: Object.assign({}, Data.SCENARIOS.baseline.params),
      undoStack: [],
      redoStack: [],
      presetRuns: Sim.runAllPresetScenarios(2100),
      activeRun: null,
      countryTrajs: {},
      year: 2026,
      playing: false,
      speed: 2,
      playTimer: null,
      quality: 'med',
      lens: 'natural',
      layers: { clouds:true, atmosphere:true, cityLights:true, tradeArcs:true, satellites:true, particles:true, dayNightCycle:true, autoRotate:true },
      activeCountry: 'CHN',
      countryTab: 'profile', // profile | leaderboard | compare
      countrySearch: '',
      leaderSort: 'gdpT',
      compareNations: ['CHN', 'USA', 'IND', 'DEU'],
      simMetric: 'warmingC',
      showUncertainty: true,
      compareScenarios: ['baseline', 'ai_accel', 'clean_rev', 'climate_crisis', 'global_coop', 'recession'],
      compareMetric: 'gdpT',
      sensMetric: 'warmingC',
      reportType: 'global',
      analystChat: [],
      llmCfg: safeRead(LLM_STORAGE_SLOT, { provider: 'local', baseUrl: '', model: '', proxyUrl: '' })
    };

    I18n.setLang(state.lang);
    state.activeRun = state.presetRuns.baseline;

    function recomputeCountryTrajs() {
      const m = {};
      for (let i = 0; i < Data.COUNTRIES.length; i++) {
        const c = Data.COUNTRIES[i];
        m[c.code] = Sim.simulateCountryTrajectory(c.code, state.activeRun.timeline, state.params);
      }
      state.countryTrajs = m;
    }
    recomputeCountryTrajs();

    function yIdx() { return Math.max(0, Math.min(state.activeRun.timeline.length - 1, state.year - Sim.START_YEAR)); }
    function curGlobal() { return state.activeRun.timeline[yIdx()]; }
    function curCountrySnap(code) { return state.countryTrajs[code] ? state.countryTrajs[code][yIdx()] : null; }
    function cName(c) { return state.lang === 'zh-CN' ? c.zh : c.en; }
    function scName(id) {
      const s = Data.SCENARIOS[id] || state.customScenarios[id];
      if (!s) return state.lang === 'zh-CN' ? '用户自定义未来世界' : 'Custom Future';
      return state.lang === 'zh-CN' ? (s.zh || s.name) : (s.en || s.name);
    }

    // 初始化三维地球
    const globeContainer = document.getElementById('globe-viewport');
    const tooltip = document.getElementById('globe-tooltip');
    const globe = Globe.createGlobeEngine(globeContainer, Data.COUNTRIES, Data.TRADE_CORRIDORS, {
      onSelectCountry: function (code) {
        state.activeCountry = code;
        renderOverviewRight();
        if (state.workspace === 'countries') renderWorkspace();
      },
      onHoverCountry: function (code, x, y) {
        if (!tooltip) return;
        if (!code) { tooltip.classList.add('hidden'); return; }
        const c = Data.COUNTRIES.find(function (u) { return u.code === code; });
        const sn = curCountrySnap(code);
        if (!c || !sn) return;
        tooltip.innerHTML =
          '<div class="font-semibold text-white text-xs">' + c.flag + ' ' + cName(c) + '</div>' +
          '<div class="text-[11px] text-slate-300 font-mono mt-0.5">GDP ' + I18n.fmtGdp(sn.gdpT) + ' · ' + I18n.fmtCountryPop(sn.popM) + '</div>' +
          '<div class="text-[10px] text-slate-400 mt-0.5">' + I18n.t('lblRen') + ' ' + sn.renewablePct + '% · ' + I18n.t('lblClimateRisk') + ' ' + sn.climateRisk + '</div>';
        tooltip.style.left = Math.min(window.innerWidth - 250, x + 14) + 'px';
        tooltip.style.top = Math.max(66, y - 16) + 'px';
        tooltip.classList.remove('hidden');
      },
      onHoverMove: function (x, y) {
        if (!tooltip || tooltip.classList.contains('hidden')) return;
        tooltip.style.left = Math.min(window.innerWidth - 250, x + 14) + 'px';
        tooltip.style.top = Math.max(66, y - 16) + 'px';
      }
    }, state.quality);

    // 渲染顶部导航与静态文案
    function renderChrome() {
      document.title = I18n.t('appTitle');
      document.documentElement.lang = state.lang;
      setText('brand-main', I18n.t('brandMain'));
      setText('brand-sub', I18n.t('brandSub'));
      setText('btn-mode-toggle', state.proMode ? I18n.t('modePro') : I18n.t('modeSimple'));
      setText('btn-lang-toggle', I18n.t('btnLangToggle'));

      const navItems = [
        { id: 'overview', key: 'navOverview' },
        { id: 'simulation', key: 'navSimulation' },
        { id: 'countries', key: 'navCountries' },
        { id: 'policy', key: 'navPolicy' },
        { id: 'scenarios', key: 'navScenarios' },
        { id: 'analyst', key: 'navAnalyst' },
        { id: 'reports', key: 'navReports' },
        { id: 'settings', key: 'navSettings' }
      ];
      const navEl = document.getElementById('main-nav');
      if (navEl) {
        navEl.innerHTML = navItems.map(function (it) {
          const active = state.workspace === it.id;
          return '<button type="button" data-nav="' + it.id + '" class="px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition ' +
            (active ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50' : 'text-slate-400 hover:text-slate-100 border border-transparent') + '">' +
            I18n.t(it.key) + '</button>';
        }).join('');
      }

      // 更新带 data-i18n 的静态节点
      document.querySelectorAll('[data-i18n]').forEach(function (el) {
        el.textContent = I18n.t(el.getAttribute('data-i18n'));
      });

      // 重建情景下拉
      const sel = document.getElementById('global-scenario-select');
      if (sel) {
        let html = '';
        Object.keys(Data.SCENARIOS).forEach(function (id) {
          html += '<option value="' + id + '">' + esc(scName(id)) + '</option>';
        });
        Object.keys(state.customScenarios).forEach(function (id) {
          html += '<option value="' + id + '">★ ' + esc(scName(id)) + '</option>';
        });
        html += '<option value="custom">' + (state.lang === 'zh-CN' ? '用户自定义未来世界' : 'Custom Future') + '</option>';
        sel.innerHTML = html;
        sel.value = state.scenarioId;
      }

      // 热力图层按钮
      const lensEl = document.getElementById('lens-grid');
      if (lensEl) {
        const lenses = [
          ['natural', 'lensNatural'], ['population', 'lensPopulation'], ['carbon', 'lensCarbon'],
          ['gdp', 'lensGdp'], ['risk', 'lensRisk'], ['tech', 'lensTech']
        ];
        lensEl.innerHTML = lenses.map(function (l) {
          const on = state.lens === l[0];
          return '<button type="button" data-lens="' + l[0] + '" class="px-2 py-1.5 rounded-lg text-[11px] border transition text-left ' +
            (on ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200') + '">' +
            I18n.t(l[1]) + '</button>';
        }).join('');
      }

      // 图层开关
      const layBox = document.getElementById('pro-layers-box');
      if (layBox) layBox.classList.toggle('hidden', !state.proMode);
      const layEl = document.getElementById('layers-toggles');
      if (layEl) {
        const ls = [
          ['clouds','layerClouds'],['atmosphere','layerAtmosphere'],['cityLights','layerCityLights'],
          ['tradeArcs','layerTradeArcs'],['satellites','layerSatellites'],['particles','layerParticles'],
          ['dayNightCycle','layerDayNight'],['autoRotate','layerAutoRotate']
        ];
        layEl.innerHTML = ls.map(function (x) {
          return '<label class="flex items-center justify-between cursor-pointer"><span>' + I18n.t(x[1]) + '</span>' +
            '<input type="checkbox" data-layer="' + x[0] + '" ' + (state.layers[x[0]] ? 'checked' : '') + ' class="accent-sky-400" /></label>';
        }).join('');
      }

      setText('lbl-lens-title', I18n.t('lensTitle'));
      setText('lbl-layers-title', I18n.t('layersTitle'));
      setText('lbl-kpi-pop', I18n.t('kpiPop'));
      setText('lbl-kpi-gdp', I18n.t('kpiGdp'));
      setText('lbl-kpi-warm', I18n.t('kpiWarming'));
      setText('lbl-kpi-co2', I18n.t('kpiCo2Ppm'));
      setText('ov-sc-label', state.lang === 'zh-CN' ? '当前推演情景' : 'ACTIVE SCENARIO');
      setText('btn-open-full-country', state.lang === 'zh-CN' ? '完整档案' : 'Full Profile');
      setText('btn-close-workspace', state.lang === 'zh-CN' ? '返回地球' : 'Back to Earth');
      setText('tut-title', I18n.t('tutTitle'));
      setText('tut-s1', I18n.t('tutStep1'));
      setText('tut-s2', I18n.t('tutStep2'));
      setText('tut-s3', I18n.t('tutStep3'));
      setText('btn-close-tutorial', I18n.t('tutClose'));
    }

    function renderOverviewAndTimeline() {
      const g = curGlobal();
      const b = Data.GLOBAL_BASELINE_2026;
      setText('ov-year-pill', String(g.year));
      setText('tl-year', String(g.year));

      const era = g.year === 2026 ? I18n.t('eraBaseline') : (g.year <= 2045 ? I18n.t('eraNear') : (g.year <= 2075 ? I18n.t('eraMid') : (g.year <= 2100 ? I18n.t('eraLate') : I18n.t('eraUltra'))));
      setText('tl-era', era);

      const badge = document.getElementById('status-badge');
      if (badge) {
        if (g.year === 2026) {
          badge.textContent = I18n.t('badgeBaseline');
          badge.className = 'hidden 2xl:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono border bg-emerald-500/10 border-emerald-400/30 text-emerald-300';
        } else if (g.year > 2100) {
          badge.textContent = I18n.t('badgeUltraLong', { year: g.year });
          badge.className = 'hidden 2xl:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono border bg-amber-500/15 border-amber-400/40 text-amber-300';
        } else {
          badge.textContent = I18n.t('badgeSimulated', { year: g.year });
          badge.className = 'hidden 2xl:inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono border bg-sky-500/10 border-sky-400/30 text-sky-300';
        }
      }

      const sc = Data.SCENARIOS[state.scenarioId];
      setText('ov-scenario-desc', sc ? (state.lang === 'zh-CN' ? sc.zhDesc : sc.enDesc) : (state.lang === 'zh-CN' ? '用户自定义政策参数组合，所有指标实时耦合重算。' : 'Live custom parameter configuration.'));

      setText('val-kpi-pop', I18n.fmtGlobalPop(g.populationB));
      setText('del-kpi-pop', I18n.t('vs2026') + ' ' + (g.populationB - b.populationB >= 0 ? '+' : '') + (state.lang === 'zh-CN' ? ((g.populationB - b.populationB) * 10).toFixed(1) + '亿' : (g.populationB - b.populationB).toFixed(2) + 'B'));
      setText('val-kpi-gdp', I18n.fmtGdp(g.gdpT));
      setText('del-kpi-gdp', I18n.t('vs2026') + ' ' + (g.gdpT - b.gdpT >= 0 ? '+' : '') + (g.gdpT - b.gdpT).toFixed(0) + (state.lang === 'zh-CN' ? '万亿' : 'T'));
      setText('val-kpi-warm', '+' + g.warmingC.toFixed(2) + '°C');
      setText('del-kpi-warm', I18n.t('vs2026') + ' ' + (g.warmingC - b.warmingC >= 0 ? '+' : '') + (g.warmingC - b.warmingC).toFixed(2) + '°C');
      const wEl = document.getElementById('val-kpi-warm');
      if (wEl) wEl.className = 'text-base font-semibold font-mono tabular-nums mt-0.5 ' + (g.warmingC >= 3.0 ? 'text-rose-400' : (g.warmingC >= 2.2 ? 'text-amber-300' : 'text-emerald-300'));
      setText('val-kpi-co2', g.co2Ppm.toFixed(1) + ' ppm');
      setText('del-kpi-co2', I18n.t('vs2026') + ' ' + (g.co2Ppm - b.co2Ppm >= 0 ? '+' : '') + (g.co2Ppm - b.co2Ppm).toFixed(1));

      const scrub = document.getElementById('tl-scrubber');
      if (scrub) { scrub.max = String(state.horizon); scrub.value = String(g.year); }

      const snapMap = {};
      for (let i = 0; i < Data.COUNTRIES.length; i++) snapMap[Data.COUNTRIES[i].code] = curCountrySnap(Data.COUNTRIES[i].code);
      globe.updateSimulationState(g, snapMap);
      renderOverviewRight();
    }

    function renderOverviewRight() {
      const c = Data.COUNTRIES.find(function (x) { return x.code === state.activeCountry; });
      const sn = curCountrySnap(state.activeCountry);
      if (!c || !sn) return;
      setText('ov-c-flag', c.flag);
      setText('ov-c-name', cName(c));
      setText('ov-c-sub', (state.lang === 'zh-CN' ? c.regionZh + ' · ' + c.capZh : c.regionEn + ' · ' + c.capEn) + ' · ' + sn.year);
      setText('ov-c-pop', I18n.fmtCountryPop(sn.popM));
      setText('ov-c-gdp', I18n.fmtGdp(sn.gdpT));
      setText('ov-c-co2', I18n.fmtCo2Mt(sn.co2Mt));
      setText('ov-c-risk', sn.climateRisk.toFixed(1) + ' / 100');
      setText('ov-c-mix-txt', sn.renewablePct + '% / ' + sn.nuclearPct + '% / ' + sn.fossilPct + '%');
      const rB = document.getElementById('ov-bar-ren'), nB = document.getElementById('ov-bar-nuc'), fB = document.getElementById('ov-bar-fos');
      if (rB) rB.style.width = sn.renewablePct + '%';
      if (nB) nB.style.width = sn.nuclearPct + '%';
      if (fB) fB.style.width = sn.fossilPct + '%';
      const pEl = document.getElementById('ov-c-partners');
      if (pEl) {
        pEl.innerHTML = c.partners.map(function (code) {
          const p = Data.COUNTRIES.find(function (u) { return u.code === code; });
          return '<button type="button" data-fly="' + code + '" class="px-2 py-0.5 rounded-full text-[10px] bg-slate-800/80 border border-slate-700 text-slate-300 hover:border-sky-400/60 hover:text-sky-200">' + (p ? p.flag + ' ' + cName(p) : code) + '</button>';
        }).join('');
      }
    }

    // 切换八大工作区
    function openWorkspace(ws) {
      state.workspace = ws;
      const modal = document.getElementById('workspace-modal');
      const ovL = document.getElementById('overview-left');
      const ovR = document.getElementById('overview-right');
      const isOv = ws === 'overview';
      if (modal) modal.classList.toggle('hidden', isOv);
      if (ovL) ovL.classList.toggle('hidden', !isOv);
      if (ovR) {
        ovR.classList.toggle('lg:flex', isOv);
        ovR.classList.toggle('hidden', true);
        if (isOv) ovR.classList.add('lg:flex');
      }
      renderChrome();
      if (!isOv) renderWorkspace();
    }

    function renderWorkspace() {
      const body = document.getElementById('workspace-body');
      if (!body) return;
      const ws = state.workspace;

      if (ws === 'simulation') renderSimulationWorkspace(body);
      else if (ws === 'countries') renderCountriesWorkspace(body);
      else if (ws === 'policy') renderPolicyWorkspace(body);
      else if (ws === 'scenarios') renderScenariosWorkspace(body);
      else if (ws === 'analyst') renderAnalystWorkspace(body);
      else if (ws === 'reports') renderReportsWorkspace(body);
      else if (ws === 'settings') renderSettingsWorkspace(body);
      if (root.lucide) root.lucide.createIcons();
    }

    // ==================== 工作区2：文明模拟 ====================
    function renderSimulationWorkspace(body) {
      setText('ws-title', I18n.t('navSimulation') + ' — ' + scName(state.scenarioId));
      setText('ws-subtitle', '2026–' + state.horizon + ' · ' + I18n.t('badgeSimulated', { year: state.year }));
      const g = curGlobal();

      const metrics20 = [
        ['kpiPop', I18n.fmtGlobalPop(g.populationB), (g.populationB / 14) * 100, 'bg-sky-400'],
        ['kpiGdp', I18n.fmtGdp(g.gdpT), Math.min(100, (g.gdpT / 1200) * 100), 'bg-emerald-400'],
        ['kpiGdpPc', I18n.fmtGdpPc(g.gdpPerCapitaK * 1000), Math.min(100, (g.gdpPerCapitaK / 120) * 100), 'bg-teal-400'],
        ['kpiFertility', g.fertilityRate.toFixed(2), (g.fertilityRate / 3.2) * 100, 'bg-pink-400'],
        ['kpiAging', g.agingSharePct + '%', (g.agingSharePct / 45) * 100, 'bg-fuchsia-400'],
        ['kpiEnergy', g.energyEJ + ' EJ', (g.energyEJ / 1800) * 100, 'bg-cyan-400'],
        ['kpiRenewable', g.renewableShare + '% / ' + g.nuclearShare + '% / ' + g.fossilShare + '%', g.renewableShare, 'bg-emerald-400'],
        ['kpiCo2Gt', g.co2EmissionsGt + ' ' + I18n.t('unitGt'), Math.max(0, (g.co2EmissionsGt / 70) * 100), 'bg-amber-400'],
        ['kpiCo2Ppm', g.co2Ppm + ' ppm', ((g.co2Ppm - 280) / 500) * 100, 'bg-orange-400'],
        ['kpiWarming', '+' + g.warmingC + '°C', (g.warmingC / 5) * 100, g.warmingC >= 3 ? 'bg-rose-500' : 'bg-amber-400'],
        ['kpiAi', g.aiIndex, g.aiIndex, 'bg-purple-400'],
        ['kpiAutomation', g.automationIndex, g.automationIndex, 'bg-indigo-400'],
        ['kpiTech', g.techIndex, g.techIndex, 'bg-violet-400'],
        ['kpiTrade', g.tradeIndex, g.tradeIndex, 'bg-sky-400'],
        ['kpiUrban', g.urbanizationPct + '%', g.urbanizationPct, 'bg-teal-300'],
        ['kpiFood', g.foodSecurityIndex, g.foodSecurityIndex, 'bg-lime-400'],
        ['kpiWater', g.waterSecurityIndex, g.waterSecurityIndex, 'bg-cyan-300'],
        ['kpiHealth', g.healthIndex, g.healthIndex, 'bg-emerald-300'],
        ['kpiEdu', g.educationIndex, g.educationIndex, 'bg-blue-400'],
        ['kpiEmployment', g.employmentShiftPct + '%', g.employmentShiftPct, 'bg-indigo-300'],
        ['kpiResource', g.resourceStressIndex, g.resourceStressIndex, 'bg-amber-300'],
        ['kpiInfra', g.infraIndex, g.infraIndex, 'bg-slate-300'],
        ['kpiMigration', I18n.fmtCountryPop(g.migrationM) + '/yr', (g.migrationM / 360) * 100, 'bg-rose-400']
      ];

      const milestonesHtml = state.activeRun.milestones.length === 0
        ? '<div class="text-xs text-slate-500 py-2">—</div>'
        : state.activeRun.milestones.map(function (m) {
          return '<div class="flex items-start gap-2.5 p-2 rounded-lg bg-slate-900/70 border border-slate-800">' +
            '<span class="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[11px] shrink-0">' + m.year + '</span>' +
            '<span class="text-xs text-slate-200">' + esc(state.lang === 'zh-CN' ? m.zh : m.en) + '</span></div>';
        }).join('');

      body.innerHTML =
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
          '<div class="lg:col-span-2 space-y-4">' +
            '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">' +
              '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                '<select id="ws-sim-metric" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100">' +
                  '<option value="warmingC">' + I18n.t('kpiWarming') + '</option>' +
                  '<option value="gdpT">' + I18n.t('kpiGdp') + '</option>' +
                  '<option value="populationB">' + I18n.t('kpiPop') + '</option>' +
                  '<option value="co2Ppm">' + I18n.t('kpiCo2Ppm') + '</option>' +
                  '<option value="renewableShare">' + I18n.t('kpiRenewable') + '</option>' +
                  '<option value="aiIndex">' + I18n.t('kpiAi') + '</option>' +
                  '<option value="migrationM">' + I18n.t('kpiMigration') + '</option>' +
                '</select>' +
                '<label class="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer"><input id="ws-sim-unc" type="checkbox" ' + (state.showUncertainty ? 'checked' : '') + ' class="accent-sky-400" /><span>' + I18n.t('showUncertainty') + '</span></label>' +
              '</div>' +
              '<div class="relative h-60"><canvas id="ws-sim-chart"></canvas></div>' +
            '</div>' +
            '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">' +
              '<div class="text-xs font-semibold text-white mb-2">' + I18n.t('milestonesTitle') + '</div>' +
              '<div class="space-y-1.5">' + milestonesHtml + '</div>' +
              '<div class="text-[10px] text-slate-500 mt-2">' + I18n.t('milestonesDisclaimer') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">' +
            '<div class="text-xs font-semibold text-white mb-2">' + (state.lang === 'zh-CN' ? '20+ 耦合文明指标实时监测（' + g.year + '年）' : 'Coupled Civilization Matrix (' + g.year + ')') + '</div>' +
            '<div class="space-y-1.5">' + metrics20.map(function (m) {
              return '<div><div class="flex justify-between text-[11px]"><span class="text-slate-400">' + I18n.t(m[0]) + '</span><span class="font-mono text-slate-100">' + m[1] + '</span></div>' +
                '<div class="h-1 bg-slate-800 rounded-full overflow-hidden mt-0.5"><div class="h-full ' + m[3] + '" style="width:' + Math.max(2, Math.min(100, m[2])).toFixed(1) + '%"></div></div></div>';
            }).join('') + '</div>' +
          '</div>' +
        '</div>';

      const sel = document.getElementById('ws-sim-metric');
      if (sel) { sel.value = state.simMetric; sel.addEventListener('change', function () { state.simMetric = sel.value; drawSimChart(); }); }
      const unc = document.getElementById('ws-sim-unc');
      if (unc) unc.addEventListener('change', function () { state.showUncertainty = unc.checked; drawSimChart(); });
      drawSimChart();
    }

    function drawSimChart() {
      const tl = state.activeRun.timeline;
      const labels = tl.map(function (r) { return r.year; });
      const datasets = [{
        label: scName(state.scenarioId),
        data: tl.map(function (r) { return r[state.simMetric]; }),
        borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.16)', fill: !state.showUncertainty, borderWidth: 2.2, pointRadius: 0, tension: 0.25
      }];
      if (state.showUncertainty) {
        const bands = Sim.computeUncertaintyBands(tl, state.simMetric);
        datasets.push({ label: state.lang === 'zh-CN' ? '不确定性上界' : 'Upper Band', data: bands.map(function (b) { return b.high; }), borderColor: 'rgba(56,189,248,0.35)', borderDash: [4, 4], borderWidth: 1.2, pointRadius: 0, fill: false });
        datasets.push({ label: state.lang === 'zh-CN' ? '不确定性下界' : 'Lower Band', data: bands.map(function (b) { return b.low; }), borderColor: 'rgba(56,189,248,0.35)', borderDash: [4, 4], borderWidth: 1.2, pointRadius: 0, fill: '-1', backgroundColor: 'rgba(56,189,248,0.08)' });
      }
      renderLineChart('ws-sim-chart', labels, datasets, { legend: true });
    }

    // ==================== 工作区3：国家档案 + 排行榜 + 多国对比 ====================
    function renderCountriesWorkspace(body) {
      setText('ws-title', I18n.t('navCountries') + '（36 ' + (state.lang === 'zh-CN' ? '个主要国家与地区' : 'Major Nations & Regions') + '）');
      setText('ws-subtitle', state.year + (state.year === 2026 ? ' · ' + I18n.t('provObserved') + ' + ' + I18n.t('provSynthetic') : ' · ' + I18n.t('provSimulated')));

      body.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-4">' +
          '<div class="flex gap-1.5">' +
            '<button type="button" data-ctab="profile" class="px-3 py-1.5 rounded-lg text-xs border ' + (state.countryTab === 'profile' ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/70 border-slate-800 text-slate-400') + '">' + I18n.t('tabProfile') + '</button>' +
            '<button type="button" data-ctab="leaderboard" class="px-3 py-1.5 rounded-lg text-xs border ' + (state.countryTab === 'leaderboard' ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/70 border-slate-800 text-slate-400') + '">' + I18n.t('tabLeaderboard') + '</button>' +
            '<button type="button" data-ctab="compare" class="px-3 py-1.5 rounded-lg text-xs border ' + (state.countryTab === 'compare' ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/70 border-slate-800 text-slate-400') + '">' + I18n.t('tabMultiCompare') + '</button>' +
          '</div>' +
        '</div>' +
        '<div id="countries-tab-content"></div>';

      body.querySelectorAll('[data-ctab]').forEach(function (b) {
        b.addEventListener('click', function () { state.countryTab = b.getAttribute('data-ctab'); renderCountriesWorkspace(body); });
      });

      const sub = document.getElementById('countries-tab-content');
      if (state.countryTab === 'profile') renderCountryProfileTab(sub);
      else if (state.countryTab === 'leaderboard') renderLeaderboardTab(sub);
      else renderMultiCountryTab(sub);
    }

    function renderCountryProfileTab(el) {
      const c = Data.COUNTRIES.find(function (x) { return x.code === state.activeCountry; }) || Data.COUNTRIES[0];
      const sn = curCountrySnap(c.code);
      const q = state.countrySearch.trim().toLowerCase();
      const list = Data.COUNTRIES.filter(function (x) {
        return !q || x.zh.includes(q) || x.en.toLowerCase().includes(q) || x.code.toLowerCase().includes(q) || x.capZh.includes(q) || x.regionZh.includes(q);
      });

      function kv(lblKey, val, provTag) {
        const badge = provTag ? '<span class="ml-1 text-[9px] px-1 rounded ' + (provTag === 'observed' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300') + '">' + (provTag === 'observed' ? I18n.t('provObserved') : I18n.t('provSynthetic')) + '</span>' : '';
        return '<div class="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80"><div class="text-[10px] text-slate-400">' + I18n.t(lblKey) + badge + '</div><div class="text-xs font-mono font-semibold text-slate-100 mt-0.5">' + val + '</div></div>';
      }

      el.innerHTML =
        '<div class="grid grid-cols-1 lg:grid-cols-4 gap-4">' +
          '<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">' +
            '<input id="ws-c-search" type="text" value="' + esc(state.countrySearch) + '" placeholder="' + esc(I18n.t('searchCountryPh')) + '" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100" />' +
            '<div class="max-h-[420px] overflow-y-auto custom-scroll space-y-1">' +
              (list.length ? list.map(function (x) {
                const on = x.code === c.code;
                return '<button type="button" data-pick-c="' + x.code + '" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left border transition ' +
                  (on ? 'bg-sky-500/20 border-sky-400/50 text-sky-100' : 'bg-slate-950/50 border-transparent text-slate-300 hover:bg-slate-800/60') + '">' +
                  '<span>' + x.flag + ' ' + cName(x) + '</span><span class="text-[10px] font-mono text-slate-400">' + x.code + '</span></button>';
              }).join('') : '<div class="text-xs text-slate-500 py-4 text-center">' + I18n.t('noMatchCountry') + '</div>') +
            '</div>' +
          '</div>' +
          '<div class="lg:col-span-3 space-y-3">' +
            '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center justify-between gap-2">' +
              '<div><h3 class="text-base font-semibold text-white">' + c.flag + ' ' + c.zh + ' <span class="text-slate-400 font-normal text-xs">(' + c.en + ' · ' + c.code + ')</span></h3>' +
              '<div class="text-xs text-slate-400 mt-0.5">' + (state.lang === 'zh-CN' ? c.regionZh + ' · ' + c.capZh : c.regionEn + ' · ' + c.capEn) + ' · ' + c.lat.toFixed(1) + '°, ' + c.lon.toFixed(1) + '°</div></div>' +
              '<button type="button" id="btn-fly-selected" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs hover:bg-sky-500/30">' + (state.lang === 'zh-CN' ? '三维定位飞抵' : 'Fly to Nation') + '</button>' +
            '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' +
              '<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2"><div class="text-[11px] font-semibold text-sky-300">' + I18n.t('secBasic') + '</div><div class="grid grid-cols-2 gap-2">' +
                kv('lblCapital', state.lang === 'zh-CN' ? c.capZh : c.capEn) +
                kv('lblArea', I18n.fmtArea(c.areaKm2), c.prov.area) +
                kv('lblPop', I18n.fmtCountryPop(sn.popM), state.year === 2026 ? c.prov.pop : null) +
                kv('lblDensity', sn.density ? sn.density + ' ' + I18n.t('unitPerKm2') : I18n.t('noReliableData')) +
                kv('lblUrban', sn.urbanPct + '%', state.year === 2026 ? c.prov.urban : null) +
              '</div></div>' +
              '<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2"><div class="text-[11px] font-semibold text-emerald-300">' + I18n.t('secEcon') + '</div><div class="grid grid-cols-2 gap-2">' +
                kv('lblGdp', I18n.fmtGdp(sn.gdpT), state.year === 2026 ? c.prov.gdp : null) +
                kv('lblGdpPc', I18n.fmtGdpPc(sn.gdpPerCapita)) +
                kv('lblGrowth', (sn.gdpGrowthPct >= 0 ? '+' : '') + sn.gdpGrowthPct + '%') +
                kv('lblSector', c.sectors.join('% / ') + '%', 'synthetic') +
                kv('lblMfg', c.mfgIdx + ' / 100', 'synthetic') +
              '</div></div>' +
              '<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2"><div class="text-[11px] font-semibold text-purple-300">' + I18n.t('secTech') + '</div><div class="grid grid-cols-2 gap-2">' +
                kv('lblAiIdx', sn.aiScore + ' / 100', 'synthetic') +
                kv('lblRd', c.rdPctGdp ? c.rdPctGdp + '% GDP' : I18n.t('noReliableData'), 'synthetic') +
                kv('lblDigital', c.digitalIdx + ' / 100', 'synthetic') +
                kv('lblTechIdx', sn.techScore + ' / 100', 'synthetic') +
                kv('lblAutoIdx', sn.autoScore + ' / 100', 'synthetic') +
              '</div></div>' +
              '<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2"><div class="text-[11px] font-semibold text-amber-300">' + I18n.t('secEnergy') + ' & ' + I18n.t('secSocial') + '</div><div class="grid grid-cols-2 gap-2">' +
                kv('lblEnergyMix', sn.renewablePct + '% / ' + sn.nuclearPct + '% / ' + sn.fossilPct + '%') +
                kv('lblCo2', I18n.fmtCo2Mt(sn.co2Mt), state.year === 2026 ? c.prov.co2 : null) +
                kv('lblClimateRisk', sn.climateRisk + ' / 100') +
                kv('lblWaterStress', c.waterStress + ' / 100', 'synthetic') +
                kv('lblLifeExp', sn.lifeExp + ' ' + I18n.t('unitYears'), state.year === 2026 ? c.prov.lifeExp : null) +
                kv('lblMedianAge', c.medianAge + ' ' + I18n.t('unitYears')) +
              '</div></div>' +
            '</div>' +
            '<div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800"><div class="text-xs text-slate-300 mb-2">' + cName(c) + ' — 2026–' + state.horizon + ' GDP (' + (state.lang === 'zh-CN' ? '万亿美元' : '$T') + ')</div><div class="relative h-40"><canvas id="ws-country-chart"></canvas></div></div>' +
          '</div>' +
        '</div>';

      const sInp = document.getElementById('ws-c-search');
      if (sInp) sInp.addEventListener('input', function () { state.countrySearch = sInp.value; renderCountryProfileTab(el); });
      el.querySelectorAll('[data-pick-c]').forEach(function (b) {
        b.addEventListener('click', function () { state.activeCountry = b.getAttribute('data-pick-c'); globe.selectCountry(state.activeCountry, true); renderCountryProfileTab(el); });
      });
      const flyBtn = document.getElementById('btn-fly-selected');
      if (flyBtn) flyBtn.addEventListener('click', function () { globe.selectCountry(c.code, true); openWorkspace('overview'); });

      const traj = state.countryTrajs[c.code];
      renderLineChart('ws-country-chart', traj.map(function (r) { return r.year; }), [{ label: cName(c), data: traj.map(function (r) { return r.gdpT; }), borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.16)', fill: true, borderWidth: 2, pointRadius: 0 }]);
    }

    function renderLeaderboardTab(el) {
      const rows = Data.COUNTRIES.map(function (c) {
        return { c, sn: curCountrySnap(c.code) };
      });
      rows.sort(function (a, b) { return (b.sn[state.leaderSort] || 0) - (a.sn[state.leaderSort] || 0); });

      el.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
          '<div class="text-xs text-slate-400">' + (state.lang === 'zh-CN' ? '统计年份：' + state.year + '年 · 情景：' + scName(state.scenarioId) : 'Year: ' + state.year + ' · Scenario: ' + scName(state.scenarioId)) + '</div>' +
          '<select id="lb-sort-select" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100">' +
            '<option value="gdpT">' + I18n.t('lblGdp') + '</option>' +
            '<option value="popM">' + I18n.t('lblPop') + '</option>' +
            '<option value="gdpPerCapita">' + I18n.t('lblGdpPc') + '</option>' +
            '<option value="renewablePct">' + I18n.t('lblRen') + ' %</option>' +
            '<option value="aiScore">' + I18n.t('lblAiIdx') + '</option>' +
            '<option value="co2Mt">' + I18n.t('lblCo2') + '</option>' +
            '<option value="climateRisk">' + I18n.t('lblClimateRisk') + '</option>' +
          '</select>' +
        '</div>' +
        '<div class="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/50">' +
          '<table class="w-full text-left text-xs">' +
            '<thead class="bg-slate-950/80 text-slate-400 border-b border-slate-800"><tr><th class="p-2.5">#</th><th class="p-2.5">' + (state.lang === 'zh-CN' ? '国家/地区' : 'Nation') + '</th><th class="p-2.5">' + I18n.t('lblGdp') + '</th><th class="p-2.5">' + I18n.t('lblPop') + '</th><th class="p-2.5">' + I18n.t('lblGdpPc') + '</th><th class="p-2.5">' + I18n.t('lblRen') + '</th><th class="p-2.5">' + I18n.t('lblAiIdx') + '</th><th class="p-2.5">' + I18n.t('lblCo2') + '</th></tr></thead>' +
            '<tbody class="divide-y divide-slate-800/70 font-mono">' +
              rows.map(function (r, i) {
                return '<tr class="hover:bg-slate-800/40 cursor-pointer" data-lb-pick="' + r.c.code + '">' +
                  '<td class="p-2.5 text-slate-500">' + (i + 1) + '</td>' +
                  '<td class="p-2.5 font-sans font-medium text-white">' + r.c.flag + ' ' + cName(r.c) + '</td>' +
                  '<td class="p-2.5 text-emerald-300">' + I18n.fmtGdp(r.sn.gdpT) + '</td>' +
                  '<td class="p-2.5 text-slate-200">' + I18n.fmtCountryPop(r.sn.popM) + '</td>' +
                  '<td class="p-2.5 text-slate-300">' + I18n.fmtGdpPc(r.sn.gdpPerCapita) + '</td>' +
                  '<td class="p-2.5 text-cyan-300">' + r.sn.renewablePct + '%</td>' +
                  '<td class="p-2.5 text-purple-300">' + r.sn.aiScore + '</td>' +
                  '<td class="p-2.5 text-amber-300">' + I18n.fmtCo2Mt(r.sn.co2Mt) + '</td></tr>';
              }).join('') +
            '</tbody></table></div>';

      const sel = document.getElementById('lb-sort-select');
      if (sel) { sel.value = state.leaderSort; sel.addEventListener('change', function () { state.leaderSort = sel.value; renderLeaderboardTab(el); }); }
      el.querySelectorAll('[data-lb-pick]').forEach(function (tr) {
        tr.addEventListener('click', function () { state.activeCountry = tr.getAttribute('data-lb-pick'); state.countryTab = 'profile'; renderWorkspace(); });
      });
    }

    function renderMultiCountryTab(el) {
      const palette = ['#38bdf8', '#10b981', '#a855f7', '#f59e0b', '#ef4444'];
      el.innerHTML =
        '<div class="space-y-4">' +
          '<div class="flex flex-wrap gap-1.5">' + Data.COUNTRIES.slice(0, 16).map(function (c) {
            const on = state.compareNations.includes(c.code);
            return '<button type="button" data-cmp-c="' + c.code + '" class="px-2.5 py-1 rounded-lg text-xs border transition ' +
              (on ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/60 border-slate-800 text-slate-400') + '">' + c.flag + ' ' + cName(c) + '</button>';
          }).join('') + '</div>' +
          '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800"><div class="relative h-64"><canvas id="ws-multi-c-chart"></canvas></div></div>' +
        '</div>';

      el.querySelectorAll('[data-cmp-c]').forEach(function (b) {
        b.addEventListener('click', function () {
          const code = b.getAttribute('data-cmp-c');
          if (state.compareNations.includes(code)) {
            if (state.compareNations.length > 1) state.compareNations = state.compareNations.filter(function (x) { return x !== code; });
          } else if (state.compareNations.length < 5) {
            state.compareNations.push(code);
          } else {
            showToast(state.lang === 'zh-CN' ? '最多同时对比5个国家' : 'Max 5 nations simultaneously', true);
          }
          renderMultiCountryTab(el);
        });
      });

      const labels = state.activeRun.timeline.map(function (r) { return r.year; });
      const ds = state.compareNations.map(function (code, i) {
        const c = Data.COUNTRIES.find(function (u) { return u.code === code; });
        return {
          label: c ? cName(c) : code,
          data: state.countryTrajs[code].map(function (r) { return r.gdpT; }),
          borderColor: palette[i % palette.length], borderWidth: 2, pointRadius: 0, tension: 0.25
        };
      });
      renderLineChart('ws-multi-c-chart', labels, ds, { legend: true });
    }

    // ==================== 工作区4：政策实验室 ====================
    function renderPolicyWorkspace(body) {
      setText('ws-title', I18n.t('navPolicy'));
      setText('ws-subtitle', I18n.t('policyIntro'));
      const sens = Sim.runSensitivityAnalysis(state.params, state.sensMetric);
      const y2100 = state.activeRun.timeline[Math.min(74, state.activeRun.timeline.length - 1)];
      const base2100 = state.presetRuns.baseline.timeline[Math.min(74, state.presetRuns.baseline.timeline.length - 1)];
      const dGdp = (y2100.gdpT - base2100.gdpT).toFixed(1);
      const dWarm = (y2100.warmingC - base2100.warmingC).toFixed(2);
      const dPop = ((y2100.populationB - base2100.populationB) * 10).toFixed(2);

      body.innerHTML =
        '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
          '<div class="lg:col-span-2 p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">' +
              '<div class="flex gap-1.5">' +
                '<button id="btn-pol-undo" type="button" ' + (state.undoStack.length ? '' : 'disabled') + ' class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-200 disabled:opacity-40">' + I18n.t('btnUndo') + ' (' + state.undoStack.length + ')</button>' +
                '<button id="btn-pol-redo" type="button" ' + (state.redoStack.length ? '' : 'disabled') + ' class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-200 disabled:opacity-40">' + I18n.t('btnRedo') + ' (' + state.redoStack.length + ')</button>' +
                '<button id="btn-pol-reset" type="button" class="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 hover:text-white">' + I18n.t('btnResetPolicy') + '</button>' +
              '</div>' +
              '<div class="flex items-center gap-1.5">' +
                '<span class="text-[11px] text-slate-400">' + I18n.t('lblSeed') + '</span>' +
                '<input id="pol-seed-inp" type="number" value="' + state.params.seed + '" class="w-24 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100" />' +
              '</div>' +
            '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-2.5">' +
              Data.POLICY_SCHEMA.map(function (f) {
                return '<div><div class="flex justify-between text-xs mb-1"><span class="text-slate-300">' + (state.lang === 'zh-CN' ? f.zh : f.en) + '</span><span id="pv-' + f.key + '" class="font-mono ' + f.color + '">' + Number(state.params[f.key]).toFixed(2) + '×</span></div>' +
                  '<input type="range" data-pol="' + f.key + '" min="' + f.min + '" max="' + f.max + '" step="' + f.step + '" value="' + state.params[f.key] + '" class="w-full" /></div>';
              }).join('') +
            '</div>' +
            '<div class="pt-3 border-t border-slate-800 flex flex-wrap gap-2">' +
              '<input id="pol-custom-name" type="text" placeholder="' + esc(I18n.t('customNamePh')) + '" class="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100" />' +
              '<button id="btn-pol-save" type="button" class="px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400">' + I18n.t('btnSaveCustom') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="space-y-4">' +
            '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">' +
              '<div class="text-xs font-semibold text-white">' + I18n.t('causalTitle') + '</div>' +
              '<div class="text-xs text-slate-300 leading-relaxed">' +
                (state.lang === 'zh-CN'
                  ? '对比基准情景（2100年）：GDP 变化 <strong class="text-emerald-300">' + (Number(dGdp) >= 0 ? '+' : '') + dGdp + ' 万亿美元</strong>，升温变化 <strong class="text-amber-300">' + (Number(dWarm) >= 0 ? '+' : '') + dWarm + '°C</strong>，人口变化 <strong class="text-sky-300">' + (Number(dPop) >= 0 ? '+' : '') + dPop + ' 亿</strong>。'
                  : 'vs Baseline (2100): GDP <strong class="text-emerald-300">' + (Number(dGdp) >= 0 ? '+' : '') + '$' + dGdp + 'T</strong>, Warming <strong class="text-amber-300">' + (Number(dWarm) >= 0 ? '+' : '') + dWarm + '°C</strong>.') +
              '</div>' +
              '<div class="text-[11px] text-slate-400 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800 leading-relaxed">' +
                (state.lang === 'zh-CN'
                  ? '核心因果链：AI/科研 → 生产率↑ & 算力能耗↑；清洁能源/碳税 → 化石占比↓ → CO₂↓ → 升温↓ → 农业与GDP损害↓；教育/城市化 → 生育率↓ → 人口达峰提前。'
                  : 'Causal Chains: AI/R&D → TFP↑ & Compute Energy↑; Clean Policy/Carbon Tax → Fossil↓ → CO₂↓ → Warming↓ → Damage↓; Education/Urbanization → Fertility↓.') +
              '</div>' +
            '</div>' +
            '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">' +
              '<div class="flex items-center justify-between"><span class="text-xs font-semibold text-white">' + I18n.t('sensitivityTitle') + '</span>' +
                '<select id="pol-sens-metric" class="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[10px] text-slate-200">' +
                  '<option value="warmingC">' + I18n.t('kpiWarming') + '</option><option value="gdpT">' + I18n.t('kpiGdp') + '</option><option value="populationB">' + I18n.t('kpiPop') + '</option>' +
                '</select></div>' +
              '<div class="space-y-1.5">' + sens.map(function (s) {
                const maxD = sens[0].absDelta || 1;
                const w = Math.max(4, (s.absDelta / maxD) * 100);
                return '<div><div class="flex justify-between text-[11px]"><span class="text-slate-300">' + (state.lang === 'zh-CN' ? s.zh : s.en) + '</span><span class="font-mono ' + (s.delta >= 0 ? 'text-amber-300' : 'text-emerald-300') + '">' + (s.delta >= 0 ? '+' : '') + s.delta.toFixed(2) + '</span></div>' +
                  '<div class="h-1 bg-slate-800 rounded-full overflow-hidden mt-0.5"><div class="h-full ' + (s.delta >= 0 ? 'bg-amber-400' : 'bg-emerald-400') + '" style="width:' + w.toFixed(1) + '%"></div></div></div>';
              }).join('') + '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      body.querySelectorAll('[data-pol]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          state.undoStack.push(Object.assign({}, state.params));
          if (state.undoStack.length > 25) state.undoStack.shift();
          state.redoStack = [];
          const k = inp.getAttribute('data-pol');
          state.params[k] = Number(inp.value);
          applyCustomParams();
          renderPolicyWorkspace(body);
        });
        inp.addEventListener('input', function () {
          const k = inp.getAttribute('data-pol');
          setText('pv-' + k, Number(inp.value).toFixed(2) + '×');
        });
      });

      const undoB = document.getElementById('btn-pol-undo');
      if (undoB) undoB.addEventListener('click', function () {
        if (!state.undoStack.length) return;
        state.redoStack.push(Object.assign({}, state.params));
        state.params = state.undoStack.pop();
        applyCustomParams(); renderPolicyWorkspace(body);
      });
      const redoB = document.getElementById('btn-pol-redo');
      if (redoB) redoB.addEventListener('click', function () {
        if (!state.redoStack.length) return;
        state.undoStack.push(Object.assign({}, state.params));
        state.params = state.redoStack.pop();
        applyCustomParams(); renderPolicyWorkspace(body);
      });
      const resetB = document.getElementById('btn-pol-reset');
      if (resetB) resetB.addEventListener('click', function () { selectScenario('baseline'); renderPolicyWorkspace(body); showToast(state.lang === 'zh-CN' ? '已恢复默认参数' : 'Reset to default'); });
      const seedInp = document.getElementById('pol-seed-inp');
      if (seedInp) seedInp.addEventListener('change', function () { state.params.seed = Math.max(1, parseInt(seedInp.value, 10) || 202601); applyCustomParams(); renderPolicyWorkspace(body); });
      const sensSel = document.getElementById('pol-sens-metric');
      if (sensSel) { sensSel.value = state.sensMetric; sensSel.addEventListener('change', function () { state.sensMetric = sensSel.value; renderPolicyWorkspace(body); }); }
      const saveB = document.getElementById('btn-pol-save');
      if (saveB) saveB.addEventListener('click', function () {
        const nInp = document.getElementById('pol-custom-name');
        const nm = (nInp && nInp.value.trim()) || ((state.lang === 'zh-CN' ? '自定义情景 ' : 'Custom ') + (Object.keys(state.customScenarios).length + 1));
        const id = 'custom_' + Date.now();
        state.customScenarios[id] = { id, zh: nm, en: nm, color: '#f472b6', params: Object.assign({}, state.params) };
        state.scenarioId = id;
        renderChrome();
        showToast((state.lang === 'zh-CN' ? '已保存自定义情景：' : 'Saved: ') + nm);
      });
    }

    // ==================== 工作区5：14种情景对比 ====================
    function renderScenariosWorkspace(body) {
      setText('ws-title', I18n.t('scenariosTitle'));
      setText('ws-subtitle', I18n.t('scenariosNotice'));
      const ids = Object.keys(Data.SCENARIOS);

      body.innerHTML =
        '<div class="space-y-4">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="flex flex-wrap gap-1.5">' + ids.map(function (id) {
              const s = Data.SCENARIOS[id];
              const on = state.compareScenarios.includes(id);
              return '<button type="button" data-sc-tog="' + id + '" class="px-2.5 py-1 rounded-lg text-xs border transition ' +
                (on ? 'bg-slate-800 text-white' : 'bg-slate-950/60 border-slate-800 text-slate-400') + '" style="' + (on ? 'border-color:' + s.color : '') + '">' +
                '<span class="inline-block w-2 h-2 rounded-full mr-1.5" style="background:' + s.color + '"></span>' + scName(id) + '</button>';
            }).join('') + '</div>' +
            '<select id="ws-cmp-metric" class="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100">' +
              '<option value="gdpT">' + I18n.t('kpiGdp') + '</option>' +
              '<option value="populationB">' + I18n.t('kpiPop') + '</option>' +
              '<option value="warmingC">' + I18n.t('kpiWarming') + '</option>' +
              '<option value="renewableShare">' + I18n.t('kpiRenewable') + '</option>' +
              '<option value="aiIndex">' + I18n.t('kpiAi') + '</option>' +
              '<option value="employmentShiftPct">' + I18n.t('kpiEmployment') + '</option>' +
              '<option value="gdpPerCapitaK">' + I18n.t('kpiGdpPc') + '</option>' +
            '</select>' +
          '</div>' +
          '<div class="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800"><div class="relative h-64"><canvas id="ws-cmp-chart"></canvas></div></div>' +
          '<div class="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/50">' +
            '<table class="w-full text-left text-xs"><thead class="bg-slate-950/80 text-slate-400 border-b border-slate-800"><tr>' +
              '<th class="p-2.5">' + (state.lang === 'zh-CN' ? '情景名称' : 'Scenario') + '</th>' +
              '<th class="p-2.5">2100 GDP</th><th class="p-2.5">2100 ' + I18n.t('kpiPop') + '</th><th class="p-2.5">2100 ' + I18n.t('kpiWarming') + '</th><th class="p-2.5">2100 ' + I18n.t('kpiRenewable') + '</th><th class="p-2.5">2100 ' + I18n.t('kpiAi') + '</th>' +
            '</tr></thead><tbody class="divide-y divide-slate-800/70 font-mono">' +
              ids.map(function (id) {
                const sm = state.presetRuns[id].summary;
                return '<tr class="hover:bg-slate-800/40 cursor-pointer" data-sc-apply="' + id + '">' +
                  '<td class="p-2.5 font-sans font-medium text-white"><span class="inline-block w-2 h-2 rounded-full mr-1.5" style="background:' + Data.SCENARIOS[id].color + '"></span>' + scName(id) + '</td>' +
                  '<td class="p-2.5 text-emerald-300">' + I18n.fmtGdp(sm.y2100GdpT) + '</td>' +
                  '<td class="p-2.5 text-sky-200">' + I18n.fmtGlobalPop(sm.y2100PopB) + '</td>' +
                  '<td class="p-2.5 ' + (sm.y2100WarmingC >= 3 ? 'text-rose-400' : 'text-amber-300') + '">+' + sm.y2100WarmingC + '°C</td>' +
                  '<td class="p-2.5 text-cyan-300">' + sm.y2100RenewableShare + '%</td>' +
                  '<td class="p-2.5 text-purple-300">' + sm.y2100AiIndex + '</td></tr>';
              }).join('') +
            '</tbody></table></div>' +
        '</div>';

      body.querySelectorAll('[data-sc-tog]').forEach(function (b) {
        b.addEventListener('click', function () {
          const id = b.getAttribute('data-sc-tog');
          if (state.compareScenarios.includes(id)) {
            if (state.compareScenarios.length > 1) state.compareScenarios = state.compareScenarios.filter(function (x) { return x !== id; });
          } else { state.compareScenarios.push(id); }
          renderScenariosWorkspace(body);
        });
      });
      body.querySelectorAll('[data-sc-apply]').forEach(function (tr) {
        tr.addEventListener('click', function () { selectScenario(tr.getAttribute('data-sc-apply')); showToast(scName(state.scenarioId)); });
      });
      const ms = document.getElementById('ws-cmp-metric');
      if (ms) { ms.value = state.compareMetric; ms.addEventListener('change', function () { state.compareMetric = ms.value; drawCmpChart(); }); }
      drawCmpChart();
    }

    function drawCmpChart() {
      const labels = state.presetRuns.baseline.timeline.map(function (r) { return r.year; });
      const ds = state.compareScenarios.map(function (id) {
        return {
          label: scName(id),
          data: state.presetRuns[id].timeline.map(function (r) { return r[state.compareMetric]; }),
          borderColor: Data.SCENARIOS[id].color, borderWidth: 2, pointRadius: 0, tension: 0.25
        };
      });
      renderLineChart('ws-cmp-chart', labels, ds, { legend: true });
    }

    // ==================== 工作区6：AI 文明分析师 ====================
    function renderAnalystWorkspace(body) {
      setText('ws-title', I18n.t('navAnalyst'));
      setText('ws-subtitle', I18n.t('analystModeBadge'));
      const prompts = Analyst.QUICK_PROMPTS[state.lang] || Analyst.QUICK_PROMPTS['zh-CN'];

      body.innerHTML =
        '<div class="max-w-4xl mx-auto space-y-4">' +
          '<div class="p-3 rounded-xl bg-amber-950/35 border border-amber-500/30 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">' +
            '<span>' + I18n.t('analystModeBadge') + '</span>' +
            '<button id="btn-go-llm-cfg" type="button" class="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-sky-300 hover:text-white">' + (state.lang === 'zh-CN' ? '配置外部大模型接口' : 'Configure LLM Proxy') + '</button>' +
          '</div>' +
          '<div><div class="text-[11px] text-slate-400 mb-1.5">' + I18n.t('analystQuickTitle') + '</div>' +
            '<div class="flex flex-wrap gap-1.5">' + prompts.map(function (q, i) {
              return '<button type="button" data-quick-q="' + i + '" class="px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-200 hover:border-sky-400/50 hover:text-sky-200 text-left">' + esc(q) + '</button>';
            }).join('') + '</div></div>' +
          '<div id="analyst-feed" class="space-y-3 min-h-[220px] max-h-[340px] overflow-y-auto custom-scroll p-3 rounded-xl bg-slate-950/60 border border-slate-800">' +
            (state.analystChat.length === 0
              ? '<div class="text-xs text-slate-500 text-center py-10">' + (state.lang === 'zh-CN' ? '点击上方问题或输入您的问题，分析师将基于当前情景与实时模拟参数给出定量归因。' : 'Click a suggested prompt or ask a question about the live simulation.') + '</div>'
              : state.analystChat.map(function (m) {
                return '<div class="' + (m.role === 'user' ? 'text-right' : 'text-left') + '">' +
                  '<div class="inline-block max-w-[92%] p-3 rounded-xl text-xs whitespace-pre-line leading-relaxed ' +
                  (m.role === 'user' ? 'bg-sky-500/20 border border-sky-400/40 text-sky-100' : 'bg-slate-900/90 border border-slate-800 text-slate-200') + '">' + esc(m.text) + '</div></div>';
              }).join('')) +
          '</div>' +
          '<div class="flex gap-2">' +
            '<input id="analyst-input" type="text" placeholder="' + esc(I18n.t('analystPlaceholder')) + '" class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100" />' +
            '<button id="btn-analyst-send" type="button" class="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400">' + I18n.t('analystSend') + '</button>' +
          '</div>' +
        '</div>';

      function ask(q) {
        if (!q || !q.trim()) return;
        state.analystChat.push({ role: 'user', text: q.trim() });
        const reply = Analyst.analyzeLocally(q, {
          lang: state.lang, activeRun: state.activeRun, presetRuns: state.presetRuns,
          params: state.params, scenarioId: state.scenarioId, year: state.year
        });
        state.analystChat.push({ role: 'assistant', text: reply });
        renderAnalystWorkspace(body);
        const feed = document.getElementById('analyst-feed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      }

      body.querySelectorAll('[data-quick-q]').forEach(function (b) {
        b.addEventListener('click', function () { ask(prompts[Number(b.getAttribute('data-quick-q'))]); });
      });
      const sendB = document.getElementById('btn-analyst-send');
      const inp = document.getElementById('analyst-input');
      if (sendB && inp) {
        sendB.addEventListener('click', function () { ask(inp.value); });
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ask(inp.value); });
      }
      const cfgB = document.getElementById('btn-go-llm-cfg');
      if (cfgB) cfgB.addEventListener('click', function () { openWorkspace('settings'); });
    }

    // ==================== 工作区7：数据报告与导出 ====================
    function buildReportText() {
      const g = curGlobal(), yEnd = state.activeRun.timeline[state.activeRun.timeline.length - 1];
      const c = Data.COUNTRIES.find(function (x) { return x.code === state.activeCountry; }) || Data.COUNTRIES[0];
      const cEnd = state.countryTrajs[c.code][state.countryTrajs[c.code].length - 1];
      const isZh = state.lang === 'zh-CN';

      if (state.reportType === 'country') {
        return isZh
          ? `# 创世纪 GENESIS 2.0 — 国家深度分析报告：${c.zh} (${c.code})\n情景：${scName(state.scenarioId)} | 推演区间：2026–${state.horizon} | 性质：假设性模拟\n\n` +
            `• 人口演化：${I18n.fmtCountryPop(c.popM)} (2026) → ${I18n.fmtCountryPop(cEnd.popM)} (${state.horizon})\n` +
            `• 国内生产总值：${I18n.fmtGdp(c.gdpT)} (2026) → ${I18n.fmtGdp(cEnd.gdpT)} (${state.horizon})，人均 ${I18n.fmtGdpPc(cEnd.gdpPerCapita)}\n` +
            `• 能源结构（严格守恒100%）：可再生 ${cEnd.renewablePct}% / 核能 ${cEnd.nuclearPct}% / 化石 ${cEnd.fossilPct}%\n` +
            `• 碳排放与气候风险：${I18n.fmtCo2Mt(cEnd.co2Mt)} | 气候风险指数 ${cEnd.climateRisk}/100`
          : `# GENESIS 2.0 Country Analysis Report: ${c.en} (${c.code})\nScenario: ${scName(state.scenarioId)} | Horizon: 2026–${state.horizon}\n\n` +
            `• Population: ${c.popM}M → ${cEnd.popM}M\n• GDP: $${c.gdpT}T → $${cEnd.gdpT}T ($${cEnd.gdpPerCapita}/cap)\n• Energy Mix (100%): Ren ${cEnd.renewablePct}% / Nuc ${cEnd.nuclearPct}% / Fossil ${cEnd.fossilPct}%\n• CO₂: ${cEnd.co2Mt} Mt | Climate Risk: ${cEnd.climateRisk}/100`;
      }
      if (state.reportType === 'scenarios') {
        const lines = Object.keys(Data.SCENARIOS).map(function (id) {
          const sm = state.presetRuns[id].summary;
          return `- ${scName(id)}: 2100 GDP ${I18n.fmtGdp(sm.y2100GdpT)} | 人口 ${I18n.fmtGlobalPop(sm.y2100PopB)} | 升温 +${sm.y2100WarmingC}°C | 可再生 ${sm.y2100RenewableShare}%`;
        }).join('\n');
        return `# GENESIS 2.0 — ${I18n.t('reportScenarios')}\n\n${lines}`;
      }
      return isZh
        ? `# 创世纪 GENESIS 2.0 — ${I18n.t(state.reportType === 'energy' ? 'reportEnergy' : (state.reportType === 'climate' ? 'reportClimate' : 'reportGlobal'))}\n` +
          `当前情景：${scName(state.scenarioId)} | 统计年份：${g.year}年 | 推演终点：${state.horizon}年 | 随机种子：${state.params.seed}\n\n` +
          `1. 宏观人口与经济：全球人口 ${I18n.fmtGlobalPop(g.populationB)}（峰值 ${I18n.fmtGlobalPop(state.activeRun.summary.peakPopulationB)} @ ${state.activeRun.summary.peakPopulationYear}年），GDP ${I18n.fmtGdp(g.gdpT)} → 终点 ${I18n.fmtGdp(yEnd.gdpT)}。\n` +
          `2. 能源与脱碳（守恒100%）：当前可再生 ${g.renewableShare}% / 核能 ${g.nuclearShare}% / 化石 ${g.fossilShare}% → 终点可再生 ${yEnd.renewableShare}%。\n` +
          `3. 气候与社会韧性：当前大气CO₂ ${g.co2Ppm} ppm、升温 +${g.warmingC}°C → 终点 +${yEnd.warmingC}°C；粮食安全 ${yEnd.foodSecurityIndex}、水资源安全 ${yEnd.waterSecurityIndex}、年度气候迁移 ${I18n.fmtCountryPop(yEnd.migrationM)}。\n\n` +
          `声明：2026年基准锚定 IMF/UN/WB/NOAA/GCP/Ember/ND-GAIN 公开数据，2027–${state.horizon}年输出均为假设性系统动力学推演结果。`
        : `# GENESIS 2.0 Report (${scName(state.scenarioId)})\nYear: ${g.year} | Horizon: ${state.horizon} | Seed: ${state.params.seed}\n\n` +
          `• Population: ${g.populationB}B (Peak ${state.activeRun.summary.peakPopulationB}B in ${state.activeRun.summary.peakPopulationYear})\n• GDP: $${g.gdpT}T → $${yEnd.gdpT}T\n• Energy Mix: ${yEnd.renewableShare}% Ren / ${yEnd.nuclearShare}% Nuc / ${yEnd.fossilShare}% Fossil\n• Warming: +${g.warmingC}°C → +${yEnd.warmingC}°C`;
    }

    function downloadFile(filename, content, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 250);
    }

    function renderReportsWorkspace(body) {
      setText('ws-title', I18n.t('reportsTitle'));
      setText('ws-subtitle', scName(state.scenarioId) + ' · 2026–' + state.horizon);
      const types = [['global','reportGlobal'],['country','reportCountry'],['scenarios','reportScenarios'],['energy','reportEnergy'],['climate','reportClimate']];

      body.innerHTML =
        '<div class="max-w-4xl mx-auto space-y-4">' +
          '<div class="flex flex-wrap gap-1.5 no-print">' + types.map(function (tp) {
            const on = state.reportType === tp[0];
            return '<button type="button" data-rtype="' + tp[0] + '" class="px-3 py-1.5 rounded-lg text-xs border ' +
              (on ? 'bg-sky-500/20 border-sky-400/60 text-sky-200' : 'bg-slate-900/70 border-slate-800 text-slate-400') + '">' + I18n.t(tp[1]) + '</button>';
          }).join('') + '</div>' +
          '<pre id="report-preview-box" class="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed">' + esc(buildReportText()) + '</pre>' +
          '<div class="flex flex-wrap gap-2 no-print">' +
            '<button id="btn-exp-csv" type="button" class="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-medium hover:bg-emerald-500/30">' + I18n.t('btnExportCsv') + '</button>' +
            '<button id="btn-exp-json" type="button" class="px-3.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-medium hover:bg-sky-500/30">' + I18n.t('btnExportJson') + '</button>' +
            '<button id="btn-exp-pdf" type="button" class="px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 text-xs font-medium hover:bg-slate-700">' + I18n.t('btnPrintPdf') + '</button>' +
          '</div>' +
          '<div class="pt-3 border-t border-slate-800 no-print">' +
            '<div class="text-xs font-semibold text-white mb-2">' + (state.lang === 'zh-CN' ? '数据来源、统计年份与许可证透明清单' : 'Data Sources & Licensing Registry') + '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">' + Data.DATA_SOURCES_REGISTRY.map(function (s) {
              return '<div class="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 text-[11px]">' +
                '<div class="font-semibold text-slate-100">' + (state.lang === 'zh-CN' ? s.zhName : s.enName) + ' <span class="text-emerald-300 font-mono text-[10px]">[' + s.license + ']</span></div>' +
                '<div class="text-slate-400 mt-0.5">' + s.date + ' · ' + s.coverage + '</div></div>';
            }).join('') + '</div>' +
          '</div>' +
        '</div>';

      body.querySelectorAll('[data-rtype]').forEach(function (b) {
        b.addEventListener('click', function () { state.reportType = b.getAttribute('data-rtype'); renderReportsWorkspace(body); });
      });
      const csvB = document.getElementById('btn-exp-csv');
      if (csvB) csvB.addEventListener('click', function () {
        const keys = Object.keys(state.activeRun.timeline[0]);
        const csv = [keys.join(',')].concat(state.activeRun.timeline.map(function (r) { return keys.map(function (k) { return r[k]; }).join(','); })).join('\n');
        downloadFile('genesis2_' + state.scenarioId + '_2026_' + state.horizon + '.csv', csv, 'text/csv;charset=utf-8');
        showToast(state.lang === 'zh-CN' ? '已导出 CSV 时间序列' : 'CSV exported');
      });
      const jsonB = document.getElementById('btn-exp-json');
      if (jsonB) jsonB.addEventListener('click', function () {
        const payload = JSON.stringify({ platform: 'GENESIS 2.0', scenario: state.scenarioId, year: state.year, horizon: state.horizon, params: state.params, summary: state.activeRun.summary, timeline: state.activeRun.timeline }, null, 2);
        downloadFile('genesis2_' + state.scenarioId + '.json', payload, 'application/json');
        showToast(state.lang === 'zh-CN' ? '已导出 JSON 完整数据包' : 'JSON exported');
      });
      const pdfB = document.getElementById('btn-exp-pdf');
      if (pdfB) pdfB.addEventListener('click', function () { window.print(); });
    }

    // ==================== 工作区8：系统设置 ====================
    function renderSettingsWorkspace(body) {
      setText('ws-title', I18n.t('navSettings'));
      setText('ws-subtitle', state.lang === 'zh-CN' ? '语言、画质、大模型代理接口与本地存档管理' : 'Language, Graphics, LLM Proxy & Local Snapshots');
      const snaps = safeRead(SNAPSHOT_KEY, []);

      body.innerHTML =
        '<div class="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">' +
          '<div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">' +
            '<div><label class="block text-xs text-slate-300 mb-1">' + I18n.t('settingsLang') + '</label>' +
              '<select id="set-lang" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100">' +
                '<option value="zh-CN">简体中文（默认）</option><option value="en-US">English</option></select></div>' +
            '<div><label class="block text-xs text-slate-300 mb-1">' + I18n.t('settingsQuality') + '</label>' +
              '<select id="set-quality" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100">' +
                '<option value="high">' + I18n.t('qualityHigh') + '</option><option value="med">' + I18n.t('qualityMed') + '</option><option value="low">' + I18n.t('qualityLow') + '</option></select></div>' +
            '<div><label class="block text-xs text-slate-300 mb-1">' + I18n.t('settingsHorizon') + '</label>' +
              '<select id="set-horizon" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100">' +
                '<option value="2100">2026 – 2100</option><option value="2150">2026 – 2150</option><option value="2200">2026 – 2200</option></select></div>' +
          '</div>' +
          '<div class="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2.5">' +
            '<div class="text-xs font-semibold text-white">' + I18n.t('settingsLlmTitle') + '</div>' +
            '<div class="text-[11px] text-amber-200/90 bg-amber-950/35 p-2 rounded border border-amber-500/30">' + I18n.t('settingsLlmNotice') + '</div>' +
            '<select id="set-llm-provider" class="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100">' +
              Analyst.LLM_PROVIDERS.map(function (p) { return '<option value="' + p.id + '">' + (state.lang === 'zh-CN' ? p.zh : p.en) + '</option>'; }).join('') +
            '</select>' +
            '<input id="set-llm-proxy" type="text" value="' + esc(state.llmCfg.proxyUrl || '') + '" placeholder="https://your-secure-proxy.example.com/api/analyze" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100" />' +
            '<input id="set-llm-model" type="text" value="' + esc(state.llmCfg.model || '') + '" placeholder="gemini-2.5-pro / gpt-4o / claude-3-7 / deepseek-r1" class="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100" />' +
            '<button id="btn-save-llm" type="button" class="w-full py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs hover:bg-sky-500/30">' + (state.lang === 'zh-CN' ? '保存接口配置（不存储明文密钥）' : 'Save Interface Config') + '</button>' +
          '</div>' +
          '<div class="md:col-span-2 p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">' +
            '<div class="text-xs font-semibold text-white">' + I18n.t('settingsSnapshots') + '</div>' +
            '<div class="flex gap-2">' +
              '<input id="snap-name-inp" type="text" placeholder="' + esc(I18n.t('snapNamePh')) + '" class="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100" />' +
              '<button id="btn-save-snap" type="button" class="px-3.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold">' + I18n.t('btnSaveSnap') + '</button>' +
            '</div>' +
            '<div class="space-y-1.5">' + (snaps.length === 0
              ? '<div class="text-xs text-slate-500 py-2">' + (state.lang === 'zh-CN' ? '暂无本地存档。' : 'No saved snapshots yet.') + '</div>'
              : snaps.map(function (s, i) {
                return '<div class="flex items-center justify-between p-2 rounded-lg bg-slate-950/70 border border-slate-800 text-xs">' +
                  '<span>' + esc(s.name) + ' <span class="text-slate-500 font-mono">(' + s.year + ' · ' + s.scenarioId + ')</span></span>' +
                  '<div class="flex gap-1.5"><button type="button" data-load-sn="' + i + '" class="px-2 py-0.5 rounded bg-sky-500/20 text-sky-200">加载</button>' +
                  '<button type="button" data-del-sn="' + i + '" class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">删除</button></div></div>';
              }).join('')) + '</div>' +
          '</div>' +
        '</div>';

      const sL = document.getElementById('set-lang'); if (sL) { sL.value = state.lang; sL.addEventListener('change', function () { toggleLang(sL.value); }); }
      const sQ = document.getElementById('set-quality'); if (sQ) { sQ.value = state.quality; sQ.addEventListener('change', function () { state.quality = sQ.value; globe.setQuality(state.quality); showToast(state.lang === 'zh-CN' ? '三维画质已切换' : 'Graphics quality updated'); }); }
      const sH = document.getElementById('set-horizon'); if (sH) { sH.value = String(state.horizon); sH.addEventListener('change', function () { setHorizon(Number(sH.value)); }); }
      const sP = document.getElementById('set-llm-provider'); if (sP) sP.value = state.llmCfg.provider || 'local';
      const saveLlm = document.getElementById('btn-save-llm');
      if (saveLlm) saveLlm.addEventListener('click', function () {
        state.llmCfg = {
          provider: sP ? sP.value : 'local',
          proxyUrl: (document.getElementById('set-llm-proxy') || {}).value || '',
          model: (document.getElementById('set-llm-model') || {}).value || ''
        };
        safeWrite(LLM_STORAGE_SLOT, state.llmCfg);
        showToast(state.lang === 'zh-CN' ? '大模型接口配置已保存（默认保持本地安全推理）' : 'LLM interface config saved');
      });
      const saveSn = document.getElementById('btn-save-snap');
      if (saveSn) saveSn.addEventListener('click', function () {
        const nm = ((document.getElementById('snap-name-inp') || {}).value || '').trim() || ('GENESIS ' + state.year);
        const list = safeRead(SNAPSHOT_KEY, []);
        list.unshift({ name: nm, year: state.year, horizon: state.horizon, scenarioId: state.scenarioId, activeCountry: state.activeCountry, params: Object.assign({}, state.params) });
        safeWrite(SNAPSHOT_KEY, list.slice(0, 12));
        renderSettingsWorkspace(body);
        showToast(state.lang === 'zh-CN' ? '状态已保存至本地' : 'Snapshot saved');
      });
      body.querySelectorAll('[data-load-sn]').forEach(function (b) {
        b.addEventListener('click', function () {
          const item = safeRead(SNAPSHOT_KEY, [])[Number(b.getAttribute('data-load-sn'))];
          if (!item) return;
          state.horizon = item.horizon || 2100;
          state.params = Sim.sanitizeParams(item.params);
          state.year = item.year || 2026;
          state.activeCountry = item.activeCountry || 'CHN';
          state.scenarioId = Data.SCENARIOS[item.scenarioId] ? item.scenarioId : 'custom';
          state.activeRun = Sim.runSimulation(state.params, state.horizon);
          recomputeCountryTrajs();
          renderChrome(); renderOverviewAndTimeline();
          showToast((state.lang === 'zh-CN' ? '已恢复存档：' : 'Restored: ') + item.name);
        });
      });
      body.querySelectorAll('[data-del-sn]').forEach(function (b) {
        b.addEventListener('click', function () {
          const list = safeRead(SNAPSHOT_KEY, []);
          list.splice(Number(b.getAttribute('data-del-sn')), 1);
          safeWrite(SNAPSHOT_KEY, list);
          renderSettingsWorkspace(body);
        });
      });
    }

    // 核心状态变更函数
    function selectScenario(id) {
      const sc = Data.SCENARIOS[id] || state.customScenarios[id];
      if (!sc) return;
      state.scenarioId = id;
      state.params = Object.assign({}, sc.params);
      state.activeRun = state.presetRuns[id] || Sim.runSimulation(state.params, state.horizon);
      recomputeCountryTrajs();
      renderChrome();
      renderOverviewAndTimeline();
      if (state.workspace !== 'overview') renderWorkspace();
    }

    function applyCustomParams() {
      state.scenarioId = 'custom';
      state.activeRun = Sim.runSimulation(state.params, state.horizon);
      recomputeCountryTrajs();
      renderChrome();
      renderOverviewAndTimeline();
    }

    function setHorizon(h) {
      state.horizon = h;
      state.presetRuns = Sim.runAllPresetScenarios(h);
      state.activeRun = Data.SCENARIOS[state.scenarioId] ? state.presetRuns[state.scenarioId] : Sim.runSimulation(state.params, h);
      if (state.year > h) state.year = h;
      recomputeCountryTrajs();
      const hSel = document.getElementById('horizon-select'); if (hSel) hSel.value = String(h);
      const ticks = document.getElementById('tl-ticks');
      if (ticks) {
        const mid = Math.round((2026 + h) / 2);
        ticks.innerHTML = '<span>2026</span><span>' + Math.round((2026 + mid) / 2) + '</span><span>' + mid + '</span><span>' + Math.round((mid + h) / 2) + '</span><span>' + h + '</span>';
      }
      renderOverviewAndTimeline();
      if (state.workspace !== 'overview') renderWorkspace();
    }

    function toggleLang(target) {
      state.lang = target || (state.lang === 'zh-CN' ? 'en-US' : 'zh-CN');
      I18n.setLang(state.lang);
      renderChrome();
      renderOverviewAndTimeline();
      if (state.workspace !== 'overview') renderWorkspace();
    }

    function setPlaying(on) {
      state.playing = !!on;
      clearInterval(state.playTimer);
      state.playTimer = null;
      const btn = document.getElementById('btn-play-pause');
      if (btn) {
        btn.innerHTML = state.playing ? '<i data-lucide="pause" class="w-4 h-4"></i>' : '<i data-lucide="play" class="w-4 h-4"></i>';
        if (root.lucide) root.lucide.createIcons();
      }
      if (state.playing) {
        if (state.year >= state.horizon) state.year = Sim.START_YEAR;
        state.playTimer = setInterval(function () {
          if (state.year >= state.horizon) { setPlaying(false); return; }
          state.year += 1;
          renderOverviewAndTimeline();
          if (state.workspace === 'simulation' || state.workspace === 'countries') renderWorkspace();
        }, Math.max(80, Math.round(1000 / state.speed)));
      }
    }

    function setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }

    // 全局事件委托与绑定
    document.getElementById('main-nav').addEventListener('click', function (e) {
      const b = e.target.closest('[data-nav]');
      if (b) openWorkspace(b.getAttribute('data-nav'));
    });
    document.getElementById('btn-close-workspace').addEventListener('click', function () { openWorkspace('overview'); });
    document.getElementById('btn-lang-toggle').addEventListener('click', function () { toggleLang(); });
    document.getElementById('btn-mode-toggle').addEventListener('click', function () { state.proMode = !state.proMode; renderChrome(); });
    document.getElementById('btn-reset-cam').addEventListener('click', function () { globe.selectCountry(null, false); globe.resetCamera(); showToast(state.lang === 'zh-CN' ? '视角已重置' : 'Camera reset'); });
    document.getElementById('btn-fullscreen').addEventListener('click', function () {
      try {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen();
        else document.exitFullscreen();
      } catch (e) { showToast(state.lang === 'zh-CN' ? '当前窗口环境不支持原生全屏' : 'Fullscreen unavailable in embedded view', true); }
    });
    document.getElementById('btn-open-tutorial').addEventListener('click', function () { document.getElementById('modal-tutorial').classList.remove('hidden'); });
    document.getElementById('btn-close-tutorial').addEventListener('click', function () { document.getElementById('modal-tutorial').classList.add('hidden'); });
    document.getElementById('btn-open-full-country').addEventListener('click', function () { state.countryTab = 'profile'; openWorkspace('countries'); });

    document.getElementById('global-scenario-select').addEventListener('change', function (e) {
      if (e.target.value === 'custom') openWorkspace('policy');
      else selectScenario(e.target.value);
    });
    document.getElementById('lens-grid').addEventListener('click', function (e) {
      const b = e.target.closest('[data-lens]');
      if (!b) return;
      state.lens = b.getAttribute('data-lens');
      globe.setLens(state.lens);
      renderChrome();
    });
    document.getElementById('layers-toggles').addEventListener('change', function (e) {
      const k = e.target.getAttribute('data-layer');
      if (!k) return;
      state.layers[k] = e.target.checked;
      globe.setLayer(k, e.target.checked);
    });
    document.getElementById('ov-c-partners').addEventListener('click', function (e) {
      const b = e.target.closest('[data-fly]');
      if (!b) return;
      state.activeCountry = b.getAttribute('data-fly');
      globe.selectCountry(state.activeCountry, true);
      renderOverviewRight();
    });

    // 时间轴控制
    document.getElementById('btn-play-pause').addEventListener('click', function () { setPlaying(!state.playing); });
    document.getElementById('btn-rewind').addEventListener('click', function () { setPlaying(false); state.year = Sim.START_YEAR; renderOverviewAndTimeline(); if (state.workspace !== 'overview') renderWorkspace(); });
    document.getElementById('btn-step-back').addEventListener('click', function () { setPlaying(false); state.year = Math.max(Sim.START_YEAR, state.year - 1); renderOverviewAndTimeline(); if (state.workspace !== 'overview') renderWorkspace(); });
    document.getElementById('btn-step-fwd').addEventListener('click', function () { setPlaying(false); state.year = Math.min(state.horizon, state.year + 1); renderOverviewAndTimeline(); if (state.workspace !== 'overview') renderWorkspace(); });
    document.getElementById('tl-scrubber').addEventListener('input', function (e) { state.year = parseInt(e.target.value, 10) || 2026; renderOverviewAndTimeline(); if (state.workspace === 'simulation' || state.workspace === 'countries') renderWorkspace(); });
    document.getElementById('horizon-select').addEventListener('change', function (e) { setHorizon(Number(e.target.value)); });
    document.querySelectorAll('[data-speed]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.speed = Number(b.getAttribute('data-speed')) || 2;
        document.querySelectorAll('[data-speed]').forEach(function (x) {
          const on = Number(x.getAttribute('data-speed')) === state.speed;
          x.className = 'px-1.5 py-0.5 rounded text-[10px] font-mono ' + (on ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50' : 'text-slate-400');
        });
        if (state.playing) setPlaying(true);
      });
    });

    window.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Space') { e.preventDefault(); setPlaying(!state.playing); }
      else if (e.code === 'ArrowRight') { setPlaying(false); state.year = Math.min(state.horizon, state.year + 1); renderOverviewAndTimeline(); }
      else if (e.code === 'ArrowLeft') { setPlaying(false); state.year = Math.max(Sim.START_YEAR, state.year - 1); renderOverviewAndTimeline(); }
      else if (e.key === 'r' || e.key === 'R') { globe.selectCountry(null, false); globe.resetCamera(); }
    });

    // 启动渲染
    renderChrome();
    renderOverviewAndTimeline();
    if (root.lucide) root.lucide.createIcons();
  }

  window.addEventListener('DOMContentLoaded', initApp);
}(typeof self !== 'undefined' ? self : this));
