import { useEffect, useRef } from 'react'

import { cn } from '@/lib/utils'

type Stern = {
  x: number       // Position in CSS-Pixeln
  y: number
  r: number       // Radius in CSS-Pixeln
  hell: number    // Grundhelligkeit 0..1
  tiefe: number   // 0.2 (fern) .. 1 (nah) - nahe Sterne driften schneller (Parallaxe)
  tempo: number   // Funkel-Geschwindigkeit
  phase: number   // Startversatz, damit nicht alle gleichzeitig funkeln
  farbe: string   // leicht bläulich, weiß oder warm
}

type Schnuppe = {
  x: number
  y: number
  vx: number      // px pro Sekunde
  vy: number
  laenge: number  // Schweiflänge in px
  alter: number   // Sekunden seit Start
  dauer: number   // Lebensdauer in Sekunden
}

// Fester Zufallsgenerator (mulberry32): gleiche Fenstergröße -> gleicher Sternenhimmel
function zufall(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const FARBEN = ['255, 255, 255', '199, 210, 254', '224, 231, 255', '254, 243, 199'] // weiß, indigo-200, indigo-100, amber-100

function erzeugeSterne(breite: number, hoehe: number, dichte: number): Stern[] {
  const rnd = zufall(20251128)
  const anzahl = Math.round(((breite * hoehe) / 10_000) * dichte)
  return Array.from({ length: anzahl }, () => {
    const tiefe = [0.2, 0.5, 1][Math.floor(rnd() * 3)] // drei Ebenen
    const gross = tiefe === 1 && rnd() > 0.75           // wenige hellere, größere Sterne vorne
    return {
      x: rnd() * breite,
      y: rnd() * hoehe,
      r: gross ? 1 + rnd() * 0.7 : 0.25 + tiefe * 0.6 * rnd() + 0.15,
      hell: gross ? 0.75 + rnd() * 0.25 : 0.2 + tiefe * 0.35 + rnd() * 0.25,
      tiefe,
      tempo: 0.4 + rnd() * 1.4,
      phase: rnd() * Math.PI * 2,
      farbe: FARBEN[rnd() > 0.8 ? 1 + Math.floor(rnd() * 3) : 0],
    }
  })
}

function neueSchnuppe(breite: number, hoehe: number): Schnuppe {
  // Start oben bzw. rechts außerhalb der Mitte, Flug schräg nach links unten
  const winkel = (200 + Math.random() * 25) * (Math.PI / 180)
  const tempo = 650 + Math.random() * 450
  return {
    x: breite * (0.3 + Math.random() * 0.7),
    y: hoehe * Math.random() * 0.45,
    vx: Math.cos(winkel) * tempo,  // cos(200°..225°) < 0 -> nach links
    vy: -Math.sin(winkel) * tempo,          // sin < 0 -> nach unten
    laenge: 90 + Math.random() * 110,
    alter: 0,
    dauer: 0.7 + Math.random() * 0.6,
  }
}

export type FeeBackgroundProps = {
  /** Sterne pro 10.000 px² (Standard 2.2). */
  dichte?: number
  /** Sterne funkeln lassen. */
  funkeln?: boolean
  /** Drift der nahen Sterne in px pro Sekunde (fernere entsprechend langsamer). 0 = stillstehend. */
  drift?: number
  /** Sternschnuppen zeigen. */
  sternschnuppen?: boolean
  /** Mittlerer Abstand zwischen zwei Sternschnuppen in Sekunden. */
  schnuppenAbstand?: number
  /** Warp-Flug: die Sterne beschleunigen radial aus der Mitte, als rase man durchs All. */
  warp?: boolean
  className?: string
}

/**
 * Sternenhimmel auf Schwarz als Vollbild-Hintergrund (z. B. für den Setup-Bildschirm):
 * leicht driftende, funkelnde Sterne in drei Tiefenebenen und gelegentliche Sternschnuppen.
 * Bei „Bewegung reduzieren“ (prefers-reduced-motion) wird ein stehender Himmel gezeichnet.
 * Liegt fest hinter dem Inhalt und fängt keine Klicks ab - der Inhalt braucht `relative z-10`.
 */
export function FeeBackground({
  dichte = 2.2,
  funkeln = true,
  drift = 6,
  sternschnuppen = true,
  schnuppenAbstand = 6,
  warp = false,
  className,
}: FeeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Über eine Ref, damit das Umschalten den Himmel nicht neu erzeugt
  const warpRef = useRef(warp)
  useEffect(() => {
    warpRef.current = warp
  }, [warp])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let sterne: Stern[] = []
    let schnuppen: Schnuppe[] = []
    let breite = 0
    let hoehe = 0
    let frame = 0
    let letzteZeit = 0
    let naechsteSchnuppe = 1.5 + Math.random() * schnuppenAbstand
    let warpAnteil = 0 // 0..1, steigt linear an und wird quadratisch zur Geschwindigkeit

    const zeichneWarp = (w: number) => {
      const cx = breite / 2
      const cy = hoehe / 2
      const nah = Math.min(breite, hoehe) * 0.12
      ctx.lineCap = 'round'
      for (const s of sterne) {
        const dx = s.x - cx
        const dy = s.y - cy
        // Schweif zeigt zur Mitte; nahe der Mitte schwach, außen hell (Perspektive)
        const schweif = Math.min(0.6, w * 0.45 * (0.4 + s.tiefe))
        const sichtbar = Math.min(1, Math.hypot(dx, dy) / nah)
        ctx.strokeStyle = `rgba(${s.farbe}, ${Math.min(1, s.hell * (0.7 + 0.6 * w)) * sichtbar})`
        ctx.lineWidth = s.r * (1.2 + w)
        ctx.beginPath()
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(cx + dx * (1 - schweif), cy + dy * (1 - schweif))
        ctx.stroke()
      }
    }

    const zeichneSterne = (zeit: number) => {
      for (const s of sterne) {
        const flackern = ruhig || !funkeln ? 1 : 0.65 + 0.35 * Math.sin(zeit * 0.001 * s.tempo + s.phase)
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${s.farbe}, ${s.hell * flackern})`
        ctx.fill()
      }
    }

    const zeichneSchnuppen = () => {
      ctx.lineCap = 'round'
      for (const s of schnuppen) {
        const fortschritt = s.alter / s.dauer
        // Einblenden, dann Ausblenden
        const alpha = fortschritt < 0.15 ? fortschritt / 0.15 : 1 - (fortschritt - 0.15) / 0.85
        const tempo = Math.hypot(s.vx, s.vy)
        const ex = s.x - (s.vx / tempo) * s.laenge
        const ey = s.y - (s.vy / tempo) * s.laenge
        const verlauf = ctx.createLinearGradient(s.x, s.y, ex, ey)
        verlauf.addColorStop(0, `rgba(255, 255, 255, ${0.9 * alpha})`)
        verlauf.addColorStop(0.3, `rgba(199, 210, 254, ${0.35 * alpha})`)
        verlauf.addColorStop(1, 'rgba(199, 210, 254, 0)')
        ctx.strokeStyle = verlauf
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(ex, ey)
        ctx.stroke()
        // heller Kopf
        ctx.beginPath()
        ctx.arc(s.x, s.y, 1.3, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
        ctx.fill()
      }
    }

    const groesse = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      breite = canvas.clientWidth
      hoehe = canvas.clientHeight
      canvas.width = Math.round(breite * dpr)
      canvas.height = Math.round(hoehe * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sterne = erzeugeSterne(breite, hoehe, dichte)
      if (ruhig) {
        ctx.clearRect(0, 0, breite, hoehe)
        zeichneSterne(0)
      }
    }

    const schleife = (zeit: number) => {
      // Zeitschritt begrenzen, damit nach einem inaktiven Tab nichts springt
      const dt = letzteZeit ? Math.min((zeit - letzteZeit) / 1000, 0.05) : 0
      letzteZeit = zeit

      warpAnteil = warpRef.current ? Math.min(1, warpAnteil + dt / 1.8) : Math.max(0, warpAnteil - dt / 0.6)
      const w = warpAnteil * warpAnteil

      if (w > 0) {
        // Warp: radial nach außen, je weiter draußen desto schneller; draußen angekommen neu nahe der Mitte
        const cx = breite / 2
        const cy = hoehe / 2
        const start = Math.min(breite, hoehe) * 0.08
        for (const s of sterne) {
          const k = 1 + w * 2.8 * (0.4 + s.tiefe) * dt
          s.x = cx + (s.x - cx) * k
          s.y = cy + (s.y - cy) * k
          if (s.x < -20 || s.x > breite + 20 || s.y < -20 || s.y > hoehe + 20) {
            const winkel = Math.random() * Math.PI * 2
            const r = 4 + Math.random() * start
            s.x = cx + Math.cos(winkel) * r
            s.y = cy + Math.sin(winkel) * r
          }
        }
      } else {
        // Drift nach links oben, mit Umlauf an den Rändern
        for (const s of sterne) {
          s.x -= drift * s.tiefe * dt
          s.y -= drift * 0.35 * s.tiefe * dt
          if (s.x < -2) s.x += breite + 4
          if (s.y < -2) s.y += hoehe + 4
        }
      }

      if (sternschnuppen) {
        naechsteSchnuppe -= dt
        if (naechsteSchnuppe <= 0) {
          schnuppen.push(neueSchnuppe(breite, hoehe))
          naechsteSchnuppe = schnuppenAbstand * (0.5 + Math.random())
        }
        for (const s of schnuppen) {
          s.x += s.vx * dt
          s.y += s.vy * dt
          s.alter += dt
        }
        schnuppen = schnuppen.filter((s) => s.alter < s.dauer)
      }

      ctx.clearRect(0, 0, breite, hoehe)
      if (w > 0.02) zeichneWarp(w)
      else zeichneSterne(zeit)
      zeichneSchnuppen()
      frame = requestAnimationFrame(schleife)
    }

    groesse()
    const beobachter = new ResizeObserver(groesse)
    beobachter.observe(canvas)
    if (!ruhig) frame = requestAnimationFrame(schleife)

    return () => {
      beobachter.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [dichte, funkeln, drift, sternschnuppen, schnuppenAbstand])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn('pointer-events-none fixed inset-0 z-0 size-full bg-black', className)}
    />
  )
}
