import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Type, Upload, X } from 'lucide-react';
import {
  DEFAULT_ARABIC_FONT_LABEL,
  installCustomFontFile,
  resetToDefaultArabicFont,
} from '../utils/customFont';

interface FontSettingsControlProps {
  activeFontName: string | null;
  onFontChange: (name: string | null) => void;
}

export function FontSettingsControl({
  activeFontName,
  onFontChange,
}: FontSettingsControlProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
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

  return (
    <div ref={wrapRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={() => {
          setError('');
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label="تنظیم فونت برنامه"
        title="تنظیم فونت کل برنامه"
        className="inline-flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[#d8b44c]/40 bg-white/10 px-2.5 text-xs font-medium text-white transition-colors hover:border-[#d8b44c]/75 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d8b44c]/70"
      >
        <Type className="h-3.5 w-3.5 text-[#f0d88b]" aria-hidden="true" />
        <span>فونت</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="تنظیم فونت کل برنامه"
          className="fixed inset-x-3 top-14 z-50 mx-auto max-w-[268px] rounded-xl border border-[#cddaf2] bg-white p-3 text-right text-[#16388f] shadow-xl shadow-[#08153d]/30 sm:absolute sm:inset-x-auto sm:top-full sm:left-0 sm:mt-1.5 sm:w-64 sm:max-w-none"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#e6edf9] pb-1.5">
            <span className="text-xs font-bold text-[#16388f]">فونت کل برنامه</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="بستن تنظیم فونت"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#647bb3] hover:bg-[#f2f6fd] hover:text-[#16388f]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <p className="mb-2 truncate text-[11px] text-[#4560a3]">
            فعال:{' '}
            <strong className="font-semibold text-[#16388f]">
              {activeFontName || DEFAULT_ARABIC_FONT_LABEL}
            </strong>
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".otf,.ttf"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#16388f] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1e48b3] disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>انتخاب فونت (.otf / .ttf)</span>
            </button>

            <button
              type="button"
              disabled={busy || !activeFontName}
              onClick={() => void handleReset()}
              className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#cddaf2] bg-[#f8faff] px-3 text-xs font-medium text-[#16388f] transition-colors hover:bg-[#eef3fc] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حالت پیش‌فرض</span>
            </button>
          </div>

          {error && (
            <p className="mt-2 rounded-md border border-[#fecaca] bg-[#fef2f2] px-2 py-1.5 text-[11px] leading-snug text-[#991b1b]">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
