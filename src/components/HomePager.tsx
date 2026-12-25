import { ReactNode, useRef, useState } from 'react';
import { getCssRotateSign } from '../utils/orientation';

export type HomeSection = 'ansah' | 'aslah';

interface HomePagerProps {
  activeSection: HomeSection;
  onSectionChange: (section: HomeSection) => void;
  isCssRotated?: boolean;
  ansahPanel: ReactNode;
  aslahPanel: ReactNode;
}

/**
 * جابه‌جایی افقی صفحه‌ای بین «انسه» (صفحه پیش‌فرض) و «اصلح» (در سمت راست).
 * کاربر با کشیدن انگشت به چپ وارد بخش سمت راست (اصلح) می‌شود و با کشیدن به راست برمی‌گردد.
 * در حالت CSS rotate(90deg) نیز محور لمسی به‌طور خودکار نگاشت می‌شود.
 */
export function HomePager({
  activeSection,
  onSectionChange,
  isCssRotated = false,
  ansahPanel,
  aslahPanel,
}: HomePagerProps) {
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [dragging, setDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const startAxisRef = useRef<number | null>(null);
  const startCrossRef = useRef<number | null>(null);
  const lockedRef = useRef<'horizontal' | 'vertical' | null>(null);

  const isDialogOpen = () => {
    const el = containerRef.current;
    return Boolean(el && el.querySelector('[role="dialog"]'));
  };

  const getCoords = (touch: { clientX: number; clientY: number }) => {
    // در چرخش ۹۰ درجه ساعتگرد، راست-به-چپ دیداری برابر با کاهش clientY است (در -۹۰ برعکس)
    if (isCssRotated) {
      const sign = getCssRotateSign();
      return { axis: touch.clientY * sign, cross: touch.clientX * sign };
    }
    return { axis: touch.clientX, cross: touch.clientY };
  };

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1 || isDialogOpen()) {
      startAxisRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target && target.closest('input, textarea, select, [role="dialog"]')) {
      startAxisRef.current = null;
      return;
    }
    const { axis, cross } = getCoords(e.touches[0]);
    startAxisRef.current = axis;
    startCrossRef.current = cross;
    lockedRef.current = null;
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (startAxisRef.current === null || startCrossRef.current === null) return;
    if (e.touches.length !== 1) {
      startAxisRef.current = null;
      setDragging(false);
      setDragOffsetPx(0);
      return;
    }
    const t = e.touches[0];
    const sign = getCssRotateSign();
    const axis = isCssRotated ? t.clientY * sign : t.clientX;
    const cross = isCssRotated ? t.clientX * sign : t.clientY;
    const deltaAxis = axis - startAxisRef.current;
    const deltaCross = cross - startCrossRef.current;

    if (lockedRef.current === null) {
      if (Math.abs(deltaAxis) < 10 && Math.abs(deltaCross) < 10) return;
      if (Math.abs(deltaAxis) > Math.abs(deltaCross) * 1.15) {
        lockedRef.current = 'horizontal';
        setDragging(true);
      } else {
        lockedRef.current = 'vertical';
        startAxisRef.current = null;
        return;
      }
    }

    if (lockedRef.current === 'horizontal') {
      // مقاومت کشسانی ملایم در لبه‌های ابتدا و انتها
      let next = deltaAxis;
      if (activeSection === 'ansah' && next > 0) next *= 0.25;
      if (activeSection === 'aslah' && next < 0) next *= 0.25;
      setDragOffsetPx(next);
    }
  };

  const onTouchEnd = () => {
    if (lockedRef.current === 'horizontal') {
      const width = containerRef.current?.clientWidth || 360;
      const threshold = Math.min(72, width * 0.18);
      if (activeSection === 'ansah' && dragOffsetPx < -threshold) {
        onSectionChange('aslah');
      } else if (activeSection === 'aslah' && dragOffsetPx > threshold) {
        onSectionChange('ansah');
      }
    }
    startAxisRef.current = null;
    startCrossRef.current = null;
    lockedRef.current = null;
    setDragging(false);
    setDragOffsetPx(0);
  };

  // dir="ltr" باعث می‌شود صفحه ۰ (انسه) در چپ و صفحه ۱ (اصلح) در راست باشند؛
  // با کشیدن به چپ (delta < 0) محور translateX به -50% می‌رود و صفحه راست (اصلح) وارد می‌شود.
  const baseTranslate = activeSection === 'aslah' ? '-50%' : '0%';
  const trackTransform = dragging
    ? `translate3d(calc(${baseTranslate} + ${dragOffsetPx}px), 0, 0)`
    : `translate3d(${baseTranslate}, 0, 0)`;

  return (
    <div
      ref={containerRef}
      dir="ltr"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      className="relative h-full w-full overflow-hidden"
    >
      <div
        style={{
          transform: trackTransform,
          transition: dragging
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="flex h-full w-[200%] will-change-transform"
      >
        <div dir="rtl" className="h-full w-1/2 shrink-0 overflow-hidden">
          {ansahPanel}
        </div>
        <div dir="rtl" className="h-full w-1/2 shrink-0 overflow-hidden">
          {aslahPanel}
        </div>
      </div>

      {/* نشانگر ظریف پایین صفحه منطبق با جهت واقعی صفحات: انسه (چپ) ↔ اصلح (راست) */}
      <nav
        dir="ltr"
        aria-label="بخش‌های اصلی"
        className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex items-center justify-center"
      >
        <div className="pointer-events-auto inline-flex items-center gap-4 rounded-full bg-[#08153d]/55 px-4 py-1 text-xs font-medium text-white/75 backdrop-blur-[3px]">
          <button
            type="button"
            onClick={() => onSectionChange('ansah')}
            aria-current={activeSection === 'ansah' ? 'page' : undefined}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'ansah'
                ? 'font-bold text-[#f5e3a4] underline decoration-[#d8b44c] decoration-2 underline-offset-4'
                : 'text-white/70 hover:text-white'
            }`}
          >
            انسه
          </button>
          <span className="text-white/30" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onSectionChange('aslah')}
            aria-current={activeSection === 'aslah' ? 'page' : undefined}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              activeSection === 'aslah'
                ? 'font-bold text-[#f5e3a4] underline decoration-[#d8b44c] decoration-2 underline-offset-4'
                : 'text-white/70 hover:text-white'
            }`}
          >
            اصلح
          </button>
        </div>
      </nav>
    </div>
  );
}
