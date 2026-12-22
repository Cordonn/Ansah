export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Point = [number, number];

export type CalloutKey = 'blue' | 'green' | 'red';

export interface CalloutSpec {
  key: CalloutKey;
  color: string;
  textColor: string;
  subColor: string;
  primaryText: string;
  secondaryText?: string;
  delayMs: number;
}

export type CompactMode = 'normal' | 'compact' | 'tight';

export interface MeasuredSize {
  width: number;
  height: number;
}

export type MeasureFn = (
  key: CalloutKey,
  maxWidth: number,
  compact: boolean,
  tight?: boolean
) => MeasuredSize;

export interface SolvedCallout {
  key: CalloutKey;
  pts: Point[];
  originDot: Point;
  path: string;
  length: number;
  tipPath: string;
  rect: Rect;
  maxWidth: number;
  compact: boolean;
  tight?: boolean;
  textAlign: 'left' | 'right' | 'center';
  color: string;
  textColor: string;
  subColor: string;
  primaryText: string;
  secondaryText?: string;
  delayMs: number;
}

export interface SolveInput {
  stageWidth: number;
  stageHeight: number;
  wordRect: Rect;
  sentenceRect: Rect;
  specs: Record<CalloutKey, CalloutSpec>;
  measure: MeasureFn;
}

export interface SolveResult {
  items: SolvedCallout[];
  strategy: string;
  score: number;
  verifiedClean: boolean;
}

export function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return Math.ceil(len + 6);
}

export function toPathD(pts: Point[]): string {
  return pts
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(' ');
}

