export function RetentionMark({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 52V25C14 16.7157 20.7157 10 29 10H40C46.6274 10 52 15.3726 52 22C52 28.6274 46.6274 34 40 34H25L14 52Z"
        stroke="#10E59A"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M21 41H48" stroke="#6B7280" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  );
}

const BANNER_DOTS = Array.from({ length: 64 }, (_, i) => {
  const t = i / 63;
  const x = 14 + t * 372;
  const curveY = 175 - Math.pow(t, 2.15) * 145;
  const jitter = Math.sin(i * 19.7) * (9 + t * 20);
  const bgY = 185 - Math.abs(Math.cos(i * 7.3)) * (45 + t * 65);
  return {
    id: i,
    x,
    y: Math.max(12, Math.min(188, curveY + jitter)),
    r: i % 3 === 0 ? 2.9 : 2.0,
    delay: `${((i % 12) * 0.28).toFixed(2)}s`,
    bgX: 18 + ((i * 29) % 368),
    bgY: Math.max(18, Math.min(192, bgY)),
  };
});

export function UpliftDotBanner() {
  return (
    <div className="relative hidden overflow-hidden rounded-2xl border border-white/10 bg-[#050505] p-5 lg:block">
      <svg viewBox="0 0 400 200" className="h-48 w-full" aria-hidden="true">
        <defs>
          <linearGradient id="liftAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10E59A" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#10E59A" stopOpacity="0" />
          </linearGradient>
        </defs>

        {BANNER_DOTS.map((d) => (
          <circle
            key={`bg-${d.id}`}
            cx={d.bgX}
            cy={d.bgY}
            r={1.7}
            fill="#52525b"
            opacity="0.45"
          />
        ))}

        <path
          d="M 14 175 Q 220 155 386 28 L 386 190 L 14 190 Z"
          fill="url(#liftAreaGrad)"
        />

        <path
          d="M 14 175 Q 220 155 386 28"
          stroke="#10E59A"
          strokeWidth="2"
          fill="none"
          className="animate-draw-curve"
        />

        {BANNER_DOTS.map((d) => (
          <circle
            key={`fg-${d.id}`}
            cx={d.x}
            cy={d.y}
            r={d.r}
            fill="#10E59A"
            className="animate-dot-pulse"
            style={{ animationDelay: d.delay }}
          />
        ))}
      </svg>

      <div className="mt-3 flex items-center justify-between gap-4 border-t border-white/5 pt-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-neutral-400">
          <span className="h-2 w-2 rounded-full bg-zinc-500" />
          Would buy or skip anyway (Don&apos;t spend)
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-[#10E59A]">
          <span className="h-2 w-2 rounded-full bg-[#10E59A]" />
          Buys because of offer (Target here)
        </span>
      </div>
    </div>
  );
}
