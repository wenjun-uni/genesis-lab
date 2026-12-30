# GENESIS — 创世纪 系统架构文档

## 1. 技术栈与模块划分
- **前端框架**：React 19 + TypeScript + Vite 6
- **三维数字地球**：Three.js 自定义 GLSL Shader（昼夜晨昏线散射、海洋高光反射、城市夜景灯光混合、动态云层壳、Rayleigh/Fresnel 边缘大气辉光、星空背景）+ Natural Earth 矢量边界多边形精确射线拾取；支持无 WebGL 环境下自动降级为 2D 矢量地图。
- **地理矢量系统**：`world-atlas` (Natural Earth 110m TopoJSON) + `topojson-client`，构建 `geoUtils.ts` 实现射线-多边形精准选国（Point-in-Polygon，非近似包围盒）。
- **数据可视化**：Apache ECharts 5 + 自适应 `ResizeObserver` 容器封装（`EChartBox.tsx`）。
- **状态与持久化**：Zustand 状态管理（含参数 Undo/Redo 栈）+ LocalStorage（轻量设置同步）+ IndexedDB（政策实验方案持久化）+ JSON 工作空间校验导入导出。
- **国际化**：统一 `i18n/translations.ts` 与显示层数值格式化器（中文万/亿/万亿与英文 K/M/B/T 切换，底层计算统一基准单位）。

## 2. 目录结构
- `scripts/fetch_world_data.py`：World Bank WDI 官方 API 数据抓取与中英双语校对管线
- `src/data/world_data_core.json` & `public/data/world_history_full.json`：211 个国家/地区统计数据与完整 1960–2024 时间序列
- `src/engine/`：完全独立于 UI 层的数学模拟引擎（`simulationEngine.ts`、`scenarios.ts`、`mathUtils.ts`、`variableDocs.ts`）
- `src/services/`：数据读取、AI 分析适配（本地数据分析模式 + 可选外部模型接口）、多格式导出（CSV / XLSX / JSON / PNG / 打印 PDF）、IndexedDB 持久化
- `src/components/`：地球引擎、图表封装、全局导航/时间轴/检视面板、15 大功能模块视图
- `src/test/`：Vitest 单元测试、数学不变性属性测试与组件集成测试
