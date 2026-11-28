import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Konto } from '../../api/client'
import { cn } from 'cn'
import { SchrittFormular, feldKlasse, fehlerKlasse, labelKlasse } from './SchrittFormular'

const KONTOTYPEN = [
  { value: 'geschaeftlich', label: 'Rein geschäftlich', desc: 'Alle Buchungen sind Betriebseinnahmen/-ausgaben.' },
  { value: 'mischkonto', label: 'Mischkonto', desc: 'Private und geschäftliche Buchungen werden getrennt klassifiziert.' },
] as const

const schema = z.object({
  name:     z.string().min(1, 'Name ist erforderlich'),
  kontotyp: z.enum(['geschaeftlich', 'mischkonto']),
})

type FormData = z.infer<typeof schema>

type Props = {
  onNext: (data: FormData) => void
  onBack: () => void
  defaultValues?: Partial<Konto>
}

export function StepKontotyp({ onNext, onBack, defaultValues }: Props) {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: defaultValues?.name ?? 'Geschäftskonto',
      kontotyp: defaultValues?.kontotyp === 'mischkonto' ? 'mischkonto' : 'geschaeftlich',
    },
  })
  const gewaehlt = watch('kontotyp')

  return (
    <SchrittFormular onSubmit={handleSubmit(onNext)} onBack={onBack}>
      <div>
        <label className={labelKlasse}>
          Kontobezeichnung <span className="text-red-500">*</span>
        </label>
        <input {...register('name')} placeholder="z.B. Geschäftskonto" className={feldKlasse} />
        {errors.name && <p className={fehlerKlasse}>{errors.name.message}</p>}
      </div>

      <div>
        <span className={labelKlasse}>Kontotyp</span>
        <div className="grid grid-cols-2 gap-3">
          {KONTOTYPEN.map(({ value, label, desc }) => (
            <label
              key={value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-colors',
                gewaehlt === value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/50',
              )}
            >
              <input type="radio" {...register('kontotyp')} value={value} className="mt-0.5 h-4 w-4" />
              <div>
                <span className="text-sm font-medium text-foreground">{label}</span>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            </label>
          ))}
        </div>
      </div>
    </SchrittFormular>
  )
}
