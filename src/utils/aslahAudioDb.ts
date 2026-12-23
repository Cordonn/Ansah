const DB_NAME = 'aslah_media_v1';
const AUDIO_STORE = 'audio_notes';
const FONT_STORE = 'custom_fonts';
const CUSTOM_FONT_RECORD_KEY = 'aslah_active_font';
const ASLAH_CUSTOM_FAMILY = 'AslahReaderUserFont';

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function queryMicrophonePermission(): Promise<MicPermissionState> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    return 'unsupported';
  }
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      if (status.state === 'granted') return 'granted';
      if (status.state === 'denied') return 'denied';
      return 'prompt';
    }
  } catch {
    // Some WebViews do not support querying microphone via Permissions API
  }
  return 'prompt';
}

export async function requestMicrophonePermission(): Promise<MicPermissionState> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    return 'unsupported';
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((tr) => tr.stop());
    return 'granted';
  } catch {
    return 'denied';
  }
}

let loadedAslahFontFace: FontFace | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
      if (!db.objectStoreNames.contains(FONT_STORE)) {
        db.createObjectStore(FONT_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function saveVoiceBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIO_STORE, 'readwrite');
    tx.objectStore(AUDIO_STORE).put(blob, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save voice note'));
    };
  });
}

export async function getVoiceBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).get(id);
      req.onsuccess = () => {
        db.close();
        resolve(req.result instanceof Blob ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteVoiceBlob(id: string): Promise<void> {
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore delete failures
  }
}

export async function deleteVoiceBlobsBulk(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const db = await openDb();
    return new Promise((resolve) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore bulk delete failures
  }
}

interface StoredAslahFont {
  name: string;
  buffer: ArrayBuffer;
}

async function registerAslahFontBuffer(buffer: ArrayBuffer): Promise<string> {
  if (typeof FontFace === 'undefined' || !document.fonts) {
    throw new Error('مرورگر شما از بارگذاری فونت سفارشی پشتیبانی نمی‌کند.');
  }
  const face = new FontFace(ASLAH_CUSTOM_FAMILY, buffer.slice(0));
  const loaded = await face.load();
  if (loadedAslahFontFace) {
    try {
      document.fonts.delete(loadedAslahFontFace);
    } catch {
      // Ignore cleanup error
    }
  }
  document.fonts.add(loaded);
  loadedAslahFontFace = loaded;
  return ASLAH_CUSTOM_FAMILY;
}

export function getAslahCustomFontFamily(): string {
  return ASLAH_CUSTOM_FAMILY;
}

export async function installAslahCustomFont(file: File): Promise<string> {
  const rawName = (file.name || '').trim();
  if (!/\.(otf|ttf)$/i.test(rawName)) {
    throw new Error('فقط فایل‌های .otf یا .ttf مجاز هستند.');
  }
  const buffer = await file.arrayBuffer();
  if (!buffer || buffer.byteLength < 64) {
    throw new Error('فایل فونت انتخاب‌شده خالی یا نامعتبر است.');
  }
  await registerAslahFontBuffer(buffer);
  const name = rawName.replace(/\.(otf|ttf)$/i, '').trim() || 'فونت کتاب';
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(FONT_STORE, 'readwrite');
      tx.objectStore(FONT_STORE).put({ name, buffer } satisfies StoredAslahFont, CUSTOM_FONT_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore persistence errors
  }
  return name;
}

export async function restoreAslahCustomFont(): Promise<boolean> {
  try {
    const db = await openDb();
    const record = await new Promise<StoredAslahFont | null>((resolve) => {
      const tx = db.transaction(FONT_STORE, 'readonly');
      const req = tx.objectStore(FONT_STORE).get(CUSTOM_FONT_RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result as StoredAslahFont | undefined;
        if (val && typeof val.name === 'string' && val.buffer instanceof ArrayBuffer) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
    if (!record) return false;
    await registerAslahFontBuffer(record.buffer);
    return true;
  } catch {
    return false;
  }
}

export async function clearAslahCustomFont(): Promise<void> {
  if (loadedAslahFontFace && typeof document !== 'undefined' && document.fonts) {
    try {
      document.fonts.delete(loadedAslahFontFace);
    } catch {
      // Ignore cleanup errors
    }
  }
  loadedAslahFontFace = null;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(FONT_STORE, 'readwrite');
      tx.objectStore(FONT_STORE).delete(CUSTOM_FONT_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore cleanup errors
  }
}
