import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  GlobalSimulationState,
  GlobeLayerId,
  Language,
  MapDimension,
  RenderQuality,
  ThemeMode,
} from '../../types/genesis';
import { COUNTRIES, COUNTRY_BY_ISO3, getLatestAvailableValue } from '../../services/dataService';
import { GLOBE_LAYERS, UI_TEXT, formatCurrency, formatNumber } from '../../i18n/translations';
import {
  GEO_COUNTRY_FEATURES,
  borderMeshGeo,
  findCountryAtLatLng,
  interpolatePaletteColor,
  latLngToVector3Tuple,
  vector3ToLatLng,
} from './geoUtils';

interface EarthEngineProps {
  yearState: GlobalSimulationState;
  activeLayer: GlobeLayerId;
  layerOpacity: number;
  selectedIso3: string | null;
  mapDimension: MapDimension;
  autoRotate: boolean;
  renderQuality: RenderQuality;
  reducedMotion: boolean;
  cameraTarget: { lat: number; lng: number; nonce: number } | null;
  language: Language;
  theme: ThemeMode;
  onSelectCountry: (iso3: string | null) => void;
  onFallbackTo2D?: () => void;
}

function getCountryLayerMetric(
  iso3: string,
  layer: GlobeLayerId,
  yearState: GlobalSimulationState
): number | null {
  const sim = yearState.countries[iso3];
  const meta = COUNTRY_BY_ISO3[iso3];
  if (!sim || !meta) return null;

  // For historical years (< 2025), prefer verified historical data or preserve missing
  const isHistorical = yearState.year < 2025;
  switch (layer) {
    case 'natural':
    case 'borders':
      return null;
    case 'population_density': {
      const area = meta.latest.landAreaKm2;
      if (!area || area <= 0 || sim.population <= 0) return null;
      return sim.population / area;
    }
    case 'gdp_total':
      return sim.gdpRealUsd > 0 ? sim.gdpRealUsd / 1e8 : null; // 100M USD
    case 'gdp_per_capita':
      return sim.gdpPerCapitaUsd > 0 ? sim.gdpPerCapitaUsd : null;
    case 'urbanization':
      return sim.urbanizationPct > 0 ? sim.urbanizationPct : null;
    case 'energy_consumption':
      if (isHistorical) {
        const obs = getLatestAvailableValue(meta, 'energyPerCap').value;
        return obs;
      }
      return sim.population > 0 ? (sim.energyDemandTWh * 1e9) / (sim.population * 11.63) : null;
    case 'renewable_share':
      return 100 - sim.energyMix.fossilPct;
    case 'co2_emissions':
      return sim.co2Mt > 0 ? sim.co2Mt : null;
    case 'climate_risk':
      return sim.climateRiskIndex;
    case 'water_stress':
      return sim.waterStressIndex;
    case 'tech_rd':
      return isHistorical ? getLatestAvailableValue(meta, 'rdPctGdp').value : (sim.aiAdoptionPct / 100) * 4.2;
    case 'ai_index':
      return sim.aiAdoptionPct;
    case 'trade_openness':
      return sim.gdpRealUsd > 0 ? (sim.tradeVolumeUsd / sim.gdpRealUsd) * 100 : null;
    case 'migration_pressure':
      return sim.netMigration / 1000;
    case 'education':
      return sim.educationIndex;
    case 'healthcare':
      return sim.lifeExpectancy;
    case 'infrastructure':
      return isHistorical ? getLatestAvailableValue(meta, 'internetPct').value : Math.min(99, 30 + sim.aiAdoptionPct * 0.72);
  }
}

function resolveTextureDimensions(quality: RenderQuality): { width: number; height: number; segments: number; stars: number } {
  let effective = quality;
  if (quality === 'auto') {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const smallScreen = typeof window !== 'undefined' && window.innerWidth < 768;
    if (smallScreen) effective = 'standard';
    else if (dpr >= 1.5 && cores >= 8) effective = 'high';
    else effective = 'standard';
  }
  switch (effective) {
    case 'ultra':
      return { width: 4096, height: 2048, segments: 96, stars: 3200 };
    case 'high':
      return { width: 2048, height: 1024, segments: 72, stars: 2200 };
    case 'standard':
      return { width: 1024, height: 512, segments: 56, stars: 1400 };
    case 'low':
    default:
      return { width: 512, height: 256, segments: 40, stars: 700 };
  }
}

