# 数据来源与许可证说明

## 1. 全球宏观经济、人口与环境统计数据
- **机构**：World Bank Open Data — World Development Indicators (WDI)
- **接口**：`https://api.worldbank.org/v2`
- **许可证**：CC BY 4.0 (`https://datacatalog.worldbank.org/public-licenses#cc-by`)
- **涵盖范围**：211 个国家与地区，1960–2024 年 30 项核心指标（`SP.POP.TOTL`, `NY.GDP.MKTP.KD`, `NY.GDP.MKTP.CD`, `NY.GDP.MKTP.PP.KD`, `SP.DYN.TFRT.IN`, `SP.DYN.LE00.IN`, `EN.GHG.CO2.MT.CE.AR5` 等）。
- **缺失值策略**：所有原始缺失观测均保留为 `null`（界面显示“暂无可靠数据” / “No reliable data”），严禁将缺失值视为真实零值或虚构真实统计数据。

## 2. 地理空间与行政边界矢量数据
- **数据源**：Natural Earth (`world-atlas/countries-110m.json`)
- **许可证**：Public Domain (Natural Earth Terms of Use)
- **渲染说明**：三维数字地球表面采用 Natural Earth 精确海岸线与国界矢量渲染地形色调与生物群落渐变，并依据首都坐标与城镇化率加权绘制夜间城市灯光分布。平台如实说明其为基于公开矢量地理数据的程序化科学渲染，不将其虚标为高分辨率商业卫星遥感摄影图。

## 3. 实验性模型指标
- 平台内的「AI 采用率指数」「自动化率」「气候风险指数」「水资源压力指数」明确标注为基于公开研发/互联/气候代理指标构建的**实验性模型指标**，不冒充现实世界第三方官方排名。
