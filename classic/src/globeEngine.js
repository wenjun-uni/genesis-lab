/* ============================================================================
 * PROJECT GENESIS — Real-Time 3D Digital Earth & Custom GLSL Shader Engine
 * ============================================================================
 * Built on Three.js r128 with procedural real-continent PBR textures, custom
 * day/night Rayleigh terminator shaders, volumetric clouds, glowing city hubs,
 * animated great-circle trade corridors, satellite orbits, ocean/wind particles,
 * cinematic camera transitions, and graceful 2D Canvas fallback.
 * ============================================================================ */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GenesisGlobe = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EARTH_RADIUS = 2.0;

  // Simplified real-world continental outlines [lon, lat] for procedural texture synthesis
  const CONTINENTS = [
    // North America
    [[-168,66],[-162,55],[-140,60],[-125,50],[-124,40],[-117,32],[-105,20],[-88,16],[-83,10],[-78,9],[-82,16],[-88,21],[-97,22],[-96,29],[-82,28],[-80,25],[-81,31],[-75,36],[-70,42],[-60,46],[-55,52],[-64,60],[-78,63],[-85,68],[-95,71],[-120,70],[-140,70],[-160,71]],
    // Greenland
    [[-52,60],[-42,60],[-34,68],[-20,76],[-22,82],[-42,83],[-62,79],[-68,75],[-54,68]],
    // South America
    [[-78,9],[-72,12],[-61,10],[-50,2],[-35,-6],[-38,-14],[-41,-22],[-48,-26],[-54,-34],[-62,-39],[-66,-46],[-68,-54],[-74,-52],[-73,-40],[-71,-30],[-71,-18],[-81,-5],[-79,2]],
    // Europe + UK
    [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[10,58],[5,61],[12,66],[20,70],[30,70],[42,67],[58,68],[60,56],[46,48],[40,44],[29,41],[24,38],[16,40],[12,44],[6,43],[0,39],[-5,36]],
    [[-6,50],[-5,55],[-2,58],[1,53],[1,51]],
    // Africa
    [[-17,15],[-13,28],[-6,35],[10,37],[12,33],[25,32],[33,31],[43,12],[51,11],[41,-2],[40,-14],[35,-24],[28,-33],[18,-34],[14,-22],[12,-10],[9,4],[2,6],[-8,5],[-15,10]],
    // Madagascar
    [[44,-25],[47,-25],[50,-14],[47,-13],[44,-19]],
    // Asia + Middle East + India + SE Asia
    [[35,36],[42,42],[54,44],[60,56],[58,68],[75,72],[105,76],[140,72],[170,66],[162,56],[142,54],[136,44],[128,36],[122,40],[118,35],[122,30],[115,22],[108,20],[109,12],[102,10],[100,15],[97,18],[90,22],[80,10],[77,8],[72,20],[67,25],[58,25],[50,28],[48,22],[56,18],[44,13],[36,28]],
    // Japan
    [[130,31],[136,34],[141,38],[144,44],[141,45],[138,38],[131,34]],
    // Indonesia / Sumatra / Java / Borneo
    [[95,5],[104,-5],[114,-8],[116,-8],[105,-6],[97,2]],
    [[109,-2],[117,-3],[118,5],[112,2]],
    // Australia
    [[114,-22],[122,-17],[132,-12],[142,-11],[146,-19],[153,-28],[150,-37],[140,-38],[132,-32],[122,-34],[115,-34],[113,-26]],
    // New Zealand
    [[167,-46],[172,-43],[178,-37],[174,-36],[172,-41]],
    // Antarctica
    [[-180,-72],[-120,-73],[-60,-65],[0,-70],[60,-68],[120,-67],[180,-71],[180,-90],[-180,-90]]
  ];

  // Major world megacity hubs for realistic night-light clusters [lat, lon, intensity]
  const NIGHT_CITIES = [
    [40.7,-74.0,1.0],[34.0,-118.2,0.9],[41.8,-87.6,0.85],[29.7,-95.3,0.75],[37.7,-122.4,0.75],[43.6,-79.4,0.7],
    [19.4,-99.1,0.85],[25.7,-80.2,0.7],[51.5,-0.1,1.0],[48.8,2.3,0.95],[52.5,13.4,0.9],[45.4,9.2,0.85],
    [40.4,-3.7,0.8],[52.3,4.9,0.85],[55.7,37.6,0.85],[41.0,28.9,0.85],[30.0,31.2,0.95],[24.7,46.7,0.8],
    [25.2,55.3,0.85],[28.6,77.2,1.0],[19.0,72.8,0.95],[13.0,80.2,0.8],[22.5,88.3,0.85],[31.2,121.5,1.0],
    [39.9,116.4,1.0],[22.3,114.2,1.0],[23.1,113.2,0.95],[30.6,104.0,0.8],[35.7,139.7,1.0],[34.7,135.5,0.9],
    [37.5,127.0,0.95],[25.0,121.5,0.85],[13.7,100.5,0.8],[1.3,103.8,0.9],[-6.2,106.8,0.85],[14.6,121.0,0.8],
    [-33.8,151.2,0.8],[-37.8,144.9,0.75],[-23.5,-46.6,0.95],[-22.9,-43.2,0.8],[-34.6,-58.4,0.85],[6.5,3.4,0.85],
    [-26.2,28.0,0.75],[33.5,-7.6,0.65],[36.8,10.1,0.6]
  ];

  function latLonToVec3(lat, lon, radius) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180);
    const x = -radius * Math.sin(phi) * Math.cos(theta);
    const z = radius * Math.sin(phi) * Math.sin(theta);
    const y = radius * Math.cos(phi);
    return new THREE.Vector3(x, y, z);
  }

  // Deterministic 2D value noise for terrain & cloud textures
  function hash2(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function smoothNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves) {
    let v = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
      v += amp * smoothNoise(x * freq, y * freq);
      freq *= 2.02;
      amp *= 0.5;
    }
    return v;
  }

  function buildProceduralTextures() {
    const W = 1024;
    const H = 512;

    // 1. Land mask canvas
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = W;
    maskCanvas.height = H;
    const mctx = maskCanvas.getContext('2d');
    mctx.fillStyle = '#000000';
    mctx.fillRect(0, 0, W, H);
    mctx.fillStyle = '#ffffff';
    mctx.lineJoin = 'round';
    for (let i = 0; i < CONTINENTS.length; i++) {
      const poly = CONTINENTS[i];
      mctx.beginPath();
      for (let j = 0; j < poly.length; j++) {
        const px = ((poly[j][0] + 180) / 360) * W;
        const py = ((90 - poly[j][1]) / 180) * H;
        if (j === 0) mctx.moveTo(px, py);
        else mctx.lineTo(px, py);
      }
      mctx.closePath();
      mctx.fill();
    }
    const maskData = mctx.getImageData(0, 0, W, H).data;

    // 2. Day Albedo + Specular Mask
    const dayCanvas = document.createElement('canvas');
    dayCanvas.width = W;
    dayCanvas.height = H;
    const dctx = dayCanvas.getContext('2d');
    const dayImg = dctx.createImageData(W, H);

    const specCanvas = document.createElement('canvas');
    specCanvas.width = W;
    specCanvas.height = H;
    const sctx = specCanvas.getContext('2d');
    const specImg = sctx.createImageData(W, H);

    // 3. Clouds
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = W;
    cloudCanvas.height = H;
    const cctx = cloudCanvas.getContext('2d');
    const cloudImg = cctx.createImageData(W, H);

    for (let y = 0; y < H; y++) {
      const lat = 90 - (y / H) * 180;
      const absLat = Math.abs(lat);
      for (let x = 0; x < W; x++) {
        const idx = (y * W + x) * 4;
        const lon = (x / W) * 360 - 180;
        const nx = (x / W) * 10;
        const ny = (y / H) * 5;
        const n = fbm(nx, ny, 4);
        const detail = smoothNoise(nx * 6, ny * 6);
        const isLand = maskData[idx] > 128;

        if (isLand) {
          // Biome shading by latitude + noise
          let r, g, b;
          const isDesertBelt = (absLat > 16 && absLat < 33) && ((lon > -16 && lon < 62) || (lon > 115 && lon < 148 && lat < -16) || (lon > -118 && lon < -102 && lat > 20));
          if (absLat > 67 || (lat > 61 && lon > -65 && lon < -20)) {
            // Polar ice / snow
            r = 218 + detail * 28; g = 226 + detail * 24; b = 235 + detail * 20;
          } else if (isDesertBelt) {
            r = 166 + n * 42; g = 142 + n * 34; b = 104 + n * 24;
          } else if (absLat < 15) {
            // Tropical rainforest
            r = 28 + n * 36; g = 74 + n * 48; b = 40 + n * 24;
          } else {
            // Temperate vegetation & mountain relief
            const elev = n * 0.7 + detail * 0.3;
            r = 46 + elev * 78; g = 84 + elev * 56; b = 52 + elev * 38;
          }
          dayImg.data[idx] = r;
          dayImg.data[idx + 1] = g;
          dayImg.data[idx + 2] = b;
          dayImg.data[idx + 3] = 255;

          specImg.data[idx] = 24;
          specImg.data[idx + 1] = 24;
          specImg.data[idx + 2] = 24;
          specImg.data[idx + 3] = 255;
        } else {
          // Ocean bathymetry
          const shelf = fbm(nx * 1.6 + 4.1, ny * 1.6 + 2.3, 3);
          const r = 7 + shelf * 14;
          const g = 26 + shelf * 34;
          const b = 58 + shelf * 56;
          dayImg.data[idx] = r;
          dayImg.data[idx + 1] = g;
          dayImg.data[idx + 2] = b;
          dayImg.data[idx + 3] = 255;

          specImg.data[idx] = 220;
          specImg.data[idx + 1] = 220;
          specImg.data[idx + 2] = 220;
          specImg.data[idx + 3] = 255;
        }

        // Volumetric clouds with swirling latitude bands
        const swirl = Math.sin((y / H) * Math.PI * 5 + n * 3.0) * 0.12;
        const cn = fbm(nx * 1.45 + 12.3 + swirl * 4, ny * 1.85 + 7.7, 4);
        const alpha = Math.max(0, Math.min(255, (cn - 0.50) * 580));
        cloudImg.data[idx] = 236;
        cloudImg.data[idx + 1] = 244;
        cloudImg.data[idx + 2] = 255;
        cloudImg.data[idx + 3] = alpha;
      }
    }

    dctx.putImageData(dayImg, 0, 0);
    sctx.putImageData(specImg, 0, 0);
    cctx.putImageData(cloudImg, 0, 0);

    // Subtle coastline glow on day canvas
    dctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    dctx.lineWidth = 1.2;
    for (let i = 0; i < CONTINENTS.length; i++) {
      const poly = CONTINENTS[i];
      dctx.beginPath();
      for (let j = 0; j < poly.length; j++) {
        const px = ((poly[j][0] + 180) / 360) * W;
        const py = ((90 - poly[j][1]) / 180) * H;
        if (j === 0) dctx.moveTo(px, py);
        else dctx.lineTo(px, py);
      }
      dctx.closePath();
      dctx.stroke();
    }

    // 4. Night Lights Canvas
    const nightCanvas = document.createElement('canvas');
    nightCanvas.width = W;
    nightCanvas.height = H;
    const nctx = nightCanvas.getContext('2d');
    nctx.fillStyle = '#02040a';
    nctx.fillRect(0, 0, W, H);

    for (let i = 0; i < NIGHT_CITIES.length; i++) {
      const c = NIGHT_CITIES[i];
      const cx = ((c[1] + 180) / 360) * W;
      const cy = ((90 - c[0]) / 180) * H;
      const rad = 12 + c[2] * 18;
      const grad = nctx.createRadialGradient(cx, cy, 0.5, cx, cy, rad);
      grad.addColorStop(0, `rgba(255, 224, 150, ${0.95 * c[2]})`);
      grad.addColorStop(0.35, `rgba(255, 168, 66, ${0.55 * c[2]})`);
      grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
      nctx.fillStyle = grad;
      nctx.beginPath();
      nctx.arc(cx, cy, rad, 0, Math.PI * 2);
      nctx.fill();
    }

    return {
      dayTex: new THREE.CanvasTexture(dayCanvas),
      nightTex: new THREE.CanvasTexture(nightCanvas),
      specTex: new THREE.CanvasTexture(specCanvas),
      cloudTex: new THREE.CanvasTexture(cloudCanvas)
    };
  }

  function createGlobeEngine(container, countries, tradeCorridors, callbacks) {
    const cb = callbacks || {};
    const state = {
      disposed: false,
      fallback2D: false,
      selectedCode: null,
      hoveredCode: null,
      lensMode: 'natural', // natural | carbon | gdp | risk | ai
      layers: {
        clouds: true,
        atmosphere: true,
        cityLights: true,
        tradeArcs: true,
        satellites: true,
        particles: true,
        autoRotate: true,
        dayNightCycle: true
      },
      simState: { warmingC: 1.48, urbanizationPct: 58.1, tradeIndex: 64.0, co2Ppm: 426.7 },
      countrySnapshots: {},
      sunAngle: 2.35,
      // Spherical camera orbit target & current (frames Americas/Atlantic/Europe terminator cleanly)
      camTheta: -2.05,
      camPhi: 1.18,
      camDist: 6.75,
      targetTheta: -2.05,
      targetPhi: 1.18,
      targetDist: 6.75,
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragMoved: false
    };

    // Attempt WebGL initialization; gracefully fall back to 2D Canvas if unavailable
    let renderer = null;
    try {
      if (typeof THREE === 'undefined') throw new Error('Three.js not loaded');
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      return create2DFallbackEngine(container, countries, tradeCorridors, cb, state);
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, (container.clientWidth || 800) / (container.clientHeight || 600), 0.1, 120);

    // 1. Starfield Background
    const starCount = 2200;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 28 + Math.random() * 48;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const tint = Math.random();
      starCol[i * 3] = tint > 0.7 ? 0.75 : 1.0;
      starCol[i * 3 + 1] = tint > 0.7 ? 0.88 : (tint < 0.2 ? 0.88 : 1.0);
      starCol[i * 3 + 2] = tint < 0.2 ? 0.72 : 1.0;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 0.85 });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 2. Earth Group (holds globe, clouds, atmosphere, beacons, arcs, satellites, ocean particles)
    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const textures = buildProceduralTextures();

    // Custom GLSL Day/Night + Specular + Twilight + Climate Feedback Shader
    const earthUniforms = {
      uDayTex: { value: textures.dayTex },
      uNightTex: { value: textures.nightTex },
      uSpecTex: { value: textures.specTex },
      uSunDir: { value: new THREE.Vector3(1, 0.25, 0.6).normalize() },
      uNightBoost: { value: 1.15 },
      uWarming: { value: 1.48 },
      uLensMode: { value: 0 }
    };

    const earthMat = new THREE.ShaderMaterial({
      uniforms: earthUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vPosWorld;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vPosWorld = worldPos.xyz;
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uDayTex;
        uniform sampler2D uNightTex;
        uniform sampler2D uSpecTex;
        uniform vec3 uSunDir;
        uniform float uNightBoost;
        uniform float uWarming;
        uniform int uLensMode;
        varying vec2 vUv;
        varying vec3 vNormalWorld;
        varying vec3 vPosWorld;

        void main() {
          vec3 N = normalize(vNormalWorld);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vPosWorld);
          float ndotl = dot(N, L);

          vec3 dayCol = texture2D(uDayTex, vUv).rgb;
          vec3 nightCol = texture2D(uNightTex, vUv).rgb * uNightBoost;
          float specMask = texture2D(uSpecTex, vUv).r;

          // Subtle warming feedback: warmer amber shift on land when warming > 2.2C
          float heatFactor = clamp((uWarming - 1.5) / 3.0, 0.0, 1.0);
          dayCol = mix(dayCol, dayCol * vec3(1.16, 0.94, 0.84), heatFactor * (1.0 - specMask) * 0.45);

          // Data Lens Tint
          if (uLensMode == 1) {
            dayCol = mix(dayCol, vec3(0.95, 0.32, 0.16), (1.0 - specMask) * 0.30);
          } else if (uLensMode == 2) {
            dayCol = mix(dayCol, vec3(0.08, 0.85, 0.65), (1.0 - specMask) * 0.26);
          } else if (uLensMode == 3) {
            dayCol = mix(dayCol, vec3(0.96, 0.25, 0.35), (1.0 - specMask) * (0.20 + heatFactor * 0.35));
          } else if (uLensMode == 4) {
            dayCol = mix(dayCol, vec3(0.65, 0.34, 0.96), (1.0 - specMask) * 0.30);
          }

          // Diffuse + ocean specular
          float diffuse = max(ndotl, 0.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * specMask * diffuse * 0.55;

          // Twilight band around terminator
          float twilight = exp(-pow(ndotl * 5.2, 2.0)) * 0.32;
          vec3 twilightCol = vec3(0.95, 0.42, 0.18) * twilight;

          // Blend day and night smoothly
          float dayMix = smoothstep(-0.14, 0.22, ndotl);
          vec3 sunlit = dayCol * (0.14 + 0.96 * diffuse) + vec3(0.65, 0.82, 1.0) * spec;
          vec3 darkSide = dayCol * 0.095 + nightCol * 1.85;
          vec3 col = mix(darkSide, sunlit, dayMix) + twilightCol;

          // Fresnel atmospheric rim
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
          vec3 rimCol = mix(vec3(0.22, 0.68, 1.0), vec3(0.98, 0.55, 0.25), heatFactor * 0.45);
          col += rimCol * fresnel * (0.35 + 0.55 * max(ndotl + 0.2, 0.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });

    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 72, 72), earthMat);
    earthGroup.add(earthMesh);

    // 3. Volumetric Cloud Shell
    const cloudMat = new THREE.MeshPhongMaterial({
      map: textures.cloudTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false
    });
    const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.016, 64, 64), cloudMat);
    earthGroup.add(cloudMesh);

    // Lights for Phong clouds & metallic satellite accents
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.25);
    sunLight.position.set(6, 2, 4);
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x284060, 0.5));

    // 4. Outer Atmospheric Scattering Halo (BackSide Fresnel GLSL)
    const atmoUniforms = {
      uWarming: { value: 1.48 }
    };
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: atmoUniforms,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uWarming;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float viewDot = dot(normalize(vNormal), normalize(vViewPos));
          float intensity = pow(clamp(0.68 + viewDot, 0.0, 1.0), 3.6);
          float heat = clamp((uWarming - 1.6) / 3.0, 0.0, 1.0);
          vec3 col = mix(vec3(0.18, 0.62, 1.0), vec3(0.95, 0.45, 0.22), heat * 0.42);
          gl_FragColor = vec4(col, intensity * 0.68);
        }
      `
    });
    const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.13, 64, 64), atmoMat);
    earthGroup.add(atmoMesh);

    // 5. Country Interactive Beacons & Selection Pulse Ring
    const beaconGroup = new THREE.Group();
    earthGroup.add(beaconGroup);
    const beaconMeshes = [];
    const beaconByCode = {};
    const countryByCode = {};

    const pulseRingGeo = new THREE.RingGeometry(0.05, 0.085, 32);
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });
    const selectionRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
    selectionRing.visible = false;
    earthGroup.add(selectionRing);

    for (let i = 0; i < countries.length; i++) {
      const c = countries[i];
      countryByCode[c.code] = c;
      const pos = latLonToVec3(c.lat, c.lon, EARTH_RADIUS * 1.015);
      const hitGeo = new THREE.SphereGeometry(0.048, 16, 16);
      const hitMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const marker = new THREE.Mesh(hitGeo, hitMat);
      marker.position.copy(pos);
      marker.userData = { countryCode: c.code };

      // Vertical holographic pillar
      const pillarH = 0.07 + Math.min(c.gdpT / 35, 0.22);
      const pillarGeo = new THREE.CylinderGeometry(0.008, 0.015, pillarH, 8);
      const pillarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      const dir = pos.clone().normalize();
      pillar.position.copy(dir.clone().multiplyScalar(EARTH_RADIUS + pillarH * 0.5));
      pillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

      beaconGroup.add(marker);
      beaconGroup.add(pillar);
      beaconMeshes.push(marker);
      beaconByCode[c.code] = { marker, pillar, country: c, pos };
    }

    // 6. Animated Great-Circle Trade & Transport Arcs
    const arcGroup = new THREE.Group();
    earthGroup.add(arcGroup);
    const arcPackets = [];

    for (let i = 0; i < tradeCorridors.length; i++) {
      const pair = tradeCorridors[i];
      const a = countryByCode[pair[0]];
      const b = countryByCode[pair[1]];
      if (!a || !b) continue;
      const start = latLonToVec3(a.lat, a.lon, EARTH_RADIUS * 1.015);
      const end = latLonToVec3(b.lat, b.lon, EARTH_RADIUS * 1.015);
      const dist = start.distanceTo(end);
      const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(EARTH_RADIUS + 0.18 + dist * 0.22);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const pts = curve.getPoints(44);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.26 });
      const line = new THREE.Line(geo, mat);
      arcGroup.add(line);

      // Luminous traveling packet
      const pkt = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      arcGroup.add(pkt);
      arcPackets.push({ curve, mesh: pkt, t: Math.random(), speed: 0.0022 + Math.random() * 0.002 });
    }

    // 7. Animated Satellite Orbits (LEO / MEO / GEO)
    const satGroup = new THREE.Group();
    earthGroup.add(satGroup);
    const satOrbits = [
      { radius: 2.38, tiltX: 0.45, tiltZ: 0.25, count: 14, speed: 0.0085, color: 0x38bdf8 },
      { radius: 2.66, tiltX: -0.62, tiltZ: 0.55, count: 12, speed: -0.0055, color: 0xa855f7 },
      { radius: 2.95, tiltX: 0.14, tiltZ: -0.18, count: 10, speed: 0.0032, color: 0x10b981 }
    ];
    const satNodes = [];

    for (let i = 0; i < satOrbits.length; i++) {
      const o = satOrbits[i];
      const plane = new THREE.Group();
      plane.rotation.x = o.tiltX;
      plane.rotation.z = o.tiltZ;

      const ringPts = [];
      for (let s = 0; s <= 96; s++) {
        const ang = (s / 96) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(ang) * o.radius, 0, Math.sin(ang) * o.radius));
      }
      const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
      const ringMat = new THREE.LineBasicMaterial({ color: o.color, transparent: true, opacity: 0.16 });
      plane.add(new THREE.Line(ringGeo, ringMat));

      for (let k = 0; k < o.count; k++) {
        const sat = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.014, 0.048),
          new THREE.MeshBasicMaterial({ color: o.color })
        );
        plane.add(sat);
        satNodes.push({ mesh: sat, radius: o.radius, angle: (k / o.count) * Math.PI * 2, speed: o.speed });
      }
      satGroup.add(plane);
    }

    // 8. Ocean Currents & Atmospheric Wind Particle System
    const pCount = 480;
    const pPositions = new Float32Array(pCount * 3);
    const pMeta = [];
    for (let i = 0; i < pCount; i++) {
      const lat = (Math.random() - 0.5) * 140;
      const lon = (Math.random() - 0.5) * 360;
      const isJet = Math.abs(lat) > 30;
      const alt = EARTH_RADIUS * (isJet ? 1.032 : 1.008);
      pMeta.push({ lat, lon, alt, velLon: isJet ? 0.18 + Math.random() * 0.15 : -0.11 - Math.random() * 0.08 });
      const v = latLonToVec3(lat, lon, alt);
      pPositions[i * 3] = v.x;
      pPositions[i * 3 + 1] = v.y;
      pPositions[i * 3 + 2] = v.z;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({ color: 0x67e8f9, size: 0.028, transparent: true, opacity: 0.58 });
    const particleMesh = new THREE.Points(pGeo, pMat);
    earthGroup.add(particleMesh);

    // Raycaster & Pointer Interaction
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function getPointerNdc(evt) {
      const rect = renderer.domElement.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return { clientX, clientY };
    }

    function onPointerDown(evt) {
      const pt = evt.touches ? evt.touches[0] : evt;
      state.isDragging = true;
      state.dragMoved = false;
      state.dragStartX = pt.clientX;
      state.dragStartY = pt.clientY;
    }

    function onPointerMove(evt) {
      const pt = evt.touches ? evt.touches[0] : evt;
      if (state.isDragging) {
        const dx = pt.clientX - state.dragStartX;
        const dy = pt.clientY - state.dragStartY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) state.dragMoved = true;
        state.dragStartX = pt.clientX;
        state.dragStartY = pt.clientY;
        state.targetTheta -= dx * 0.0058;
        state.targetPhi = Math.max(0.22, Math.min(Math.PI - 0.22, state.targetPhi - dy * 0.0058));
        return;
      }
      if (!evt.touches) {
        const coords = getPointerNdc(evt);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(beaconMeshes, false);
        if (hits.length > 0) {
          const code = hits[0].object.userData.countryCode;
          renderer.domElement.style.cursor = 'pointer';
          if (state.hoveredCode !== code) {
            state.hoveredCode = code;
            if (cb.onHoverCountry) cb.onHoverCountry(code, coords.clientX, coords.clientY);
          } else if (cb.onHoverMove) {
            cb.onHoverMove(coords.clientX, coords.clientY);
          }
        } else {
          renderer.domElement.style.cursor = 'grab';
          if (state.hoveredCode !== null) {
            state.hoveredCode = null;
            if (cb.onHoverCountry) cb.onHoverCountry(null, 0, 0);
          }
        }
      }
    }

    function onPointerUp(evt) {
      const wasDrag = state.dragMoved;
      state.isDragging = false;
      if (!wasDrag && !evt.touches) {
        getPointerNdc(evt);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(beaconMeshes, false);
        if (hits.length > 0) {
          const code = hits[0].object.userData.countryCode;
          selectCountry(code, true);
          if (cb.onSelectCountry) cb.onSelectCountry(code);
        }
      }
    }

    function onWheel(evt) {
      evt.preventDefault();
      state.targetDist = Math.max(3.15, Math.min(9.2, state.targetDist + evt.deltaY * 0.0032));
    }

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('mousedown', onPointerDown);
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    dom.addEventListener('touchstart', onPointerDown, { passive: true });
    dom.addEventListener('touchmove', onPointerMove, { passive: true });
    dom.addEventListener('touchend', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    function onResize() {
      if (state.disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    // Public API Methods
    function flyToCountry(code) {
      const c = countryByCode[code];
      if (!c) return;
      const v = latLonToVec3(c.lat, c.lon, 1).normalize();
      state.targetPhi = Math.acos(Math.max(-0.98, Math.min(0.98, v.y)));
      state.targetTheta = Math.atan2(v.x, v.z);
      state.targetDist = 4.35;
    }

    function selectCountry(code, fly) {
      state.selectedCode = code;
      if (code && beaconByCode[code]) {
        const b = beaconByCode[code];
        const dir = b.pos.clone().normalize();
        selectionRing.position.copy(dir.clone().multiplyScalar(EARTH_RADIUS * 1.022));
        selectionRing.lookAt(dir.clone().multiplyScalar(EARTH_RADIUS * 2));
        selectionRing.visible = true;
        if (fly !== false) flyToCountry(code);
      } else {
        selectionRing.visible = false;
      }
      updateBeaconVisuals();
    }

    function resetCamera() {
      state.targetTheta = -2.05;
      state.targetPhi = 1.18;
      state.targetDist = 6.75;
    }

    function setLayer(layerName, enabled) {
      state.layers[layerName] = !!enabled;
      cloudMesh.visible = state.layers.clouds;
      atmoMesh.visible = state.layers.atmosphere;
      arcGroup.visible = state.layers.tradeArcs;
      satGroup.visible = state.layers.satellites;
      particleMesh.visible = state.layers.particles;
      earthUniforms.uNightBoost.value = state.layers.cityLights ? 1.15 + (state.simState.urbanizationPct - 58) * 0.015 : 0.0;
    }

    function setLens(lens) {
      state.lensMode = lens;
      const map = { natural: 0, carbon: 1, gdp: 2, risk: 3, ai: 4 };
      earthUniforms.uLensMode.value = map[lens] || 0;
      updateBeaconVisuals();
    }

    function updateSimulationState(simRow, countryMap) {
      if (simRow) {
        state.simState = simRow;
        earthUniforms.uWarming.value = simRow.warmingC;
        atmoUniforms.uWarming.value = simRow.warmingC;
        if (state.layers.cityLights) {
          earthUniforms.uNightBoost.value = 1.1 + Math.max(0, simRow.urbanizationPct - 55) * 0.018;
        }
      }
      if (countryMap) state.countrySnapshots = countryMap;
      updateBeaconVisuals();
    }

    function updateBeaconVisuals() {
      for (let i = 0; i < countries.length; i++) {
        const c = countries[i];
        const b = beaconByCode[c.code];
        const snap = state.countrySnapshots[c.code];
        const isSel = state.selectedCode === c.code;
        let colorHex = 0x38bdf8;
        let scale = 1.0;

        if (state.lensMode === 'carbon') {
          const co2 = snap ? snap.co2Mt : c.co2Mt;
          colorHex = co2 > 3000 ? 0xef4444 : (co2 > 800 ? 0xf59e0b : 0x10b981);
          scale = 0.75 + Math.min(co2 / 6000, 1.4);
        } else if (state.lensMode === 'gdp') {
          const gdp = snap ? snap.gdpT : c.gdpT;
          colorHex = gdp > 20 ? 0x10b981 : (gdp > 4 ? 0x38bdf8 : 0x6366f1);
          scale = 0.7 + Math.min(gdp / 35, 1.6);
        } else if (state.lensMode === 'risk') {
          const risk = snap ? snap.climateRisk : (c.climateVuln * 70);
          colorHex = risk > 65 ? 0xef4444 : (risk > 40 ? 0xf59e0b : 0x22d3ee);
          scale = 0.8 + (risk / 85);
        } else if (state.lensMode === 'ai') {
          const ai = snap ? snap.aiScore : c.aiScore;
          colorHex = ai > 85 ? 0xc084fc : (ai > 60 ? 0x818cf8 : 0x38bdf8);
          scale = 0.75 + (ai / 95);
        }

        if (isSel) colorHex = 0xfef08a;
        b.marker.material.color.setHex(colorHex);
        b.pillar.material.color.setHex(colorHex);
        b.marker.scale.setScalar(isSel ? 1.45 : 1.0);
        b.pillar.scale.set(1, scale, 1);
      }
    }

    // Main Render Loop
    let rafId = null;
    let clockT = 0;

    function animate() {
      if (state.disposed) return;
      rafId = requestAnimationFrame(animate);
      clockT += 0.016;

      if (state.layers.autoRotate && !state.isDragging && !state.selectedCode) {
        state.targetTheta += 0.0014;
      }

      // Damped spherical camera interpolation
      state.camTheta += (state.targetTheta - state.camTheta) * 0.075;
      state.camPhi += (state.targetPhi - state.camPhi) * 0.075;
      state.camDist += (state.targetDist - state.camDist) * 0.075;

      camera.position.x = state.camDist * Math.sin(state.camPhi) * Math.sin(state.camTheta);
      camera.position.y = state.camDist * Math.cos(state.camPhi);
      camera.position.z = state.camDist * Math.sin(state.camPhi) * Math.cos(state.camTheta);
      camera.lookAt(0, 0, 0);

      // Day/Night Sun Orbit
      if (state.layers.dayNightCycle) {
        state.sunAngle += 0.0022;
      }
      const sunX = Math.cos(state.sunAngle);
      const sunZ = Math.sin(state.sunAngle);
      earthUniforms.uSunDir.value.set(sunX, 0.24, sunZ).normalize();
      sunLight.position.set(sunX * 8, 2.0, sunZ * 8);

      // Volumetric Cloud Drift
      if (state.layers.clouds) {
        cloudMesh.rotation.y += 0.00055;
      }

      // Selection Ring Pulse
      if (selectionRing.visible) {
        const s = 1.0 + Math.sin(clockT * 4.5) * 0.28;
        selectionRing.scale.setScalar(s);
        selectionRing.material.opacity = 0.65 + Math.sin(clockT * 4.5) * 0.3;
      }

      // Trade Arc Packets (velocity responds to global tradeIndex)
      if (state.layers.tradeArcs) {
        const tradeMult = Math.max(0.35, (state.simState.tradeIndex || 64) / 64);
        for (let i = 0; i < arcPackets.length; i++) {
          const ap = arcPackets[i];
          ap.t = (ap.t + ap.speed * tradeMult) % 1;
          ap.mesh.position.copy(ap.curve.getPoint(ap.t));
        }
      }

      // Satellite Orbits
      if (state.layers.satellites) {
        for (let i = 0; i < satNodes.length; i++) {
          const sn = satNodes[i];
          sn.angle += sn.speed;
          sn.mesh.position.set(Math.cos(sn.angle) * sn.radius, 0, Math.sin(sn.angle) * sn.radius);
          sn.mesh.rotation.y = -sn.angle;
        }
      }

      // Ocean & Wind Particles
      if (state.layers.particles) {
        const arr = pGeo.attributes.position.array;
        for (let i = 0; i < pCount; i++) {
          const m = pMeta[i];
          m.lon += m.velLon;
          if (m.lon > 180) m.lon -= 360;
          if (m.lon < -180) m.lon += 360;
          const v = latLonToVec3(m.lat, m.lon, m.alt);
          arr[i * 3] = v.x;
          arr[i * 3 + 1] = v.y;
          arr[i * 3 + 2] = v.z;
        }
        pGeo.attributes.position.needsUpdate = true;
      }

      starField.rotation.y += 0.00008;
      renderer.render(scene, camera);
    }

    animate();

    return {
      isFallback2D: false,
      selectCountry,
      flyToCountry,
      resetCamera,
      setLayer,
      setLens,
      updateSimulationState,
      dispose: function () {
        state.disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onPointerMove);
        window.removeEventListener('mouseup', onPointerUp);
        window.removeEventListener('resize', onResize);
        renderer.dispose();
      }
    };
  }

  // Graceful 2D Canvas Orthographic Globe Fallback for limited graphics hardware
  function create2DFallbackEngine(container, countries, tradeCorridors, cb, state) {
    state.fallback2D = true;
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let rotLon = -20;
    let rafId = null;

    function project(lat, lon, cx, cy, r) {
      const la = lat * Math.PI / 180;
      const lo = (lon - rotLon) * Math.PI / 180;
      const cosC = Math.cos(la) * Math.cos(lo);
      return {
        x: cx + r * Math.cos(la) * Math.sin(lo),
        y: cy - r * Math.sin(la),
        visible: cosC > 0
      };
    }

    function draw() {
      if (state.disposed) return;
      rafId = requestAnimationFrame(draw);
      const w = canvas.width = container.clientWidth || 800;
      const h = canvas.height = container.clientHeight || 600;
      const cx = w / 2, cy = h / 2;
      const r = Math.min(w, h) * 0.34;
      if (state.layers.autoRotate) rotLon = (rotLon + 0.15) % 360;

      ctx.fillStyle = '#03050a';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r * 1.18);
      grad.addColorStop(0, '#0f294a');
      grad.addColorStop(0.78, '#071428');
      grad.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(56,189,248,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < countries.length; i++) {
        const c = countries[i];
        const p = project(c.lat, c.lon, cx, cy, r);
        if (!p.visible) continue;
        ctx.fillStyle = state.selectedCode === c.code ? '#fef08a' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, state.selectedCode === c.code ? 6 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(226,232,240,0.85)';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText(c.code, p.x + 8, p.y + 4);
      }
    }

    canvas.addEventListener('click', function (evt) {
      const rect = canvas.getBoundingClientRect();
      const mx = evt.clientX - rect.left;
      const my = evt.clientY - rect.top;
      const cx = canvas.width / 2, cy = canvas.height / 2;
      const r = Math.min(canvas.width, canvas.height) * 0.34;
      for (let i = 0; i < countries.length; i++) {
        const p = project(countries[i].lat, countries[i].lon, cx, cy, r);
        if (p.visible && Math.hypot(mx - p.x, my - p.y) < 16) {
          state.selectedCode = countries[i].code;
          if (cb.onSelectCountry) cb.onSelectCountry(countries[i].code);
          break;
        }
      }
    });

    draw();

    return {
      isFallback2D: true,
      selectCountry: function (code) { state.selectedCode = code; },
      flyToCountry: function (code) {
        const c = countries.find(function (x) { return x.code === code; });
        if (c) rotLon = c.lon;
      },
      resetCamera: function () { rotLon = -20; },
      setLayer: function (k, v) { state.layers[k] = !!v; },
      setLens: function (l) { state.lensMode = l; },
      updateSimulationState: function (s) { if (s) state.simState = s; },
      dispose: function () { state.disposed = true; if (rafId) cancelAnimationFrame(rafId); }
    };
  }

  return {
    createGlobeEngine,
    latLonToVec3
  };
}));
