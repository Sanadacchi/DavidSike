/*
 * Hand-drawn SVG props for the photoshoot prep. Each prop is drawn pointing
 * at its "work end" so the timeline can aim it at a letter.
 */

export function MakeupBrush() {
  // bristle tip at the left (x≈0, y≈30)
  return (
    <svg viewBox="0 0 320 60">
      <defs>
        <linearGradient id="br-bristle" x1="0" x2="1">
          <stop offset="0" stopColor="#f1d3c2" />
          <stop offset="0.55" stopColor="#c99a82" />
          <stop offset="1" stopColor="#4a342b" />
        </linearGradient>
        <linearGradient id="br-ferrule" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e2d6" />
          <stop offset="0.35" stopColor="#d4a993" />
          <stop offset="0.6" stopColor="#9c6e5b" />
          <stop offset="1" stopColor="#e0bba7" />
        </linearGradient>
        <linearGradient id="br-handle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3a3e" />
          <stop offset="0.3" stopColor="#141416" />
          <stop offset="0.75" stopColor="#050506" />
          <stop offset="1" stopColor="#2a2a2d" />
        </linearGradient>
      </defs>
      <path d="M4 30 C4 8 40 2 78 14 L96 22 L96 38 L78 46 C40 58 4 52 4 30 Z" fill="url(#br-bristle)" />
      <path d="M14 22 C30 14 52 14 72 19" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.5" fill="none" />
      <path d="M14 38 C34 44 52 44 72 41" stroke="#6b4a3c" strokeOpacity="0.4" strokeWidth="1.2" fill="none" />
      <rect x="94" y="19" width="44" height="22" rx="3" fill="url(#br-ferrule)" />
      <rect x="100" y="19" width="1.4" height="22" fill="#fff" opacity="0.5" />
      <path d="M137 20 L300 25 Q314 30 300 35 L137 40 Z" fill="url(#br-handle)" />
      <path d="M142 23 L296 27" stroke="#fff" strokeOpacity="0.28" strokeWidth="1.2" />
    </svg>
  )
}

export function PowderPuff() {
  return (
    <svg viewBox="0 0 140 140">
      <defs>
        <radialGradient id="puff-body" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff6f0" />
          <stop offset="0.6" stopColor="#f2d8cb" />
          <stop offset="1" stopColor="#cfa894" />
        </radialGradient>
        <linearGradient id="puff-ribbon" x1="0" x2="1">
          <stop offset="0" stopColor="#1b1b1d" />
          <stop offset="0.5" stopColor="#3b3b40" />
          <stop offset="1" stopColor="#111113" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="70" r="62" fill="url(#puff-body)" />
      <circle cx="70" cy="70" r="55" fill="none" stroke="#b98d78" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="2.5 3.5" />
      <path d="M14 58 Q70 46 126 58 L126 80 Q70 68 14 80 Z" fill="url(#puff-ribbon)" />
      <path d="M18 61 Q70 50 122 61" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.2" fill="none" />
    </svg>
  )
}

export function TapeMeasure() {
  // case at the left, tape running to the right from y≈38
  const ticks = []
  for (let i = 0; i <= 120; i++) {
    const x = 70 + i * 5
    const h = i % 10 === 0 ? 12 : i % 5 === 0 ? 8 : 5
    ticks.push(<rect key={i} x={x} y={28} width={0.9} height={h} fill="#1a1608" />)
    if (i % 10 === 0 && i > 0) {
      ticks.push(
        <text key={'t' + i} x={x + 2} y={47} fontSize="8.5" fontFamily="DM Mono, monospace" fill="#1a1608">
          {i / 10}
        </text>,
      )
    }
  }
  return (
    <svg viewBox="0 0 680 80">
      <defs>
        <linearGradient id="tm-tape" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6d65a" />
          <stop offset="1" stopColor="#dcb42c" />
        </linearGradient>
        <radialGradient id="tm-case" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#4a4a50" />
          <stop offset="0.6" stopColor="#1c1c1f" />
          <stop offset="1" stopColor="#060607" />
        </radialGradient>
      </defs>
      <g className="tm-tape">
        <rect x="60" y="27" width="610" height="24" fill="url(#tm-tape)" />
        {ticks}
        <rect x="664" y="24" width="8" height="30" rx="1" fill="#9a9aa0" />
      </g>
      <circle cx="40" cy="40" r="38" fill="url(#tm-case)" />
      <circle cx="40" cy="40" r="15" fill="#d0121b" />
      <circle cx="40" cy="40" r="6" fill="#2a2a2e" />
      <path d="M12 24 A32 32 0 0 1 56 9" stroke="#fff" strokeOpacity="0.3" strokeWidth="2" fill="none" />
    </svg>
  )
}

