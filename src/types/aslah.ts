import { GitHubConfig } from '../data/topics';

export type AslahPlaybackVisibility = 'visible' | 'hidden';
export type AslahPlaybackLayout = 'horizontal' | 'vertical';
export type AslahThresholdLengthMode = 'text-width' | 'manual';
export type AslahThresholdColorMode = 'random' | 'manual';

export interface AslahBookItem {
  id: string;
  /** عنوان دقیقاً برگرفته از نام فایل TXT (بدون پسوند) */
  title: string;
  sourceFile: string;
  content: string;
  fetchedAt: number;
}

export interface GitHubBookFile {
  name: string;
  path: string;
  downloadUrl?: string;
}

export interface AslahDwellPosition {
  scrollTop: number;
  paragraphIndex: number;
  offsetInParagraph: number;
  ratio: number;
  panX?: number;
  panY?: number;
  zoom?: number;
  updatedAt: number;
}

export interface AslahVoiceNote {
  id: string;
  bookId: string;
  /** محل عمودی اتصال آیکون صوت روی متن */
  paragraphIndex: number;
  /** فاصله عمودی از ابتدای پاراگراف (px) */
  offsetY: number;
  /** مکانfallback بر حسب کل ارتفاع کانتینر (px) */
  fallbackY: number;
  /** موقعیت افقی آزاد در بوم بی‌نهایت نسبت به مرکز متن (در صورت فعال بودن حالت قرارگیری آزاد) */
  freeWorldX?: number;
  /** مدت ضبط به ثانیه */
  durationSec: number;
  /** رنگ اختصاصی خط تراز و هاله */
  color: string;
  /** آیا در زمان ایجاد/نمایش، آستانه دوخطی فعال است؟ */
  hasThreshold: boolean;
  /** فاصله خط بالا از مرکز آیکون صوت (منفی یعنی بالاتر) */
  topOffsetPx: number;
  /** فاصله خط پایین از مرکز آیکون صوت (مثبت یعنی پایین‌تر) */
  bottomOffsetPx: number;
  /** جابه‌جایی اضافی هر دو خط به بالا/پایین نسبت به مرکز آیکون صوت */
  bandShiftPx: number;
  /** قفل بودن ترازبندی برای جلوگیری از جابه‌جایی تصادفی */
  isLocked: boolean;
  createdAt: number;
}

export interface AslahSettings {
  /** شناسه فونت از لیست فونت‌های پیش‌فرض یا 'custom' برای فایل آپلودی */
  fontId: string;
  /** نام فایل فونت آپلودشده در IndexedDB اختصاصی اصلح */
  customFontName: string | null;
  fontSizePx: number;
  /** ضخیم (Bold) کردن متن کتاب برای خوانایی بهتر */
  isBold: boolean;
  bgColor: string;
  textColor: string;
  paragraphGapEm: number;
  /** فاصله سطرها (line-height) */
  lineHeight: number;
  /** عرض هر سطر به درصد از عرض صفحه (40 تا 300) */
  lineWidthPercent: number;
  /** نمایش کنترل‌های پخش روی آیکون صوت یا پنهان (دوبار کلیک) */
  playbackVisibility: AslahPlaybackVisibility;
  /** چیدمان دکمه‌های پخش در حالت نمایش همیشگی: افقی یا عمودی (زیر آیکون) */
  playbackLayout: AslahPlaybackLayout;
  /** اندازه آیکون و کنترل‌های صوت (0.6 تا 2.2) */
  audioControlsScale: number;
  /** فاصله آیکون صوت از لبه متن (0 تا 260 px) */
  audioIconGapPx: number;
  /** قرارگیری آزاد آیکون صوت دقیقاً در محل نگه داشتن انگشت، بی‌توجه به متن */
  audioFreePlacement: boolean;
  /** تعیین آستانه دوخطی هنگام ضبط و روی صوت */
  thresholdEnabled: boolean;
  /** طول خط تراز: هم‌اندازه عرض متن یا دستی از وسط */
  thresholdLengthMode: AslahThresholdLengthMode;
  /** درصد طول خط تراز دستی (20 تا 300) */
  thresholdManualWidthPercent: number;
  /** رنگ‌بندی خطوط تراز: تصادفی یا دستی */
  thresholdColorMode: AslahThresholdColorMode;
  /** رنگ دستی خطوط تراز */
  thresholdManualColor: string;
  /** نمایش هاله کمرنگ بین دو خط */
  thresholdHaloEnabled: boolean;
  /** ضخامت خطوط تراز (px) */
  thresholdThicknessPx: number;
}

