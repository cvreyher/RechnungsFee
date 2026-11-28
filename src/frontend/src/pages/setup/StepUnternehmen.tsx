import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Unternehmen } from '../../api/client'
import { SchrittFormular, feldKlasse, fehlerKlasse, labelKlasse } from './SchrittFormular'

// Erlaubte Zeichen für ZUGFeRD/XRechnung: keine XML-Steuerzeichen (außer Tab, LF, CR)
const xmlSauber = (label: string) =>
  // eslint-disable-next-line no-control-regex -- Steuerzeichen bewusst ausgeschlossen (siehe oben)
  z.string().regex(/^[^\x00-\x08\x0B\x0C\x0E-\x1F\x7F]*$/, `${label} enthält ungültige Zeichen`)

const schema = z.object({
  firmenname:            xmlSauber('Firmenname').max(200, 'Maximal 200 Zeichen').optional().or(z.literal('')),
  vorname:               xmlSauber('Vorname').max(100, 'Maximal 100 Zeichen').optional().or(z.literal('')),
  nachname:              xmlSauber('Nachname').max(100, 'Maximal 100 Zeichen').optional().or(z.literal('')),
  strasse:               xmlSauber('Straße').min(1, 'Straße ist erforderlich').max(200, 'Maximal 200 Zeichen'),
  hausnummer:            z.string().min(1, 'Hausnummer ist erforderlich').max(10, 'Maximal 10 Zeichen'),
  plz:                   z.string()
    .min(4, 'PLZ ist erforderlich')
    .max(10, 'Maximal 10 Zeichen')
    .regex(/^[0-9A-Za-z\s-]+$/, 'PLZ enthält ungültige Zeichen'),
  ort:                   xmlSauber('Ort').min(1, 'Ort ist erforderlich').max(200, 'Maximal 200 Zeichen'),
}).superRefine((data, ctx) => {
  const hatFirma = !!(data.firmenname?.trim())
  const hatName  = !!(data.vorname?.trim() || data.nachname?.trim())
  if (!hatFirma && !hatName) {
    ctx.addIssue({ code: 'custom', path: ['firmenname'], message: 'Firmenname oder Vor- und Nachname ist erforderlich' })
  }
})

type FormData = z.infer<typeof schema>

type Props = {
  onNext: (data: Partial<Unternehmen>) => void
  onBack: () => void
  defaultValues?: Partial<Unternehmen>
}

export function StepUnternehmen({ onNext, onBack, defaultValues }: Props) {
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      firmenname: defaultValues?.firmenname ?? '',
      vorname:    defaultValues?.vorname ?? '',
      nachname:   defaultValues?.nachname ?? '',
      strasse:    defaultValues?.strasse ?? '',
      hausnummer: defaultValues?.hausnummer ?? '',
      plz:        defaultValues?.plz ?? '',
      ort:        defaultValues?.ort ?? '',
    },
  })

  const pflicht = <span className="text-red-500">*</span>

  return (
    <SchrittFormular onSubmit={handleSubmit((data) => onNext(data))} onBack={onBack}>
      <div>
        <label className={labelKlasse}>Firmen- oder Tätigkeitsname</label>
        <input {...register('firmenname')} placeholder="z.B. Maria Muster Webdesign" className={feldKlasse} />
        {errors.firmenname
          ? <p className={fehlerKlasse}>{errors.firmenname.message}</p>
          : <p className="text-xs text-muted-foreground mt-1">Firmenname <span className="font-medium">oder</span> Vor- und Nachname ist erforderlich – beides zusammen möglich.</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelKlasse}>Vorname</label>
          <input {...register('vorname')} placeholder="Maria" className={feldKlasse} />
          {errors.vorname && <p className={fehlerKlasse}>{errors.vorname.message}</p>}
        </div>
        <div>
          <label className={labelKlasse}>Nachname</label>
          <input {...register('nachname')} placeholder="Muster" className={feldKlasse} />
          {errors.nachname && <p className={fehlerKlasse}>{errors.nachname.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="col-span-3">
          <label className={labelKlasse}>Straße {pflicht}</label>
          <input {...register('strasse')} placeholder="Musterstraße" className={feldKlasse} />
          {errors.strasse && <p className={fehlerKlasse}>{errors.strasse.message}</p>}
        </div>
        <div>
          <label className={labelKlasse}>Nr. {pflicht}</label>
          <input {...register('hausnummer')} placeholder="1a" className={feldKlasse} />
          {errors.hausnummer && <p className={fehlerKlasse}>{errors.hausnummer.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div>
          <label className={labelKlasse}>PLZ {pflicht}</label>
          <input {...register('plz')} placeholder="12345" className={feldKlasse} />
          {errors.plz && <p className={fehlerKlasse}>{errors.plz.message}</p>}
        </div>
        <div className="col-span-3">
          <label className={labelKlasse}>Ort {pflicht}</label>
          <input {...register('ort')} placeholder="Berlin" className={feldKlasse} />
          {errors.ort && <p className={fehlerKlasse}>{errors.ort.message}</p>}
        </div>
      </div>
    </SchrittFormular>
  )
}
