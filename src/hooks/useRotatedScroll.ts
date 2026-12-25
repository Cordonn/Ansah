import { RefObject, useEffect } from 'react';
import { getCssRotateSign } from '../utils/orientation';

/**
 * فعال‌سازی اسکرول لمسی عمودی داخل لایه‌ای که با CSS `rotate(90deg)` چرخانده شده است.
 * در چرخش ۹۰ درجه ساعتگرد، جهت عمودی دیداری برابر با محور X فیزیکی صفحه‌لمسی است
 * (کشیدن انگشت به سمت بالای دیداری = افزایش clientX = افزایش scrollTop).
 */
export function useRotatedScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  enabled: boolean,
  reattachKey?: unknown
): void {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;

    let active = false;
    let dragging = false;
    let suppressNextClick = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        active = false;
        dragging = false;
        return;
      }
      const target = e.target as HTMLElement | null;
      // اجازه می‌دهیم کنترل‌های بومی مثل input[type=color] و range بدون تداخل کار کنند
      if (target && target.closest('input[type="color"], input[type="range"]')) {
        active = false;
        dragging = false;
        return;
      }
      const t = e.touches[0];
      active = true;
      dragging = false;
      startX = t.clientX;
      startY = t.clientY;
      lastX = t.clientX;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active) return;
      if (e.touches.length !== 1) {
        active = false;
        dragging = false;
        return;
      }
      if (el.scrollHeight <= el.clientHeight + 1) return;

      const t = e.touches[0];
      const totalDx = t.clientX - startX;
      const totalDy = t.clientY - startY;

      if (!dragging) {
        if (Math.abs(totalDx) < 5 && Math.abs(totalDy) < 5) return;
        // فقط وقتی حرکت در جهت عمودی دیداری (محور X فیزیکی) غالب است، اسکرول را در دست می‌گیریم
        if (Math.abs(totalDx) < Math.abs(totalDy) * 0.8) {
          active = false;
          return;
        }
        dragging = true;
      }

      const stepDx = (t.clientX - lastX) * getCssRotateSign();
      lastX = t.clientX;

      const prevTop = el.scrollTop;
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight);
      const nextTop = Math.min(maxTop, Math.max(0, prevTop + stepDx));
      el.scrollTop = nextTop;

      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const onTouchEnd = () => {
      if (dragging) {
        suppressNextClick = true;
        window.setTimeout(() => {
          suppressNextClick = false;
        }, 120);
      }
      active = false;
      dragging = false;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!suppressNextClick) return;
      suppressNextClick = false;
      e.preventDefault();
      e.stopPropagation();
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('click', onClickCapture, true);

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('click', onClickCapture, true);
    };
  }, [ref, enabled, reattachKey]);
}
