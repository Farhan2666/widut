import { AppSettings, BoxRecord, DEFAULT_BYOK } from '../types/widut';

const DB_NAME = 'widut_local_db';
const DB_VERSION = 1;
const STORE_BOXES = 'boxes';
const STORE_META = 'meta';
const LS_BOXES_KEY = 'widut_boxes_fallback_v1';
const LS_SETTINGS_KEY = 'widut_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  operatorName: 'Widiya',
  defaultWaNumber: '',
  theme: 'widut_purple',
  byok: { ...DEFAULT_BYOK },
};

function mergeSettings(raw?: Partial<AppSettings> | null): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...(raw || {}),
    byok: {
      ...DEFAULT_BYOK,
      ...(raw?.byok || {}),
    },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOXES)) {
        db.createObjectStore(STORE_BOXES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllBoxes(): Promise<BoxRecord[]> {
  try {
    const db = await openDb();
    return await new Promise<BoxRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_BOXES, 'readonly');
      const store = tx.objectStore(STORE_BOXES);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as BoxRecord[]) || [];
        rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_BOXES_KEY);
      if (!raw) return [];
      const rows = JSON.parse(raw) as BoxRecord[];
      rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return rows;
    } catch {
      return [];
    }
  }
}

export async function saveBoxRecord(box: BoxRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOXES, 'readwrite');
      tx.objectStore(STORE_BOXES).put(box);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await loadAllBoxes();
    const idx = existing.findIndex((b) => b.id === box.id);
    if (idx >= 0) existing[idx] = box;
    else existing.unshift(box);
    localStorage.setItem(LS_BOXES_KEY, JSON.stringify(existing));
  }
}

export async function saveManyBoxes(boxes: BoxRecord[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BOXES, 'readwrite');
      const store = tx.objectStore(STORE_BOXES);
      for (const box of boxes) {
        store.put(box);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(LS_BOXES_KEY, JSON.stringify(boxes));
  }
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const db = await openDb();
    const res = await new Promise<AppSettings | null>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('settings');
      req.onsuccess = () => resolve(req.result?.value ?? null);
      req.onerror = () => reject(req.error);
    });
    if (res) return mergeSettings(res);
  } catch {
    // fallback below
  }
  try {
    const raw = localStorage.getItem(LS_SETTINGS_KEY);
    if (raw) return mergeSettings(JSON.parse(raw));
  } catch {
    // ignore
  }
  return mergeSettings();
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'settings', value: settings });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // already stored in localStorage
  }
}
