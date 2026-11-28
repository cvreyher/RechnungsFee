import { useForm } from 'react-hook-form'
import type { Unternehmen } from '../../api/client'
import { cn } from 'cn'
import { SchrittFormular } from './SchrittFormular'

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
  const { register, handleSubmit, watch } = useForm<FormData>({
    defaultValues: { kontenrahmen: defaultValues?.kontenrahmen ?? 'SKR03' },
  })
  const gewaehlt = watch('kontenrahmen')

  return (
    <SchrittFormular onSubmit={handleSubmit((data) => onNext(data))} onBack={onBack}>
      <div className="space-y-2">
        {KONTENRAHMEN.map(({ value, desc }) => (
          <label
            key={value}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors',
              gewaehlt === value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/50',
            )}
          >
            <input type="radio" {...register('kontenrahmen')} value={value} className="mt-0.5 h-4 w-4" />
            <div>
              <span className="text-sm font-medium text-foreground">{value}</span>
              <p className="text-xs text-muted-foreground">{desc}</p>
            </div>
          </label>
        ))}
      </div>
      <p className="text-sm text-foreground">
        Diese Zuordnungen sind Empfehlungen. Du kannst jeden Kontenrahmen unabhängig von deiner Tätigkeit verwenden – entscheidend ist, was dein Steuerberater oder dein Finanzamt erwartet.
      </p>
    </SchrittFormular>
  )
}
