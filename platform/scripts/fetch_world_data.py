#!/usr/bin/env python3
"""
GENESIS Data Curation Script (Chunked Fast & Reliable Version)
Fetches verifiable, CC BY 4.0 licensed country metadata and historical time series (1960-2024)
from the World Bank Open Data API v2 (https://api.worldbank.org/v2).
"""

import json
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_CORE = os.path.join(BASE_DIR, "src", "data", "world_data_core.json")
OUT_HISTORY = os.path.join(BASE_DIR, "public", "data", "world_history_full.json")

INDICATORS = {
    "pop": {"id": "SP.POP.TOTL", "nameEn": "Population, total", "nameZh": "总人口", "unit": "persons"},
    "pop0_14": {"id": "SP.POP.0014.TO.ZS", "nameEn": "Population ages 0-14 (%)", "nameZh": "0-14岁人口占比", "unit": "%"},
    "pop15_64": {"id": "SP.POP.1564.TO.ZS", "nameEn": "Population ages 15-64 (%)", "nameZh": "15-64岁劳动年龄人口占比", "unit": "%"},
    "pop65_up": {"id": "SP.POP.65UP.TO.ZS", "nameEn": "Population ages 65+ (%)", "nameZh": "65岁及以上老龄人口占比", "unit": "%"},
    "fertility": {"id": "SP.DYN.TFRT.IN", "nameEn": "Fertility rate, total", "nameZh": "总和生育率", "unit": "births/woman"},
    "lifeExp": {"id": "SP.DYN.LE00.IN", "nameEn": "Life expectancy at birth", "nameZh": "出生预期寿命", "unit": "years"},
    "urbanPct": {"id": "SP.URB.TOTL.IN.ZS", "nameEn": "Urban population (%)", "nameZh": "城市化率", "unit": "%"},
    "gdpNominal": {"id": "NY.GDP.MKTP.CD", "nameEn": "GDP (current US$)", "nameZh": "名义GDP (现价美元)", "unit": "USD"},
    "gdpReal": {"id": "NY.GDP.MKTP.KD", "nameEn": "GDP (constant 2015 US$)", "nameZh": "实际GDP (2015年不变价美元)", "unit": "USD_2015"},
    "gdpPpp": {"id": "NY.GDP.MKTP.PP.KD", "nameEn": "GDP, PPP (constant 2021 intl $)", "nameZh": "购买力平价GDP (2021年不变价国际元)", "unit": "INTL_2021"},
    "gdpPerCapita": {"id": "NY.GDP.PCAP.KD", "nameEn": "GDP per capita (constant 2015 US$)", "nameZh": "人均实际GDP (2015年不变价美元)", "unit": "USD_2015/person"},
    "gdpGrowth": {"id": "NY.GDP.MKTP.KD.ZG", "nameEn": "GDP growth (annual %)", "nameZh": "GDP年增长率", "unit": "%"},
    "inflation": {"id": "FP.CPI.TOTL.ZG", "nameEn": "Inflation, consumer prices (annual %)", "nameZh": "通货膨胀率 (CPI)", "unit": "%"},
    "unemployment": {"id": "SL.UEM.TOTL.ZS", "nameEn": "Unemployment (% of labor force)", "nameZh": "失业率", "unit": "%"},
    "tradePctGdp": {"id": "NE.TRD.GNFS.ZS", "nameEn": "Trade (% of GDP)", "nameZh": "贸易额占GDP比重", "unit": "%"},
    "mfgPctGdp": {"id": "NV.IND.MANF.ZS", "nameEn": "Manufacturing, value added (% of GDP)", "nameZh": "制造业增加值占GDP比重", "unit": "%"},
    "srvPctGdp": {"id": "NV.SRV.TOTL.ZS", "nameEn": "Services, value added (% of GDP)", "nameZh": "服务业增加值占GDP比重", "unit": "%"},
    "agrPctGdp": {"id": "NV.AGR.TOTL.ZS", "nameEn": "Agriculture, value added (% of GDP)", "nameZh": "农业增加值占GDP比重", "unit": "%"},
    "rdPctGdp": {"id": "GB.XPD.RSDV.GD.ZS", "nameEn": "R&D expenditure (% of GDP)", "nameZh": "研发投入占GDP比重", "unit": "%"},
    "internetPct": {"id": "IT.NET.USER.ZS", "nameEn": "Internet users (% of population)", "nameZh": "互联网普及率", "unit": "%"},
    "eduPctGdp": {"id": "SE.XPD.TOTL.GD.ZS", "nameEn": "Government expenditure on education (% of GDP)", "nameZh": "教育支出占GDP比重", "unit": "%"},
    "healthPctGdp": {"id": "SH.XPD.CHEX.GD.ZS", "nameEn": "Current health expenditure (% of GDP)", "nameZh": "医疗卫生支出占GDP比重", "unit": "%"},
    "energyPerCap": {"id": "EG.USE.PCAP.KG.OE", "nameEn": "Energy use (kg oil eq. per capita)", "nameZh": "人均一次能源消费", "unit": "kgoe/person"},
    "renewFinalPct": {"id": "EG.FEC.RNEW.ZS", "nameEn": "Renewable energy (% of total final energy)", "nameZh": "可再生能源占终端能源比重", "unit": "%"},
    "elecFossilPct": {"id": "EG.ELC.FOSL.ZS", "nameEn": "Electricity from oil/gas/coal (%)", "nameZh": "化石能源发电占比", "unit": "%"},
    "elecNuclearPct": {"id": "EG.ELC.NUCL.ZS", "nameEn": "Electricity from nuclear (%)", "nameZh": "核能发电占比", "unit": "%"},
    "elecHydroPct": {"id": "EG.ELC.HYRO.ZS", "nameEn": "Electricity from hydroelectric (%)", "nameZh": "水力发电占比", "unit": "%"},
    "elecRenewExHydroPct": {"id": "EG.ELC.RNWX.ZS", "nameEn": "Electricity from renewables ex. hydro (%)", "nameZh": "风光等非水可再生能源发电占比", "unit": "%"},
    "co2Mt": {"id": "EN.GHG.CO2.MT.CE.AR5", "nameEn": "CO2 emissions excl. LULUCF (Mt CO2e)", "nameZh": "二氧化碳排放量 (不含LULUCF)", "unit": "Mt CO2e"},
    "landAreaKm2": {"id": "AG.LND.TOTL.K2", "nameEn": "Land area (sq. km)", "nameZh": "国土面积", "unit": "km2"},
}

