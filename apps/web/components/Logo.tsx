import Link from "next/link";

/** Terracotta tile with a white "95" and a small green "fresh" dot. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x="0" y="0" width="40" height="40" rx="12" fill="#c2512c" />
      <text x="20" y="26.5" textAnchor="middle" fontFamily="var(--font-head), system-ui, sans-serif" fontSize="17" fontWeight="800" fill="#ffffff">
        95
      </text>
      <circle cx="33" cy="7" r="4.4" fill="#34b36f" style={{ stroke: "var(--bg)" }} strokeWidth="2.4" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-[20px] font-extrabold tracking-tight">Job95</span>
    </Link>
  );
}
