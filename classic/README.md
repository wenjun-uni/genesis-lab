# GENESIS Classic · 早期模拟器

以固定的情景参数探索 2026 至 2100 年的模型结果。

## 从源码打开

在当前目录使用 Python 3.9 以上构建，用现代浏览器打开生成的 `dist/genesis.html`。首次载入图形库可能需要网络。Node.js 22 可用于测试模拟算法。

```bash
# Run automated mathematical & performance test suite
node --test tests/simulation.test.mjs

# Rebuild single-file Canvas HTML bundle from modular sources
python3 scripts/build_singlefile.py
```

## Keyboard Shortcuts
- `Space` — Play / Pause timeline (2026–2100)
- `←` / `→` — Step backward / forward by 1 year
- `R` — Reset orbital camera to global overview

## Repository Structure
```text
genesis/
├── src/
│   ├── data.js                 # Grounded 2025–2026 public datasets + 6 scenario definitions
│   ├── simulationEngine.js     # Deterministic coupled 15-variable + 16-nation solver
│   ├── globeEngine.js          # Three.js r128 3D Earth, custom GLSL shaders & 2D fallback
│   ├── uiController.js         # HUD controller, Chart.js visualizations, persistence
│   └── index.template.html     # Glassmorphic UI shell & responsive layout
├── scripts/
│   └── build_singlefile.py     # Bundles modular sources into standalone genesis.html
├── tests/
│   └── simulation.test.mjs     # Automated Node.js test suite & benchmark
└── docs/
    ├── ARCHITECTURE.md
    ├── SIMULATION_METHODOLOGY.md
    ├── DATA_SOURCES.md
    └── PERFORMANCE_AND_LIMITATIONS.md
```
