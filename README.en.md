# GENESIS Lab · Three scenario modeling implementations

![GENESIS Lab](showcase/cover.svg)

[简体中文](README.md) · [Architecture & roadmap · 中文](DEVELOPMENT.md) · [Checks](https://github.com/wenjun-uni/genesis-lab/actions/workflows/checks.yml) · [Releases](https://github.com/wenjun-uni/genesis-lab/releases)

Compare an early JavaScript engine, a standalone interactive globe and a TypeScript workspace. Each implementation has its own assumptions, time span and geographic coverage.

## Start with the standalone globe

Use Python 3.10 or later for the build and Node.js 22 for tests. Start at the repository root.

```sh
cd standalone
python3 scripts/build_singlefile.py
node --test tests/*.mjs
```

Open `dist/genesis.html` in a browser. Change one scenario parameter and compare it with the baseline. For the earlier engine, repeat the same steps in [classic](classic/) instead of [standalone](standalone/). Each directory writes its own HTML file.

## Run the TypeScript workspace

Start a new terminal at the repository root. Install npm alongside Node.js 22. Internet access is required for dependencies and World Bank data.

```sh
cd platform
npm ci
python3 scripts/fetch_world_data.py
npm test
npm run dev
```

Open the local URL printed by Vite. Choose an indicator, inspect the regional ranking and compare scenarios. Run `npm run build` in `platform/` for a type-checked build.

## Interpret and protect the data

The sample parameters support reproducible experiments. They are independent of live statistics. Rebuild external data locally and check the [source notes](platform/docs/DATA_SOURCES_AND_LICENSES.md) before reuse. See [standalone methodology](standalone/docs/SIMULATION_METHODOLOGY_ZH.md) and [platform model](platform/docs/MATHEMATICAL_MODEL.md) for differences. Keep keys and personal experiments private. Review selected data and possible charges before enabling any external analysis service.

## Related projects

[GENESIS](https://github.com/wenjun-uni/genesis-globe) · [Timeline 2030](https://github.com/wenjun-uni/timeline-2030) · [All projects](https://github.com/wenjun-uni/wenjun-uni)

## License

[MIT](LICENSE) applies to the original code contributed here. Upstream code, third-party data, assets and trademarks retain their own terms.
