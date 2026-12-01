import { SITE } from "@/config/site";

/** The SnipeScope mark: a scope reticle with a coral dot on the target. Drawn on a 64 grid. */
export function LogoMark({ size = 32, glow = false }: { size?: number; glow?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={glow ? { filter: "drop-shadow(0 0 10px rgba(255,107,87,0.45))" } : undefined}
    >
      <circle cx={32} cy={32} r={22} stroke="#E6EDF3" strokeWidth={4} />
      <path d="M32 4v14M32 46v14M4 32h14M46 32h14" stroke="#E6EDF3" strokeWidth={4} strokeLinecap="round" />
      <circle cx={32} cy={32} r={5.5} fill="#FF6B57" />
    </svg>
  );
}

/** The brand name as a logo: "Snipe" + "Scope" in coral. */
export function Wordmark({ className = "" }: { className?: string }) {
  const name = SITE.brand.name;
  const cut = name.indexOf("Scope") > 0 ? name.indexOf("Scope") : name.length;
  return (
    <span className={`font-semibold tracking-tight ${className}`}>
      {name.slice(0, cut)}
      <span className="text-gold">{name.slice(cut)}</span>
    </span>
  );
}
