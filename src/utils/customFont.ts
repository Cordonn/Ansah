export interface PresetArabicFont {
  id: string;
  label: string;
  family: string;
  styleTag: string;
  googleFamilyParam: string;
}

export const DEFAULT_ARABIC_FONT_LABEL = 'نسخ رسمی (پیش‌فرض)';
export const DEFAULT_PERSIAN_FONT_STACK =
  '"Vazirmatn", "Tahoma", "Segoe UI", sans-serif';
export const DEFAULT_ARABIC_FONT_STACK =
  '"Noto Naskh Arabic", "Traditional Arabic", "Times New Roman", serif';
const CUSTOM_FAMILY_NAME = 'AnsahUserFont';

export const PRESET_ARABIC_FONTS: PresetArabicFont[] = [
  {
    id: 'noto-naskh-arabic',
    label: 'نسخ رسمی',
    family: 'Noto Naskh Arabic',
    styleTag: 'پیش‌فرض',
    googleFamilyParam: 'Noto+Naskh+Arabic:wght@400;500;600;700',
  },
  {
    id: 'amiri',
    label: 'امیری',
    family: 'Amiri',
    styleTag: 'کتابی و کلاسیک',
    googleFamilyParam: 'Amiri:wght@400;700',
  },
  {
    id: 'amiri-quran',
    label: 'امیری قرآنی',
    family: 'Amiri Quran',
    styleTag: 'قرآنی',
    googleFamilyParam: 'Amiri+Quran',
  },
  {
    id: 'scheherazade-new',
    label: 'شهرزاد',
    family: 'Scheherazade New',
    styleTag: 'نسخ کلاسیک',
    googleFamilyParam: 'Scheherazade+New:wght@400;500;600;700',
  },
  {
    id: 'ibm-plex-sans-arabic',
    label: 'آی‌بی‌ام پلکس',
    family: 'IBM Plex Sans Arabic',
    styleTag: 'مطبوعاتی',
    googleFamilyParam: 'IBM+Plex+Sans+Arabic:wght@400;500;600;700',
  },
  {
    id: 'cairo',
    label: 'قاهره',
    family: 'Cairo',
    styleTag: 'مدرن رسمی',
    googleFamilyParam: 'Cairo:wght@400;500;600;700',
  },
  {
    id: 'tajawal',
    label: 'تجوال',
    family: 'Tajawal',
    styleTag: 'ساده و خوانا',
    googleFamilyParam: 'Tajawal:wght@400;500;700',
  },
  {
    id: 'almarai',
    label: 'المراعی',
    family: 'Almarai',
    styleTag: 'خبری',
    googleFamilyParam: 'Almarai:wght@400;700',
  },
  {
    id: 'noto-kufi-arabic',
    label: 'کوفی رسمی',
    family: 'Noto Kufi Arabic',
    styleTag: 'کوفی',
    googleFamilyParam: 'Noto+Kufi+Arabic:wght@400;500;600;700',
  },
  {
    id: 'reem-kufi',
    label: 'ریم کوفی',
    family: 'Reem Kufi',
    styleTag: 'کوفی هندسی',
    googleFamilyParam: 'Reem+Kufi:wght@400;500;600;700',
  },
  {
    id: 'aref-ruqaa',
    label: 'عارف رقعه',
    family: 'Aref Ruqaa',
    styleTag: 'رقعه',
    googleFamilyParam: 'Aref+Ruqaa:wght@400;700',
  },
  {
    id: 'markazi-text',
    label: 'مرکزی',
    family: 'Markazi Text',
    styleTag: 'روزنامه‌ای',
    googleFamilyParam: 'Markazi+Text:wght@400;500;600;700',
  },
  {
    id: 'el-messiri',
    label: 'المسیری',
    family: 'El Messiri',
    styleTag: 'ادبی',
    googleFamilyParam: 'El+Messiri:wght@400;500;600;700',
  },
  {
    id: 'readex-pro',
    label: 'ریدکس پرو',
    family: 'Readex Pro',
    styleTag: 'مدرن خوانا',
    googleFamilyParam: 'Readex+Pro:wght@400;500;600;700',
  },
  {
    id: 'changa',
    label: 'چانگا',
    family: 'Changa',
    styleTag: 'تیتر هندسی',
    googleFamilyParam: 'Changa:wght@400;500;600;700',
  },
  {
    id: 'harmattan',
    label: 'هرمتان',
    family: 'Harmattan',
    styleTag: 'آموزشی',
    googleFamilyParam: 'Harmattan:wght@400;500;600;700',
  },
  {
    id: 'lateef',
    label: 'لطیف',
    family: 'Lateef',
    styleTag: 'نسخ ظریف',
    googleFamilyParam: 'Lateef:wght@400;500;600;700',
  },
  {
    id: 'lalezar',
    label: 'لاله‌زار',
    family: 'Lalezar',
    styleTag: 'تیتر پررنگ',
    googleFamilyParam: 'Lalezar',
  },
  // ۱۰ فونت فارسی اضافی
  {
    id: 'vazirmatn',
    label: 'وزیرمتن',
    family: 'Vazirmatn',
    styleTag: 'فارسی ساده و خوانا',
    googleFamilyParam: 'Vazirmatn:wght@400;500;600;700',
  },
  {
    id: 'noto-sans-arabic',
    label: 'نوتو سنس',
    family: 'Noto Sans Arabic',
    styleTag: 'فارسی مدرن',
    googleFamilyParam: 'Noto+Sans+Arabic:wght@400;500;600;700',
  },
  {
    id: 'gulzar',
    label: 'گلزار',
    family: 'Gulzar',
    styleTag: 'نستعلیق فارسی',
    googleFamilyParam: 'Gulzar',
  },
  {
    id: 'mirza',
    label: 'میرزا',
    family: 'Mirza',
    styleTag: 'ادبی فارسی',
    googleFamilyParam: 'Mirza:wght@400;500;600;700',
  },
  {
    id: 'katibeh',
    label: 'کتیبه',
    family: 'Katibeh',
    styleTag: 'کلاسیک فارسی',
    googleFamilyParam: 'Katibeh',
  },
  {
    id: 'rakkas',
    label: 'رقاص',
    family: 'Rakkas',
    styleTag: 'تیتر سنتی فارسی',
    googleFamilyParam: 'Rakkas',
  },
  {
    id: 'alexandria',
    label: 'اسکندریه',
    family: 'Alexandria',
    styleTag: 'هندسی فارسی',
    googleFamilyParam: 'Alexandria:wght@400;500;600;700',
  },
  {
    id: 'baloo-bhaijaan-2',
    label: 'بالو',
    family: 'Baloo Bhaijaan 2',
    styleTag: 'گرد و نرم فارسی',
    googleFamilyParam: 'Baloo+Bhaijaan+2:wght@400;500;600;700',
  },
  {
    id: 'mada',
    label: 'مدی',
    family: 'Mada',
    styleTag: 'ساده و امروزی',
    googleFamilyParam: 'Mada:wght@400;500;600;700',
  },
  {
    id: 'rubik',
    label: 'روبیک',
    family: 'Rubik',
    styleTag: 'مرتب و خوانا',
    googleFamilyParam: 'Rubik:wght@400;500;600;700',
  },
];

