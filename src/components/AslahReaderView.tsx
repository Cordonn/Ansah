import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  GripHorizontal,
  History,
  Lock,
  Mic,
  Pause,
  Play,
  Trash2,
  Unlock,
  Volume2,
} from 'lucide-react';
import {
  AslahBookItem,
  AslahDwellPosition,
  AslahSettings,
  AslahVoiceNote,
  hexToRgba,
  pickRandomThresholdColor,
} from '../types/aslah';
import {
  PRESET_ARABIC_FONTS,
  ensurePresetFontLink,
} from '../utils/customFont';
import {
  deleteVoiceBlob,
  getAslahCustomFontFamily,
  getVoiceBlob,
  restoreAslahCustomFont,
  saveVoiceBlob,
} from '../utils/aslahAudioDb';
import { isDarkHexColor } from '../types/studySettings';
import { useRotatedScroll } from '../hooks/useRotatedScroll';
import { AslahSettingsModal } from './AslahSettingsModal';

interface AslahReaderViewProps {
  book: AslahBookItem;
  orientation: 'portrait' | 'landscape';
  isCssRotated: boolean;
  settings: AslahSettings;
  savedPosition: AslahDwellPosition | null;
  voiceNotes: AslahVoiceNote[];
  onSettingsChange: (next: AslahSettings) => void;
  onPositionSave: (bookId: string, pos: AslahDwellPosition) => void;
  onAddVoiceNote: (note: AslahVoiceNote) => void;
  onUpdateVoiceNote: (noteId: string, patch: Partial<AslahVoiceNote>) => void;
  onDeleteVoiceNote: (noteId: string) => void;
  onBack: () => void;
}

interface RecordingOverlay {
  anchorY: number;
  paragraphIndex: number;
  offsetY: number;
}