export const DEFAULT_ASLAH_GITHUB_CONFIG: GitHubConfig = {
  repo: 'Cordonn/Ansah',
  branch: 'main',
  folder: 'کتب',
};

export const ASLAH_RANDOM_THRESHOLD_COLORS = [
  '#0f766e',
  '#b45309',
  '#1d4ed8',
  '#be123c',
  '#6d28d9',
  '#15803d',
  '#0369a1',
  '#a16207',
];

export function pickRandomThresholdColor(previousColor?: string | null): string {
  const prev = (previousColor || '').trim().toLowerCase();
  const candidates = prev
    ? ASLAH_RANDOM_THRESHOLD_COLORS.filter((c) => c.toLowerCase() !== prev)
    : ASLAH_RANDOM_THRESHOLD_COLORS;
  const pool = candidates.length > 0 ? candidates : ASLAH_RANDOM_THRESHOLD_COLORS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}

export const DEFAULT_ASLAH_SETTINGS: AslahSettings = {
  fontId: 'amiri',
  customFontName: null,
  fontSizePx: 22,
  isBold: false,
  bgColor: '#f8f5ee',
  textColor: '#1f1c18',
  paragraphGapEm: 1.2,
  lineHeight: 1.95,
  lineWidthPercent: 86,
  playbackVisibility: 'hidden',
  playbackLayout: 'horizontal',
  audioControlsScale: 1,
  audioIconGapPx: 14,
  audioFreePlacement: false,
  thresholdEnabled: false,
  thresholdLengthMode: 'text-width',
  thresholdManualWidthPercent: 75,
  thresholdColorMode: 'random',
  thresholdManualColor: '#0f766e',
  thresholdHaloEnabled: true,
  thresholdThicknessPx: 2,
};

export const ASLAH_BOOKS_KEY = 'aslah_books_v1';
export const ASLAH_POSITIONS_KEY = 'aslah_positions_v1';
export const ASLAH_SETTINGS_KEY = 'aslah_settings_v1';
export const ASLAH_VOICE_NOTES_KEY = 'aslah_voice_notes_v1';
export const ASLAH_GITHUB_CFG_KEY = 'aslah_github_cfg_v1';

/**
 * استخراج عنوان کتاب منحصراً از نام فایل TXT:
 * حذف پسوند .txt و تبدیل خط‌تیره/آندرلاین به فاصله.
 */
