import { Controller, useForm } from 'react-hook-form'
import type { Unternehmen } from '../../api/client'
import { SchrittFormular } from './SchrittFormular'
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

const KONTENRAHMEN = [
  { value: 'SKR03', desc: 'Empfohlen für Freiberufler, Dienstleister & Gewerbetreibende (Handwerk, Handel, kleine Betriebe)' },
  { value: 'SKR04', desc: 'Empfohlen für Handels- & Industrieunternehmen (prozessorientiert)' },
  { value: 'SKR49', desc: 'Empfohlen für eingetragene Vereine (e.V.) & Non-Profits' },
] as const

type FormData = { kontenrahmen: 'SKR03' | 'SKR04' | 'SKR49' }

type Props = {
  onNext: (data: Partial<Unternehmen>) => void
  onBack: () => void
  defaultValues?: Partial<Unternehmen>
}

export function StepKontenrahmen({ onNext, onBack, defaultValues }: Props) {
  const { control, handleSubmit } = useForm<FormData>({
    defaultValues: { kontenrahmen: defaultValues?.kontenrahmen ?? 'SKR03' },
  })

  return (
    <SchrittFormular onSubmit={handleSubmit((data) => onNext(data))} onBack={onBack}>
      <Controller
        control={control}
        name="kontenrahmen"
        render={({ field }) => (
          <RadioGroup value={field.value} onValueChange={field.onChange} aria-label="Kontenrahmen">
            {KONTENRAHMEN.map(({ value, desc }) => (
              <FieldLabel key={value} htmlFor={`setup-${value}`}>
                <Field orientation="horizontal">
                  <RadioGroupItem id={`setup-${value}`} value={value} />
                  <FieldContent>
                    <FieldTitle>{value}</FieldTitle>
                    <FieldDescription>{desc}</FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        )}
      />
      <p className="text-sm text-foreground">
        Diese Zuordnungen sind Empfehlungen. Du kannst jeden Kontenrahmen unabhängig von deiner Tätigkeit verwenden – entscheidend ist, was dein Steuerberater oder dein Finanzamt erwartet.
      </p>
    </SchrittFormular>
  )
}
