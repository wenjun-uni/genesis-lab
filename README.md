# GENESIS Lab · 文明推演实验室

![GENESIS Lab](showcase/cover.svg)

[English](README.en.md) · [架构、开发与路线图](DEVELOPMENT.md) · [自动测试](https://github.com/wenjun-uni/genesis-lab/actions/workflows/checks.yml) · [发布版本](https://github.com/wenjun-uni/genesis-lab/releases)

同一主题的三个独立实现，用于比较原生 JavaScript、单页离线版和 TypeScript 工作台的建模与可视化方式。

## 选择实现

| 目录 | 主要用途 | 环境 |
| --- | --- | --- |
| [standalone](standalone/) | 2.0 版数字地球、情景模拟与本地问答 | Python 3 构建，浏览器查看 |
| [classic](classic/) | 早期模拟引擎和可复现实验 | Python 3 构建 |
| [platform](platform/) | 带图表、地区排名与推演设置的工作台 | Node.js 22、npm、Python 3 |

## 离线版

```sh
cd standalone
python3 scripts/build_singlefile.py
node --test tests/*.mjs
```

用浏览器打开 `dist/genesis.html`。在 `classic` 中也可以运行构建脚本与测试，输出路径以脚本打印结果为准。测试依赖 Node.js 22。

## TypeScript 工作台

在项目根目录执行以下命令。数据生成步骤需要访问世界银行接口，各指标的来源见 [数据说明](platform/docs/DATA_SOURCES_AND_LICENSES.md)。

```sh
cd platform
npm ci
python3 scripts/fetch_world_data.py
npm test
npm run dev
```

## 解释结果

各实现的年份、覆盖地区、假设与精度都不同。内置小型示例参数只用于复现实验，不能当作实时指标。统计原表由运行者自行生成。新版方法见[建模说明](standalone/docs/SIMULATION_METHODOLOGY_ZH.md)。模型推演仅用于探索假设。

## 相关项目

[GENESIS](https://github.com/wenjun-uni/genesis-globe) · [Timeline 2030](https://github.com/wenjun-uni/timeline-2030) · [作品目录](https://github.com/wenjun-uni/wenjun-uni)

## 许可范围

本项目的原创代码采用 [MIT 许可](LICENSE)。上游代码、第三方数据、素材和商标分别遵循原有条款。