const DB_NAME = 'ansah_custom_font_v1';
const STORE_NAME = 'fonts';
const RECORD_KEY = 'active_arabic_font';
const PRESET_STORAGE_KEY = 'ansah_preset_font_v1';

interface StoredFontRecord {
  name: string;
  buffer: ArrayBuffer;
}

let activeFontFace: FontFace | null = null;
const loadedPresetIds = new Set<string>(['noto-naskh-arabic']);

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

function savePresetFontId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(PRESET_STORAGE_KEY, id);
    } else {
      window.localStorage.removeItem(PRESET_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readPresetFontId(): string | null {
  try {
    const id = window.localStorage.getItem(PRESET_STORAGE_KEY);
    return id && PRESET_ARABIC_FONTS.some((f) => f.id === id) ? id : null;
  } catch {
    return null;
  }
}

function setAnsahArabicFontOnly(arabicStack: string): void {
  if (typeof document !== 'undefined') {
    // فونت رابط کاربری کل برنامه همیشه روی فونت فارسی ساده پیش‌فرض ثابت می‌ماند
    document.documentElement.style.setProperty(
      '--font-persian-active',
      DEFAULT_PERSIAN_FONT_STACK
    );
    document.documentElement.style.setProperty('--font-arabic-active', arabicStack);
  }
}

export function getAnsahCustomFontFamily(): string {
  return CUSTOM_FAMILY_NAME;
}

export async function getAnsahCustomFontName(): Promise<string | null> {
  const rec = await readFontRecord();
  return rec ? rec.name : null;
}

export async function ensureAnsahCustomFontLoaded(): Promise<string | null> {
  const rec = await readFontRecord();
  if (!rec) return null;
  if (!activeFontFace) {
    try {
      const face = new FontFace(CUSTOM_FAMILY_NAME, rec.buffer.slice(0));
      const loaded = await face.load();
      document.fonts.add(loaded);
      activeFontFace = loaded;
    } catch {
      return null;
    }
  }
  return rec.name;
}

function clearCustomFontFace(): void {
  if (activeFontFace && typeof document !== 'undefined' && document.fonts) {
    try {
      document.fonts.delete(activeFontFace);
    } catch {
      // Ignore removal errors
    }
  }
  activeFontFace = null;
}

export function ensurePresetFontLink(font: PresetArabicFont): void {
  if (typeof document === 'undefined') return;
  if (loadedPresetIds.has(font.id)) return;
  const linkId = `ansah-gfont-${font.id}`;
  if (document.getElementById(linkId)) {
    loadedPresetIds.add(font.id);
    return;
  }
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${font.googleFamilyParam}&display=swap`;
  document.head.appendChild(link);
  loadedPresetIds.add(font.id);
}

export function preloadAllPresetFontLinks(): void {
  for (const font of PRESET_ARABIC_FONTS) {
    ensurePresetFontLink(font);
  }
}

function applyPresetFontToRoot(font: PresetArabicFont): void {
  clearCustomFontFace();
  ensurePresetFontLink(font);
  if (font.id === 'noto-naskh-arabic') {
    setAnsahArabicFontOnly(DEFAULT_ARABIC_FONT_STACK);
  } else {
    setAnsahArabicFontOnly(`"${font.family}", ${DEFAULT_ARABIC_FONT_STACK}`);
  }
}

export async function selectPresetArabicFont(fontId: string): Promise<string | null> {
  const font = PRESET_ARABIC_FONTS.find((f) => f.id === fontId);
  if (!font) return null;

  await deleteFontRecord();
  applyPresetFontToRoot(font);

  if (font.id === 'noto-naskh-arabic') {
    savePresetFontId(null);
    return null;
  }

  savePresetFontId(font.id);
  // منتظر می‌مانیم تا فونت آماده شود (بدون متوقف کردن برنامه در حالت آفلاین)
  if (typeof document !== 'undefined' && document.fonts?.load) {
    try {
      await Promise.race([
        document.fonts.load(`400 18px "${font.family}"`),
        new Promise((resolve) => window.setTimeout(resolve, 1800)),
      ]);
    } catch {
      // Fallback gracefully when offline
    }
  }
  return font.label;
}

async function registerBufferAsActiveFont(buffer: ArrayBuffer): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) {
    throw new Error('مرورگر شما از بارگذاری فونت سفارشی پشتیبانی نمی‌کند.');
  }
  const face = new FontFace(CUSTOM_FAMILY_NAME, buffer.slice(0));
  const loaded = await face.load();

  clearCustomFontFace();
  document.fonts.add(loaded);
  activeFontFace = loaded;
  setAnsahArabicFontOnly(`"${CUSTOM_FAMILY_NAME}", ${DEFAULT_ARABIC_FONT_STACK}`);
}

export function applyDefaultArabicFont(): void {
  clearCustomFontFace();
  setAnsahArabicFontOnly(DEFAULT_ARABIC_FONT_STACK);
}

export async function restoreSavedCustomFont(): Promise<string | null> {
  // اولویت با فونت سفارشی آپلودشده (.otf/.ttf)، سپس فونت پیش‌فرض انتخاب‌شده از لیست
  const rec = await readFontRecord();
  if (rec) {
    try {
      await registerBufferAsActiveFont(rec.buffer);
      return rec.name;
    } catch {
      applyDefaultArabicFont();
      await deleteFontRecord();
    }
  }

  const presetId = readPresetFontId();
  if (presetId) {
    const preset = PRESET_ARABIC_FONTS.find((f) => f.id === presetId);
    if (preset) {
      applyPresetFontToRoot(preset);
      return preset.id === 'noto-naskh-arabic' ? null : preset.label;
    }
  }

  applyDefaultArabicFont();
  return null;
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

  savePresetFontId(null);
  const displayName = rawName.replace(/\.(otf|ttf)$/i, '').trim() || 'فونت سفارشی';
  try {
    await saveFontRecord({ name: displayName, buffer });
  } catch {
    // Font is already loaded for the current session even if storage fails
  }
  return displayName;
}

export async function resetToDefaultArabicFont(): Promise<void> {
  savePresetFontId(null);
  applyDefaultArabicFont();
  await deleteFontRecord();
}
