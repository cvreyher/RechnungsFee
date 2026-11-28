import { SchrittFormular } from './SchrittFormular'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type Props = {
  onNext: (betrag: string) => void
  onBack: () => void
  isLoading?: boolean
}

export function StepKassenbestand({ onNext, onBack, isLoading }: Props) {
  return (
    <SchrittFormular
      onSubmit={(e) => {
        e.preventDefault()
        const input = e.currentTarget.elements.namedItem('kassenbestand') as HTMLInputElement
        onNext(input.value || '0')
      }}
      onBack={onBack}
      isLoading={isLoading}
      weiterText="Einrichtung abschließen ✓"
    >
      <p className="text-sm text-foreground">
        Falls du bereits Bargeld in deiner Kasse hast, trag hier den aktuellen Bestand ein.
        Dieser Anfangsbestand wird als unveränderlicher Journaleintrag gespeichert.
      </p>
      <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-foreground">
        <strong>Kein Bargeld?</strong> Kein Problem – einfach 0 lassen und abschließen.
      </div>

      <Field>
        <FieldLabel htmlFor="kassenbestand">Bargeld-Anfangsbestand (€)</FieldLabel>
        <Input
          id="kassenbestand"
          name="kassenbestand"
          type="number"
          min="0"
          step="0.01"
          defaultValue="0"
        />
      </Field>
    </SchrittFormular>
  )
}
