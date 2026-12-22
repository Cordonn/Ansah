export interface WordAnalysis {
  /** کلمه عربی با اعراب کامل */
  word: string;
  /** نقش دستوری در عربی و معادل فارسی */
  role: string;
  /** وضعیت نحوی و اعراب */
  syntax?: string;
  /** ساختار صرفی کلمه */
  morphology?: string;
  /** معنی دقیق فارسی همین کلمه (اختیاری) */
  meaning?: string;
}

export interface SentenceItem {
  /** جمله عربی با اعراب کامل */
  text: string;
  /** ترجمه روان فارسی */
  translation: string;
  /** تحلیل کلمه‌به‌کلمه به ترتیب از راست به چپ */
  words: WordAnalysis[];
}

export interface TopicItem {
  id: string;
  /** عنوان موضوع به عربی */
  titleAr: string;
  /** معادل فارسی موضوع */
  titleFa: string;
  /** نام فایل منبع در GitHub (در صورت دریافت از مخزن) */
  sourceFile?: string;
  /** آرایه جملات این موضوع */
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
 * هیچ موضوع یا جمله ثابتی داخل برنامه قرار ندارد؛
 * تمام موضوعات از طریق پوشه «موضوعات» مخزن GitHub کشیده و در localStorage ذخیره می‌شوند.
 */
export const TOPICS_DATA: TopicItem[] = [];
