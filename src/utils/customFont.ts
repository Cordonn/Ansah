export const DEFAULT_ARABIC_FONT_LABEL = 'پیش‌فرض برنامه';
export const DEFAULT_PERSIAN_FONT_STACK =
  '"Vazirmatn", "Tahoma", "Segoe UI", sans-serif';
export const DEFAULT_ARABIC_FONT_STACK =
  '"Noto Naskh Arabic", "Traditional Arabic", "Times New Roman", serif';
const CUSTOM_FAMILY_NAME = 'AnsahUserFont';

const DB_NAME = 'ansah_custom_font_v1';
const STORE_NAME = 'fonts';
const RECORD_KEY = 'active_arabic_font';

interface StoredFontRecord {
  name: string;
  buffer: ArrayBuffer;
}

let activeFontFace: FontFace | null = null;

function openFontDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function saveFontRecord(record: StoredFontRecord): Promise<void> {
  const db = await openFontDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to store font'));
    };
  });
}

async function readFontRecord(): Promise<StoredFontRecord | null> {
  try {
    const db = await openFontDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result as StoredFontRecord | undefined;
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
  } catch {
    return null;
  }
}

async function deleteFontRecord(): Promise<void> {
  try {
    const db = await openFontDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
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
    // Ignore storage cleanup errors
  }
}

function setRootAppFonts(persianStack: string, arabicStack: string): void {
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--font-persian-active', persianStack);
    document.documentElement.style.setProperty('--font-arabic-active', arabicStack);
  }
}

async function registerBufferAsActiveFont(buffer: ArrayBuffer): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) {
    throw new Error('مرورگر شما از بارگذاری فونت سفارشی پشتیبانی نمی‌کند.');
  }
  const face = new FontFace(CUSTOM_FAMILY_NAME, buffer.slice(0));
  const loaded = await face.load();

  if (activeFontFace) {
    try {
      document.fonts.delete(activeFontFace);
    } catch {
      // Ignore removal errors
    }
  }
  document.fonts.add(loaded);
  activeFontFace = loaded;
  setRootAppFonts(
    `"${CUSTOM_FAMILY_NAME}", ${DEFAULT_PERSIAN_FONT_STACK}`,
    `"${CUSTOM_FAMILY_NAME}", ${DEFAULT_ARABIC_FONT_STACK}`
  );
}

export function applyDefaultArabicFont(): void {
  if (activeFontFace && typeof document !== 'undefined' && document.fonts) {
    try {
      document.fonts.delete(activeFontFace);
    } catch {
      // Ignore removal errors
    }
  }
  activeFontFace = null;
  setRootAppFonts(DEFAULT_PERSIAN_FONT_STACK, DEFAULT_ARABIC_FONT_STACK);
}

export async function restoreSavedCustomFont(): Promise<string | null> {
  const rec = await readFontRecord();
  if (!rec) {
    applyDefaultArabicFont();
    return null;
  }
  try {
    await registerBufferAsActiveFont(rec.buffer);
    return rec.name;
  } catch {
    applyDefaultArabicFont();
    await deleteFontRecord();
    return null;
  }
}

export async function installCustomFontFile(file: File): Promise<string> {
  const rawName = (file.name || '').trim();
  if (!/\.(otf|ttf)$/i.test(rawName)) {
    throw new Error('فقط فایل‌های فونت با پسوند .otf یا .ttf مجاز هستند.');
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new Error('خواندن فایل فونت از حافظه ناموفق بود.');
  }

  if (!buffer || buffer.byteLength < 64) {
    throw new Error('فایل فونت انتخاب‌شده خالی یا خراب است.');
  }

  try {
    await registerBufferAsActiveFont(buffer);
  } catch {
    throw new Error('فایل فونت معتبر نیست یا قابل بارگذاری نبود. از حالت پیش‌فرض استفاده کنید.');
  }

  const displayName = rawName.replace(/\.(otf|ttf)$/i, '').trim() || 'فونت سفارشی';
  try {
    await saveFontRecord({ name: displayName, buffer });
  } catch {
    // Font is already loaded for the current session even if storage fails
  }
  return displayName;
}

export async function resetToDefaultArabicFont(): Promise<void> {
  applyDefaultArabicFont();
  await deleteFontRecord();
}
