export type RevealMode = 'buttons' | 'touch';
export type NavPosition = 'center' | 'sides';
export type NavSideLayout = 'horizontal' | 'vertical';
export type BottomTextSizeMode = 'auto-max' | 'compact' | 'pinch';

export const MIN_PINCH_SCALE = 0.35;
export const MAX_PINCH_SCALE = 5.0;
export const DEFAULT_PINCH_SCALE = 1.0;

export function clampPinchScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PINCH_SCALE;
  return Math.min(MAX_PINCH_SCALE, Math.max(MIN_PINCH_SCALE, value));
}

export interface StudyColors {
  arabicText: string;
  meaningText: string;
  noteText: string;
  studyBg: string;
}

export interface StudySettings {
  allowSimultaneous: boolean;
  meaningScrollable: boolean;
  revealMode: RevealMode;
  navPosition: NavPosition;
  navSideLayout: NavSideLayout;
  bottomTextSizeMode: BottomTextSizeMode;
  bottomPinchScale: number;
  colors: StudyColors;
}

export const DEFAULT_STUDY_COLORS: StudyColors = {
  arabicText: '#16388f',
  meaningText: '#991b1b',
  noteText: '#1e48b3',
  studyBg: '#ffffff',
};

export const DEFAULT_STUDY_SETTINGS: StudySettings = {
  allowSimultaneous: false,
  meaningScrollable: true,
  revealMode: 'buttons',
  navPosition: 'center',
  navSideLayout: 'horizontal',
  bottomTextSizeMode: 'auto-max',
  bottomPinchScale: DEFAULT_PINCH_SCALE,
  colors: { ...DEFAULT_STUDY_COLORS },
};

const SETTINGS_STORAGE_KEY = 'ansah_study_settings_v1';
const LEGACY_SIMULTANEOUS_KEY = 'ansah_simultaneous_meaning_note_v1';

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function isDarkHexColor(hex: string): boolean {
  if (!isValidHex(hex)) return false;
  const clean = hex.slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.48;
}

export function loadStudySettings(): StudySettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      const legacySim = window.localStorage.getItem(LEGACY_SIMULTANEOUS_KEY) === 'true';
      return {
        ...DEFAULT_STUDY_SETTINGS,
        allowSimultaneous: legacySim,
        colors: { ...DEFAULT_STUDY_COLORS },
      };
    }

    const parsed = JSON.parse(raw) as Partial<StudySettings> & {
      colors?: Partial<StudyColors>;
    };

    const colors: StudyColors = {
      arabicText: isValidHex(parsed.colors?.arabicText)
        ? parsed.colors.arabicText.trim()
        : DEFAULT_STUDY_COLORS.arabicText,
      meaningText: isValidHex(parsed.colors?.meaningText)
        ? parsed.colors.meaningText.trim()
        : DEFAULT_STUDY_COLORS.meaningText,
      noteText: isValidHex(parsed.colors?.noteText)
        ? parsed.colors.noteText.trim()
        : DEFAULT_STUDY_COLORS.noteText,
      studyBg: isValidHex(parsed.colors?.studyBg)
        ? parsed.colors.studyBg.trim()
        : DEFAULT_STUDY_COLORS.studyBg,
    };

    const bottomTextSizeMode: BottomTextSizeMode =
      parsed.bottomTextSizeMode === 'compact' ||
      parsed.bottomTextSizeMode === 'pinch' ||
      parsed.bottomTextSizeMode === 'auto-max'
        ? parsed.bottomTextSizeMode
        : DEFAULT_STUDY_SETTINGS.bottomTextSizeMode;

    return {
      allowSimultaneous:
        typeof parsed.allowSimultaneous === 'boolean'
          ? parsed.allowSimultaneous
          : DEFAULT_STUDY_SETTINGS.allowSimultaneous,
      meaningScrollable:
        typeof parsed.meaningScrollable === 'boolean'
          ? parsed.meaningScrollable
          : DEFAULT_STUDY_SETTINGS.meaningScrollable,
      revealMode: parsed.revealMode === 'touch' ? 'touch' : 'buttons',
      navPosition: parsed.navPosition === 'sides' ? 'sides' : 'center',
      navSideLayout:
        parsed.navSideLayout === 'vertical' ? 'vertical' : 'horizontal',
      bottomTextSizeMode,
      bottomPinchScale:
        typeof parsed.bottomPinchScale === 'number'
          ? clampPinchScale(parsed.bottomPinchScale)
          : DEFAULT_PINCH_SCALE,
      colors,
    };
  } catch {
    return {
      ...DEFAULT_STUDY_SETTINGS,
      colors: { ...DEFAULT_STUDY_COLORS },
    };
  }
}

export function saveStudySettings(settings: StudySettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
