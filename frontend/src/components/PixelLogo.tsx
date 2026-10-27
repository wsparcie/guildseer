// The README's logo drawn as pixel art. As text it depends on the font having the block
// characters; most monospace fonts lack them and the logo falls apart. No 'use client': the
// login page (a server component) renders it too.
const LOGO = String.raw`
 ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄
█       █       █       █       █      █
█  ▄▄▄▄▄█   ▄   █   ▄▄▄▄█   ▄▄▄▄█  ▄   █
█ █▄▄▄▄▄█  █ █  █  █  ▄▄█  █  ▄▄█ █▄█  █
█▄▄▄▄▄  █  █▄█  █  █ █  █  █ █  █      █
 ▄▄▄▄▄█ █       █  █▄▄█ █  █▄▄█ █  ▄   █
█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄█ █▄▄█`

// A character cell is two pixels tall: █ lights both, ▀ the upper one, ▄ the lower one.
const ROWS = LOGO.split('\n')
  .filter(Boolean)
  .flatMap((line) => [
    [...line].map((c) => c === '█' || c === '▀'),
    [...line].map((c) => c === '█' || c === '▄'),
  ])
const WIDTH = Math.max(...ROWS.map((row) => row.length))

// One path of horizontal runs of lit pixels.
const PATH = ROWS.flatMap((row, y) => {
  const runs: string[] = []
  let start = -1
  for (let x = 0; x <= row.length; x++) {
    if (row[x] && start < 0) start = x
    if (!row[x] && start >= 0) {
      runs.push(`M${start} ${y}h${x - start}v1h-${x - start}z`)
      start = -1
    }
  }
  return runs
}).join('')

export function PixelLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH + 1} ${ROWS.length + 1}`}
      role="img"
      aria-label="SOGGA"
      shapeRendering="crispEdges"
      className={className}
    >
      {/* A one-pixel drop shadow in NES blue, then the logo itself. */}
      <path d={PATH} transform="translate(1 1)" className="fill-nes-primary" />
      <path d={PATH} className="fill-nes-white" />
    </svg>
  )
}
