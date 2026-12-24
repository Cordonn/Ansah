import { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, Type, Upload, X } from 'lucide-react';
import {
  DEFAULT_ARABIC_FONT_LABEL,
  DEFAULT_PERSIAN_FONT_STACK,
  PRESET_ARABIC_FONTS,
  installCustomFontFile,
  preloadAllPresetFontLinks,
  resetToDefaultArabicFont,
  selectPresetArabicFont,
} from '../utils/customFont';
import { useRotatedScroll } from '../hooks/useRotatedScroll';
import { toPersianDigits } from '../data/topics';

interface FontSettingsControlProps {
  activeFontName: string | null;
  isLandscape?: boolean;
  isCssRotated?: boolean;
  onFontChange: (name: string | null) => void;
}

export function FontSettingsControl({
  activeFontName,
  isLandscape = false,
  isCssRotated = false,
  onFontChange,
}: FontSettingsControlProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  useRotatedScroll(listScrollRef, isCssRotated && open, open);

  useEffect(() => {
    if (!open) return;
    preloadAllPresetFontLinks();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setError('');
    try {
      const name = await installCustomFontFile(file);
      onFontChange(name);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'خطا در بارگذاری فایل فونت.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSelectPreset = async (fontId: string) => {
    setBusy(true);
    setError('');
    try {
      const label = await selectPresetArabicFont(fontId);
      onFontChange(label);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setError('');
    try {
      await resetToDefaultArabicFont();
      onFontChange(null);
    } finally {
      setBusy(false);
    }
  };

  const scrollTouchClass = isCssRotated ? 'touch-auto' : 'touch-pan-y';

  return (
    <div className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => {
          setError('');
          setOpen(true);
        }}
        aria-expanded={open}
        aria-label="فونت بخش انسه"
        title="تنظیم فونت بخش انسه"
        className="inline-flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#d8b44c]/40 bg-white/10 px-2.5 text-xs font-medium text-white transition-colors hover:border-[#d8b44c]/75 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b44c]/70"
      >
        <Type className="h-3.5 w-3.5 text-[#f0d88b]" aria-hidden="true" />
        <span>فونت</span>
      </button>

      {open && (
        <div
          style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-[#08153d]/60 backdrop-blur-[2px] ${
            isLandscape ? 'p-1.5' : 'p-3'
          }`}
          onClick={() => setOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="انتخاب فونت بخش انسه"
            onClick={(e) => e.stopPropagation()}
            style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
            className={`flex w-full flex-col overflow-hidden bg-white text-right text-[#16388f] shadow-2xl shadow-[#08153d]/45 ${
              isLandscape
                ? 'h-[95%] max-h-[95%] max-w-3xl rounded-xl'
                : 'max-h-[86%] max-w-md rounded-2xl'
            }`}
          >
            <div
              className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#dbe4f5] ${
                isLandscape ? 'px-3.5 py-2' : 'px-4 py-3'
              }`}
            >
              <div className="min-w-0">
                <h2 className="flex items-center gap-1.5 text-base font-bold text-[#16388f]">
                  <Type className="h-4.5 w-4.5 shrink-0 text-[#16388f]" aria-hidden="true" />
                  <span>فونت‌های انسه</span>
                </h2>
                <p className="truncate text-xs text-[#4560a3]">
                  فعال:{' '}
                  <strong className="font-semibold text-[#16388f]">
                    {activeFontName || DEFAULT_ARABIC_FONT_LABEL}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="بستن تنظیم فونت"
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#dbe4f5] text-[#4560a3] transition-colors hover:bg-[#f2f6fd] hover:text-[#16388f]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className={`shrink-0 border-b border-[#e6edf9] bg-[#f8faff] ${
                isLandscape ? 'px-3 py-2' : 'px-3.5 py-2.5'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".otf,.ttf"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#16388f] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e48b3] disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>فونت از گوشی (.otf / .ttf)</span>
                </button>

                <button
                  type="button"
                  disabled={busy || !activeFontName}
                  onClick={() => void handleReset()}
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#cddaf2] bg-white px-2.5 text-xs font-medium text-[#16388f] transition-colors hover:bg-[#eef3fc] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>پیش‌فرض</span>
                </button>
              </div>

              {error && (
                <p className="mt-2 rounded-md border border-[#fecaca] bg-[#fef2f2] px-2.5 py-1.5 text-[11px] leading-snug text-[#991b1b]">
                  {error}
                </p>
              )}
            </div>

            <div
              ref={listScrollRef}
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${scrollTouchClass} ${
                isLandscape ? 'p-2.5 pb-8' : 'p-3 pb-6'
              }`}
            >
              <div className="mb-2.5 flex items-center justify-between text-xs font-medium text-[#546ba3]">
                <span>فونت‌های فارسی و عربی</span>
                <span className="tabular-nums">
                  {toPersianDigits(PRESET_ARABIC_FONTS.length)} فونت
                </span>
              </div>

              <div
                className={`grid gap-2 ${
                  isLandscape ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {PRESET_ARABIC_FONTS.map((font) => {
                  const isActive =
                    font.id === 'noto-naskh-arabic'
                      ? !activeFontName
                      : activeFontName === font.label;

                  return (
                    <button
                      key={font.id}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSelectPreset(font.id)}
                      aria-pressed={isActive}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-right transition-colors disabled:opacity-60 ${
                        isActive
                          ? 'border-[#16388f] bg-[#eef3fc] shadow-xs'
                          : 'border-[#dbe4f5] bg-white hover:border-[#adc2eb] hover:bg-[#f8faff]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#16388f]">
                            {font.label}
                          </span>
                          <span className="shrink-0 text-[11px] font-medium text-[#647bb3]">
                            ({font.styleTag})
                          </span>
                        </div>
                        <span
                          lang="ar"
                          style={{
                            fontFamily: `"${font.family}", "Noto Naskh Arabic", serif`,
                            fontSynthesisWeight: 'none',
                          }}
                          className="mt-0.5 block truncate text-lg font-normal leading-relaxed text-[#1e3a8a]"
                        >
                          بِسْمِ اللَّهِ الرَّحْمٰنِ — سلام فارسی
                        </span>
                      </div>

                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          isActive
                            ? 'border-[#16388f] bg-[#16388f] text-white'
                            : 'border-[#cddaf2] bg-white text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
