import { useState } from 'react'
import type { Unternehmen } from '../../api/client'
import { cn } from 'cn'
import { SchrittFormular } from './SchrittFormular'
import { BERUFSGRUPPEN, findeBerufsgruppe, type Berufsgruppe } from './berufsgruppen'

type Props = {
  onNext: (data: Partial<Unternehmen>, berufsgruppe: string | null) => void
  onBack: () => void
  defaultValues?: Partial<Unternehmen>
  /** Label der zuletzt gewählten Berufsgruppe, damit die Auswahl beim Zurückgehen erhalten bleibt */
  berufsgruppe?: string | null
}

export function StepTaetigkeit({ onNext, onBack, defaultValues, berufsgruppe }: Props) {
  const [selectedBeruf, setSelectedBeruf] = useState<Berufsgruppe | null>(() => findeBerufsgruppe(berufsgruppe))

  function weiter() {
    const label = selectedBeruf?.label ?? null
    // Vorbelegungen nur bei geänderter Auswahl setzen, damit eigene Eingaben im nächsten Schritt erhalten bleiben
    if (!selectedBeruf || label === berufsgruppe) {
      onNext({}, label)
      return
    }
    const istArzt = selectedBeruf.label === 'Arzt / Ärztin'
    onNext({
      berufsbezeichnung: selectedBeruf.wert || defaultValues?.berufsbezeichnung || '',
      kammer_mitgliedschaft: selectedBeruf.kammer ? selectedBeruf.kammer + ' ' : '',
      // Issue #492: Heilberufe sind nach § 4 Nr. 14 UStG steuerfrei - im Schritt „Steuerliches" änderbar
      ...(istArzt
        ? { steuerbefreiung_4: '4_nr_14' as const }
        : defaultValues?.steuerbefreiung_4 === '4_nr_14' ? { steuerbefreiung_4: null } : {}),
    }, label)
  }

  return (
    <SchrittFormular
      onSubmit={(e) => { e.preventDefault(); weiter() }}
      onBack={onBack}
      zurueckText="← Zur Auswahl"
    >
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Berufsgruppe">
        {BERUFSGRUPPEN.map((beruf) => {
          const aktiv = selectedBeruf?.label === beruf.label
          return (
            <button
              key={beruf.wert + beruf.label}
              type="button"
              role="radio"
              aria-checked={aktiv}
              onClick={() => setSelectedBeruf(beruf)}
              className={cn(
                'group relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-xs font-medium outline-none transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-ring/50',
                aktiv
                  ? 'border-primary bg-primary/5 text-foreground shadow-sm ring-1 ring-primary'
                  : 'border-border bg-card text-muted-foreground hover:border-foreground/20 hover:bg-muted/50 hover:text-foreground',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'flex size-9 items-center justify-center rounded-lg text-lg leading-none transition-colors',
                  aktiv ? 'bg-primary/10' : 'bg-muted group-hover:bg-background',
                )}
              >
                {beruf.emoji}
              </span>
              <span className="text-center leading-tight text-balance">{beruf.label}</span>
              {aktiv && (
                <span
                  aria-hidden
                  className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] leading-none text-primary-foreground"
                >
                  ✓
                </span>
              )}
            </button>
          )
        })}
      </div>
    </SchrittFormular>
  )
}