export function AslahReaderView({
  book,
  orientation,
  isCssRotated,
  settings,
  savedPosition,
  voiceNotes,
  onSettingsChange,
  onPositionSave,
  onAddVoiceNote,
  onUpdateVoiceNote,
  onDeleteVoiceNote,
  onBack,
}: AslahReaderViewProps) {
  const isLandscape = orientation === 'landscape';
  const isDarkBg = isDarkHexColor(settings.bgColor);

  const [showSettings, setShowSettings] = useState(false);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [playingNoteId, setPlayingNoteId] = useState<string | null>(null);
  const [recordingOverlay, setRecordingOverlay] = useState<RecordingOverlay | null>(null);
  const [micNotice, setMicNotice] = useState('');
  const [noteAnchorsY, setNoteAnchorsY] = useState<Record<string, number>>({});
  const [fontReadyTick, setFontReadyTick] = useState(0);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const paragraphRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const dwellTimerRef = useRef<number | null>(null);
  const micNoticeTimerRef = useRef<number | null>(null);

  // Audio playback
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Long-press recording
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<{ x: number; y: number; localY: number; pIdx: number; pOff: number } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);
  const recordingMetaRef = useRef<RecordingOverlay | null>(null);

  // Double two-finger tap tracking
  const twoFingerDownRef = useRef<{ time: number; x1: number; y1: number; x2: number; y2: number } | null>(null);
  const lastTwoFingerTapRef = useRef<number>(0);

  // Double-tap on audio icon
  const lastNoteTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  useRotatedScroll(scrollRef, isCssRotated && !showSettings, `${book.id}-${showSettings}`);

  const paragraphs = useMemo(() => {
    const rawLines = book.content.split(/\n+/);
    const cleaned = rawLines.map((l) => l.trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : [book.content];
  }, [book.content]);

  // بارگذاری فونت انتخاب‌شده اصلح
  useEffect(() => {
    let active = true;
    if (settings.fontId === 'custom') {
      void restoreAslahCustomFont().then((ok) => {
        if (ok && active) setFontReadyTick((t) => t + 1);
      });
    } else {
      const preset = PRESET_ARABIC_FONTS.find((f) => f.id === settings.fontId);
      if (preset) {
        ensurePresetFontLink(preset);
        if (document.fonts?.load) {
          void document.fonts
            .load(`400 ${settings.fontSizePx}px "${preset.family}"`)
            .then(() => {
              if (active) setFontReadyTick((t) => t + 1);
            })
            .catch(() => {});
        }
      }
    }
    return () => {
      active = false;
    };
  }, [settings.fontId, settings.fontSizePx]);

  const activeFontFamily = useMemo(() => {
    if (settings.fontId === 'custom') {
      return `"${getAslahCustomFontFamily()}", "Amiri", "Noto Naskh Arabic", serif`;
    }
    const preset = PRESET_ARABIC_FONTS.find((f) => f.id === settings.fontId);
    if (preset) {
      return `"${preset.family}", "Noto Naskh Arabic", serif`;
    }
    return '"Amiri", "Noto Naskh Arabic", serif';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.fontId, fontReadyTick]);

  // بازمحاسبه محل عمودی آیکون‌های صوت بر اساس پاراگراف مرتبط
  const recomputeNoteAnchors = useCallback(() => {
    const container = contentRef.current;
    if (!container) return;
    const next: Record<string, number> = {};
    for (const note of voiceNotes) {
      const pEl = paragraphRefs.current[note.paragraphIndex];
      if (pEl) {
        next[note.id] = pEl.offsetTop + note.offsetY;
      } else {
        next[note.id] = note.fallbackY;
      }
    }
    setNoteAnchorsY(next);
  }, [voiceNotes]);

  useEffect(() => {
    const raf = window.requestAnimationFrame(recomputeNoteAnchors);
    window.addEventListener('resize', recomputeNoteAnchors);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', recomputeNoteAnchors);
    };
  }, [
    recomputeNoteAnchors,
    settings.fontId,
    settings.fontSizePx,
    settings.paragraphGapEm,
    settings.lineWidthPercent,
    orientation,
    fontReadyTick,
  ]);

  const showTempNotice = useCallback((msg: string) => {
    setMicNotice(msg);
    if (micNoticeTimerRef.current !== null) {
      window.clearTimeout(micNoticeTimerRef.current);
    }
    micNoticeTimerRef.current = window.setTimeout(() => {
      setMicNotice('');
      micNoticeTimerRef.current = null;
    }, 2600);
  }, []);

  // پاکسازی صدا و تایمرها هنگام خروج
  useEffect(() => {
    return () => {
      if (dwellTimerRef.current !== null) window.clearTimeout(dwellTimerRef.current);
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (micNoticeTimerRef.current !== null) window.clearTimeout(micNoticeTimerRef.current);
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;
      }
    };
  }, []);

  // کلیدهای میانبر دسکتاپ: Escape برای بستن تنظیمات، M برای باز کردن تنظیمات بدون دکمه اضافی
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettings) setShowSettings(false);
        else if (expandedNoteId) setExpandedNoteId(null);
        else onBack();
      } else if (
        (e.key === 'm' || e.key === 'M') &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
      ) {
        setShowSettings((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedNoteId, onBack, showSettings]);

  /**
   * ردیابی هوشمند آخرین نقطه روی متن که بیش از ۲ ثانیه روی آن توقف شده است.
   * فقط زمانی ذخیره می‌شود که بخش دیداری دقیقاً روی یکی از پاراگراف‌های متن باشد.
   */
  const recordDwellIfOnText = useCallback(() => {
    const scroller = scrollRef.current;
    const container = contentRef.current;
    if (!scroller || !container) return;

    const viewTop = scroller.scrollTop;
    const viewMid = viewTop + scroller.clientHeight * 0.42;

    let hitIdx = -1;
    let offsetInP = 0;

    for (let i = 0; i < paragraphRefs.current.length; i++) {
      const pEl = paragraphRefs.current[i];
      if (!pEl) continue;
      const pTop = pEl.offsetTop;
      const pBottom = pTop + pEl.offsetHeight;
      if (viewMid >= pTop - 18 && viewMid <= pBottom + 18) {
        hitIdx = i;
        offsetInP = Math.max(0, Math.min(pEl.offsetHeight, viewMid - pTop));
        break;
      }
    }

    // اگر در فضای خالی بیرون از متن بود، ذخیره نشود
    if (hitIdx === -1) return;

    const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
    onPositionSave(book.id, {
      scrollTop: Math.round(viewTop),
      paragraphIndex: hitIdx,
      offsetInParagraph: Math.round(offsetInP),
      ratio: Number((viewTop / maxScroll).toFixed(4)),
      updatedAt: Date.now(),
    });
  }, [book.id, onPositionSave]);

  const scheduleDwellCheck = useCallback(() => {
    if (dwellTimerRef.current !== null) {
      window.clearTimeout(dwellTimerRef.current);
    }
    dwellTimerRef.current = window.setTimeout(() => {
      recordDwellIfOnText();
      dwellTimerRef.current = null;
    }, 2000);
  }, [recordDwellIfOnText]);

  useEffect(() => {
    scheduleDwellCheck();
    return () => {
      if (dwellTimerRef.current !== null) window.clearTimeout(dwellTimerRef.current);
    };
  }, [book.id, scheduleDwellCheck]);

  const handleJumpToLastPosition = () => {
    const scroller = scrollRef.current;
    if (!scroller || !savedPosition) return;
    const pEl = paragraphRefs.current[savedPosition.paragraphIndex];
    let targetTop = savedPosition.scrollTop;
    if (pEl) {
      targetTop = Math.max(
        0,
        pEl.offsetTop + savedPosition.offsetInParagraph - scroller.clientHeight * 0.42
      );
    }
    scroller.scrollTo({ top: targetTop, behavior: 'smooth' });
  };

  /**
   * یافتن نزدیک‌ترین پاراگراف برای مکان عمودی Y در کانتینر متن
   */
  const resolveParagraphAnchor = (localY: number): { paragraphIndex: number; offsetY: number } => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < paragraphRefs.current.length; i++) {
      const pEl = paragraphRefs.current[i];
      if (!pEl) continue;
      const top = pEl.offsetTop;
      const bottom = top + pEl.offsetHeight;
      if (localY >= top && localY <= bottom) {
        return { paragraphIndex: i, offsetY: localY - top };
      }
      const dist = Math.min(Math.abs(localY - top), Math.abs(localY - bottom));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const pEl = paragraphRefs.current[bestIdx];
    return {
      paragraphIndex: bestIdx,
      offsetY: pEl ? Math.max(0, localY - pEl.offsetTop) : localY,
    };
  };

  // تبدیل مختصات فیزیکی صفحه‌لمسی به مختصات عمودی محلی داخل محتوای قابل اسکرول
  const getLocalContentY = (clientX: number, clientY: number): number => {
    const scroller = scrollRef.current;
    if (!scroller) return 0;
    const rect = scroller.getBoundingClientRect();
    if (isCssRotated) {
      // در چرخش ۹۰ درجه ساعتگرد: بالا = rect.right و پایین = rect.left
      return scroller.scrollTop + (rect.right - clientX);
    }
    return scroller.scrollTop + (clientY - rect.top);
  };

  const stopRecordingAndSave = useCallback(() => {
    const rec = mediaRecorderRef.current;
    const meta = recordingMetaRef.current;
    if (!rec || rec.state === 'inactive') {
      setRecordingOverlay(null);
      return;
    }

    const finalizeOnStop = async () => {
      const stream = mediaStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;
      }
      mediaRecorderRef.current = null;
      const chunks = recordedChunksRef.current;
      recordedChunksRef.current = [];
      recordingMetaRef.current = null;
      setRecordingOverlay(null);

      const durationSec = Math.max(
        0.3,
        Number(((Date.now() - recordStartTimeRef.current) / 1000).toFixed(1))
      );
      if (chunks.length === 0 || !meta) return;

      const mimeType = rec.mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size < 64) return;

      const id = `vn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await saveVoiceBlob(id, blob);
      } catch {
        showTempNotice('ذخیره صوت ناموفق بود.');
        return;
      }

      const color =
        settings.thresholdColorMode === 'manual'
          ? settings.thresholdManualColor
          : pickRandomThresholdColor();

      const newNote: AslahVoiceNote = {
        id,
        bookId: book.id,
        paragraphIndex: meta.paragraphIndex,
        offsetY: meta.offsetY,
        fallbackY: meta.anchorY,
        durationSec,
        color,
        hasThreshold: settings.thresholdEnabled,
        topOffsetPx: -28,
        bottomOffsetPx: 28,
        bandShiftPx: 0,
        isLocked: !settings.thresholdEnabled,
        createdAt: Date.now(),
      };
      onAddVoiceNote(newNote);
      if (settings.thresholdEnabled) {
        setExpandedNoteId(id);
      }
    };

    rec.addEventListener('stop', () => void finalizeOnStop(), { once: true });
    try {
      rec.stop();
    } catch {
      void finalizeOnStop();
    }
  }, [
    book.id,
    onAddVoiceNote,
    settings.thresholdColorMode,
    settings.thresholdEnabled,
    settings.thresholdManualColor,
    showTempNotice,
  ]);

  const startRecordingAt = useCallback(
    async (overlay: RecordingOverlay) => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined'
      ) {
        showTempNotice('ضبط صوت در این مرورگر پشتیبانی نمی‌شود.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // اگر کاربر قبل از دریافت مجوز میکروفون دستش را برداشته باشد، فوراً متوقف شود
        if (!holdStartRef.current) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        mediaStreamRef.current = stream;
        recordedChunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recordingMetaRef.current = overlay;
        recordStartTimeRef.current = Date.now();
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        recorder.start();
        setRecordingOverlay(overlay);
      } catch {
        showTempNotice('دسترسی به میکروفون رد شد.');
      }
    },
    [showTempNotice]
  );

  const cancelHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
  };

  // تشخیص لمس: دوبار ضربه دو انگشتی (تنظیمات) + نگه داشتن انگشت (ضبط صوت)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (showSettings) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-aslah-control="true"]')) return;

    if (e.touches.length === 2) {
      cancelHoldTimer();
      if (recordingOverlay) stopRecordingAndSave();
      const [t1, t2] = [e.touches[0], e.touches[1]];
      twoFingerDownRef.current = {
        time: Date.now(),
        x1: t1.clientX,
        y1: t1.clientY,
        x2: t2.clientX,
        y2: t2.clientY,
      };
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      const localY = getLocalContentY(t.clientX, t.clientY);
      const anchor = resolveParagraphAnchor(localY);
      holdStartRef.current = {
        x: t.clientX,
        y: t.clientY,
        localY,
        pIdx: anchor.paragraphIndex,
        pOff: anchor.offsetY,
      };
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        if (!holdStartRef.current) return;
        const meta: RecordingOverlay = {
          anchorY: holdStartRef.current.localY,
          paragraphIndex: holdStartRef.current.pIdx,
          offsetY: holdStartRef.current.pOff,
        };
        void startRecordingAt(meta);
      }, 430);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 1 && holdStartRef.current && !mediaRecorderRef.current) {
      const t = e.touches[0];
      const dist = Math.hypot(
        t.clientX - holdStartRef.current.x,
        t.clientY - holdStartRef.current.y
      );
      if (dist > 12) {
        cancelHoldTimer();
      }
    }
    if (e.touches.length === 2 && twoFingerDownRef.current) {
      const [t1, t2] = [e.touches[0], e.touches[1]];
      const move1 = Math.hypot(
        t1.clientX - twoFingerDownRef.current.x1,
        t1.clientY - twoFingerDownRef.current.y1
      );
      const move2 = Math.hypot(
        t2.clientX - twoFingerDownRef.current.x2,
        t2.clientY - twoFingerDownRef.current.y2
      );
      if (move1 > 28 || move2 > 28) {
        twoFingerDownRef.current = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (twoFingerDownRef.current && e.touches.length === 0) {
      const elapsed = Date.now() - twoFingerDownRef.current.time;
      twoFingerDownRef.current = null;
      if (elapsed < 360) {
        const now = Date.now();
        if (now - lastTwoFingerTapRef.current < 560) {
          lastTwoFingerTapRef.current = 0;
          setShowSettings((v) => !v);
        } else {
          lastTwoFingerTapRef.current = now;
        }
      }
      return;
    }

    if (mediaRecorderRef.current) {
      stopRecordingAndSave();
      holdStartRef.current = null;
      return;
    }
    cancelHoldTimer();
  };

  // پشتیبانی دسکتاپ: نگه داشتن کلیک ماوس برای ضبط صوت
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || showSettings) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-aslah-control="true"]')) return;
    const localY = getLocalContentY(e.clientX, e.clientY);
    const anchor = resolveParagraphAnchor(localY);
    holdStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      localY,
      pIdx: anchor.paragraphIndex,
      pOff: anchor.offsetY,
    };
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      if (!holdStartRef.current) return;
      void startRecordingAt({
        anchorY: holdStartRef.current.localY,
        paragraphIndex: holdStartRef.current.pIdx,
        offsetY: holdStartRef.current.pOff,
      });
    }, 500);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!holdStartRef.current || mediaRecorderRef.current) return;
    if (
      Math.hypot(e.clientX - holdStartRef.current.x, e.clientY - holdStartRef.current.y) > 10
    ) {
      cancelHoldTimer();
    }
  };

  const handleMouseUp = () => {
    if (mediaRecorderRef.current) {
      stopRecordingAndSave();
      holdStartRef.current = null;
      return;
    }
    cancelHoldTimer();
  };

  // پخش / توقف صوت
  const handleTogglePlay = async (note: AslahVoiceNote) => {
    if (playingNoteId === note.id && audioElRef.current) {
      audioElRef.current.pause();
      setPlayingNoteId(null);
      return;
    }

    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    const blob = await getVoiceBlob(note.id);
    if (!blob) {
      showTempNotice('فایل صوتی یافت نشد.');
      return;
    }

    const url = URL.createObjectURL(blob);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audioElRef.current = audio;
    audio.addEventListener('ended', () => {
      setPlayingNoteId(null);
    });
    try {
      await audio.play();
      setPlayingNoteId(note.id);
    } catch {
      showTempNotice('پخش صوت ممکن نشد.');
      setPlayingNoteId(null);
    }
  };

  // حذف فوری بدون تایید
  const handleInstantDelete = (noteId: string) => {
    if (playingNoteId === noteId && audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
      setPlayingNoteId(null);
    }
    if (expandedNoteId === noteId) setExpandedNoteId(null);
    void deleteVoiceBlob(noteId);
    onDeleteVoiceNote(noteId);
  };

  // کشیدن خط بالا، خط پایین یا کل نوار آستانه (سازگار با حالت افقی CSS-rotated)
  const startThresholdDrag = (
    e: React.PointerEvent<HTMLElement>,
    note: AslahVoiceNote,
    part: 'top' | 'bottom' | 'band'
  ) => {
    if (note.isLocked) return;
    e.stopPropagation();
    e.preventDefault();
    cancelHoldTimer();

    let lastX = e.clientX;
    let lastY = e.clientY;
    let curTop = note.topOffsetPx;
    let curBottom = note.bottomOffsetPx;
    let curShift = note.bandShiftPx;

    const onMove = (ev: PointerEvent) => {
      // در چرخش ۹۰ درجه ساعتگرد، حرکت به سمت پایین دیداری = کاهش clientX
      const dy = isCssRotated ? -(ev.clientX - lastX) : ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;

      if (part === 'top') {
        curTop = Math.min(curBottom - 16, Math.max(-240, curTop + dy));
        onUpdateVoiceNote(note.id, { topOffsetPx: Math.round(curTop) });
      } else if (part === 'bottom') {
        curBottom = Math.max(curTop + 16, Math.min(240, curBottom + dy));
        onUpdateVoiceNote(note.id, { bottomOffsetPx: Math.round(curBottom) });
      } else {
        curShift = Math.max(-220, Math.min(220, curShift + dy));
        onUpdateVoiceNote(note.id, { bandShiftPx: Math.round(curShift) });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleAudioIconTap = (note: AslahVoiceNote, e: React.MouseEvent) => {
    e.stopPropagation();
    if (settings.playbackVisibility === 'visible') {
      return;
    }
    const now = Date.now();
    if (
      lastNoteTapRef.current.id === note.id &&
      now - lastNoteTapRef.current.time < 380
    ) {
      lastNoteTapRef.current = { id: '', time: 0 };
      setExpandedNoteId((cur) => (cur === note.id ? null : note.id));
    } else {
      lastNoteTapRef.current = { id: note.id, time: now };
    }
  };

  const thresholdWidthPercent =
    settings.thresholdLengthMode === 'manual'
      ? settings.thresholdManualWidthPercent
      : settings.lineWidthPercent;

  const subtleBtnClass = isDarkBg
    ? 'bg-black/25 text-white/75 hover:bg-black/45 hover:text-white'
    : 'bg-white/65 text-[#2d3b38]/70 hover:bg-white/95 hover:text-[#143934]';

  const scrollTouchClass = isCssRotated ? 'touch-auto' : 'touch-pan-y';

  return (
    <div
      style={{ backgroundColor: settings.bgColor, color: settings.textColor }}
      className="relative h-full w-full overflow-hidden select-text"
    >
      {/* دو آیکون ظریف شناور: بازگشت (راست) و رفتن به آخرین نقطه > ۲ ثانیه (چپ) */}
      <button
        type="button"
        data-aslah-control="true"
        onClick={onBack}
        aria-label="بازگشت به کتابخانه اصلح"
        title="بازگشت"
        className={`absolute top-2.5 right-2.5 z-30 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-[2px] transition-colors ${subtleBtnClass}`}
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        data-aslah-control="true"
        disabled={!savedPosition}
        onClick={handleJumpToLastPosition}
        aria-label="رفتن به آخرین نقطه مطالعه"
        title={
          savedPosition
            ? 'پرش به آخرین نقطه (بیش از ۲ ثانیه توقف)'
            : 'هنوز نقطه‌ای ثبت نشده است'
        }
        className={`absolute top-2.5 left-2.5 z-30 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-[2px] transition-colors disabled:cursor-default disabled:opacity-25 ${subtleBtnClass}`}
      >
        <History className="h-4 w-4" aria-hidden="true" />
      </button>

      {micNotice && (
        <div className="pointer-events-none absolute top-12 left-1/2 z-40 -translate-x-1/2 rounded-full bg-black/75 px-3.5 py-1 text-xs font-medium text-white shadow-md">
          {micNotice}
        </div>
      )}

      {/* بوم خالی و آرام متن کتاب */}
      <div
        ref={scrollRef}
        onScroll={() => {
          scheduleDwellCheck();
          if (expandedNoteId && settings.playbackVisibility === 'hidden') {
            // حفظ سادگی صفحه هنگام اسکرول (آیکون‌های باز تنها با دبل‌کلیک بسته می‌شوند یا کاربر لمس بیرون)
          }
        }}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (
            expandedNoteId &&
            settings.playbackVisibility === 'hidden' &&
            target &&
            !target.closest('[data-aslah-control="true"]')
          ) {
            setExpandedNoteId(null);
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative h-full w-full overflow-y-auto overscroll-contain ${scrollTouchClass}`}
      >
        <div
          ref={contentRef}
          className="relative min-h-full w-full py-14 sm:py-16"
        >
          {/* نشانگر میکروفون کمرنگ + نبض ملایم هنگام نگه داشتن انگشت و ضبط */}
          {recordingOverlay && (
            <div
              aria-live="polite"
              style={{ top: recordingOverlay.anchorY }}
              className="pointer-events-none absolute right-2 z-30 -translate-y-1/2"
            >
              <div className="relative flex h-10 w-10 items-center justify-center">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 animate-ping rounded-full bg-[#b91c1c]/20"
                />
                <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#b91c1c]/15 text-[#b91c1c]/65 backdrop-blur-[1px]">
                  <Mic className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </div>
          )}

          {/* صوت‌های ذخیره‌شده و خطوط تراز (آستانه) */}
          {voiceNotes.map((note) => {
            const anchorY = noteAnchorsY[note.id] ?? note.fallbackY;
            const centerY = anchorY + note.bandShiftPx;
            const topY = centerY + note.topOffsetPx;
            const bottomY = centerY + note.bottomOffsetPx;
            const bandHeight = Math.max(12, bottomY - topY);
            const controlsVisible =
              settings.playbackVisibility === 'visible' ||
              expandedNoteId === note.id;
            const showThreshold =
              note.hasThreshold || settings.thresholdEnabled;
            const isPlaying = playingNoteId === note.id;
            const isUnlocked = !note.isLocked;

            return (
              <div key={note.id}>
                {/* خطوط تراز دوخطی و هاله بین آن‌ها */}
                {showThreshold && (
                  <div
                    data-aslah-control="true"
                    style={{
                      top: topY,
                      height: bandHeight,
                      width: `${thresholdWidthPercent}%`,
                      left: '50%',
                      transform: 'translateX(-50%)',
                    }}
                    className={`absolute z-10 ${
                      isUnlocked ? 'pointer-events-auto' : 'pointer-events-none'
                    }`}
                  >
                    {/* هاله کمرنگ بین دو خط */}
                    {settings.thresholdHaloEnabled && (
                      <div
                        style={{ backgroundColor: hexToRgba(note.color, 0.14) }}
                        className="absolute inset-0"
                      />
                    )}

                    {/* خط بالا (قابل کشیدن در حالت قفل باز) */}
                    <div
                      onPointerDown={(e) => startThresholdDrag(e, note, 'top')}
                      style={{
                        height: settings.thresholdThicknessPx,
                        backgroundColor: note.color,
                      }}
                      className={`absolute inset-x-0 top-0 ${
                        isUnlocked
                          ? 'touch-none cursor-ns-resize after:absolute after:inset-x-0 after:-top-3 after:-bottom-3 after:content-[""]'
                          : ''
                      }`}
                    />

                    {/* خط پایین (قابل کشیدن در حالت قفل باز) */}
                    <div
                      onPointerDown={(e) => startThresholdDrag(e, note, 'bottom')}
                      style={{
                        height: settings.thresholdThicknessPx,
                        backgroundColor: note.color,
                      }}
                      className={`absolute inset-x-0 bottom-0 ${
                        isUnlocked
                          ? 'touch-none cursor-ns-resize after:absolute after:inset-x-0 after:-top-3 after:-bottom-3 after:content-[""]'
                          : ''
                      }`}
                    />

                    {/* دستگیره جابه‌جایی کل نوار + تایید تیک در حالت باز بودن قفل */}
                    {isUnlocked && (
                      <div className="absolute -top-8 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 shadow-md ring-1 ring-black/10">
                        <button
                          type="button"
                          onPointerDown={(e) => startThresholdDrag(e, note, 'band')}
                          aria-label="جابه‌جایی کل تراز"
                          title="برای جابه‌جایی بکشید"
                          className="inline-flex h-6 w-6 touch-none cursor-grab items-center justify-center rounded-full text-[#35625b] active:cursor-grabbing"
                        >
                          <GripHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateVoiceNote(note.id, {
                              isLocked: true,
                              hasThreshold: true,
                            });
                          }}
                          aria-label="تایید و قفل تراز"
                          title="تایید ترازبندی"
                          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#15803d] text-white"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* آیکون صوت پررنگ + کنترل‌های پخش/حذف/قفل */}
                <div
                  data-aslah-control="true"
                  style={{ top: centerY }}
                  className="absolute right-1.5 z-20 flex -translate-y-1/2 items-center gap-1"
                >
                  <button
                    type="button"
                    onClick={(e) => handleAudioIconTap(note, e)}
                    aria-label="یادداشت صوتی"
                    title={
                      settings.playbackVisibility === 'hidden'
                        ? 'دوبار ضربه برای پخش و حذف'
                        : 'یادداشت صوتی'
                    }
                    style={{
                      backgroundColor: note.color,
                    }}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white shadow-sm ring-2 ring-white/80 transition-transform active:scale-95"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  {controlsVisible && (
                    <div className="flex items-center gap-1 rounded-full bg-white/95 px-1.5 py-0.5 text-[#143934] shadow-md ring-1 ring-black/10">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleTogglePlay(note);
                        }}
                        aria-label={isPlaying ? 'توقف پخش' : 'پخش صوت'}
                        title={isPlaying ? 'توقف' : 'پخش'}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#163d38] text-white"
                      >
                        {isPlaying ? (
                          <Pause className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                        )}
                      </button>

                      {/* دکمه قفل کوچک برای باز/بستن امکان جابه‌جایی ترازبندی */}
                      {showThreshold && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateVoiceNote(note.id, {
                              isLocked: !note.isLocked,
                              hasThreshold: true,
                            });
                          }}
                          aria-label={
                            note.isLocked
                              ? 'باز کردن قفل ترازبندی'
                              : 'قفل کردن ترازبندی'
                          }
                          title={
                            note.isLocked
                              ? 'باز کردن قفل جابه‌جایی تراز'
                              : 'قفل تراز'
                          }
                          className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full ${
                            note.isLocked
                              ? 'bg-[#eef3f2] text-[#35625b]'
                              : 'bg-[#fef3c7] text-[#b45309]'
                          }`}
                        >
                          {note.isLocked ? (
                            <Lock className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Unlock className="h-3 w-3" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      {/* حذف فوری بدون نیاز به تایید */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleInstantDelete(note.id);
                        }}
                        aria-label="حذف صوت"
                        title="حذف فوری"
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-[#b91c1c] hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* متن خالص کتاب با عرض و فاصله پاراگراف دلخواه */}
          <article
            style={{
              width: `${settings.lineWidthPercent}%`,
              fontFamily: activeFontFamily,
              fontSize: `${settings.fontSizePx}px`,
            }}
            className="mx-auto px-5 text-right leading-[1.95] sm:px-6"
          >
            {paragraphs.map((text, idx) => (
              <p
                key={idx}
                ref={(el) => {
                  paragraphRefs.current[idx] = el;
                }}
                style={{
                  marginBottom:
                    idx < paragraphs.length - 1
                      ? `${settings.paragraphGapEm}em`
                      : 0,
                }}
                className="whitespace-pre-wrap break-words"
              >
                {text}
              </p>
            ))}
          </article>
        </div>
      </div>

      {/* منوی تنظیمات اختصاصی اصلح (بازشو با دوبار زدن با دو انگشت روی صفحه) */}
      {showSettings && (
        <AslahSettingsModal
          settings={settings}
          isLandscape={isLandscape}
          isCssRotated={isCssRotated}
          onChange={onSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
