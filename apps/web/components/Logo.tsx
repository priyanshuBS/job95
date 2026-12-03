import Link from "next/link";

/** Indigo tile with a accent "95" and a small green "fresh" dot. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x="0.5" y="0.5" width="39" height="39" rx="10.5" fill="#1f5fe0" stroke="#ffffff" strokeOpacity="0.25" />
      <text x="20" y="26.5" textAnchor="middle" fontFamily="IBM Plex Sans, system-ui, sans-serif" fontSize="17" fontWeight="700" fill="#ffffff">
        95
      </text>
      <circle cx="33" cy="7" r="4.2" fill="#22c55e" stroke="#0b1f3a" strokeWidth="2" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="text-[19px] font-bold tracking-tight">Job95</span>
    </Link>
  );
}