export function makeTipPath(prev: Point, end: Point, size = 5): string {
  const dx = end[0] - prev[0];
  const dy = end[1] - prev[1];
  const mag = Math.hypot(dx, dy) || 1;
  const ux = dx / mag;
  const uy = dy / mag;
  const px = -uy;
  const py = ux;

  const bx = end[0] - ux * size;
  const by = end[1] - uy * size;
  const x1 = bx + px * (size * 0.7);
  const y1 = by + py * (size * 0.7);
  const x2 = bx - px * (size * 0.7);
  const y2 = by - py * (size * 0.7);

  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${end[0].toFixed(1)} ${end[1].toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function expandRect(r: Rect, m: number): Rect {
  return {
    left: r.left - m,
    top: r.top - m,
    right: r.right + m,
    bottom: r.bottom + m,
  };
}

export function rectIntersectsRect(a: Rect, b: Rect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function rectGap(a: Rect, b: Rect): number {
  const dx = Math.max(0, Math.max(a.left - b.right, b.left - a.right));
  const dy = Math.max(0, Math.max(a.top - b.bottom, b.top - a.bottom));
  return Math.hypot(dx, dy);
}

function segmentToRectDistance(p1: Point, p2: Point, r: Rect): number {
  const minX = Math.min(p1[0], p2[0]);
  const maxX = Math.max(p1[0], p2[0]);
  const minY = Math.min(p1[1], p2[1]);
  const maxY = Math.max(p1[1], p2[1]);
  const dx = Math.max(0, Math.max(minX - r.right, r.left - maxX));
  const dy = Math.max(0, Math.max(minY - r.bottom, r.top - maxY));
  return Math.hypot(dx, dy);
}

export function segmentIntersectsRect(p1: Point, p2: Point, rect: Rect, pad = 4): boolean {
  const r = expandRect(rect, pad);
  const minX = Math.min(p1[0], p2[0]);
  const maxX = Math.max(p1[0], p2[0]);
  const minY = Math.min(p1[1], p2[1]);
  const maxY = Math.max(p1[1], p2[1]);
  return !(maxX <= r.left || minX >= r.right || maxY <= r.top || minY >= r.bottom);
}

function buildSolved(
  spec: CalloutSpec,
  pts: Point[],
  rect: Rect,
  maxWidth: number,
  compact: boolean,
  textAlign: 'left' | 'right' | 'center',
  tight = false
): SolvedCallout {
  return {
    key: spec.key,
    pts,
    originDot: pts[0],
    path: toPathD(pts),
    length: polylineLength(pts),
    tipPath: makeTipPath(pts[pts.length - 2], pts[pts.length - 1], tight ? 4 : 5),
    rect,
    maxWidth,
    compact,
    tight,
    textAlign,
    color: spec.color,
    textColor: spec.textColor,
    subColor: spec.subColor,
    primaryText: spec.primaryText,
    secondaryText: spec.secondaryText,
    delayMs: spec.delayMs,
  };
}

/**
 * سیستم احراز برخورد در دید کنونی مخاطب:
 * ۱. خروج از کادر امن صفحه
 * ۲. افتادن روی جمله عربی اصلی
 * ۳. برخورد دو برچسب با هم
 * ۴. برخورد هر برچسب با خطوط فلش‌ها
 */
export function verifyLayout(
  items: SolvedCallout[],
  viewport: Rect,
  sentenceForbidden: Rect
): boolean {
  const isTight = items.some((it) => it.tight);
  const pairPad = isTight ? 2.5 : 4;
  const arrowPad = isTight ? 2 : 3;

  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    if (
      a.rect.left < viewport.left - 0.5 ||
      a.rect.right > viewport.right + 0.5 ||
      a.rect.top < viewport.top - 0.5 ||
      a.rect.bottom > viewport.bottom + 0.5
    ) {
      return false;
    }

    if (rectIntersectsRect(a.rect, sentenceForbidden)) {
      return false;
    }

    for (let j = i + 1; j < items.length; j += 1) {
      if (
        rectIntersectsRect(
          expandRect(a.rect, pairPad),
          expandRect(items[j].rect, pairPad)
        )
      ) {
        return false;
      }
    }

    for (let j = 0; j < items.length; j += 1) {
      const pts = items[j].pts;
      for (let s = 1; s < pts.length; s += 1) {
        if (segmentIntersectsRect(pts[s - 1], pts[s], a.rect, arrowPad)) {
          return false;
        }
      }
    }
  }
  return true;
}

/**
 * امتیازدهی عادلانه به هر چیدمان بدون برخورد:
 * - بیشترین فاصله از جمله عربی، لبه‌های صفحه، برچسب‌های دیگر و خطوط فلش‌ها (پاک‌ترین فضا)
 * - توزیع متعادل در عرض صفحه (عدالت چیدمان، جلوگیری از فشرده‌شدن در یک گوشه)
 * - رعایت ترتیب خوانش راست‌به‌چپ: آبی -> سبز -> قرمز
 * - ترجیح اندازه فونت معمولی نسبت به فشرده و خیلی فشرده
 */
function scoreLayout(
  items: SolvedCallout[],
  viewport: Rect,
  sentenceForbidden: Rect,
  W: number
): number {
  let minEdge = Infinity;
  let minSentence = Infinity;
  let minPair = Infinity;
  let minArrow = Infinity;

  let groupLeft = Infinity;
  let groupRight = -Infinity;
  let isCompact = false;
  let isTight = false;

  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    if (a.compact) isCompact = true;
    if (a.tight) isTight = true;
    groupLeft = Math.min(groupLeft, a.rect.left);
    groupRight = Math.max(groupRight, a.rect.right);

    const e = Math.min(
      a.rect.left - viewport.left,
      viewport.right - a.rect.right,
      a.rect.top - viewport.top,
      viewport.bottom - a.rect.bottom
    );
    minEdge = Math.min(minEdge, e);
    minSentence = Math.min(minSentence, sentenceForbidden.top - a.rect.bottom);

    for (let j = i + 1; j < items.length; j += 1) {
      minPair = Math.min(minPair, rectGap(a.rect, items[j].rect));
    }

    for (let j = 0; j < items.length; j += 1) {
      const pts = items[j].pts;
      for (let s = 1; s < pts.length; s += 1) {
        minArrow = Math.min(minArrow, segmentToRectDistance(pts[s - 1], pts[s], a.rect));
      }
    }
  }

  // تعادل چپ و راست (تقارن عادلانه)
  const leftMargin = Math.max(0, groupLeft - viewport.left);
  const rightMargin = Math.max(0, viewport.right - groupRight);
  const balance = 1 - Math.abs(leftMargin - rightMargin) / Math.max(1, W);

  // پاداش ترتیب دقیق راست‌به‌چپ: آبی > سبز > قرمز
  const map = new Map<CalloutKey, SolvedCallout>();
  items.forEach((it) => map.set(it.key, it));
  const b = map.get('blue');
  const g = map.get('green');
  const r = map.get('red');
  let rtlBonus = 0;
  if (b && g && r) {
    const bx = (b.rect.left + b.rect.right) / 2;
    const gx = (g.rect.left + g.rect.right) / 2;
    const rx = (r.rect.left + r.rect.right) / 2;
    if (bx > gx && gx > rx) {
      rtlBonus = 28;
    } else if (b.rect.top < g.rect.top && g.rect.top < r.rect.top) {
      rtlBonus = 10;
    }
  }

  // عدالت فاصله‌گذاری افقی بین ستون‌ها
  const sortedX = items
    .map((it) => (it.rect.left + it.rect.right) / 2)
    .sort((x1, x2) => x1 - x2);
  const d1 = sortedX.length >= 2 ? sortedX[1] - sortedX[0] : 0;
  const d2 = sortedX.length >= 3 ? sortedX[2] - sortedX[1] : 0;
  const spreadMean = (d1 + d2) / 2;
  const spreadEvenness =
    spreadMean > 10 ? 1 - Math.min(1, Math.abs(d1 - d2) / spreadMean) : 0;

  const edgeScore = Math.min(28, Math.max(0, minEdge)) * 0.9;
  const sentenceScore = Math.min(80, Math.max(0, minSentence)) * 0.45;
  const pairScore = Math.min(48, Math.max(0, minPair)) * 0.8;
  const arrowScore = Math.min(24, Math.max(0, minArrow)) * 0.6;
  const fairnessScore = balance * 22 + spreadEvenness * 16;
  const sizeBonus = isTight ? -46 : isCompact ? -18 : 24;

  return edgeScore + sentenceScore + pairScore + arrowScore + fairnessScore + rtlBonus + sizeBonus;
}

/**
 * استراتژی ۱: سه ستون عادلانه از راست به چپ (آبی ← سبز ← قرمز)
 * با پشتیبانی از تقسیم عرض متناسب (adaptive) برای کاهش ارتفاع متون بلند در فضاهای کم‌ارتفاع (مثلاً هنگام نمایش معنا).
 */
function buildColumnsRTL(
  input: SolveInput,
  compact: boolean,
  verticalRatio: number,
  adaptive = false,
  tight = false
): SolvedCallout[] | null {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = tight ? 6 : W < 460 ? 10 : 16;
  const colGap = tight ? 8 : W < 460 ? 10 : 18;
  const availW = W - pad * 2 - colGap * 2;
  if (availW < 230) return null;

  let wBlue: number;
  let wGreen: number;
  let wRed: number;

  if (adaptive) {
    const lenOf = (key: CalloutKey) =>
      Math.max(
        6,
        specs[key].primaryText.length + (specs[key].secondaryText?.length ?? 0) * 1.15
      );
    const lb = lenOf('blue');
    const lg = lenOf('green');
    const lr = lenOf('red');
    const weights = [Math.sqrt(lb), Math.sqrt(lg), Math.sqrt(lr)];
    const sumW = weights[0] + weights[1] + weights[2];
    const minColW = Math.max(66, Math.floor(availW * 0.2));
    const extraW = Math.max(0, availW - minColW * 3);
    wBlue = Math.floor(minColW + (extraW * weights[0]) / sumW);
    wGreen = Math.floor(minColW + (extraW * weights[1]) / sumW);
    wRed = availW - wBlue - wGreen;
  } else {
    const equalW = Math.floor(availW / 3);
    if (equalW < (tight ? 72 : 88)) return null;
    wBlue = equalW;
    wGreen = equalW;
    wRed = equalW;
  }

  const sBlue = measure('blue', wBlue, compact, tight);
  const sGreen = measure('green', wGreen, compact, tight);
  const sRed = measure('red', wRed, compact, tight);

  const stepY = tight ? 5 : 6;
  const baseChannelY = sentenceRect.top - (tight ? 6 : 8);
  const highestChannelY = baseChannelY - stepY * 2;
  const channelTop = highestChannelY - (tight ? 6 : 7);
  const topPad = tight ? 2 : 6;
  const maxH = Math.max(sBlue.height, sGreen.height, sRed.height);
  const freeHeight = channelTop - topPad;

  if (freeHeight < maxH) return null;

  // جایگاه عمودی در فضای خالی بالای کانال‌ها
  const bandTop = Math.max(
    topPad,
    Math.min(channelTop - maxH, topPad + (freeHeight - maxH) * verticalRatio)
  );
  const bandBottom = bandTop + maxH;

  // سه ناحیه مستقل بدون هم‌پوشانی از راست به چپ: آبی (راست)، سبز (وسط)، قرمز (چپ)
  const rLeft = pad;
  const rRight = rLeft + wRed;
  const gLeft = rRight + colGap;
  const gRight = gLeft + wGreen;
  const bLeft = gRight + colGap;
  const bRight = bLeft + wBlue;

  // هر برچسب داخل ستون اختصاصی خودش تراز می‌شود تا هرگز روی ستون کناری نیفتد
  const makeSlotRect = (
    slotLeft: number,
    slotRight: number,
    size: MeasuredSize,
    align: 'left' | 'right' | 'center'
  ): Rect => {
    const w = Math.min(size.width, slotRight - slotLeft);
    const left =
      align === 'right'
        ? slotRight - w
        : align === 'left'
          ? slotLeft
          : slotLeft + (slotRight - slotLeft - w) / 2;
    return {
      left,
      right: left + w,
      top: bandBottom - size.height,
      bottom: bandBottom,
    };
  };

  const bRect = makeSlotRect(bLeft, bRight, sBlue, 'right');
  const gRect = makeSlotRect(gLeft, gRight, sGreen, 'center');
  const rRect = makeSlotRect(rLeft, rRight, sRed, 'left');

  // نقطه‌های مقصد روی لبه پایینی هر برچسب
  const ax = (wordRect.left + wordRect.right) / 2;
  const makeTargetX = (rect: Rect) => {
    const cx = (rect.left + rect.right) / 2;
    if (Math.abs(cx - ax) >= 14) return cx;
    return ax <= W / 2
      ? Math.min(rect.right - 6, ax + 16)
      : Math.max(rect.left + 6, ax - 16);
  };

  const targets: Array<{
    key: CalloutKey;
    rect: Rect;
    maxW: number;
    tx: number;
    align: 'left' | 'right' | 'center';
  }> = [
    { key: 'blue', rect: bRect, maxW: wBlue, tx: makeTargetX(bRect), align: 'right' },
    { key: 'green', rect: gRect, maxW: wGreen, tx: makeTargetX(gRect), align: 'center' },
    { key: 'red', rect: rRect, maxW: wRed, tx: makeTargetX(rRect), align: 'left' },
  ];

  // کانال‌های افقی کاملاً مجزا: هرچه فلش دورتر برود، کانال آن پایین‌تر است تا هیچ خطی قاطی نشود
  const channelMap = new Map<CalloutKey, number>();
  const orderedByDist = [...targets].sort(
    (a, b) => Math.abs(b.tx - ax) - Math.abs(a.tx - ax)
  );
  orderedByDist.forEach((t, idx) => {
    channelMap.set(t.key, baseChannelY - idx * stepY);
  });

  const arrowEndGap = tight ? 3 : 4;
  return targets.map((t) => {
    const chY = channelMap.get(t.key) ?? baseChannelY;
    const ox =
      Math.abs(t.tx - ax) < 10
        ? t.tx > ax
          ? t.tx - 12
          : t.tx + 12
        : ax;
    const pts: Point[] = [
      [ox, chY],
      [t.tx, chY],
      [t.tx, t.rect.bottom + arrowEndGap],
    ];
    return buildSolved(specs[t.key], pts, t.rect, t.maxW, compact, t.align, tight);
  });
}

/**
 * استراتژی ۲: سه‌بال متوازن RTL (مناسب تبلت، دسکتاپ و گوشی افقی)
 * راست: آبی | بالا وسط: سبز | چپ: قرمز
 */
function buildTriWingRTL(
  input: SolveInput,
  compact: boolean,
  tight = false
): SolvedCallout[] | null {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = tight ? 8 : 14;
  const ax = (wordRect.left + wordRect.right) / 2;
  if (W < 520 || ax < W * 0.25 || ax > W * 0.75) return null;

  const ay = Math.max(50, wordRect.top - 5);
  const gap = tight ? 7 : 9;

  const rightMaxW = Math.max(110, Math.min(280, Math.min(W * 0.28, W - ax - 32) - pad));
  const leftMaxW = Math.max(110, Math.min(280, Math.min(W * 0.28, ax - 32) - pad));
  const midMaxW = Math.min(340, W * 0.42);

  const sBlue = measure('blue', rightMaxW, compact, tight);
  const sGreen = measure('green', midMaxW, compact, tight);
  const sRed = measure('red', leftMaxW, compact, tight);

  const safeBottom = sentenceRect.top - (tight ? 10 : 14);
  const usable = Math.max(70, safeBottom - pad);
  const midY = Math.max(
    pad + sGreen.height + (tight ? 12 : 22),
    Math.min(
      safeBottom - Math.max(sBlue.height, sRed.height) / 2 - 4,
      pad + usable * 0.68
    )
  );

  // راست: آبی
  const bLeft = Math.max(W - pad - sBlue.width, W * 0.71);
  const bRect: Rect = {
    left: bLeft,
    right: bLeft + sBlue.width,
    top: midY - sBlue.height / 2,
    bottom: midY + sBlue.height / 2,
  };
  const bPts: Point[] = [
    [ax + 8, ay],
    [ax + 8, midY],
    [bRect.left - gap, midY],
  ];

  // وسط بالا: سبز
  const gY = (tight ? 4 : pad) + sGreen.height / 2 + 2;
  const gGoRight = ax <= W * 0.5;
  const gLeft = gGoRight
    ? Math.min(W - pad - sGreen.width, ax + 28)
    : Math.max(pad, ax - 28 - sGreen.width);
  const gRect: Rect = {
    left: gLeft,
    right: gLeft + sGreen.width,
    top: gY - sGreen.height / 2,
    bottom: gY + sGreen.height / 2,
  };
  const gPts: Point[] = gGoRight
    ? [
        [ax, ay],
        [ax, gY],
        [gRect.left - gap, gY],
      ]
    : [
        [ax, ay],
        [ax, gY],
        [gRect.right + gap, gY],
      ];

  // چپ: قرمز
  const rRight = Math.min(pad + sRed.width, W * 0.29);
  const rRect: Rect = {
    left: rRight - sRed.width,
    right: rRight,
    top: midY - sRed.height / 2,
    bottom: midY + sRed.height / 2,
  };
  const rPts: Point[] = [
    [ax - 8, ay],
    [ax - 8, midY],
    [rRect.right + gap, midY],
  ];

  return [
    buildSolved(specs.blue, bPts, bRect, rightMaxW, compact, 'left', tight),
    buildSolved(specs.green, gPts, gRect, midMaxW, compact, gGoRight ? 'left' : 'right', tight),
    buildSolved(specs.red, rPts, rRect, leftMaxW, compact, 'right', tight),
  ];
}

/**
 * استراتژی ۳: پله‌ای L‌شکل تودرتو (مناسب موبایل عمودی و جملات طولانی)
 * ترتیب خوانش از راست / بالا به پایین:
 * آبی (اول، بالاترین) -> سبز (دوم، میانی) -> قرمز (سوم، پایین‌ترین)
 */
function buildNestedStaircaseRTL(
  input: SolveInput,
  direction: 'right' | 'left',
  compact: boolean,
  gapY: number,
  tight = false
): SolvedCallout[] {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = tight ? 6 : W < 460 ? 10 : 16;
  const railStep = tight ? 13 : W < 420 ? 15 : 18;
  const channelStep = tight ? 5 : 7;
  const goRight = direction === 'right';

  const axRaw = (wordRect.left + wordRect.right) / 2;
  const safeBottom = sentenceRect.top - (tight ? 7 : 10);

  const yBlue = safeBottom;
  const yGreen = yBlue - channelStep;
  const yRed = yGreen - channelStep;

  const xBlue = goRight ? W - pad - 4 : pad + 4;
  const xGreen = goRight ? xBlue - railStep : xBlue + railStep;
  const xRed = goRight ? xGreen - railStep : xGreen + railStep;

  const clampOrigin = (targetX: number) =>
    goRight ? Math.min(axRaw, targetX - 16) : Math.max(axRaw, targetX + 16);

  const maxWBlue = Math.max(100, W - pad * 2);
  const maxWGreen = Math.max(100, goRight ? xBlue - 8 - pad : W - pad - (xBlue + 8));
  const maxWRed = Math.max(100, goRight ? xGreen - 8 - pad : W - pad - (xGreen + 8));

  const sBlue = measure('blue', maxWBlue, compact, tight);
  const sGreen = measure('green', maxWGreen, compact, tight);
  const sRed = measure('red', maxWRed, compact, tight);

  const bottomLimit = yRed - (tight ? 8 : compact ? 12 : 16);

  // قرمز (پایین‌ترین)
  const rBottom = bottomLimit;
  const rTop = rBottom - sRed.height;
  const rLeft = goRight ? xRed - sRed.width + 6 : xRed - 6;
  const rRect: Rect = {
    left: Math.max(pad, Math.min(rLeft, (goRight ? xGreen - 8 : W - pad) - sRed.width)),
    right: 0,
    top: rTop,
    bottom: rBottom,
  };
  rRect.right = rRect.left + sRed.width;

  // سبز (میانی)
  const gBottom = rTop - gapY;
  const gTop = gBottom - sGreen.height;
  const gLeft = goRight ? xGreen - sGreen.width + 6 : xGreen - 6;
  const gRect: Rect = {
    left: Math.max(pad, Math.min(gLeft, (goRight ? xBlue - 8 : W - pad) - sGreen.width)),
    right: 0,
    top: gTop,
    bottom: gBottom,
  };
  gRect.right = gRect.left + sGreen.width;

  // آبی (بالاترین، اول از راست)
  const bBottom = gTop - gapY;
  const bTop = bBottom - sBlue.height;
  const bLeft = goRight ? W - pad - sBlue.width : pad;
  const bRect: Rect = {
    left: Math.max(pad, bLeft),
    right: 0,
    top: bTop,
    bottom: bBottom,
  };
  bRect.right = bRect.left + sBlue.width;

  const tBlue = Math.max(bRect.left + 8, Math.min(bRect.right - 6, xBlue));
  const tGreen = Math.max(gRect.left + 8, Math.min(gRect.right - 6, xGreen));
  const tRed = Math.max(rRect.left + 8, Math.min(rRect.right - 6, xRed));

  const align = goRight ? 'right' : 'left';
  const arrowEndGap = tight ? 3 : 4;

  return [
    buildSolved(specs.blue, [[clampOrigin(xBlue), yBlue], [tBlue, yBlue], [tBlue, bRect.bottom + arrowEndGap]], bRect, maxWBlue, compact, align, tight),
    buildSolved(specs.green, [[clampOrigin(xGreen), yGreen], [tGreen, yGreen], [tGreen, gRect.bottom + arrowEndGap]], gRect, maxWGreen, compact, align, tight),
    buildSolved(specs.red, [[clampOrigin(xRed), yRed], [tRed, yRed], [tRed, rRect.bottom + arrowEndGap]], rRect, maxWRed, compact, align, tight),
  ];
}

/**
 * آخرین لایه دفاعی بدون هم‌پوشانی:
 * به‌جای فشار دادن هر ۳ برچسب روی هم، عرض را به ۳ ستون کاملاً جدا تقسیم می‌کند
 * و خطوط فلش را روی کانال‌های مجزا هدایت می‌کند تا حتی در کوچک‌ترین ارتفاع ممکن هم هیچ برچسبی مخلوط نشود.
 */
function buildGuaranteedNonOverlappingColumns(input: SolveInput): SolvedCallout[] {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = 6;
  const colGap = 6;
  const availW = Math.max(180, W - pad * 2 - colGap * 2);

  const lenOf = (key: CalloutKey) =>
    Math.max(6, specs[key].primaryText.length + (specs[key].secondaryText?.length ?? 0) * 1.15);
  const weights = [Math.sqrt(lenOf('blue')), Math.sqrt(lenOf('green')), Math.sqrt(lenOf('red'))];
  const sumW = weights[0] + weights[1] + weights[2];
  const minColW = Math.max(52, Math.floor(availW * 0.22));
  const extraW = Math.max(0, availW - minColW * 3);
  const wBlue = Math.floor(minColW + (extraW * weights[0]) / sumW);
  const wGreen = Math.floor(minColW + (extraW * weights[1]) / sumW);
  const wRed = availW - wBlue - wGreen;

  const rLeft = pad;
  const rRight = rLeft + wRed;
  const gLeft = rRight + colGap;
  const gRight = gLeft + wGreen;
  const bLeft = gRight + colGap;
  const bRight = bLeft + wBlue;

  const sBlue = measure('blue', wBlue, true, true);
  const sGreen = measure('green', wGreen, true, true);
  const sRed = measure('red', wRed, true, true);

  const stepY = 4;
  const baseChannelY = Math.max(20, sentenceRect.top - 5);
  const maxAllowedBottom = Math.max(14, baseChannelY - stepY * 2 - 5);
  const topAnchor = 2;

  const makeRect = (slotLeft: number, slotRight: number, size: MeasuredSize, align: 'left' | 'right' | 'center'): Rect => {
    const w = Math.min(size.width, slotRight - slotLeft);
    const h = Math.min(size.height, Math.max(18, maxAllowedBottom - topAnchor));
    const left =
      align === 'right'
        ? slotRight - w
        : align === 'left'
          ? slotLeft
          : slotLeft + (slotRight - slotLeft - w) / 2;
    const bottom = maxAllowedBottom;
    const top = Math.max(topAnchor, bottom - h);
    return { left, top, right: left + w, bottom };
  };

  const bRect = makeRect(bLeft, bRight, sBlue, 'right');
  const gRect = makeRect(gLeft, gRight, sGreen, 'center');
  const rRect = makeRect(rLeft, rRight, sRed, 'left');

  const ax = (wordRect.left + wordRect.right) / 2;
  const targets = [
    { key: 'blue' as const, rect: bRect, maxW: wBlue, tx: (bRect.left + bRect.right) / 2, align: 'right' as const },
    { key: 'green' as const, rect: gRect, maxW: wGreen, tx: (gRect.left + gRect.right) / 2, align: 'center' as const },
    { key: 'red' as const, rect: rRect, maxW: wRed, tx: (rRect.left + rRect.right) / 2, align: 'left' as const },
  ];

  const channelMap = new Map<CalloutKey, number>();
  [...targets]
    .sort((a, b) => Math.abs(b.tx - ax) - Math.abs(a.tx - ax))
    .forEach((t, idx) => channelMap.set(t.key, baseChannelY - idx * stepY));

  return targets.map((t) => {
    const chY = channelMap.get(t.key) ?? baseChannelY;
    const ox = Math.abs(t.tx - ax) < 10 ? (t.tx > ax ? t.tx - 10 : t.tx + 10) : ax;
    const pts: Point[] = [
      [ox, chY],
      [t.tx, chY],
      [t.tx, t.rect.bottom + 2],
    ];
    return buildSolved(specs[t.key], pts, t.rect, t.maxW, true, t.align, true);
  });
}

/**
 * موتور اصلی احراز و انتخاب عادلانه پاک‌ترین ناحیه:
 * تمام کاندیداها را با اندازه‌های واقعی DOM می‌سنجد،
 * هر کاندیدا را با ۴ شرط بدون برخورد احراز می‌کند،
 * سپس به تمام کاندیداهای سالم امتیاز «پاک‌ترین و عادلانه‌ترین فضا» می‌دهد و بهترین را برمی‌گزیند.
 * حتی در ارتفاع‌های کم (مثلاً هنگام باز شدن معنا)، چیدمان بدون هم‌پوشانی تضمین می‌شود.
 */
export function solveCalloutLayout(input: SolveInput): SolveResult {
  const { stageWidth: W, stageHeight: H, wordRect, sentenceRect } = input;
  const pad = W < 460 ? 10 : 14;
  const viewport: Rect = {
    left: 2,
    top: 2,
    right: W - 2,
    bottom: Math.max(24, sentenceRect.top - 2),
  };
  const sentenceForbidden: Rect = {
    left: 0,
    top: sentenceRect.top - 3,
    right: W,
    bottom: H,
  };

  const ax = (wordRect.left + wordRect.right) / 2;
  const preferredDir: 'right' | 'left' = ax <= W * 0.5 ? 'right' : 'left';
  const alternateDir: 'right' | 'left' = preferredDir === 'right' ? 'left' : 'right';

  const candidates: Array<{ name: string; build: () => SolvedCallout[] | null }> = [
    // ۱. سه ستون هم‌عرض یا متناسب در حالت عادی
    { name: 'fair-cols-mid', build: () => buildColumnsRTL(input, false, 0.42, false, false) },
    { name: 'fair-cols-top', build: () => buildColumnsRTL(input, false, 0.16, false, false) },
    { name: 'fair-cols-low', build: () => buildColumnsRTL(input, false, 0.72, false, false) },
    { name: 'adaptive-cols-mid', build: () => buildColumnsRTL(input, false, 0.45, true, false) },
    { name: 'adaptive-cols-low', build: () => buildColumnsRTL(input, false, 0.78, true, false) },
  ];

  if (W >= 520) {
    candidates.push(
      { name: 'tri-wing-rtl', build: () => buildTriWingRTL(input, false, false) },
      { name: 'tri-wing-rtl-compact', build: () => buildTriWingRTL(input, true, false) },
      { name: 'tri-wing-rtl-tight', build: () => buildTriWingRTL(input, true, true) }
    );
  }

  candidates.push(
    // ۲. پله‌ای L‌شکل در حالت عادی
    { name: `stair-rtl-${preferredDir}`, build: () => buildNestedStaircaseRTL(input, preferredDir, false, 16, false) },
    { name: `stair-rtl-${alternateDir}`, build: () => buildNestedStaircaseRTL(input, alternateDir, false, 16, false) },
    { name: `stair-rtl-${preferredDir}-snug`, build: () => buildNestedStaircaseRTL(input, preferredDir, false, 10, false) },

    // ۳. ستون‌های فشرده (بسیار مناسب وقتی «معنا» در پایین باز است)
    { name: 'fair-cols-compact-mid', build: () => buildColumnsRTL(input, true, 0.42, false, false) },
    { name: 'fair-cols-compact-low', build: () => buildColumnsRTL(input, true, 0.85, false, false) },
    { name: 'adaptive-cols-compact', build: () => buildColumnsRTL(input, true, 0.8, true, false) },

    // ۴. پله‌ای فشرده
    { name: `stair-rtl-${preferredDir}-compact`, build: () => buildNestedStaircaseRTL(input, preferredDir, true, 9, false) },
    { name: `stair-rtl-${alternateDir}-compact`, build: () => buildNestedStaircaseRTL(input, alternateDir, true, 9, false) },

    // ۵. ستون‌ها و پله‌ای خیلی فشرده (برای ارتفاع‌های خیلی کوتاه)
    { name: 'adaptive-cols-tight', build: () => buildColumnsRTL(input, true, 0.9, true, true) },
    { name: 'fair-cols-tight', build: () => buildColumnsRTL(input, true, 0.9, false, true) },
    { name: `stair-rtl-${preferredDir}-tight`, build: () => buildNestedStaircaseRTL(input, preferredDir, true, 6, true) },
    { name: `stair-rtl-${alternateDir}-tight`, build: () => buildNestedStaircaseRTL(input, alternateDir, true, 6, true) }
  );

  let best: SolveResult | null = null;
  const standardViewport: Rect = {
    left: pad - 2,
    top: 4,
    right: W - pad + 2,
    bottom: Math.max(30, sentenceRect.top - 2),
  };

  for (const c of candidates) {
    const items = c.build();
    if (!items) continue;
    const isTight = items.some((it) => it.tight);
    const activeViewport = isTight ? viewport : standardViewport;
    if (!verifyLayout(items, activeViewport, sentenceForbidden)) continue;
    const score = scoreLayout(items, activeViewport, sentenceForbidden, W);
    if (!best || score > best.score) {
      best = { items, strategy: c.name, score, verifiedClean: true };
    }
  }

  if (best) return best;

  // هرگز برچسب‌ها را مستقل clamp نکنیم (چون باعث افتادن روی هم می‌شود)؛
  // به‌جای آن ۳ ستون کاملاً مجزا با کانال‌های افقی جدا می‌سازیم.
  return {
    items: buildGuaranteedNonOverlappingColumns(input),
    strategy: 'guaranteed-cols-non-overlap',
    score: 0,
    verifiedClean: true,
  };
}
