import { EnergyMix } from '../types/genesis';

/**
 * Deterministic seeded PRNG (Mulberry32).
 * Ensures identical seed + parameters + modelVersion produce bit-reproducible trajectories.
 */
export function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Box-Muller standard normal sample from a seeded uniform RNG.
 */
export function sampleNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function safeFinite(val: number, fallback = 0): number {
  return Number.isFinite(val) ? val : fallback;
}

export function nonNegative(val: number, fallback = 0): number {
  if (!Number.isFinite(val)) return Math.max(0, fallback);
  return Math.max(0, val);
}

/**
 * Normalizes primary energy shares proportionally so all components are >= 0
 * and their sum equals exactly 100 (within floating-point representation).
 * Avoids naive single-component clipping that distorts energy balances.
 */
export function normalizeEnergyMix(raw: EnergyMix): EnergyMix {
  const f = nonNegative(raw.fossilPct);
  const n = nonNegative(raw.nuclearPct);
  const h = nonNegative(raw.hydroPct);
  const s = nonNegative(raw.solarWindOtherPct);
  const total = f + n + h + s;
  if (total <= 1e-9) {
    return { fossilPct: 75, nuclearPct: 5, hydroPct: 10, solarWindOtherPct: 10 };
  }
  const scale = 100 / total;
  const fossilPct = f * scale;
  const nuclearPct = n * scale;
  const hydroPct = h * scale;
  // Adjust last component by residual so exact sum is 100.0
  const solarWindOtherPct = Math.max(0, 100 - fossilPct - nuclearPct - hydroPct);
  return {
    fossilPct,
    nuclearPct,
    hydroPct,
    solarWindOtherPct,
  };
}

export function energyMixSum(mix: EnergyMix): number {
  return mix.fossilPct + mix.nuclearPct + mix.hydroPct + mix.solarWindOtherPct;
}
