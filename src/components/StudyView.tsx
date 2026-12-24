import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import {
  ARROW_MISSING_TEXT,
  DEFAULT_ARROW_META,
  TopicItem,
  stripDiacritics,
  toPersianDigits,
} from '../data/topics';
import {
  CalloutSpec,
  Rect,
  SolvedCallout,
  solveCalloutLayout,
} from '../utils/calloutSolver';
import {
  StudySettings,
  clampPinchScale,
  isDarkHexColor,
} from '../types/studySettings';
import { useRotatedScroll } from '../hooks/useRotatedScroll';

interface StudyViewProps {
  topic: TopicItem;
  initialSentenceIndex?: number;
  orientation?: 'portrait' | 'landscape';
  isCssRotated?: boolean;
  settings: StudySettings;
  onPinchScaleChange?: (scale: number) => void;
  isBookmarked: (topicId: string, sentenceIndex: number) => boolean;
  onToggleBookmark: (topicId: string, sentenceIndex: number) => void;
  onProgressChange: (topicId: string, sentenceIndex: number) => void;
  onBack: () => void;
}

function getLocalRect(el: HTMLElement, ancestor: HTMLElement): Rect {
  let left = 0;
  let top = 0;
  let node: HTMLElement | null = el;
  while (node && node !== ancestor) {
    left += node.offsetLeft;
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return {
    left,
    top,
    right: left + el.offsetWidth,
    bottom: top + el.offsetHeight,
  };
}

export function StudyView({
  topic,
  initialSentenceIndex = 0,
  orientation = 'portrait',
  isCssRotated = false,
  settings,
  onPinchScaleChange,
  isBookmarked,
  onToggleBookmark,
  onProgressChange,
  onBack,
}: StudyViewProps) {
  const {
    allowSimultaneous,
    meaningScrollable,
    revealMode,
    navPosition,
    navSideLayout,
    bottomTextSizeMode,
    bottomPinchScale,
    colors,
  } = settings;
  const isDarkBg = isDarkHexColor(colors.studyBg);

  const sentences = topic.sentences;
  const total = sentences.length;
  const safeInitial =
    total > 0 ? Math.min(Math.max(0, initialSentenceIndex), total - 1) : 0;

  const [sentenceIndex, setSentenceIndex] = useState(safeInitial);
  const [selectedWordIdx, setSelectedWordIdx] = useState<number | null>(null);
  const [showMeaning, setShowMeaning] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [touchStage, setTouchStage] = useState<'none' | 'meaning' | 'note'>('none');
  const [callouts, setCallouts] = useState<SolvedCallout[]>([]);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [animSeed, setAnimSeed] = useState(0);
  const [pinchBadgePercent, setPinchBadgePercent] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const navRowRef = useRef<HTMLDivElement | null>(null);
  const revealButtonsRef = useRef<HTMLDivElement | null>(null);
  const revealOuterRef = useRef<HTMLDivElement | null>(null);
  const revealInnerRef = useRef<HTMLDivElement | null>(null);
  const meaningTextRef = useRef<HTMLParagraphElement | null>(null);
  const noteTextRef = useRef<HTMLParagraphElement | null>(null);
  const livePinchScaleRef = useRef<number>(bottomPinchScale);
  const pinchingRef = useRef(false);
  const suppressTapRef = useRef(false);
  const badgeTimerRef = useRef<number | null>(null);
  const wheelCommitTimerRef = useRef<number | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const measureRefs = useRef<Record<'green' | 'blue' | 'red', HTMLDivElement | null>>({
    green: null,
    blue: null,
    red: null,
  });

  const resetReveal = useCallback(() => {
    setShowMeaning(false);
    setShowNote(false);
    setTouchStage('none');
    if (revealOuterRef.current) {
      revealOuterRef.current.scrollTop = 0;
    }
  }, []);

  useEffect(() => {
    setSentenceIndex(safeInitial);
    setSelectedWordIdx(null);
    resetReveal();
    setCallouts([]);
  }, [topic.id, safeInitial, resetReveal]);

  useEffect(() => {
    // اگر همزمانی غیرفعال شد و هر دو باز بودند، فقط معنا بماند
    if (!allowSimultaneous && showMeaning && showNote) {
      setShowNote(false);
    }
  }, [allowSimultaneous, showMeaning, showNote]);

  useEffect(() => {
    if (total > 0) {
      onProgressChange(topic.id, sentenceIndex);
    }
  }, [onProgressChange, sentenceIndex, topic.id, total]);

  const currentSentence = total > 0 ? sentences[sentenceIndex] : null;
  const hasNote = Boolean(currentSentence?.note?.trim());
  const bookmarked = currentSentence
    ? isBookmarked(topic.id, sentenceIndex)
    : false;

  const activeWord =
    currentSentence && selectedWordIdx !== null
      ? currentSentence.words[selectedWordIdx] ?? null
      : null;

  const goFirst = useCallback(() => {
    if (sentenceIndex <= 0) return;
    setSentenceIndex(0);
    setSelectedWordIdx(null);
    resetReveal();
    setCallouts([]);
  }, [sentenceIndex, resetReveal]);

  const goPrev = useCallback(() => {
    if (sentenceIndex <= 0) return;
    setSentenceIndex((prev) => prev - 1);
    setSelectedWordIdx(null);
    resetReveal();
    setCallouts([]);
  }, [sentenceIndex, resetReveal]);

  const goNext = useCallback(() => {
    if (sentenceIndex >= total - 1) return;
    setSentenceIndex((prev) => prev + 1);
    setSelectedWordIdx(null);
    resetReveal();
    setCallouts([]);
  }, [sentenceIndex, total, resetReveal]);

  const goLast = useCallback(() => {
    if (sentenceIndex >= total - 1) return;
    setSentenceIndex(total - 1);
    setSelectedWordIdx(null);
    resetReveal();
    setCallouts([]);
  }, [sentenceIndex, total, resetReveal]);

  const handleToggleMeaning = () => {
    setShowMeaning((open) => {
      const next = !open;
      if (next && !allowSimultaneous) {
        setShowNote(false);
      }
      return next;
    });
  };

  const handleToggleNote = () => {
    if (!hasNote) return;
    setShowNote((open) => {
      const next = !open;
      if (next && !allowSimultaneous) {
        setShowMeaning(false);
      }
      return next;
    });
  };

  // در حالت لمسی: لمس اول -> معنا | لمس دوم -> نکته | لمس بعدی -> دوباره معنا
  const handleTouchAreaTap = () => {
    if (suppressTapRef.current || pinchingRef.current) return;
    setTouchStage((stage) => {
      if (stage === 'none') return 'meaning';
      if (stage === 'meaning') return hasNote ? 'note' : 'none';
      return 'meaning';
    });
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedWordIdx !== null) {
          setSelectedWordIdx(null);
          setCallouts([]);
        } else {
          onBack();
        }
      } else if (event.key === 'ArrowRight') {
        goPrev();
      } else if (event.key === 'ArrowLeft') {
        goNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, onBack, selectedWordIdx]);

  /**
   * تنظیم خودکار اندازه فونت جمله با حاشیه امن بیشتر
   * تا حتی پس از آشکار شدن حرکات (اعراب)، گوشه‌های کلمه هرگز بریده نشوند.
   */
  const fitSentenceToSingleLine = useCallback(() => {
    const stageEl = stageRef.current;
    const rowEl = rowRef.current;
    if (!stageEl || !rowEl) return;

    const maxWidth = Math.max(180, stageEl.clientWidth - 32);
    const heightCap =
      stageEl.clientHeight < 155
        ? 26
        : stageEl.clientHeight < 210
          ? 34
          : 60;
    const baseMaxFont =
      stageEl.clientWidth >= 900 ? 60 : stageEl.clientWidth >= 600 ? 48 : 36;
    const maxFont = Math.min(baseMaxFont, heightCap);
    const minFont = 15;

    let lo = minFont;
    let hi = maxFont;
    let best = minFont;

    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      rowEl.style.fontSize = `${mid}px`;
      if (rowEl.scrollWidth <= maxWidth) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    rowEl.style.fontSize = `${best}px`;
  }, []);

  /**
   * محاسبه واقعی اندازه‌ها در DOM، اجرای سیستم احراز برخورد،
   * و انتخاب عادلانه‌ترین و پاک‌ترین فضا با ترتیب آبی ← سبز ← قرمز.
   */
  const computeArrows = useCallback(() => {
    if (
      selectedWordIdx === null ||
      !currentSentence ||
      !activeWord ||
      !stageRef.current ||
      !rowRef.current ||
      !wordRefs.current[selectedWordIdx]
    ) {
      setCallouts([]);
      return;
    }

    const stageEl = stageRef.current;
    const wordEl = wordRefs.current[selectedWordIdx]!;
    const rowEl = rowRef.current;

    const W = stageEl.clientWidth;
    const H = stageEl.clientHeight;
    setStageSize({ width: W, height: H });

    if (W < 100 || H < 50) {
      setCallouts([]);
      return;
    }

    const wordRect = getLocalRect(wordEl, stageEl);
    const rawRowRect = getLocalRect(rowEl, stageEl);

    const sentenceRect: Rect = {
      left: rawRowRect.left,
      top: Math.min(rawRowRect.top, wordRect.top),
      right: rawRowRect.right,
      bottom: Math.max(rawRowRect.bottom, wordRect.bottom),
    };

    const arrowB = activeWord.arrows?.b;
    const arrowR = activeWord.arrows?.r;
    const arrowG = activeWord.arrows?.g;

    const specs: Record<CalloutSpec['key'], CalloutSpec> = {
      blue: {
        key: 'blue',
        color: DEFAULT_ARROW_META.b.color,
        textColor: DEFAULT_ARROW_META.b.textColor,
        subColor: DEFAULT_ARROW_META.b.subColor,
        primaryText: arrowB?.label || DEFAULT_ARROW_META.b.label,
        secondaryText: arrowB?.value || ARROW_MISSING_TEXT,
        delayMs: 0,
      },
      green: {
        key: 'green',
        color: DEFAULT_ARROW_META.g.color,
        textColor: DEFAULT_ARROW_META.g.textColor,
        subColor: DEFAULT_ARROW_META.g.subColor,
        primaryText: arrowG?.label || DEFAULT_ARROW_META.g.label,
        secondaryText: arrowG?.value || ARROW_MISSING_TEXT,
        delayMs: 110,
      },
      red: {
        key: 'red',
        color: DEFAULT_ARROW_META.r.color,
        textColor: DEFAULT_ARROW_META.r.textColor,
        subColor: DEFAULT_ARROW_META.r.subColor,
        primaryText: arrowR?.label || DEFAULT_ARROW_META.r.label,
        secondaryText: arrowR?.value || ARROW_MISSING_TEXT,
        delayMs: 220,
      },
    };

    const measure = (
      key: CalloutSpec['key'],
      maxWidth: number,
      compact: boolean,
      tight = false
    ) => {
      const el = measureRefs.current[key];
      if (!el) {
        return {
          width: Math.min(maxWidth, 180),
          height: specs[key].secondaryText ? (tight ? 28 : 40) : 22,
        };
      }
      el.style.maxWidth = `${Math.max(52, Math.floor(maxWidth))}px`;
      const primaryEl = el.querySelector<HTMLSpanElement>('[data-role="primary"]');
      const subEl = el.querySelector<HTMLSpanElement>('[data-role="sub"]');
      if (primaryEl) {
        primaryEl.style.fontSize = tight
          ? '11.5px'
          : compact
            ? '13.5px'
            : W < 640
              ? '15.5px'
              : '18px';
        primaryEl.style.lineHeight = tight ? '1.2' : compact ? '1.28' : '1.38';
      }
      if (subEl) {
        subEl.style.fontSize = tight
          ? '10.5px'
          : compact
            ? '12px'
            : W < 640
              ? '13.5px'
              : '15.5px';
        subEl.style.lineHeight = tight ? '1.16' : compact ? '1.24' : '1.32';
      }
      return {
        width: Math.ceil(el.offsetWidth) + 2,
        height: Math.ceil(el.offsetHeight) + 2,
      };
    };

    const result = solveCalloutLayout({
      stageWidth: W,
      stageHeight: H,
      wordRect,
      sentenceRect,
      specs,
      measure,
    });

    setCallouts(result.items);
  }, [activeWord, currentSentence, selectedWordIdx]);

  const displayMeaning =
    revealMode === 'touch' ? touchStage === 'meaning' : showMeaning;
  const displayNote =
    hasNote && (revealMode === 'touch' ? touchStage === 'note' : showNote);
  const compactReveal = revealMode === 'buttons' && allowSimultaneous;

  useEffect(() => {
    livePinchScaleRef.current = bottomPinchScale;
  }, [bottomPinchScale]);

  useRotatedScroll(
    revealOuterRef,
    isCssRotated && (displayMeaning || displayNote),
    `${sentenceIndex}-${displayMeaning}-${displayNote}-${bottomTextSizeMode}-${revealMode}`
  );

  const showTransientPinchBadge = useCallback((scale: number) => {
    setPinchBadgePercent(Math.round(scale * 100));
    if (badgeTimerRef.current !== null) {
      window.clearTimeout(badgeTimerRef.current);
    }
    badgeTimerRef.current = window.setTimeout(() => {
      setPinchBadgePercent(null);
      badgeTimerRef.current = null;
    }, 650);
  }, []);

  useEffect(() => {
    return () => {
      if (badgeTimerRef.current !== null) {
        window.clearTimeout(badgeTimerRef.current);
      }
      if (wheelCommitTimerRef.current !== null) {
        window.clearTimeout(wheelCommitTimerRef.current);
      }
    };
  }, []);

  /**
   * اعمال اندازه فونت در حالت پینچ (زوم دو انگشتی) با حداکثر سرعت ۶۰ فریم بر ثانیه
   */
  const applyPinchLayout = useCallback(
    (scale: number) => {
      const outerEl = revealOuterRef.current;
      const innerEl = revealInnerRef.current;
      const rootEl = rootRef.current;
      if (!outerEl || !innerEl || !rootEl) return;

      const meaningEl = displayMeaning ? meaningTextRef.current : null;
      const noteEl = displayNote ? noteTextRef.current : null;
      if (!meaningEl && !noteEl) {
        outerEl.style.maxHeight = '';
        outerEl.style.overflowY = '';
        outerEl.style.justifyContent = '';
        return;
      }

      const rootH = rootEl.clientHeight;
      const rootW = rootEl.clientWidth;
      const headerH = headerRef.current?.offsetHeight ?? 48;
      const otherFooterH =
        navPosition === 'center'
          ? (navRowRef.current?.offsetHeight ?? 40) + 18
          : (revealMode === 'buttons'
              ? (revealButtonsRef.current?.offsetHeight ?? 40) + 6
              : 0) + 16;
      const usableH = Math.max(100, rootH - headerH - otherFooterH);
      const isLandscape =
        orientation === 'landscape' || (rootW > rootH && rootH < 520);
      const minSentenceReserve =
        selectedWordIdx !== null
          ? isLandscape
            ? 108
            : 160
          : isLandscape
            ? 56
            : 76;
      const maxH = Math.max(56, usableH - minSentenceReserve);

      const lineHeightFor = (px: number) =>
        px >= 36 ? '1.26' : px >= 22 ? '1.36' : px >= 14 ? '1.4' : '1.3';

      if (meaningEl && noteEl) {
        const mPx = Math.min(92, Math.max(7, Math.round(16 * scale)));
        const nPx = Math.min(74, Math.max(7, Math.round(13 * scale)));
        meaningEl.style.fontSize = `${mPx}px`;
        meaningEl.style.lineHeight = lineHeightFor(mPx);
        noteEl.style.fontSize = `${nPx}px`;
        noteEl.style.lineHeight = lineHeightFor(nPx);
      } else if (meaningEl) {
        const mPx = Math.min(110, Math.max(8, Math.round(22 * scale)));
        meaningEl.style.fontSize = `${mPx}px`;
        meaningEl.style.lineHeight = lineHeightFor(mPx);
      } else if (noteEl) {
        const nPx = Math.min(110, Math.max(8, Math.round(22 * scale)));
        noteEl.style.fontSize = `${nPx}px`;
        noteEl.style.lineHeight = lineHeightFor(nPx);
      }

      outerEl.style.maxHeight = `${maxH}px`;
      const needsScroll = innerEl.scrollHeight > Math.max(24, maxH - 4);
      outerEl.style.overflowY = needsScroll ? 'auto' : 'visible';
      outerEl.style.justifyContent = needsScroll ? 'flex-start' : 'center';
      if (!needsScroll) {
        outerEl.scrollTop = 0;
      }
    },
    [displayMeaning, displayNote, navPosition, orientation, revealMode, selectedWordIdx]
  );

  /**
   * محاسبه اندازه فونت متن پایین بر اساس حالت انتخاب‌شده در تنظیمات:
   * - auto-max: بزرگ‌ترین اندازه ممکن بدون از دست رفتن متن
   * - compact: اندازه ثابت و جمع‌وجور قبلی
   * - pinch: اندازه دلخواه کاربر با زوم دو انگشتی (پینچ این و پینچ آوت)
   */
  const fitBottomText = useCallback(() => {
    const outerEl = revealOuterRef.current;
    const innerEl = revealInnerRef.current;
    const rootEl = rootRef.current;
    if (!outerEl || !innerEl || !rootEl) return;

    const meaningEl = displayMeaning ? meaningTextRef.current : null;
    const noteEl = displayNote ? noteTextRef.current : null;

    if (!meaningEl && !noteEl) {
      outerEl.style.maxHeight = '';
      outerEl.style.overflowY = '';
      outerEl.style.justifyContent = '';
      outerEl.scrollTop = 0;
      return;
    }

    // حالت جمع‌وجور قبلی: تمام استایل‌های خطی پاک شوند تا کلاس‌های قبلی اعمال شوند
    if (bottomTextSizeMode === 'compact') {
      if (meaningEl) {
        meaningEl.style.fontSize = '';
        meaningEl.style.lineHeight = '';
      }
      if (noteEl) {
        noteEl.style.fontSize = '';
        noteEl.style.lineHeight = '';
      }
      outerEl.style.maxHeight = '';
      outerEl.style.overflowY = '';
      const compactCap =
        orientation === 'landscape' ? 108 : Math.round(rootEl.clientHeight * 0.28);
      const compactOverflow = meaningScrollable && innerEl.scrollHeight > compactCap - 4;
      outerEl.style.justifyContent = compactOverflow ? 'flex-start' : 'center';
      return;
    }

    // حالت پینچ (بزرگ‌نمایی دو انگشتی)
    if (bottomTextSizeMode === 'pinch') {
      applyPinchLayout(livePinchScaleRef.current);
      return;
    }

    // حالت auto-max: بزرگ‌ترین اندازه ممکن
    const rootH = rootEl.clientHeight;
    const rootW = rootEl.clientWidth;
    if (rootH < 80 || rootW < 80) return;

    const headerH = headerRef.current?.offsetHeight ?? 48;
    const otherFooterH =
      navPosition === 'center'
        ? (navRowRef.current?.offsetHeight ?? 40) + 18
        : (revealMode === 'buttons'
            ? (revealButtonsRef.current?.offsetHeight ?? 40) + 6
            : 0) + 16;

    const usableH = Math.max(100, rootH - headerH - otherFooterH);
    const isLandscape =
      orientation === 'landscape' || (rootW > rootH && rootH < 520);
    const hasArrows = selectedWordIdx !== null;

    const idealH = Math.max(
      44,
      Math.round(
        usableH *
          (hasArrows
            ? isLandscape
              ? 0.36
              : 0.34
            : isLandscape
              ? 0.44
              : 0.42)
      )
    );
    const minSentenceReserve = hasArrows
      ? isLandscape
        ? 124
        : 185
      : isLandscape
        ? 64
        : 88;
    const hardMaxH = Math.min(
      Math.max(idealH, usableH - minSentenceReserve),
      Math.max(idealH, usableH - 56)
    );

    const bothVisible = Boolean(meaningEl && noteEl);
    const hardCeiling = isLandscape ? 46 : rootW >= 768 ? 56 : 44;
    const maxFont = bothVisible ? Math.round(hardCeiling * 0.82) : hardCeiling;
    const comfortableMin = meaningScrollable ? (isLandscape ? 14 : 15) : 10;
    const preferredThreshold = isLandscape ? 17 : 19;

    // باز کردن موقت محدودیت‌ها برای اندازه‌گیری واقعی ارتفاع و عرض
    outerEl.style.maxHeight = 'none';
    outerEl.style.overflowY = 'visible';
    outerEl.style.justifyContent = 'center';

    const availWidth = Math.max(
      60,
      innerEl.clientWidth || outerEl.clientWidth - 8
    );

    const applySize = (size: number) => {
      const mainLh =
        size >= 26
          ? '1.38'
          : size >= 18
            ? '1.42'
            : size >= 13
              ? '1.36'
              : '1.28';
      if (meaningEl && noteEl) {
        meaningEl.style.fontSize = `${size}px`;
        meaningEl.style.lineHeight = mainLh;
        const noteSize = Math.max(10, Math.round(size * 0.8));
        noteEl.style.fontSize = `${noteSize}px`;
        noteEl.style.lineHeight = noteSize >= 18 ? '1.38' : '1.3';
      } else if (meaningEl) {
        meaningEl.style.fontSize = `${size}px`;
        meaningEl.style.lineHeight = mainLh;
      } else if (noteEl) {
        noteEl.style.fontSize = `${size}px`;
        noteEl.style.lineHeight = mainLh;
      }
    };

    const fitsIn = (limitH: number) =>
      innerEl.scrollHeight <= Math.max(20, limitH - 6) &&
      innerEl.scrollWidth <= availWidth + 1;

    const searchMaxFit = (loInit: number, hiInit: number, limitH: number) => {
      let lo = loInit;
      let hi = Math.max(loInit, hiInit);
      let best: number | null = null;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        applySize(mid);
        if (fitsIn(limitH)) {
          best = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      return best;
    };

    const finalize = (size: number, maxH: number, scrollable: boolean) => {
      applySize(size);
      outerEl.style.maxHeight = `${maxH}px`;
      outerEl.style.overflowY = scrollable ? 'auto' : 'visible';
      outerEl.style.justifyContent = scrollable ? 'flex-start' : 'center';
      if (!scrollable) {
        outerEl.scrollTop = 0;
      }
    };

    // مرحله اول: جا دادن با بزرگ‌ترین فونت در ارتفاع ایده‌آل (برای حفظ تعادل و فضای فلش‌ها)
    const idealFit = searchMaxFit(comfortableMin, maxFont, idealH);
    if (idealFit !== null && idealFit >= preferredThreshold) {
      finalize(idealFit, idealH, false);
      return;
    }

    // مرحله دوم: اگر متن طولانی‌تر بود، از حداکثر ارتفاع مجاز استفاده کن تا متن بزرگ بماند
    const expandedFit = searchMaxFit(comfortableMin, maxFont, hardMaxH);
    if (expandedFit !== null) {
      finalize(expandedFit, hardMaxH, false);
      return;
    }

    // مرحله سوم: متن بسیار بلند — یا اسکرول خوانا (وقتی فعال است) یا کوچک‌سازی تا نمایش کامل
    if (meaningScrollable) {
      finalize(comfortableMin, hardMaxH, true);
      return;
    }

    const emergencyMaxH = Math.max(hardMaxH, usableH - 48);
    const emergencyFit = searchMaxFit(8, comfortableMin, emergencyMaxH);
    if (emergencyFit !== null) {
      finalize(emergencyFit, emergencyMaxH, false);
    } else {
      finalize(8, emergencyMaxH, true);
    }
  }, [
    applyPinchLayout,
    bottomTextSizeMode,
    displayMeaning,
    displayNote,
    meaningScrollable,
    navPosition,
    orientation,
    revealMode,
    selectedWordIdx,
  ]);

  const recalcAll = useCallback(() => {
    fitSentenceToSingleLine();
    computeArrows();
  }, [computeArrows, fitSentenceToSingleLine]);

  // شنونده زوم دو انگشتی (پینچ این و پینچ آوت) + زوم ترکپد روی کل نوار پایین در حالت pinch
  useEffect(() => {
    const footerEl = footerRef.current;
    if (!footerEl || bottomTextSizeMode !== 'pinch') return;
    if (!displayMeaning && !displayNote) return;

    let startDist = 0;
    let startScale = livePinchScaleRef.current;

    const getDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dist = getDistance(e.touches[0], e.touches[1]);
        if (dist > 8) {
          startDist = dist;
          startScale = livePinchScaleRef.current;
          pinchingRef.current = true;
          suppressTapRef.current = true;
          showTransientPinchBadge(startScale);
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinchingRef.current || e.touches.length !== 2 || startDist <= 8) return;
      if (e.cancelable) {
        e.preventDefault();
      }
      const dist = getDistance(e.touches[0], e.touches[1]);
      const nextScale = clampPinchScale(startScale * (dist / startDist));
      livePinchScaleRef.current = nextScale;
      applyPinchLayout(nextScale);
      showTransientPinchBadge(nextScale);
    };

    const finishPinch = (e: TouchEvent) => {
      if (!pinchingRef.current) return;
      if (e.touches.length < 2) {
        pinchingRef.current = false;
        onPinchScaleChange?.(livePinchScaleRef.current);
        recalcAll();
        window.setTimeout(() => {
          suppressTapRef.current = false;
        }, 220);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.004);
      const nextScale = clampPinchScale(livePinchScaleRef.current * factor);
      livePinchScaleRef.current = nextScale;
      applyPinchLayout(nextScale);
      showTransientPinchBadge(nextScale);
      if (wheelCommitTimerRef.current !== null) {
        window.clearTimeout(wheelCommitTimerRef.current);
      }
      wheelCommitTimerRef.current = window.setTimeout(() => {
        onPinchScaleChange?.(livePinchScaleRef.current);
        recalcAll();
        wheelCommitTimerRef.current = null;
      }, 140);
    };

    footerEl.addEventListener('touchstart', onTouchStart, { passive: true });
    footerEl.addEventListener('touchmove', onTouchMove, { passive: false });
    footerEl.addEventListener('touchend', finishPinch, { passive: true });
    footerEl.addEventListener('touchcancel', finishPinch, { passive: true });
    footerEl.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      footerEl.removeEventListener('touchstart', onTouchStart);
      footerEl.removeEventListener('touchmove', onTouchMove);
      footerEl.removeEventListener('touchend', finishPinch);
      footerEl.removeEventListener('touchcancel', finishPinch);
      footerEl.removeEventListener('wheel', onWheel);
    };
  }, [
    applyPinchLayout,
    bottomTextSizeMode,
    displayMeaning,
    displayNote,
    onPinchScaleChange,
    recalcAll,
    showTransientPinchBadge,
  ]);

  useLayoutEffect(() => {
    fitBottomText();
    recalcAll();
  }, [
    fitBottomText,
    recalcAll,
    sentenceIndex,
    selectedWordIdx,
    showMeaning,
    showNote,
    touchStage,
    revealMode,
    navPosition,
    navSideLayout,
    meaningScrollable,
    allowSimultaneous,
    bottomTextSizeMode,
    bottomPinchScale,
    animSeed,
    orientation,
    currentSentence?.meaning,
    currentSentence?.note,
  ]);

  useEffect(() => {
    const stageEl = stageRef.current;
    const rootEl = rootRef.current;
    if (!stageEl || !rootEl) return;

    const stageRo = new ResizeObserver(() => {
      recalcAll();
    });
    stageRo.observe(stageEl);

    const rootRo = new ResizeObserver(() => {
      fitBottomText();
      recalcAll();
    });
    rootRo.observe(rootEl);

    const handleViewportChange = () => {
      fitBottomText();
      recalcAll();
    };

    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        fitBottomText();
        recalcAll();
      });
    }
    return () => {
      stageRo.disconnect();
      rootRo.disconnect();
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, [fitBottomText, recalcAll]);

  const handleWordClick = (idx: number) => {
    if (selectedWordIdx === idx) {
      setSelectedWordIdx(null);
      setCallouts([]);
    } else {
      setSelectedWordIdx(idx);
      setAnimSeed((s) => s + 1);
    }
  };

  const surfaceBorderClass = isDarkBg ? 'border-white/15' : 'border-[#dbe4f5]';
  const navBtnClass = isDarkBg
    ? 'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-not-allowed disabled:opacity-35'
    : 'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#16388f] transition-colors duration-150 hover:bg-[#eef3fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] disabled:cursor-not-allowed disabled:opacity-35';
  const headerIconBtnClass = isDarkBg
    ? 'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60'
    : 'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#4560a3] transition-colors duration-150 hover:bg-[#f2f6fd] hover:text-[#16388f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]';

  const compactScrollClass =
    bottomTextSizeMode === 'compact'
      ? meaningScrollable
        ? orientation === 'landscape'
          ? 'max-h-[108px] overflow-y-auto'
          : 'max-h-[28vh] overflow-y-auto'
        : 'overflow-visible'
      : '';

  const revealTouchClass =
    bottomTextSizeMode === 'pinch' || isCssRotated ? 'touch-auto' : 'touch-pan-y';

  const renderRevealContent = (interactiveTouch: boolean) => {
    const hasVisibleText = displayMeaning || displayNote;
    const isCompactMode = bottomTextSizeMode === 'compact';
    const textBlock = hasVisibleText ? (
      <div
        ref={revealInnerRef}
        className={`callout-enter w-full py-0.5 text-center ${
          isCompactMode ? 'space-y-0.5' : 'space-y-1'
        }`}
      >
        {displayMeaning && currentSentence && (
          <p
            ref={meaningTextRef}
            style={{ color: colors.meaningText }}
            className={
              isCompactMode
                ? compactReveal
                  ? 'break-words text-xs font-semibold leading-snug sm:text-sm [overflow-wrap:anywhere]'
                  : 'break-words text-base font-bold leading-relaxed sm:text-lg md:text-xl [overflow-wrap:anywhere]'
                : 'break-words font-bold [overflow-wrap:anywhere]'
            }
          >
            {currentSentence.meaning}
          </p>
        )}
        {displayNote && currentSentence?.note?.trim() && (
          <p
            ref={noteTextRef}
            style={{ color: colors.noteText }}
            className={
              isCompactMode
                ? compactReveal
                  ? 'break-words text-[11px] font-normal leading-snug sm:text-xs [overflow-wrap:anywhere]'
                  : 'break-words text-[15px] font-semibold leading-relaxed sm:text-base md:text-lg [overflow-wrap:anywhere]'
                : 'break-words font-semibold [overflow-wrap:anywhere]'
            }
          >
            {currentSentence.note.trim()}
          </p>
        )}
      </div>
    ) : null;

    if (interactiveTouch) {
      return (
        <div
          ref={revealOuterRef}
          role="button"
          tabIndex={0}
          onClick={handleTouchAreaTap}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleTouchAreaTap();
            }
          }}
          aria-label="نمایش معنا یا نکته"
          className={`flex min-h-[48px] w-full cursor-pointer select-none flex-col items-center justify-center rounded-lg px-1.5 py-0.5 overscroll-contain transition-colors focus-visible:outline-none focus-visible:ring-2 ${revealTouchClass} ${compactScrollClass} ${
            isDarkBg ? 'focus-visible:ring-white/40' : 'focus-visible:ring-[#16388f]/25'
          }`}
        >
          {textBlock}
        </div>
      );
    }

    if (!textBlock) return null;
    return (
      <div
        ref={revealOuterRef}
        className={`flex w-full flex-col items-center px-1 overscroll-contain ${revealTouchClass} ${compactScrollClass}`}
      >
        {textBlock}
      </div>
    );
  };

  const firstBtn = (
    <button
      type="button"
      onClick={goFirst}
      disabled={sentenceIndex === 0}
      aria-label="اولین جمله"
      title="اولین جمله"
      className={navBtnClass}
    >
      <ChevronsRight className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  const prevBtn = (
    <button
      type="button"
      onClick={goPrev}
      disabled={sentenceIndex === 0}
      aria-label="جمله قبلی"
      title="قبلی"
      className={navBtnClass}
    >
      <ChevronRight className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  const nextBtn = (
    <button
      type="button"
      onClick={goNext}
      disabled={sentenceIndex >= total - 1}
      aria-label="جمله بعدی"
      title="بعدی"
      className={navBtnClass}
    >
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  const lastBtn = (
    <button
      type="button"
      onClick={goLast}
      disabled={sentenceIndex >= total - 1}
      aria-label="آخرین جمله"
      title="آخرین جمله"
      className={navBtnClass}
    >
      <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  const meaningNoteButtons = (
    <div
      ref={revealButtonsRef}
      className="mx-0.5 flex items-center gap-1.5 sm:mx-2 sm:gap-2"
    >
      <button
        type="button"
        onClick={handleToggleMeaning}
        aria-expanded={showMeaning}
        className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-5 py-1.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991b1b] sm:px-6 ${
          showMeaning
            ? 'border border-[#b91c1c]/40 bg-[#fef2f2] text-[#991b1b]'
            : 'bg-[#16388f] text-white hover:bg-[#1e48b3]'
        }`}
      >
        معنا
      </button>

      <button
        type="button"
        onClick={handleToggleNote}
        disabled={!hasNote}
        aria-expanded={showNote && hasNote}
        title={hasNote ? 'نمایش نکته' : 'نکته‌ای ثبت نشده'}
        className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e48b3] disabled:cursor-not-allowed disabled:opacity-35 sm:px-5 ${
          showNote && hasNote
            ? 'border border-[#1e48b3]/45 bg-[#eef3fc] text-[#1e48b3]'
            : 'border border-[#b9c8e8] bg-white text-[#1e48b3] hover:bg-[#eef3fc]'
        }`}
      >
        نکته
      </button>
    </div>
  );

  return (
    <div
      ref={rootRef}
      style={{ backgroundColor: colors.studyBg }}
      className={`flex h-full flex-col overflow-hidden ${
        isDarkBg ? 'text-white' : 'text-[#16388f]'
      }`}
    >
      {/* نوار بالای فشرده */}
      <header
        ref={headerRef}
        className={`shrink-0 border-b px-2.5 py-2 sm:px-5 ${surfaceBorderClass}`}
        style={{
          backgroundColor: isDarkBg ? 'rgba(255,255,255,0.04)' : colors.studyBg,
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="بازگشت به موضوعات"
            title="بازگشت به موضوعات"
            className={headerIconBtnClass}
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center justify-center gap-1.5 text-center sm:gap-2">
            {topic.icon && (
              <span className="shrink-0 text-base leading-none sm:text-lg">
                {topic.icon}
              </span>
            )}
            <span
              className={`font-arabic truncate text-lg font-bold sm:text-xl ${
                isDarkBg ? 'text-white' : 'text-[#16388f]'
              }`}
            >
              {topic.title}
            </span>
            {topic.level && (
              <span
                className={`shrink-0 text-xs font-medium ${
                  isDarkBg ? 'text-white/70' : 'text-[#647bb3]'
                }`}
              >
                {topic.level}
              </span>
            )}
            {total > 0 && (
              <>
                <span
                  className={isDarkBg ? 'text-white/30' : 'text-[#c1d0ed]'}
                  aria-hidden="true"
                >
                  ·
                </span>
                <span
                  className={`shrink-0 text-xs font-semibold tabular-nums ${
                    isDarkBg ? 'text-white/85' : 'text-[#4560a3]'
                  }`}
                >
                  {toPersianDigits(sentenceIndex + 1)} از {toPersianDigits(total)}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(topic.id, sentenceIndex)}
            disabled={!currentSentence}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? 'حذف از نشانک‌ها' : 'افزودن به نشانک‌ها'}
            title={bookmarked ? 'حذف از نشانک‌ها' : 'نشانک‌گذاری'}
            className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] disabled:cursor-not-allowed disabled:opacity-40 ${
              bookmarked
                ? 'border-[#d97706]/50 bg-[#fffbeb] text-[#b45309] hover:bg-[#fef3c7]'
                : isDarkBg
                  ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                  : 'border-[#dbe4f5] bg-white text-[#4560a3] hover:bg-[#f2f6fd] hover:text-[#16388f]'
            }`}
          >
            <Bookmark
              className={`h-[18px] w-[18px] ${bookmarked ? 'fill-[#d97706]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {currentSentence ? (
        <>
          {/* فضای سفید بالا مخصوص فلش‌های تک‌شکسته + جمله درست روی نوار جلو/عقب */}
          <main
            ref={stageRef}
            className="relative flex w-full flex-1 min-h-0 flex-col justify-end overflow-hidden px-3 pt-1 pb-0 sm:px-6 sm:pt-1.5 sm:pb-0"
          >
            {/* لایه اندازه‌گیری نامرئی */}
            {activeWord && (
              <div
                aria-hidden="true"
                className="pointer-events-none invisible absolute -top-[9999px] left-0 z-[-1]"
              >
                <div
                  ref={(el) => {
                    measureRefs.current.blue = el;
                  }}
                  className="inline-flex flex-col gap-0 text-right"
                >
                  <span data-role="primary" className="font-bold">
                    {activeWord.arrows?.b?.label || DEFAULT_ARROW_META.b.label}
                  </span>
                  <span data-role="sub">
                    {activeWord.arrows?.b?.value || ARROW_MISSING_TEXT}
                  </span>
                </div>
                <div
                  ref={(el) => {
                    measureRefs.current.green = el;
                  }}
                  className="inline-flex flex-col gap-0 text-right"
                >
                  <span data-role="primary" className="font-bold">
                    {activeWord.arrows?.g?.label || DEFAULT_ARROW_META.g.label}
                  </span>
                  <span data-role="sub">
                    {activeWord.arrows?.g?.value || ARROW_MISSING_TEXT}
                  </span>
                </div>
                <div
                  ref={(el) => {
                    measureRefs.current.red = el;
                  }}
                  className="inline-flex flex-col gap-0 text-right"
                >
                  <span data-role="primary" className="font-bold">
                    {activeWord.arrows?.r?.label || DEFAULT_ARROW_META.r.label}
                  </span>
                  <span data-role="sub">
                    {activeWord.arrows?.r?.value || ARROW_MISSING_TEXT}
                  </span>
                </div>
              </div>
            )}

            {selectedWordIdx !== null && stageSize.width > 0 && callouts.length > 0 && (
              <>
                <svg
                  key={`svg-${sentenceIndex}-${selectedWordIdx}-${animSeed}`}
                  width={stageSize.width}
                  height={stageSize.height}
                  viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
                  className="pointer-events-none absolute inset-0 z-10"
                  aria-hidden="true"
                >
                  {callouts.map((c) => (
                    <g key={c.key}>
                      <circle
                        cx={c.originDot[0]}
                        cy={c.originDot[1]}
                        r="2.1"
                        fill={c.color}
                        className="elbow-tip"
                        style={{ animationDelay: `${c.delayMs}ms` }}
                      />
                      <path
                        d={c.path}
                        fill="none"
                        stroke={c.color}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray={c.length}
                        className="elbow-path"
                        style={
                          {
                            '--path-len': c.length,
                            animationDelay: `${c.delayMs}ms`,
                          } as React.CSSProperties
                        }
                      />
                      <path
                        d={c.tipPath}
                        fill="none"
                        stroke={c.color}
                        strokeWidth="1.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="elbow-tip"
                        style={{ animationDelay: `${c.delayMs + 320}ms` }}
                      />
                    </g>
                  ))}
                </svg>

                <div
                  key={`labels-${sentenceIndex}-${selectedWordIdx}-${animSeed}`}
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                >
                  {callouts.map((c) => (
                    <div
                      key={c.key}
                      className="callout-enter absolute flex flex-col gap-0"
                      style={{
                        top: c.rect.top,
                        left: c.rect.left,
                        maxWidth: c.maxWidth,
                        textAlign: c.textAlign,
                        animationDelay: `${c.delayMs + 280}ms`,
                      }}
                    >
                      <span
                        className="font-bold"
                        style={{
                          color: c.textColor,
                          fontSize: c.tight
                            ? '11.5px'
                            : c.compact
                              ? '13.5px'
                              : stageSize.width < 640
                                ? '15.5px'
                                : '18px',
                          lineHeight: c.tight ? 1.2 : c.compact ? 1.28 : 1.38,
                        }}
                      >
                        {c.primaryText}
                      </span>
                      {c.secondaryText && (
                        <span
                          style={{
                            color: c.subColor,
                            fontSize: c.tight
                              ? '10.5px'
                              : c.compact
                                ? '12px'
                                : stageSize.width < 640
                                  ? '13.5px'
                                  : '15.5px',
                            lineHeight: c.tight ? 1.16 : c.compact ? 1.24 : 1.32,
                          }}
                        >
                          {c.secondaryText}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* جمله عربی فشرده درست بالای نوار جلو و عقب با حاشیه امن برای حرکات */}
            <div className="relative z-30 flex w-full justify-center overflow-visible pt-1 pb-0.5 sm:pt-1.5 sm:pb-1">
              <div
                ref={rowRef}
                role="group"
                aria-label="کلمات جمله عربی"
                className="inline-flex flex-nowrap items-center justify-center whitespace-nowrap px-1"
                style={{ fontSize: '54px' }}
              >
                {currentSentence.words.map((item, idx) => {
                  const isSelected = selectedWordIdx === idx;
                  const displayWord = isSelected
                    ? item.text
                    : stripDiacritics(item.text);

                  return (
                    <button
                      key={`${idx}-${item.text}`}
                      ref={(el) => {
                        wordRefs.current[idx] = el;
                      }}
                      type="button"
                      lang="ar"
                      aria-pressed={isSelected}
                      onClick={() => handleWordClick(idx)}
                      style={{
                        color: colors.arabicText,
                        fontSynthesisWeight: 'none',
                      }}
                      className={`font-arabic cursor-pointer whitespace-nowrap rounded-md px-[0.11em] py-[0.06em] font-normal leading-[1.68] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 ${
                        isSelected
                          ? isDarkBg
                            ? 'bg-white/15 ring-1 ring-white/35 focus-visible:ring-white/60'
                            : 'bg-[#eef3fc] ring-1 ring-[#16388f]/30 focus-visible:ring-[#16388f]'
                          : isDarkBg
                            ? 'hover:bg-white/10 focus-visible:ring-white/60'
                            : 'hover:bg-[#f2f6fd] focus-visible:ring-[#16388f]'
                      }`}
                    >
                      {displayWord}
                    </button>
                  );
                })}
              </div>
            </div>
          </main>

          {/* نوار پایین: قابل تنظیم در وسط یا کناره‌ها (افقی/عمودی)، دکمه‌ای یا لمسی، و زوم دو انگشتی */}
          <footer
            ref={footerRef}
            className={`relative shrink-0 border-t px-2 py-1.5 sm:px-4 sm:py-2 ${surfaceBorderClass} ${
              bottomTextSizeMode === 'pinch' ? 'touch-auto' : ''
            }`}
            style={{
              backgroundColor: isDarkBg
                ? 'rgba(255,255,255,0.05)'
                : 'rgba(248,250,255,0.88)',
            }}
          >
            {pinchBadgePercent !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-7 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#16388f]/90 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-md tabular-nums"
              >
                {toPersianDigits(pinchBadgePercent)}٪
              </div>
            )}
            {navPosition === 'center' ? (
              <div className="flex w-full flex-col items-center gap-1">
                {renderRevealContent(revealMode === 'touch')}

                <div
                  ref={navRowRef}
                  className="flex w-full items-center justify-center gap-1.5 sm:gap-2.5"
                >
                  {firstBtn}
                  {prevBtn}
                  {revealMode === 'buttons' && meaningNoteButtons}
                  {nextBtn}
                  {lastBtn}
                </div>
              </div>
            ) : (
              <div className="flex w-full items-center justify-between gap-2">
                {/* سمت راست (RTL start): اولین و قبلی */}
                <div
                  className={
                    navSideLayout === 'vertical'
                      ? 'flex shrink-0 flex-col items-center gap-1'
                      : 'flex shrink-0 flex-row items-center gap-1.5'
                  }
                >
                  {navSideLayout === 'vertical' ? (
                    <>
                      {prevBtn}
                      {firstBtn}
                    </>
                  ) : (
                    <>
                      {firstBtn}
                      {prevBtn}
                    </>
                  )}
                </div>

                {/* وسط: بخش معنا و نکته یا ناحیه لمسی نامرئی */}
                <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1">
                  {renderRevealContent(revealMode === 'touch')}
                  {revealMode === 'buttons' && meaningNoteButtons}
                </div>

                {/* سمت چپ (RTL end): بعدی و آخرین */}
                <div
                  className={
                    navSideLayout === 'vertical'
                      ? 'flex shrink-0 flex-col items-center gap-1'
                      : 'flex shrink-0 flex-row items-center gap-1.5'
                  }
                >
                  {nextBtn}
                  {lastBtn}
                </div>
              </div>
            )}
          </footer>
        </>
      ) : (
        <main className="flex flex-1 items-center justify-center px-5">
          <section className="max-w-lg rounded-xl border border-[#dbe4f5] bg-[#f8faff] px-6 py-10 text-center">
            <h2 className="text-xl font-bold text-[#16388f]">
              این موضوع فاقد جمله است
            </h2>
            <button
              type="button"
              onClick={onBack}
              className="mt-6 inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#16388f] px-5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1e48b3]"
            >
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>بازگشت</span>
            </button>
          </section>
        </main>
      )}
    </div>
  );
}