export function Comb() {
  const teeth = []
  for (let i = 0; i < 34; i++) {
    const long = i > 14
    teeth.push(<rect key={i} x={10 + i * 6.6} y={26} width={3.4} height={long ? 30 : 24} rx={1.6} fill="url(#comb-body)" />)
  }
  return (
    <svg viewBox="0 0 250 64">
      <defs>
        <linearGradient id="comb-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3a3e" />
          <stop offset="0.5" stopColor="#121214" />
          <stop offset="1" stopColor="#1f1f22" />
        </linearGradient>
      </defs>
      {teeth}
      <rect x="4" y="6" width="236" height="24" rx="8" fill="url(#comb-body)" />
      <path d="M12 11 L232 11" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.5" />
    </svg>
  )
}

export function Pin() {
  return (
    <svg viewBox="0 0 16 90">
      <defs>
        <radialGradient id="pin-head" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#f0ece4" />
          <stop offset="1" stopColor="#b9b2a5" />
        </radialGradient>
        <linearGradient id="pin-shaft" x1="0" x2="1">
          <stop offset="0" stopColor="#8d9096" />
          <stop offset="0.5" stopColor="#f2f3f5" />
          <stop offset="1" stopColor="#6d7076" />
        </linearGradient>
      </defs>
      <path d="M7 12 L9 12 L8.3 88 L7.7 88 Z" fill="url(#pin-shaft)" />
      <circle cx="8" cy="8" r="7.5" fill="url(#pin-head)" />
    </svg>
  )
}

export function Steamer() {
  // steam plate faces up (top edge), handle below
  const holes = []
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 6; c++) holes.push(<circle key={r + '-' + c} cx={42 + c * 15} cy={22 + r * 11} r={2.2} fill="#7d8187" />)
  return (
    <svg viewBox="0 0 160 240">
      <defs>
        <linearGradient id="st-body" x1="0" x2="1">
          <stop offset="0" stopColor="#d9dbde" />
          <stop offset="0.35" stopColor="#ffffff" />
          <stop offset="0.8" stopColor="#e7e8ea" />
          <stop offset="1" stopColor="#b8bbc0" />
        </linearGradient>
        <linearGradient id="st-plate" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9ebee" />
          <stop offset="1" stopColor="#a9adb3" />
        </linearGradient>
      </defs>
      <rect x="26" y="8" width="108" height="52" rx="16" fill="url(#st-plate)" />
      {holes}
      <path d="M34 58 L126 58 L110 150 L50 150 Z" fill="url(#st-body)" />
      <rect x="62" y="96" width="36" height="22" rx="6" fill="#16161a" />
      <circle cx="80" cy="107" r="4" fill="#3fd27c" />
      <rect x="58" y="148" width="44" height="84" rx="14" fill="#151517" />
      <rect x="64" y="156" width="6" height="66" rx="3" fill="#fff" opacity="0.12" />
    </svg>
  )
}

export function LintRoller() {
  // roller at the top, handle hanging down
  const stripes = []
  for (let i = 0; i < 7; i++) stripes.push(<rect key={i} x={16 + i * 16} y={8} width={1} height={52} fill="#c9c6bd" />)
  return (
    <svg viewBox="0 0 150 250">
      <defs>
        <linearGradient id="lr-roll" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f6f2" />
          <stop offset="0.5" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d6d3ca" />
        </linearGradient>
        <linearGradient id="lr-handle" x1="0" x2="1">
          <stop offset="0" stopColor="#2a2a2e" />
          <stop offset="0.4" stopColor="#4b4b52" />
          <stop offset="1" stopColor="#0d0d0f" />
        </linearGradient>
      </defs>
      <rect x="8" y="6" width="134" height="56" rx="9" fill="url(#lr-roll)" />
      {stripes}
      <rect x="2" y="26" width="8" height="16" rx="2" fill="#2a2a2e" />
      <rect x="140" y="26" width="8" height="16" rx="2" fill="#2a2a2e" />
      <path d="M145 34 Q150 70 80 92 L80 110" stroke="#2a2a2e" strokeWidth="6" fill="none" strokeLinecap="round" />
      <rect x="66" y="104" width="28" height="140" rx="12" fill="url(#lr-handle)" />
    </svg>
  )
}

