const LOGO = String.raw`
 ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄▄ ▄▄▄▄▄▄
█       █       █       █       █      █
█  ▄▄▄▄▄█   ▄   █   ▄▄▄▄█   ▄▄▄▄█  ▄   █
█ █▄▄▄▄▄█  █ █  █  █  ▄▄█  █  ▄▄█ █▄█  █
█▄▄▄▄▄  █  █▄█  █  █ █  █  █ █  █      █
 ▄▄▄▄▄█ █       █  █▄▄█ █  █▄▄█ █  ▄   █
█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄▄▄▄▄▄▄█▄█ █▄▄█`

const ROWS = LOGO.split('\n')
  .filter(Boolean)
  .flatMap((line) => [
    [...line].map((c) => c === '█' || c === '▀'),
    [...line].map((c) => c === '█' || c === '▄'),
  ])
const WIDTH = Math.max(...ROWS.map((row) => row.length))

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
