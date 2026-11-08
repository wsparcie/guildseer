// The night behind every page: a distant city, an asylum on the hill with a few lit windows,
// searchlights, fog, and a wrought-iron fence with a lamplit gate in front. The sky, moon,
// rain and vignette are CSS on `.backdrop` (globals.css). Purely decorative and fixed behind
// the content. No 'use client': the shapes are computed once on the server, from a fixed seed
// so every render draws the same skyline.

const W = 1600
const H = 380

function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Far towers as one path, plus a few faint windows. Lower in the middle, behind the asylum. */
function city() {
  const rand = random(11)
  let d = ''
  const windows: { x: number; y: number; o: number; warm: boolean }[] = []
  let x = -12
  while (x < W + 12) {
    const w = 34 + Math.round(rand() * 54)
    const behindAsylum = x > 640 && x < 1340
    const h = Math.round((96 + rand() * 180) * (behindAsylum ? 0.55 : 1))
    const top = H - h
    if (rand() > 0.72) {
      // A spire.
      d += `M${x} ${H}V${top}H${x + w * 0.32}L${x + w / 2} ${top - 34}L${x + w * 0.68} ${top}H${x + w}V${H}Z`
    } else {
      // A stepped art-deco crown.
      d += `M${x} ${H}V${top + 12}H${x + 6}V${top}H${x + w - 6}V${top + 12}H${x + w}V${H}Z`
    }
    for (let i = 0; i < 3; i++) {
      if (rand() > 0.55) {
        windows.push({
          x: x + 6 + Math.round(rand() * (w - 14)),
          y: top + 18 + Math.round(rand() * (h - 40)),
          o: 0.12 + rand() * 0.22,
          warm: rand() > 0.6,
        })
      }
    }
    x += w + Math.round(rand() * 8) - 3
  }
  return { d, windows }
}

/** Fence bars with spear tips, skipping the gate. */
function fence(gateFrom: number, gateTo: number) {
  let bars = ''
  for (let x = 4; x < W; x += 13) {
    if (x > gateFrom - 6 && x < gateTo + 6) continue
    bars += `M${x} 380V318M${x - 2.5} 318L${x} 309L${x + 2.5} 318Z`
  }
  return bars
}

/** Gate bars under the arch: their tops follow the curve (quadratic Bezier). */
function gateBars(x0: number, x1: number, y: number, peak: number) {
  const cx = (x0 + x1) / 2
  let d = ''
  const n = 16
  for (let i = 1; i < n; i++) {
    const t = i / n
    const bx = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1
    const by = (1 - t) ** 2 * y + 2 * (1 - t) * t * peak + t ** 2 * y
    d += `M${bx.toFixed(1)} 380V${by.toFixed(1)}`
  }
  return d
}

const CITY = city()
const GATE = { from: 356, to: 556 }
const FENCE = fence(GATE.from - 26, GATE.to + 26)
const GATE_BARS = gateBars(GATE.from, GATE.to, 300, 214)

// Lit asylum windows: x, y, opacity. The tall one is in the clock tower.
const ASYLUM_WINDOWS: [number, number, number][] = [
  [722, 292, 0.55],
  [752, 320, 0.35],
  [812, 292, 0.7],
  [842, 346, 0.4],
  [902, 244, 0.6],
  [922, 274, 0.35],
  [962, 244, 0.45],
  [1002, 304, 0.65],
  [1042, 244, 0.4],
  [1062, 334, 0.55],
  [1112, 290, 0.35],
  [1142, 318, 0.6],
  [1196, 210, 0.5],
  [1232, 292, 0.45],
  [1262, 346, 0.35],
]

const ASYLUM =
  'M700 380V270H715L730 248L745 270H760V195L780 150L800 195V270H820L835 246L850 270H880V220H900' +
  'L930 170H950V130L980 58L1010 130V170H1030L1060 220H1080V260H1100L1115 236L1130 260H1180V185' +
  'L1200 135L1220 185V260H1240L1255 238L1270 260H1300V380Z'

export function Backdrop() {
  return (
    <div className="backdrop" aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="bd-beam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#cfe0da" stopOpacity="0.07" />
            <stop offset="1" stopColor="#cfe0da" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bd-fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3c6660" stopOpacity="0" />
            <stop offset="1" stopColor="#3c6660" stopOpacity="0.22" />
          </linearGradient>
          <radialGradient id="bd-glow">
            <stop offset="0" stopColor="#f0c77c" stopOpacity="0.45" />
            <stop offset="1" stopColor="#f0c77c" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Searchlights behind the asylum. */}
        <path d="M975 380L990 380L700 0L600 0Z" fill="url(#bd-beam)" />
        <path d="M990 380L1005 380L1360 0L1250 0Z" fill="url(#bd-beam)" />

        {/* Distant city. */}
        <path d={CITY.d} fill="#0b1417" />
        {CITY.windows.map((w, i) => (
          <rect
            key={i}
            x={w.x}
            y={w.y}
            width="3"
            height="5"
            fill={w.warm ? '#d6ab5f' : '#9fbab2'}
            opacity={w.o}
          />
        ))}

        {/* The asylum. */}
        <g fill="#070c0e" stroke="#070c0e">
          <path d={ASYLUM} strokeWidth="1" />
          <path d="M980 58V42M780 150V140M1200 135V125" strokeWidth="2" fill="none" />
        </g>
        {ASYLUM_WINDOWS.map(([x, y, o]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="5" height="9" fill="#d6ab5f" opacity={o} />
        ))}
        <path d="M975 166V152Q980 144 985 152V166Z" fill="#d6ab5f" opacity="0.7" />

        {/* Ground fog. */}
        <rect x="0" y="290" width={W} height="90" fill="url(#bd-fog)" />

        {/* Fence and gate, closest to the viewer. */}
        <g fill="#040708" stroke="#040708">
          <path d={FENCE} strokeWidth="2" />
          <path d="M0 331H1600M0 371H1600" strokeWidth="3" fill="none" />
          {/* Fence posts. */}
          {[120, 860, 1120, 1380].map((x) => (
            <path key={x} d={`M${x} 380V306H${x + 18}V380ZM${x - 3} 306H${x + 21}V298H${x - 3}Z`} />
          ))}
          {/* Gate pillars with caps and lanterns. */}
          {[GATE.from - 26, GATE.to].map((x) => (
            <path
              key={x}
              d={`M${x} 380V262H${x + 26}V380ZM${x - 6} 262H${x + 32}V252H${x - 6}Z` +
                `M${x + 6} 252V236H${x + 20}V252ZM${x + 4} 236L${x + 13} 226L${x + 22} 236Z`}
            />
          ))}
          {/* Arch and bars. */}
          <path
            d={`M${GATE.from} 300Q${(GATE.from + GATE.to) / 2} 214 ${GATE.to} 300` +
              `M${GATE.from} 314Q${(GATE.from + GATE.to) / 2} 238 ${GATE.to} 314`}
            strokeWidth="3"
            fill="none"
          />
          <path d={GATE_BARS} strokeWidth="2" fill="none" />
          <path d={`M${(GATE.from + GATE.to) / 2} 380V258`} strokeWidth="3" fill="none" />
        </g>
        {/* Lantern light. */}
        {[GATE.from - 13, GATE.to + 13].map((x) => (
          <g key={x}>
            <circle cx={x} cy="244" r="34" fill="url(#bd-glow)" />
            <rect x={x - 4} y="239" width="8" height="10" fill="#f0c77c" opacity="0.85" />
          </g>
        ))}
        <rect x="0" y="376" width={W} height="4" fill="#040708" />
      </svg>
    </div>
  )
}
