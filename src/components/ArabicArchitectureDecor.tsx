/**
 * خطوط طلایی معماری عربی روی پس‌زمینه آبی برنامه
 */
export function ArabicGoldBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* الگوی تکراری طلایی پر از بته‌جقه، گل‌بوته، ستاره‌های کوچک و گره‌چینی هنری */}
      <svg className="absolute inset-0 h-full w-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="ansah-boteh-pattern"
            x="0"
            y="0"
            width="136"
            height="136"
            patternUnits="userSpaceOnUse"
          >
            <g
              fill="none"
              stroke="#d8b44c"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.19"
            >
              {/* بته‌جقه اصلی گوشه بالا-چپ */}
              <g transform="translate(28, 30) scale(0.92)">
                <path
                  d="M 0 18 C -12 18 -16 4 -8 -7 C -3 -14 6 -18 11 -14 C 14 -11 10 -6 6 -7 C 10 -1 12 18 0 18 Z"
                  strokeWidth="1.05"
                />
                <path
                  d="M 0 12 C -6 12 -8 4 -4 -2 C -1 -7 4 -9 6 -7 C 6 -2 6 12 0 12 Z"
                  strokeWidth="0.65"
                />
                <circle cx="0" cy="4" r="2" fill="#d8b44c" stroke="none" opacity="0.7" />
                <circle cx="-1" cy="-2" r="1" fill="#d8b44c" stroke="none" opacity="0.6" />
                <path d="M -5 10 Q -2 7 0 10" strokeWidth="0.6" />
              </g>

              {/* بته‌جقه معکوس پایین-راست */}
              <g transform="translate(98, 96) rotate(180) scale(0.92)">
                <path
                  d="M 0 18 C -12 18 -16 4 -8 -7 C -3 -14 6 -18 11 -14 C 14 -11 10 -6 6 -7 C 10 -1 12 18 0 18 Z"
                  strokeWidth="1.05"
                />
                <path
                  d="M 0 12 C -6 12 -8 4 -4 -2 C -1 -7 4 -9 6 -7 C 6 -2 6 12 0 12 Z"
                  strokeWidth="0.65"
                />
                <circle cx="0" cy="4" r="2" fill="#d8b44c" stroke="none" opacity="0.7" />
                <circle cx="-1" cy="-2" r="1" fill="#d8b44c" stroke="none" opacity="0.6" />
              </g>

              {/* بته‌جقه کوچک مورب بالا-راست */}
              <g transform="translate(104, 28) rotate(32) scale(0.56)">
                <path
                  d="M 0 16 C -10 16 -13 3 -7 -6 C -2 -12 5 -16 9 -12 C 12 -9 8 -5 5 -6 C 8 0 10 16 0 16 Z"
                  strokeWidth="1.2"
                />
                <circle cx="0" cy="4" r="1.8" fill="#d8b44c" stroke="none" opacity="0.7" />
              </g>

              {/* بته‌جقه کوچک مورب پایین-چپ */}
              <g transform="translate(32, 104) rotate(-148) scale(0.56)">
                <path
                  d="M 0 16 C -10 16 -13 3 -7 -6 C -2 -12 5 -16 9 -12 C 12 -9 8 -5 5 -6 C 8 0 10 16 0 16 Z"
                  strokeWidth="1.2"
                />
                <circle cx="0" cy="4" r="1.8" fill="#d8b44c" stroke="none" opacity="0.7" />
              </g>

              {/* ستاره هشت‌پر مرکزی خیلی ظریف */}
              <g transform="translate(68, 68)">
                <rect x="-7" y="-7" width="14" height="14" strokeWidth="0.8" />
                <rect
                  x="-7"
                  y="-7"
                  width="14"
                  height="14"
                  transform="rotate(45)"
                  strokeWidth="0.8"
                />
                <circle cx="0" cy="0" r="2.2" fill="#d8b44c" stroke="none" opacity="0.75" />
                {/* گلبرگ‌های ریز اطراف */}
                <path d="M 0 -13 Q 3 -10 0 -9 Q -3 -10 0 -13 Z" strokeWidth="0.6" />
                <path d="M 0 13 Q 3 10 0 9 Q -3 10 0 13 Z" strokeWidth="0.6" />
                <path d="M -13 0 Q -10 3 -9 0 Q -10 -3 -13 0 Z" strokeWidth="0.6" />
                <path d="M 13 0 Q 10 3 9 0 Q 10 -3 13 0 Z" strokeWidth="0.6" />
              </g>

              {/* شاخه و برگ اسلیمی ظریف گوشه‌ها */}
              <path d="M 4 68 Q 16 58 28 68 Q 16 78 4 68 Z" strokeWidth="0.65" opacity="0.75" />
              <path d="M 132 68 Q 120 58 108 68 Q 120 78 132 68 Z" strokeWidth="0.65" opacity="0.75" />
              <path d="M 68 4 Q 58 16 68 28 Q 78 16 68 4 Z" strokeWidth="0.65" opacity="0.75" />
              <path d="M 68 132 Q 58 120 68 108 Q 78 120 68 132 Z" strokeWidth="0.65" opacity="0.75" />

              {/* نقطه‌ها و لوزی‌های ریز تزئینی */}
              <circle cx="68" cy="40" r="1.2" fill="#d8b44c" stroke="none" opacity="0.65" />
              <circle cx="68" cy="96" r="1.2" fill="#d8b44c" stroke="none" opacity="0.65" />
              <circle cx="40" cy="68" r="1.2" fill="#d8b44c" stroke="none" opacity="0.65" />
              <circle cx="96" cy="68" r="1.2" fill="#d8b44c" stroke="none" opacity="0.65" />
              <circle cx="10" cy="10" r="1.1" fill="#d8b44c" stroke="none" opacity="0.55" />
              <circle cx="126" cy="10" r="1.1" fill="#d8b44c" stroke="none" opacity="0.55" />
              <circle cx="10" cy="126" r="1.1" fill="#d8b44c" stroke="none" opacity="0.55" />
              <circle cx="126" cy="126" r="1.1" fill="#d8b44c" stroke="none" opacity="0.55" />
              <path d="M 52 14 L 55 11 L 58 14 L 55 17 Z" strokeWidth="0.6" opacity="0.7" />
              <path d="M 78 122 L 81 119 L 84 122 L 81 125 Z" strokeWidth="0.6" opacity="0.7" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#ansah-boteh-pattern)" />
      </svg>

      {/* طاق‌های قوسی نوک‌تیز عربی در بالای صفحه */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="xMidYMin slice"
        className="relative h-[160px] w-full sm:h-[200px]"
      >
        <g
          fill="none"
          stroke="#d8b44c"
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.32"
        >
          {/* نوار هندسی باریک بالایی */}
          <line x1="0" y1="12" x2="1200" y2="12" strokeWidth="0.9" opacity="0.7" />
          <line x1="0" y1="22" x2="1200" y2="22" strokeWidth="0.65" opacity="0.45" />

          {/* طاق اصلی مرکزی */}
          <path d="M 390 220 L 390 112 Q 390 52 600 22 Q 810 52 810 112 L 810 220" />
          <path
            d="M 412 220 L 412 118 Q 412 68 600 38 Q 788 68 788 118 L 788 220"
            strokeWidth="0.8"
            opacity="0.68"
          />

          {/* ستاره هشت‌پر بالای طاق مرکزی */}
          <g transform="translate(600, 32) scale(0.7)">
            <rect x="-11" y="-11" width="22" height="22" />
            <rect x="-11" y="-11" width="22" height="22" transform="rotate(45)" />
            <circle cx="0" cy="0" r="4" />
          </g>

          {/* طاق‌های جانبی راست و چپ */}
          <path d="M 45 220 L 45 138 Q 45 86 185 56 Q 325 86 325 138 L 325 220" opacity="0.7" />
          <path d="M 875 220 L 875 138 Q 875 86 1015 56 Q 1155 86 1155 138 L 1155 220" opacity="0.7" />

          {/* گره‌چینی لوزی ظریف روی نوار بالا */}
          {Array.from({ length: 15 }).map((_, i) => {
            const x = i * 84 + 12;
            return (
              <path
                key={i}
                d={`M ${x} 17 L ${x + 12} 10 L ${x + 24} 17 L ${x + 12} 24 Z`}
                strokeWidth="0.75"
                opacity="0.55"
              />
            );
          })}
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
      className="pointer-events-none relative w-full overflow-hidden leading-none"
    >
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[96px] w-full sm:h-[124px] md:h-[146px]"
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
