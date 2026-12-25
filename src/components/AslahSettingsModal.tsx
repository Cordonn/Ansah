import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Factory,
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
  ASLAH_BOOKMARK_GRADIENTS,
  ASLAH_BOOKMARK_SOLID_SWATCHES,
  AslahPreset,
  AslahSettings,
  DEFAULT_ASLAH_SETTINGS,
  MAX_ASLAH_PRESETS,
  loadAslahPresetSlots,
  resolveBookmarkGradientIdFromSettings,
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
import { getCssRotateSign } from '../utils/orientation';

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
  labelExtra?: React.ReactNode;
  sublabel?: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  isCssRotated?: boolean;
  onChange: (value: number) => void;
}

const SliderRow = memo(function SliderRow({
  label,
  labelExtra,
  sublabel,
  valueLabel,
  min,
  max,
  step,
  value,
  isCssRotated = false,
  onChange,
}: SliderRowProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const draggingRef = useRef(false);
  const lastEmittedRef = useRef(value);
  const rafRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const span = Math.max(0.0001, max - min);
  const pct = Math.min(100, Math.max(0, ((value - min) / span) * 100));

  useEffect(() => {
    lastEmittedRef.current = value;
  }, [value]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const stepDecimals = step < 1 ? (String(step).split('.')[1]?.length ?? 1) : 0;

  const computeFromClient = (clientX: number, clientY: number, rect: DOMRect) => {
    const rawRatio = isCssRotated
      ? getCssRotateSign() === -1
        ? (clientY - rect.top) / Math.max(1, rect.height)
        : (rect.bottom - clientY) / Math.max(1, rect.height)
      : (rect.right - clientX) / Math.max(1, rect.width);
    const ratio = Math.min(1, Math.max(0, rawRatio));
    const rawVal = min + ratio * span;
    const stepped = Math.round((rawVal - min) / step) * step + min;
    const nextVal = Number(Math.min(max, Math.max(min, stepped)).toFixed(stepDecimals));
    return { nextVal, visualPct: ((nextVal - min) / span) * 100 };
  };

  const applyVisual = (visualPct: number) => {
    if (fillRef.current) fillRef.current.style.width = `${visualPct}%`;
    if (thumbRef.current) thumbRef.current.style.right = `${visualPct}%`;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const trackEl = trackRef.current;
    if (!trackEl) return;
    e.stopPropagation();
    e.preventDefault();
    draggingRef.current = true;

    const captureTarget = e.currentTarget;
    const pointerId = e.pointerId;
    try {
      captureTarget.setPointerCapture?.(pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    const rect = trackEl.getBoundingClientRect();
    let pendingVisual = pct;
    const emitAt = (clientX: number, clientY: number) => {
      const { nextVal, visualPct } = computeFromClient(clientX, clientY, rect);
      pendingVisual = visualPct;
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          applyVisual(pendingVisual);
        });
      }
      if (nextVal !== lastEmittedRef.current) {
        lastEmittedRef.current = nextVal;
        onChangeRef.current(nextVal);
      }
    };

    // واکنش فوری در نقطه لمس
    emitAt(e.clientX, e.clientY);

    // در حین کشیدن، انحراف عمودی انگشت به بالا یا پایین کاملاً نادیده گرفته می‌شود تا نوار بسیار روان بلغزد
    const onMove = (ev: PointerEvent) => {
      if (ev.cancelable) ev.preventDefault();
      emitAt(ev.clientX, ev.clientY);
    };

    const onUp = () => {
      draggingRef.current = false;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      applyVisual(pendingVisual);
      try {
        captureTarget.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let delta = 0;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') delta = step;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') delta = -step;
    if (delta === 0) return;
    e.preventDefault();
    const nextVal = Number(Math.min(max, Math.max(min, value + delta)).toFixed(stepDecimals));
    if (nextVal !== value) {
      lastEmittedRef.current = nextVal;
      onChangeRef.current(nextVal);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex flex-wrap items-center gap-1.5 font-semibold text-[#143934]">
          <span>{label}</span>
          {sublabel && (
            <span className="text-xs font-medium text-[#527a73]">
              ({sublabel})
            </span>
          )}
          {labelExtra}
        </span>
        <span className="shrink-0 text-[13px] font-semibold text-[#35625b] tabular-nums">
          {valueLabel}
        </span>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onTouchStart={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="relative flex h-11 w-full cursor-pointer touch-none select-none items-center px-1 focus:outline-none"
      >
        <div
          ref={trackRef}
          className="relative h-2.5 w-full rounded-full bg-[#cfe0dc]"
        >
          <div
            ref={fillRef}
            style={{ width: `${pct}%` }}
            className="absolute inset-y-0 right-0 rounded-full bg-[#163d38]"
          />
          <span
            ref={thumbRef}
            style={{ right: `${pct}%` }}
            className="absolute top-1/2 h-6 w-6 -translate-y-1/2 translate-x-1/2 rounded-full border-2 border-white bg-[#163d38] shadow-md transition-transform active:scale-110"
          />
        </div>
      </div>
    </div>
  );
});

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
  landscapeSide?: 'right' | 'left';
  isLandscape: boolean;
  isCssRotated: boolean;
  hasBookmarks?: boolean;
  onApplyBookmarkStyleToAll?: (gradientId: string) => void;
  getHorizontalCamera?: () => { panXOffset: number; zoom: number };
  onApplyHorizontalCamera?: (next: { panXOffset?: number; zoom?: number }) => void;
  onOrientationChange: (next: 'portrait' | 'landscape') => void;
  onRotateIconTap?: () => void;
  onChange: (next: AslahSettings) => void;
  onClose: () => void;
}

export function AslahSettingsModal({
  settings,
  orientation,
  landscapeSide = 'right',
  isLandscape,
  isCssRotated,
  hasBookmarks = false,
  onApplyBookmarkStyleToAll,
  getHorizontalCamera,
  onApplyHorizontalCamera,
  onOrientationChange,
  onRotateIconTap,
  onChange,
  onClose,
}: AslahSettingsModalProps) {
  const [fontError, setFontError] = useState('');
  const [busyFont, setBusyFont] = useState(false);
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [isPanelHeld, setIsPanelHeld] = useState(false);
  const [ansahCustomFontName, setAnsahCustomFontName] = useState<string | null>(
    null
  );

  // ۵ خانه ثابت حالت‌های ذخیره‌شده به‌صورت آیکون کوچک گوشی عمودی/افقی با رنگ فونت داخل آن
  const [slots, setSlots] = useState<(AslahPreset | null)[]>(() =>
    loadAslahPresetSlots()
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [deleteModeSlotIdx, setDeleteModeSlotIdx] = useState<number | null>(
    null
  );
  const [thicknessTarget, setThicknessTarget] = useState<'voice' | 'bookmark'>('voice');
  const [activeTab, setActiveTab] = useState<'text' | 'colors' | 'audio' | 'threshold'>('text');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const adjustTimerRef = useRef<number | null>(null);
  const holdSlotTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);
  const touchHeldRef = useRef(false);
  const pointerHeldRef = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const pendingPatchRef = useRef<Partial<AslahSettings> | null>(null);
  const updateRafRef = useRef<number | null>(null);

  useRotatedScroll(scrollRef, isCssRotated, true);

  useEffect(() => {
    preloadAllPresetFontLinks();
    void getAnsahCustomFontName().then((name) => {
      if (name) setAnsahCustomFontName(name);
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteModeSlotIdx !== null) {
          setDeleteModeSlotIdx(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteModeSlotIdx, onClose]);

  useEffect(() => {
    const releasePointer = (ev: PointerEvent) => {
      if (ev.pointerType === 'touch') return;
      if (pointerHeldRef.current) {
        pointerHeldRef.current = false;
        if (!touchHeldRef.current) setIsPanelHeld(false);
      }
    };
    const releaseTouch = (ev: TouchEvent) => {
      if (ev.touches.length === 0 && touchHeldRef.current) {
        touchHeldRef.current = false;
        if (!pointerHeldRef.current) setIsPanelHeld(false);
      }
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    window.addEventListener('touchend', releaseTouch);
    window.addEventListener('touchcancel', releaseTouch);
    return () => {
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
      window.removeEventListener('touchend', releaseTouch);
      window.removeEventListener('touchcancel', releaseTouch);
      if (adjustTimerRef.current !== null) {
        window.clearTimeout(adjustTimerRef.current);
      }
      if (holdSlotTimerRef.current !== null) {
        window.clearTimeout(holdSlotTimerRef.current);
      }
      if (updateRafRef.current !== null) {
        window.cancelAnimationFrame(updateRafRef.current);
        if (pendingPatchRef.current) {
          onChangeRef.current({ ...settingsRef.current, ...pendingPatchRef.current });
          pendingPatchRef.current = null;
        }
      }
    };
  }, []);

  const flashPeekBehind = useCallback(() => {
    if (touchHeldRef.current || pointerHeldRef.current) return;
    setIsAdjusting((prev) => (prev ? prev : true));
    if (adjustTimerRef.current !== null) {
      window.clearTimeout(adjustTimerRef.current);
    }
    adjustTimerRef.current = window.setTimeout(() => {
      setIsAdjusting(false);
      adjustTimerRef.current = null;
    }, 600);
  }, []);

  const isPeeking = isPanelHeld || isAdjusting;

  const update = useCallback(
    (patch: Partial<AslahSettings>) => {
      flashPeekBehind();
      pendingPatchRef.current = { ...(pendingPatchRef.current ?? {}), ...patch };
      if (updateRafRef.current === null) {
        updateRafRef.current = window.requestAnimationFrame(() => {
          updateRafRef.current = null;
          const merged = pendingPatchRef.current;
          pendingPatchRef.current = null;
          if (merged) {
            onChangeRef.current({ ...settingsRef.current, ...merged });
          }
        });
      }
    },
    [flashPeekBehind]
  );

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

  const handleSaveSlot = (slotIdx: number) => {
    const hCam = getHorizontalCamera?.();
    const nextPreset: AslahPreset = {
      id: `ap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      slotIndex: slotIdx,
      name: '',
      orientation,
      ...(hCam
        ? {
            cameraPanXOffset: Math.round(hCam.panXOffset),
            cameraZoom: Number(hCam.zoom.toFixed(4)),
          }
        : {}),
      settings: { ...settings },
      createdAt: Date.now(),
    };
    const nextSlots = [...slots];
    nextSlots[slotIdx] = nextPreset;
    setSlots(nextSlots);
    saveAslahPresetSlots(nextSlots);
    setActivePresetId(nextPreset.id);
    setDeleteModeSlotIdx(null);
  };

  const handleApplyPreset = (preset: AslahPreset) => {
    flashPeekBehind();
    if (preset.orientation) {
      onOrientationChange(preset.orientation);
    }
    onChange({ ...DEFAULT_ASLAH_SETTINGS, ...preset.settings });
    if (
      onApplyHorizontalCamera &&
      (typeof preset.cameraPanXOffset === 'number' ||
        typeof preset.cameraZoom === 'number')
    ) {
      onApplyHorizontalCamera({
        panXOffset: preset.cameraPanXOffset,
        zoom: preset.cameraZoom,
      });
    }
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
      className={`fixed inset-0 z-50 flex items-center justify-center transition-colors ${
        isPeeking
          ? 'bg-transparent duration-75'
          : 'bg-[#061412]/52 duration-150'
      } ${isLandscape ? 'p-4' : 'p-5'}`}
      onClick={onClose}
    >
      {/* ظرف نسبی برای قرار دادن دکمه ضربدر دایره‌ای کمی بیرون‌زده از لبه پنل */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative flex w-full flex-col ${
          isLandscape
            ? 'h-[92%] max-h-[92%] max-w-4xl'
            : 'max-h-[86%] max-w-lg'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن تنظیمات"
          title="بستن"
          className={`absolute -top-3.5 -left-3.5 z-20 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-[#163d38]/30 bg-white text-[#143934] shadow-xl transition-all hover:scale-105 hover:bg-[#edf5f3] active:scale-95 ${
            isPanelHeld ? 'opacity-45 duration-75' : 'opacity-100 duration-150'
          }`}
        >
          <X className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
        </button>

        <section
          role="dialog"
          aria-modal="true"
          aria-label="تنظیمات کتاب"
          style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
          onPointerDownCapture={(e) => {
            if (e.pointerType !== 'touch') {
              pointerHeldRef.current = true;
              setIsPanelHeld(true);
            }
          }}
          onTouchStartCapture={() => {
            touchHeldRef.current = true;
            setIsPanelHeld(true);
          }}
          onClick={() => {
            if (deleteModeSlotIdx !== null) {
              setDeleteModeSlotIdx(null);
            }
          }}
          className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-white text-right text-[#143934] transition-opacity will-change-[opacity] ${
            isPeeking
              ? 'opacity-[0.35] shadow-md duration-75'
              : 'opacity-100 shadow-2xl duration-150'
          } ${isLandscape ? 'rounded-xl' : 'rounded-2xl'}`}
        >
          {/* سربرگ با ۵ آیکون خیلی کوچک و جمع‌وجور گوشی در یک سطر */}
          <header
            className={`shrink-0 border-b border-[#d5e4e0] bg-[#fcfefd] ${
              isLandscape ? 'px-3 py-1.5' : 'px-3 py-2'
            }`}
          >
            <div className="flex flex-nowrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-nowrap items-center gap-2">
                <h2 className="shrink-0 whitespace-nowrap text-sm font-bold text-[#143934] sm:text-base">
                  تنظیمات اصلح
                </h2>

                {/* ۵ خانه خیلی کوچک همه در یک سطر: آیکون گوشی عمودی/افقی با رنگ فونت داخل آن */}
                <div
                  aria-label="حالت‌های ذخیره‌شده"
                  className="flex shrink-0 flex-nowrap items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {Array.from({ length: MAX_ASLAH_PRESETS }, (_, idx) => {
                    const preset = slots[idx] ?? null;
                    if (!preset) {
                      return (
                        <button
                          key={`empty-${idx}`}
                          type="button"
                          onClick={() => handleSaveSlot(idx)}
                          aria-label={`ذخیره در خانه ${toPersianDigits(idx + 1)}`}
                          title="ذخیره حالت فعلی"
                          className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed border-[#8db0a7] bg-[#f4f9f7] text-[#35625b] transition-colors hover:border-[#163d38] hover:bg-[#e8f2ef]"
                        >
                          <Plus className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                        </button>
                      );
                    }

                    const isActive = activePresetId === preset.id;
                    const showDeleteX = deleteModeSlotIdx === idx;
                    const isSavedLandscape = preset.orientation === 'landscape';
                    const fontColor = preset.settings.textColor || '#1f1c18';
                    const bgColor = preset.settings.bgColor || '#f8f5ee';

                    return (
                      <div
                        key={preset.id}
                        className="relative inline-flex shrink-0 items-center"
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
                          aria-label={`اعمال حالت ${toPersianDigits(idx + 1)} (${
                            isSavedLandscape ? 'افقی' : 'عمودی'
                          })`}
                          title={`${
                            isSavedLandscape ? 'افقی' : 'عمودی'
                          } (برای حذف نگه دارید)`}
                          className={`inline-flex h-6 w-6 cursor-pointer select-none items-center justify-center rounded-md border transition-transform active:scale-95 ${
                            isActive
                              ? 'border-[#163d38] bg-[#dcebe6] ring-1 ring-[#163d38]/40'
                              : 'border-[#c3d9d3] bg-white hover:border-[#163d38]/60'
                          }`}
                        >
                          {/* شبح کوچک گوشی عمودی یا افقی با داخل پرشده از رنگ فونت */}
                          <span
                            aria-hidden="true"
                            style={{
                              backgroundColor: fontColor,
                              borderColor: bgColor,
                            }}
                            className={`block rounded-[2px] border-[1.5px] shadow-[0_0_0_1px_rgba(20,57,52,0.45)] ${
                              isSavedLandscape
                                ? 'h-[10px] w-[15px]'
                                : 'h-[15px] w-[10px]'
                            }`}
                          />
                        </button>

                        {showDeleteX && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSlot(idx);
                            }}
                            aria-label="حذف ذخیره"
                            title="حذف ذخیره"
                            className="absolute -top-1.5 -right-1.5 z-10 inline-flex h-3.5 w-3.5 cursor-pointer items-center justify-center rounded-full bg-[#b91c1c] text-white shadow-sm ring-1 ring-white hover:bg-[#991b1b]"
                          >
                            <X className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {/* دکمه بازگشت به پیش‌فرض کارخانه در کنار ۵ خانه ذخیره */}
                  <button
                    type="button"
                    onClick={() => {
                      flashPeekBehind();
                      onChange({ ...DEFAULT_ASLAH_SETTINGS });
                      setActivePresetId(null);
                    }}
                    aria-label="بازگشت به پیش‌فرض کارخانه"
                    title="بازگشت به تنظیمات پیش‌فرض کارخانه"
                    className="relative inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#b9d2cb] bg-[#f4f9f7] text-[#143934] transition-colors hover:border-[#163d38] hover:bg-[#e5f1ed] active:scale-95"
                  >
                    <Factory className="h-3.5 w-3.5" aria-hidden="true" />
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -bottom-0.5 inline-flex h-3 w-3 items-center justify-center rounded-full bg-white text-[#163d38] ring-1 ring-[#b9d2cb]"
                    >
                      <RotateCcw className="h-2 w-2 stroke-[2.75]" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* سربرگ‌های پرده‌ای آویزان از زیر نوار تنظیمات با آیکون هر بخش */}
          <nav
            aria-label="بخش‌های تنظیمات"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 shrink-0 bg-[#e6eeec] px-3 pb-1"
          >
            <div className="mx-auto grid max-w-md grid-cols-4 items-start gap-2">
              {(
                [
                  {
                    id: 'text' as const,
                    label: 'متن',
                    fullTitle: 'متن، چیدمان و جهت صفحه',
                    icon: <Type className="h-4.5 w-4.5" aria-hidden="true" />,
                  },
                  {
                    id: 'colors' as const,
                    label: 'رنگ',
                    fullTitle: 'رنگ صفحه، نوشته و یادداشت',
                    icon: <Palette className="h-4.5 w-4.5" aria-hidden="true" />,
                  },
                  {
                    id: 'audio' as const,
                    label: 'صوت',
                    fullTitle: 'تنظیمات صوت و پخش',
                    icon: <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />,
                  },
                  {
                    id: 'threshold' as const,
                    label: 'تراز',
                    fullTitle: 'ترازبندی، هاله و مگنت متن',
                    icon: <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />,
                  },
                ]
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={isActive}
                    aria-label={tab.fullTitle}
                    title={tab.fullTitle}
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (scrollRef.current) {
                        scrollRef.current.scrollTop = 0;
                      }
                    }}
                    className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-b-[18px] border border-t-0 transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#163d38]/40 ${
                      isActive
                        ? 'z-10 h-14 border-[#0e2a26] bg-[linear-gradient(180deg,#1d524b_0%,#163d38_55%,#0f2e2a_100%)] text-white shadow-[0_8px_14px_-4px_rgba(15,46,42,0.52),inset_3px_0_6px_-4px_rgba(255,255,255,0.28),inset_-3px_0_6px_-4px_rgba(0,0,0,0.3)]'
                        : 'h-11 border-[#b7cfc9] bg-[linear-gradient(180deg,#fdfefe_0%,#ebf3f1_65%,#dce9e5_100%)] text-[#315d56] shadow-[0_4px_8px_-3px_rgba(20,57,52,0.24),inset_2px_0_5px_-3px_rgba(255,255,255,0.9),inset_-2px_0_5px_-3px_rgba(20,57,52,0.12)] hover:h-12 hover:text-[#143934]'
                    }`}
                  >
                    {/* چین عمودی ظریف شبیه پرده */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 left-1/2 w-[38%] -translate-x-1/2 border-x ${
                        isActive
                          ? 'border-white/8 bg-white/[0.04]'
                          : 'border-[#143934]/[0.06] bg-white/35'
                      }`}
                    />
                    <span className="relative z-10 flex flex-col items-center gap-0.5">
                      {tab.icon}
                      <span
                        className={`text-[10px] leading-none font-bold transition-opacity ${
                          isActive ? 'opacity-100' : 'opacity-80'
                        }`}
                      >
                        {tab.label}
                      </span>
                    </span>
                    {/* انحنای پایین پرده */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full ${
                        isActive ? 'bg-[#d8b44c]/75' : 'bg-[#8db0a7]/45'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </nav>

        {/* بدنه تک‌بخشی: فقط تنظیمات سربرگ انتخاب‌شده نمایش داده می‌شود */}
        <div
          ref={scrollRef}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#e6eeec] ${scrollTouchClass} ${
            isLandscape ? 'p-3.5 pt-2 pb-6' : 'p-3.5 pt-2 pb-8'
          }`}
        >
          <div className="mx-auto w-full max-w-2xl space-y-3.5">
            {activeTab === 'text' && (
              <>
              {/* جهت نمایش صفحه (یک ضربه: عمودی/افقی | دو ضربه سریع در حالت افقی: افقی برعکس) */}
              <button
                type="button"
                onClick={() => {
                  flashPeekBehind();
                  if (onRotateIconTap) {
                    onRotateIconTap();
                  } else {
                    onOrientationChange(
                      orientation === 'portrait' ? 'landscape' : 'portrait'
                    );
                  }
                }}
                aria-label={
                  orientation === 'portrait'
                    ? 'تغییر جهت صفحه به افقی'
                    : 'تغییر جهت صفحه به عمودی (دوبار ضربه برای افقی برعکس)'
                }
                title={
                  orientation === 'portrait'
                    ? 'حالت عمودی (برای افقی بزنید)'
                    : 'یک ضربه: عمودی | دو ضربه سریع: افقی برعکس'
                }
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#b9cec8] bg-white px-4 py-3 shadow-sm transition-colors hover:bg-[#f4f9f7]"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#143934]">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#163d38]/10 text-[#163d38]">
                    <Smartphone
                      className={`h-4 w-4 transition-transform duration-300 ${
                        orientation === 'landscape'
                          ? landscapeSide === 'left'
                            ? '-rotate-90'
                            : 'rotate-90'
                          : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                  <span>جهت صفحه</span>
                </div>
                <span className="inline-flex h-8 items-center rounded-lg bg-[#163d38] px-3.5 text-xs font-bold text-white">
                  {orientation === 'landscape'
                    ? landscapeSide === 'left'
                      ? 'افقی (برعکس)'
                      : 'افقی'
                    : 'عمودی'}
                </span>
              </button>

              {/* متن و چیدمان */}
              <SectionCard
                icon={<Type className="h-4 w-4" aria-hidden="true" />}
                title="متن و چیدمان"
              >
                {/* فونت، دکمه Bold و دکمه بوردر لاین */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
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
                      <button
                        type="button"
                        aria-pressed={settings.textOutlineEnabled}
                        aria-label="بوردر لاین (خط نازک سیاه دور نوشته)"
                        title="بوردر لاین (خط نازک سیاه دور نوشته)"
                        onClick={() =>
                          update({ textOutlineEnabled: !settings.textOutlineEnabled })
                        }
                        className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-bold transition-colors ${
                          settings.textOutlineEnabled
                            ? 'border-[#163d38] bg-[#163d38] text-white'
                            : 'border-[#b9d2cb] bg-white text-[#143934] hover:bg-[#e8f2ef]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            WebkitTextStroke: '0.8px #000000',
                            paintOrder: 'stroke fill',
                          }}
                          className="text-sm leading-none font-extrabold text-white"
                        >
                          A
                        </span>
                        <span>بوردر لاین</span>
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

                <div className="space-y-2.5 border-t border-[#e3eeeb] pt-3">
                  <SliderRow
                    label="اندازه فونت"
                    valueLabel={toPersianDigits(settings.fontSizePx)}
                    min={14}
                    max={44}
                    step={1}
                    value={settings.fontSizePx}
                    isCssRotated={isCssRotated}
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
                    isCssRotated={isCssRotated}
                    onChange={(v) => update({ paragraphGapEm: v })}
                  />
                  <SliderRow
                    label="فاصله سطر"
                    valueLabel={toPersianDigits(settings.lineHeight.toFixed(2))}
                    min={1.1}
                    max={3.5}
                    step={0.05}
                    value={settings.lineHeight}
                    isCssRotated={isCssRotated}
                    onChange={(v) => update({ lineHeight: v })}
                  />
                  <SliderRow
                    label="عرض هر سطر"
                    valueLabel={`${toPersianDigits(settings.lineWidthPercent)}٪`}
                    min={40}
                    max={300}
                    step={5}
                    value={settings.lineWidthPercent}
                    isCssRotated={isCssRotated}
                    onChange={(v) => update({ lineWidthPercent: v })}
                  />
                </div>
              </SectionCard>
              </>
            )}

            {activeTab === 'colors' && (
              /* رنگ صفحه و نوشته */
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

                {/* رنگ و گرادیان یادداشت (شامل گرادیان‌ها، رنگین‌کمان، رنگ‌های خالص و تنظیم شدت) */}
                <div className="space-y-2.5 border-t border-[#e3eeeb] pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#143934]">
                      رنگ یادداشت
                    </span>
                    {hasBookmarks && onApplyBookmarkStyleToAll && (
                      <button
                        type="button"
                        onClick={() => {
                          flashPeekBehind();
                          onApplyBookmarkStyleToAll(
                            resolveBookmarkGradientIdFromSettings(settings)
                          );
                        }}
                        className="cursor-pointer rounded-md border border-[#b9d2cb] bg-[#f4f9f7] px-2 py-0.5 text-[11px] font-semibold text-[#143934] transition-colors hover:border-[#163d38] hover:bg-[#e5f1ed]"
                      >
                        اعمال روی همه
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e2efec] p-1">
                    <button
                      type="button"
                      onClick={() => update({ bookmarkColorMode: 'gradient' })}
                      aria-pressed={settings.bookmarkColorMode === 'gradient'}
                      className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                        settings.bookmarkColorMode === 'gradient'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      گرادیان / رنگین‌کمان
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ bookmarkColorMode: 'solid' })}
                      aria-pressed={settings.bookmarkColorMode === 'solid'}
                      className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                        settings.bookmarkColorMode === 'solid'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      رنگ خالص
                    </button>
                  </div>

                  {settings.bookmarkColorMode === 'gradient' ? (
                    <div className="grid grid-cols-3 gap-1.5">
                      {ASLAH_BOOKMARK_GRADIENTS.map((grad) => {
                        const isActive = settings.bookmarkGradientId === grad.id;
                        return (
                          <button
                            key={grad.id}
                            type="button"
                            onClick={() => update({ bookmarkGradientId: grad.id })}
                            aria-pressed={isActive}
                            className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-1.5 transition-all ${
                              isActive
                                ? 'border-[#163d38] bg-[#edf5f3] ring-1 ring-[#163d38]/40'
                                : 'border-[#d0e1dc] bg-white hover:border-[#8db0a7]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              style={{ background: grad.lineGradient }}
                              className="h-3.5 w-full rounded-full shadow-xs"
                            />
                            <span className="text-[11px] font-semibold text-[#143934]">
                              {grad.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {ASLAH_BOOKMARK_SOLID_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => update({ bookmarkSolidColor: hex })}
                          style={{ backgroundColor: hex }}
                          aria-label={`رنگ خالص یادداشت ${hex}`}
                          className={`h-7 w-7 shrink-0 cursor-pointer rounded-full border ${
                            settings.bookmarkSolidColor.toLowerCase() ===
                            hex.toLowerCase()
                              ? 'border-[#163d38] ring-2 ring-[#163d38]/45'
                              : 'border-[#cbd5e1]'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={settings.bookmarkSolidColor}
                        onChange={(e) =>
                          update({ bookmarkSolidColor: e.target.value })
                        }
                        aria-label="انتخاب رنگ خالص دلخواه یادداشت"
                        className="h-7 w-9 cursor-pointer rounded border border-[#c3d9d3] bg-transparent p-0"
                      />
                    </div>
                  )}

                  <SliderRow
                    label="شدت رنگ یادداشت"
                    valueLabel={`${toPersianDigits(
                      Math.round(settings.bookmarkFillOpacity * 100)
                    )}٪`}
                    min={0.12}
                    max={0.72}
                    step={0.02}
                    value={settings.bookmarkFillOpacity}
                    isCssRotated={isCssRotated}
                    onChange={(v) => update({ bookmarkFillOpacity: v })}
                  />
                </div>
              </SectionCard>
            )}

            {activeTab === 'audio' && (
              /* صوت و پخش */
              <SectionCard
                icon={<Volume2 className="h-4 w-4" aria-hidden="true" />}
                title="صوت و پخش"
              >
                <div className="space-y-2">
                  <span className="block text-sm font-semibold text-[#143934]">
                    تنظیمات پخش روی آیکون صوت
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#e2efec] p-1">
                    <button
                      type="button"
                      onClick={() => update({ playbackVisibility: 'visible' })}
                      aria-pressed={settings.playbackVisibility === 'visible'}
                      className={`h-9 cursor-pointer rounded-md px-1 text-[11px] font-semibold transition-colors ${
                        settings.playbackVisibility === 'visible'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      روی آیکون
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ playbackVisibility: 'drawer' })}
                      aria-pressed={settings.playbackVisibility === 'drawer'}
                      className={`h-9 cursor-pointer rounded-md px-1 text-[11px] font-semibold transition-colors ${
                        settings.playbackVisibility === 'drawer'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      کشویی
                    </button>
                    <button
                      type="button"
                      onClick={() => update({ playbackVisibility: 'hidden' })}
                      aria-pressed={settings.playbackVisibility === 'hidden'}
                      className={`h-9 cursor-pointer rounded-md px-1 text-[11px] font-semibold transition-colors ${
                        settings.playbackVisibility === 'hidden'
                          ? 'bg-[#163d38] text-white'
                          : 'text-[#35625b] hover:text-[#143934]'
                      }`}
                    >
                      پنهان (۲ ضربه)
                    </button>
                  </div>

                  {(settings.playbackVisibility === 'visible' ||
                    settings.playbackVisibility === 'drawer') && (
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
                    isCssRotated={isCssRotated}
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
                    isCssRotated={isCssRotated}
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
            )}

            {activeTab === 'threshold' && (
              /* ترازبندی و هاله */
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

                <div className="border-t border-[#e3eeeb] pt-2.5">
                  <AslahToggle
                    label="مگنت متن"
                    description="وقتی خط بالا یا پایین روی سطری رها شود، کامل از بالا یا پایین به آن سطر می‌چسبد؛ با خاموش کردن حرکت آزاد است."
                    checked={settings.textMagnetEnabled}
                    onChange={(next) => update({ textMagnetEnabled: next })}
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
                        isCssRotated={isCssRotated}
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
                    labelExtra={
                      <span
                        role="group"
                        aria-label="انتخاب بخش برای ضخامت خط تراز"
                        className="inline-flex items-center overflow-hidden rounded-md border border-[#b9d2cb] bg-[#f4f9f7] p-0.5 text-[11px] font-semibold"
                      >
                        <button
                          type="button"
                          aria-pressed={thicknessTarget === 'voice'}
                          onClick={() => setThicknessTarget('voice')}
                          className={`cursor-pointer rounded-[4px] px-2 py-0.5 transition-colors ${
                            thicknessTarget === 'voice'
                              ? 'bg-[#163d38] text-white'
                              : 'text-[#35625b] hover:text-[#143934]'
                          }`}
                        >
                          صوت
                        </button>
                        <button
                          type="button"
                          aria-pressed={thicknessTarget === 'bookmark'}
                          onClick={() => setThicknessTarget('bookmark')}
                          className={`cursor-pointer rounded-[4px] px-2 py-0.5 transition-colors ${
                            thicknessTarget === 'bookmark'
                              ? 'bg-[#be185d] text-white'
                              : 'text-[#35625b] hover:text-[#143934]'
                          }`}
                        >
                          یادداشت
                        </button>
                      </span>
                    }
                    valueLabel={
                      (thicknessTarget === 'voice'
                        ? settings.thresholdThicknessPx
                        : settings.bookmarkThresholdThicknessPx) === 0
                        ? '۰ (فقط هاله)'
                        : `${toPersianDigits(
                            thicknessTarget === 'voice'
                              ? settings.thresholdThicknessPx
                              : settings.bookmarkThresholdThicknessPx
                          )}px`
                    }
                    min={0}
                    max={8}
                    step={0.5}
                    value={
                      thicknessTarget === 'voice'
                        ? settings.thresholdThicknessPx
                        : settings.bookmarkThresholdThicknessPx
                    }
                    isCssRotated={isCssRotated}
                    onChange={(v) =>
                      thicknessTarget === 'voice'
                        ? update({ thresholdThicknessPx: v })
                        : update({ bookmarkThresholdThicknessPx: v })
                    }
                  />
                </div>
              </SectionCard>
            )}
          </div>
        </div>
        </section>
      </div>
    </div>
  );
}
