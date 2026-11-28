import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

// Größe des Logos in der Bildschirmmitte
const LOGO = 176
// Stern an der Spitze des Feenstabs, relativ zur Logo-Box (aus public/logo.svg, viewBox 512)
const SPITZE_X = 381.5 / 512
const SPITZE_Y = 284 / 512
// Griff des Stabs: Drehpunkt für den Schwung
const GRIFF = '43% 93%'

const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)'

// Fester Zufall, damit die Funken bei jedem Render gleich bleiben
function zufall(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FARBEN = ['#FFD54F', '#FFA000', '#FFFFFF', '#C7D2FE']

type Funke = { dx: number; dy: number; groesse: number; dauer: number; verzoegerung: number; dreh: number; farbe: string }

// Feenstaub: rieselt von der Stabspitze nach unten und zur Seite
const STAUB: Funke[] = (() => {
  const rnd = zufall(512)
  return Array.from({ length: 26 }, () => ({
    dx: -70 + rnd() * 140,
    dy: 40 + rnd() * 150,
    groesse: 5 + rnd() * 9,
    dauer: 1200 + rnd() * 900,
    verzoegerung: rnd() * 1400,
    dreh: -180 + rnd() * 360,
    farbe: FARBEN[Math.floor(rnd() * FARBEN.length)],
  }))
})()

// Funkenregen beim Schwung: rundum aus der Spitze
const REGEN: Funke[] = (() => {
  const rnd = zufall(2026)
  return Array.from({ length: 36 }, (_, i) => {
    const winkel = (i / 36) * Math.PI * 2 + rnd() * 0.3
    const weite = 120 + rnd() * 260
    return {
      dx: Math.cos(winkel) * weite,
      dy: Math.sin(winkel) * weite,
      groesse: 6 + rnd() * 12,
      dauer: 700 + rnd() * 500,
      verzoegerung: rnd() * 120,
      dreh: -270 + rnd() * 540,
      farbe: FARBEN[Math.floor(rnd() * FARBEN.length)],
    }
  })
})()

function Funken({ funken, endlos }: { funken: Funke[]; endlos: boolean }) {
  return funken.map((f, i) => (
    <span
      key={i}
      className="fee-funke"
      style={{
        '--dx': `${f.dx}px`,
        '--dy': `${f.dy}px`,
        '--dreh': `${f.dreh}deg`,
        width: f.groesse,
        height: f.groesse,
        marginLeft: -f.groesse / 2,
        marginTop: -f.groesse / 2,
        background: f.farbe,
        animationDuration: `${f.dauer}ms`,
        animationDelay: `${f.verzoegerung}ms`,
        animationIterationCount: endlos ? 'infinite' : 1,
      } as CSSProperties}
    />
  ))
}

type Phase = 'flug' | 'zauber' | 'schwung' | 'blitz'

type Props = {
  /** Position des Header-Logos, von dort startet der Flug */
  von: DOMRect
  /** Bildschirm ist vom Blitz bedeckt: jetzt ins Dashboard wechseln */
  onLandung: () => void
}

/**
 * Abschluss des Setups: das Logo fliegt in die Mitte, aus dem Feenstab rieselt Feenstaub,
 * ein Schwung des Stabs löst einen Lichtblitz aus, hinter dem das Dashboard erscheint.
 */
export function FeeFinale({ von, onLandung }: Props) {
  const logoRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('flug')
  const landungRef = useRef(onLandung)
  useEffect(() => {
    landungRef.current = onLandung
  }, [onLandung])

  // Layout-Effekt: der Flug muss vor dem ersten Paint starten, sonst blitzt das Logo kurz in der Mitte auf
  useLayoutEffect(() => {
    const logo = logoRef.current
    if (!logo) return

    // FLIP: an der Header-Position starten und in die (bereits gerenderte) Mitte fliegen
    const dx = von.left + von.width / 2 - window.innerWidth / 2
    const dy = von.top + von.height / 2 - window.innerHeight / 2
    const skala = von.width / LOGO
    logo.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(${skala})` }, { transform: 'none' }],
      { duration: 1000, easing: EASE_IN_OUT, fill: 'backwards' },
    )

    const zeiten = [
      window.setTimeout(() => setPhase('zauber'), 900),
      window.setTimeout(() => {
        setPhase('schwung')
        logo.animate(
          [
            { transform: 'rotate(0deg)' },
            { transform: 'rotate(-14deg)', offset: 0.45 },
            { transform: 'rotate(9deg)', offset: 0.8 },
            { transform: 'rotate(0deg)' },
          ],
          { duration: 650, easing: EASE_IN_OUT },
        )
      }, 2300),
      window.setTimeout(() => setPhase('blitz'), 2700),
      window.setTimeout(() => landungRef.current(), 3150),
    ]
    return () => zeiten.forEach(clearTimeout)
  }, [von])

  const spitze = {
    left: `calc(50% + ${(SPITZE_X - 0.5) * LOGO}px)`,
    top: `calc(50% + ${(SPITZE_Y - 0.5) * LOGO}px)`,
  }

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50">
      <div
        ref={logoRef}
        className="absolute left-1/2 top-1/2"
        style={{ width: LOGO, height: LOGO, marginLeft: -LOGO / 2, marginTop: -LOGO / 2, transformOrigin: GRIFF }}
      >
        <img
          src="/logo.svg"
          alt=""
          className="size-full transition-[filter] duration-700 ease-out"
          style={{
            filter: phase === 'flug'
              ? 'drop-shadow(0 0 0 rgb(255 193 7 / 0))'
              : 'drop-shadow(0 0 28px rgb(255 193 7 / 0.45))',
          }}
        />
        {/* Leuchten am Stern des Stabs */}
        <span
          className="fee-glanz absolute"
          data-phase={phase}
          style={{
            left: `${SPITZE_X * 100}%`,
            top: `${SPITZE_Y * 100}%`,
          }}
        />
        <span className="absolute" style={{ left: `${SPITZE_X * 100}%`, top: `${SPITZE_Y * 100}%` }}>
          {phase !== 'flug' && <Funken funken={STAUB} endlos />}
          {(phase === 'schwung' || phase === 'blitz') && <Funken funken={REGEN} endlos={false} />}
        </span>
      </div>

      {/* Lichtblitz aus der Stabspitze, bedeckt am Ende den ganzen Bildschirm */}
      {phase === 'blitz' && (
        <div
          className="fee-blitz absolute inset-0"
          style={{ '--fee-x': spitze.left, '--fee-y': spitze.top } as CSSProperties}
        />
      )}
    </div>
  )
}
