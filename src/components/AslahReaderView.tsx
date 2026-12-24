import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  GripHorizontal,
  History,
  Lock,
  Mic,
  MoveHorizontal,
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
import { AslahSettingsModal } from './AslahSettingsModal';

interface AslahReaderViewProps {
  book: AslahBookItem;
  orientation: 'portrait' | 'landscape';
  isCssRotated: boolean;
  onOrientationChange: (next: 'portrait' | 'landscape') => void;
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

interface CameraState {
  panX: number;
  panY: number;
  zoom: number;
}

interface RecordingOverlay {
  anchorY: number;
  freeWorldX?: number;
  paragraphIndex: number;
  offsetY: number;
}

const MIN_ZOOM = 0.02; // دور شدن بسیار زیاد در بیابان کاغذ (۲٪)
const MAX_ZOOM = 6.0;  // بزرگ‌نمایی بسیار نزدیک (۶۰۰٪)
const HORIZONTAL_LOCK_KEY = 'aslah_horizontal_lock_v1';

function loadHorizontalLock(): boolean {
  try {
    return window.localStorage.getItem(HORIZONTAL_LOCK_KEY) === '1';
  } catch {
    return false;
  }
}

function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}

export function AslahReaderView({
  book,
  orientation,
  isCssRotated,
  onOrientationChange,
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
  const [baseViewportW, setBaseViewportW] = useState(390);
  const [horizontalLocked, setHorizontalLocked] = useState<boolean>(() =>
    loadHorizontalLock()
  );
  const [camera, setCamera] = useState<CameraState>({ panX: 195, panY: 64, zoom: 1 });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const paragraphRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const cameraRef = useRef<CameraState>(camera);
  const lockHorizontalRef = useRef<boolean>(horizontalLocked);
  lockHorizontalRef.current = horizontalLocked;
  const dwellTimerRef = useRef<number | null>(null);
  const micNoticeTimerRef = useRef<number | null>(null);
  const initializedBookRef = useRef<string | null>(null);
  const savedPositionRef = useRef<AslahDwellPosition | null>(savedPosition);
  savedPositionRef.current = savedPosition;
  const userInteractedRef = useRef(false);
  const glideAnimRef = useRef<number | null>(null);
  const lastThresholdColorRef = useRef<string | null>(null);

  // Audio playback
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Recording state
  const holdTimerRef = useRef<number | null>(null);
  const holdActiveRef = useRef<{
    lx: number;
    ly: number;
    worldX: number;
    worldY: number;
    pIdx: number;
    pOff: number;
  } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);
  const recordingMetaRef = useRef<RecordingOverlay | null>(null);

  // Pan & Pinch state
  const panDragRef = useRef<{ lastLx: number; lastLy: number; moved: boolean } | null>(null);
  const pinchRef = useRef<{
    lastDist: number;
    lastMidLx: number;
    lastMidLy: number;
    startTime: number;
    maxMove: number;
  } | null>(null);
  const lastTwoFingerTapRef = useRef<number>(0);
  const mouseDownRef = useRef<{ lastLx: number; lastLy: number; moved: boolean } | null>(null);

  // Double-tap on audio icon
  const lastNoteTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  cameraRef.current = camera;

  const paragraphs = useMemo(() => {
    const rawLines = book.content.split(/\n+/);
    const cleaned = rawLines.map((l) => l.trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : [book.content];
  }, [book.content]);

  // عرض پایه کاغذ متن (بر حسب درصد تنظیم‌شده تا ۳ برابر عرض صفحه) — همیشه حول محور x=0 وسط‌چین می‌شود
  const paperWidthPx = useMemo(() => {
    const baseWidth = Math.max(340, baseViewportW);
    return Math.round(baseWidth * (settings.lineWidthPercent / 100));
  }, [baseViewportW, settings.lineWidthPercent]);

  const applyCameraImmediate = useCallback((next: CameraState) => {
    cameraRef.current = next;
    const worldEl = worldRef.current;
    if (worldEl) {
      worldEl.style.transform = `translate3d(${next.panX}px, ${next.panY}px, 0) scale(${next.zoom})`;
    }
  }, []);

  const commitCamera = useCallback(
    (next: CameraState) => {
      applyCameraImmediate(next);
      setCamera(next);
    },
    [applyCameraImmediate]
  );

  // تبدیل مختصات فیزیکی صفحه لمسی به مختصات محلی بوم (سازگار با چرخش ۹۰ درجه CSS)
  const clientToLocal = useCallback(
    (clientX: number, clientY: number): { lx: number; ly: number } => {
      const vp = viewportRef.current;
      if (!vp) return { lx: clientX, ly: clientY };
      const rect = vp.getBoundingClientRect();
      if (isCssRotated) {
        return {
          lx: clientY - rect.top,
          ly: rect.right - clientX,
        };
      }
      return {
        lx: clientX - rect.left,
        ly: clientY - rect.top,
      };
    },
    [isCssRotated]
  );

  const cancelGlide = useCallback(() => {
    if (glideAnimRef.current !== null) {
      window.cancelAnimationFrame(glideAnimRef.current);
      glideAnimRef.current = null;
    }
  }, []);

  const glideCameraTo = useCallback(
    (target: CameraState, durationMs = 420) => {
      cancelGlide();
      const start = cameraRef.current;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const next: CameraState = {
          panX: start.panX + (target.panX - start.panX) * eased,
          panY: start.panY + (target.panY - start.panY) * eased,
          zoom: start.zoom + (target.zoom - start.zoom) * eased,
        };
        applyCameraImmediate(next);
        if (t < 1) {
          glideAnimRef.current = window.requestAnimationFrame(step);
        } else {
          glideAnimRef.current = null;
          setCamera(next);
        }
      };

      glideAnimRef.current = window.requestAnimationFrame(step);
    },
    [applyCameraImmediate, cancelGlide]
  );

  // اندازه‌گیری اولیه بوم و ادامه خودکار دقیقاً از آخرین نقطه مطالعه ذخیره‌شده
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const w = vp.clientWidth || 390;
    const h = vp.clientHeight || 844;
    setBaseViewportW(w);

    if (initializedBookRef.current !== book.id) {
      initializedBookRef.current = book.id;
      userInteractedRef.current = false;
      const saved = savedPositionRef.current;
      if (saved) {
        const targetZoom = saved.zoom ? clampZoom(Math.max(0.5, saved.zoom)) : 1;
        const pEl = paragraphRefs.current[saved.paragraphIndex];
        if (pEl) {
          const worldY = pEl.offsetTop + saved.offsetInParagraph;
          commitCamera({
            zoom: targetZoom,
            panX:
              typeof saved.panX === 'number' && Math.abs(saved.panX - w / 2) < w * 0.45
                ? saved.panX
                : w / 2,
            panY: h * 0.44 - worldY * targetZoom,
          });
        } else if (typeof saved.panX === 'number' && typeof saved.panY === 'number') {
          commitCamera({ panX: saved.panX, panY: saved.panY, zoom: targetZoom });
        } else {
          commitCamera({
            panX: w / 2,
            panY: h * 0.44 - saved.scrollTop * targetZoom,
            zoom: targetZoom,
          });
        }
      } else {
        commitCamera({
          panX: w / 2,
          panY: 68,
          zoom: 1,
        });
      }
    }
  }, [book.id, commitCamera, orientation]);

  // پس از محاسبه ارتفاع نهایی پاراگراف‌ها/فونت، اگر کاربر هنوز صفحه را حرکت نداده، دقیقاً روی آخرین نقطه می‌نشیند
  useEffect(() => {
    const saved = savedPositionRef.current;
    if (!saved || userInteractedRef.current) return;
    const vp = viewportRef.current;
    if (!vp) return;
    const raf = window.requestAnimationFrame(() => {
      if (userInteractedRef.current) return;
      const pEl = paragraphRefs.current[saved.paragraphIndex];
      if (!pEl) return;
      const w = vp.clientWidth || 390;
      const h = vp.clientHeight || 844;
      const targetZoom = saved.zoom ? clampZoom(Math.max(0.5, saved.zoom)) : 1;
      const worldY = pEl.offsetTop + saved.offsetInParagraph;
      commitCamera({
        zoom: targetZoom,
        panX:
          typeof saved.panX === 'number' && Math.abs(saved.panX - w / 2) < w * 0.45
            ? saved.panX
            : w / 2,
        panY: h * 0.44 - worldY * targetZoom,
      });
    });
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, fontReadyTick, commitCamera]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => {
      setBaseViewportW(vp.clientWidth || 390);
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // بارگذاری فونت اختصاصی اصلح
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
          const weight = settings.isBold ? 700 : 400;
          void document.fonts
            .load(`${weight} ${settings.fontSizePx}px "${preset.family}"`)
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
  }, [settings.fontId, settings.fontSizePx, settings.isBold]);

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

  // بازمحاسبه مکان عمودی آیکون‌های صوت در دنیای بی‌نهایت
  const recomputeNoteAnchors = useCallback(() => {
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
    return () => window.cancelAnimationFrame(raf);
  }, [
    recomputeNoteAnchors,
    settings.fontId,
    settings.fontSizePx,
    settings.isBold,
    settings.paragraphGapEm,
    settings.lineHeight,
    settings.lineWidthPercent,
    paperWidthPx,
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
    }, 2800);
  }, []);

  // پاکسازی منابع هنگام خروج
  useEffect(() => {
    return () => {
      cancelGlide();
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
  }, [cancelGlide]);

  // کلیدهای میانبر دسکتاپ: Escape و M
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
   * ذخیره خودکار آخرین نقطه روی متن (توقف بیش از ۲ ثانیه).
   * فقط زمانی ذخیره می‌شود که مرکز دید کاربر واقعاً روی متن کتاب باشد، نه در بیابان خالی اطراف.
   */
  const recordDwellIfOnText = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const cam = cameraRef.current;
    if (cam.zoom < 0.35) return; // در نمای بسیار دور، نقطه خوانش بازنویسی نمی‌شود

    const viewW = vp.clientWidth;
    const viewH = vp.clientHeight;
    const centerWorldX = (viewW / 2 - cam.panX) / cam.zoom;
    const centerWorldY = (viewH * 0.44 - cam.panY) / cam.zoom;

    // بررسی اینکه مرکز دید روی عرض متن است
    const halfW = paperWidthPx / 2 + 48;
    if (Math.abs(centerWorldX) > halfW) return;

    let hitIdx = -1;
    let offsetInP = 0;

    for (let i = 0; i < paragraphRefs.current.length; i++) {
      const pEl = paragraphRefs.current[i];
      if (!pEl) continue;
      const pTop = pEl.offsetTop;
      const pBottom = pTop + pEl.offsetHeight;
      if (centerWorldY >= pTop - 22 && centerWorldY <= pBottom + 22) {
        hitIdx = i;
        offsetInP = Math.max(0, Math.min(pEl.offsetHeight, centerWorldY - pTop));
        break;
      }
    }

    if (hitIdx === -1) return;

    const totalH = Math.max(1, articleRef.current?.offsetHeight || 1);
    onPositionSave(book.id, {
      scrollTop: Math.round(centerWorldY),
      paragraphIndex: hitIdx,
      offsetInParagraph: Math.round(offsetInP),
      ratio: Number((centerWorldY / totalH).toFixed(4)),
      panX: Math.round(cam.panX),
      panY: Math.round(cam.panY),
      zoom: Number(cam.zoom.toFixed(4)),
      updatedAt: Date.now(),
    });
  }, [book.id, onPositionSave, paperWidthPx]);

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

  // پرش نرم به آخرین نقطه روی متن (حتی اگر تا ۲٪ در بیابان دور شده باشید)
  const handleJumpToLastPosition = () => {
    const vp = viewportRef.current;
    if (!vp || !savedPosition) return;

    const targetZoom = savedPosition.zoom
      ? clampZoom(Math.max(0.55, savedPosition.zoom))
      : 1;
    const viewW = vp.clientWidth;
    const viewH = vp.clientHeight;
    const pEl = paragraphRefs.current[savedPosition.paragraphIndex];

    if (pEl) {
      const worldY = pEl.offsetTop + savedPosition.offsetInParagraph;
      glideCameraTo({
        zoom: targetZoom,
        panX:
          typeof savedPosition.panX === 'number' && Math.abs(savedPosition.panX - viewW / 2) < viewW * 0.45
            ? savedPosition.panX
            : viewW / 2,
        panY: viewH * 0.44 - worldY * targetZoom,
      });
    } else if (
      typeof savedPosition.panX === 'number' &&
      typeof savedPosition.panY === 'number'
    ) {
      glideCameraTo({
        panX: savedPosition.panX,
        panY: savedPosition.panY,
        zoom: targetZoom,
      });
    }
  };

  // پیدا کردن نزدیک‌ترین پاراگراف به نقطه عمودی جهان
  const resolveParagraphAnchor = (worldY: number): { paragraphIndex: number; offsetY: number } => {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < paragraphRefs.current.length; i++) {
      const pEl = paragraphRefs.current[i];
      if (!pEl) continue;
      const top = pEl.offsetTop;
      const bottom = top + pEl.offsetHeight;
      if (worldY >= top && worldY <= bottom) {
        return { paragraphIndex: i, offsetY: worldY - top };
      }
      const dist = Math.min(Math.abs(worldY - top), Math.abs(worldY - bottom));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const pEl = paragraphRefs.current[bestIdx];
    return {
      paragraphIndex: bestIdx,
      offsetY: pEl ? Math.max(0, worldY - pEl.offsetTop) : worldY,
    };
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

      const previousColor =
        lastThresholdColorRef.current ??
        (voiceNotes.length > 0 ? voiceNotes[voiceNotes.length - 1].color : null);
      const color =
        settings.thresholdColorMode === 'manual'
          ? settings.thresholdManualColor
          : pickRandomThresholdColor(previousColor);
      lastThresholdColorRef.current = color;

      const newNote: AslahVoiceNote = {
        id,
        bookId: book.id,
        paragraphIndex: meta.paragraphIndex,
        offsetY: meta.offsetY,
        fallbackY: meta.anchorY,
        ...(typeof meta.freeWorldX === 'number'
          ? { freeWorldX: Math.round(meta.freeWorldX) }
          : {}),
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
    voiceNotes,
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
        // اگر کاربر در حین نمایش پنجره اجازه دستش را برداشته، ضبط متوقف می‌شود اما اجازه گرفته‌شده باقی می‌ماند
        if (!holdActiveRef.current) {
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
        // Ignore denied/cancelled recording attempts
      }
    },
    [showTempNotice]
  );

  const cancelHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdActiveRef.current = null;
  };

  // --- ژست‌های لمسی بوم بی‌نهایت: پن آزاد ۱ انگشتی + پینچ/زوم ۲ انگشتی + دابل‌تب ۲ انگشتی + نگه‌داشتن برای ضبط ---
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (showSettings) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-aslah-control="true"]')) return;

    cancelGlide();
    userInteractedRef.current = true;

    if (e.touches.length === 2) {
      cancelHoldTimer();
      panDragRef.current = null;
      if (mediaRecorderRef.current) {
        stopRecordingAndSave();
      }
      const p1 = clientToLocal(e.touches[0].clientX, e.touches[0].clientY);
      const p2 = clientToLocal(e.touches[1].clientX, e.touches[1].clientY);
      const dist = Math.hypot(p2.lx - p1.lx, p2.ly - p1.ly);
      pinchRef.current = {
        lastDist: Math.max(10, dist),
        lastMidLx: (p1.lx + p2.lx) / 2,
        lastMidLy: (p1.ly + p2.ly) / 2,
        startTime: Date.now(),
        maxMove: 0,
      };
      return;
    }

    if (e.touches.length === 1) {
      const p = clientToLocal(e.touches[0].clientX, e.touches[0].clientY);
      panDragRef.current = { lastLx: p.lx, lastLy: p.ly, moved: false };

      const cam = cameraRef.current;
      const worldX = (p.lx - cam.panX) / cam.zoom;
      const worldY = (p.ly - cam.panY) / cam.zoom;
      const anchor = resolveParagraphAnchor(worldY);
      holdActiveRef.current = {
        lx: p.lx,
        ly: p.ly,
        worldX,
        worldY,
        pIdx: anchor.paragraphIndex,
        pOff: anchor.offsetY,
      };
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        if (!holdActiveRef.current) return;
        const meta: RecordingOverlay = {
          anchorY: holdActiveRef.current.worldY,
          ...(settings.audioFreePlacement
            ? { freeWorldX: holdActiveRef.current.worldX }
            : {}),
          paragraphIndex: holdActiveRef.current.pIdx,
          offsetY: holdActiveRef.current.pOff,
        };
        panDragRef.current = null;
        void startRecordingAt(meta);
      }, 420);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (showSettings) return;

    // زوم و جابه‌جایی همزمان با دو انگشت
    if (e.touches.length === 2 && pinchRef.current) {
      const p1 = clientToLocal(e.touches[0].clientX, e.touches[0].clientY);
      const p2 = clientToLocal(e.touches[1].clientX, e.touches[1].clientY);
      const dist = Math.max(10, Math.hypot(p2.lx - p1.lx, p2.ly - p1.ly));
      const midLx = (p1.lx + p2.lx) / 2;
      const midLy = (p1.ly + p2.ly) / 2;

      const prev = pinchRef.current;
      const distDelta = Math.abs(dist - prev.lastDist);
      const midDelta = Math.hypot(midLx - prev.lastMidLx, midLy - prev.lastMidLy);
      prev.maxMove += distDelta + midDelta;

      const cam = cameraRef.current;
      if (lockHorizontalRef.current) {
        // در حالت قفل: فقط حرکت عمودی مجاز است (بدون چپ/راست و بدون زوم)
        const midDy = midLy - prev.lastMidLy;
        applyCameraImmediate({
          zoom: cam.zoom,
          panX: cam.panX,
          panY: cam.panY + midDy,
        });
      } else {
        const ratio = dist / prev.lastDist;
        const nextZoom = clampZoom(cam.zoom * ratio);
        const worldX = (prev.lastMidLx - cam.panX) / cam.zoom;
        const worldY = (prev.lastMidLy - cam.panY) / cam.zoom;

        applyCameraImmediate({
          zoom: nextZoom,
          panX: midLx - worldX * nextZoom,
          panY: midLy - worldY * nextZoom,
        });
      }

      prev.lastDist = dist;
      prev.lastMidLx = midLx;
      prev.lastMidLy = midLy;
      scheduleDwellCheck();
      return;
    }

    // جابه‌جایی آزاد در همه جهات با یک انگشت (تا زمانی که ضبط شروع نشده باشد)
    if (e.touches.length === 1 && panDragRef.current && !mediaRecorderRef.current) {
      const p = clientToLocal(e.touches[0].clientX, e.touches[0].clientY);
      const dx = p.lx - panDragRef.current.lastLx;
      const dy = p.ly - panDragRef.current.lastLy;
      panDragRef.current.lastLx = p.lx;
      panDragRef.current.lastLy = p.ly;

      if (holdActiveRef.current) {
        const total = Math.hypot(
          p.lx - holdActiveRef.current.lx,
          p.ly - holdActiveRef.current.ly
        );
        if (total > 10) {
          cancelHoldTimer();
          panDragRef.current.moved = true;
        }
      }

      if (panDragRef.current.moved || Math.hypot(dx, dy) > 1.5) {
        const cam = cameraRef.current;
        applyCameraImmediate({
          zoom: cam.zoom,
          panX: lockHorizontalRef.current ? cam.panX : cam.panX + dx,
          panY: cam.panY + dy,
        });
        scheduleDwellCheck();
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pinchRef.current && e.touches.length < 2) {
      const p = pinchRef.current;
      pinchRef.current = null;
      const elapsed = Date.now() - p.startTime;
      if (elapsed < 340 && p.maxMove < 26) {
        const now = Date.now();
        if (now - lastTwoFingerTapRef.current < 560) {
          lastTwoFingerTapRef.current = 0;
          setShowSettings((v) => !v);
        } else {
          lastTwoFingerTapRef.current = now;
        }
      } else {
        setCamera({ ...cameraRef.current });
        scheduleDwellCheck();
      }
      return;
    }

    if (e.touches.length === 0) {
      if (mediaRecorderRef.current) {
        stopRecordingAndSave();
        holdActiveRef.current = null;
        return;
      }
      if (panDragRef.current?.moved) {
        setCamera({ ...cameraRef.current });
        scheduleDwellCheck();
      }
      panDragRef.current = null;
      cancelHoldTimer();
    }
  };

  // --- کنترل ماوس و چرخ ماوس (دسکتاپ) ---
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || showSettings) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-aslah-control="true"]')) return;

    cancelGlide();
    userInteractedRef.current = true;
    const p = clientToLocal(e.clientX, e.clientY);
    mouseDownRef.current = { lastLx: p.lx, lastLy: p.ly, moved: false };

    const cam = cameraRef.current;
    const worldX = (p.lx - cam.panX) / cam.zoom;
    const worldY = (p.ly - cam.panY) / cam.zoom;
    const anchor = resolveParagraphAnchor(worldY);
    holdActiveRef.current = {
      lx: p.lx,
      ly: p.ly,
      worldX,
      worldY,
      pIdx: anchor.paragraphIndex,
      pOff: anchor.offsetY,
    };
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      if (!holdActiveRef.current) return;
      mouseDownRef.current = null;
      void startRecordingAt({
        anchorY: holdActiveRef.current.worldY,
        ...(settings.audioFreePlacement
          ? { freeWorldX: holdActiveRef.current.worldX }
          : {}),
        paragraphIndex: holdActiveRef.current.pIdx,
        offsetY: holdActiveRef.current.pOff,
      });
    }, 480);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mouseDownRef.current || mediaRecorderRef.current) return;
    const p = clientToLocal(e.clientX, e.clientY);
    const dx = p.lx - mouseDownRef.current.lastLx;
    const dy = p.ly - mouseDownRef.current.lastLy;
    mouseDownRef.current.lastLx = p.lx;
    mouseDownRef.current.lastLy = p.ly;

    if (holdActiveRef.current) {
      const dist = Math.hypot(
        p.lx - holdActiveRef.current.lx,
        p.ly - holdActiveRef.current.ly
      );
      if (dist > 8) {
        cancelHoldTimer();
        mouseDownRef.current.moved = true;
      }
    }

    if (mouseDownRef.current.moved) {
      const cam = cameraRef.current;
      applyCameraImmediate({
        zoom: cam.zoom,
        panX: lockHorizontalRef.current ? cam.panX : cam.panX + dx,
        panY: cam.panY + dy,
      });
      scheduleDwellCheck();
    }
  };

  const handleMouseUp = () => {
    if (mediaRecorderRef.current) {
      stopRecordingAndSave();
      holdActiveRef.current = null;
      return;
    }
    if (mouseDownRef.current?.moved) {
      setCamera({ ...cameraRef.current });
      scheduleDwellCheck();
    }
    mouseDownRef.current = null;
    cancelHoldTimer();
  };

  // زوم بی‌نهایت با چرخ ماوس یا ترکپد حول موقعیت اشاره‌گر
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (showSettings) return;
      e.preventDefault();
      cancelGlide();
      userInteractedRef.current = true;
      const cam = cameraRef.current;
      if (lockHorizontalRef.current) {
        // در حالت قفل: چرخ ماوس فقط بالا/پایین می‌برد و زوم غیرفعال است
        applyCameraImmediate({
          zoom: cam.zoom,
          panX: cam.panX,
          panY: cam.panY - e.deltaY,
        });
      } else {
        const p = clientToLocal(e.clientX, e.clientY);
        const factor = Math.exp(-e.deltaY * 0.0022);
        const nextZoom = clampZoom(cam.zoom * factor);
        const worldX = (p.lx - cam.panX) / cam.zoom;
        const worldY = (p.ly - cam.panY) / cam.zoom;

        applyCameraImmediate({
          zoom: nextZoom,
          panX: p.lx - worldX * nextZoom,
          panY: p.ly - worldY * nextZoom,
        });
      }
      scheduleDwellCheck();
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [applyCameraImmediate, cancelGlide, clientToLocal, scheduleDwellCheck, showSettings]);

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

  // حذف فوری بدون نیاز به تایید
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

  // کشیدن خط بالا، پایین یا کل نوار آستانه بدون هیچ محدودیتی (بدون حرکت خودکار در لبه‌ها)
  const startThresholdDrag = (
    e: React.PointerEvent<HTMLElement>,
    note: AslahVoiceNote,
    part: 'top' | 'bottom' | 'band'
  ) => {
    if (note.isLocked) return;
    e.stopPropagation();
    e.preventDefault();
    cancelHoldTimer();
    cancelGlide();
    userInteractedRef.current = true;
    panDragRef.current = null;
    mouseDownRef.current = null;

    const captureTarget = e.currentTarget;
    const pointerId = e.pointerId;
    try {
      captureTarget.setPointerCapture?.(pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    let lastX = e.clientX;
    let lastY = e.clientY;
    let curTop = note.topOffsetPx;
    let curBottom = note.bottomOffsetPx;
    let curShift = note.bandShiftPx;

    const onMove = (ev: PointerEvent) => {
      const screenDy = isCssRotated ? -(ev.clientX - lastX) : ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      const worldDy = screenDy / Math.max(0.05, cameraRef.current.zoom);
      if (Math.abs(worldDy) < 0.01) return;

      if (part === 'top') {
        curTop = Math.min(curBottom - 16, curTop + worldDy);
        onUpdateVoiceNote(note.id, { topOffsetPx: Math.round(curTop) });
      } else if (part === 'bottom') {
        curBottom = Math.max(curTop + 16, curBottom + worldDy);
        onUpdateVoiceNote(note.id, { bottomOffsetPx: Math.round(curBottom) });
      } else {
        curShift = curShift + worldDy;
        onUpdateVoiceNote(note.id, { bandShiftPx: Math.round(curShift) });
      }
    };

    const onUp = () => {
      try {
        captureTarget.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore
      }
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
    if (settings.playbackVisibility === 'visible') return;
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

  const thresholdWidthPx =
    settings.thresholdLengthMode === 'manual'
      ? Math.round(
          Math.max(340, baseViewportW) *
            (settings.thresholdManualWidthPercent / 100)
        )
      : paperWidthPx;

  // ناحیه لمس بسیار بزرگ و جبران‌شده با زوم برای گرفتن بسیار راحت خطوط تراز
  const lineHitHalfPx = Math.max(26, Math.min(220, 28 / Math.max(0.12, camera.zoom)));

  const subtleBtnClass = isDarkBg
    ? 'bg-black/25 text-white/75 hover:bg-black/45 hover:text-white'
    : 'bg-white/65 text-[#2d3b38]/70 hover:bg-white/95 hover:text-[#143934]';

  return (
    <div
      style={{ backgroundColor: settings.bgColor, color: settings.textColor }}
      className="relative h-full w-full overflow-hidden select-none"
    >
      {/* آیکون‌های ظریف شناور: بازگشت و قفل حرکت افقی (راست، روبه‌روی ساعت قبلی) و پرش به آخرین نقطه (چپ) */}
      <div
        dir="rtl"
        className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5"
      >
        <button
          type="button"
          data-aslah-control="true"
          onClick={onBack}
          aria-label="بازگشت به کتابخانه اصلح"
          title="بازگشت"
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-[2px] transition-colors ${subtleBtnClass}`}
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          data-aslah-control="true"
          aria-pressed={horizontalLocked}
          onClick={() => {
            setHorizontalLocked((prev) => {
              const next = !prev;
              try {
                window.localStorage.setItem(HORIZONTAL_LOCK_KEY, next ? '1' : '0');
              } catch {
                // Ignore storage quota errors
              }
              return next;
            });
          }}
          aria-label={
            horizontalLocked
              ? 'باز کردن حرکت افقی و بزرگ‌نمایی'
              : 'قفل کردن حرکت افقی و بزرگ‌نمایی (فقط بالا و پایین)'
          }
          title={
            horizontalLocked
              ? 'قفل فعال: فقط بالا و پایین (بدون چپ/راست و زوم)'
              : 'قفل افقی و زوم (فقط بالا و پایین)'
          }
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-[2px] transition-colors ${
            horizontalLocked
              ? isDarkBg
                ? 'bg-white/90 text-[#143934] shadow-sm'
                : 'bg-[#163d38]/85 text-white shadow-sm'
              : subtleBtnClass
          }`}
        >
          {horizontalLocked ? (
            <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
          ) : (
            <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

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
        <div className="pointer-events-none absolute top-12 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-3.5 py-1 text-xs font-medium text-white shadow-md">
          {micNotice}
        </div>
      )}

      {/* بوم بیابانی بی‌نهایت: پن آزاد در همه جهات + زوم بسیار وسیع تا ۲٪ */}
      <div
        ref={viewportRef}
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
        className="relative h-full w-full touch-none overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <div
          ref={worldRef}
          dir="ltr"
          style={{
            transform: `translate3d(${camera.panX}px, ${camera.panY}px, 0) scale(${camera.zoom})`,
            transformOrigin: '0 0',
          }}
          className="absolute top-0 left-0 h-0 w-0 will-change-transform"
        >
          {/* متن خالص رها در مرکز بیابان (از -paperWidth/2 تا +paperWidth/2) */}
          <article
            ref={articleRef}
            dir="rtl"
            style={{
              width: `${paperWidthPx}px`,
              left: `${-paperWidthPx / 2}px`,
              fontFamily: activeFontFamily,
              fontSize: `${settings.fontSizePx}px`,
              fontWeight: settings.isBold ? 700 : 400,
              lineHeight: settings.lineHeight,
            }}
            className="absolute top-0 px-4 text-right"
          >
            {/* نشانگر میکروفون کمرنگ + نبض ملایم هنگام ضبط */}
            {recordingOverlay && (
              <div
                aria-live="polite"
                style={
                  typeof recordingOverlay.freeWorldX === 'number'
                    ? {
                        top: recordingOverlay.anchorY,
                        left: `calc(50% + ${recordingOverlay.freeWorldX}px)`,
                      }
                    : {
                        top: recordingOverlay.anchorY,
                        left: '100%',
                        marginLeft: `${settings.audioIconGapPx}px`,
                      }
                }
                className={`pointer-events-none absolute z-30 ${
                  typeof recordingOverlay.freeWorldX === 'number'
                    ? '-translate-x-1/2 -translate-y-1/2'
                    : '-translate-y-1/2'
                }`}
              >
                <div className="relative flex h-11 w-11 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 animate-ping rounded-full bg-[#b91c1c]/20"
                  />
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#b91c1c]/15 text-[#b91c1c]/65">
                    <Mic className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            )}

            {/* صوت‌های ذخیره‌شده و خطوط آستانه همراه با متن روی بوم بی‌نهایت */}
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
                  {/* خطوط موازی آستانه و هاله */}
                  {showThreshold && (
                    <div
                      data-aslah-control="true"
                      style={{
                        top: topY,
                        height: bandHeight,
                        width: `${thresholdWidthPx}px`,
                        left: '50%',
                        transform: 'translateX(-50%)',
                      }}
                      className={`absolute z-10 ${
                        isUnlocked ? 'pointer-events-auto' : 'pointer-events-none'
                      }`}
                    >
                      {settings.thresholdHaloEnabled && (
                        <div
                          style={{ backgroundColor: hexToRgba(note.color, 0.14) }}
                          className="absolute inset-0"
                        />
                      )}

                      {/* خط بالا با ناحیه گرفتن بسیار بزرگ و دستگیره واضح */}
                      <div
                        style={{
                          height: settings.thresholdThicknessPx,
                          backgroundColor: note.color,
                        }}
                        className="absolute inset-x-0 top-0"
                      />
                      {isUnlocked && (
                        <div
                          onPointerDown={(e) => startThresholdDrag(e, note, 'top')}
                          style={{
                            top: -Math.round(lineHitHalfPx * 1.4),
                            height: Math.round(lineHitHalfPx * 2.0),
                          }}
                          className="absolute inset-x-0 z-20 touch-none cursor-ns-resize"
                        >
                          <span
                            style={{
                              backgroundColor: note.color,
                              top: Math.round(lineHitHalfPx * 1.4),
                            }}
                            className="absolute left-1/2 h-2.5 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-90 shadow-md ring-2 ring-white"
                          />
                        </div>
                      )}

                      {/* خط پایین با ناحیه گرفتن بسیار بزرگ و دستگیره واضح */}
                      <div
                        style={{
                          height: settings.thresholdThicknessPx,
                          backgroundColor: note.color,
                        }}
                        className="absolute inset-x-0 bottom-0"
                      />
                      {isUnlocked && (
                        <div
                          onPointerDown={(e) => startThresholdDrag(e, note, 'bottom')}
                          style={{
                            bottom: -Math.round(lineHitHalfPx * 1.4),
                            height: Math.round(lineHitHalfPx * 2.0),
                          }}
                          className="absolute inset-x-0 z-20 touch-none cursor-ns-resize"
                        >
                          <span
                            style={{
                              backgroundColor: note.color,
                              bottom: Math.round(lineHitHalfPx * 1.4),
                            }}
                            className="absolute left-1/2 h-2.5 w-16 -translate-x-1/2 translate-y-1/2 rounded-full opacity-90 shadow-md ring-2 ring-white"
                          />
                        </div>
                      )}

                      {isUnlocked && (
                        <>
                          <div className="absolute -top-14 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-2.5 py-1 shadow-lg ring-1 ring-black/15">
                            <button
                              type="button"
                              onPointerDown={(e) => startThresholdDrag(e, note, 'band')}
                              aria-label="جابه‌جایی کل تراز"
                              title="برای جابه‌جایی کل تراز بکشید"
                              className="inline-flex h-9 w-9 touch-none cursor-grab items-center justify-center rounded-full bg-[#edf4f2] text-[#143934] active:cursor-grabbing"
                            >
                              <GripHorizontal className="h-5 w-5" aria-hidden="true" />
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
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#15803d] text-white shadow-sm hover:bg-[#166534]"
                            >
                              <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="absolute -bottom-14 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-2.5 py-1 shadow-lg ring-1 ring-black/15">
                            <button
                              type="button"
                              onPointerDown={(e) => startThresholdDrag(e, note, 'band')}
                              aria-label="جابه‌جایی کل تراز"
                              title="برای جابه‌جایی کل تراز بکشید"
                              className="inline-flex h-9 w-9 touch-none cursor-grab items-center justify-center rounded-full bg-[#edf4f2] text-[#143934] active:cursor-grabbing"
                            >
                              <GripHorizontal className="h-5 w-5" aria-hidden="true" />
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
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#15803d] text-white shadow-sm hover:bg-[#166534]"
                            >
                              <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* آیکون صوت پررنگ + کنترل‌ها با قابلیت تغییر اندازه و فاصله از متن یا قرارگیری آزاد */}
                  {(() => {
                    const isFreePlaced = typeof note.freeWorldX === 'number';
                    const isVerticalVisible =
                      settings.playbackVisibility === 'visible' &&
                      settings.playbackLayout === 'vertical';
                    const widgetStyle: React.CSSProperties = isFreePlaced
                      ? {
                          top: centerY,
                          left: `calc(50% + ${note.freeWorldX}px)`,
                          transform: isVerticalVisible
                            ? `translate(-50%, -18px) scale(${settings.audioControlsScale})`
                            : `translate(-50%, -50%) scale(${settings.audioControlsScale})`,
                          transformOrigin: isVerticalVisible
                            ? 'center top'
                            : 'center center',
                        }
                      : {
                          top: centerY,
                          left: '100%',
                          marginLeft: `${settings.audioIconGapPx}px`,
                          transform: isVerticalVisible
                            ? `translateY(-18px) scale(${settings.audioControlsScale})`
                            : `translateY(-50%) scale(${settings.audioControlsScale})`,
                          transformOrigin: isVerticalVisible
                            ? 'left top'
                            : 'left center',
                        };
                    return (
                  <div
                    data-aslah-control="true"
                    dir="ltr"
                    style={widgetStyle}
                    className={`absolute flex whitespace-nowrap ${
                      isVerticalVisible
                        ? 'flex-col items-center gap-2'
                        : 'items-center gap-2'
                    } ${expandedNoteId === note.id ? 'z-30' : 'z-20'}`}
                  >
                    <div className="relative h-9 w-9 shrink-0">
                      {/* منوی شاخه‌ای بالای آیکون صوت در حالت پنهان (دوبار کلیک) */}
                      {settings.playbackVisibility === 'hidden' && (() => {
                        const isOpen = expandedNoteId === note.id;
                        const playPos = showThreshold
                          ? { x: 44, y: -38 }
                          : { x: 30, y: -46 };
                        const lockPos = { x: 0, y: -56 };
                        const trashPos = showThreshold
                          ? { x: -44, y: -38 }
                          : { x: -30, y: -46 };

                        return (
                          <div
                            aria-hidden={!isOpen}
                            className={`absolute top-1/2 left-1/2 h-0 w-0 ${
                              isOpen ? 'pointer-events-auto' : 'pointer-events-none'
                            }`}
                          >
                            {/* خطوط شاخه‌ای ظریف بین آیکون اصلی و ۳ دکمه بالا */}
                            <svg
                              width="120"
                              height="80"
                              viewBox="-60 -72 120 80"
                              className={`pointer-events-none absolute -top-[72px] -left-[60px] overflow-visible transition-opacity duration-200 ${
                                isOpen ? 'opacity-55' : 'opacity-0'
                              }`}
                            >
                              <line
                                x1="0"
                                y1="0"
                                x2={playPos.x}
                                y2={playPos.y}
                                stroke={note.color}
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                              {showThreshold && (
                                <line
                                  x1="0"
                                  y1="0"
                                  x2={lockPos.x}
                                  y2={lockPos.y}
                                  stroke={note.color}
                                  strokeWidth="1.6"
                                  strokeLinecap="round"
                                />
                              )}
                              <line
                                x1="0"
                                y1="0"
                                x2={trashPos.x}
                                y2={trashPos.y}
                                stroke={note.color}
                                strokeWidth="1.6"
                                strokeLinecap="round"
                              />
                            </svg>

                            {/* بالا راست: پخش / توقف */}
                            <button
                              type="button"
                              tabIndex={isOpen ? 0 : -1}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleTogglePlay(note);
                              }}
                              aria-label={isPlaying ? 'توقف پخش' : 'پخش صوت'}
                              title={isPlaying ? 'توقف' : 'پخش'}
                              style={{
                                transform: isOpen
                                  ? `translate(calc(-50% + ${playPos.x}px), calc(-50% + ${playPos.y}px)) scale(1)`
                                  : 'translate(-50%, -50%) scale(0.4)',
                              }}
                              className={`absolute top-0 left-0 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#163d38] text-white shadow-lg ring-2 ring-white transition-all duration-200 ${
                                isOpen ? 'opacity-100' : 'opacity-0'
                              }`}
                            >
                              {isPlaying ? (
                                <Pause className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                              )}
                            </button>

                            {/* بالا وسط: قفل / باز کردن قفل تراز */}
                            {showThreshold && (
                              <button
                                type="button"
                                tabIndex={isOpen ? 0 : -1}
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
                                style={{
                                  transform: isOpen
                                    ? `translate(calc(-50% + ${lockPos.x}px), calc(-50% + ${lockPos.y}px)) scale(1)`
                                    : 'translate(-50%, -50%) scale(0.4)',
                                }}
                                className={`absolute top-0 left-0 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full shadow-lg ring-2 ring-white transition-all duration-200 ${
                                  note.isLocked
                                    ? 'bg-[#eef3f2] text-[#35625b]'
                                    : 'bg-[#fef3c7] text-[#b45309]'
                                } ${isOpen ? 'opacity-100' : 'opacity-0'}`}
                              >
                                {note.isLocked ? (
                                  <Lock className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Unlock className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            )}

                            {/* بالا چپ: حذف فوری */}
                            <button
                              type="button"
                              tabIndex={isOpen ? 0 : -1}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInstantDelete(note.id);
                              }}
                              aria-label="حذف صوت"
                              title="حذف فوری"
                              style={{
                                transform: isOpen
                                  ? `translate(calc(-50% + ${trashPos.x}px), calc(-50% + ${trashPos.y}px)) scale(1)`
                                  : 'translate(-50%, -50%) scale(0.4)',
                              }}
                              className={`absolute top-0 left-0 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-[#b91c1c] shadow-lg ring-2 ring-white hover:bg-red-50 transition-all duration-200 ${
                                isOpen ? 'opacity-100' : 'opacity-0'
                              }`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={(e) => handleAudioIconTap(note, e)}
                        aria-label="یادداشت صوتی"
                        title={
                          settings.playbackVisibility === 'hidden'
                            ? 'دوبار ضربه برای پخش و حذف'
                            : 'یادداشت صوتی'
                        }
                        style={{ backgroundColor: note.color }}
                        className="relative z-10 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white shadow-md ring-2 ring-white/90 transition-transform active:scale-95"
                      >
                        <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* حالت همیشگی (روی آیکون صوت): افقی کنار آیکون یا عمودی زیر آیکون */}
                    {settings.playbackVisibility === 'visible' && controlsVisible && (
                      <div
                        className={`flex items-center gap-1.5 rounded-full bg-white/95 text-[#143934] shadow-lg ring-1 ring-black/15 ${
                          settings.playbackLayout === 'vertical'
                            ? 'flex-col px-1 py-2'
                            : 'px-2 py-1'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleTogglePlay(note);
                          }}
                          aria-label={isPlaying ? 'توقف پخش' : 'پخش صوت'}
                          title={isPlaying ? 'توقف' : 'پخش'}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#163d38] text-white"
                        >
                          {isPlaying ? (
                            <Pause className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                          )}
                        </button>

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
                            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${
                              note.isLocked
                                ? 'bg-[#eef3f2] text-[#35625b]'
                                : 'bg-[#fef3c7] text-[#b45309]'
                            }`}
                          >
                            {note.isLocked ? (
                              <Lock className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Unlock className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleInstantDelete(note.id);
                          }}
                          aria-label="حذف صوت"
                          title="حذف فوری"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#b91c1c] hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                    );
                  })()}
                </div>
              );
            })}

            {/* پاراگراف‌های کتاب */}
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

      {/* منوی تنظیمات اختصاصی اصلح (دوبار ضربه با دو انگشت روی صفحه) */}
      {showSettings && (
        <AslahSettingsModal
          settings={settings}
          orientation={orientation}
          isLandscape={isLandscape}
          isCssRotated={isCssRotated}
          onOrientationChange={onOrientationChange}
          onChange={onSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
