/** KOLD+ ordmærke: pulslinje i løb/cykel/svøm-farverne + "KOLD" og et "+" med samme forløb. */
export function Logo({ tone = "dark", size = 22 }: { tone?: "dark" | "light"; size?: number }) {
  return (
    <span className={`logo logo-${tone}`} style={{ fontSize: size }}>
      <svg className="logo-pulse" viewBox="0 0 64 32" aria-hidden>
        <defs>
          <linearGradient id={`kp-${tone}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#4f9bf0" />
            <stop offset=".55" stopColor="#f47230" />
            <stop offset="1" stopColor="#1fd1a8" />
          </linearGradient>
        </defs>
        <path d="M3 18 H15 L20 8 L27 27 L34 4 L39 18 H53" fill="none" stroke={`url(#kp-${tone})`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="58" cy="18" r="3.6" fill="#1fd1a8" />
      </svg>
      <span className="logo-word">KOLD<span className="logo-plus">+</span></span>
    </span>
  );
}
