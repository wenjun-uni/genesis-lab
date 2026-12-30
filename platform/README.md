# GENESIS · TypeScript 工作台

使用 React、Three.js 和 ECharts 交互比较文明推演情景。选择一个地区或指标，调整政策参数，再回到情景对比页查看变化。

## 初始化

需要 Node.js 22、npm 和 Python 3.10 以上。进入当前目录执行以下命令。首次运行需要网络获取依赖和历史指标。

```sh
npm ci
python3 scripts/fetch_world_data.py
npm run dev
```

访问终端显示的本机地址。脚本会生成 `src/data/world_data_core.json` 和 `public/data/world_history_full.json`。两份文件仅保留在本机，数据口径见[来源说明](docs/DATA_SOURCES_AND_LICENSES.md)。

## 验证

执行 `npm test` 运行模型和组件测试，执行 `npm run build` 检查类型并构建静态页面。使用内置本地分析不需要 API 密钥。选择外部分析服务前，先检查发送范围和服务费用。不要将密钥、配置或私人实验记录提交到仓库。

- [操作指南](docs/USER_GUIDE.md)
- [模拟方法](docs/MATHEMATICAL_MODEL.md)
- [工程结构](docs/ARCHITECTURE.md)
