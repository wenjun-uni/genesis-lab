import { feature, mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { CountryRecord } from '../../types/genesis';
import { COUNTRIES, COUNTRY_BY_ISO3, COUNTRY_BY_NUMERIC } from '../../services/dataService';

export interface GeoCountryFeature {
  numericId: string;
  iso3: string | null;
  atlasName: string;
  rings: number[][][]; // Array of polygon outer/inner rings [ [lng, lat], ... ]
  polygons: number[][][][]; // MultiPolygon coordinates
}

const ATLAS_NAME_TO_ISO3_FALLBACK: Record<string, string> = {
  'Kosovo': 'XKX',
  'Taiwan': 'TWN',
  'Somaliland': 'SOM',
  'N. Cyprus': 'CYP',
  'W. Sahara': 'MAR',
  'United States of America': 'USA',
  'Dem. Rep. Congo': 'COD',
  'Dominican Rep.': 'DOM',
  'Central African Rep.': 'CAF',
  'Eq. Guinea': 'GNQ',
  'eSwatini': 'SWZ',
  'S. Sudan': 'SSD',
  'Bosnia and Herz.': 'BIH',
  'Macedonia': 'MKD',
  'North Macedonia': 'MKD',
  'Solomon Is.': 'SLB',
  'Falkland Is.': 'FLK',
  'Fr. S. Antarctic Lands': 'ATF',
  'Czechia': 'CZE',
  'South Korea': 'KOR',
  'North Korea': 'PRK',
  'Russia': 'RUS',
  'Vietnam': 'VNM',
  'Laos': 'LAO',
  'Syria': 'SYR',
  'Iran': 'IRN',
  'Venezuela': 'VEN',
  'Bolivia': 'BOL',
  'Tanzania': 'TZA',
  'Moldova': 'MDA',
  'Brunei': 'BRN',
  'Turkey': 'TUR',
  'Türkiye': 'TUR',
};

const topology = worldAtlas as unknown as Topology<{
  countries: GeometryCollection<{ name: string }>;
  land: GeometryCollection;
}>;

const countriesGeo = feature(topology, topology.objects.countries);
export const borderMeshGeo = mesh(topology, topology.objects.countries, (a, b) => a !== b);
export const coastMeshGeo = mesh(topology, topology.objects.countries, (a, b) => a === b);

function resolveIso3(numericId: string, atlasName: string): string | null {
  const padded = numericId ? numericId.padStart(3, '0') : '';
  if (padded && COUNTRY_BY_NUMERIC[padded]) {
    return COUNTRY_BY_NUMERIC[padded].iso3;
  }
  if (ATLAS_NAME_TO_ISO3_FALLBACK[atlasName] && COUNTRY_BY_ISO3[ATLAS_NAME_TO_ISO3_FALLBACK[atlasName]]) {
    return ATLAS_NAME_TO_ISO3_FALLBACK[atlasName];
  }
  const lower = atlasName.toLowerCase();
  const match = COUNTRIES.find((c) => c.nameEn.toLowerCase() === lower);
  return match ? match.iso3 : null;
}

export const GEO_COUNTRY_FEATURES: GeoCountryFeature[] = countriesGeo.features.map((f) => {
  const numericId = f.id !== undefined ? String(f.id) : '';
  const atlasName = f.properties?.name ?? '';
  const iso3 = resolveIso3(numericId, atlasName);
  const geom = f.geometry;
  let polygons: number[][][][] = [];
  if (geom.type === 'Polygon') {
    polygons = [geom.coordinates as number[][][]];
  } else if (geom.type === 'MultiPolygon') {
    polygons = geom.coordinates as number[][][][];
  }
  const rings = polygons.flat();
  return { numericId, iso3, atlasName, rings, polygons };
});

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    // Skip antimeridian wrap edges to prevent false horizontal crossings
    if (Math.abs(xi - xj) > 180) continue;
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lng: number, lat: number, poly: number[][][]): boolean {
  if (poly.length === 0 || !pointInRing(lng, lat, poly[0])) return false;
  for (let h = 1; h < poly.length; h++) {
    if (pointInRing(lng, lat, poly[h])) return false;
  }
  return true;
}

/**
 * Exact Natural Earth polygon hit-testing (no bounding-box approximations).
 */
export function findCountryAtLatLng(lat: number, lng: number): { iso3: string | null; atlasName: string } | null {
  for (const feat of GEO_COUNTRY_FEATURES) {
    for (const poly of feat.polygons) {
      if (pointInPolygon(lng, lat, poly)) {
        return { iso3: feat.iso3, atlasName: feat.atlasName };
      }
    }
  }
  return null;
}

/**
 * Matches Three.js SphereGeometry UV-to-XYZ mapping exactly.
 */
export function latLngToVector3Tuple(lat: number, lng: number, radius: number): [number, number, number] {
  const phi = ((lng + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  const x = -radius * Math.cos(phi) * Math.sin(theta);
  const y = radius * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

export function vector3ToLatLng(x: number, y: number, z: number): { lat: number; lng: number } {
  const r = Math.sqrt(x * x + y * y + z * z) || 1;
  const theta = Math.acos(Math.max(-1, Math.min(1, y / r)));
  const lat = 90 - (theta * 180) / Math.PI;
  let phi = Math.atan2(z, -x);
  if (phi < 0) phi += Math.PI * 2;
  const lng = (phi / (Math.PI * 2)) * 360 - 180;
  return { lat, lng };
}

export function interpolatePaletteColor(palette: string[], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (palette.length === 0) return '#38bdf8';
  if (palette.length === 1) return palette[0];
  const scaled = clamped * (palette.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const c1 = palette[idx];
  const c2 = palette[Math.min(palette.length - 1, idx + 1)];
  const r1 = parseInt(c1.slice(1, 3), 16);
  const g1 = parseInt(c1.slice(3, 5), 16);
  const b1 = parseInt(c1.slice(5, 7), 16);
  const r2 = parseInt(c2.slice(1, 3), 16);
  const g2 = parseInt(c2.slice(3, 5), 16);
  const b2 = parseInt(c2.slice(5, 7), 16);
  const r = Math.round(r1 + (r2 - r1) * frac);
  const g = Math.round(g1 + (g2 - g1) * frac);
  const b = Math.round(b1 + (b2 - b1) * frac);
  return `rgb(${r}, ${g}, ${b})`;
}

export function getCountryDisplayName(c: CountryRecord, lang: 'zh' | 'en'): string {
  return lang === 'zh' ? c.nameZh : c.nameEn;
}
