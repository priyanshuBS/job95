import Link from "next/link";

/** Radar mark: concentric rings, a sweep and a "found" blip. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="j95g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7c5cff" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#j95g)" />
      <circle cx="20" cy="20" r="12" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" />
      <circle cx="20" cy="20" r="6.5" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.5" />
      <path d="M20 20 L20 8 A12 12 0 0 1 31.4 16.3 Z" fill="#fff" fillOpacity=".28" />
      <circle cx="20" cy="20" r="2" fill="#fff" />
      <circle cx="27.5" cy="13.5" r="2.6" fill="#3bf0a2" stroke="#fff" strokeWidth="1" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight">
        Job<span className="text-gradient">95</span>
      </span>
    </Link>
  );
}
