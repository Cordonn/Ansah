import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Trash2,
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
  loadAslahPresets,
  saveAslahPresets,
} from '../types/aslah';
import {
  PRESET_ARABIC_FONTS,
  ensurePresetFontLink,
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
        <span className="block text-xs font-bold text-[#143934]">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[10.5px] leading-snug text-[#4d756e]">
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
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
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
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-[#143934]">
          <span>{label}</span>
          {sublabel && (
            <span className="text-[10px] font-medium text-[#527a73]">
              ({sublabel})
            </span>
          )}
        </span>
        <span className="text-[11px] font-medium text-[#35625b] tabular-nums">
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
      <h3 className="flex items-center gap-2 border-b border-[#d0e1dc] bg-[#edf5f3] px-3.5 py-2 text-[11.5px] font-bold text-[#143934]">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#163d38]/10 text-[#163d38]">
          {icon}
        </span>
        <span>{title}</span>
      </h3>
      <div className="space-y-2.5 p-3.5">{children}</div>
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
  const [presets, setPresets] = useState<AslahPreset[]>(() => loadAslahPresets());
  const [isNamingPreset, setIsNamingPreset] = useState(false);
  const [presetNameDraft, setPresetNameDraft] = useState('');
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const adjustTimerRef = useRef<number | null>(null);

  useRotatedScroll(scrollRef, isCssRotated, true);

  useEffect(() => {
    preloadAllPresetFontLinks();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isNamingPreset) {
          setIsNamingPreset(false);
          setPresetNameDraft('');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isNamingPreset, onClose]);

  useEffect(() => {
    return () => {
      if (adjustTimerRef.current !== null) {
        window.clearTimeout(adjustTimerRef.current);
        adjustTimerRef.current = null;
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

  const handleConfirmSavePreset = () => {
    const cleanName = presetNameDraft.trim();
    if (!cleanName || presets.length >= MAX_ASLAH_PRESETS) return;
    const nextPreset: AslahPreset = {
      id: `ap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      settings: { ...settings },
      createdAt: Date.now(),
    };
    const nextList = [...presets, nextPreset].slice(0, MAX_ASLAH_PRESETS);
    setPresets(nextList);
    saveAslahPresets(nextList);
    setActivePresetId(nextPreset.id);
    setPresetNameDraft('');
    setIsNamingPreset(false);
  };

  const handleApplyPreset = (preset: AslahPreset) => {
    flashPeekBehind();
    onChange({ ...DEFAULT_ASLAH_SETTINGS, ...preset.settings });
    setActivePresetId(preset.id);
  };

  const handleDeletePreset = (presetId: string) => {
    const nextList = presets.filter((p) => p.id !== presetId);
    setPresets(nextList);
    saveAslahPresets(nextList);
    if (activePresetId === presetId) setActivePresetId(null);
  };

  const update = (patch: Partial<AslahSettings>) => {
    flashPeekBehind();
    onChange({ ...settings, ...patch });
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
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden bg-white text-right text-[#143934] shadow-2xl transition-opacity duration-200 ${
          isAdjusting ? 'opacity-20' : 'opacity-100'
        } ${
          isLandscape
            ? 'h-[95%] max-h-[95%] max-w-3xl rounded-xl'
            : 'max-h-[88%] max-w-md rounded-2xl'
        }`}
      >
        {/* سربرگ */}
        <header
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-[#d5e4e0] bg-[#fcfefd] ${
            isLandscape ? 'px-3 py-1.5' : 'px-4 py-2.5'
          }`}
        >
          <h2 className="text-sm font-bold text-[#143934] sm:text-base">
            تنظیمات اصلح
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                flashPeekBehind();
                onChange({ ...DEFAULT_ASLAH_SETTINGS });
              }}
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
        </header>

        {/* بدنه مرتب با جداسازی واضح بخش‌ها */}
        <div
          ref={scrollRef}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#e6eeec] ${scrollTouchClass} ${
            isLandscape ? 'p-3 pb-6' : 'p-3.5 pb-7'
          }`}
        >
          <div
            className={
              isLandscape
                ? 'grid grid-cols-2 items-start gap-3.5'
                : 'space-y-3.5'
            }
          >
            {/* ستون اول: حالت‌های ذخیره‌شده، جهت صفحه، متن و رنگ‌ها */}
            <div className="space-y-3.5">
              {/* ذخیره تا ۵ حالت مطالعه دلخواه */}
              <SectionCard
                icon={<Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
                title={`حالت‌های ذخیره‌شده (${toPersianDigits(presets.length)} / ${toPersianDigits(MAX_ASLAH_PRESETS)})`}
              >
                {presets.length > 0 && (
                  <div className="space-y-1.5">
                    {presets.map((preset) => {
                      const isSelected = activePresetId === preset.id;
                      return (
                        <div
                          key={preset.id}
                          className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors ${
                            isSelected
                              ? 'border-[#163d38] bg-[#eaf3f0]'
                              : 'border-[#d5e4e0] bg-[#f7faf9] hover:border-[#9ebcb4]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleApplyPreset(preset)}
                            className="flex-1 min-w-0 cursor-pointer truncate text-right text-xs font-semibold text-[#143934]"
                          >
                            {preset.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePreset(preset.id)}
                            aria-label={`حذف حالت ${preset.name}`}
                            title="حذف حالت"
                            className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#b91c1c]/80 hover:bg-red-50 hover:text-[#b91c1c]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {isNamingPreset ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleConfirmSavePreset();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      autoFocus
                      maxLength={32}
                      value={presetNameDraft}
                      onChange={(e) => setPresetNameDraft(e.target.value)}
                      placeholder="نام حالت را بنویسید..."
                      className="h-8 flex-1 min-w-0 rounded-lg border border-[#163d38]/50 bg-white px-2.5 text-xs text-[#143934] placeholder:text-[#7c9c96] focus:border-[#163d38] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!presetNameDraft.trim()}
                      aria-label="ثبت نام حالت"
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#163d38] text-white disabled:opacity-40"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNamingPreset(false);
                        setPresetNameDraft('');
                      }}
                      aria-label="انصراف"
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#c3d9d3] text-[#35625b] hover:bg-[#edf4f2]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : presets.length < MAX_ASLAH_PRESETS ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPresetNameDraft('');
                      setIsNamingPreset(true);
                    }}
                    className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#8db0a7] bg-[#f4f9f7] px-3 text-[11.5px] font-semibold text-[#143934] transition-colors hover:border-[#163d38] hover:bg-[#e8f2ef]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>ذخیره تنظیمات فعلی</span>
                  </button>
                ) : null}
              </SectionCard>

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
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#b9cec8] bg-white px-3.5 py-2.5 shadow-sm transition-colors hover:bg-[#f4f9f7]"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#143934]">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#163d38]/10 text-[#163d38]">
                    <Smartphone
                      className={`h-4 w-4 transition-transform duration-300 ${
                        orientation === 'landscape' ? 'rotate-90' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                  <span>جهت صفحه</span>
                </div>
                <span className="inline-flex h-7 items-center rounded-lg bg-[#163d38] px-3 text-[11px] font-semibold text-white">
                  {orientation === 'landscape' ? 'افقی' : 'عمودی'}
                </span>
              </button>

              {/* متن و چیدمان */}
              <SectionCard
                icon={<Type className="h-3.5 w-3.5" aria-hidden="true" />}
                title="متن و چیدمان"
              >
                {/* فونت و دکمه Bold */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#143934]">
                        فونت
                      </span>
                      <button
                        type="button"
                        aria-pressed={settings.isBold}
                        aria-label="ضخیم کردن متن"
                        title="ضخیم (Bold)"
                        onClick={() => update({ isBold: !settings.isBold })}
                        className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border text-xs font-extrabold transition-colors ${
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

                <div className="space-y-2.5 border-t border-[#e3eeeb] pt-2.5">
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
                icon={<Palette className="h-3.5 w-3.5" aria-hidden="true" />}
                title="رنگ‌ها"
              >
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#143934]">
                    پس‌زمینه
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

                <div className="space-y-1.5 border-t border-[#e3eeeb] pt-2">
                  <span className="block text-xs font-semibold text-[#143934]">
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
              </SectionCard>
            </div>

            {/* ستون دوم: ضبط صوت و ترازبندی */}
            <div className="space-y-3.5">
              {/* صوت و پخش */}
              <SectionCard
                icon={<Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
                title="صوت و پخش"
              >
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#143934]">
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

                  {settings.playbackVisibility === 'visible' && (
                    <div className="pt-1.5">
                      <span className="mb-1 block text-[11px] font-semibold text-[#35625b]">
                        چیدمان دکمه‌ها
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-0.5">
                        <button
                          type="button"
                          onClick={() => update({ playbackLayout: 'horizontal' })}
                          aria-pressed={settings.playbackLayout === 'horizontal'}
                          className={`h-7 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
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
                          className={`h-7 cursor-pointer rounded-md text-[11px] font-semibold transition-colors ${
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

                <div className="border-t border-[#e3eeeb] pt-2">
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

                <div className="border-t border-[#e3eeeb] pt-2">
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

                <div className="border-t border-[#e3eeeb] pt-2">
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
                icon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}
                title="ترازبندی و هاله"
              >
                <AslahToggle
                  label="تعیین آستانه"
                  description="نمایش دو خط موازی رنگی برای مشخص کردن محدوده صوت."
                  checked={settings.thresholdEnabled}
                  onChange={(next) => update({ thresholdEnabled: next })}
                />

                <div className="border-t border-[#e3eeeb] pt-2">
                  <AslahToggle
                    label="هاله بین دو خط"
                    checked={settings.thresholdHaloEnabled}
                    onChange={(next) => update({ thresholdHaloEnabled: next })}
                  />
                </div>

                <div className="space-y-1.5 border-t border-[#e3eeeb] pt-2">
                  <span className="block text-xs font-semibold text-[#143934]">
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

                <div className="space-y-1.5 border-t border-[#e3eeeb] pt-2">
                  <span className="block text-xs font-semibold text-[#143934]">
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
                      تصادفی (متفاوت با قبلی)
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

                <div className="border-t border-[#e3eeeb] pt-2">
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
