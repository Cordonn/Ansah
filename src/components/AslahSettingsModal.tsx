import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../data/topics';
import {
  AslahPreset,
  AslahSettings,
  DEFAULT_ASLAH_SETTINGS,
  MAX_ASLAH_PRESETS,
  loadAslahPresetSlots,
  saveAslahPresetSlots,
} from '../types/aslah';
import {
  DEFAULT_PERSIAN_FONT_STACK,
  PRESET_ARABIC_FONTS,
  ensureAnsahCustomFontLoaded,
  ensurePresetFontLink,
  getAnsahCustomFontName,
  preloadAllPresetFontLinks,
} from '../utils/customFont';
import {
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
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0 text-right">
        <span className="block text-sm font-bold text-[#143934]">{label}</span>
        {description && (
          <span className="mt-0.5 block text-xs leading-snug text-[#4d756e]">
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
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
          checked
            ? 'border-[#163d38] bg-[#163d38]'
            : 'border-[#bdd3cd] bg-[#d9e7e3]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-all duration-200 ${
            checked ? 'left-[22px]' : 'left-[2px]'
          }`}
        />
      </button>
    </div>
  );
}

interface SliderRowProps {
  label: string;
  sublabel?: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

function SliderRow({
  label,
  sublabel,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-semibold text-[#143934]">
          <span>{label}</span>
          {sublabel && (
            <span className="text-xs font-medium text-[#527a73]">
              ({sublabel})
            </span>
          )}
        </span>
        <span className="text-[13px] font-semibold text-[#35625b] tabular-nums">
          {valueLabel}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer accent-[#163d38]"
      />
    </div>
  );
}

interface SectionCardProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function SectionCard({ icon, title, children }: SectionCardProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#b9cec8] bg-white shadow-sm">
      <h3 className="flex items-center gap-2 border-b border-[#d0e1dc] bg-[#edf5f3] px-4 py-2.5 text-sm font-bold text-[#143934]">
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#163d38]/10 text-[#163d38]">
          {icon}
        </span>
        <span>{title}</span>
      </h3>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

interface AslahSettingsModalProps {
  settings: AslahSettings;
  orientation: 'portrait' | 'landscape';
  isLandscape: boolean;
  isCssRotated: boolean;
  onOrientationChange: (next: 'portrait' | 'landscape') => void;
  onChange: (next: AslahSettings) => void;
  onClose: () => void;
}

export function AslahSettingsModal({
  settings,
  orientation,
  isLandscape,
  isCssRotated,
  onOrientationChange,
  onChange,
  onClose,
}: AslahSettingsModalProps) {
  const [fontError, setFontError] = useState('');
  const [busyFont, setBusyFont] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [ansahCustomFontName, setAnsahCustomFontName] = useState<string | null>(
    null
  );

  // ۵ خانه ثابت حالت‌های ذخیره‌شده درست در سربرگ جلوی «تنظیمات اصلح»
  const [slots, setSlots] = useState<(AslahPreset | null)[]>(() =>
    loadAslahPresetSlots()
  );
  const [namingSlotIdx, setNamingSlotIdx] = useState<number | null>(null);
  const [presetNameDraft, setPresetNameDraft] = useState('');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [deleteModeSlotIdx, setDeleteModeSlotIdx] = useState<number | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const adjustTimerRef = useRef<number | null>(null);
  const holdSlotTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);

  useRotatedScroll(scrollRef, isCssRotated, true);

  useEffect(() => {
    preloadAllPresetFontLinks();
    void getAnsahCustomFontName().then((name) => {
      if (name) setAnsahCustomFontName(name);
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (namingSlotIdx !== null) {
          setNamingSlotIdx(null);
          setPresetNameDraft('');
        } else if (deleteModeSlotIdx !== null) {
          setDeleteModeSlotIdx(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteModeSlotIdx, namingSlotIdx, onClose]);

  useEffect(() => {
    return () => {
      if (adjustTimerRef.current !== null) {
        window.clearTimeout(adjustTimerRef.current);
      }
      if (holdSlotTimerRef.current !== null) {
        window.clearTimeout(holdSlotTimerRef.current);
      }
    };
  }, []);

  const flashPeekBehind = () => {
    setIsAdjusting(true);
    if (adjustTimerRef.current !== null) {
      window.clearTimeout(adjustTimerRef.current);
    }
    adjustTimerRef.current = window.setTimeout(() => {
      setIsAdjusting(false);
      adjustTimerRef.current = null;
    }, 650);
  };

  const update = (patch: Partial<AslahSettings>) => {
    flashPeekBehind();
    onChange({ ...settings, ...patch });
  };

  const clearHoldTimer = () => {
    if (holdSlotTimerRef.current !== null) {
      window.clearTimeout(holdSlotTimerRef.current);
      holdSlotTimerRef.current = null;
    }
  };

  const startSlotHold = (slotIdx: number) => {
    clearHoldTimer();
    holdTriggeredRef.current = false;
    holdSlotTimerRef.current = window.setTimeout(() => {
      holdTriggeredRef.current = true;
      setDeleteModeSlotIdx(slotIdx);
      holdSlotTimerRef.current = null;
    }, 420);
  };

  const handleConfirmSaveSlot = () => {
    if (namingSlotIdx === null) return;
    const cleanName = presetNameDraft.trim();
    if (!cleanName) return;
    const nextPreset: AslahPreset = {
      id: `ap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      slotIndex: namingSlotIdx,
      name: cleanName,
      settings: { ...settings },
      createdAt: Date.now(),
    };
    const nextSlots = [...slots];
    nextSlots[namingSlotIdx] = nextPreset;
    setSlots(nextSlots);
    saveAslahPresetSlots(nextSlots);
    setActivePresetId(nextPreset.id);
    setDeleteModeSlotIdx(null);
    setNamingSlotIdx(null);
    setPresetNameDraft('');
  };

  const handleApplyPreset = (preset: AslahPreset) => {
    flashPeekBehind();
    onChange({ ...DEFAULT_ASLAH_SETTINGS, ...preset.settings });
    setActivePresetId(preset.id);
  };

  const handleDeleteSlot = (slotIdx: number) => {
    const removed = slots[slotIdx];
    const nextSlots = [...slots];
    nextSlots[slotIdx] = null;
    setSlots(nextSlots);
    saveAslahPresetSlots(nextSlots);
    if (removed && activePresetId === removed.id) {
      setActivePresetId(null);
    }
    setDeleteModeSlotIdx(null);
  };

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

  const handlePickFont = async (fontId: string) => {
    if (fontId === 'ansah-custom') {
      setBusyFont(true);
      setFontError('');
      try {
        const name = await ensureAnsahCustomFontLoaded();
        if (name) {
          update({ fontId: 'ansah-custom', customFontName: name });
        }
      } finally {
        setBusyFont(false);
      }
      return;
    }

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
      style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
      className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-200 ${
        isAdjusting
          ? 'bg-transparent backdrop-blur-none'
          : 'bg-[#061412]/60 backdrop-blur-[2px]'
      } ${isLandscape ? 'p-1.5' : 'p-3'}`}
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="تنظیمات کتاب"
        style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
        onClick={(e) => {
          e.stopPropagation();
          if (deleteModeSlotIdx !== null) {
            setDeleteModeSlotIdx(null);
          }
        }}
        className={`flex w-full flex-col overflow-hidden bg-white text-right text-[#143934] shadow-2xl transition-opacity duration-200 ${
          isAdjusting ? 'opacity-20' : 'opacity-100'
        } ${
          isLandscape
            ? 'h-[95%] max-h-[95%] max-w-4xl rounded-xl'
            : 'max-h-[90%] max-w-lg rounded-2xl'
        }`}
      >
        {/* سربرگ با ۵ خانه ذخیره کوچک جلوی «تنظیمات اصلح» */}
        <header
          className={`shrink-0 border-b border-[#d5e4e0] bg-[#fcfefd] ${
            isLandscape ? 'px-3.5 py-2' : 'px-4 py-2.5'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className="shrink-0 text-base font-bold text-[#143934]">
                تنظیمات اصلح
              </h2>

              {/* ۵ خانه ثابت تنظیمات ذخیره‌شده */}
              <div
                aria-label="حالت‌های ذخیره‌شده"
                className="flex flex-wrap items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {Array.from({ length: MAX_ASLAH_PRESETS }, (_, idx) => {
                  const preset = slots[idx] ?? null;
                  if (!preset) {
                    const isNaming = namingSlotIdx === idx;
                    return (
                      <button
                        key={`empty-${idx}`}
                        type="button"
                        onClick={() => {
                          setDeleteModeSlotIdx(null);
                          setNamingSlotIdx(idx);
                          setPresetNameDraft('');
                        }}
                        aria-label={`ذخیره در خانه ${toPersianDigits(idx + 1)}`}
                        title="افزودن حالت جدید"
                        className={`inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-lg border border-dashed px-1.5 text-xs font-bold transition-colors ${
                          isNaming
                            ? 'border-[#163d38] bg-[#e6f1ee] text-[#143934]'
                            : 'border-[#8db0a7] bg-[#f4f9f7] text-[#35625b] hover:border-[#163d38] hover:bg-[#e8f2ef]'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    );
                  }

                  const isActive = activePresetId === preset.id;
                  const showDeleteX = deleteModeSlotIdx === idx;
                  return (
                    <div
                      key={preset.id}
                      className="relative inline-flex items-center gap-0.5"
                    >
                      <button
                        type="button"
                        onPointerDown={() => startSlotHold(idx)}
                        onPointerUp={clearHoldTimer}
                        onPointerLeave={clearHoldTimer}
                        onPointerCancel={clearHoldTimer}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setDeleteModeSlotIdx(idx);
                        }}
                        onClick={() => {
                          if (holdTriggeredRef.current) {
                            holdTriggeredRef.current = false;
                            return;
                          }
                          if (showDeleteX) {
                            setDeleteModeSlotIdx(null);
                            return;
                          }
                          handleApplyPreset(preset);
                        }}
                        title={`${preset.name} (برای نمایش ضربدر حذف، نگه دارید)`}
                        className={`inline-flex h-7 max-w-[92px] cursor-pointer select-none items-center rounded-lg border px-2 text-xs font-semibold transition-colors ${
                          isActive
                            ? 'border-[#163d38] bg-[#163d38] text-white'
                            : 'border-[#9ebcb4] bg-[#edf5f3] text-[#143934] hover:border-[#163d38]'
                        }`}
                      >
                        <span className="truncate">{preset.name}</span>
                      </button>

                      {showDeleteX && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSlot(idx);
                          }}
                          aria-label={`حذف ${preset.name}`}
                          title="حذف ذخیره"
                          className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b]"
                        >
                          <X className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  flashPeekBehind();
                  onChange({ ...DEFAULT_ASLAH_SETTINGS });
                }}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[#35625b] hover:bg-[#edf4f2]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>پیش‌فرض</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن تنظیمات"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[#d5e4e0] text-[#35625b] hover:bg-[#edf4f2]"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* فرم نام‌گذاری فقط وقتی روی + یک خانه خالی زده شود باز می‌شود */}
          {namingSlotIdx !== null && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleConfirmSaveSlot();
              }}
              onClick={(e) => e.stopPropagation()}
              className="mt-2 flex items-center gap-1.5 rounded-xl border border-[#b9cec8] bg-[#f4f9f7] p-1.5"
            >
              <input
                type="text"
                autoFocus
                maxLength={24}
                value={presetNameDraft}
                onChange={(e) => setPresetNameDraft(e.target.value)}
                placeholder={`نام خانه ${toPersianDigits(namingSlotIdx + 1)} را بنویسید...`}
                className="h-8 flex-1 min-w-0 rounded-lg border border-[#163d38]/40 bg-white px-2.5 text-sm text-[#143934] placeholder:text-[#7c9c96] focus:border-[#163d38] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!presetNameDraft.trim()}
                aria-label="ذخیره"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#163d38] text-white disabled:opacity-40"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setNamingSlotIdx(null);
                  setPresetNameDraft('');
                }}
                aria-label="انصراف"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#c3d9d3] bg-white text-[#35625b] hover:bg-[#edf4f2]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}
        </header>

        {/* بدنه مرتب با فونت فارسی ساده و بزرگ‌تر */}
        <div
          ref={scrollRef}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#e6eeec] ${scrollTouchClass} ${
            isLandscape ? 'p-3.5 pb-6' : 'p-3.5 pb-8'
          }`}
        >
          <div
            className={
              isLandscape
                ? 'grid grid-cols-2 items-start gap-3.5'
                : 'space-y-3.5'
            }
          >
            {/* ستون اول: جهت صفحه، متن و رنگ‌ها */}
            <div className="space-y-3.5">
              {/* جهت نمایش صفحه (دکمه واحد سوئیچ عمودی / افقی) */}
              <button
                type="button"
                onClick={() => {
                  flashPeekBehind();
                  onOrientationChange(
                    orientation === 'portrait' ? 'landscape' : 'portrait'
                  );
                }}
                aria-label={
                  orientation === 'portrait'
                    ? 'تغییر جهت صفحه به افقی'
                    : 'تغییر جهت صفحه به عمودی'
                }
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#b9cec8] bg-white px-4 py-3 shadow-sm transition-colors hover:bg-[#f4f9f7]"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#143934]">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#163d38]/10 text-[#163d38]">
                    <Smartphone
                      className={`h-4 w-4 transition-transform duration-300 ${
                        orientation === 'landscape' ? 'rotate-90' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                  <span>جهت صفحه</span>
                </div>
                <span className="inline-flex h-8 items-center rounded-lg bg-[#163d38] px-3.5 text-xs font-bold text-white">
                  {orientation === 'landscape' ? 'افقی' : 'عمودی'}
                </span>
              </button>

              {/* متن و چیدمان */}
              <SectionCard
                icon={<Type className="h-4 w-4" aria-hidden="true" />}
                title="متن و چیدمان"
              >
                {/* فونت و دکمه Bold */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#143934]">
                        فونت
                      </span>
                      <button
                        type="button"
                        aria-pressed={settings.isBold}
                        aria-label="ضخیم کردن متن"
                        title="ضخیم (Bold)"
                        onClick={() => update({ isBold: !settings.isBold })}
                        className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border text-sm font-extrabold transition-colors ${
                          settings.isBold
                            ? 'border-[#163d38] bg-[#163d38] text-white'
                            : 'border-[#b9d2cb] bg-white text-[#143934] hover:bg-[#e8f2ef]'
                        }`}
                      >
                        B
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busyFont}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#b9d2cb] bg-white px-2.5 text-xs font-medium text-[#143934] hover:bg-[#e8f2ef] disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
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
                        void handlePickFont(e.target.value);
                      }
                    }}
                    aria-label="انتخاب فونت کتاب"
                    className="h-10 w-full rounded-lg border border-[#c3d9d3] bg-white px-2.5 text-sm text-[#143934] focus:border-[#143934] focus:outline-none"
                  >
                    {settings.fontId === 'custom' && settings.customFontName && (
                      <option value="custom">
                        فونت سفارشی: {settings.customFontName}
                      </option>
                    )}
                    {ansahCustomFontName && (
                      <option value="ansah-custom">
                        فونت انسه: {ansahCustomFontName}
                      </option>
                    )}
                    {PRESET_ARABIC_FONTS.map((font) => (
                      <option key={font.id} value={font.id}>
                        {font.label} ({font.styleTag})
                      </option>
                    ))}
                  </select>
                  {fontError && (
                    <p className="text-xs text-[#991b1b]">{fontError}</p>
                  )}
                </div>

                <div className="space-y-3 border-t border-[#e3eeeb] pt-3">
                  <SliderRow
                    label="اندازه فونت"
                    valueLabel={toPersianDigits(settings.fontSizePx)}
                    min={14}
                    max={44}
                    step={1}
                    value={settings.fontSizePx}
                    onChange={(v) => update({ fontSizePx: v })}
                  />
                  <SliderRow
                    label="فاصله پاراگراف‌ها"
                    sublabel="بر اساس فایل"
                    valueLabel={toPersianDigits(settings.paragraphGapEm.toFixed(1))}
                    min={0}
                    max={3.5}
                    step={0.1}
                    value={settings.paragraphGapEm}
                    onChange={(v) => update({ paragraphGapEm: v })}
                  />
                  <SliderRow
                    label="فاصله سطر"
                    valueLabel={toPersianDigits(settings.lineHeight.toFixed(2))}
                    min={1.1}
                    max={3.5}
                    step={0.05}
                    value={settings.lineHeight}
                    onChange={(v) => update({ lineHeight: v })}
                  />
                  <SliderRow
                    label="عرض هر سطر"
                    valueLabel={`${toPersianDigits(settings.lineWidthPercent)}٪`}
                    min={40}
                    max={300}
                    step={5}
                    value={settings.lineWidthPercent}
                    onChange={(v) => update({ lineWidthPercent: v })}
                  />
                </div>
              </SectionCard>

              {/* رنگ صفحه و نوشته */}
              <SectionCard
                icon={<Palette className="h-4 w-4" aria-hidden="true" />}
                title="رنگ‌ها"
              >
                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#143934]">
                    پس‌زمینه
                  </span>
                  <div className="flex items-center gap-2">
                    {BG_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => update({ bgColor: hex })}
                        style={{ backgroundColor: hex }}
                        aria-label={`پس‌زمینه ${hex}`}
                        className={`h-7 w-7 shrink-0 cursor-pointer rounded-full border ${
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
                      className="h-7 w-9 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#e3eeeb] pt-2.5">
                  <span className="block text-sm font-semibold text-[#143934]">
                    رنگ نوشته
                  </span>
                  <div className="flex items-center gap-2">
                    {TEXT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => update({ textColor: hex })}
                        style={{ backgroundColor: hex }}
                        aria-label={`رنگ نوشته ${hex}`}
                        className={`h-7 w-7 shrink-0 cursor-pointer rounded-full border ${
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
                      className="h-7 w-9 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                    />
                  </div>
                </div>
              </SectionCard>
            </div>

            {/* ستون دوم: ضبط صوت و ترازبندی */}
            <div className="space-y-3.5">
              {/* صوت و پخش */}
              <SectionCard
                icon={<Volume2 className="h-4 w-4" aria-hidden="true" />}
                title="صوت و پخش"
              >
                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#143934]">
                    تنظیمات پخش روی آیکون صوت
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-1">
                    <button
                      type="button"
                      onClick={() => update({ playbackVisibility: 'visible' })}
                      aria-pressed={settings.playbackVisibility === 'visible'}
                      className={`h-9 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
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
                      className={`h-9 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                        settings.playbackVisibility === 'hidden'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      پنهان (دوبار کلیک)
                    </button>
                  </div>

                  {settings.playbackVisibility === 'visible' && (
                    <div className="pt-1.5">
                      <span className="mb-1.5 block text-xs font-semibold text-[#35625b]">
                        چیدمان دکمه‌ها
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-1">
                        <button
                          type="button"
                          onClick={() => update({ playbackLayout: 'horizontal' })}
                          aria-pressed={settings.playbackLayout === 'horizontal'}
                          className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                            settings.playbackLayout === 'horizontal'
                              ? 'bg-[#163d38] text-white'
                              : 'text-[#35625b] hover:text-[#143934]'
                          }`}
                        >
                          افقی (کنار آیکون)
                        </button>
                        <button
                          type="button"
                          onClick={() => update({ playbackLayout: 'vertical' })}
                          aria-pressed={settings.playbackLayout === 'vertical'}
                          className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                            settings.playbackLayout === 'vertical'
                              ? 'bg-[#163d38] text-white'
                              : 'text-[#35625b] hover:text-[#143934]'
                          }`}
                        >
                          عمودی (زیر آیکون)
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#e3eeeb] pt-2.5">
                  <SliderRow
                    label="اندازه آیکون و کنترل‌های صوت"
                    valueLabel={`${toPersianDigits(Math.round(settings.audioControlsScale * 100))}٪`}
                    min={0.6}
                    max={2.2}
                    step={0.05}
                    value={settings.audioControlsScale}
                    onChange={(v) => update({ audioControlsScale: v })}
                  />
                </div>

                <div className="border-t border-[#e3eeeb] pt-2.5">
                  <SliderRow
                    label="فاصله آیکون صوت از متن"
                    valueLabel={`${toPersianDigits(settings.audioIconGapPx)}px`}
                    min={0}
                    max={260}
                    step={2}
                    value={settings.audioIconGapPx}
                    onChange={(v) => update({ audioIconGapPx: v })}
                  />
                </div>

                <div className="border-t border-[#e3eeeb] pt-2.5">
                  <AslahToggle
                    label="قرارگیری آزاد آیکون صوت"
                    description="هر جا روی صفحه نگه دارید، بی‌توجه به متن دقیقاً همان‌جا ثبت می‌شود."
                    checked={settings.audioFreePlacement}
                    onChange={(next) => update({ audioFreePlacement: next })}
                  />
                </div>
              </SectionCard>

              {/* ترازبندی و هاله */}
              <SectionCard
                icon={<SlidersHorizontal className="h-4 w-4" aria-hidden="true" />}
                title="ترازبندی و هاله"
              >
                <AslahToggle
                  label="تعیین آستانه"
                  description="نمایش دو خط موازی رنگی برای مشخص کردن محدوده صوت."
                  checked={settings.thresholdEnabled}
                  onChange={(next) => update({ thresholdEnabled: next })}
                />

                <div className="border-t border-[#e3eeeb] pt-2.5">
                  <AslahToggle
                    label="هاله بین دو خط"
                    checked={settings.thresholdHaloEnabled}
                    onChange={(next) => update({ thresholdHaloEnabled: next })}
                  />
                </div>

                <div className="space-y-2 border-t border-[#e3eeeb] pt-2.5">
                  <span className="block text-sm font-semibold text-[#143934]">
                    طول تراز
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-1">
                    <button
                      type="button"
                      onClick={() => update({ thresholdLengthMode: 'text-width' })}
                      aria-pressed={settings.thresholdLengthMode === 'text-width'}
                      className={`h-9 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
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
                      className={`h-9 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                        settings.thresholdLengthMode === 'manual'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      تنظیم دستی از وسط
                    </button>
                  </div>
                  {settings.thresholdLengthMode === 'manual' && (
                    <div className="pt-1.5">
                      <SliderRow
                        label="طول خط"
                        valueLabel={`${toPersianDigits(settings.thresholdManualWidthPercent)}٪`}
                        min={20}
                        max={300}
                        step={5}
                        value={settings.thresholdManualWidthPercent}
                        onChange={(v) =>
                          update({ thresholdManualWidthPercent: v })
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-t border-[#e3eeeb] pt-2.5">
                  <span className="block text-sm font-semibold text-[#143934]">
                    رنگ‌بندی تراز
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-1">
                    <button
                      type="button"
                      onClick={() => update({ thresholdColorMode: 'random' })}
                      aria-pressed={settings.thresholdColorMode === 'random'}
                      className={`h-9 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                        settings.thresholdColorMode === 'random'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      تصادفی (متفاوت با قبلی)
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ thresholdColorMode: 'manual' })}
                      aria-pressed={settings.thresholdColorMode === 'manual'}
                      className={`h-9 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                        settings.thresholdColorMode === 'manual'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      انتخاب دستی
                    </button>
                  </div>
                  {settings.thresholdColorMode === 'manual' && (
                    <div className="flex items-center gap-2 pt-1">
                      {THRESHOLD_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => update({ thresholdManualColor: hex })}
                          style={{ backgroundColor: hex }}
                          aria-label={`رنگ تراز ${hex}`}
                          className={`h-7 w-7 shrink-0 cursor-pointer rounded-full border ${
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
                        className="h-7 w-9 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                      />
                    </div>
                  )}
                </div>

                <div className="border-t border-[#e3eeeb] pt-2.5">
                  <SliderRow
                    label="ضخامت خط تراز"
                    valueLabel={`${toPersianDigits(settings.thresholdThicknessPx)}px`}
                    min={1}
                    max={8}
                    step={0.5}
                    value={settings.thresholdThicknessPx}
                    onChange={(v) => update({ thresholdThicknessPx: v })}
                  />
                </div>
              </SectionCard>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
