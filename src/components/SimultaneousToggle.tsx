interface SimultaneousToggleProps {
  enabled: boolean;
  onToggle: (next: boolean) => void;
}

export function SimultaneousToggle({
  enabled,
  onToggle,
}: SimultaneousToggleProps) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 text-right">
        <span className="block text-xs font-bold text-[#16388f]">
          همزمانی معنا و نکته
        </span>
        <span className="mt-0.5 block text-[11px] leading-snug text-[#4560a3]">
          {enabled
            ? 'فعال: هر دو می‌توانند همزمان با اندازه جمع‌وجور نمایش داده شوند.'
            : 'غیرفعال: هر بار فقط یکی با اندازه بزرگ‌تر نمایش داده می‌شود.'}
        </span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="همزمانی معنا و نکته"
        onClick={() => onToggle(!enabled)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16388f]/40 ${
          enabled
            ? 'border-[#16388f] bg-[#16388f]'
            : 'border-[#b9c8e8] bg-[#dbe4f5]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow-sm transition-all duration-200 ${
            enabled ? 'left-[22px]' : 'left-[2px]'
          }`}
        />
      </button>
    </div>
  );
}
