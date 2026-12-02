import Link from "next/link";

/** Job95 wordmark: lime tile with "95" in mono + display wordmark. */
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const tile = size === "lg" ? "h-11 w-11 text-base" : "h-8 w-8 text-[13px]";
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5">
      <span className={`${tile} relative grid place-items-center rounded-[10px] bg-lime font-mono font-bold text-lime-ink`} aria-hidden>
        95
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-paper bg-coral" aria-hidden />
      </span>
      <span className={`font-display font-extrabold tracking-tight ${size === "lg" ? "text-2xl" : "text-lg"}`}>Job95</span>
    </Link>
  );
}
