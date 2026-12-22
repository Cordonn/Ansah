export type ArrowKey = 'b' | 'r' | 'g';

export interface ArrowEntry {
  /** برچسب فلش (پیش‌فرض: نحو برای b، صرف برای r، معنی برای g) */
  label: string;
  /** مقدار نمایشی داخل فلش */
  value: string;
}

export interface WordArrows {
  /** آبی -> نحو */
  b: ArrowEntry;
  /** قرمز -> صرف */
  r: ArrowEntry;
  /** سبز -> معنی */
  g: ArrowEntry;
}

export interface WordItem {
  /** متن کلمه عربی (بدون رنگ خاص) */
  text: string;
  /** اطلاعات سه‌فلش تحلیلی کلمه */
  arrows: WordArrows;
}

export const ARROW_MISSING_TEXT = 'ثبت نشده';

/**
 * نگاشت قطعی فلش‌ها و رنگ آن‌ها:
 * - b -> آبی (blue) -> نحو
 * - r -> قرمز (red) -> صرف
 * - g -> سبز (green) -> معنی
 */
export const DEFAULT_ARROW_META: Record<
  ArrowKey,
  { label: string; color: string; textColor: string; subColor: string }
> = {
  b: { label: 'نحو', color: '#1d4ed8', textColor: '#1e40af', subColor: '#1d4ed8' },
  r: { label: 'صرف', color: '#b91c1c', textColor: '#991b1b', subColor: '#b91c1c' },
  g: { label: 'معنی', color: '#15803d', textColor: '#166534', subColor: '#15803d' },
};

export function makeEmptyArrows(): WordArrows {
  return {
    b: { label: DEFAULT_ARROW_META.b.label, value: '' },
    r: { label: DEFAULT_ARROW_META.r.label, value: '' },
    g: { label: DEFAULT_ARROW_META.g.label, value: '' },
  };
}

export interface SentenceItem {
  /** شناسه جمله */
  id: string | number;
  /** متن جمله عربی */
  arabic: string;
  /** معنی فارسی جمله */
  meaning: string;
  /** یادداشت اختیاری */
  note?: string;
  /** کلمات جداشده از جمله به همراه سه فلش تحلیلی (b/r/g) */
  words: WordItem[];
}

export interface TopicItem {
  /** شناسه داخلی موضوع (بر پایه نام فایل) */
  id: string;
  /** عنوان اصلی موضوع (از data.title یا data.topicTitle؛ فقط در نبودن آن از نام فایل) */
  title: string;
  /** رشته کامل ایموجی موضوع (از data.icon یا data.emoji، بدون برش/حذف) */
  icon?: string;
  /** سطح موضوع (اختیاری) */
  level?: string;
  /** نام فایل منبع در GitHub (در صورت دریافت از مخزن) */
  sourceFile?: string;
  /** آرایه غیرخالی جملات این موضوع */
  sentences: SentenceItem[];
}

export interface BookmarkRef {
  topicId: string;
  sentenceIndex: number;
}

export interface GitHubConfig {
  /** نام مخزن به فرمت user/repo */
  repo: string;
  /** شاخه (پیش‌فرض main) */
  branch: string;
  /** نام پوشه موضوعات (پیش‌فرض موضوعات) */
  folder: string;
}

export interface GitHubTopicFile {
  name: string;
  path: string;
  downloadUrl?: string;
  /** عنوان خوانده‌شده از داخل JSON (اختیاری) */
  title?: string;
  /** رشته کامل ایموجی خوانده‌شده از داخل JSON (اختیاری، بدون برش/حذف) */
  icon?: string;
}

/**
 * حذف حرکات (فتحه، کسره، ضمه، سکون، تنوین و تشدید) برای نمایش جمله عربی ساده
 */
export function stripDiacritics(text: string): string {
  return text.replace(/[\u064B-\u0652\u0670]/g, '');
}

/**
 * تبدیل ارقام لاتین به فارسی برای شمارنده‌ها
 */
export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

/**
 * ساخت عنوان خوانا از نام فایل JSON:
 * حذف پسوند .json، تبدیل خط‌تیره و آندرلاین به فاصله و پاکسازی فاصله‌های اضافی.
 */
export function formatTitleFromFileName(fileName: string): string {
  return String(fileName || '')
    .replace(/\.json$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * هیچ موضوع یا جمله ثابتی داخل برنامه قرار ندارد؛
 * تمام موضوعات از طریق پوشه «موضوعات» مخزن GitHub کشیده و در localStorage ذخیره می‌شوند.
 */
export const TOPICS_DATA: TopicItem[] = [];
