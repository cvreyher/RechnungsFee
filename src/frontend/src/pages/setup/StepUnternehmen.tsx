import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import type { Unternehmen } from '../../api/client'
import { SchrittFormular } from './SchrittFormular'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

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

const Pflicht = () => <span className="text-destructive">*</span>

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

  return (
    <SchrittFormular onSubmit={handleSubmit((data) => onNext(data))} onBack={onBack}>
      <Field data-invalid={!!errors.firmenname}>
        <FieldLabel htmlFor="setup-firmenname">Firmen- oder Tätigkeitsname</FieldLabel>
        <Input id="setup-firmenname" {...register('firmenname')} placeholder="z.B. Maria Muster Webdesign" aria-invalid={!!errors.firmenname} />
        {errors.firmenname
          ? <FieldError errors={[errors.firmenname]} />
          : <FieldDescription>Firmenname <span className="font-medium">oder</span> Vor- und Nachname ist erforderlich – beides zusammen möglich.</FieldDescription>}
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field data-invalid={!!errors.vorname}>
          <FieldLabel htmlFor="setup-vorname">Vorname</FieldLabel>
          <Input id="setup-vorname" {...register('vorname')} placeholder="Maria" aria-invalid={!!errors.vorname} />
          <FieldError errors={[errors.vorname]} />
        </Field>
        <Field data-invalid={!!errors.nachname}>
          <FieldLabel htmlFor="setup-nachname">Nachname</FieldLabel>
          <Input id="setup-nachname" {...register('nachname')} placeholder="Muster" aria-invalid={!!errors.nachname} />
          <FieldError errors={[errors.nachname]} />
        </Field>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Field className="col-span-3" data-invalid={!!errors.strasse}>
          <FieldLabel htmlFor="setup-strasse">Straße <Pflicht /></FieldLabel>
          <Input id="setup-strasse" {...register('strasse')} placeholder="Musterstraße" aria-invalid={!!errors.strasse} />
          <FieldError errors={[errors.strasse]} />
        </Field>
        <Field data-invalid={!!errors.hausnummer}>
          <FieldLabel htmlFor="setup-hausnummer">Nr. <Pflicht /></FieldLabel>
          <Input id="setup-hausnummer" {...register('hausnummer')} placeholder="1a" aria-invalid={!!errors.hausnummer} />
          <FieldError errors={[errors.hausnummer]} />
        </Field>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Field data-invalid={!!errors.plz}>
          <FieldLabel htmlFor="setup-plz">PLZ <Pflicht /></FieldLabel>
          <Input id="setup-plz" {...register('plz')} placeholder="12345" aria-invalid={!!errors.plz} />
          <FieldError errors={[errors.plz]} />
        </Field>
        <Field className="col-span-3" data-invalid={!!errors.ort}>
          <FieldLabel htmlFor="setup-ort">Ort <Pflicht /></FieldLabel>
          <Input id="setup-ort" {...register('ort')} placeholder="Berlin" aria-invalid={!!errors.ort} />
          <FieldError errors={[errors.ort]} />
        </Field>
      </div>
    </SchrittFormular>
  )
}
