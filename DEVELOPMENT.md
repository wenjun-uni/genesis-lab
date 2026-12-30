# GENESIS Lab · 文明推演实验室 · 开发指南

[使用说明](README.md) · [English](README.en.md)

## 运行路径

```mermaid
flowchart TD
    A["选择实现"] --> B["classic 原生引擎"] --> C["早期单页产物"]
    A --> D["standalone 本地问答与地球"] --> E["新版单页产物"]
    A --> F["platform 工作台"]
    G["本机重建世界银行数据"] --> F
    F --> H["图表与情景比较"]
```

前两个版本分别使用自己的 `scripts/build_singlefile.py` 按依赖顺序组装模块，核心模拟在各自的 `src/simulationEngine.js`。工作台则通过 `platform/src/engine/simulationEngine.ts` 计算，`platform/src/store/useGenesisStore.ts` 管理界面状态。跨版本对比时记录年份、范围、口径和参数，不能将不同初始化条件的差值直接归因于算法。

## 怎样验证改动

1. 从项目根目录分别进入 `classic/` 和 `standalone/`，执行 `python3 scripts/build_singlefile.py` 与 `node --test tests/*.mjs`，打开各自的 `dist/genesis.html`。
2. 在 `platform/` 执行 `npm ci` 和 `python3 scripts/fetch_world_data.py`。确认核心 JSON 与历史数据文件均已生成，再执行 `npm test` 和 `npm run build`。
3. 选一个共有指标，保持地区与年份一致，只改变一个情景参数。逐一记录单位及缺失值处理方式，核对[数据说明](platform/docs/DATA_SOURCES_AND_LICENSES.md)。

## 后续计划

- 整理三套实现的可比指标、单位和基线对照表。
- 为跨版本复算增加可导出的参数与数据版本记录。
