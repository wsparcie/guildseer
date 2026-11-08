// The "Why So Serious?" mark: a Joker playing card drawn as SVG so it stays crisp at any size.
// A tilted ink-outlined card with a grinning clown face — green jester horns, purple eyes, a
// magenta nose and a wide comic grin. No 'use client': the login page (a server component)
// renders it too.

export function PixelLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label="Why So Serious?" className={className} fill="none">
      <g transform="rotate(-6 50 50)" strokeLinejoin="round" strokeLinecap="round">
        {/* Card body + inner frame line. */}
        <rect x="22" y="6" width="56" height="88" rx="9" fill="#fffef7" stroke="#0b0414" strokeWidth="4" />
        <rect x="27" y="11" width="46" height="78" rx="6" fill="none" stroke="#5dd600" strokeWidth="2" />

        {/* Corner pips: a small green diamond top-left and bottom-right. */}
        <path d="M33 17 l3 4 l-3 4 l-3 -4 Z" fill="#b06bff" stroke="#0b0414" strokeWidth="1.5" />
        <path d="M67 83 l3 4 l-3 4 l-3 -4 Z" fill="#b06bff" stroke="#0b0414" strokeWidth="1.5" />

        {/* Jester horns with magenta pom-poms. */}
        <path d="M44 34 Q 31 27 29 15 Q 42 20 49 33 Z" fill="#5dd600" stroke="#0b0414" strokeWidth="3" />
        <path d="M56 34 Q 69 27 71 15 Q 58 20 51 33 Z" fill="#5dd600" stroke="#0b0414" strokeWidth="3" />
        <circle cx="29" cy="14" r="3.4" fill="#ff54d6" stroke="#0b0414" strokeWidth="1.6" />
        <circle cx="71" cy="14" r="3.4" fill="#ff54d6" stroke="#0b0414" strokeWidth="1.6" />

        {/* Eyes. */}
        <ellipse cx="42" cy="45" rx="4" ry="6" fill="#b06bff" stroke="#0b0414" strokeWidth="2.4" />
        <ellipse cx="58" cy="45" rx="4" ry="6" fill="#b06bff" stroke="#0b0414" strokeWidth="2.4" />

        {/* Clown nose. */}
        <circle cx="50" cy="54" r="4" fill="#ff54d6" stroke="#0b0414" strokeWidth="2.4" />

        {/* The grin: red mouth with a white teeth band. */}
        <path d="M33 60 Q 50 86 67 60 Q 50 71 33 60 Z" fill="#ff2e46" stroke="#0b0414" strokeWidth="3" />
        <path d="M38 63 Q 50 75 62 63 Q 50 69 38 63 Z" fill="#fffef7" stroke="#0b0414" strokeWidth="1.6" />
        <path d="M46 64 V 70 M50 64.5 V 71 M54 64 V 70" stroke="#0b0414" strokeWidth="1.3" />
      </g>
    </svg>
  )
}
