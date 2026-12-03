import Link from "next/link";
import { timeAgo } from "@job95/core";
import { radarJobs } from "@/lib/queries";
import { LogoMark } from "./Logo";

/** Fixed polar positions (angle°, radius as % of the radar radius) so blips never overlap. */
const SPOTS: Array<[number, number]> = [
  [-75, 74],
  [-20, 46],
  [30, 80],
  [85, 52],
  [140, 80],
  [195, 50],
  [245, 80],
];

/** Hero visual: a sweeping radar with the companies that just posted jobs as blips. */
export async function Radar() {
  const blips = await radarJobs(SPOTS.length);
  const now = new Date();
  return (
    <div className="relative mx-auto w-full max-w-[460px]">
      <div className="radar radar-axes relative w-full overflow-hidden">
        <div className="radar-sweep absolute inset-0 rounded-full" aria-hidden />
      </div>

      {/* Center */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_24px_rgba(124,92,255,0.6)]">
        <LogoMark size={56} />
      </div>

      {/* Blips */}
      {blips.map((b, i) => {
        const [deg, r] = SPOTS[i] as [number, number];
        const rad = (deg * Math.PI) / 180;
        const left = 50 + (r / 2) * Math.cos(rad);
        const top = 50 + (r / 2) * Math.sin(rad);
        return (
          <Link
            key={b.slug}
            href={`/jobs/${b.slug}`}
            className="group absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${left}%`, top: `${top}%` }}
            aria-label={`${b.title} at ${b.companyName}`}
          >
            <span className="ping relative grid h-11 w-11 place-items-center rounded-2xl border border-line bg-white shadow-card transition group-hover:scale-110" style={{ "--d": `${i * 0.35}s` } as React.CSSProperties}>
              <img src={b.logoUrl} alt="" width={24} height={24} loading="lazy" className="object-contain" />
            </span>
            <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 w-max max-w-[200px] -translate-x-1/2 rounded-xl border border-line bg-elevated px-3 py-2 text-left text-xs opacity-0 shadow-card transition group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="block font-semibold text-fg">{b.companyName}</span>
              <span className="block truncate text-muted">{b.title}</span>
              <span className="mt-0.5 block font-mono text-[10px] font-bold text-fresh-text">{timeAgo(b.fresh, now)}</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
