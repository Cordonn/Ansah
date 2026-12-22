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

export interface MeasuredSize {
  width: number;
  height: number;
}

export type MeasureFn = (
  key: CalloutKey,
  maxWidth: number,
  compact: boolean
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
  textAlign: 'left' | 'right' | 'center'
): SolvedCallout {
  return {
    key: spec.key,
    pts,
    originDot: pts[0],
    path: toPathD(pts),
    length: polylineLength(pts),
    tipPath: makeTipPath(pts[pts.length - 2], pts[pts.length - 1]),
    rect,
    maxWidth,
    compact,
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
      if (rectIntersectsRect(expandRect(a.rect, 4), expandRect(items[j].rect, 4))) {
        return false;
      }
    }

    for (let j = 0; j < items.length; j += 1) {
      const pts = items[j].pts;
      for (let s = 1; s < pts.length; s += 1) {
        if (segmentIntersectsRect(pts[s - 1], pts[s], a.rect, 3)) {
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
 * - ترجیح اندازه فونت معمولی نسبت به فشرده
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

  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    if (a.compact) isCompact = true;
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

  // هرچه فاصله از جمله و برچسب‌ها بیشتر و تعادل بهتر باشد امتیاز بالاتر است
  const edgeScore = Math.min(28, Math.max(0, minEdge)) * 0.9;
  const sentenceScore = Math.min(80, Math.max(0, minSentence)) * 0.45;
  const pairScore = Math.min(48, Math.max(0, minPair)) * 0.8;
  const arrowScore = Math.min(24, Math.max(0, minArrow)) * 0.6;
  const fairnessScore = balance * 22 + spreadEvenness * 16;
  const sizeBonus = isCompact ? -18 : 24;

  return edgeScore + sentenceScore + pairScore + arrowScore + fairnessScore + rtlBonus + sizeBonus;
}

/**
 * استراتژی ۱: سه ستون عادلانه و هم‌عرض از راست به چپ (آبی ← سبز ← قرمز)
 * هر فلش دقیقاً یک‌بار می‌شکند و کانال‌های افقی بدون تلاقی زیر برچسب‌ها چیده می‌شوند.
 */
function buildFairColumnsRTL(
  input: SolveInput,
  compact: boolean,
  verticalRatio: number
): SolvedCallout[] | null {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = W < 460 ? 10 : 16;
  const colGap = W < 460 ? 12 : 20;
  const colW = Math.floor((W - pad * 2 - colGap * 2) / 3);
  if (colW < 92) return null;

  const sBlue = measure('blue', colW, compact);
  const sGreen = measure('green', colW, compact);
  const sRed = measure('red', colW, compact);

  const maxH = Math.max(sBlue.height, sGreen.height, sRed.height);
  const channelTop = sentenceRect.top - 26;
  const freeHeight = channelTop - pad;
  if (freeHeight < maxH + 14) return null;

  // جایگاه عمودی بر اساس نسبت ارتفاع پیشنهادی برای یافتن پاک‌ترین نوار
  const bandTop = Math.max(
    pad,
    Math.min(channelTop - maxH - 12, pad + (freeHeight - maxH) * verticalRatio)
  );
  const bandCenterY = bandTop + maxH / 2;

  // ۳ ناحیه عادلانه از راست به چپ: آبی (راست)، سبز (وسط)، قرمز (چپ)
  const rightSlotRight = W - pad;
  const leftSlotLeft = pad;
  const midCenter = W / 2;

  const bRect: Rect = {
    left: rightSlotRight - sBlue.width,
    right: rightSlotRight,
    top: bandCenterY - sBlue.height / 2,
    bottom: bandCenterY + sBlue.height / 2,
  };
  const gRect: Rect = {
    left: midCenter - sGreen.width / 2,
    right: midCenter + sGreen.width / 2,
    top: bandCenterY - sGreen.height / 2,
    bottom: bandCenterY + sGreen.height / 2,
  };
  const rRect: Rect = {
    left: leftSlotLeft,
    right: leftSlotLeft + sRed.width,
    top: bandCenterY - sRed.height / 2,
    bottom: bandCenterY + sRed.height / 2,
  };

  // نقطه‌های مقصد روی لبه پایینی هر برچسب
  const ax = (wordRect.left + wordRect.right) / 2;
  const makeTargetX = (rect: Rect) => {
    const cx = (rect.left + rect.right) / 2;
    if (Math.abs(cx - ax) >= 16) return cx;
    // اگر کلمه دقیقاً زیر مرکز برچسب بود، نقطه اصابت را به سمتی جابه‌جا کن تا شکست L واضح باشد
    return ax <= W / 2
      ? Math.min(rect.right - 6, ax + 18)
      : Math.max(rect.left + 6, ax - 18);
  };

  const targets: Array<{ key: CalloutKey; rect: Rect; tx: number; align: 'left' | 'right' | 'center' }> = [
    { key: 'blue', rect: bRect, tx: makeTargetX(bRect), align: 'right' },
    { key: 'green', rect: gRect, tx: makeTargetX(gRect), align: 'center' },
    { key: 'red', rect: rRect, tx: makeTargetX(rRect), align: 'left' },
  ];

  // تخصیص ارتفاع کانال‌های افقی بدون هیچ تلاقی:
  // هرچه فلش دورتر از کلمه برود، کانال افقی‌اش پایین‌تر است.
  const baseChannelY = sentenceRect.top - 9;
  const stepY = 7;

  const channelMap = new Map<CalloutKey, number>();
  const orderedByDist = [...targets].sort(
    (a, b) => Math.abs(b.tx - ax) - Math.abs(a.tx - ax)
  );
  orderedByDist.forEach((t, idx) => {
    channelMap.set(t.key, baseChannelY - idx * stepY);
  });

  return targets.map((t) => {
    const chY = channelMap.get(t.key) ?? baseChannelY;
    const ox =
      Math.abs(t.tx - ax) < 12
        ? t.tx > ax
          ? t.tx - 14
          : t.tx + 14
        : ax;
    const pts: Point[] = [
      [ox, chY],
      [t.tx, chY],
      [t.tx, t.rect.bottom + 4],
    ];
    return buildSolved(specs[t.key], pts, t.rect, colW, compact, t.align);
  });
}

/**
 * استراتژی ۲: سه‌بال متوازن RTL (مناسب دسکتاپ/تبلت وقتی کلمه نزدیک مرکز است)
 * راست: آبی | بالا وسط: سبز | چپ: قرمز
 */
function buildTriWingRTL(
  input: SolveInput,
  compact: boolean
): SolvedCallout[] | null {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = 16;
  const ax = (wordRect.left + wordRect.right) / 2;
  if (W < 620 || ax < W * 0.3 || ax > W * 0.7) return null;

  const ay = Math.max(80, wordRect.top - 6);
  const gap = 9;

  const rightMaxW = Math.max(130, Math.min(280, Math.min(W * 0.27, W - ax - 38) - pad));
  const leftMaxW = Math.max(130, Math.min(280, Math.min(W * 0.27, ax - 38) - pad));
  const midMaxW = Math.min(340, W * 0.44);

  const sBlue = measure('blue', rightMaxW, compact);
  const sGreen = measure('green', midMaxW, compact);
  const sRed = measure('red', leftMaxW, compact);

  const safeBottom = sentenceRect.top - 18;
  const usable = Math.max(120, safeBottom - pad);
  const midY = Math.max(
    pad + sGreen.height + 28,
    Math.min(safeBottom - Math.max(sBlue.height, sRed.height) / 2 - 8, pad + usable * 0.64)
  );

  // راست: آبی
  const bLeft = Math.max(W - pad - sBlue.width, W * 0.72);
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
  const gY = pad + sGreen.height / 2 + 6;
  const gGoRight = ax <= W * 0.5;
  const gLeft = gGoRight
    ? Math.min(W - pad - sGreen.width, ax + 34)
    : Math.max(pad, ax - 34 - sGreen.width);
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
  const rRight = Math.min(pad + sRed.width, W * 0.28);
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
    buildSolved(specs.blue, bPts, bRect, rightMaxW, compact, 'left'),
    buildSolved(specs.green, gPts, gRect, midMaxW, compact, gGoRight ? 'left' : 'right'),
    buildSolved(specs.red, rPts, rRect, leftMaxW, compact, 'right'),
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
  gapY: number
): SolvedCallout[] {
  const { stageWidth: W, wordRect, sentenceRect, specs, measure } = input;
  const pad = W < 460 ? 10 : 16;
  const railStep = W < 420 ? 15 : 18;
  const channelStep = 7;
  const goRight = direction === 'right';

  const axRaw = (wordRect.left + wordRect.right) / 2;
  const safeBottom = sentenceRect.top - 10;

  // آبی بیرونی‌ترین و بالاترین، سپس سبز، سپس قرمز داخلی‌ترین و پایین‌ترین
  const yBlue = safeBottom;
  const yGreen = yBlue - channelStep;
  const yRed = yGreen - channelStep;

  const xBlue = goRight ? W - pad - 4 : pad + 4;
  const xGreen = goRight ? xBlue - railStep : xBlue + railStep;
  const xRed = goRight ? xGreen - railStep : xGreen + railStep;

  const clampOrigin = (targetX: number) =>
    goRight ? Math.min(axRaw, targetX - 18) : Math.max(axRaw, targetX + 18);

  const maxWBlue = Math.max(110, W - pad * 2);
  const maxWGreen = Math.max(110, goRight ? xBlue - 8 - pad : W - pad - (xBlue + 8));
  const maxWRed = Math.max(110, goRight ? xGreen - 8 - pad : W - pad - (xGreen + 8));

  const sBlue = measure('blue', maxWBlue, compact);
  const sGreen = measure('green', maxWGreen, compact);
  const sRed = measure('red', maxWRed, compact);

  const bottomLimit = yRed - (compact ? 12 : 16);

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

  return [
    buildSolved(specs.blue, [[clampOrigin(xBlue), yBlue], [tBlue, yBlue], [tBlue, bRect.bottom + 4]], bRect, maxWBlue, compact, align),
    buildSolved(specs.green, [[clampOrigin(xGreen), yGreen], [tGreen, yGreen], [tGreen, gRect.bottom + 4]], gRect, maxWGreen, compact, align),
    buildSolved(specs.red, [[clampOrigin(xRed), yRed], [tRed, yRed], [tRed, rRect.bottom + 4]], rRect, maxWRed, compact, align),
  ];
}

/**
 * موتور اصلی احراز و انتخاب عادلانه پاک‌ترین ناحیه:
 * تمام کاندیداها را با اندازه‌های واقعی DOM می‌سنجد،
 * هر کاندیدا را با ۴ شرط بدون برخورد احراز می‌کند،
 * سپس به تمام کاندیداهای سالم امتیاز «پاک‌ترین و عادلانه‌ترین فضا» می‌دهد و بهترین را برمی‌گزیند.
 */
export function solveCalloutLayout(input: SolveInput): SolveResult {
  const { stageWidth: W, stageHeight: H, wordRect, sentenceRect } = input;
  const pad = W < 460 ? 10 : 14;
  const viewport: Rect = {
    left: pad - 2,
    top: 4,
    right: W - pad + 2,
    bottom: Math.max(40, sentenceRect.top - 2),
  };
  const sentenceForbidden: Rect = {
    left: 0,
    top: sentenceRect.top - 4,
    right: W,
    bottom: H,
  };

  const ax = (wordRect.left + wordRect.right) / 2;
  const preferredDir: 'right' | 'left' = ax <= W * 0.5 ? 'right' : 'left';
  const alternateDir: 'right' | 'left' = preferredDir === 'right' ? 'left' : 'right';

  const candidates: Array<{ name: string; build: () => SolvedCallout[] | null }> = [
    // سه ستون عادلانه از راست به چپ در ارتفاع‌های مختلف فضای سفید
    { name: 'fair-cols-mid', build: () => buildFairColumnsRTL(input, false, 0.42) },
    { name: 'fair-cols-top', build: () => buildFairColumnsRTL(input, false, 0.16) },
    { name: 'fair-cols-low', build: () => buildFairColumnsRTL(input, false, 0.68) },
    { name: 'fair-cols-compact', build: () => buildFairColumnsRTL(input, true, 0.35) },
  ];

  if (W >= 620) {
    candidates.push(
      { name: 'tri-wing-rtl', build: () => buildTriWingRTL(input, false) },
      { name: 'tri-wing-rtl-compact', build: () => buildTriWingRTL(input, true) }
    );
  }

  candidates.push(
    { name: `stair-rtl-${preferredDir}`, build: () => buildNestedStaircaseRTL(input, preferredDir, false, 18) },
    { name: `stair-rtl-${alternateDir}`, build: () => buildNestedStaircaseRTL(input, alternateDir, false, 18) },
    { name: `stair-rtl-${preferredDir}-tight`, build: () => buildNestedStaircaseRTL(input, preferredDir, false, 11) },
    { name: `stair-rtl-${preferredDir}-compact`, build: () => buildNestedStaircaseRTL(input, preferredDir, true, 10) },
    { name: `stair-rtl-${alternateDir}-compact`, build: () => buildNestedStaircaseRTL(input, alternateDir, true, 10) }
  );

  let best: SolveResult | null = null;
  let fallback: SolvedCallout[] | null = null;
  let fallbackName = 'fallback';

  for (const c of candidates) {
    const items = c.build();
    if (!items) continue;
    if (!fallback) {
      fallback = items;
      fallbackName = c.name;
    }
    if (!verifyLayout(items, viewport, sentenceForbidden)) continue;
    const score = scoreLayout(items, viewport, sentenceForbidden, W);
    if (!best || score > best.score) {
      best = { items, strategy: c.name, score, verifiedClean: true };
    }
  }

  if (best) return best;

  const clamped = (fallback ?? buildNestedStaircaseRTL(input, preferredDir, true, 6)).map(
    (it) => {
      const h = it.rect.bottom - it.rect.top;
      const w = it.rect.right - it.rect.left;
      const top = Math.max(4, Math.min(it.rect.top, Math.max(4, sentenceRect.top - 22 - h)));
      const left = Math.max(pad, Math.min(it.rect.left, W - pad - w));
      return {
        ...it,
        rect: { left, top, right: left + w, bottom: top + h },
      };
    }
  );

  return { items: clamped, strategy: fallbackName, score: -1, verifiedClean: false };
}
