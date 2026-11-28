import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Konto } from '../../api/client'
import { SchrittFormular } from './SchrittFormular'
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel, FieldSet, FieldLegend, FieldTitle } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'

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
  const { register, control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: defaultValues?.name ?? 'Geschäftskonto',
      kontotyp: defaultValues?.kontotyp === 'mischkonto' ? 'mischkonto' : 'geschaeftlich',
    },
  })

  return (
    <SchrittFormular onSubmit={handleSubmit(onNext)} onBack={onBack}>
      <Field data-invalid={!!errors.name}>
        <FieldLabel htmlFor="setup-kontoname">Kontobezeichnung <span className="text-destructive">*</span></FieldLabel>
        <Input id="setup-kontoname" {...register('name')} placeholder="z.B. Geschäftskonto" aria-invalid={!!errors.name} />
        <FieldError errors={[errors.name]} />
      </Field>

      <FieldSet>
        <FieldLegend variant="label">Kontotyp</FieldLegend>
        <Controller
          control={control}
          name="kontotyp"
          render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={field.onChange} className="grid-cols-2">
              {KONTOTYPEN.map(({ value, label, desc }) => (
                <FieldLabel key={value} htmlFor={`setup-${value}`}>
                  <Field orientation="horizontal">
                    <RadioGroupItem id={`setup-${value}`} value={value} />
                    <FieldContent>
                      <FieldTitle>{label}</FieldTitle>
                      <FieldDescription>{desc}</FieldDescription>
                    </FieldContent>
                  </Field>
                </FieldLabel>
              ))}
            </RadioGroup>
          )}
        />
      </FieldSet>
    </SchrittFormular>
  )
}