LONG_HISTORY_KEYS = {"pop", "fertility", "lifeExp", "urbanPct", "gdpNominal", "gdpReal", "gdpPerCapita", "gdpGrowth", "co2Mt"}


def fetch_json(url: str, retries: int = 2):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "GENESIS-DataPipeline/1.0"})
            with urllib.request.urlopen(req, timeout=25) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(1.0)


def fetch_all_pages(base_url: str):
    all_rows = []
    page = 1
    while True:
        sep = "&" if "?" in base_url else "?"
        url = f"{base_url}{sep}page={page}"
        data = fetch_json(url)
        if not isinstance(data, list) or len(data) < 2 or not data[1]:
            break
        meta, rows = data[0], data[1]
        all_rows.extend(rows)
        total_pages = int(meta.get("pages", 1))
        if page >= total_pages:
            break
        page += 1
    return all_rows


def load_iso_numeric_map():
    url = "https://raw.githubusercontent.com/lukes/ISO-3166-Countries-with-Regional-Codes/master/all/all.json"
    try:
        rows = fetch_json(url)
        mapping = {}
        for r in rows:
            a3 = r.get("alpha-3")
            num = r.get("country-code")
            if a3 and num:
                mapping[a3] = str(num).zfill(3)
        mapping.setdefault("XKX", "-99")
        mapping.setdefault("TWN", "158")
        return mapping
    except Exception:
        return {}


def fetch_chunk(key: str, ind_id: str, date_range: str):
    try:
        rows = fetch_all_pages(
            f"https://api.worldbank.org/v2/country/all/indicator/{ind_id}?format=json&date={date_range}&per_page=6000"
        )
        return key, date_range, rows
    except Exception as e:
        print(f"  Warn {key} {date_range}: {e}", file=sys.stderr, flush=True)
        return key, date_range, []


