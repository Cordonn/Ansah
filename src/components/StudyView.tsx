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

interface StudyViewProps {
  topic: TopicItem;
  initialSentenceIndex?: number;
  orientation?: 'portrait' | 'landscape';
  allowSimultaneous: boolean;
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
  allowSimultaneous,
  isBookmarked,
  onToggleBookmark,
  onProgressChange,
  onBack,
}: StudyViewProps) {
  const sentences = topic.sentences;
  const total = sentences.length;
  const safeInitial =
    total > 0 ? Math.min(Math.max(0, initialSentenceIndex), total - 1) : 0;

  const [sentenceIndex, setSentenceIndex] = useState(safeInitial);
  const [selectedWordIdx, setSelectedWordIdx] = useState<number | null>(null);
  const [showMeaning, setShowMeaning] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [callouts, setCallouts] = useState<SolvedCallout[]>([]);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [animSeed, setAnimSeed] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const measureRefs = useRef<Record<'green' | 'blue' | 'red', HTMLDivElement | null>>({
    green: null,
    blue: null,
    red: null,
  });

  useEffect(() => {
    setSentenceIndex(safeInitial);
    setSelectedWordIdx(null);
    setShowMeaning(false);
    setShowNote(false);
    setCallouts([]);
  }, [topic.id, safeInitial]);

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
    setShowMeaning(false);
    setShowNote(false);
    setCallouts([]);
  }, [sentenceIndex]);

  const goPrev = useCallback(() => {
    if (sentenceIndex <= 0) return;
    setSentenceIndex((prev) => prev - 1);
    setSelectedWordIdx(null);
    setShowMeaning(false);
    setShowNote(false);
    setCallouts([]);
  }, [sentenceIndex]);

  const goNext = useCallback(() => {
    if (sentenceIndex >= total - 1) return;
    setSentenceIndex((prev) => prev + 1);
    setSelectedWordIdx(null);
    setShowMeaning(false);
    setShowNote(false);
    setCallouts([]);
  }, [sentenceIndex, total]);

  const goLast = useCallback(() => {
    if (sentenceIndex >= total - 1) return;
    setSentenceIndex(total - 1);
    setSelectedWordIdx(null);
    setShowMeaning(false);
    setShowNote(false);
    setCallouts([]);
  }, [sentenceIndex, total]);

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

  const recalcAll = useCallback(() => {
    fitSentenceToSingleLine();
    computeArrows();
  }, [computeArrows, fitSentenceToSingleLine]);

  useLayoutEffect(() => {
    recalcAll();
  }, [recalcAll, sentenceIndex, selectedWordIdx, showMeaning, showNote, allowSimultaneous, animSeed, orientation]);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const ro = new ResizeObserver(() => {
      recalcAll();
    });
    ro.observe(stageEl);
    window.addEventListener('resize', recalcAll);
    window.addEventListener('orientationchange', recalcAll);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        recalcAll();
      });
    }
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recalcAll);
      window.removeEventListener('orientationchange', recalcAll);
    };
  }, [recalcAll]);

  const handleWordClick = (idx: number) => {
    if (selectedWordIdx === idx) {
      setSelectedWordIdx(null);
      setCallouts([]);
    } else {
      setSelectedWordIdx(idx);
      setAnimSeed((s) => s + 1);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white text-[#16388f]">
      {/* نوار بالای فشرده با متن آبی لاجوردی */}
      <header className="shrink-0 border-b border-[#dbe4f5] bg-white px-2.5 py-2 sm:px-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="بازگشت به موضوعات"
            title="بازگشت به موضوعات"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#4560a3] transition-colors duration-150 hover:bg-[#f2f6fd] hover:text-[#16388f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center justify-center gap-1.5 text-center sm:gap-2">
            {topic.icon && (
              <span className="shrink-0 text-base leading-none sm:text-lg">
                {topic.icon}
              </span>
            )}
            <span className="font-arabic truncate text-lg font-bold text-[#16388f] sm:text-xl">
              {topic.title}
            </span>
            {topic.level && (
              <span className="shrink-0 text-xs font-medium text-[#647bb3]">
                {topic.level}
              </span>
            )}
            {total > 0 && (
              <>
                <span className="text-[#c1d0ed]" aria-hidden="true">
                  ·
                </span>
                <span className="shrink-0 text-xs font-semibold text-[#4560a3] tabular-nums">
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
                      className={`font-arabic cursor-pointer whitespace-nowrap rounded-md px-[0.11em] py-[0.06em] font-semibold leading-[1.68] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] ${
                        isSelected
                          ? 'bg-[#eef3fc] text-[#16388f] ring-1 ring-[#16388f]/30'
                          : 'text-[#16388f] hover:bg-[#f2f6fd]'
                      }`}
                    >
                      {displayWord}
                    </button>
                  );
                })}
              </div>
            </div>
          </main>

          {/* نوار پایین ثابت: اولین، قبلی، معنا، نکته، بعدی، آخرین */}
          <footer className="shrink-0 border-t border-[#dbe4f5] bg-[#f8faff] px-3 py-1.5 sm:px-5 sm:py-2">
            <div className="mx-auto flex max-w-5xl flex-col items-center gap-1">
              {(showMeaning || (showNote && hasNote)) && (
                <div
                  className={`callout-enter w-full overflow-y-auto space-y-0.5 px-2 text-center ${
                    orientation === 'landscape' ? 'max-h-[108px]' : 'max-h-[28vh]'
                  }`}
                >
                  {showMeaning && (
                    <p
                      className={
                        allowSimultaneous
                          ? 'text-xs font-semibold leading-snug text-[#991b1b] sm:text-sm'
                          : 'text-base font-bold leading-relaxed text-[#991b1b] sm:text-lg md:text-xl'
                      }
                    >
                      {currentSentence.meaning}
                    </p>
                  )}
                  {showNote && hasNote && (
                    <p
                      className={
                        allowSimultaneous
                          ? 'text-[11px] font-normal leading-snug text-[#4f72b8] sm:text-xs'
                          : 'text-[15px] font-semibold leading-relaxed text-[#1e48b3] sm:text-base md:text-lg'
                      }
                    >
                      {currentSentence.note?.trim()}
                    </p>
                  )}
                </div>
              )}

              <div className="flex w-full items-center justify-center gap-1.5 sm:gap-2.5">
                <button
                  type="button"
                  onClick={goFirst}
                  disabled={sentenceIndex === 0}
                  aria-label="اولین جمله"
                  title="اولین جمله"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#16388f] transition-colors duration-150 hover:bg-[#eef3fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronsRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={goPrev}
                  disabled={sentenceIndex === 0}
                  aria-label="جمله قبلی"
                  title="قبلی"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#16388f] transition-colors duration-150 hover:bg-[#eef3fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <div className="mx-0.5 flex items-center gap-1.5 sm:mx-2 sm:gap-2">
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

                <button
                  type="button"
                  onClick={goNext}
                  disabled={sentenceIndex >= total - 1}
                  aria-label="جمله بعدی"
                  title="بعدی"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#16388f] transition-colors duration-150 hover:bg-[#eef3fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={goLast}
                  disabled={sentenceIndex >= total - 1}
                  aria-label="آخرین جمله"
                  title="آخرین جمله"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#dbe4f5] bg-white text-[#16388f] transition-colors duration-150 hover:bg-[#eef3fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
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
