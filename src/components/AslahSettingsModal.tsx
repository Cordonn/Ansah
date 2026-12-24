import { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Upload, X } from 'lucide-react';
import { toPersianDigits } from '../data/topics';
import {
  AslahSettings,
  DEFAULT_ASLAH_SETTINGS,
} from '../types/aslah';
import {
  PRESET_ARABIC_FONTS,
  ensurePresetFontLink,
  preloadAllPresetFontLinks,
} from '../utils/customFont';
import {
  MicPermissionState,
  clearAslahCustomFont,
  installAslahCustomFont,
} from '../utils/aslahAudioDb';
import { useRotatedScroll } from '../hooks/useRotatedScroll';

const BG_SWATCHES = [
  '#f8f5ee',
  '#ffffff',
  '#efe7d3',
  '#e7efe9',
  '#1c2220',
  '#111827',
];

const TEXT_SWATCHES = [
  '#1f1c18',
  '#1e293b',
  '#14532d',
  '#3f2718',
  '#e8e1d3',
  '#f1f5f9',
];

const THRESHOLD_COLOR_SWATCHES = [
  '#0f766e',
  '#b45309',
  '#1d4ed8',
  '#be123c',
  '#6d28d9',
  '#15803d',
];

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function AslahToggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 text-right">
        <span className="block text-xs font-bold text-[#143934]">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[11px] leading-snug text-[#426b64]">
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
          checked
            ? 'border-[#163d38] bg-[#163d38]'
            : 'border-[#bdd3cd] bg-[#d9e7e3]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-all duration-200 ${
            checked ? 'left-[22px]' : 'left-[2px]'
          }`}
        />
      </button>
    </div>
  );
}

interface AslahSettingsModalProps {
  settings: AslahSettings;
  isLandscape: boolean;
  isCssRotated: boolean;
  micPerm: MicPermissionState;
  onRequestMicPermission: () => Promise<MicPermissionState>;
  onChange: (next: AslahSettings) => void;
  onClose: () => void;
}

export function AslahSettingsModal({
  settings,
  isLandscape,
  isCssRotated,
  micPerm,
  onRequestMicPermission,
  onChange,
  onClose,
}: AslahSettingsModalProps) {
  const [fontError, setFontError] = useState('');
  const [busyFont, setBusyFont] = useState(false);
  const [busyMic, setBusyMic] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useRotatedScroll(scrollRef, isCssRotated, true);

  useEffect(() => {
    preloadAllPresetFontLinks();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const update = (patch: Partial<AslahSettings>) =>
    onChange({ ...settings, ...patch });

  const handleFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyFont(true);
    setFontError('');
    try {
      const name = await installAslahCustomFont(file);
      update({ fontId: 'custom', customFontName: name });
    } catch (err) {
      setFontError(
        err instanceof Error ? err.message : 'خطا در بارگذاری فونت.'
      );
    } finally {
      setBusyFont(false);
    }
  };

  const handlePickPresetFont = async (fontId: string) => {
    const font = PRESET_ARABIC_FONTS.find((f) => f.id === fontId);
    if (!font) return;
    setBusyFont(true);
    setFontError('');
    try {
      await clearAslahCustomFont();
      ensurePresetFontLink(font);
      update({ fontId: font.id, customFontName: null });
    } finally {
      setBusyFont(false);
    }
  };

  const scrollTouchClass = isCssRotated ? 'touch-auto' : 'touch-pan-y';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#061412]/60 backdrop-blur-[2px] ${
        isLandscape ? 'p-1.5' : 'p-3'
      }`}
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="تنظیمات کتاب"
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden bg-white text-right text-[#143934] shadow-2xl ${
          isLandscape
            ? 'h-[95%] max-h-[95%] max-w-3xl rounded-xl'
            : 'max-h-[88%] max-w-md rounded-2xl'
        }`}
      >
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#d5e4e0] ${
            isLandscape ? 'px-3 py-1.5' : 'px-4 py-3'
          }`}
        >
          <h2 className="text-sm font-bold text-[#143934] sm:text-base">
            تنظیمات اصلح
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_ASLAH_SETTINGS })}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#35625b] hover:bg-[#edf4f2]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>پیش‌فرض</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن تنظیمات"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#d5e4e0] text-[#35625b] hover:bg-[#edf4f2]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${scrollTouchClass} ${
            isLandscape ? 'p-2.5 pb-8' : 'p-3.5 pb-8'
          }`}
        >
          <div
            className={
              isLandscape
                ? 'grid grid-cols-2 items-start gap-2.5'
                : 'space-y-3.5'
            }
          >
            {/* ستون / بخش ۱: متن و ظاهر صفحه */}
            <section className="space-y-3 rounded-xl border border-[#dfebe8] bg-[#f6faf9] p-3">
              <h3 className="text-[11px] font-bold text-[#35625b]">
                ظاهر متن و صفحه
              </h3>

              {/* فونت */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#143934]">فونت</span>
                  <button
                    type="button"
                    disabled={busyFont}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-[#b9d2cb] bg-white px-2 text-[10.5px] font-medium text-[#143934] hover:bg-[#e8f2ef] disabled:opacity-50"
                  >
                    <Upload className="h-3 w-3" aria-hidden="true" />
                    <span>فایل .otf/.ttf</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".otf,.ttf"
                    onChange={(e) => void handleFontFile(e)}
                    className="hidden"
                  />
                </div>
                <select
                  value={settings.fontId}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      void handlePickPresetFont(e.target.value);
                    }
                  }}
                  aria-label="انتخاب فونت کتاب"
                  className="h-8 w-full rounded-lg border border-[#c3d9d3] bg-white px-2 text-xs text-[#143934] focus:border-[#143934] focus:outline-none"
                >
                  {settings.fontId === 'custom' && settings.customFontName && (
                    <option value="custom">
                      فونت سفارشی: {settings.customFontName}
                    </option>
                  )}
                  {PRESET_ARABIC_FONTS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label} ({font.styleTag})
                    </option>
                  ))}
                </select>
                {fontError && (
                  <p className="text-[10.5px] text-[#991b1b]">{fontError}</p>
                )}
              </div>

              {/* اندازه فونت */}
              <div className="space-y-1 border-t border-[#dfebe8] pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#143934]">اندازه فونت</span>
                  <span className="text-[11px] text-[#35625b] tabular-nums">
                    {toPersianDigits(settings.fontSizePx)}
                  </span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={44}
                  step={1}
                  value={settings.fontSizePx}
                  onChange={(e) => update({ fontSizePx: Number(e.target.value) })}
                  className="w-full accent-[#163d38]"
                />
              </div>

              {/* فاصله پاراگراف‌ها */}
              <div className="space-y-1 border-t border-[#dfebe8] pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-[#143934]">
                    <span>فاصله پاراگراف‌ها</span>
                    <span className="text-[10px] font-medium text-[#426b64]">
                      (بر اساس فایل)
                    </span>
                  </span>
                  <span className="text-[11px] text-[#35625b] tabular-nums">
                    {toPersianDigits(settings.paragraphGapEm.toFixed(1))}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3.5}
                  step={0.1}
                  value={settings.paragraphGapEm}
                  onChange={(e) =>
                    update({ paragraphGapEm: Number(e.target.value) })
                  }
                  className="w-full accent-[#163d38]"
                />
              </div>

              {/* فاصله سطر */}
              <div className="space-y-1 border-t border-[#dfebe8] pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#143934]">فاصله سطر</span>
                  <span className="text-[11px] text-[#35625b] tabular-nums">
                    {toPersianDigits(settings.lineHeight.toFixed(2))}
                  </span>
                </div>
                <input
                  type="range"
                  min={1.1}
                  max={3.5}
                  step={0.05}
                  value={settings.lineHeight}
                  onChange={(e) =>
                    update({ lineHeight: Number(e.target.value) })
                  }
                  className="w-full accent-[#163d38]"
                />
              </div>

              {/* عرض هر سطر */}
              <div className="space-y-1 border-t border-[#dfebe8] pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#143934]">عرض هر سطر</span>
                  <span className="text-[11px] text-[#35625b] tabular-nums">
                    {toPersianDigits(settings.lineWidthPercent)}٪
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={300}
                  step={5}
                  value={settings.lineWidthPercent}
                  onChange={(e) =>
                    update({ lineWidthPercent: Number(e.target.value) })
                  }
                  className="w-full accent-[#163d38]"
                />
              </div>

              {/* رنگ پس‌زمینه */}
              <div className="space-y-1.5 border-t border-[#dfebe8] pt-2.5">
                <span className="block text-xs font-bold text-[#143934]">
                  رنگ پس‌زمینه
                </span>
                <div className="flex items-center gap-1.5">
                  {BG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => update({ bgColor: hex })}
                      style={{ backgroundColor: hex }}
                      aria-label={`پس‌زمینه ${hex}`}
                      className={`h-6 w-6 shrink-0 cursor-pointer rounded-full border ${
                        settings.bgColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-[#163d38] ring-2 ring-[#163d38]/40'
                          : 'border-[#cbd5e1]'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={settings.bgColor}
                    onChange={(e) => update({ bgColor: e.target.value })}
                    aria-label="انتخاب رنگ پس‌زمینه دلخواه"
                    className="h-6 w-8 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                  />
                </div>
              </div>

              {/* رنگ نوشته */}
              <div className="space-y-1.5 border-t border-[#dfebe8] pt-2.5">
                <span className="block text-xs font-bold text-[#143934]">
                  رنگ نوشته
                </span>
                <div className="flex items-center gap-1.5">
                  {TEXT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => update({ textColor: hex })}
                      style={{ backgroundColor: hex }}
                      aria-label={`رنگ نوشته ${hex}`}
                      className={`h-6 w-6 shrink-0 cursor-pointer rounded-full border ${
                        settings.textColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-[#163d38] ring-2 ring-[#163d38]/40'
                          : 'border-[#cbd5e1]'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    value={settings.textColor}
                    onChange={(e) => update({ textColor: e.target.value })}
                    aria-label="انتخاب رنگ نوشته دلخواه"
                    className="h-6 w-8 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                  />
                </div>
              </div>
            </section>

            {/* ستون / بخش ۲: ضبط صوت و ترازبندی */}
            <section className="space-y-3 rounded-xl border border-[#dfebe8] bg-[#f6faf9] p-3">
              <h3 className="text-[11px] font-bold text-[#35625b]">
                تنظیمات ضبط و صوت
              </h3>

              {/* وضعیت و درخواست دسترسی میکروفون */}
              <div className="space-y-2 rounded-lg border border-[#d5e4e0] bg-white p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#143934]">
                    <Mic className="h-3.5 w-3.5 text-[#35625b]" aria-hidden="true" />
                    <span>دسترسی میکروفون</span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                      micPerm === 'granted'
                        ? 'bg-[#dcfce7] text-[#166534]'
                        : micPerm === 'denied'
                          ? 'bg-[#fee2e2] text-[#991b1b]'
                          : 'bg-[#fef3c7] text-[#92400e]'
                    }`}
                  >
                    {micPerm === 'granted'
                      ? 'فعال'
                      : micPerm === 'denied'
                        ? 'مسدود / رد شده'
                        : micPerm === 'unsupported'
                          ? 'پشتیبانی نمی‌شود'
                          : 'در انتظار اجازه'}
                  </span>
                </div>

                {micPerm !== 'granted' && micPerm !== 'unsupported' && (
                  <button
                    type="button"
                    disabled={busyMic}
                    onClick={async () => {
                      setBusyMic(true);
                      try {
                        await onRequestMicPermission();
                      } finally {
                        setBusyMic(false);
                      }
                    }}
                    className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#163d38] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#102c28] disabled:opacity-60"
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {micPerm === 'denied' ? 'درخواست مجدد اجازه میکروفون' : 'درخواست دسترسی میکروفون'}
                    </span>
                  </button>
                )}

                {micPerm === 'denied' && (
                  <p className="text-[10.5px] leading-relaxed text-[#7f1d1d]">
                    اگر پنجره اجازه باز نشد، در گوشی (HyperOS / اندروید) به مسیر تنظیمات ← برنامه‌ها ← مدیریت برنامه‌ها ← انسه ← مجوزها بروید و میکروفون را روی «مجاز» بگذارید.
                  </p>
                )}
              </div>

              {/* پخش روی آیکون صوت یا پنهان */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#143934]">
                  تنظیمات پخش روی آیکون صوت
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-0.5">
                  <button
                    type="button"
                    onClick={() => update({ playbackVisibility: 'visible' })}
                    aria-pressed={settings.playbackVisibility === 'visible'}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      settings.playbackVisibility === 'visible'
                        ? 'bg-[#163d38] text-white'
                        : 'text-[#35625b] hover:text-[#143934]'
                    }`}
                  >
                    روی آیکون صوت
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ playbackVisibility: 'hidden' })}
                    aria-pressed={settings.playbackVisibility === 'hidden'}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      settings.playbackVisibility === 'hidden'
                        ? 'bg-[#163d38] text-white'
                        : 'text-[#35625b] hover:text-[#143934]'
                    }`}
                  >
                    پنهان (دوبار کلیک)
                  </button>
                </div>
              </div>

              {/* تعیین آستانه */}
              <div className="border-t border-[#dfebe8] pt-2.5">
                <AslahToggle
                  label="تعیین آستانه"
                  description="دو خط موازی رنگی در دو طرف صوت نمایش داده می‌شود تا با جابه‌جایی و قفل کردن، محدوده را مشخص کنید."
                  checked={settings.thresholdEnabled}
                  onChange={(next) => update({ thresholdEnabled: next })}
                />
              </div>

              {/* طول تراز */}
              <div className="space-y-1.5 border-t border-[#dfebe8] pt-2.5">
                <span className="block text-xs font-bold text-[#143934]">
                  طول تراز
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-0.5">
                  <button
                    type="button"
                    onClick={() => update({ thresholdLengthMode: 'text-width' })}
                    aria-pressed={settings.thresholdLengthMode === 'text-width'}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      settings.thresholdLengthMode === 'text-width'
                        ? 'bg-[#163d38] text-white'
                        : 'text-[#35625b] hover:text-[#143934]'
                    }`}
                  >
                    هم‌اندازه عرض متن
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ thresholdLengthMode: 'manual' })}
                    aria-pressed={settings.thresholdLengthMode === 'manual'}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      settings.thresholdLengthMode === 'manual'
                        ? 'bg-[#163d38] text-white'
                        : 'text-[#35625b] hover:text-[#143934]'
                    }`}
                  >
                    تنظیم دستی از وسط
                  </button>
                </div>
                {settings.thresholdLengthMode === 'manual' && (
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[11px] text-[#35625b]">
                      <span>طول خط</span>
                      <span className="tabular-nums">
                        {toPersianDigits(settings.thresholdManualWidthPercent)}٪
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={300}
                      step={5}
                      value={settings.thresholdManualWidthPercent}
                      onChange={(e) =>
                        update({
                          thresholdManualWidthPercent: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#163d38]"
                    />
                  </div>
                )}
              </div>

              {/* رنگ‌بندی */}
              <div className="space-y-1.5 border-t border-[#dfebe8] pt-2.5">
                <span className="block text-xs font-bold text-[#143934]">
                  رنگ‌بندی تراز
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-0.5">
                  <button
                    type="button"
                    onClick={() => update({ thresholdColorMode: 'random' })}
                    aria-pressed={settings.thresholdColorMode === 'random'}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      settings.thresholdColorMode === 'random'
                        ? 'bg-[#163d38] text-white'
                        : 'text-[#35625b] hover:text-[#143934]'
                    }`}
                  >
                    تصادفی
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ thresholdColorMode: 'manual' })}
                    aria-pressed={settings.thresholdColorMode === 'manual'}
                    className={`h-8 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
                      settings.thresholdColorMode === 'manual'
                        ? 'bg-[#163d38] text-white'
                        : 'text-[#35625b] hover:text-[#143934]'
                    }`}
                  >
                    انتخاب دستی
                  </button>
                </div>
                {settings.thresholdColorMode === 'manual' && (
                  <div className="flex items-center gap-1.5 pt-1">
                    {THRESHOLD_COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => update({ thresholdManualColor: hex })}
                        style={{ backgroundColor: hex }}
                        aria-label={`رنگ تراز ${hex}`}
                        className={`h-6 w-6 shrink-0 cursor-pointer rounded-full border ${
                          settings.thresholdManualColor.toLowerCase() ===
                          hex.toLowerCase()
                            ? 'border-[#163d38] ring-2 ring-[#163d38]/40'
                            : 'border-[#cbd5e1]'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={settings.thresholdManualColor}
                      onChange={(e) =>
                        update({ thresholdManualColor: e.target.value })
                      }
                      aria-label="انتخاب رنگ دستی خط تراز"
                      className="h-6 w-8 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                    />
                  </div>
                )}
              </div>

              {/* هاله بین دو خط */}
              <div className="border-t border-[#dfebe8] pt-2.5">
                <AslahToggle
                  label="هاله بین دو خط"
                  checked={settings.thresholdHaloEnabled}
                  onChange={(next) => update({ thresholdHaloEnabled: next })}
                />
              </div>

              {/* ضخامت خط تراز */}
              <div className="space-y-1 border-t border-[#dfebe8] pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#143934]">ضخامت خط تراز</span>
                  <span className="text-[11px] text-[#35625b] tabular-nums">
                    {toPersianDigits(settings.thresholdThicknessPx)}px
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={settings.thresholdThicknessPx}
                  onChange={(e) =>
                    update({ thresholdThicknessPx: Number(e.target.value) })
                  }
                  className="w-full accent-[#163d38]"
                />
              </div>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}
