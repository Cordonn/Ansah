/**
 * خطوط طلایی معماری عربی روی پس‌زمینه آبی برنامه
 */
export function ArabicGoldBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* طاق‌های قوسی نوک‌تیز عربی در بالای صفحه */}
      <svg
        viewBox="0 0 1200 260"
        preserveAspectRatio="xMidYMin slice"
        className="h-[220px] w-full sm:h-[260px]"
      >
        <g
          fill="none"
          stroke="#d8b44c"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.34"
        >
          {/* نوار هندسی باریک بالایی */}
          <line x1="0" y1="16" x2="1200" y2="16" strokeWidth="1" opacity="0.7" />
          <line x1="0" y1="26" x2="1200" y2="26" strokeWidth="0.7" opacity="0.45" />

          {/* طاق اصلی مرکزی */}
          <path d="M 380 260 L 380 128 Q 380 62 600 28 Q 820 62 820 128 L 820 260" />
          <path
            d="M 402 260 L 402 134 Q 402 78 600 46 Q 798 78 798 134 L 798 260"
            strokeWidth="0.85"
            opacity="0.7"
          />

          {/* ستاره هشت‌پر عربی بالای طاق مرکزی */}
          <g transform="translate(600, 38) scale(0.75)">
            <rect x="-11" y="-11" width="22" height="22" />
            <rect x="-11" y="-11" width="22" height="22" transform="rotate(45)" />
            <circle cx="0" cy="0" r="4" />
          </g>

          {/* طاق‌های جانبی راست و چپ */}
          <path d="M 40 260 L 40 156 Q 40 100 185 68 Q 330 100 330 156 L 330 260" opacity="0.75" />
          <path d="M 60 260 L 60 162 Q 60 112 185 84 Q 310 112 310 162 L 310 260" strokeWidth="0.8" opacity="0.5" />

          <path d="M 870 260 L 870 156 Q 870 100 1015 68 Q 1160 100 1160 156 L 1160 260" opacity="0.75" />
          <path d="M 890 260 L 890 162 Q 890 112 1015 84 Q 1140 112 1140 162 L 1140 260" strokeWidth="0.8" opacity="0.5" />

          {/* گره‌چینی لوزی ظریف روی نوار بالا */}
          {Array.from({ length: 15 }).map((_, i) => {
            const x = i * 84 + 12;
            return (
              <path
                key={i}
                d={`M ${x} 21 L ${x + 12} 14 L ${x + 24} 21 L ${x + 12} 28 Z`}
                strokeWidth="0.8"
                opacity="0.55"
              />
            );
          })}
        </g>
      </svg>

      {/* خطوط هندسی ظریف در طرفین راست و چپ */}
      <svg
        viewBox="0 0 120 600"
        className="absolute top-52 right-0 hidden h-[480px] w-[96px] opacity-25 md:block"
      >
        <g fill="none" stroke="#d8b44c" strokeWidth="1">
          <line x1="92" y1="0" x2="92" y2="600" />
          <line x1="78" y1="0" x2="78" y2="600" strokeWidth="0.6" />
          {[60, 180, 300, 420, 540].map((y) => (
            <g key={y} transform={`translate(50, ${y})`}>
              <rect x="-14" y="-14" width="28" height="28" />
              <rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" />
              <circle cx="0" cy="0" r="5" />
            </g>
          ))}
        </g>
      </svg>

      <svg
        viewBox="0 0 120 600"
        className="absolute top-52 left-0 hidden h-[480px] w-[96px] opacity-25 md:block"
      >
        <g fill="none" stroke="#d8b44c" strokeWidth="1">
          <line x1="28" y1="0" x2="28" y2="600" />
          <line x1="42" y1="0" x2="42" y2="600" strokeWidth="0.6" />
          {[60, 180, 300, 420, 540].map((y) => (
            <g key={y} transform={`translate(70, ${y})`}>
              <rect x="-14" y="-14" width="28" height="28" />
              <rect x="-14" y="-14" width="28" height="28" transform="rotate(45)" />
              <circle cx="0" cy="0" r="5" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/**
 * تصویر پایین صفحه ابتدایی:
 * نقاشی خانه‌های قدیمی عربی و نخل‌ها با خط‌های طلایی که داخلشان با رنگ زرشکی پر شده است.
 */
export function ArabicBottomMural() {
  const renderPalm = (
    x: number,
    baseY: number,
    scale: number,
    lean: number,
    key: string
  ) => (
    <g
      key={key}
      transform={`translate(${x}, ${baseY}) scale(${scale})`}
      fill="#8b1538"
      stroke="#d8b44c"
      strokeWidth={2.2 / scale}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {/* تنه خمیده نخل */}
      <path
        d={`M -9 0 Q ${lean * 0.4 - 6} -62 ${lean - 4} -118 L ${lean + 5} -118 Q ${lean * 0.4 + 7} -62 10 0 Z`}
      />
      {/* بندهای ظریف تنه */}
      <path d={`M ${lean * 0.25 - 6} -28 L ${lean * 0.25 + 7} -31`} fill="none" strokeWidth={1.3 / scale} />
      <path d={`M ${lean * 0.5 - 5} -56 L ${lean * 0.5 + 6} -59`} fill="none" strokeWidth={1.3 / scale} />
      <path d={`M ${lean * 0.78 - 4} -84 L ${lean * 0.78 + 6} -87`} fill="none" strokeWidth={1.3 / scale} />

      {/* برگ‌های قوسی نخل با دورخط طلایی و داخل زرشکی */}
      <g transform={`translate(${lean}, -118)`}>
        <path d="M 0 0 Q 34 -22 72 2 Q 36 -4 2 7 Z" />
        <path d="M 0 -1 Q 28 -44 68 -40 Q 36 -26 2 3 Z" />
        <path d="M 0 -2 Q 16 -52 40 -66 Q 24 -38 2 1 Z" />
        <path d="M 0 2 Q 38 -2 58 32 Q 28 14 2 8 Z" />

        <path d="M 0 0 Q -34 -22 -72 2 Q -36 -4 -2 7 Z" />
        <path d="M 0 -1 Q -28 -44 -68 -40 Q -36 -26 -2 3 Z" />
        <path d="M 0 -2 Q -16 -52 -40 -66 Q -24 -38 -2 1 Z" />
        <path d="M 0 2 Q -38 -2 -58 32 Q -28 14 -2 8 Z" />

        <path d="M 0 -2 Q -9 -40 0 -64 Q 9 -40 0 -2 Z" />
      </g>
    </g>
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative mt-8 w-full overflow-hidden leading-none"
    >
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[145px] w-full sm:h-[185px] md:h-[215px]"
      >
        {/* خط افق طلایی ظریف */}
        <line
          x1="0"
          y1="216"
          x2="1200"
          y2="216"
          stroke="#d8b44c"
          strokeWidth="2"
        />

        {/* نخل‌های زرشکی با دورخط طلایی */}
        {renderPalm(98, 216, 0.92, 10, 'p1')}
        {renderPalm(382, 216, 0.78, -8, 'p2')}
        {renderPalm(640, 216, 0.85, 7, 'p3')}
        {renderPalm(895, 216, 0.8, -9, 'p4')}
        {renderPalm(1112, 216, 0.96, -12, 'p5')}

        {/* خانه‌های قدیمی عربی: دورخط طلایی، داخل زرشکی */}
        <g
          fill="#8b1538"
          stroke="#d8b44c"
          strokeWidth="2.1"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {/* خانه چپ با کنگره */}
          <path d="M 140 216 L 140 122 L 154 122 L 154 108 L 170 108 L 170 122 L 184 122 L 184 108 L 200 108 L 200 122 L 214 122 L 214 108 L 230 108 L 230 122 L 244 122 L 244 216 Z" />
          {/* خانه بلند بادگیر سمت چپ */}
          <path d="M 244 216 L 244 74 L 308 74 L 308 216 Z" />
          <path d="M 256 62 L 296 62 L 296 74 L 256 74 Z" />
          {/* درگاه و پنجره طاق‌دار */}
          <path d="M 178 216 L 178 176 Q 178 158 192 152 Q 206 158 206 176 L 206 216 Z" fill="#10245c" />
          <path d="M 160 156 L 160 138 Q 167 131 174 138 L 174 156 Z" fill="#10245c" />
          <path d="M 212 156 L 212 138 Q 219 131 226 138 L 226 156 Z" fill="#10245c" />
          {/* پنجره‌های بادگیر */}
          <rect x="256" y="88" width="12" height="32" rx="6" fill="#10245c" />
          <rect x="284" y="88" width="12" height="32" rx="6" fill="#10245c" />
          <path d="M 264 216 L 264 172 Q 276 160 288 172 L 288 216 Z" fill="#10245c" />

          {/* خانه کوتاه حیاط‌دار */}
          <path d="M 308 216 L 308 148 L 352 148 L 352 216 Z" />
          <path d="M 322 216 L 322 184 Q 330 174 338 184 L 338 216 Z" fill="#10245c" />

          {/* مجموعه مرکزی: گنبد و خانه قدیمی */}
          <path d="M 432 216 L 432 130 Q 432 118 446 118 L 580 118 Q 594 118 594 130 L 594 216 Z" />
          {/* گنبد ظریف مرکزی */}
          <path d="M 476 118 Q 476 72 513 62 Q 550 72 550 118 Z" />
          <path d="M 513 62 L 513 44" fill="none" strokeWidth="1.8" />
          <circle cx="513" cy="40" r="4" fill="#d8b44c" stroke="none" />
          {/* درگاه اصلی طاقی */}
          <path d="M 494 216 L 494 166 Q 513 144 532 166 L 532 216 Z" fill="#10245c" />
          <path d="M 454 168 L 454 144 Q 464 134 474 144 L 474 168 Z" fill="#10245c" />
          <path d="M 552 168 L 552 144 Q 562 134 572 144 L 572 168 Z" fill="#10245c" />

          {/* مجموعه سمت راست: خانه‌های کنگره‌دار و برج بادگیر */}
          <path d="M 692 216 L 692 138 L 760 138 L 760 216 Z" />
          <path d="M 702 138 L 702 126 L 716 126 L 716 138" />
          <path d="M 722 138 L 722 126 L 736 126 L 736 138" />
          <path d="M 742 138 L 742 126 L 756 126 L 756 138" />
          <path d="M 716 216 L 716 178 Q 726 164 736 178 L 736 216 Z" fill="#10245c" />

          {/* خانه مرتفع سمت راست */}
          <path d="M 760 216 L 760 88 L 838 88 L 838 216 Z" />
          <path d="M 772 88 L 772 74 L 826 74 L 826 88" />
          <rect x="774" y="102" width="12" height="28" rx="6" fill="#10245c" />
          <rect x="794" y="102" width="12" height="28" rx="6" fill="#10245c" />
          <rect x="814" y="102" width="12" height="28" rx="6" fill="#10245c" />
          <path d="M 786 216 L 786 168 Q 799 152 812 168 L 812 216 Z" fill="#10245c" />

          {/* خانه انتهای راست */}
          <path d="M 946 216 L 946 126 L 964 126 L 964 114 L 982 114 L 982 126 L 1000 126 L 1000 114 L 1018 114 L 1018 126 L 1044 126 L 1044 216 Z" />
          <path d="M 982 216 L 982 172 Q 995 156 1008 172 L 1008 216 Z" fill="#10245c" />
          <path d="M 960 156 L 960 140 Q 966 133 972 140 L 972 156 Z" fill="#10245c" />
          <path d="M 1018 156 L 1018 140 Q 1024 133 1030 140 L 1030 156 Z" fill="#10245c" />

          {/* نوار پایین تزئینی طلایی روی زمین */}
          <path d="M 0 216 L 1200 216" strokeWidth="2.5" />
        </g>

        {/* جزئیات خیلی ظریف طلایی روی خانه‌ها */}
        <g stroke="#d8b44c" strokeWidth="1" opacity="0.6">
          <line x1="244" y1="146" x2="308" y2="146" />
          <line x1="432" y1="190" x2="494" y2="190" />
          <line x1="532" y1="190" x2="594" y2="190" />
          <line x1="760" y1="144" x2="838" y2="144" />
        </g>
      </svg>
    </div>
  );
}
