import { Controller, useForm } from 'react-hook-form'
import { STEUERBEFREIUNGEN_4, type SteuerbefreiungSchluessel, type Unternehmen } from '../../api/client'
import { SchrittFormular, SetupSelectContent } from './SchrittFormular'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectItem, SelectTrigger, SelectValue } from '@/components/select/components/select'

const RECHTSFORMEN = [
  'Einzelunternehmer',
  'Freiberufler',
  'GbR',
  'UG (haftungsbeschränkt)',
  'GmbH',
  'AG',
  'e.K.',
  'Eingetragener Verein (e.V.)',
  'Sonstige',
]

const TAETIGKEITSARTEN = [
  { value: 'freiberuflich', label: 'Freiberuflich' },
  { value: 'gewerbe', label: 'Gewerblich' },
  { value: 'gemischt', label: 'Gemischt' },
]

// Radix Select erlaubt keinen leeren Wert als Option
const KEINE_BEFREIUNG = 'keine'

type FormData = {
  rechtsform: string
  taetigkeitsart: string
  ist_kleinunternehmer: boolean
  taetigkeit_beginn: string
  steuerbefreiung_4: SteuerbefreiungSchluessel | ''
  bezieht_transferleistungen: boolean
  ust_idnr: string
}

type Props = {
  onNext: (data: Partial<Unternehmen>) => void
  onBack: () => void
  defaultValues?: Partial<Unternehmen>
}

export function StepSteuern({ onNext, onBack, defaultValues }: Props) {
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    defaultValues: {
      rechtsform: defaultValues?.rechtsform ?? 'Einzelunternehmer',
      taetigkeitsart: defaultValues?.taetigkeitsart ?? 'freiberuflich',
      ist_kleinunternehmer: defaultValues?.ist_kleinunternehmer ?? false,
      taetigkeit_beginn: defaultValues?.taetigkeit_beginn ?? '',
      steuerbefreiung_4: defaultValues?.steuerbefreiung_4 ?? '',
      bezieht_transferleistungen: defaultValues?.bezieht_transferleistungen ?? false,
      ust_idnr: defaultValues?.ust_idnr ?? '',
    },
  })

  const istKleinunternehmer = watch('ist_kleinunternehmer')

  return (
    <SchrittFormular
      onSubmit={handleSubmit((data) => onNext({
        ...data,
        // leere Eingaben als null - das Backend erwartet ein Datum bzw. einen gültigen Schlüssel
        taetigkeit_beginn: data.taetigkeit_beginn || null,
        steuerbefreiung_4: data.steuerbefreiung_4 || null,
      }))}
      onBack={onBack}
    >
      <div className="grid grid-cols-3 gap-4">
        <Field>
          <FieldLabel htmlFor="setup-rechtsform">Rechtsform</FieldLabel>
          <Controller
            control={control}
            name="rechtsform"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="setup-rechtsform" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SetupSelectContent>
                  {RECHTSFORMEN.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SetupSelectContent>
              </Select>
            )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="setup-taetigkeitsart">Tätigkeitsart</FieldLabel>
          <Controller
            control={control}
            name="taetigkeitsart"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="setup-taetigkeitsart" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SetupSelectContent>
                  {TAETIGKEITSARTEN.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SetupSelectContent>
              </Select>
            )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="setup-taetigkeit-beginn">Beginn der Tätigkeit</FieldLabel>
          <Input id="setup-taetigkeit-beginn" type="date" {...register('taetigkeit_beginn')} />
        </Field>
      </div>

      <Controller
        control={control}
        name="ist_kleinunternehmer"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox id="setup-kleinunternehmer" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
            <FieldContent>
              <FieldLabel htmlFor="setup-kleinunternehmer">Ich bin Kleinunternehmer (§19 UStG)</FieldLabel>
              <FieldDescription>
                Umsatz im Vorjahr höchstens 25.000 €, im laufenden Jahr höchstens 100.000 € (im Gründungsjahr 25.000 €). Keine USt auf Rechnungen, kein Vorsteuerabzug.
              </FieldDescription>
            </FieldContent>
          </Field>
        )}
      />

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor="setup-steuerbefreiung-4">Steuerfreie Umsätze (§ 4 UStG)</FieldLabel>
          <Controller
            control={control}
            name="steuerbefreiung_4"
            render={({ field }) => (
              <Select
                value={field.value || KEINE_BEFREIUNG}
                onValueChange={(v) => field.onChange(v === KEINE_BEFREIUNG ? '' : v)}
              >
                <SelectTrigger id="setup-steuerbefreiung-4" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SetupSelectContent>
                  <SelectItem value={KEINE_BEFREIUNG}>keine</SelectItem>
                  {STEUERBEFREIUNGEN_4.map(s => (
                    <SelectItem key={s.wert} value={s.wert}>{s.paragraph} – {s.label.split(' (')[0]}</SelectItem>
                  ))}
                </SetupSelectContent>
              </Select>
            )}
          />
          <FieldDescription>z. B. Heilberufe oder Unterricht.</FieldDescription>
        </Field>
        {!istKleinunternehmer && (
          <Field data-invalid={!!errors.ust_idnr}>
            <FieldLabel htmlFor="setup-ust-idnr">USt-Identifikationsnummer</FieldLabel>
            <Input
              id="setup-ust-idnr"
              {...register('ust_idnr', {
                validate: (v) => {
                  if (!v?.trim()) return true
                  const id = v.trim().toUpperCase()
                  if (!/^[A-Z]{2}[A-Z0-9+*]{2,13}$/.test(id))
                    return 'Ungültiges Format (z.B. DE123456789)'
                  if (id.startsWith('DE') && !/^DE[0-9]{9}$/.test(id))
                    return 'Deutsche USt-IdNr.: DE + genau 9 Ziffern'
                  return true
                },
              })}
              placeholder="DE123456789"
              aria-invalid={!!errors.ust_idnr}
            />
            <FieldError errors={[errors.ust_idnr]} />
          </Field>
        )}
      </div>

      <Controller
        control={control}
        name="bezieht_transferleistungen"
        render={({ field }) => (
          <Field orientation="horizontal">
            <Checkbox id="setup-transferleistungen" checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} />
            <FieldContent>
              <FieldLabel htmlFor="setup-transferleistungen">Ich beziehe Transferleistungen (ALG II / Grundsicherung, früher Bürgergeld)</FieldLabel>
              <FieldDescription>Aktiviert den EKS-Export (Anlage EKS) für das Jobcenter.</FieldDescription>
            </FieldContent>
          </Field>
        )}
      />
    </SchrittFormular>
  )
}
