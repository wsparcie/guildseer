// The Arkham Archive mark: a wrought-iron gate between two lamplit pillars, drawn as a thin line so it
// sits quietly next to the wordmark. Takes the text colour; the lamps are amber. No
// 'use client': the login page (a server component) renders it too.

export function Emblem({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label="Arkham Archive"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Pillars with caps. */}
      <path d="M7 44V19H12V44M36 44V19H41V44M5.5 19H13.5M34.5 19H42.5" />
      {/* Arch and bars; the bar tops follow the arch. */}
      <path d="M12 26Q24 10 36 26" />
      <path d="M16 44V21.6M20 44V18.9M24 44V18M28 44V18.9M32 44V21.6" strokeWidth="1.2" />
      <path d="M12 31H36" strokeWidth="1.2" />
      {/* Ground. */}
      <path d="M3 44H45" />
      {/* Lanterns. */}
      <circle cx="9.5" cy="14" r="2.2" fill="#d6ab5f" stroke="none" />
      <circle cx="38.5" cy="14" r="2.2" fill="#d6ab5f" stroke="none" />
    </svg>
  )
}