function drawGeoRing(ctx: CanvasRenderingContext2D, ring: number[][], w: number, h: number): void {
  if (ring.length < 2) return;
  const projectX = (lng: number) => ((lng + 180) / 360) * w;
  const projectY = (lat: number) => ((90 - lat) / 180) * h;

  ctx.moveTo(projectX(ring[0][0]), projectY(ring[0][1]));
  for (let i = 1; i < ring.length; i++) {
    const prevLng = ring[i - 1][0];
    const currLng = ring[i][0];
    const x = projectX(currLng);
    const y = projectY(ring[i][1]);
    if (Math.abs(currLng - prevLng) > 180) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
}

function buildEarthTextureCanvas(
  width: number,
  height: number,
  activeLayer: GlobeLayerId,
  layerOpacity: number,
  selectedIso3: string | null,
  yearState: GlobalSimulationState
): { dayCanvas: HTMLCanvasElement; nightCanvas: HTMLCanvasElement; specCanvas: HTMLCanvasElement } {
  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = width;
  dayCanvas.height = height;
  const ctx = dayCanvas.getContext('2d');

  const specCanvas = document.createElement('canvas');
  specCanvas.width = width;
  specCanvas.height = height;
  const sctx = specCanvas.getContext('2d');

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = width;
  nightCanvas.height = height;
  const nctx = nightCanvas.getContext('2d');

  if (!ctx || !sctx || !nctx) {
    return { dayCanvas, nightCanvas, specCanvas };
  }

  // Deep ocean bathymetric gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#091b30');
  oceanGrad.addColorStop(0.18, '#0b2545');
  oceanGrad.addColorStop(0.5, '#071b34');
  oceanGrad.addColorStop(0.82, '#0b2545');
  oceanGrad.addColorStop(1, '#091b30');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Specular mask: ocean = bright white (reflective), land = dark (matte)
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, width, height);

  // Subtle coordinate graticule on ocean
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = Math.max(0.5, width / 2048);
  for (let lng = -150; lng <= 150; lng += 30) {
    const x = ((lng + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const layerSpec = GLOBE_LAYERS.find((l) => l.id === activeLayer) ?? GLOBE_LAYERS[0];
  const isDataOverlay = activeLayer !== 'natural' && activeLayer !== 'borders';

  // Render Natural Earth polygons with latitudinal biome shading + data layer overlay
  for (const feat of GEO_COUNTRY_FEATURES) {
    const isSelected = selectedIso3 !== null && feat.iso3 === selectedIso3;
    const metricVal = isDataOverlay && feat.iso3 ? getCountryLayerMetric(feat.iso3, activeLayer, yearState) : null;

    // Base biome color by centroid latitude proxy
    let avgLat = 0;
    let ptsCount = 0;
    if (feat.rings[0]) {
      for (let i = 0; i < feat.rings[0].length; i += 4) {
        avgLat += Math.abs(feat.rings[0][i][1]);
        ptsCount++;
      }
    }
    const meanAbsLat = ptsCount > 0 ? avgLat / ptsCount : 30;
    let baseFill = '#1e352f';
    if (meanAbsLat > 66) baseFill = '#cbd5e1'; // Polar ice/tundra
    else if (meanAbsLat > 48) baseFill = '#243d34'; // Boreal
    else if (meanAbsLat > 20 && meanAbsLat < 34) baseFill = '#4b4534'; // Arid subtropical belt
    else baseFill = '#1e3a2e'; // Temperate / tropical

    let fillColor = baseFill;
    if (isDataOverlay) {
      if (metricVal !== null && Number.isFinite(metricVal)) {
        const [dMin, dMax] = layerSpec.domain;
        const norm = (metricVal - dMin) / Math.max(1e-6, dMax - dMin);
        const dataColor = interpolatePaletteColor(layerSpec.palette, norm);
        fillColor = dataColor;
      } else {
        fillColor = '#1e293b'; // Explicit muted slate for missing data
      }
    }

    ctx.beginPath();
    sctx.beginPath();
    for (const poly of feat.polygons) {
      for (const ring of poly) {
        drawGeoRing(ctx, ring, width, height);
        drawGeoRing(sctx, ring, width, height);
      }
    }

    ctx.save();
    if (isDataOverlay) {
      ctx.fillStyle = baseFill;
      ctx.fill('evenodd');
      ctx.globalAlpha = layerOpacity;
      ctx.fillStyle = fillColor;
      ctx.fill('evenodd');
    } else {
      ctx.fillStyle = baseFill;
      ctx.fill('evenodd');
    }
    if (isSelected) {
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = '#38bdf8';
      ctx.fill('evenodd');
    }
    ctx.restore();

    sctx.fillStyle = '#181818';
    sctx.fill('evenodd');

    if (isSelected) {
      ctx.save();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = Math.max(1.8, width / 750);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw crisp sovereign borders from TopoJSON mesh
  ctx.save();
  ctx.strokeStyle = activeLayer === 'borders' ? 'rgba(125, 211, 252, 0.72)' : 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = activeLayer === 'borders' ? Math.max(1.1, width / 1200) : Math.max(0.6, width / 1800);
  ctx.beginPath();
  for (const line of borderMeshGeo.coordinates) {
    drawGeoRing(ctx, line, width, height);
  }
  ctx.stroke();
  ctx.restore();

  // Night city-lights canvas derived from actual country capitals & urban/GDP scale
  nctx.fillStyle = '#000000';
  nctx.fillRect(0, 0, width, height);

  for (const c of COUNTRIES) {
    const sim = yearState.countries[c.iso3];
    const pop = sim?.population ?? c.latest.pop ?? 0;
    const urb = sim?.urbanizationPct ?? c.latest.urbanPct ?? 50;
    const gdp = sim?.gdpRealUsd ?? c.latest.gdpReal ?? 0;
    if (pop <= 0) continue;

    const intensity = Math.min(1, 0.25 + (Math.log10(Math.max(1e5, gdp + 1e6)) - 6) * 0.12) * (0.4 + (urb / 100) * 0.6);
    const cx = ((c.lng + 180) / 360) * width;
    const cy = ((90 - c.lat) / 180) * height;
    const radius = Math.max(2, (width / 512) * (1.6 + Math.min(4.5, Math.log10(Math.max(1e5, pop)) - 4.5)));

    const grad = nctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 2.2);
    grad.addColorStop(0, `rgba(255, 224, 150, ${Math.min(0.95, intensity).toFixed(2)})`);
    grad.addColorStop(0.4, `rgba(251, 191, 36, ${(intensity * 0.45).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    nctx.fillStyle = grad;
    nctx.beginPath();
    nctx.arc(cx, cy, radius * 2.2, 0, Math.PI * 2);
    nctx.fill();
  }

  return { dayCanvas, nightCanvas, specCanvas };
}

function buildCloudCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.clearRect(0, 0, width, height);

  // Subtle deterministic synoptic cloud bands (clearly translucent atmospheric overlay)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const count = Math.floor(width * 0.16);
  for (let i = 0; i < count; i++) {
    const x = rand() * width;
    // Concentrate clouds around ITCZ & mid-latitude storm tracks
    const bandChoice = rand();
    const lat = bandChoice < 0.35 ? (rand() - 0.5) * 24 : (rand() > 0.5 ? 1 : -1) * (35 + rand() * 30);
    const y = ((90 - lat) / 180) * height;
    const rx = (18 + rand() * 55) * (width / 1024);
    const ry = rx * (0.22 + rand() * 0.25);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rx);
    grad.addColorStop(0, `rgba(226, 232, 240, ${(0.06 + rand() * 0.12).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return canvas;
}

export const EarthEngine: React.FC<EarthEngineProps> = ({
  yearState,
  activeLayer,
  layerOpacity,
  selectedIso3,
  mapDimension,
  autoRotate,
  renderQuality,
  reducedMotion,
  cameraTarget,
  language,
  theme,
  onSelectCountry,
  onFallbackTo2D,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const canvas2DRef = useRef<HTMLCanvasElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    lat: number;
    lng: number;
    iso3: string | null;
    atlasName: string;
    metricValue: number | null;
  } | null>(null);

  // Refs for Three.js objects so texture updates don't destroy WebGL context
  const threeStateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    earthMesh: THREE.Mesh;
    cloudMesh: THREE.Mesh;
    earthMat: THREE.ShaderMaterial;
    dayTex: THREE.CanvasTexture | null;
    nightTex: THREE.CanvasTexture | null;
    specTex: THREE.CanvasTexture | null;
    targetQuat: THREE.Quaternion | null;
    spherical: { theta: number; phi: number; radius: number };
    targetSpherical: { theta: number; phi: number; radius: number };
    isDragging: boolean;
    pointerDownPos: { x: number; y: number };
  } | null>(null);

  const dims = useMemo(() => resolveTextureDimensions(renderQuality), [renderQuality]);
  const layerSpec = useMemo(
    () => GLOBE_LAYERS.find((l) => l.id === activeLayer) ?? GLOBE_LAYERS[0],
    [activeLayer]
  );

  // Keep latest props in refs for event handlers
  const propsRef = useRef({ yearState, activeLayer, autoRotate, reducedMotion, onSelectCountry });
  propsRef.current = { yearState, activeLayer, autoRotate, reducedMotion, onSelectCountry };

  // Initialize Three.js WebGL scene
  useEffect(() => {
    if (mapDimension !== '3d' || webglUnavailable) return;
    const container = mountRef.current;
    if (!container) return;

    // Detect WebGL capability safely
    let testCtx: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      const c = document.createElement('canvas');
      testCtx = c.getContext('webgl2') || c.getContext('webgl');
    } catch {
      testCtx = null;
    }
    if (!testCtx) {
      setWebglUnavailable(true);
      onFallbackTo2D?.();
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 560;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebglUnavailable(true);
      onFallbackTo2D?.();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderQuality === 'low' ? 1 : 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);

    // Initial orbital position facing East Asia / Eurasia (~105°E, 28°N)
    const spherical = { theta: 1.85, phi: 1.15, radius: 3.15 };
    const targetSpherical = { ...spherical };

    const updateCamPos = (sph: { theta: number; phi: number; radius: number }) => {
      camera.position.set(
        sph.radius * Math.sin(sph.phi) * Math.sin(sph.theta),
        sph.radius * Math.cos(sph.phi),
        sph.radius * Math.sin(sph.phi) * Math.cos(sph.theta)
      );
      camera.lookAt(0, 0, 0);
    };
    updateCamPos(spherical);

    // Starfield with subtle Milky Way band & realistic star colors
    const starGeo = new THREE.BufferGeometry();
    const starCount = dims.stars;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      // Bias slightly toward galactic plane
      const phi = Math.acos(2 * v - 1);
      const r = 32 + Math.random() * 24;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      if (tint < 0.25) {
        starCol[i * 3] = 0.72; starCol[i * 3 + 1] = 0.84; starCol[i * 3 + 2] = 1.0;
      } else if (tint < 0.75) {
        starCol[i * 3] = 0.96; starCol[i * 3 + 1] = 0.97; starCol[i * 3 + 2] = 1.0;
      } else {
        starCol[i * 3] = 1.0; starCol[i * 3 + 1] = 0.88; starCol[i * 3 + 2] = 0.72;
      }
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: theme === 'dark' ? 0.85 : 0.2,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Sun direction vector
    const sunDir = new THREE.Vector3(0.75, 0.28, 0.6).normalize();

    const earthGeo = new THREE.SphereGeometry(1, dims.segments, dims.segments);
    const earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uDayTex: { value: null },
        uNightTex: { value: null },
        uSpecTex: { value: null },
        uSunDir: { value: sunDir },
        uDataMode: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vec4 mvPos = viewMatrix * worldPos;
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uDayTex;
        uniform sampler2D uNightTex;
        uniform sampler2D uSpecTex;
        uniform vec3 uSunDir;
        uniform float uDataMode;
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vViewPos;
        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(vViewPos);
          float ndotl = dot(N, L);
          float dayFactor = smoothstep(-0.18, 0.22, ndotl);
          vec3 dayColor = texture2D(uDayTex, vUv).rgb;
          vec3 nightLights = texture2D(uNightTex, vUv).rgb;
          float oceanMask = texture2D(uSpecTex, vUv).r;

          // Specular solar glint on ocean
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * oceanMask * max(ndotl, 0.0) * 0.38;

          // Fresnel atmospheric scatter tint at limb
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          vec3 scatterTint = vec3(0.22, 0.62, 0.98) * fresnel * (0.28 + 0.45 * dayFactor);

          // In data-overlay mode, keep night side legible for scientific comparison
          float nightAmbient = mix(0.14, 0.52, uDataMode);
          vec3 litColor = dayColor * (nightAmbient + (1.0 - nightAmbient) * dayFactor) + vec3(spec);
          vec3 finalColor = litColor + nightLights * (1.0 - dayFactor) * (1.0 - 0.55 * uDataMode) + scatterTint;
          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
    });

    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    scene.add(earthMesh);

    // Dynamic translucent cloud shell
    const cloudCanvas = buildCloudCanvas(Math.min(1024, dims.width), Math.min(512, dims.height));
    const cloudTex = new THREE.CanvasTexture(cloudCanvas);
    const cloudGeo = new THREE.SphereGeometry(1.012, Math.max(32, dims.segments - 16), Math.max(32, dims.segments - 16));
    const cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: activeLayer === 'natural' ? 0.55 : 0.18,
      depthWrite: false,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    scene.add(cloudMesh);

    // Physically-inspired Rayleigh Atmospheric Rim Glow
    const atmosGeo = new THREE.SphereGeometry(1.062, dims.segments, dims.segments);
    const atmosMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunDir },
      },
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(0.66 - dot(vNormalWorld, vViewDir), 3.4);
          float sunSide = smoothstep(-0.35, 0.75, dot(vNormalWorld, normalize(uSunDir)));
          vec3 glow = vec3(0.22, 0.66, 1.0) * rim * (0.45 + 0.75 * sunSide);
          gl_FragColor = vec4(glow, clamp(rim * 0.85, 0.0, 0.72));
        }
      `,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    scene.add(atmosMesh);

    threeStateRef.current = {
      renderer,
      scene,
      camera,
      earthMesh,
      cloudMesh,
      earthMat,
      dayTex: null,
      nightTex: null,
      specTex: null,
      targetQuat: null,
      spherical,
      targetSpherical,
      isDragging: false,
      pointerDownPos: { x: 0, y: 0 },
    };

    const raycaster = new THREE.Raycaster();
    const dom = renderer.domElement;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
      onFallbackTo2D?.();
    };
    dom.addEventListener('webglcontextlost', handleContextLost);

    const onPointerDown = (e: PointerEvent) => {
      const st = threeStateRef.current;
      if (!st) return;
      st.isDragging = true;
      st.pointerDownPos = { x: e.clientX, y: e.clientY };
      dom.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = threeStateRef.current;
      if (!st) return;
      if (st.isDragging) {
        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        const sens = 0.0045 * (st.targetSpherical.radius / 3.0);
        st.targetSpherical.theta -= dx * sens;
        st.targetSpherical.phi = Math.max(0.22, Math.min(Math.PI - 0.22, st.targetSpherical.phi - dy * sens));
        return;
      }
      // Hover coordinate & country picking
      const rect = dom.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, st.camera);
      const hits = raycaster.intersectObject(st.earthMesh, false);
      if (hits.length > 0) {
        const localPt = st.earthMesh.worldToLocal(hits[0].point.clone());
        const { lat, lng } = vector3ToLatLng(localPt.x, localPt.y, localPt.z);
        const match = findCountryAtLatLng(lat, lng);
        const metricValue =
          match?.iso3 ? getCountryLayerMetric(match.iso3, propsRef.current.activeLayer, propsRef.current.yearState) : null;
        setHoverInfo({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          lat,
          lng,
          iso3: match?.iso3 ?? null,
          atlasName: match?.atlasName ?? '',
          metricValue,
        });
      } else {
        setHoverInfo(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const st = threeStateRef.current;
      if (!st) return;
      st.isDragging = false;
      const dist = Math.hypot(e.clientX - st.pointerDownPos.x, e.clientY - st.pointerDownPos.y);
      if (dist < 5) {
        const rect = dom.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        raycaster.setFromCamera(ndc, st.camera);
        const hits = raycaster.intersectObject(st.earthMesh, false);
        if (hits.length > 0) {
          const localPt = st.earthMesh.worldToLocal(hits[0].point.clone());
          const { lat, lng } = vector3ToLatLng(localPt.x, localPt.y, localPt.z);
          const match = findCountryAtLatLng(lat, lng);
          if (match?.iso3) {
            propsRef.current.onSelectCountry(match.iso3);
          }
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = threeStateRef.current;
      if (!st) return;
      st.targetSpherical.radius = Math.max(1.45, Math.min(5.6, st.targetSpherical.radius + e.deltaY * 0.0018));
    };

    const onDblClick = (e: MouseEvent) => {
      const st = threeStateRef.current;
      if (!st) return;
      const rect = dom.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, st.camera);
      const hits = raycaster.intersectObject(st.earthMesh, false);
      if (hits.length > 0) {
        const localPt = st.earthMesh.worldToLocal(hits[0].point.clone());
        const { lat, lng } = vector3ToLatLng(localPt.x, localPt.y, localPt.z);
        const [vx, vy, vz] = latLngToVector3Tuple(lat, lng, 1);
        const targetPhi = Math.acos(Math.max(-1, Math.min(1, vy)));
        const rawTheta = Math.atan2(vx, vz);
        const deltaTheta = ((((rawTheta - st.spherical.theta + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
        st.targetSpherical.phi = Math.max(0.25, Math.min(Math.PI - 0.25, targetPhi));
        st.targetSpherical.theta = st.spherical.theta + deltaTheta;
        st.targetSpherical.radius = Math.max(1.75, st.targetSpherical.radius * 0.76);
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('dblclick', onDblClick);

    const resizeObs = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObs.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const st = threeStateRef.current;
      if (!st) return;

      if (propsRef.current.autoRotate && !propsRef.current.reducedMotion && !st.isDragging) {
        st.targetSpherical.theta += 0.0012;
      }

      const damp = propsRef.current.reducedMotion ? 1.0 : 0.09;
      st.spherical.theta += (st.targetSpherical.theta - st.spherical.theta) * damp;
      st.spherical.phi += (st.targetSpherical.phi - st.spherical.phi) * damp;
      st.spherical.radius += (st.targetSpherical.radius - st.spherical.radius) * damp;
      updateCamPos(st.spherical);

      if (!propsRef.current.reducedMotion) {
        st.cloudMesh.rotation.y += 0.00035;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      dom.removeEventListener('webglcontextlost', handleContextLost);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('dblclick', onDblClick);
      threeStateRef.current?.dayTex?.dispose();
      threeStateRef.current?.nightTex?.dispose();
      threeStateRef.current?.specTex?.dispose();
      cloudTex.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      threeStateRef.current = null;
    };
  }, [mapDimension, webglUnavailable, dims.segments, dims.stars, dims.width, dims.height, renderQuality, theme]);

  // Update Earth data textures smoothly whenever layer, year, opacity, or selected country changes
  useEffect(() => {
    const st = threeStateRef.current;
    if (!st || mapDimension !== '3d' || webglUnavailable) return;

    const { dayCanvas, nightCanvas, specCanvas } = buildEarthTextureCanvas(
      dims.width,
      dims.height,
      activeLayer,
      layerOpacity,
      selectedIso3,
      yearState
    );

    const newDay = new THREE.CanvasTexture(dayCanvas);
    newDay.anisotropy = 4;
    const newNight = new THREE.CanvasTexture(nightCanvas);
    const newSpec = new THREE.CanvasTexture(specCanvas);

    st.dayTex?.dispose();
    st.nightTex?.dispose();
    st.specTex?.dispose();
    st.dayTex = newDay;
    st.nightTex = newNight;
    st.specTex = newSpec;

    st.earthMat.uniforms.uDayTex.value = newDay;
    st.earthMat.uniforms.uNightTex.value = newNight;
    st.earthMat.uniforms.uSpecTex.value = newSpec;
    st.earthMat.uniforms.uDataMode.value = activeLayer === 'natural' ? 0.0 : 1.0;
    st.earthMat.needsUpdate = true;

    (st.cloudMesh.material as THREE.MeshBasicMaterial).opacity = activeLayer === 'natural' ? 0.55 : 0.16;
  }, [activeLayer, layerOpacity, selectedIso3, yearState, dims.width, dims.height, mapDimension, webglUnavailable]);

  // Smooth fly-to when cameraTarget changes (shortest angular path)
  useEffect(() => {
    if (!cameraTarget || !threeStateRef.current) return;
    const st = threeStateRef.current;
    const [vx, vy, vz] = latLngToVector3Tuple(cameraTarget.lat, cameraTarget.lng, 1);
    const phi = Math.max(0.25, Math.min(Math.PI - 0.25, Math.acos(Math.max(-1, Math.min(1, vy)))));
    const rawTheta = Math.atan2(vx, vz);
    const deltaTheta = ((((rawTheta - st.spherical.theta + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    st.targetSpherical.phi = phi;
    st.targetSpherical.theta = st.spherical.theta + deltaTheta;
    st.targetSpherical.radius = Math.min(st.targetSpherical.radius, 2.35);
  }, [cameraTarget]);

  // Render 2D Interactive Equirectangular Vector Map when in 2D mode or WebGL unavailable
  useEffect(() => {
    if (mapDimension !== '2d' && !webglUnavailable) return;
    const canvas = canvas2DRef.current;
    if (!canvas) return;
    const w = canvas.parentElement?.clientWidth || 900;
    const h = canvas.parentElement?.clientHeight || 520;
    canvas.width = w;
    canvas.height = h;
    const { dayCanvas } = buildEarthTextureCanvas(w, h, activeLayer, layerOpacity, selectedIso3, yearState);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(dayCanvas, 0, 0, w, h);
    }
  }, [mapDimension, webglUnavailable, activeLayer, layerOpacity, selectedIso3, yearState]);

  const handle2DClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvas2DRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      const lng = u * 360 - 180;
      const lat = 90 - v * 180;
      const match = findCountryAtLatLng(lat, lng);
      if (match?.iso3) onSelectCountry(match.iso3);
    },
    [onSelectCountry]
  );

  const handle2DMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvas2DRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      const lng = u * 360 - 180;
      const lat = 90 - v * 180;
      const match = findCountryAtLatLng(lat, lng);
      const metricValue = match?.iso3 ? getCountryLayerMetric(match.iso3, activeLayer, yearState) : null;
      setHoverInfo({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        lat,
        lng,
        iso3: match?.iso3 ?? null,
        atlasName: match?.atlasName ?? '',
        metricValue,
      });
    },
    [activeLayer, yearState]
  );

  const handleResetView = useCallback(() => {
    if (threeStateRef.current) {
      threeStateRef.current.targetSpherical = { theta: 1.85, phi: 1.15, radius: 3.15 };
    }
  }, []);

  const t = UI_TEXT[language];
  const hoverCountry = hoverInfo?.iso3 ? COUNTRY_BY_ISO3[hoverInfo.iso3] : null;

  return (
    <div className="earth-stage">
      {mapDimension === '3d' && !webglUnavailable ? (
        <div ref={mountRef} className="earth-canvas-mount" aria-label="GENESIS 3D Digital Earth" />
      ) : (
        <div className="earth-2d-wrap">
          <canvas
            ref={canvas2DRef}
            className="earth-2d-canvas"
            onClick={handle2DClick}
            onMouseMove={handle2DMove}
            onMouseLeave={() => setHoverInfo(null)}
          />
          {webglUnavailable && (
            <div className="webgl-fallback-banner">
              {language === 'zh'
                ? '当前设备或浏览器禁用了WebGL，已自动降级为高兼容性二维矢量地图模式。'
                : 'WebGL unavailable on this device; automatically running in 2D vector map fallback mode.'}
            </div>
          )}
        </div>
      )}

      {/* Hover Telemetry Pill */}
      {hoverInfo && (
        <div
          className="earth-hover-tooltip glass-panel"
          style={{
            left: Math.min(hoverInfo.x + 16, 620),
            top: Math.max(12, hoverInfo.y - 12),
          }}
        >
          <div className="hover-coords">
            {Math.abs(hoverInfo.lat).toFixed(1)}°{hoverInfo.lat >= 0 ? 'N' : 'S'},{' '}
            {Math.abs(hoverInfo.lng).toFixed(1)}°{hoverInfo.lng >= 0 ? 'E' : 'W'}
          </div>
          {hoverCountry ? (
            <div className="hover-country">
              <strong>{language === 'zh' ? hoverCountry.nameZh : hoverCountry.nameEn}</strong>
              <span className="iso-pill">{hoverCountry.iso3}</span>
            </div>
          ) : hoverInfo.atlasName ? (
            <div className="hover-country">{hoverInfo.atlasName}</div>
          ) : (
            <div className="hover-ocean">{language === 'zh' ? '公海 / 国际海域' : 'International Waters'}</div>
          )}
          {activeLayer !== 'natural' && activeLayer !== 'borders' && (
            <div className="hover-metric">
              {language === 'zh' ? layerSpec.zh : layerSpec.en}:{' '}
              <strong>
                {hoverInfo.metricValue === null
                  ? t.noData
                  : activeLayer === 'gdp_total'
                  ? formatCurrency(hoverInfo.metricValue * 1e8, language)
                  : activeLayer === 'gdp_per_capita'
                  ? formatCurrency(hoverInfo.metricValue, language, 0)
                  : `${formatNumber(hoverInfo.metricValue, language, 1)} ${language === 'zh' ? layerSpec.unitZh : layerSpec.unitEn}`}
              </strong>
            </div>
          )}
        </div>
      )}

      {/* Layer Legend & Camera Reset */}
      <div className="earth-legend-bar glass-panel">
        <div className="legend-header">
          <span>{language === 'zh' ? layerSpec.zh : layerSpec.en}</span>
          <button type="button" className="mini-btn" onClick={handleResetView}>
            {t.resetCamera}
          </button>
        </div>
        {activeLayer !== 'natural' && activeLayer !== 'borders' ? (
          <>
            <div
              className="legend-gradient"
              style={{
                background: `linear-gradient(90deg, ${layerSpec.palette.join(', ')})`,
              }}
            />
            <div className="legend-ticks">
              <span>{layerSpec.domain[0]}</span>
              <span>{language === 'zh' ? layerSpec.unitZh : layerSpec.unitEn}</span>
              <span>{layerSpec.domain[1]}</span>
            </div>
            <div className="legend-note">{t.countryResolutionNote}</div>
          </>
        ) : (
          <div className="legend-note">
            {language === 'zh'
              ? '地表轮廓由 Natural Earth 矢量海岸线渲染，城市灯光根据各国首都与城镇化率加权生成。'
              : 'Coastlines & borders from Natural Earth vectors; nightlights weighted by capital coordinates & urbanization.'}
          </div>
        )}
      </div>
    </div>
  );
};
