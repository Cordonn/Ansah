import { RotateCcw } from 'lucide-react';
import { toPersianDigits } from '../data/topics';
import {
  BottomTextSizeMode,
  DEFAULT_PINCH_SCALE,
  DEFAULT_STUDY_COLORS,
  StudyColors,
  StudySettings,
} from '../types/studySettings';

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 text-right">
        <span className="block text-xs font-bold text-[#16388f]">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-snug text-[#4560a3]">
          {description}
        </span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]/40 ${
          checked
            ? 'border-[#16388f] bg-[#16388f]'
            : 'border-[#b9c8e8] bg-[#dbe4f5]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-all duration-200 ${
            checked ? 'left-[22px]' : 'left-[2px]'
          }`}
        />
      </button>
    </div>
  );
}

interface ColorRowProps {
  label: string;
  value: string;
  swatches: string[];
  onChange: (hex: string) => void;
}

function ColorRow({ label, value, swatches, onChange }: ColorRowProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="shrink-0 text-xs font-medium text-[#16388f]">{label}</span>
      <div className="flex items-center gap-1.5">
        {swatches.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onChange(hex)}
              aria-label={`${label}: ${hex}`}
              aria-pressed={active}
              style={{ backgroundColor: hex }}
              className={`h-5 w-5 shrink-0 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                active
                  ? 'border-[#16388f] ring-2 ring-[#16388f]/40'
                  : 'border-[#cbd5e1]'
              }`}
            />
          );
        })}
        <label
          title="انتخاب رنگ دلخواه"
          className="relative inline-flex h-6 w-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-[#cddaf2]"
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`انتخاب رنگ دلخواه برای ${label}`}
            className="h-full w-full cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
      </div>
    </div>
  );
}

const ARABIC_SWATCHES = ['#16388f', '#0f172a', '#7f1d1d', '#14532d', '#f8fafc'];
const MEANING_SWATCHES = ['#991b1b', '#16388f', '#15803d', '#9a3412', '#fde68a'];
const NOTE_SWATCHES = ['#1e48b3', '#0f766e', '#6d28d9', '#475569', '#93c5fd'];
const BG_SWATCHES = ['#ffffff', '#fdf8ef', '#f1f5f9', '#0f172a', '#1e1b2e'];

interface SettingsModalContentProps {
  settings: StudySettings;
  isLandscape?: boolean;
  onChange: (next: StudySettings) => void;
}

const SIZE_MODE_OPTIONS: { value: BottomTextSizeMode; label: string }[] = [
  { value: 'auto-max', label: 'بزرگترین' },
  { value: 'compact', label: 'جمع‌وجور' },
  { value: 'pinch', label: 'دو انگشتی' },
];

export function SettingsModalContent({
  settings,
  isLandscape = false,
  onChange,
}: SettingsModalContentProps) {
  const update = (patch: Partial<StudySettings>) =>
    onChange({ ...settings, ...patch });

  const updateColor = (key: keyof StudyColors, hex: string) =>
    onChange({
      ...settings,
      colors: { ...settings.colors, [key]: hex },
    });

  const colorsModified =
    settings.colors.arabicText.toLowerCase() !== DEFAULT_STUDY_COLORS.arabicText ||
    settings.colors.meaningText.toLowerCase() !== DEFAULT_STUDY_COLORS.meaningText ||
    settings.colors.noteText.toLowerCase() !== DEFAULT_STUDY_COLORS.noteText ||
    settings.colors.studyBg.toLowerCase() !== DEFAULT_STUDY_COLORS.studyBg;

  const pinchPercent = Math.round(settings.bottomPinchScale * 100);
  const pinchModified = Math.abs(settings.bottomPinchScale - DEFAULT_PINCH_SCALE) > 0.01;

  return (
    <div
      className={`text-right ${
        isLandscape ? 'grid grid-cols-2 items-start gap-2.5' : 'space-y-4'
      }`}
    >
      {/* بخش ۱: معنا و نکته */}
      <section className="space-y-3 rounded-xl border border-[#e6edf9] bg-[#f8faff] p-3">
        <h3 className="text-[11px] font-bold text-[#4560a3]">معنا و نکته</h3>

        {/* نحوه نمایش: دکمه‌ای یا لمسی */}
        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#16388f]">
            نحوه نمایش معنا و نکته
          </span>
          <div
            role="group"
            aria-label="نحوه نمایش معنا و نکته"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#e6edf9] p-0.5"
          >
            <button
              type="button"
              onClick={() => update({ revealMode: 'buttons' })}
              aria-pressed={settings.revealMode === 'buttons'}
              className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                settings.revealMode === 'buttons'
                  ? 'bg-[#16388f] text-white shadow-xs'
                  : 'text-[#4560a3] hover:text-[#16388f]'
              }`}
            >
              دکمه‌ای
            </button>
            <button
              type="button"
              onClick={() => update({ revealMode: 'touch' })}
              aria-pressed={settings.revealMode === 'touch'}
              className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                settings.revealMode === 'touch'
                  ? 'bg-[#16388f] text-white shadow-xs'
                  : 'text-[#4560a3] hover:text-[#16388f]'
              }`}
            >
              لمسی
            </button>
          </div>
          {settings.revealMode === 'touch' && (
            <p className="text-[10.5px] leading-snug text-[#4560a3]">
              دکمه‌های معنا و نکته مخفی می‌شوند؛ با لمس اول پایین صفحه «معنا»، با لمس دوم «نکته» و با لمس بعدی دوباره «معنا» نمایش داده می‌شود.
            </p>
          )}
        </div>

        <div className="border-t border-[#e6edf9] pt-2.5">
          <ToggleRow
            label="همزمانی معنا و نکته"
            description={
              settings.allowSimultaneous
                ? 'فعال: در حالت دکمه‌ای هر دو همزمان و کوچک‌تر نشان داده می‌شوند.'
                : 'غیرفعال: هر بار فقط یکی و با اندازه بزرگ‌تر نشان داده می‌شود.'
            }
            checked={settings.allowSimultaneous}
            onChange={(next) => update({ allowSimultaneous: next })}
          />
        </div>

        <div className="space-y-1.5 border-t border-[#e6edf9] pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#16388f]">
              اندازه متن نوار پایین
            </span>
            {settings.bottomTextSizeMode === 'pinch' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-semibold text-[#4560a3] tabular-nums">
                  {toPersianDigits(pinchPercent)}٪
                </span>
                <button
                  type="button"
                  disabled={!pinchModified}
                  onClick={() => update({ bottomPinchScale: DEFAULT_PINCH_SCALE })}
                  className="inline-flex cursor-pointer items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[#16388f] transition-colors hover:bg-[#e6edf9] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>۱۰۰٪</span>
                </button>
              </div>
            )}
          </div>
          <div
            role="group"
            aria-label="اندازه متن نوار پایین"
            className="grid grid-cols-3 gap-1 rounded-lg bg-[#e6edf9] p-0.5"
          >
            {SIZE_MODE_OPTIONS.map((opt) => {
              const active = settings.bottomTextSizeMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ bottomTextSizeMode: opt.value })}
                  aria-pressed={active}
                  className={`h-8 cursor-pointer rounded-md px-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#16388f] text-white shadow-xs'
                      : 'text-[#4560a3] hover:text-[#16388f]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[10.5px] leading-snug text-[#4560a3]">
            {settings.bottomTextSizeMode === 'auto-max'
              ? 'متن پایین در هر حالتی خودکار به بزرگ‌ترین اندازه ممکن تنظیم می‌شود.'
              : settings.bottomTextSizeMode === 'compact'
                ? 'اندازه ثابت و جمع‌وجور قبلی برای معنا و نکته اعمال می‌شود.'
                : 'روی متن نوار پایین با دو انگشت نزدیک یا دور کنید (پینچ) تا به هر اندازه دلخواه کوچک یا بزرگ شود.'}
          </p>
        </div>

        <div className="border-t border-[#e6edf9] pt-2.5">
          <ToggleRow
            label="اسکرول نوار معنی و نکته"
            description={
              settings.meaningScrollable
                ? 'فعال: برای متن‌های طولانی داخل نوار معنی بالا و پایین بروید.'
                : 'غیرفعال: متن معنا و نکته کامل و بدون اسکرول داخلی نمایش داده می‌شود.'
            }
            checked={settings.meaningScrollable}
            onChange={(next) => update({ meaningScrollable: next })}
          />
        </div>
      </section>

      <div className={isLandscape ? 'space-y-2.5' : 'space-y-4'}>
      {/* بخش ۲: جایگاه دکمه‌های ناوبری */}
      <section className="space-y-3 rounded-xl border border-[#e6edf9] bg-[#f8faff] p-3">
        <h3 className="text-[11px] font-bold text-[#4560a3]">
          دکمه‌های جلو، عقب، اول و آخر
        </h3>

        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#16388f]">
            محل قرارگیری در نوار پایین
          </span>
          <div
            role="group"
            aria-label="محل قرارگیری دکمه‌های جابه‌جایی"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#e6edf9] p-0.5"
          >
            <button
              type="button"
              onClick={() => update({ navPosition: 'center' })}
              aria-pressed={settings.navPosition === 'center'}
              className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                settings.navPosition === 'center'
                  ? 'bg-[#16388f] text-white shadow-xs'
                  : 'text-[#4560a3] hover:text-[#16388f]'
              }`}
            >
              وسط
            </button>
            <button
              type="button"
              onClick={() => update({ navPosition: 'sides' })}
              aria-pressed={settings.navPosition === 'sides'}
              className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                settings.navPosition === 'sides'
                  ? 'bg-[#16388f] text-white shadow-xs'
                  : 'text-[#4560a3] hover:text-[#16388f]'
              }`}
            >
              کناره‌ها
            </button>
          </div>
        </div>

        {settings.navPosition === 'sides' && (
          <div className="space-y-1.5 border-t border-[#e6edf9] pt-2.5">
            <span className="block text-xs font-bold text-[#16388f]">
              چیدمان دکمه‌های کناره
            </span>
            <div
              role="group"
              aria-label="چیدمان دکمه‌های کناره"
              className="grid grid-cols-2 gap-1 rounded-lg bg-[#e6edf9] p-0.5"
            >
              <button
                type="button"
                onClick={() => update({ navSideLayout: 'horizontal' })}
                aria-pressed={settings.navSideLayout === 'horizontal'}
                className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                  settings.navSideLayout === 'horizontal'
                    ? 'bg-[#16388f] text-white shadow-xs'
                    : 'text-[#4560a3] hover:text-[#16388f]'
                }`}
              >
                افقی (کنار هم)
              </button>
              <button
                type="button"
                onClick={() => update({ navSideLayout: 'vertical' })}
                aria-pressed={settings.navSideLayout === 'vertical'}
                className={`h-8 cursor-pointer rounded-md text-xs font-semibold transition-colors ${
                  settings.navSideLayout === 'vertical'
                    ? 'bg-[#16388f] text-white shadow-xs'
                    : 'text-[#4560a3] hover:text-[#16388f]'
                }`}
              >
                عمودی (روی هم)
              </button>
            </div>
          </div>
        )}
      </section>

      {/* بخش ۳: رنگ‌ها */}
      <section className="space-y-2.5 rounded-xl border border-[#e6edf9] bg-[#f8faff] p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-bold text-[#4560a3]">رنگ‌ها</h3>
          <button
            type="button"
            disabled={!colorsModified}
            onClick={() =>
              update({ colors: { ...DEFAULT_STUDY_COLORS } })
            }
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium text-[#16388f] transition-colors hover:bg-[#e6edf9] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>پیش‌فرض</span>
          </button>
        </div>

        <ColorRow
          label="متن عربی"
          value={settings.colors.arabicText}
          swatches={ARABIC_SWATCHES}
          onChange={(hex) => updateColor('arabicText', hex)}
        />
        <ColorRow
          label="معنی"
          value={settings.colors.meaningText}
          swatches={MEANING_SWATCHES}
          onChange={(hex) => updateColor('meaningText', hex)}
        />
        <ColorRow
          label="نکته"
          value={settings.colors.noteText}
          swatches={NOTE_SWATCHES}
          onChange={(hex) => updateColor('noteText', hex)}
        />
        <ColorRow
          label="پس‌زمینه مطالعه"
          value={settings.colors.studyBg}
          swatches={BG_SWATCHES}
          onChange={(hex) => updateColor('studyBg', hex)}
        />
      </section>
      </div>
    </div>
  );
}
