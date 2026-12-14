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

const BANNER_DOTS = Array.from({ length: 72 }, (_, i) => {
  const t = i / 71;
  const x = 14 + t * 372;
  const curveY = 175 - Math.pow(t, 2.15) * 145;
  const jitter = Math.sin(i * 19.7) * (10 + t * 22);
  const bgY = 185 - Math.abs(Math.cos(i * 7.3)) * (45 + t * 65);
  return {
    id: i,
    x,
    y: Math.max(12, Math.min(188, curveY + jitter)),
    r: i % 3 === 0 ? 2.8 : 1.9,
    bgX: 18 + ((i * 29) % 368),
    bgY: Math.max(18, Math.min(192, bgY)),
  };
});

export function UpliftDotBanner() {
  return (
    <div className="relative hidden overflow-hidden rounded-2xl border border-white/10 bg-[#050505] p-4 lg:block">
      <svg viewBox="0 0 400 200" className="h-48 w-full" aria-hidden="true">
        {BANNER_DOTS.map((d) => (
          <circle key={`bg-${d.id}`} cx={d.bgX} cy={d.bgY} r={1.8} fill="#3f3f46" opacity="0.55" />
        ))}
        <path
          d="M 14 175 Q 220 155 386 28"
          stroke="#10E59A"
          strokeWidth="1.2"
          strokeDasharray="3 4"
          fill="none"
          opacity="0.7"
        />
        {BANNER_DOTS.map((d) => (
          <circle
            key={`fg-${d.id}`}
            cx={d.x}
            cy={d.y}
            r={d.r}
            fill="#10E59A"
            opacity={0.45 + (d.x / 400) * 0.55}
          />
        ))}
      </svg>
      <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500">
        <span>Noise / Non-persuadable users</span>
        <span className="text-[#10E59A]">Persuadable lift curve</span>
      </div>
    </div>
  );
}