export function ScissorBlade({ upper }: { upper: boolean }) {
  // pivot at (70, 50) in a 220x100 box; blades point left
  return (
    <svg viewBox="0 0 220 100">
      <defs>
        <linearGradient id={upper ? 'sc-b1' : 'sc-b2'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5f6f8" />
          <stop offset="0.5" stopColor="#b5b9bf" />
          <stop offset="1" stopColor="#6b6f76" />
        </linearGradient>
      </defs>
      {upper ? (
        <>
          <path d="M4 49 L70 44 L80 50 L70 52 Z" fill="url(#sc-b1)" />
          <path d="M78 48 Q110 30 150 30" stroke="#1b1b1d" strokeWidth="9" fill="none" strokeLinecap="round" />
          <ellipse cx="172" cy="28" rx="24" ry="16" fill="none" stroke="#1b1b1d" strokeWidth="8" />
        </>
      ) : (
        <>
          <path d="M4 51 L70 48 L80 50 L70 56 Z" fill="url(#sc-b2)" />
          <path d="M78 52 Q110 70 150 70" stroke="#1b1b1d" strokeWidth="9" fill="none" strokeLinecap="round" />
          <ellipse cx="172" cy="72" rx="24" ry="16" fill="none" stroke="#1b1b1d" strokeWidth="8" />
          <circle cx="72" cy="50" r="4" fill="#3a3a3e" />
          <circle cx="72" cy="50" r="1.6" fill="#c9ccd1" />
        </>
      )}
    </svg>
  )
}

export function HairSpray() {
  return (
    <svg viewBox="0 0 90 240">
      <defs>
        <linearGradient id="hs-can" x1="0" x2="1">
          <stop offset="0" stopColor="#1a1a1c" />
          <stop offset="0.28" stopColor="#5a5a60" />
          <stop offset="0.42" stopColor="#2a2a2e" />
          <stop offset="1" stopColor="#0b0b0c" />
        </linearGradient>
        <linearGradient id="hs-cap" x1="0" x2="1">
          <stop offset="0" stopColor="#b8bbc0" />
          <stop offset="0.35" stopColor="#ffffff" />
          <stop offset="1" stopColor="#8b8f95" />
        </linearGradient>
      </defs>
      <rect x="30" y="4" width="22" height="14" rx="3" fill="#e9e9ec" />
      <rect x="12" y="4" width="20" height="6" rx="2" fill="#1b1b1d" />
      <path d="M22 18 L60 18 L68 40 L14 40 Z" fill="url(#hs-cap)" />
      <rect x="10" y="40" width="70" height="194" rx="8" fill="url(#hs-can)" />
      <text x="45" y="150" textAnchor="middle" fontSize="11" fill="#fff" fontFamily="Bodoni Moda Variable, serif" letterSpacing="2" transform="rotate(-90 45 150)">
        HOLD Nº 5
      </text>
    </svg>
  )
}

export function Reflector() {
  return (
    <svg viewBox="0 0 320 320">
      <defs>
        <radialGradient id="rf-face" cx="0.38" cy="0.32" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#e4e6e9" />
          <stop offset="0.7" stopColor="#b9bdc3" />
          <stop offset="1" stopColor="#f4f5f7" />
        </radialGradient>
        <filter id="rf-crinkle">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" />
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.35 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <circle cx="160" cy="160" r="152" fill="#111113" />
      <circle cx="160" cy="160" r="144" fill="url(#rf-face)" />
      <circle cx="160" cy="160" r="144" fill="#000" filter="url(#rf-crinkle)" opacity="0.6" />
      <path d="M60 100 Q160 40 260 110" stroke="#fff" strokeWidth="10" strokeOpacity="0.6" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Sparkle() {
  return (
    <svg viewBox="0 0 40 40">
      <path d="M20 0 C21 14 26 19 40 20 C26 21 21 26 20 40 C19 26 14 21 0 20 C14 19 19 14 20 0 Z" fill="#fff" />
      <path d="M20 6 C20.6 15 25 19.4 34 20 C25 20.6 20.6 25 20 34 C19.4 25 15 20.6 6 20 C15 19.4 19.4 15 20 6 Z" fill="#c9ccd1" opacity="0.5" />
    </svg>
  )
}

export function SpikeMark() {
  return (
    <svg viewBox="0 0 60 30">
      <rect x="6" y="12" width="48" height="6" rx="1" fill="#d9d5cc" transform="rotate(18 30 15)" />
      <rect x="6" y="12" width="48" height="6" rx="1" fill="#e3dfd6" transform="rotate(-18 30 15)" />
    </svg>
  )
}
