import { Language, PolicyParameters, RenderQuality, SavedExperiment, ThemeMode } from '../types/genesis';

const DB_NAME = 'genesis_civilization_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const LS_SETTINGS_KEY = 'genesis_settings_v1';

export interface PersistedSettings {
  version: number;
  language: Language;
  theme: ThemeMode;
  renderQuality: RenderQuality;
  activeLayer: string;
  selectedIso3: string | null;
  comparisonIso3s: string[];
  scenarioId: string;
  parameters: PolicyParameters;
  seed: number;
  extendedHorizon: boolean;
}

export interface PersistedWorkspace {
  version: number;
  savedAt: string;
  settings: PersistedSettings;
  experiments: SavedExperiment[];
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveSettingsSync(settings: PersistedSettings): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettingsSync(): PersistedSettings | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSettings;
    if (!parsed || parsed.version !== 1 || !parsed.parameters) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveExperimentsToDb(experiments: SavedExperiment[]): Promise<void> {
  const db = await openDb();
  if (!db) {
    try {
      localStorage.setItem('genesis_experiments_v1', JSON.stringify(experiments));
    } catch {
      // ignore
    }
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(experiments, 'experiments');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadExperimentsFromDb(): Promise<SavedExperiment[]> {
  const db = await openDb();
  if (!db) {
    try {
      const raw = localStorage.getItem('genesis_experiments_v1');
      return raw ? (JSON.parse(raw) as SavedExperiment[]) : [];
    } catch {
      return [];
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('experiments');
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function clearAllWorkspaceData(): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LS_SETTINGS_KEY);
      localStorage.removeItem('genesis_experiments_v1');
    }
    const db = await openDb();
    if (db) {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
    }
  } catch {
    // ignore
  }
}

/**
 * Validates imported workspace JSON safely to prevent prototype pollution or invalid schema crashes.
 */
export function validateImportedWorkspace(rawText: string): PersistedWorkspace | null {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.version !== 1) return null;
    if (!parsed.settings || typeof parsed.settings.parameters !== 'object') return null;
    if (!Array.isArray(parsed.experiments)) return null;
    // Strip any unsafe keys
    const safeExperiments: SavedExperiment[] = parsed.experiments
      .filter((e: unknown) => e && typeof e === 'object' && typeof (e as SavedExperiment).id === 'string')
      .slice(0, 100)
      .map((e: SavedExperiment) => ({
        id: String(e.id).slice(0, 64),
        name: String(e.name ?? 'Imported').slice(0, 120),
        createdAt: String(e.createdAt ?? new Date().toISOString()),
        scenarioId: String(e.scenarioId ?? 'custom'),
        parameters: e.parameters,
        seed: Number.isFinite(e.seed) ? e.seed : 202601,
        notes: typeof e.notes === 'string' ? e.notes.slice(0, 500) : undefined,
      }));
    return {
      version: 1,
      savedAt: String(parsed.savedAt ?? new Date().toISOString()),
      settings: parsed.settings,
      experiments: safeExperiments,
    };
  } catch {
    return null;
  }
}
