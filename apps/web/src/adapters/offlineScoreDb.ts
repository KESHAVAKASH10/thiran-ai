/**
 * Offline-first score-only IndexedDB database for rural deployments.
 * PRIVACY GUARANTEE: Stores ONLY numeric scores, calibration values, and metadata.
 * Raw video, images, and landmark frame blobs are explicitly NEVER stored here.
 */
export interface OfflineScoreRecord {
  id: string;
  athleteId: string;
  athleteName: string;
  district: string;
  sportId: string;
  ruleMode: 'practice' | 'strict';
  validReps: number;
  invalidReps: number;
  durationMs: number;
  integrityScore: number;
  calibratedHeightCm?: number | null;
  source: 'live' | 'sample' | 'voice';
  synced: boolean;
  createdAt: string;
}

const DB_NAME = 'thiran_scores_offline_v1';
const DB_VERSION = 1;
const STORE_NAME = 'score_values';

// Safe in-memory fallback for environments where IndexedDB is unavailable (e.g., jsdom tests)
const memoryFallback = new Map<string, OfflineScoreRecord>();

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('synced', 'synced', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Strict allow-list sanitizer guaranteeing only numeric scores & metadata enter IndexedDB. */
function sanitizeScoreOnly(raw: OfflineScoreRecord): OfflineScoreRecord {
  return {
    id: String(raw.id),
    athleteId: String(raw.athleteId),
    athleteName: String(raw.athleteName),
    district: String(raw.district),
    sportId: String(raw.sportId),
    ruleMode: raw.ruleMode === 'strict' ? 'strict' : 'practice',
    validReps: Math.max(0, Math.round(Number(raw.validReps) || 0)),
    invalidReps: Math.max(0, Math.round(Number(raw.invalidReps) || 0)),
    durationMs: Math.max(0, Math.round(Number(raw.durationMs) || 0)),
    integrityScore: Math.max(0, Math.min(100, Math.round(Number(raw.integrityScore) || 0))),
    calibratedHeightCm:
      typeof raw.calibratedHeightCm === 'number' && Number.isFinite(raw.calibratedHeightCm)
        ? Math.round(raw.calibratedHeightCm * 10) / 10
        : null,
    source: raw.source === 'live' || raw.source === 'voice' ? raw.source : 'sample',
    synced: Boolean(raw.synced),
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export async function saveOfflineScore(record: OfflineScoreRecord): Promise<OfflineScoreRecord> {
  const clean = sanitizeScoreOnly(record);
  if (!hasIndexedDb()) {
    memoryFallback.set(clean.id, clean);
    return clean;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(clean);
    tx.oncomplete = () => {
      db.close();
      resolve(clean);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function listOfflineScores(): Promise<OfflineScoreRecord[]> {
  if (!hasIndexedDb()) {
    return Array.from(memoryFallback.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as OfflineScoreRecord[]) ?? [];
      resolve(rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}

export async function syncPendingOfflineScores(
  uploadScore?: (record: OfflineScoreRecord) => Promise<boolean>
): Promise<{ syncedCount: number; remainingCount: number }> {
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  const all = await listOfflineScores();
  const pending = all.filter((r) => !r.synced);
  if (!online || pending.length === 0) {
    return { syncedCount: 0, remainingCount: pending.length };
  }

  let syncedCount = 0;
  for (const row of pending) {
    const ok = uploadScore ? await uploadScore(row) : true;
    if (ok) {
      await saveOfflineScore({ ...row, synced: true });
      syncedCount += 1;
    }
  }
  return { syncedCount, remainingCount: pending.length - syncedCount };
}
