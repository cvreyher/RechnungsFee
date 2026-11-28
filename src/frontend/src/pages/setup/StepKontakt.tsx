import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Unternehmen } from '../../api/client'
import { SchrittFormular, feldKlasse, fehlerKlasse, labelKlasse } from './SchrittFormular'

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
        <div>
          <label className={labelKlasse}>E-Mail</label>
          <input {...register('email')} type="email" placeholder="maria@beispiel.de" className={feldKlasse} />
          {errors.email && <p className={fehlerKlasse}>{errors.email.message}</p>}
        </div>
        <div>
          <label className={labelKlasse}>Telefon</label>
          <input {...register('telefon')} placeholder="+49 30 12345678" className={feldKlasse} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelKlasse}>Steuernummer</label>
          <input {...register('steuernummer')} placeholder="12/345/67890" className={feldKlasse} />
        </div>
        <div>
          <label className={labelKlasse}>Finanzamt</label>
          <input {...register('finanzamt')} placeholder="Finanzamt Berlin-Mitte" className={feldKlasse} />
        </div>
      </div>
      <p className="text-sm text-foreground">
        Noch keine Steuernummer vom Finanzamt? Kannst du leer lassen und später unter Einstellungen ergänzen – wird erst für Rechnungen nach §14 UStG benötigt.
      </p>
    </SchrittFormular>
  )
}