def main():
    print("Fetching country metadata (EN & ZH) from World Bank...", flush=True)
    en_countries = fetch_all_pages("https://api.worldbank.org/v2/country?format=json&per_page=350")
    zh_countries = fetch_all_pages("https://api.worldbank.org/v2/zh/country?format=json&per_page=350")
    zh_by_iso3 = {c["id"]: c for c in zh_countries if c.get("id")}
    iso_numeric_map = load_iso_numeric_map()

    countries = {}
    for c in en_countries:
        iso3 = c.get("id")
        region = c.get("region", {})
        if not iso3 or region.get("id") == "NA" or region.get("value") == "Aggregates":
            continue
        zh_c = zh_by_iso3.get(iso3, {})
        lat = float(c["latitude"]) if c.get("latitude") else None
        lng = float(c["longitude"]) if c.get("longitude") else None
        if lat is None or lng is None:
            continue
        countries[iso3] = {
            "iso3": iso3,
            "iso2": c.get("iso2Code", ""),
            "isoNumeric": iso_numeric_map.get(iso3, ""),
            "nameEn": c.get("name", iso3),
            "nameZh": zh_c.get("name") or c.get("name", iso3),
            "capitalEn": c.get("capitalCity") or "",
            "capitalZh": zh_c.get("capitalCity") or c.get("capitalCity") or "",
            "regionId": region.get("id", ""),
            "regionEn": region.get("value", ""),
            "regionZh": zh_c.get("region", {}).get("value") or region.get("value", ""),
            "incomeLevelEn": c.get("incomeLevel", {}).get("value", ""),
            "incomeLevelZh": zh_c.get("incomeLevel", {}).get("value") or c.get("incomeLevel", {}).get("value", ""),
            "lat": round(lat, 4),
            "lng": round(lng, 4),
            "latest": {},
            "latestYears": {},
        }

    tasks = []
    for key, info in INDICATORS.items():
        ind_id = info["id"]
        if key in LONG_HISTORY_KEYS:
            for dr in ("1960:1979", "1980:1999", "2000:2014", "2015:2024"):
                tasks.append((key, ind_id, dr))
        else:
            tasks.append((key, ind_id, "2012:2024"))

    world_history = {}
    country_history = {iso3: {} for iso3 in countries}

    print(f"Loaded {len(countries)} countries/territories. Fetching {len(tasks)} indicator chunks...", flush=True)
    completed = 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(fetch_chunk, k, ind_id, dr) for k, ind_id, dr in tasks]
        for fut in as_completed(futures):
            key, dr, rows = fut.result()
            completed += 1
            if completed % 10 == 0 or completed == len(tasks):
                print(f"  Progress: {completed}/{len(tasks)} chunks done (latest: {key} {dr}, {len(rows)} rows)", flush=True)
            for row in rows:
                iso3 = row.get("countryiso3code")
                val = row.get("value")
                yr_str = row.get("date")
                if val is None or not yr_str:
                    continue
                yr = int(yr_str)
                if key in ("pop", "gdpNominal", "gdpReal", "gdpPpp", "landAreaKm2"):
                    val_num = round(float(val), 2)
                else:
                    val_num = round(float(val), 4)

                if iso3 == "WLD":
                    world_history.setdefault(key, {})[yr] = val_num
                elif iso3 in countries:
                    country_history[iso3].setdefault(key, {})[yr] = val_num
                    prev_yr = countries[iso3]["latestYears"].get(key, -1)
                    if yr > prev_yr:
                        countries[iso3]["latestYears"][key] = yr
                        countries[iso3]["latest"][key] = val_num

    anchor_years = {1960, 1970, 1980, 1990, 2000, 2005, 2010, 2015, 2018, 2019, 2020, 2021, 2022, 2023, 2024}
    core_anchors = {}
    for iso3, ind_map in country_history.items():
        c_anc = {}
        for k, yr_map in ind_map.items():
            sub = {str(y): v for y, v in sorted(yr_map.items()) if y in anchor_years}
            if sub:
                c_anc[k] = sub
        if c_anc:
            core_anchors[iso3] = c_anc

    os.makedirs(os.path.dirname(OUT_CORE), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_HISTORY), exist_ok=True)

    retrieved_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    provenance = {
        "institution": "World Bank Open Data (World Development Indicators)",
        "url": "https://data.worldbank.org/",
        "apiUrl": "https://api.worldbank.org/v2",
        "license": "CC BY 4.0 (https://datacatalog.worldbank.org/public-licenses#cc-by)",
        "retrievedAt": retrieved_at,
        "yearRange": "1960-2024",
        "missingValuePolicy": "Preserved as null / missing; never coerced to zero. UI displays '暂无可靠数据' / 'No reliable data'.",
        "indicators": INDICATORS,
    }

    core_payload = {
        "provenance": provenance,
        "worldHistory": {k: {str(y): v for y, v in sorted(ym.items())} for k, ym in world_history.items()},
        "countries": list(countries.values()),
        "anchors": core_anchors,
    }

    full_history_payload = {
        "provenance": provenance,
        "worldHistory": core_payload["worldHistory"],
        "series": {
            iso3: {k: {str(y): v for y, v in sorted(ym.items())} for k, ym in ind_map.items()}
            for iso3, ind_map in country_history.items()
        },
    }

    with open(OUT_CORE, "w", encoding="utf-8") as f:
        json.dump(core_payload, f, ensure_ascii=False, separators=(",", ":"))
    with open(OUT_HISTORY, "w", encoding="utf-8") as f:
        json.dump(full_history_payload, f, ensure_ascii=False, separators=(",", ":"))

    core_kb = os.path.getsize(OUT_CORE) / 1024
    hist_kb = os.path.getsize(OUT_HISTORY) / 1024
    print(f"Done! Wrote {len(countries)} countries.", flush=True)
    print(f"  Core JSON: {OUT_CORE} ({core_kb:.1f} KB)", flush=True)
    print(f"  Full History JSON: {OUT_HISTORY} ({hist_kb:.1f} KB)", flush=True)


if __name__ == "__main__":
    main()
