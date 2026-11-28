import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Unternehmen } from '../../api/client'
import { SchrittFormular } from './SchrittFormular'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

const schema = z.object({
  email:        z.string().email('Ungültige E-Mail').optional().or(z.literal('')),
  telefon:      z.string().optional(),
  steuernummer: z.string().optional(),
  finanzamt:    z.string().optional(),
})

type FormData = z.infer<typeof schema>

type Props = {
  onNext: (data: Partial<Unternehmen>) => void
  onBack: () => void
  defaultValues?: Partial<Unternehmen>
}

export function StepKontakt({ onNext, onBack, defaultValues }: Props) {
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email:        defaultValues?.email ?? '',
      telefon:      defaultValues?.telefon ?? '',
      steuernummer: defaultValues?.steuernummer ?? '',
      finanzamt:    defaultValues?.finanzamt ?? '',
    },
  })

  return (
    <SchrittFormular onSubmit={handleSubmit((data) => onNext(data))} onBack={onBack}>
      <div className="grid grid-cols-2 gap-4">
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="setup-email">E-Mail</FieldLabel>
          <Input id="setup-email" {...register('email')} type="email" placeholder="maria@beispiel.de" aria-invalid={!!errors.email} />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field>
          <FieldLabel htmlFor="setup-telefon">Telefon</FieldLabel>
          <Input id="setup-telefon" {...register('telefon')} placeholder="+49 30 12345678" />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor="setup-steuernummer">Steuernummer</FieldLabel>
          <Input id="setup-steuernummer" {...register('steuernummer')} placeholder="12/345/67890" />
        </Field>
        <Field>
          <FieldLabel htmlFor="setup-finanzamt">Finanzamt</FieldLabel>
          <Input id="setup-finanzamt" {...register('finanzamt')} placeholder="Finanzamt Berlin-Mitte" />
        </Field>
      </div>
      <p className="text-sm text-foreground">
        Noch keine Steuernummer vom Finanzamt? Kannst du leer lassen und später unter Einstellungen ergänzen – wird erst für Rechnungen nach §14 UStG benötigt.
      </p>
    </SchrittFormular>
  )
}
