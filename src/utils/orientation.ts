export type LandscapeSide = 'right' | 'left';

export const LANDSCAPE_SIDE_KEY = 'ansah_landscape_side_v1';

export function loadLandscapeSide(): LandscapeSide {
  try {
    return window.localStorage.getItem(LANDSCAPE_SIDE_KEY) === 'left'
      ? 'left'
      : 'right';
  } catch {
    return 'right';
  }
}

export function saveLandscapeSide(side: LandscapeSide): void {
  try {
    window.localStorage.setItem(LANDSCAPE_SIDE_KEY, side);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * جهت چرخش CSS در حالت افقی اجباری:
 * +1 برای rotate(90deg) (landscape-primary)
 * -1 برای rotate(-90deg) (landscape-secondary / افقی برعکس)
 */
export function getCssRotateSign(): 1 | -1 {
  if (typeof document === 'undefined') return 1;
  return document.documentElement.dataset.ansahRotateDir === '-90' ? -1 : 1;
}

export function setCssRotateSign(side: LandscapeSide): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.ansahRotateDir = side === 'left' ? '-90' : '90';
}
