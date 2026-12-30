# 系统架构文档 — GENESIS 2.0 | 创世纪

## 1. 总体分层架构
GENESIS 2.0 采用**零后端、模块化、单向状态流**架构，确保核心数学计算、国际语言资源、AI 规则推理、三维图形渲染与八大工作区 UI 完全解耦：

- `src/i18n.js`：统一国际化语言包（`zh-CN` / `en-US`）与中文单位换算器（万、亿、万亿、百万吨/亿吨、平方公里）。
- `src/data.js`：2026 全球基准、36国五维数据库、15项政策参数定义、13种预设情景与数据源注册表。
- `src/simulationEngine.js`：纯函数、无 DOM 依赖的耦合系统动力学引擎，在浏览器与 Node.js 测试环境中执行完全相同的代码。
- `src/aiAnalyst.js`：实时读取模拟状态的本地推理分析师与可扩展大模型服务端代理配置模型。
- `src/globeEngine.js`：Three.js r128 电影级三维数字地球，内置高/中/低三档画质纹理合成器、自定义 GLSL 着色器及 2D 正交投影降级引擎。
- `src/uiController.js`：八大工作区空间界面控制器、撤销/重做栈、Chart.js 图表封装（含离线 Canvas2D 降级绘制）与 `localStorage` 状态持久化。

## 2. 离线与低配设备容错设计
- **WebGL 降级**：若设备不支持 WebGL 或 Three.js CDN 未加载，`globeEngine.js` 自动无缝切换至 2D 正交投影数字地球，保留国家点击与旋转交互。
- **图表降级**：若 Chart.js CDN 断网不可用，`uiController.js` 中的 `renderLineChart` 自动切换至纯原生 Canvas2D 多曲线绘制。
- **本地存储容错**：所有 `localStorage` 读写均包裹在 `try/catch` 内，防止沙箱 iframe 权限异常导致页面崩溃。
- **API 密钥安全**：静态网页源码与本地存储均**不保存明文 API 密钥**，所有外部大模型接口仅支持指向用户自托管的安全后端代理地址。
