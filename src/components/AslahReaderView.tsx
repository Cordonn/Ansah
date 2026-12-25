import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronLeft,
  GripHorizontal,
  Lock,
  MapPin,
  Mic,
  MoveHorizontal,
  NotebookPen,
  Pause,
  Pencil,
  Play,
  Trash2,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import {
  AslahBookItem,
  AslahBookmark,
  AslahDwellPosition,
  AslahSettings,
  AslahVoiceNote,
  getBookmarkGradientById,
  hexToRgba,
  pickRandomThresholdColor,
  resolveBookmarkGradientIdFromSettings,
} from '../types/aslah';
import {
  DEFAULT_PERSIAN_FONT_STACK,
  PRESET_ARABIC_FONTS,
  ensureAnsahCustomFontLoaded,
  ensurePresetFontLink,
  getAnsahCustomFontFamily,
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
import { getCssRotateSign } from '../utils/orientation';

interface AslahReaderViewProps {
  book: AslahBookItem;
  orientation: 'portrait' | 'landscape';
  landscapeSide?: 'right' | 'left';
  isCssRotated: boolean;
  onOrientationChange: (next: 'portrait' | 'landscape') => void;
  onRotateIconTap?: () => void;
  settings: AslahSettings;
  savedPosition: AslahDwellPosition | null;
  voiceNotes: AslahVoiceNote[];
  bookmarks: AslahBookmark[];
  initialBookmarkTarget?: AslahBookmark | null;
  onSettingsChange: (next: AslahSettings) => void;
  onPositionSave: (bookId: string, pos: AslahDwellPosition) => void;
  onAddVoiceNote: (note: AslahVoiceNote) => void;
  onUpdateVoiceNote: (noteId: string, patch: Partial<AslahVoiceNote>) => void;
  onDeleteVoiceNote: (noteId: string) => void;
  onAddBookmark: (bookmark: AslahBookmark) => void;
  onUpdateBookmark: (bookmark: AslahBookmark) => void;
  onDeleteBookmark: (bookmarkId: string) => void;
  onBack: () => void;
}

interface DraftBookmarkBand {
  editingBookmarkId?: string;
  paragraphIndex: number;
  offsetY: number;
  fallbackY: number;
  topOffsetPx: number;
  bottomOffsetPx: number;
  bandShiftPx: number;
  gradientId: string;
  note: string;
  showNoteInput: boolean;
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

interface LockedRecordingState {
  topWorldY: number;
  dockAnchorLocalY: number;
  color: string;
  freeWorldX?: number;
  paragraphIndex: number;
  offsetY: number;
  useThreshold: boolean;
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

interface WordCharRange {
  start: number;
  end: number;
}

function getWordCharRanges(text: string): WordCharRange[] {
  const ranges: WordCharRange[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

function measureRectWorldBounds(
  rect: DOMRect,
  articleRect: DOMRect,
  zoom: number,
  isCssRotated: boolean
): { top: number; bottom: number } {
  const safeZoom = Math.max(MIN_ZOOM, zoom);
  if (isCssRotated) {
    if (getCssRotateSign() === -1) {
      return {
        top: (rect.left - articleRect.left) / safeZoom,
        bottom: (rect.right - articleRect.left) / safeZoom,
      };
    }
    return {
      top: (articleRect.right - rect.right) / safeZoom,
      bottom: (articleRect.right - rect.left) / safeZoom,
    };
  }
  return {
    top: (rect.top - articleRect.top) / safeZoom,
    bottom: (rect.bottom - articleRect.top) / safeZoom,
  };
}

function measureWordWorldBounds(
  pEl: HTMLParagraphElement,
  charRange: WordCharRange,
  articleRect: DOMRect,
  zoom: number,
  isCssRotated: boolean,
  reuseRange?: Range
): { top: number; bottom: number } | null {
  const textNode = pEl.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return null;
  const textLen = textNode.textContent?.length ?? 0;
  if (textLen === 0 || charRange.start >= textLen) return null;
  const end = Math.min(charRange.end, textLen);
  const range = reuseRange ?? document.createRange();
  range.setStart(textNode, charRange.start);
  range.setEnd(textNode, end);
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return measureRectWorldBounds(rect, articleRect, zoom, isCssRotated);
}

interface WordAnchoredBand {
  paragraphIndex: number;
  offsetY: number;
  fallbackY: number;
  topOffsetPx: number;
  bottomOffsetPx: number;
  bandShiftPx: number;
  startParagraphIndex?: number;
  startWordIndex?: number;
  endParagraphIndex?: number;
  endWordIndex?: number;
}

interface DetectedWordRange {
  startParagraphIndex: number;
  startWordIndex: number;
  endParagraphIndex: number;
  endWordIndex: number;
  words: string[];
}

function detectWordRangeInBand(
  bandTop: number,
  bandBottom: number,
  pEls: (HTMLParagraphElement | null)[],
  paragraphTexts: string[],
  articleEl: HTMLElement | null,
  zoom: number,
  isCssRotated: boolean,
  cachedWordRanges?: WordCharRange[][],
  cachedArticleRect?: DOMRect | null
): DetectedWordRange | null {
  const articleRect = cachedArticleRect ?? articleEl?.getBoundingClientRect() ?? null;
  if (!articleRect) return null;

  const strictWords: { pIdx: number; wIdx: number; text: string }[] = [];
  const looseWords: { pIdx: number; wIdx: number; text: string }[] = [];
  const reusableRange = document.createRange();

  for (let i = 0; i < pEls.length; i++) {
    const el = pEls[i];
    const pText = paragraphTexts[i];
    if (!el || !pText) continue;
    const pTop = el.offsetTop;
    const pBottom = pTop + el.offsetHeight;
    if (pBottom < bandTop - 8 || pTop > bandBottom + 8) continue;

    const ranges = cachedWordRanges?.[i] ?? getWordCharRanges(pText);
    for (let w = 0; w < ranges.length; w++) {
      const wb = measureWordWorldBounds(
        el,
        ranges[w],
        articleRect,
        zoom,
        isCssRotated,
        reusableRange
      );
      if (!wb) continue;
      const overlap = Math.min(wb.bottom, bandBottom) - Math.max(wb.top, bandTop);
      const wordH = Math.max(1, wb.bottom - wb.top);
      if (overlap > 0) {
        const entry = {
          pIdx: i,
          wIdx: w,
          text: pText.slice(ranges[w].start, ranges[w].end),
        };
        looseWords.push(entry);
        if (overlap / wordH >= 0.3) {
          strictWords.push(entry);
        }
      }
    }
  }

  const picked = strictWords.length > 0 ? strictWords : looseWords;
  if (picked.length === 0) return null;
  const first = picked[0];
  const last = picked[picked.length - 1];
  return {
    startParagraphIndex: first.pIdx,
    startWordIndex: first.wIdx,
    endParagraphIndex: last.pIdx,
    endWordIndex: last.wIdx,
    words: picked.map((w) => w.text),
  };
}

/**
 * حالت مگنت متن: اگر خط بالا یا پایین روی وسط یک سطر متن رها شود،
 * خط بالا کمی بالاتر از بالای آن سطر و خط پایین کمی پایین‌تر از زیر آن سطر می‌چسبد
 * تا تمام سطر به‌صورت کامل درون کادر قرار گیرد.
 */
function snapBoundsToTextLines(
  rawTop: number,
  rawBottom: number,
  pEls: (HTMLParagraphElement | null)[],
  paragraphTexts: string[],
  cachedWordRanges: WordCharRange[][],
  articleEl: HTMLElement | null,
  zoom: number,
  isCssRotated: boolean,
  minHeight = 16
): { topY: number; bottomY: number } {
  const articleRect = articleEl?.getBoundingClientRect() ?? null;
  if (!articleRect) {
    return { topY: rawTop, bottomY: Math.max(rawTop + minHeight, rawBottom) };
  }

  const reusableRange = document.createRange();
  const lines: { top: number; bottom: number }[] = [];
  const collectLinesAtY = (targetY: number) => {
    for (let i = 0; i < pEls.length; i++) {
      const el = pEls[i];
      const pText = paragraphTexts[i];
      if (!el || !pText) continue;
      const pTop = el.offsetTop;
      const pBottom = pTop + el.offsetHeight;
      if (targetY < pTop - 10 || targetY > pBottom + 10) continue;

      const ranges = cachedWordRanges[i] ?? getWordCharRanges(pText);
      const pLines: { top: number; bottom: number }[] = [];
      for (let w = 0; w < ranges.length; w++) {
        const wb = measureWordWorldBounds(
          el,
          ranges[w],
          articleRect,
          zoom,
          isCssRotated,
          reusableRange
        );
        if (!wb) continue;
        const wordH = Math.max(1, wb.bottom - wb.top);
        const midY = (wb.top + wb.bottom) / 2;
        const existing = pLines.find(
          (ln) => Math.abs((ln.top + ln.bottom) / 2 - midY) < Math.max(10, wordH * 0.55)
        );
        if (existing) {
          if (wb.top < existing.top) existing.top = wb.top;
          if (wb.bottom > existing.bottom) existing.bottom = wb.bottom;
        } else {
          pLines.push({ top: wb.top, bottom: wb.bottom });
        }
      }
      for (const ln of pLines) {
        lines.push(ln);
      }
    }
  };

  collectLinesAtY(rawTop);
  collectLinesAtY(rawBottom);

  const pad = 5;
  let snappedTop = rawTop;
  let snappedBottom = rawBottom;

  for (const ln of lines) {
    if (ln.top < rawTop && rawTop < ln.bottom) {
      snappedTop = Math.min(snappedTop, ln.top - pad);
    }
    if (ln.top < rawBottom && rawBottom < ln.bottom) {
      snappedBottom = Math.max(snappedBottom, ln.bottom + pad);
    }
  }

  return {
    topY: snappedTop,
    bottomY: Math.max(snappedTop + minHeight, snappedBottom),
  };
}

function shallowBoundsEqual(
  a: Record<string, { topY: number; bottomY: number }>,
  b: Record<string, { topY: number; bottomY: number }>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    const va = a[k];
    const vb = b[k];
    if (
      !vb ||
      Math.abs(va.topY - vb.topY) > 0.25 ||
      Math.abs(va.bottomY - vb.bottomY) > 0.25
    ) {
      return false;
    }
  }
  return true;
}

function shallowNumbersEqual(
  a: Record<string, number>,
  b: Record<string, number>
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!(k in b) || Math.abs(a[k] - b[k]) > 0.25) return false;
  }
  return true;
}

interface BookParagraphListProps {
  paragraphs: string[];
  paragraphGapEm: number;
  paragraphRefs: React.MutableRefObject<(HTMLParagraphElement | null)[]>;
}

const BookParagraphList = memo(function BookParagraphList({
  paragraphs,
  paragraphGapEm,
  paragraphRefs,
}: BookParagraphListProps) {
  return (
    <>
      {paragraphs.map((text, idx) => (
        <p
          key={idx}
          ref={(el) => {
            paragraphRefs.current[idx] = el;
          }}
          style={{
            marginBottom: idx < paragraphs.length - 1 ? `${paragraphGapEm}em` : 0,
            contain: 'layout style',
          }}
          className="whitespace-pre-wrap break-words"
        >
          {text}
        </p>
      ))}
    </>
  );
});

function hasWordAnchor(item: WordAnchoredBand): boolean {
  return (
    typeof item.startParagraphIndex === 'number' &&
    typeof item.startWordIndex === 'number' &&
    typeof item.endParagraphIndex === 'number' &&
    typeof item.endWordIndex === 'number'
  );
}

function computeWordAnchoredBounds(
  item: WordAnchoredBand,
  pEls: (HTMLParagraphElement | null)[],
  paragraphTexts: string[],
  articleEl: HTMLElement | null,
  zoom: number,
  isCssRotated: boolean,
  minHeight = 16,
  cachedWordRanges?: WordCharRange[][],
  cachedArticleRect?: DOMRect | null
): { topY: number; bottomY: number } {
  if (hasWordAnchor(item) && (cachedArticleRect || articleEl)) {
    const startPEl = pEls[item.startParagraphIndex!];
    const endPEl = pEls[item.endParagraphIndex!];
    const startText = paragraphTexts[item.startParagraphIndex!] ?? '';
    const endText = paragraphTexts[item.endParagraphIndex!] ?? '';
    if (startPEl && endPEl && startText && endText) {
      const startRanges =
        cachedWordRanges?.[item.startParagraphIndex!] ?? getWordCharRanges(startText);
      const endRanges =
        cachedWordRanges?.[item.endParagraphIndex!] ?? getWordCharRanges(endText);
      if (startRanges.length > 0 && endRanges.length > 0) {
        const sIdx = Math.max(0, Math.min(startRanges.length - 1, item.startWordIndex!));
        const eIdx = Math.max(0, Math.min(endRanges.length - 1, item.endWordIndex!));
        const articleRect = cachedArticleRect ?? articleEl!.getBoundingClientRect();
        const range = document.createRange();
        const sBounds = measureWordWorldBounds(
          startPEl,
          startRanges[sIdx],
          articleRect,
          zoom,
          isCssRotated,
          range
        );
        const eBounds = measureWordWorldBounds(
          endPEl,
          endRanges[eIdx],
          articleRect,
          zoom,
          isCssRotated,
          range
        );
        if (sBounds && eBounds) {
          const pad = 4;
          const topY = Math.min(sBounds.top, eBounds.top) - pad;
          const bottomY = Math.max(sBounds.bottom, eBounds.bottom) + pad;
          return { topY, bottomY: Math.max(topY + minHeight, bottomY) };
        }
      }
    }
  }
  const pEl = pEls[item.paragraphIndex];
  const anchorY = pEl ? pEl.offsetTop + item.offsetY : item.fallbackY;
  const centerY = anchorY + item.bandShiftPx;
  const topY = centerY + item.topOffsetPx;
  const bottomY = centerY + item.bottomOffsetPx;
  return { topY, bottomY: Math.max(topY + minHeight, bottomY) };
}

function computeBookmarkBounds(
  bm: AslahBookmark,
  pEls: (HTMLParagraphElement | null)[],
  paragraphTexts: string[],
  articleEl: HTMLElement | null,
  zoom: number,
  isCssRotated: boolean
): { topY: number; bottomY: number } {
  return computeWordAnchoredBounds(
    bm,
    pEls,
    paragraphTexts,
    articleEl,
    zoom,
    isCssRotated,
    16
  );
}

export function AslahReaderView({
  book,
  orientation,
  landscapeSide = 'right',
  isCssRotated,
  onOrientationChange,
  onRotateIconTap,
  settings,
  savedPosition,
  voiceNotes,
  bookmarks,
  initialBookmarkTarget = null,
  onSettingsChange,
  onPositionSave,
  onAddVoiceNote,
  onUpdateVoiceNote,
  onDeleteVoiceNote,
  onAddBookmark,
  onUpdateBookmark,
  onDeleteBookmark,
  onBack,
}: AslahReaderViewProps) {
  const isLandscape = orientation === 'landscape';
  const isDarkBg = isDarkHexColor(settings.bgColor);

  const [showSettings, setShowSettings] = useState(false);
  const [draftBookmark, setDraftBookmark] = useState<DraftBookmarkBand | null>(null);
  const [bookmarkBounds, setBookmarkBounds] = useState<
    Record<string, { topY: number; bottomY: number }>
  >({});
  const [pulsingBookmarkId, setPulsingBookmarkId] = useState<string | null>(null);
  const [selectedBookmarkId, setSelectedBookmarkId] = useState<string | null>(null);
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [voiceDrawerNoteId, setVoiceDrawerNoteId] = useState<string | null>(null);
  const [voiceDrawerStage, setVoiceDrawerStage] = useState<
    'closed' | 'all' | 'no-lock' | 'play-only'
  >('closed');
  const [playingNoteId, setPlayingNoteId] = useState<string | null>(null);
  const [recordingOverlay, setRecordingOverlay] = useState<RecordingOverlay | null>(null);
  const [lockedRecording, setLockedRecording] = useState<LockedRecordingState | null>(null);
  const [recordingLockHover, setRecordingLockHover] = useState(false);
  const [micNotice, setMicNotice] = useState('');
  const [noteAnchorsY, setNoteAnchorsY] = useState<Record<string, number>>({});
  const [thresholdBounds, setThresholdBounds] = useState<
    Record<string, { topY: number; bottomY: number }>
  >({});
  const [fontReadyTick, setFontReadyTick] = useState(0);
  const [baseViewportW, setBaseViewportW] = useState(390);
  const [horizontalLocked, setHorizontalLocked] = useState<boolean>(() =>
    loadHorizontalLock()
  );
  // وضعیت منوی کشویی بالا چپ: بسته | نمایش قفل و یادداشت (۱ ضربه) | فقط یادداشت | نمایش کامل با مکان‌نما (۳ ضربه)
  const [leftDrawerStage, setLeftDrawerStage] = useState<
    'collapsed' | 'basic' | 'note-only' | 'all'
  >('collapsed');
  const [camera, setCamera] = useState<CameraState>({ panX: 195, panY: 64, zoom: 1 });

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const paragraphRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const draftBandElRef = useRef<HTMLDivElement | null>(null);
  const thresholdBandElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const voiceWidgetElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const voiceEditSnapshotRef = useRef<Record<string, Partial<AslahVoiceNote>>>({});
  const recordingLockBtnRef = useRef<HTMLDivElement | null>(null);
  const lockedDockElRef = useRef<HTMLDivElement | null>(null);
  const lockedDashElRef = useRef<HTMLDivElement | null>(null);
  const lockedRecordingRef = useRef<LockedRecordingState | null>(null);
  lockedRecordingRef.current = lockedRecording;
  const suppressLockedClickRef = useRef(false);
  const lockedDragOriginRef = useRef<{ lx: number; ly: number } | null>(null);
  const recordingStartLocalRef = useRef<{ lx: number; ly: number } | null>(null);
  const jumpToLastPosRef = useRef<() => void>(() => {});
  const leftDrawerTapRef = useRef<{ count: number; lastTime: number }>({
    count: 0,
    lastTime: 0,
  });
  const cameraRef = useRef<CameraState>(camera);
  const lockHorizontalRef = useRef<boolean>(horizontalLocked);
  lockHorizontalRef.current = horizontalLocked;
  const dwellTimerRef = useRef<number | null>(null);
  const micNoticeTimerRef = useRef<number | null>(null);
  const drawerStepTimerRef = useRef<number | null>(null);
  const drawerCloseTimerRef = useRef<number | null>(null);
  const voiceDrawerTimersRef = useRef<number[]>([]);
  const initializedBookRef = useRef<string | null>(null);
  const savedPositionRef = useRef<AslahDwellPosition | null>(savedPosition);
  savedPositionRef.current = savedPosition;
  const initialBookmarkTargetRef = useRef<AslahBookmark | null>(initialBookmarkTarget);
  initialBookmarkTargetRef.current = initialBookmarkTarget;
  const userInteractedRef = useRef(false);
  const glideAnimRef = useRef<number | null>(null);
  const cameraRafRef = useRef<number | null>(null);
  const lastThresholdColorRef = useRef<string | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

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

  const paragraphs = useMemo(() => {
    const rawLines = book.content.split(/\n+/);
    const cleaned = rawLines.map((l) => l.trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : [book.content];
  }, [book.content]);

  // کش کردن بازه کاراکتری کلمات هر پاراگراف برای سرعت بالا در مگنت متن و ترازبندی
  const paragraphWordRanges = useMemo(
    () => paragraphs.map((p) => getWordCharRanges(p)),
    [paragraphs]
  );

  const clearDrawerTimers = useCallback(() => {
    if (drawerStepTimerRef.current !== null) {
      window.clearTimeout(drawerStepTimerRef.current);
      drawerStepTimerRef.current = null;
    }
    if (drawerCloseTimerRef.current !== null) {
      window.clearTimeout(drawerCloseTimerRef.current);
      drawerCloseTimerRef.current = null;
    }
  }, []);

  const openLeftDrawer = useCallback(
    (mode: 'basic' | 'all' = 'basic') => {
      clearDrawerTimers();
      setLeftDrawerStage(mode);
      // پس از ۲ ثانیه دکمه قفل جهت (و مکان‌نما در حالت کامل) بسته می‌شوند و فقط یادداشت می‌ماند
      drawerStepTimerRef.current = window.setTimeout(() => {
        drawerStepTimerRef.current = null;
        setLeftDrawerStage('note-only');
        // پس از ۱۰ ثانیه دیگر دکمه یادداشت هم بسته می‌شود و فقط فلش باقی می‌ماند
        drawerCloseTimerRef.current = window.setTimeout(() => {
          drawerCloseTimerRef.current = null;
          setLeftDrawerStage('collapsed');
        }, 10000);
      }, 2000);
    },
    [clearDrawerTimers]
  );

  const clearVoiceDrawerTimers = useCallback(() => {
    for (const id of voiceDrawerTimersRef.current) {
      window.clearTimeout(id);
    }
    voiceDrawerTimersRef.current = [];
  }, []);

  const closeVoiceDrawer = useCallback(() => {
    clearVoiceDrawerTimers();
    setVoiceDrawerStage('closed');
    setVoiceDrawerNoteId(null);
  }, [clearVoiceDrawerTimers]);

  const openVoiceDrawer = useCallback(
    (noteId: string) => {
      clearVoiceDrawerTimers();
      setVoiceDrawerNoteId(noteId);
      setVoiceDrawerStage('all');
      // پس از ۳ ثانیه قفل، پس از ۵ ثانیه حذف و پس از ۲۰ ثانیه پخش داخل می‌رود و محو می‌شود
      const tLock = window.setTimeout(() => {
        setVoiceDrawerStage((cur) => (cur === 'all' ? 'no-lock' : cur));
      }, 3000);
      const tTrash = window.setTimeout(() => {
        setVoiceDrawerStage((cur) =>
          cur === 'all' || cur === 'no-lock' ? 'play-only' : cur
        );
      }, 5000);
      const tPlay = window.setTimeout(() => {
        setVoiceDrawerStage('closed');
        setVoiceDrawerNoteId(null);
        voiceDrawerTimersRef.current = [];
      }, 20000);
      voiceDrawerTimersRef.current = [tLock, tTrash, tPlay];
    },
    [clearVoiceDrawerTimers]
  );

  useEffect(() => {
    if (settings.playbackVisibility !== 'drawer') {
      closeVoiceDrawer();
    }
  }, [settings.playbackVisibility, closeVoiceDrawer]);

  const handleToggleLeftDrawer = useCallback(() => {
    const now = Date.now();
    const prev = leftDrawerTapRef.current;
    const count = now - prev.lastTime < 550 ? prev.count + 1 : 1;
    leftDrawerTapRef.current = { count, lastTime: now };

    if (count >= 3) {
      leftDrawerTapRef.current = { count: 0, lastTime: 0 };
      openLeftDrawer('all');
      jumpToLastPosRef.current();
      return;
    }
    // ۱ ضربه (یا در انتظار ضربه سوم): نمایش یادداشت و قفل حرکت عرضی
    openLeftDrawer('basic');
  }, [openLeftDrawer]);

  // عرض پایه کاغذ متن (بر حسب درصد تنظیم‌شده تا ۳ برابر عرض صفحه) — همیشه حول محور x=0 وسط‌چین می‌شود
  const paperWidthPx = useMemo(() => {
    const baseWidth = Math.max(340, baseViewportW);
    return Math.round(baseWidth * (settings.lineWidthPercent / 100));
  }, [baseViewportW, settings.lineWidthPercent]);

  const computeLiveLockedDockWorldY = useCallback(
    (
      cam: CameraState,
      topWorldY: number,
      clampToTop = true,
      anchorLocalY?: number
    ): number => {
      const vp = viewportRef.current;
      const viewH = vp ? vp.clientHeight : 760;
      const targetLocalY =
        typeof anchorLocalY === 'number' ? anchorLocalY : viewH * 0.48;
      const targetWorldY =
        (targetLocalY - cam.panY) / Math.max(MIN_ZOOM, cam.zoom);
      return clampToTop ? Math.max(topWorldY + 16, targetWorldY) : targetWorldY;
    },
    []
  );

  const flushCameraDom = useCallback(
    (next: CameraState) => {
      const worldEl = worldRef.current;
      if (worldEl) {
        worldEl.style.transform = `translate3d(${next.panX}px, ${next.panY}px, 0) scale(${next.zoom})`;
      }
      const locked = lockedRecordingRef.current;
      if (locked) {
        const dockY = computeLiveLockedDockWorldY(
          next,
          locked.topWorldY,
          locked.useThreshold,
          locked.dockAnchorLocalY
        );
        if (lockedDockElRef.current) {
          const isFree = typeof locked.freeWorldX === 'number';
          lockedDockElRef.current.style.transform = isFree
            ? `translate3d(0, ${dockY - 48}px, 0) translateX(-50%)`
            : `translate3d(0, ${dockY - 48}px, 0)`;
        }
        if (locked.useThreshold && lockedDashElRef.current) {
          lockedDashElRef.current.style.transform = `translate3d(0, ${dockY - 1}px, 0)`;
        }
      }
    },
    [computeLiveLockedDockWorldY]
  );

  const applyCameraImmediate = useCallback(
    (next: CameraState) => {
      if (cameraRafRef.current !== null) {
        window.cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
      cameraRef.current = next;
      flushCameraDom(next);
    },
    [flushCameraDom]
  );

  const scheduleCameraImmediate = useCallback(
    (next: CameraState) => {
      cameraRef.current = next;
      if (cameraRafRef.current === null) {
        cameraRafRef.current = window.requestAnimationFrame(() => {
          cameraRafRef.current = null;
          flushCameraDom(cameraRef.current);
        });
      }
    },
    [flushCameraDom]
  );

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
        if (getCssRotateSign() === -1) {
          return {
            lx: rect.bottom - clientY,
            ly: clientX - rect.left,
          };
        }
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
      const targetBm = initialBookmarkTargetRef.current;
      if (targetBm && targetBm.bookId === book.id) {
        const targetZoom = targetBm.zoom ? clampZoom(Math.max(0.55, targetBm.zoom)) : 1;
        const bounds = computeBookmarkBounds(
          targetBm,
          paragraphRefs.current,
          paragraphs,
          articleRef.current,
          cameraRef.current.zoom,
          isCssRotated
        );
        const worldY = (bounds.topY + bounds.bottomY) / 2;
        commitCamera({
          zoom: targetZoom,
          panX: w / 2,
          panY: h * 0.44 - worldY * targetZoom,
        });
        setPulsingBookmarkId(targetBm.id);
        if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = window.setTimeout(() => {
          setPulsingBookmarkId(null);
          pulseTimerRef.current = null;
        }, 2800);
      } else {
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
    }
  }, [book.id, commitCamera, orientation]);

  // پس از محاسبه ارتفاع نهایی پاراگراف‌ها/فونت، اگر کاربر هنوز صفحه را حرکت نداده، دقیقاً روی نشانک هدف یا آخرین نقطه می‌نشیند
  useEffect(() => {
    if (userInteractedRef.current) return;
    const vp = viewportRef.current;
    if (!vp) return;
    const targetBm = initialBookmarkTargetRef.current;
    const saved = savedPositionRef.current;
    if (!(targetBm && targetBm.bookId === book.id) && !saved) return;
    const raf = window.requestAnimationFrame(() => {
      if (userInteractedRef.current) return;
      const w = vp.clientWidth || 390;
      const h = vp.clientHeight || 844;
      if (targetBm && targetBm.bookId === book.id) {
        const targetZoom = targetBm.zoom ? clampZoom(Math.max(0.55, targetBm.zoom)) : 1;
        const bounds = computeBookmarkBounds(
          targetBm,
          paragraphRefs.current,
          paragraphs,
          articleRef.current,
          cameraRef.current.zoom,
          isCssRotated
        );
        const worldY = (bounds.topY + bounds.bottomY) / 2;
        commitCamera({
          zoom: targetZoom,
          panX: w / 2,
          panY: h * 0.44 - worldY * targetZoom,
        });
        return;
      }
      if (!saved) return;
      const pEl = paragraphRefs.current[saved.paragraphIndex];
      if (!pEl) return;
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

  // بارگذاری فونت اختصاصی اصلح (و فونت‌های مشترک با انسه)
  useEffect(() => {
    let active = true;
    if (settings.fontId === 'custom') {
      void restoreAslahCustomFont().then((ok) => {
        if (ok && active) setFontReadyTick((t) => t + 1);
      });
    } else if (settings.fontId === 'ansah-custom') {
      void ensureAnsahCustomFontLoaded().then((name) => {
        if (name && active) setFontReadyTick((t) => t + 1);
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
    if (settings.fontId === 'ansah-custom') {
      return `"${getAnsahCustomFontFamily()}", "Noto Naskh Arabic", serif`;
    }
    const preset = PRESET_ARABIC_FONTS.find((f) => f.id === settings.fontId);
    if (preset) {
      return `"${preset.family}", "Noto Naskh Arabic", serif`;
    }
    return '"Amiri", "Noto Naskh Arabic", serif';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.fontId, fontReadyTick]);

  // بازمحاسبه بهینه مکان عمودی آیکون‌های صوت و محدوده کلمه‌ای نشانک‌ها و ترازبندی (با یک خوانش layout و جلوگیری از رندر تکراری)
  const recomputeNoteAnchors = useCallback(() => {
    const articleEl = articleRef.current;
    const zoom = cameraRef.current.zoom;
    const needsRect =
      bookmarks.some(hasWordAnchor) || voiceNotes.some(hasWordAnchor);
    const cachedRect = needsRect && articleEl ? articleEl.getBoundingClientRect() : null;

    const nextNotes: Record<string, number> = {};
    const nextThresholdBounds: Record<string, { topY: number; bottomY: number }> = {};
    for (const note of voiceNotes) {
      const pEl = paragraphRefs.current[note.paragraphIndex];
      nextNotes[note.id] = pEl ? pEl.offsetTop + note.offsetY : note.fallbackY;
      if (hasWordAnchor(note)) {
        nextThresholdBounds[note.id] = computeWordAnchoredBounds(
          note,
          paragraphRefs.current,
          paragraphs,
          articleEl,
          zoom,
          isCssRotated,
          12,
          paragraphWordRanges,
          cachedRect
        );
      }
    }
    setNoteAnchorsY((prev) => (shallowNumbersEqual(prev, nextNotes) ? prev : nextNotes));
    setThresholdBounds((prev) =>
      shallowBoundsEqual(prev, nextThresholdBounds) ? prev : nextThresholdBounds
    );

    const nextBmBounds: Record<string, { topY: number; bottomY: number }> = {};
    for (const bm of bookmarks) {
      nextBmBounds[bm.id] = computeWordAnchoredBounds(
        bm,
        paragraphRefs.current,
        paragraphs,
        articleEl,
        zoom,
        isCssRotated,
        16,
        paragraphWordRanges,
        cachedRect
      );
    }
    setBookmarkBounds((prev) =>
      shallowBoundsEqual(prev, nextBmBounds) ? prev : nextBmBounds
    );
  }, [voiceNotes, bookmarks, paragraphs, paragraphWordRanges, isCssRotated]);

  // محاسبه فوری هنگام تغییر لیست صوت‌ها/نشانک‌ها یا جهت صفحه، و با تأخیر کوتاه هنگام کشیدن روان اسلایدرهای تنظیمات
  useEffect(() => {
    const raf = window.requestAnimationFrame(recomputeNoteAnchors);
    return () => window.cancelAnimationFrame(raf);
  }, [recomputeNoteAnchors, orientation, isCssRotated, fontReadyTick]);

  useEffect(() => {
    const timer = window.setTimeout(recomputeNoteAnchors, 90);
    return () => window.clearTimeout(timer);
  }, [
    recomputeNoteAnchors,
    settings.fontId,
    settings.fontSizePx,
    settings.isBold,
    settings.paragraphGapEm,
    settings.lineHeight,
    settings.lineWidthPercent,
    paperWidthPx,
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
      if (cameraRafRef.current !== null) {
        window.cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
      if (dwellTimerRef.current !== null) window.clearTimeout(dwellTimerRef.current);
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (micNoticeTimerRef.current !== null) window.clearTimeout(micNoticeTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      clearDrawerTimers();
      clearVoiceDrawerTimers();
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
  }, [cancelGlide, clearDrawerTimers, clearVoiceDrawerTimers]);

  // کلیدهای میانبر دسکتاپ: Escape و M
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSettings) setShowSettings(false);
        else if (expandedNoteId) setExpandedNoteId(null);
        else if (voiceDrawerNoteId) closeVoiceDrawer();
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
  }, [closeVoiceDrawer, expandedNoteId, onBack, showSettings, voiceDrawerNoteId]);

  /**
   * ذخیره خودکار آخرین نقطه روی متن (توقف بیش از ۲ ثانیه).
   * فقط زمانی ذخیره می‌شود که مرکز دید کاربر واقعاً روی متن کتاب باشد، نه در بیابان خالی اطراف.
   */
  const recordDwellIfOnText = useCallback(() => {
    if (lockedRecordingRef.current) return;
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

  jumpToLastPosRef.current = () => {
    if (!savedPosition) {
      showTempNotice('هنوز موقعیتی ثبت نشده است.');
      return;
    }
    handleJumpToLastPosition();
  };

  const stopRecordingAndSave = useCallback(
    (lockedOverride?: {
      topWorldY: number;
      bottomWorldY: number;
      color: string;
      freeWorldX?: number;
      useThreshold?: boolean;
      cancel?: boolean;
    }) => {
      const rec = mediaRecorderRef.current;
      const meta = recordingMetaRef.current;
      const zoomAtStop = cameraRef.current.zoom;
      lockedRecordingRef.current = null;
      setLockedRecording(null);
      setRecordingLockHover(false);
      recordingStartLocalRef.current = null;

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

        if (lockedOverride?.cancel) return;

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
          lockedOverride?.color ??
          (settings.thresholdColorMode === 'manual'
            ? settings.thresholdManualColor
            : pickRandomThresholdColor(previousColor));
        lastThresholdColorRef.current = color;

        if (lockedOverride && !lockedOverride.cancel) {
          if (!lockedOverride.useThreshold) {
            const newNote: AslahVoiceNote = {
              id,
              bookId: book.id,
              paragraphIndex: meta.paragraphIndex,
              offsetY: meta.offsetY,
              fallbackY: meta.anchorY,
              ...(typeof lockedOverride.freeWorldX === 'number'
                ? { freeWorldX: Math.round(lockedOverride.freeWorldX) }
                : {}),
              durationSec,
              color,
              hasThreshold: false,
              topOffsetPx: -28,
              bottomOffsetPx: 28,
              bandShiftPx: 0,
              isLocked: true,
              createdAt: Date.now(),
            };
            onAddVoiceNote(newNote);
            showTempNotice('ضبط صوت ثبت شد.');
            return;
          }

          let finalTop = lockedOverride.topWorldY;
          let finalBottom = Math.max(finalTop + 16, lockedOverride.bottomWorldY);
          let detectedWords: ReturnType<typeof detectWordRangeInBand> = null;
          if (settings.textMagnetEnabled) {
            const snapped = snapBoundsToTextLines(
              finalTop,
              finalBottom,
              paragraphRefs.current,
              paragraphs,
              paragraphWordRanges,
              articleRef.current,
              zoomAtStop,
              isCssRotated,
              16
            );
            finalTop = snapped.topY;
            finalBottom = snapped.bottomY;
            detectedWords = detectWordRangeInBand(
              finalTop,
              finalBottom,
              paragraphRefs.current,
              paragraphs,
              articleRef.current,
              zoomAtStop,
              isCssRotated,
              paragraphWordRanges
            );
          }
          const newNote: AslahVoiceNote = {
            id,
            bookId: book.id,
            paragraphIndex: meta.paragraphIndex,
            offsetY: meta.offsetY,
            fallbackY: meta.anchorY,
            anchorAtStart: true,
            ...(detectedWords
              ? {
                  startParagraphIndex: detectedWords.startParagraphIndex,
                  startWordIndex: detectedWords.startWordIndex,
                  endParagraphIndex: detectedWords.endParagraphIndex,
                  endWordIndex: detectedWords.endWordIndex,
                }
              : {}),
            ...(typeof lockedOverride.freeWorldX === 'number'
              ? { freeWorldX: Math.round(lockedOverride.freeWorldX) }
              : {}),
            durationSec,
            color,
            hasThreshold: true,
            topOffsetPx: Math.round(finalTop - meta.anchorY),
            bottomOffsetPx: Math.round(finalBottom - meta.anchorY),
            bandShiftPx: 0,
            isLocked: true,
            createdAt: Date.now(),
          };
          onAddVoiceNote(newNote);
          showTempNotice('ترازبندی و ضبط صوت ثبت شد.');
          return;
        }

        let normalTop = meta.anchorY - 28;
        let normalBottom = meta.anchorY + 28;
        let detectedWords: ReturnType<typeof detectWordRangeInBand> = null;
        if (settings.thresholdEnabled && settings.textMagnetEnabled) {
          const snapped = snapBoundsToTextLines(
            normalTop,
            normalBottom,
            paragraphRefs.current,
            paragraphs,
            paragraphWordRanges,
            articleRef.current,
            cameraRef.current.zoom,
            isCssRotated,
            16
          );
          normalTop = snapped.topY;
          normalBottom = snapped.bottomY;
          detectedWords = detectWordRangeInBand(
            normalTop,
            normalBottom,
            paragraphRefs.current,
            paragraphs,
            articleRef.current,
            cameraRef.current.zoom,
            isCssRotated,
            paragraphWordRanges
          );
        }

        const newNote: AslahVoiceNote = {
          id,
          bookId: book.id,
          paragraphIndex: meta.paragraphIndex,
          offsetY: meta.offsetY,
          fallbackY: meta.anchorY,
          ...(detectedWords
            ? {
                startParagraphIndex: detectedWords.startParagraphIndex,
                startWordIndex: detectedWords.startWordIndex,
                endParagraphIndex: detectedWords.endParagraphIndex,
                endWordIndex: detectedWords.endWordIndex,
              }
            : {}),
          ...(typeof meta.freeWorldX === 'number'
            ? { freeWorldX: Math.round(meta.freeWorldX) }
            : {}),
          durationSec,
          color,
          hasThreshold: settings.thresholdEnabled,
          topOffsetPx: settings.thresholdEnabled ? Math.round(normalTop - meta.anchorY) : -28,
          bottomOffsetPx: settings.thresholdEnabled ? Math.round(normalBottom - meta.anchorY) : 28,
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
    },
    [
      book.id,
      isCssRotated,
      onAddVoiceNote,
      paragraphWordRanges,
      paragraphs,
      settings.textMagnetEnabled,
      settings.thresholdColorMode,
      settings.thresholdEnabled,
      settings.thresholdManualColor,
      showTempNotice,
      voiceNotes,
    ]
  );

  const engageRecordingLock = useCallback(() => {
    if (lockedRecordingRef.current) return;
    const meta = recordingMetaRef.current;
    if (!meta || !mediaRecorderRef.current) return;

    const previousColor =
      lastThresholdColorRef.current ??
      (voiceNotes.length > 0 ? voiceNotes[voiceNotes.length - 1].color : null);
    const color =
      settings.thresholdColorMode === 'manual'
        ? settings.thresholdManualColor
        : pickRandomThresholdColor(previousColor);

    const useThreshold = settings.thresholdEnabled;
    let topWorldY = meta.anchorY;
    if (useThreshold && settings.textMagnetEnabled) {
      const snapped = snapBoundsToTextLines(
        meta.anchorY,
        meta.anchorY + 16,
        paragraphRefs.current,
        paragraphs,
        paragraphWordRanges,
        articleRef.current,
        cameraRef.current.zoom,
        isCssRotated,
        16
      );
      topWorldY = snapped.topY;
    }

    const cam = cameraRef.current;
    const viewH = viewportRef.current ? viewportRef.current.clientHeight : 760;
    const startLocalY = meta.anchorY * cam.zoom + cam.panY;
    // موقعیت عمودی داک مستقیماً روی مرکز حلقه میکروفون قرار می‌گیرد
    const dockAnchorLocalY = Math.min(
      viewH - 72,
      Math.max(58, startLocalY)
    );

    const lockedState: LockedRecordingState = {
      topWorldY,
      dockAnchorLocalY,
      color,
      ...(typeof meta.freeWorldX === 'number' ? { freeWorldX: meta.freeWorldX } : {}),
      paragraphIndex: meta.paragraphIndex,
      offsetY: meta.offsetY,
      useThreshold,
    };
    lockedRecordingRef.current = lockedState;
    setRecordingLockHover(false);
    setLockedRecording(lockedState);
    showTempNotice(
      useThreshold
        ? 'ضبط قفل شد؛ پایین بروید و تیک را بزنید.'
        : 'ضبط قفل شد؛ برای پایان تیک را بزنید.'
    );
  }, [
    isCssRotated,
    paragraphWordRanges,
    paragraphs,
    settings.textMagnetEnabled,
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
    const isOnLockedDock = Boolean(
      lockedRecordingRef.current && target?.closest('[data-aslah-locked-dock="true"]')
    );
    if (target && target.closest('[data-aslah-control="true"]') && !isOnLockedDock) return;

    cancelGlide();
    userInteractedRef.current = true;

    if (e.touches.length === 2) {
      cancelHoldTimer();
      panDragRef.current = null;
      lockedDragOriginRef.current = null;
      if (mediaRecorderRef.current && !lockedRecordingRef.current) {
        stopRecordingAndSave();
      }
      const p1 = clientToLocal(e.touches[0].clientX, e.touches[0].clientY);
      const p2 = clientToLocal(e.touches[1].clientX, e.touches[1].clientY);
      const dist = Math.max(10, Math.hypot(p2.lx - p1.lx, p2.ly - p1.ly));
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

      // در حالت ضبط قفل‌شده، فقط اجازه اسکرول آزاد داده می‌شود (حتی از روی خود دکمه‌های قفل/ضبط/تیک/ضربدر)
      if (lockedRecordingRef.current) {
        suppressLockedClickRef.current = false;
        lockedDragOriginRef.current = isOnLockedDock ? { lx: p.lx, ly: p.ly } : null;
        cancelHoldTimer();
        return;
      }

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
        recordingStartLocalRef.current = {
          lx: holdActiveRef.current.lx,
          ly: holdActiveRef.current.ly,
        };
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

    // کشیدن انگشت به سمت قفل بالای آیکون ضبط (همیشه فعال در صورت کشیدن روی قفل)
    if (
      e.touches.length === 1 &&
      mediaRecorderRef.current &&
      !lockedRecordingRef.current
    ) {
      const p = clientToLocal(e.touches[0].clientX, e.touches[0].clientY);
      const startLocal = recordingStartLocalRef.current;
      const lockEl = recordingLockBtnRef.current;
      let hitLock = false;
      if (lockEl) {
        const rect = lockEl.getBoundingClientRect();
        const cx = e.touches[0].clientX;
        const cy = e.touches[0].clientY;
        hitLock =
          cx >= rect.left - 18 &&
          cx <= rect.right + 18 &&
          cy >= rect.top - 18 &&
          cy <= rect.bottom + 18;
      }
      if (!hitLock && startLocal && p.ly - startLocal.ly <= -46) {
        hitLock = true;
      }
      if (hitLock) {
        engageRecordingLock();
      } else if (startLocal && p.ly - startLocal.ly <= -18) {
        if (!recordingLockHover) setRecordingLockHover(true);
      } else if (recordingLockHover) {
        setRecordingLockHover(false);
      }
      return;
    }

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
        scheduleCameraImmediate({
          zoom: cam.zoom,
          panX: cam.panX,
          panY: cam.panY + midDy,
        });
      } else {
        const ratio = dist / prev.lastDist;
        const nextZoom = clampZoom(cam.zoom * ratio);
        const worldX = (prev.lastMidLx - cam.panX) / cam.zoom;
        const worldY = (prev.lastMidLy - cam.panY) / cam.zoom;

        scheduleCameraImmediate({
          zoom: nextZoom,
          panX: midLx - worldX * nextZoom,
          panY: midLy - worldY * nextZoom,
        });
      }

      prev.lastDist = dist;
      prev.lastMidLx = midLx;
      prev.lastMidLy = midLy;
      return;
    }

    // جابه‌جایی آزاد با یک انگشت (در حالت معمولی یا حین ضبط قفل‌شده برای انتخاب خط پایانی)
    if (
      e.touches.length === 1 &&
      panDragRef.current &&
      (!mediaRecorderRef.current || Boolean(lockedRecordingRef.current))
    ) {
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

      if (lockedDragOriginRef.current) {
        const dragDist = Math.hypot(
          p.lx - lockedDragOriginRef.current.lx,
          p.ly - lockedDragOriginRef.current.ly
        );
        if (dragDist > 7) {
          panDragRef.current.moved = true;
          suppressLockedClickRef.current = true;
        }
      }

      if (
        panDragRef.current.moved ||
        (!lockedDragOriginRef.current && Math.hypot(dx, dy) > 1.5)
      ) {
        const cam = cameraRef.current;
        scheduleCameraImmediate({
          zoom: cam.zoom,
          panX: lockHorizontalRef.current ? cam.panX : cam.panX + dx,
          panY: cam.panY + dy,
        });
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
      if (lockedRecordingRef.current) {
        // در حالت قفل صوت، برداشتن انگشت ضبط را متوقف نمی‌کند
        if (panDragRef.current?.moved) {
          applyCameraImmediate(cameraRef.current);
          setCamera({ ...cameraRef.current });
          scheduleDwellCheck();
        }
        if (suppressLockedClickRef.current) {
          window.setTimeout(() => {
            suppressLockedClickRef.current = false;
          }, 400);
        }
        lockedDragOriginRef.current = null;
        panDragRef.current = null;
        holdActiveRef.current = null;
        return;
      }
      if (mediaRecorderRef.current) {
        stopRecordingAndSave();
        holdActiveRef.current = null;
        return;
      }
      if (panDragRef.current?.moved) {
        applyCameraImmediate(cameraRef.current);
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
    const isOnLockedDock = Boolean(
      lockedRecordingRef.current && target?.closest('[data-aslah-locked-dock="true"]')
    );
    if (target && target.closest('[data-aslah-control="true"]') && !isOnLockedDock) return;

    cancelGlide();
    userInteractedRef.current = true;
    const p = clientToLocal(e.clientX, e.clientY);
    mouseDownRef.current = { lastLx: p.lx, lastLy: p.ly, moved: false };

    if (lockedRecordingRef.current) {
      suppressLockedClickRef.current = false;
      lockedDragOriginRef.current = isOnLockedDock ? { lx: p.lx, ly: p.ly } : null;
      cancelHoldTimer();
      return;
    }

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
      recordingStartLocalRef.current = {
        lx: holdActiveRef.current.lx,
        ly: holdActiveRef.current.ly,
      };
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
    if (mediaRecorderRef.current && !lockedRecordingRef.current) {
      const p = clientToLocal(e.clientX, e.clientY);
      const startLocal = recordingStartLocalRef.current;
      const lockEl = recordingLockBtnRef.current;
      let hitLock = false;
      if (lockEl) {
        const rect = lockEl.getBoundingClientRect();
        hitLock =
          e.clientX >= rect.left - 18 &&
          e.clientX <= rect.right + 18 &&
          e.clientY >= rect.top - 18 &&
          e.clientY <= rect.bottom + 18;
      }
      if (!hitLock && startLocal && p.ly - startLocal.ly <= -46) {
        hitLock = true;
      }
      if (hitLock) {
        engageRecordingLock();
      } else if (startLocal && p.ly - startLocal.ly <= -18) {
        if (!recordingLockHover) setRecordingLockHover(true);
      } else if (recordingLockHover) {
        setRecordingLockHover(false);
      }
      return;
    }

    if (
      !mouseDownRef.current ||
      (mediaRecorderRef.current && !lockedRecordingRef.current)
    )
      return;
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

    if (lockedDragOriginRef.current) {
      const dragDist = Math.hypot(
        p.lx - lockedDragOriginRef.current.lx,
        p.ly - lockedDragOriginRef.current.ly
      );
      if (dragDist > 7) {
        mouseDownRef.current.moved = true;
        suppressLockedClickRef.current = true;
      }
    }

    if (
      mouseDownRef.current.moved ||
      (lockedRecordingRef.current && !lockedDragOriginRef.current && Math.hypot(dx, dy) > 1.5)
    ) {
      const cam = cameraRef.current;
      scheduleCameraImmediate({
        zoom: cam.zoom,
        panX: lockHorizontalRef.current ? cam.panX : cam.panX + dx,
        panY: cam.panY + dy,
      });
    }
  };

  const handleMouseUp = () => {
    if (lockedRecordingRef.current) {
      if (mouseDownRef.current?.moved) {
        applyCameraImmediate(cameraRef.current);
        setCamera({ ...cameraRef.current });
        scheduleDwellCheck();
      }
      if (suppressLockedClickRef.current) {
        window.setTimeout(() => {
          suppressLockedClickRef.current = false;
        }, 400);
      }
      lockedDragOriginRef.current = null;
      mouseDownRef.current = null;
      holdActiveRef.current = null;
      return;
    }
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
    if (voiceDrawerNoteId === noteId) closeVoiceDrawer();
    void deleteVoiceBlob(noteId);
    onDeleteVoiceNote(noteId);
  };

  // کشیدن فوق‌العاده روان خط بالا، پایین یا کل نوار آستانه بدون رندر مجدد در حین حرکت + اتصال خودکار به کلمات محدوده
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

    const currentBounds = hasWordAnchor(note) ? thresholdBounds[note.id] : undefined;
    const baseAnchorY = currentBounds
      ? (currentBounds.topY + currentBounds.bottomY) / 2
      : (noteAnchorsY[note.id] ?? note.fallbackY);
    const widgetStartY = note.anchorAtStart
      ? (noteAnchorsY[note.id] ?? note.fallbackY) + note.bandShiftPx
      : baseAnchorY;
    const bandEl = thresholdBandElsRef.current[note.id] ?? null;
    const widgetEl = voiceWidgetElsRef.current[note.id] ?? null;

    let lastX = e.clientX;
    let lastY = e.clientY;
    let curTop = currentBounds ? currentBounds.topY - baseAnchorY : note.topOffsetPx;
    let curBottom = currentBounds ? currentBounds.bottomY - baseAnchorY : note.bottomOffsetPx;
    let curShift = currentBounds ? 0 : note.bandShiftPx;
    let rafId: number | null = null;
    let moved = false;

    const applyDom = () => {
      rafId = null;
      const centerY = baseAnchorY + curShift;
      if (bandEl) {
        const topY = centerY + curTop;
        const height = Math.max(12, curBottom - curTop);
        bandEl.style.top = `${topY}px`;
        bandEl.style.height = `${height}px`;
      }
      if (part === 'band' && widgetEl) {
        widgetEl.style.top = `${
          note.anchorAtStart
            ? widgetStartY + (currentBounds ? curShift : curShift - note.bandShiftPx)
            : centerY
        }px`;
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.cancelable) ev.preventDefault();
      const screenDy = isCssRotated
        ? (ev.clientX - lastX) * -getCssRotateSign()
        : ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (screenDy === 0) return;
      const worldDy = screenDy / Math.max(MIN_ZOOM, cameraRef.current.zoom);
      moved = true;

      if (part === 'top') {
        curTop = Math.min(curBottom - 16, curTop + worldDy);
      } else if (part === 'bottom') {
        curBottom = Math.max(curTop + 16, curBottom + worldDy);
      } else {
        curShift += worldDy;
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyDom);
      }
    };

    const onUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      applyDom();
      try {
        captureTarget.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      if (moved) {
        const finalCenterY = baseAnchorY + curShift;
        let finalTop = finalCenterY + curTop;
        let finalBottom = finalCenterY + curBottom;

        if (settings.textMagnetEnabled) {
          const snapped = snapBoundsToTextLines(
            finalTop,
            finalBottom,
            paragraphRefs.current,
            paragraphs,
            paragraphWordRanges,
            articleRef.current,
            cameraRef.current.zoom,
            isCssRotated,
            16
          );
          finalTop = snapped.topY;
          finalBottom = snapped.bottomY;
          curTop = finalTop - finalCenterY;
          curBottom = finalBottom - finalCenterY;
          applyDom();

          const detected = detectWordRangeInBand(
            finalTop,
            finalBottom,
            paragraphRefs.current,
            paragraphs,
            articleRef.current,
            cameraRef.current.zoom,
            isCssRotated,
            paragraphWordRanges
          );
          const wordPatch = detected
            ? {
                startParagraphIndex: detected.startParagraphIndex,
                startWordIndex: detected.startWordIndex,
                endParagraphIndex: detected.endParagraphIndex,
                endWordIndex: detected.endWordIndex,
              }
            : {
                startParagraphIndex: undefined,
                startWordIndex: undefined,
                endParagraphIndex: undefined,
                endWordIndex: undefined,
              };
          onUpdateVoiceNote(note.id, {
            ...wordPatch,
            topOffsetPx: Math.round(curTop),
            bottomOffsetPx: Math.round(curBottom),
            bandShiftPx: Math.round(curShift),
          });
        } else {
          // وقتی مگنت خاموش است: حرکت کاملاً آزاد بدون چسبیدن به لبه سطر
          onUpdateVoiceNote(note.id, {
            startParagraphIndex: undefined,
            startWordIndex: undefined,
            endParagraphIndex: undefined,
            endWordIndex: undefined,
            topOffsetPx: Math.round(curTop),
            bottomOffsetPx: Math.round(curBottom),
            bandShiftPx: Math.round(curShift),
          });
        }
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // باز کردن تراز گرادیانی/رنگ خالص برای ثبت نشانک جدید بر اساس تنظیمات انتخاب‌شده
  const handleOpenDraftBookmark = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const cam = cameraRef.current;
    const centerWorldY = (vp.clientHeight * 0.44 - cam.panY) / Math.max(0.05, cam.zoom);
    const { paragraphIndex, offsetY } = resolveParagraphAnchor(centerWorldY);
    const gradientId = resolveBookmarkGradientIdFromSettings(settings);
    setDraftBookmark({
      paragraphIndex,
      offsetY,
      fallbackY: centerWorldY,
      topOffsetPx: -48,
      bottomOffsetPx: 48,
      bandShiftPx: 0,
      gradientId,
      note: '',
      showNoteInput: false,
    });
  };

  const startDraftBookmarkDrag = (
    e: React.PointerEvent<HTMLElement>,
    part: 'top' | 'bottom' | 'band'
  ) => {
    if (!draftBookmark) return;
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
      // Ignore
    }

    const pEl = paragraphRefs.current[draftBookmark.paragraphIndex];
    const baseAnchorY = pEl
      ? pEl.offsetTop + draftBookmark.offsetY
      : draftBookmark.fallbackY;
    const bandEl = draftBandElRef.current;

    let lastX = e.clientX;
    let lastY = e.clientY;
    let curTop = draftBookmark.topOffsetPx;
    let curBottom = draftBookmark.bottomOffsetPx;
    let curShift = draftBookmark.bandShiftPx;
    let rafId: number | null = null;
    let moved = false;

    const applyDom = () => {
      rafId = null;
      if (!bandEl) return;
      const centerY = baseAnchorY + curShift;
      const topY = centerY + curTop;
      const height = Math.max(20, curBottom - curTop);
      bandEl.style.top = `${topY}px`;
      bandEl.style.height = `${height}px`;
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.cancelable) ev.preventDefault();
      const screenDy = isCssRotated
        ? (ev.clientX - lastX) * -getCssRotateSign()
        : ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      if (screenDy === 0) return;
      const worldDy = screenDy / Math.max(MIN_ZOOM, cameraRef.current.zoom);
      moved = true;

      if (part === 'top') {
        curTop = Math.min(curBottom - 20, curTop + worldDy);
      } else if (part === 'bottom') {
        curBottom = Math.max(curTop + 20, curBottom + worldDy);
      } else {
        curShift += worldDy;
      }

      if (rafId === null) {
        rafId = window.requestAnimationFrame(applyDom);
      }
    };

    const onUp = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      applyDom();
      try {
        captureTarget.releasePointerCapture?.(pointerId);
      } catch {
        // Ignore
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);

      if (moved) {
        if (settings.textMagnetEnabled) {
          const finalCenterY = baseAnchorY + curShift;
          const snapped = snapBoundsToTextLines(
            finalCenterY + curTop,
            finalCenterY + curBottom,
            paragraphRefs.current,
            paragraphs,
            paragraphWordRanges,
            articleRef.current,
            cameraRef.current.zoom,
            isCssRotated,
            20
          );
          curTop = snapped.topY - finalCenterY;
          curBottom = snapped.bottomY - finalCenterY;
          applyDom();
        }
        const nextTop = Math.round(curTop);
        const nextBottom = Math.round(curBottom);
        const nextShift = Math.round(curShift);
        setDraftBookmark((prev) =>
          prev
            ? {
                ...prev,
                topOffsetPx: nextTop,
                bottomOffsetPx: nextBottom,
                bandShiftPx: nextShift,
              }
            : null
        );
      }
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleConfirmSaveBookmark = () => {
    if (!draftBookmark) return;
    const pEl = paragraphRefs.current[draftBookmark.paragraphIndex];
    const baseAnchorY = pEl ? pEl.offsetTop + draftBookmark.offsetY : draftBookmark.fallbackY;
    const centerWorldY = baseAnchorY + draftBookmark.bandShiftPx;
    const bandTop = centerWorldY + draftBookmark.topOffsetPx;
    const bandBottom = centerWorldY + draftBookmark.bottomOffsetPx;

    // تشخیص دقیق کلمه شروع و پایان داخل محدوده تراز تا هنگام تغییر اندازه فونت یا چرخش گوشی تا آخرین کلمه کشیده شود
    const detected = detectWordRangeInBand(
      bandTop,
      bandBottom,
      paragraphRefs.current,
      paragraphs,
      articleRef.current,
      cameraRef.current.zoom,
      isCssRotated
    );
    let startParagraphIndex: number | undefined;
    let startWordIndex: number | undefined;
    let endParagraphIndex: number | undefined;
    let endWordIndex: number | undefined;
    let rawExcerpt = '';
    if (detected) {
      startParagraphIndex = detected.startParagraphIndex;
      startWordIndex = detected.startWordIndex;
      endParagraphIndex = detected.endParagraphIndex;
      endWordIndex = detected.endWordIndex;
      rawExcerpt = detected.words.join(' ').replace(/\s+/g, ' ').trim();
    } else {
      // پشتیبان در صورت نبود هم‌پوشانی مستقیم با کلمه
      const covered: string[] = [];
      for (let i = 0; i < paragraphRefs.current.length; i++) {
        const el = paragraphRefs.current[i];
        if (!el) continue;
        const top = el.offsetTop;
        const bottom = top + el.offsetHeight;
        if (bottom >= bandTop && top <= bandBottom && paragraphs[i]) {
          covered.push(paragraphs[i]);
        }
      }
      rawExcerpt =
        covered.join(' ').replace(/\s+/g, ' ').trim() ||
        paragraphs[draftBookmark.paragraphIndex] ||
        book.title;
    }

    const excerpt =
      rawExcerpt.length > 140 ? `${rawExcerpt.slice(0, 140)}…` : rawExcerpt;

    const anchor = resolveParagraphAnchor(centerWorldY);
    const cam = cameraRef.current;
    const editingId = draftBookmark.editingBookmarkId;
    const existingBm = editingId
      ? bookmarks.find((b) => b.id === editingId)
      : undefined;
    const savedBookmark: AslahBookmark = {
      id: existingBm?.id ?? `bm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bookId: book.id,
      bookTitle: book.title,
      paragraphIndex: anchor.paragraphIndex,
      offsetY: anchor.offsetY,
      fallbackY: centerWorldY,
      ...(typeof startParagraphIndex === 'number' &&
      typeof startWordIndex === 'number' &&
      typeof endParagraphIndex === 'number' &&
      typeof endWordIndex === 'number'
        ? {
            startParagraphIndex,
            startWordIndex,
            endParagraphIndex,
            endWordIndex,
          }
        : {}),
      topOffsetPx: draftBookmark.topOffsetPx,
      bottomOffsetPx: draftBookmark.bottomOffsetPx,
      bandShiftPx: 0,
      gradientId: draftBookmark.gradientId,
      excerpt,
      ...(draftBookmark.note.trim() ? { note: draftBookmark.note.trim() } : {}),
      panX: Math.round(cam.panX),
      panY: Math.round(cam.panY),
      zoom: Number(cam.zoom.toFixed(4)),
      createdAt: existingBm?.createdAt ?? Date.now(),
    };

    if (existingBm) {
      onUpdateBookmark(savedBookmark);
      showTempNotice('تغییرات نشانک ذخیره شد.');
    } else {
      onAddBookmark(savedBookmark);
      showTempNotice('در نشانک‌های اصلح ذخیره شد.');
    }
    setDraftBookmark(null);
  };

  const handleAudioIconTap = (note: AslahVoiceNote, e: React.MouseEvent) => {
    e.stopPropagation();
    if (settings.playbackVisibility === 'visible') return;
    if (settings.playbackVisibility === 'drawer') {
      if (voiceDrawerNoteId === note.id && voiceDrawerStage === 'all') {
        closeVoiceDrawer();
      } else {
        openVoiceDrawer(note.id);
      }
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

  const thresholdWidthPx =
    settings.thresholdLengthMode === 'manual'
      ? Math.round(
          Math.max(340, baseViewportW) *
            (settings.thresholdManualWidthPercent / 100)
        )
      : paperWidthPx;

  // ناحیه لمس بسیار بزرگ و جبران‌شده با زوم برای گرفتن بسیار راحت خطوط تراز
  const lineHitHalfPx = Math.max(
    26,
    Math.min(220, 28 / Math.max(0.12, cameraRef.current.zoom))
  );

  const subtleBtnClass = isDarkBg
    ? 'bg-black/25 text-white/75 hover:bg-black/45 hover:text-white'
    : 'bg-white/65 text-[#2d3b38]/70 hover:bg-white/95 hover:text-[#143934]';

  return (
    <div
      style={{ backgroundColor: settings.bgColor, color: settings.textColor }}
      className="relative h-full w-full overflow-hidden select-none"
    >
      {/* آیکون ظریف بازگشت (بالا راست) */}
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
      </div>

      {/* کشوی دایره‌ای بالا چپ: ۱ ضربه = یادداشت و قفل حرکت عرضی | ۳ ضربه = پیدا کردن آخرین نقطه */}
      <div
        data-aslah-control="true"
        dir="ltr"
        className={`absolute top-2.5 left-2.5 z-30 inline-flex items-center rounded-full border p-0.5 transition-all duration-300 ease-out ${
          isDarkBg
            ? 'border-white/25 bg-black/35 text-white/90 shadow-[0_4px_12px_rgba(0,0,0,0.4),0_1px_3px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.18)]'
            : 'border-[#143934]/18 bg-white/88 text-[#143934] shadow-[0_4px_12px_rgba(20,57,52,0.16),0_1px_3px_rgba(20,57,52,0.1),inset_0_1px_0_rgba(255,255,255,0.95)]'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleLeftDrawer();
          }}
          aria-expanded={leftDrawerStage === 'basic' || leftDrawerStage === 'all'}
          aria-label="ابزارها (۱ ضربه: یادداشت و قفل عرضی، ۳ ضربه: آخرین موقعیت)"
          title="۱ ضربه: یادداشت و قفل عرضی · ۳ ضربه: آخرین موقعیت"
          className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
            isDarkBg ? 'hover:bg-white/15' : 'hover:bg-[#e3efec]'
          }`}
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-300 ${
              leftDrawerStage === 'basic' || leftDrawerStage === 'all'
                ? 'rotate-180'
                : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {/* ۱: قفل حرکت عرضی و زوم (با ۱ ضربه یا ۳ ضربه باز می‌شود) */}
        <div
          aria-hidden={leftDrawerStage !== 'basic' && leftDrawerStage !== 'all'}
          className={`flex items-center overflow-hidden transition-all duration-500 ease-in-out ${
            leftDrawerStage === 'basic' || leftDrawerStage === 'all'
              ? 'max-w-[40px] opacity-100'
              : 'pointer-events-none max-w-0 opacity-0'
          }`}
        >
          <span
            aria-hidden="true"
            className={`mx-0.5 h-4 w-px shrink-0 ${
              isDarkBg ? 'bg-white/20' : 'bg-[#143934]/15'
            }`}
          />

          <button
            type="button"
            tabIndex={leftDrawerStage === 'basic' || leftDrawerStage === 'all' ? 0 : -1}
            aria-pressed={horizontalLocked}
            onClick={(e) => {
              e.stopPropagation();
              setHorizontalLocked((prev) => {
                const next = !prev;
                try {
                  window.localStorage.setItem(HORIZONTAL_LOCK_KEY, next ? '1' : '0');
                } catch {
                  // Ignore storage quota errors
                }
                return next;
              });
              openLeftDrawer('basic');
            }}
            aria-label={
              horizontalLocked
                ? 'باز کردن حرکت افقی و بزرگ‌نمایی'
                : 'قفل کردن حرکت افقی و بزرگ‌نمایی (فقط بالا و پایین)'
            }
            title={
              horizontalLocked
                ? 'قفل فعال: فقط بالا و پایین'
                : 'قفل افقی و زوم'
            }
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-300 ${
              horizontalLocked
                ? isDarkBg
                  ? 'bg-white/90 text-[#143934] shadow-sm'
                  : 'bg-[#163d38] text-white shadow-sm'
                : isDarkBg
                  ? 'hover:bg-white/15'
                  : 'hover:bg-[#e3efec]'
            }`}
          >
            {horizontalLocked ? (
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* ۲: پیدا کردن آخرین نقطه (فقط با ۳ ضربه سریع نمایش داده می‌شود و فوراً پرش می‌کند) */}
        <div
          aria-hidden={leftDrawerStage !== 'all'}
          className={`flex items-center overflow-hidden transition-all duration-500 ease-in-out ${
            leftDrawerStage === 'all'
              ? 'max-w-[40px] opacity-100'
              : 'pointer-events-none max-w-0 opacity-0'
          }`}
        >
          <span
            aria-hidden="true"
            className={`mx-0.5 h-4 w-px shrink-0 ${
              isDarkBg ? 'bg-white/20' : 'bg-[#143934]/15'
            }`}
          />

          <button
            type="button"
            tabIndex={leftDrawerStage === 'all' ? 0 : -1}
            disabled={!savedPosition}
            onClick={(e) => {
              e.stopPropagation();
              handleJumpToLastPosition();
            }}
            aria-label="رفتن به آخرین موقعیت"
            title={
              savedPosition
                ? 'رفتن به آخرین موقعیت'
                : 'هنوز موقعیتی ثبت نشده است'
            }
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-default disabled:opacity-30 ${
              isDarkBg ? 'hover:bg-white/15' : 'hover:bg-[#e3efec]'
            }`}
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* ۳: دکمه یادداشت (پس از ۲ ثانیه می‌ماند و بعد از ۱۰ ثانیه آن هم به آرامی داخل کشیده می‌شود) */}
        <div
          aria-hidden={leftDrawerStage === 'collapsed'}
          className={`flex items-center overflow-hidden transition-all duration-500 ease-in-out ${
            leftDrawerStage !== 'collapsed'
              ? 'max-w-[40px] opacity-100'
              : 'pointer-events-none max-w-0 opacity-0'
          }`}
        >
          <span
            aria-hidden="true"
            className={`mx-0.5 h-4 w-px shrink-0 ${
              isDarkBg ? 'bg-white/20' : 'bg-[#143934]/15'
            }`}
          />

          <button
            type="button"
            tabIndex={leftDrawerStage !== 'collapsed' ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDraftBookmark();
            }}
            aria-label="ثبت نشانک با دفتر یادداشت"
            title="ثبت نشانک (دفتر یادداشت)"
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
              isDarkBg
                ? 'text-pink-300 hover:bg-white/15'
                : 'text-[#be185d] hover:bg-[#fdf2f8]'
            }`}
          >
            <NotebookPen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {micNotice && (
        <div
          style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
          className="pointer-events-none absolute top-13 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/75 px-3.5 py-1 text-xs font-medium text-white shadow-md"
        >
          {micNotice}
        </div>
      )}

      {/* بوم بیابانی بی‌نهایت: پن آزاد در همه جهات + زوم بسیار وسیع تا ۲٪ */}
      <div
        ref={viewportRef}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (selectedBookmarkId && target && !target.closest('[data-aslah-control="true"]')) {
            setSelectedBookmarkId(null);
          }
          if (
            expandedNoteId &&
            settings.playbackVisibility === 'hidden' &&
            target &&
            !target.closest('[data-aslah-control="true"]')
          ) {
            setExpandedNoteId(null);
          }
          if (
            voiceDrawerNoteId &&
            settings.playbackVisibility === 'drawer' &&
            target &&
            !target.closest('[data-aslah-control="true"]')
          ) {
            closeVoiceDrawer();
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
            transform: `translate3d(${cameraRef.current.panX}px, ${cameraRef.current.panY}px, 0) scale(${cameraRef.current.zoom})`,
            transformOrigin: '0 0',
            backfaceVisibility: 'hidden',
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
              ...(settings.textOutlineEnabled
                ? {
                    WebkitTextStroke: '0.65px #000000',
                    paintOrder: 'stroke fill',
                  }
                : {}),
            }}
            className="absolute top-0 px-4 text-right"
          >
            {/* نشانگر میکروفون + قفل همیشه نمایان بالای آن (فقط با کشیدن روی قفل فعال می‌شود) */}
            {recordingOverlay && !lockedRecording && (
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
                <div className="relative flex h-9 w-9 items-center justify-center">
                  <div
                    ref={recordingLockBtnRef}
                    aria-hidden="true"
                    className={`absolute bottom-[calc(100%+20px)] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 transition-transform duration-150 ${
                      recordingLockHover ? 'scale-125' : 'scale-100'
                    }`}
                  >
                    <span
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border-2 shadow-lg transition-colors ${
                        recordingLockHover
                          ? 'border-[#163d38] bg-[#163d38] text-white'
                          : 'border-[#b91c1c]/40 bg-white/95 text-[#143934]'
                      }`}
                    >
                      {recordingLockHover ? (
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Unlock className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <span
                      className="h-4 w-0 border-l-2 border-dashed border-[#b91c1c]/45"
                      aria-hidden="true"
                    />
                  </div>
                  <span
                    aria-hidden="true"
                    className="absolute -inset-1 animate-ping rounded-full bg-[#b91c1c]/20"
                  />
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#b91c1c]/15 text-[#b91c1c]/65">
                    <Mic className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            )}

            {/* حالت ضبط قفل‌شده: تراز و خط‌چین افقی فقط در صورت فعال بودن «تعیین آستانه» */}
            {lockedRecording && (() => {
              const dockWorldY = computeLiveLockedDockWorldY(
                cameraRef.current,
                lockedRecording.topWorldY,
                lockedRecording.useThreshold,
                lockedRecording.dockAnchorLocalY
              );
              const isFree = typeof lockedRecording.freeWorldX === 'number';
              const anchorXStyle = isFree
                ? { left: `calc(50% + ${lockedRecording.freeWorldX}px)` }
                : { left: '100%', marginLeft: `${settings.audioIconGapPx}px` };

              const dashStyle: React.CSSProperties = isFree
                ? {
                    top: 0,
                    transform: `translate3d(0, ${dockWorldY - 1}px, 0)`,
                    borderColor: lockedRecording.color,
                    left: `min(calc(50% - ${Math.round(thresholdWidthPx / 2)}px), calc(50% + ${lockedRecording.freeWorldX}px))`,
                    right: `min(calc(50% - ${Math.round(thresholdWidthPx / 2)}px), calc(50% - ${lockedRecording.freeWorldX}px))`,
                  }
                : {
                    top: 0,
                    transform: `translate3d(0, ${dockWorldY - 1}px, 0)`,
                    borderColor: lockedRecording.color,
                    left: `calc(50% - ${Math.round(thresholdWidthPx / 2)}px)`,
                    right: `-${settings.audioIconGapPx + 18}px`,
                  };

              return (
                <>
                  {lockedRecording.useThreshold && (
                    <>
                      {/* تراز بالایی ثبت‌شده روی خط اصلی متن */}
                      <div
                        style={{
                          top: lockedRecording.topWorldY,
                          width: `${thresholdWidthPx}px`,
                          left: '50%',
                          transform: 'translateX(-50%)',
                        }}
                        className="pointer-events-none absolute z-20"
                      >
                        <div
                          style={{
                            height: Math.max(2, settings.thresholdThicknessPx),
                            backgroundColor: lockedRecording.color,
                          }}
                          className="w-full rounded-full shadow-xs"
                        />
                      </div>

                      {/* خط‌چین افقی هم‌راستا با مرکز حلقه میکروفون در راستای متن */}
                      <div
                        ref={lockedDashElRef}
                        aria-hidden="true"
                        style={dashStyle}
                        className="pointer-events-none absolute z-20 h-0 border-t-2 border-dashed opacity-90 will-change-transform"
                      />
                    </>
                  )}

                  {/* داک متحرک میکروفون + قفل بسته + تیک زیر میکروفون و ضربدر رو به بیرون برگه */}
                  <div
                    ref={lockedDockElRef}
                    data-aslah-control="true"
                    data-aslah-locked-dock="true"
                    style={{
                      top: 0,
                      transform: isFree
                        ? `translate3d(0, ${dockWorldY - 48}px, 0) translateX(-50%)`
                        : `translate3d(0, ${dockWorldY - 48}px, 0)`,
                      ...anchorXStyle,
                    }}
                    className="pointer-events-auto absolute z-30 flex w-9 touch-none flex-col items-center gap-1.5 will-change-transform"
                  >
                    {/* قفل بسته بالای میکروفون */}
                    <span
                      style={{ backgroundColor: lockedRecording.color }}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-white shadow-md ring-2 ring-white"
                      aria-hidden="true"
                    >
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>

                    {/* میکروفون در حال ضبط */}
                    <span
                      className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#b91c1c] text-white shadow-lg ring-2 ring-white"
                      aria-live="polite"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 animate-ping rounded-full bg-[#b91c1c]/35"
                      />
                      <Mic className="relative h-4.5 w-4.5" aria-hidden="true" />
                    </span>

                    {/* تیک دقیقاً زیر میکروفون + ضربدر لغو همیشه در سمت خالی و بیرونی برگه */}
                    <div className="relative h-9 w-9 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (suppressLockedClickRef.current) {
                            suppressLockedClickRef.current = false;
                            return;
                          }
                          const bottomWorldY = lockedRecording.useThreshold
                            ? computeLiveLockedDockWorldY(
                                cameraRef.current,
                                lockedRecording.topWorldY,
                                true,
                                lockedRecording.dockAnchorLocalY
                              )
                            : lockedRecording.topWorldY;
                          stopRecordingAndSave({
                            topWorldY: lockedRecording.topWorldY,
                            bottomWorldY,
                            color: lockedRecording.color,
                            freeWorldX: lockedRecording.freeWorldX,
                            useThreshold: lockedRecording.useThreshold,
                          });
                        }}
                        aria-label={
                          lockedRecording.useThreshold
                            ? 'ثبت تراز پایین و پایان ضبط'
                            : 'پایان و ذخیره ضبط'
                        }
                        title={
                          lockedRecording.useThreshold
                            ? 'ثبت تراز پایین و ذخیره ضبط'
                            : 'پایان و ذخیره ضبط'
                        }
                        className="relative z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#15803d] text-white shadow-lg ring-2 ring-white hover:bg-[#166534] active:scale-95"
                      >
                        <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (suppressLockedClickRef.current) {
                            suppressLockedClickRef.current = false;
                            return;
                          }
                          stopRecordingAndSave({
                            topWorldY: lockedRecording.topWorldY,
                            bottomWorldY: lockedRecording.topWorldY,
                            color: lockedRecording.color,
                            useThreshold: lockedRecording.useThreshold,
                            cancel: true,
                          });
                        }}
                        aria-label="لغو ضبط"
                        title="لغو ضبط"
                        className={`absolute top-1/2 z-20 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white text-[#b91c1c] shadow-md ring-1 ring-black/15 hover:bg-red-50 active:scale-95 ${
                          isFree && (lockedRecording.freeWorldX as number) < 0
                            ? 'right-[calc(100%+6px)]'
                            : 'left-[calc(100%+6px)]'
                        }`}
                      >
                        <X className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* نشانک‌های گرادیانی ذخیره‌شده دفتر یادداشت روی متن */}
            {bookmarks.map((bm) => {
              if (draftBookmark?.editingBookmarkId === bm.id) return null;
              const cached = bookmarkBounds[bm.id];
              const pEl = paragraphRefs.current[bm.paragraphIndex];
              const fallbackAnchorY = pEl ? pEl.offsetTop + bm.offsetY : bm.fallbackY;
              const fallbackCenterY = fallbackAnchorY + bm.bandShiftPx;
              const topY = cached ? cached.topY : fallbackCenterY + bm.topOffsetPx;
              const bottomY = cached ? cached.bottomY : fallbackCenterY + bm.bottomOffsetPx;
              const bandHeight = Math.max(16, bottomY - topY);
              const grad = getBookmarkGradientById(
                bm.gradientId,
                settings.bookmarkFillOpacity
              );
              const isPulsing = pulsingBookmarkId === bm.id;
              const isSelected = selectedBookmarkId === bm.id;
              const bmLinePx = settings.bookmarkThresholdThicknessPx;

              return (
                <div
                  key={bm.id}
                  data-aslah-control="true"
                  style={{
                    top: topY,
                    height: bandHeight,
                    width: `${paperWidthPx}px`,
                    left: '50%',
                    transform: 'translateX(-50%)',
                  }}
                  className={`pointer-events-none absolute z-[8] rounded-md transition-all duration-300 ${
                    isPulsing ? 'ring-4 ring-pink-400/70' : ''
                  }`}
                >
                  <div
                    style={{ background: grad.fillGradient }}
                    className={`absolute inset-0 rounded-md ${isPulsing ? 'animate-pulse' : ''}`}
                  />
                  {bmLinePx > 0 && (
                    <>
                      <div
                        style={{ background: grad.lineGradient, height: bmLinePx }}
                        className="absolute inset-x-0 top-0 rounded-full"
                      />
                      <div
                        style={{ background: grad.lineGradient, height: bmLinePx }}
                        className="absolute inset-x-0 bottom-0 rounded-full"
                      />
                    </>
                  )}

                  {/* نشانگر ظریف نشانک؛ با لمس فقط آیکون کوچک ویرایش و حذف نمایش داده می‌شوند */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBookmarkId((cur) => (cur === bm.id ? null : bm.id));
                    }}
                    aria-label="گزینه‌های نشانک"
                    title={bm.note || 'نشانک دفتر یادداشت'}
                    style={{
                      background: grad.lineGradient,
                      right: '-34px',
                    }}
                    className="pointer-events-auto absolute top-0 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-white shadow-md ring-2 ring-white/90"
                  >
                    <Bookmark className="h-3.5 w-3.5 fill-white" aria-hidden="true" />
                  </button>

                  {isSelected && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const centerY = (topY + bottomY) / 2;
                          const halfH = Math.max(10, (bottomY - topY) / 2);
                          const anchor = resolveParagraphAnchor(centerY);
                          setDraftBookmark({
                            editingBookmarkId: bm.id,
                            paragraphIndex: anchor.paragraphIndex,
                            offsetY: anchor.offsetY,
                            fallbackY: centerY,
                            topOffsetPx: -Math.round(halfH),
                            bottomOffsetPx: Math.round(halfH),
                            bandShiftPx: 0,
                            gradientId: bm.gradientId,
                            note: bm.note ?? '',
                            showNoteInput: false,
                          });
                          setSelectedBookmarkId(null);
                        }}
                        aria-label="ویرایش تراز نشانک"
                        title="ویرایش تراز"
                        style={{ right: '-33px' }}
                        className="pointer-events-auto absolute -top-14.5 z-30 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#143934] shadow-md ring-1 ring-black/15 hover:bg-[#edf5f3]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBookmark(bm.id);
                          setSelectedBookmarkId(null);
                        }}
                        aria-label="حذف نشانک"
                        title="حذف"
                        style={{ right: '-33px' }}
                        className="pointer-events-auto absolute -top-7.5 z-30 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#b91c1c] shadow-md ring-1 ring-black/15 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              );
            })}

            {/* تراز گرادیانی فعال برای ایجاد نشانک جدید (دفتر یادداشت) */}
            {draftBookmark && (() => {
              const pEl = paragraphRefs.current[draftBookmark.paragraphIndex];
              const anchorY = pEl
                ? pEl.offsetTop + draftBookmark.offsetY
                : draftBookmark.fallbackY;
              const centerY = anchorY + draftBookmark.bandShiftPx;
              const topY = centerY + draftBookmark.topOffsetPx;
              const bottomY = centerY + draftBookmark.bottomOffsetPx;
              const bandHeight = Math.max(20, bottomY - topY);
              const grad = getBookmarkGradientById(
                draftBookmark.gradientId,
                settings.bookmarkFillOpacity
              );

              return (
                <div
                  ref={draftBandElRef}
                  data-aslah-control="true"
                  style={{
                    top: topY,
                    height: bandHeight,
                    width: `${paperWidthPx}px`,
                    left: '50%',
                    transform: 'translateX(-50%)',
                  }}
                  className="pointer-events-auto absolute z-30 rounded-md will-change-[top,height]"
                >
                  <div
                    style={{ background: grad.fillGradient }}
                    className="absolute inset-0 rounded-md"
                  />

                  {/* خط بالای گرادیانی */}
                  {settings.bookmarkThresholdThicknessPx > 0 && (
                    <div
                      style={{
                        background: grad.lineGradient,
                        height: settings.bookmarkThresholdThicknessPx,
                      }}
                      className="absolute inset-x-0 top-0 rounded-full"
                    />
                  )}
                  <div
                    onPointerDown={(e) => startDraftBookmarkDrag(e, 'top')}
                    style={{
                      top: -Math.round(lineHitHalfPx * 1.4),
                      height: Math.round(lineHitHalfPx * 2.0),
                    }}
                    className="absolute inset-x-0 z-20 touch-none cursor-ns-resize"
                  >
                    <span
                      style={{
                        background: grad.lineGradient,
                        top: Math.round(lineHitHalfPx * 1.4),
                      }}
                      className="absolute left-1/2 h-3 w-18 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md ring-2 ring-white"
                    />
                  </div>

                  {/* خط پایین گرادیانی */}
                  {settings.bookmarkThresholdThicknessPx > 0 && (
                    <div
                      style={{
                        background: grad.lineGradient,
                        height: settings.bookmarkThresholdThicknessPx,
                      }}
                      className="absolute inset-x-0 bottom-0 rounded-full"
                    />
                  )}
                  <div
                    onPointerDown={(e) => startDraftBookmarkDrag(e, 'bottom')}
                    style={{
                      bottom: -Math.round(lineHitHalfPx * 1.4),
                      height: Math.round(lineHitHalfPx * 2.0),
                    }}
                    className="absolute inset-x-0 z-20 touch-none cursor-ns-resize"
                  >
                    <span
                      style={{
                        background: grad.lineGradient,
                        bottom: Math.round(lineHitHalfPx * 1.4),
                      }}
                      className="absolute left-1/2 h-3 w-18 -translate-x-1/2 translate-y-1/2 rounded-full shadow-md ring-2 ring-white"
                    />
                  </div>

                  {/* بالا: فقط دکمه نقل‌مکان */}
                  <div className="absolute -top-14 left-1/2 z-30 flex -translate-x-1/2 items-center rounded-full bg-white/95 p-1 shadow-lg ring-1 ring-black/15">
                    <button
                      type="button"
                      onPointerDown={(e) => startDraftBookmarkDrag(e, 'band')}
                      aria-label="جابه‌جایی تراز نشانک"
                      title="برای جابه‌جایی کل تراز بکشید"
                      className="inline-flex h-9 w-9 touch-none cursor-grab items-center justify-center rounded-full bg-[#fdf2f8] text-[#9d174d] active:cursor-grabbing"
                    >
                      <GripHorizontal className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* پایین: یادداشت اختیاری + تایید و ذخیره + انصراف (بدون دکمه نقل‌مکان پایینی) */}
                  <div
                    dir="rtl"
                    style={{ fontFamily: DEFAULT_PERSIAN_FONT_STACK }}
                    className="absolute -bottom-16 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5"
                  >
                    {draftBookmark.showNoteInput && (
                      <input
                        type="text"
                        autoFocus
                        maxLength={80}
                        value={draftBookmark.note}
                        onChange={(e) =>
                          setDraftBookmark((prev) =>
                            prev ? { ...prev, note: e.target.value } : null
                          )
                        }
                        onClick={(e) => e.stopPropagation()}
                        placeholder="یادداشت کوتاه (اختیاری)..."
                        className="h-8 w-56 rounded-full border border-pink-300 bg-white px-3 text-xs text-[#143934] shadow-md focus:border-purple-500 focus:outline-none"
                      />
                    )}
                    <div className="flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-1 shadow-lg ring-1 ring-black/15">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDraftBookmark((prev) =>
                            prev
                              ? { ...prev, showNoteInput: !prev.showNoteInput }
                              : null
                          );
                        }}
                        aria-label="نوشتن یادداشت"
                        title="افزودن یادداشت"
                        className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-colors ${
                          draftBookmark.showNoteInput || draftBookmark.note.trim()
                            ? 'bg-pink-100 text-[#9d174d]'
                            : 'bg-[#f3f4f6] text-[#374151] hover:bg-pink-50'
                        }`}
                      >
                        <NotebookPen className="h-4.5 w-4.5" aria-hidden="true" />
                      </button>

                      {/* دکمه تیک و ضربدر کوچک درهم‌رفته */}
                      <div className="inline-flex items-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleConfirmSaveBookmark();
                          }}
                          aria-label="ذخیره نشانک"
                          title="ثبت در نشانک‌های اصلح"
                          style={{ background: grad.lineGradient }}
                          className="relative z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white shadow-sm ring-2 ring-white hover:brightness-105 active:scale-95"
                        >
                          <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDraftBookmark(null);
                          }}
                          aria-label="انصراف"
                          title="لغو"
                          className="relative z-20 ms-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#fee2e2] text-[#b91c1c] shadow-sm ring-1 ring-black/10 hover:bg-[#fecaca] active:scale-95"
                        >
                          <X className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* صوت‌های ذخیره‌شده و خطوط آستانه همراه با متن روی بوم بی‌نهایت */}
            {voiceNotes.map((note) => {
              const showThreshold =
                !note.thresholdRemoved && (note.hasThreshold || settings.thresholdEnabled);
              const cachedThreshold =
                showThreshold && hasWordAnchor(note)
                  ? thresholdBounds[note.id]
                  : undefined;
              const fallbackAnchorY = noteAnchorsY[note.id] ?? note.fallbackY;
              const fallbackCenterY = fallbackAnchorY + note.bandShiftPx;
              const topY = cachedThreshold
                ? cachedThreshold.topY
                : fallbackCenterY + note.topOffsetPx;
              const bottomY = cachedThreshold
                ? cachedThreshold.bottomY
                : fallbackCenterY + note.bottomOffsetPx;
              const centerY = cachedThreshold
                ? (topY + bottomY) / 2
                : fallbackCenterY;
              const widgetY = note.anchorAtStart ? fallbackCenterY : centerY;
              const bandHeight = Math.max(12, bottomY - topY);
              const controlsVisible =
                settings.playbackVisibility === 'visible' ||
                expandedNoteId === note.id;
              const isPlaying = playingNoteId === note.id;
              const isUnlocked = !note.isLocked;

              return (
                <div key={note.id}>
                  {/* خطوط موازی آستانه و هاله */}
                  {showThreshold && (
                    <div
                      ref={(el) => {
                        thresholdBandElsRef.current[note.id] = el;
                      }}
                      data-aslah-control="true"
                      style={{
                        top: topY,
                        height: bandHeight,
                        width: `${thresholdWidthPx}px`,
                        left: '50%',
                        transform: 'translateX(-50%)',
                      }}
                      className={`absolute z-10 ${
                        isUnlocked
                          ? 'pointer-events-auto will-change-[top,height]'
                          : 'pointer-events-none'
                      }`}
                    >
                      {settings.thresholdHaloEnabled && (
                        <div
                          style={{ backgroundColor: hexToRgba(note.color, 0.14) }}
                          className="absolute inset-0"
                        />
                      )}

                      {/* خط بالا با ناحیه گرفتن بسیار بزرگ و دستگیره واضح (در ضخامت ۰ مخفی می‌شود) */}
                      {settings.thresholdThicknessPx > 0 && (
                        <div
                          style={{
                            height: settings.thresholdThicknessPx,
                            backgroundColor: note.color,
                          }}
                          className="absolute inset-x-0 top-0"
                        />
                      )}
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

                      {/* خط پایین با ناحیه گرفتن بسیار بزرگ و دستگیره واضح (در ضخامت ۰ مخفی می‌شود) */}
                      {settings.thresholdThicknessPx > 0 && (
                        <div
                          style={{
                            height: settings.thresholdThicknessPx,
                            backgroundColor: note.color,
                          }}
                          className="absolute inset-x-0 bottom-0"
                        />
                      )}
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
                          {/* بالا: فقط دکمه نقل‌مکان */}
                          <div className="absolute -top-14 left-1/2 z-30 flex -translate-x-1/2 items-center rounded-full bg-white/95 p-1 shadow-lg ring-1 ring-black/15">
                            <button
                              type="button"
                              onPointerDown={(e) => startThresholdDrag(e, note, 'band')}
                              aria-label="جابه‌جایی کل تراز"
                              title="برای جابه‌جایی کل تراز بکشید"
                              className="inline-flex h-9 w-9 touch-none cursor-grab items-center justify-center rounded-full bg-[#edf4f2] text-[#143934] active:cursor-grabbing"
                            >
                              <GripHorizontal className="h-5 w-5" aria-hidden="true" />
                            </button>
                          </div>

                          {/* پایین: تیک تایید و ضربدر کوچک انصراف درهم‌رفته */}
                          <div className="absolute -bottom-14 left-1/2 z-30 inline-flex -translate-x-1/2 items-center rounded-full bg-white/95 p-1 shadow-lg ring-1 ring-black/15">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                delete voiceEditSnapshotRef.current[note.id];
                                const detected = settings.textMagnetEnabled
                                  ? detectWordRangeInBand(
                                      topY,
                                      bottomY,
                                      paragraphRefs.current,
                                      paragraphs,
                                      articleRef.current,
                                      cameraRef.current.zoom,
                                      isCssRotated,
                                      paragraphWordRanges
                                    )
                                  : null;
                                onUpdateVoiceNote(note.id, {
                                  isLocked: true,
                                  hasThreshold: true,
                                  ...(settings.textMagnetEnabled
                                    ? detected
                                      ? {
                                          startParagraphIndex: detected.startParagraphIndex,
                                          startWordIndex: detected.startWordIndex,
                                          endParagraphIndex: detected.endParagraphIndex,
                                          endWordIndex: detected.endWordIndex,
                                        }
                                      : {}
                                    : {
                                        startParagraphIndex: undefined,
                                        startWordIndex: undefined,
                                        endParagraphIndex: undefined,
                                        endWordIndex: undefined,
                                      }),
                                });
                              }}
                              aria-label="تایید و قفل تراز"
                              title="تایید ترازبندی"
                              className="relative z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#15803d] text-white shadow-sm ring-2 ring-white hover:bg-[#166534] active:scale-95"
                            >
                              <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                delete voiceEditSnapshotRef.current[note.id];
                                onUpdateVoiceNote(note.id, {
                                  hasThreshold: false,
                                  thresholdRemoved: true,
                                  isLocked: true,
                                  startParagraphIndex: undefined,
                                  startWordIndex: undefined,
                                  endParagraphIndex: undefined,
                                  endWordIndex: undefined,
                                  topOffsetPx: -28,
                                  bottomOffsetPx: 28,
                                  bandShiftPx: 0,
                                });
                                showTempNotice('تراز حذف شد.');
                              }}
                              aria-label="حذف کامل تراز"
                              title="حذف تراز"
                              className="relative z-20 ms-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#fee2e2] text-[#b91c1c] shadow-sm ring-1 ring-black/10 hover:bg-[#fecaca] active:scale-95"
                            >
                              <X className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />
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
                      (settings.playbackVisibility === 'visible' ||
                        settings.playbackVisibility === 'drawer') &&
                      settings.playbackLayout === 'vertical';
                    const widgetStyle: React.CSSProperties = isFreePlaced
                      ? {
                          top: widgetY,
                          left: `calc(50% + ${note.freeWorldX}px)`,
                          transform: isVerticalVisible
                            ? `translate(-50%, -18px) scale(${settings.audioControlsScale})`
                            : `translate(-50%, -50%) scale(${settings.audioControlsScale})`,
                          transformOrigin: isVerticalVisible
                            ? 'center top'
                            : 'center center',
                        }
                      : {
                          top: widgetY,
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
                    ref={(el) => {
                      voiceWidgetElsRef.current[note.id] = el;
                    }}
                    data-aslah-control="true"
                    dir="ltr"
                    style={widgetStyle}
                    className={`absolute flex whitespace-nowrap ${
                      isUnlocked ? 'will-change-[top]' : ''
                    } ${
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
                                  const nextLocked = !note.isLocked;
                                  if (!nextLocked) {
                                    voiceEditSnapshotRef.current[note.id] = {
                                      topOffsetPx: note.topOffsetPx,
                                      bottomOffsetPx: note.bottomOffsetPx,
                                      bandShiftPx: note.bandShiftPx,
                                      startParagraphIndex: note.startParagraphIndex,
                                      startWordIndex: note.startWordIndex,
                                      endParagraphIndex: note.endParagraphIndex,
                                      endWordIndex: note.endWordIndex,
                                      hasThreshold: note.hasThreshold,
                                    };
                                  } else {
                                    delete voiceEditSnapshotRef.current[note.id];
                                  }
                                  const detected =
                                    nextLocked && settings.textMagnetEnabled
                                      ? detectWordRangeInBand(
                                          topY,
                                          bottomY,
                                          paragraphRefs.current,
                                          paragraphs,
                                          articleRef.current,
                                          cameraRef.current.zoom,
                                          isCssRotated,
                                          paragraphWordRanges
                                        )
                                      : null;
                                  onUpdateVoiceNote(note.id, {
                                    isLocked: nextLocked,
                                    hasThreshold: true,
                                    ...(nextLocked
                                      ? settings.textMagnetEnabled
                                        ? detected
                                          ? {
                                              startParagraphIndex: detected.startParagraphIndex,
                                              startWordIndex: detected.startWordIndex,
                                              endParagraphIndex: detected.endParagraphIndex,
                                              endWordIndex: detected.endWordIndex,
                                            }
                                          : {}
                                        : {
                                            startParagraphIndex: undefined,
                                            startWordIndex: undefined,
                                            endParagraphIndex: undefined,
                                            endWordIndex: undefined,
                                          }
                                      : {}),
                                  });
                                }}
                                aria-label={
                                  note.isLocked
                                    ? 'ویرایش ترازبندی'
                                    : 'تایید و قفل ترازبندی'
                                }
                                title={
                                  note.isLocked
                                    ? 'ویرایش تراز'
                                    : 'در حال ویرایش تراز'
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
                                <Pencil className="h-4 w-4" aria-hidden="true" />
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
                            : settings.playbackVisibility === 'drawer'
                              ? 'ضربه برای باز کردن منوی کشویی صوت'
                              : 'یادداشت صوتی'
                        }
                        style={{ backgroundColor: note.color }}
                        className="relative z-10 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white shadow-md ring-2 ring-white/90 transition-transform active:scale-95"
                      >
                        <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* حالت منوی کشویی صوت: با لمس باز می‌شود، بعد از ۳ ثانیه قفل، ۵ ثانیه حذف و ۲۰ ثانیه پخش بسته و محو می‌شوند */}
                    {settings.playbackVisibility === 'drawer' && (() => {
                      const activeStage =
                        voiceDrawerNoteId === note.id ? voiceDrawerStage : 'closed';
                      const drawerOpen = activeStage !== 'closed';
                      const showPlay = drawerOpen;
                      const showTrash =
                        activeStage === 'all' || activeStage === 'no-lock';
                      const showLock = showThreshold && activeStage === 'all';
                      const isVert = settings.playbackLayout === 'vertical';

                      return (
                        <div
                          aria-hidden={!drawerOpen}
                          className={`flex items-center overflow-hidden rounded-full bg-white/95 text-[#143934] shadow-lg ring-1 ring-black/15 transition-all duration-500 ease-in-out ${
                            isVert ? 'flex-col' : 'flex-row'
                          } ${
                            drawerOpen
                              ? isVert
                                ? 'max-h-[150px] px-1 py-1.5 opacity-100'
                                : 'max-w-[150px] px-1.5 py-1 opacity-100'
                              : isVert
                                ? 'pointer-events-none max-h-0 px-1 py-0 opacity-0 ring-0 shadow-none'
                                : 'pointer-events-none max-w-0 px-0 py-1 opacity-0 ring-0 shadow-none'
                          }`}
                        >
                          {/* پخش / توقف (پس از ۲۰ ثانیه بسته می‌شود) */}
                          <div
                            aria-hidden={!showPlay}
                            className={`flex shrink-0 items-center justify-center overflow-hidden transition-all duration-500 ease-in-out ${
                              showPlay
                                ? isVert
                                  ? 'max-h-9 opacity-100'
                                  : 'max-w-9 opacity-100'
                                : isVert
                                  ? 'pointer-events-none max-h-0 opacity-0'
                                  : 'pointer-events-none max-w-0 opacity-0'
                            }`}
                          >
                            <button
                              type="button"
                              tabIndex={showPlay ? 0 : -1}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleTogglePlay(note);
                              }}
                              aria-label={isPlaying ? 'توقف پخش' : 'پخش صوت'}
                              title={isPlaying ? 'توقف' : 'پخش'}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#163d38] text-white"
                            >
                              {isPlaying ? (
                                <Pause className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          {/* حذف فوری (پس از ۵ ثانیه داخل می‌رود و محو می‌شود) */}
                          <div
                            aria-hidden={!showTrash}
                            className={`flex shrink-0 items-center justify-center overflow-hidden transition-all duration-500 ease-in-out ${
                              showTrash
                                ? isVert
                                  ? 'mt-1.5 max-h-9 opacity-100'
                                  : 'ms-1.5 max-w-9 opacity-100'
                                : isVert
                                  ? 'pointer-events-none mt-0 max-h-0 opacity-0'
                                  : 'pointer-events-none ms-0 max-w-0 opacity-0'
                            }`}
                          >
                            <button
                              type="button"
                              tabIndex={showTrash ? 0 : -1}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInstantDelete(note.id);
                              }}
                              aria-label="حذف صوت"
                              title="حذف فوری"
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#b91c1c] hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          {/* قفل / باز کردن قفل تراز (پس از ۳ ثانیه داخل می‌رود و محو می‌شود) */}
                          {showThreshold && (
                            <div
                              aria-hidden={!showLock}
                              className={`flex shrink-0 items-center justify-center overflow-hidden transition-all duration-500 ease-in-out ${
                                showLock
                                  ? isVert
                                    ? 'mt-1.5 max-h-9 opacity-100'
                                    : 'ms-1.5 max-w-9 opacity-100'
                                  : isVert
                                    ? 'pointer-events-none mt-0 max-h-0 opacity-0'
                                    : 'pointer-events-none ms-0 max-w-0 opacity-0'
                              }`}
                            >
                              <button
                                type="button"
                                tabIndex={showLock ? 0 : -1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const nextLocked = !note.isLocked;
                                  if (!nextLocked) {
                                    voiceEditSnapshotRef.current[note.id] = {
                                      topOffsetPx: note.topOffsetPx,
                                      bottomOffsetPx: note.bottomOffsetPx,
                                      bandShiftPx: note.bandShiftPx,
                                      startParagraphIndex: note.startParagraphIndex,
                                      startWordIndex: note.startWordIndex,
                                      endParagraphIndex: note.endParagraphIndex,
                                      endWordIndex: note.endWordIndex,
                                      hasThreshold: note.hasThreshold,
                                    };
                                  } else {
                                    delete voiceEditSnapshotRef.current[note.id];
                                  }
                                  const detected =
                                    nextLocked && settings.textMagnetEnabled
                                      ? detectWordRangeInBand(
                                          topY,
                                          bottomY,
                                          paragraphRefs.current,
                                          paragraphs,
                                          articleRef.current,
                                          cameraRef.current.zoom,
                                          isCssRotated,
                                          paragraphWordRanges
                                        )
                                      : null;
                                  onUpdateVoiceNote(note.id, {
                                    isLocked: nextLocked,
                                    hasThreshold: true,
                                    ...(nextLocked
                                      ? settings.textMagnetEnabled
                                        ? detected
                                          ? {
                                              startParagraphIndex:
                                                detected.startParagraphIndex,
                                              startWordIndex: detected.startWordIndex,
                                              endParagraphIndex:
                                                detected.endParagraphIndex,
                                              endWordIndex: detected.endWordIndex,
                                            }
                                          : {}
                                        : {
                                            startParagraphIndex: undefined,
                                            startWordIndex: undefined,
                                            endParagraphIndex: undefined,
                                            endWordIndex: undefined,
                                          }
                                      : {}),
                                  });
                                }}
                                aria-label={
                                  note.isLocked
                                    ? 'ویرایش ترازبندی'
                                    : 'تایید و قفل ترازبندی'
                                }
                                title={
                                  note.isLocked
                                    ? 'ویرایش تراز'
                                    : 'در حال ویرایش تراز'
                                }
                                className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full ${
                                  note.isLocked
                                    ? 'bg-[#eef3f2] text-[#35625b]'
                                    : 'bg-[#fef3c7] text-[#b45309]'
                                }`}
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()}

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
                              const nextLocked = !note.isLocked;
                              if (!nextLocked) {
                                voiceEditSnapshotRef.current[note.id] = {
                                  topOffsetPx: note.topOffsetPx,
                                  bottomOffsetPx: note.bottomOffsetPx,
                                  bandShiftPx: note.bandShiftPx,
                                  startParagraphIndex: note.startParagraphIndex,
                                  startWordIndex: note.startWordIndex,
                                  endParagraphIndex: note.endParagraphIndex,
                                  endWordIndex: note.endWordIndex,
                                  hasThreshold: note.hasThreshold,
                                };
                              } else {
                                delete voiceEditSnapshotRef.current[note.id];
                              }
                              const detected =
                                nextLocked && settings.textMagnetEnabled
                                  ? detectWordRangeInBand(
                                      topY,
                                      bottomY,
                                      paragraphRefs.current,
                                      paragraphs,
                                      articleRef.current,
                                      cameraRef.current.zoom,
                                      isCssRotated,
                                      paragraphWordRanges
                                    )
                                  : null;
                              onUpdateVoiceNote(note.id, {
                                isLocked: nextLocked,
                                hasThreshold: true,
                                ...(nextLocked
                                  ? settings.textMagnetEnabled
                                    ? detected
                                      ? {
                                          startParagraphIndex: detected.startParagraphIndex,
                                          startWordIndex: detected.startWordIndex,
                                          endParagraphIndex: detected.endParagraphIndex,
                                          endWordIndex: detected.endWordIndex,
                                        }
                                      : {}
                                    : {
                                        startParagraphIndex: undefined,
                                        startWordIndex: undefined,
                                        endParagraphIndex: undefined,
                                        endWordIndex: undefined,
                                      }
                                  : {}),
                              });
                            }}
                            aria-label={
                              note.isLocked
                                ? 'ویرایش ترازبندی'
                                : 'تایید و قفل ترازبندی'
                            }
                            title={
                              note.isLocked
                                ? 'ویرایش تراز'
                                : 'در حال ویرایش تراز'
                            }
                            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full ${
                              note.isLocked
                                ? 'bg-[#eef3f2] text-[#35625b]'
                                : 'bg-[#fef3c7] text-[#b45309]'
                            }`}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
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

            {/* پاراگراف‌های کتاب (به‌صورت memoized تا هنگام تغییر رنگ/صوت/منوها بازرندر نشوند) */}
            <BookParagraphList
              paragraphs={paragraphs}
              paragraphGapEm={settings.paragraphGapEm}
              paragraphRefs={paragraphRefs}
            />
          </article>
        </div>
      </div>

      {/* منوی تنظیمات اختصاصی اصلح (دوبار ضربه با دو انگشت روی صفحه) */}
      {showSettings && (
        <AslahSettingsModal
          settings={settings}
          orientation={orientation}
          landscapeSide={landscapeSide}
          isLandscape={isLandscape}
          isCssRotated={isCssRotated}
          hasBookmarks={bookmarks.length > 0}
          onApplyBookmarkStyleToAll={(gradientId) => {
            for (const bm of bookmarks) {
              if (bm.gradientId !== gradientId) {
                onUpdateBookmark({ ...bm, gradientId });
              }
            }
            showTempNotice('رنگ همه یادداشت‌ها به‌روزرسانی شد.');
          }}
          getHorizontalCamera={() => {
            const vp = viewportRef.current;
            const viewW = vp ? vp.clientWidth : baseViewportW;
            const cam = cameraRef.current;
            return {
              panXOffset: cam.panX - viewW / 2,
              zoom: cam.zoom,
            };
          }}
          onApplyHorizontalCamera={({ panXOffset, zoom }) => {
            const vp = viewportRef.current;
            const viewW = vp ? vp.clientWidth : baseViewportW;
            const viewH = vp ? vp.clientHeight : 760;
            const cam = cameraRef.current;
            const nextZoom =
              typeof zoom === 'number' && Number.isFinite(zoom)
                ? clampZoom(zoom)
                : cam.zoom;
            const nextPanX =
              typeof panXOffset === 'number' && Number.isFinite(panXOffset)
                ? viewW / 2 + panXOffset
                : cam.panX;
            // نگه داشتن دقیق همان سطر عمودی که کاربر در حال خواندن آن است
            const focusWorldY =
              (viewH * 0.44 - cam.panY) / Math.max(MIN_ZOOM, cam.zoom);
            const nextPanY = viewH * 0.44 - focusWorldY * nextZoom;
            commitCamera({
              panX: nextPanX,
              panY: nextPanY,
              zoom: nextZoom,
            });
          }}
          onOrientationChange={onOrientationChange}
          onRotateIconTap={onRotateIconTap}
          onChange={onSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