export function formatBookTitleFromFileName(fileName: string): string {
  return String(fileName || '')
    .replace(/\.txt$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function loadAslahBooks(): AslahBookItem[] {
  try {
    const raw = window.localStorage.getItem(ASLAH_BOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (b): b is Record<string, unknown> =>
          Boolean(b) && typeof b === 'object' && typeof b.sourceFile === 'string' && typeof b.content === 'string'
      )
      .map((b) => {
        const sourceFile = String(b.sourceFile).trim();
        const title = formatBookTitleFromFileName(sourceFile) || sourceFile;
        return {
          id: String(b.id || `book:${sourceFile}`),
          title,
          sourceFile,
          content: String(b.content),
          fetchedAt: typeof b.fetchedAt === 'number' ? b.fetchedAt : Date.now(),
        };
      });
  } catch {
    return [];
  }
}

export function saveAslahBooks(books: AslahBookItem[]): void {
  try {
    window.localStorage.setItem(ASLAH_BOOKS_KEY, JSON.stringify(books));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAslahPositions(): Record<string, AslahDwellPosition> {
  try {
    const raw = window.localStorage.getItem(ASLAH_POSITIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, AslahDwellPosition> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object' && typeof (v as AslahDwellPosition).scrollTop === 'number') {
        out[k] = v as AslahDwellPosition;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveAslahPositions(positions: Record<string, AslahDwellPosition>): void {
  try {
    window.localStorage.setItem(ASLAH_POSITIONS_KEY, JSON.stringify(positions));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAslahSettings(): AslahSettings {
  try {
    const raw = window.localStorage.getItem(ASLAH_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ASLAH_SETTINGS };
    const p = JSON.parse(raw) as Partial<AslahSettings>;
    return {
      fontId: typeof p.fontId === 'string' && p.fontId.trim() ? p.fontId.trim() : DEFAULT_ASLAH_SETTINGS.fontId,
      customFontName: typeof p.customFontName === 'string' && p.customFontName.trim() ? p.customFontName.trim() : null,
      fontSizePx:
        typeof p.fontSizePx === 'number' && Number.isFinite(p.fontSizePx)
          ? Math.min(48, Math.max(13, Math.round(p.fontSizePx)))
          : DEFAULT_ASLAH_SETTINGS.fontSizePx,
      isBold: Boolean(p.isBold),
      bgColor: isValidHex(p.bgColor) ? p.bgColor.trim() : DEFAULT_ASLAH_SETTINGS.bgColor,
      textColor: isValidHex(p.textColor) ? p.textColor.trim() : DEFAULT_ASLAH_SETTINGS.textColor,
      paragraphGapEm:
        typeof p.paragraphGapEm === 'number' && Number.isFinite(p.paragraphGapEm)
          ? Math.min(3.5, Math.max(0, Number(p.paragraphGapEm.toFixed(2))))
          : DEFAULT_ASLAH_SETTINGS.paragraphGapEm,
      lineHeight:
        typeof p.lineHeight === 'number' && Number.isFinite(p.lineHeight)
          ? Math.min(3.5, Math.max(1.1, Number(p.lineHeight.toFixed(2))))
          : DEFAULT_ASLAH_SETTINGS.lineHeight,
      lineWidthPercent:
        typeof p.lineWidthPercent === 'number' && Number.isFinite(p.lineWidthPercent)
          ? Math.min(300, Math.max(38, Math.round(p.lineWidthPercent)))
          : DEFAULT_ASLAH_SETTINGS.lineWidthPercent,
      playbackVisibility: p.playbackVisibility === 'visible' ? 'visible' : 'hidden',
      playbackLayout: p.playbackLayout === 'vertical' ? 'vertical' : 'horizontal',
      audioControlsScale:
        typeof p.audioControlsScale === 'number' && Number.isFinite(p.audioControlsScale)
          ? Math.min(2.2, Math.max(0.6, Number(p.audioControlsScale.toFixed(2))))
          : DEFAULT_ASLAH_SETTINGS.audioControlsScale,
      audioIconGapPx:
        typeof p.audioIconGapPx === 'number' && Number.isFinite(p.audioIconGapPx)
          ? Math.min(260, Math.max(0, Math.round(p.audioIconGapPx)))
          : DEFAULT_ASLAH_SETTINGS.audioIconGapPx,
      audioFreePlacement: Boolean(p.audioFreePlacement),
      thresholdEnabled: Boolean(p.thresholdEnabled),
      thresholdLengthMode: p.thresholdLengthMode === 'manual' ? 'manual' : 'text-width',
      thresholdManualWidthPercent:
        typeof p.thresholdManualWidthPercent === 'number' && Number.isFinite(p.thresholdManualWidthPercent)
          ? Math.min(300, Math.max(18, Math.round(p.thresholdManualWidthPercent)))
          : DEFAULT_ASLAH_SETTINGS.thresholdManualWidthPercent,
      thresholdColorMode: p.thresholdColorMode === 'manual' ? 'manual' : 'random',
      thresholdManualColor: isValidHex(p.thresholdManualColor)
        ? p.thresholdManualColor.trim()
        : DEFAULT_ASLAH_SETTINGS.thresholdManualColor,
      thresholdHaloEnabled:
        typeof p.thresholdHaloEnabled === 'boolean'
          ? p.thresholdHaloEnabled
          : DEFAULT_ASLAH_SETTINGS.thresholdHaloEnabled,
      thresholdThicknessPx:
        typeof p.thresholdThicknessPx === 'number' && Number.isFinite(p.thresholdThicknessPx)
          ? Math.min(8, Math.max(1, Number(p.thresholdThicknessPx.toFixed(1))))
          : DEFAULT_ASLAH_SETTINGS.thresholdThicknessPx,
    };
  } catch {
    return { ...DEFAULT_ASLAH_SETTINGS };
  }
}

export function saveAslahSettings(settings: AslahSettings): void {
  try {
    window.localStorage.setItem(ASLAH_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAslahVoiceNotes(): AslahVoiceNote[] {
  try {
    const raw = window.localStorage.getItem(ASLAH_VOICE_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is AslahVoiceNote =>
        Boolean(n) && typeof n === 'object' && typeof n.id === 'string' && typeof n.bookId === 'string'
    );
  } catch {
    return [];
  }
}

export function saveAslahVoiceNotes(notes: AslahVoiceNote[]): void {
  try {
    window.localStorage.setItem(ASLAH_VOICE_NOTES_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAslahGitHubConfig(): GitHubConfig {
  try {
    const raw = window.localStorage.getItem(ASLAH_GITHUB_CFG_KEY);
    if (!raw) return { ...DEFAULT_ASLAH_GITHUB_CONFIG };
    const parsed = JSON.parse(raw) as Partial<GitHubConfig>;
    return {
      repo: typeof parsed.repo === 'string' && parsed.repo.trim() ? parsed.repo.trim() : DEFAULT_ASLAH_GITHUB_CONFIG.repo,
      branch: typeof parsed.branch === 'string' && parsed.branch.trim() ? parsed.branch.trim() : DEFAULT_ASLAH_GITHUB_CONFIG.branch,
      folder: typeof parsed.folder === 'string' && parsed.folder.trim() ? parsed.folder.trim() : DEFAULT_ASLAH_GITHUB_CONFIG.folder,
    };
  } catch {
    return { ...DEFAULT_ASLAH_GITHUB_CONFIG };
  }
}

export interface AslahPreset {
  id: string;
  name: string;
  settings: AslahSettings;
  createdAt: number;
}

export const ASLAH_PRESETS_KEY = 'aslah_saved_presets_v1';
export const MAX_ASLAH_PRESETS = 5;

export function loadAslahPresets(): AslahPreset[] {
  try {
    const raw = window.localStorage.getItem(ASLAH_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is AslahPreset =>
          Boolean(p) &&
          typeof p === 'object' &&
          typeof p.id === 'string' &&
          typeof p.name === 'string' &&
          p.name.trim().length > 0 &&
          Boolean(p.settings) &&
          typeof p.settings === 'object'
      )
      .slice(0, MAX_ASLAH_PRESETS);
  } catch {
    return [];
  }
}

export function saveAslahPresets(presets: AslahPreset[]): void {
  try {
    window.localStorage.setItem(
      ASLAH_PRESETS_KEY,
      JSON.stringify(presets.slice(0, MAX_ASLAH_PRESETS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function saveAslahGitHubConfig(cfg: GitHubConfig): void {
  try {
    window.localStorage.setItem(ASLAH_GITHUB_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = isValidHex(hex) ? hex.slice(1) : '0f766e';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
