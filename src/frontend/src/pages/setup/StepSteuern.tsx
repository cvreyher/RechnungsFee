import { useForm } from 'react-hook-form'
import { STEUERBEFREIUNGEN_4, type SteuerbefreiungSchluessel, type Unternehmen } from '../../api/client'
import { SchrittFormular, feldKlasse, fehlerKlasse, labelKlasse } from './SchrittFormular'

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
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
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
        <div>
          <label className={labelKlasse}>Rechtsform</label>
          <select {...register('rechtsform')} className={feldKlasse}>
            <option>Einzelunternehmer</option>
            <option>Freiberufler</option>
            <option>GbR</option>
            <option>UG (haftungsbeschränkt)</option>
            <option>GmbH</option>
            <option>AG</option>
            <option>e.K.</option>
            <option>Eingetragener Verein (e.V.)</option>
            <option>Sonstige</option>
          </select>
        </div>
        <div>
          <label className={labelKlasse}>Tätigkeitsart</label>
          <select {...register('taetigkeitsart')} className={feldKlasse}>
            <option value="freiberuflich">Freiberuflich</option>
            <option value="gewerbe">Gewerblich</option>
            <option value="gemischt">Gemischt</option>
          </select>
        </div>
        <div>
          <label htmlFor="setup-taetigkeit-beginn" className={labelKlasse}>Beginn der Tätigkeit</label>
          <input id="setup-taetigkeit-beginn" type="date" {...register('taetigkeit_beginn')} className={feldKlasse} />
        </div>
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" {...register('ist_kleinunternehmer')} className="mt-0.5 h-4 w-4 rounded" />
        <div>
          <span className="text-sm font-medium text-foreground">Ich bin Kleinunternehmer (§19 UStG)</span>
          <p className="text-xs text-muted-foreground mt-0.5">
            Umsatz im Vorjahr höchstens 25.000 €, im laufenden Jahr höchstens 100.000 € (im Gründungsjahr 25.000 €). Keine USt auf Rechnungen, kein Vorsteuerabzug.
          </p>
        </div>
      </label>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="setup-steuerbefreiung-4" className={labelKlasse}>Steuerfreie Umsätze (§ 4 UStG)</label>
          <select id="setup-steuerbefreiung-4" {...register('steuerbefreiung_4')} className={feldKlasse}>
            <option value="">keine</option>
            {STEUERBEFREIUNGEN_4.map(s => (
              <option key={s.wert} value={s.wert}>{s.paragraph} – {s.label.split(' (')[0]}</option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground mt-1">z. B. Heilberufe oder Unterricht.</p>
        </div>
        {!istKleinunternehmer && (
          <div>
            <label className={labelKlasse}>USt-Identifikationsnummer</label>
            <input {...register('ust_idnr', {
              validate: (v) => {
                if (!v?.trim()) return true
                const id = v.trim().toUpperCase()
                if (!/^[A-Z]{2}[A-Z0-9+*]{2,13}$/.test(id))
                  return 'Ungültiges Format (z.B. DE123456789)'
                if (id.startsWith('DE') && !/^DE[0-9]{9}$/.test(id))
                  return 'Deutsche USt-IdNr.: DE + genau 9 Ziffern'
                return true
              },
            })} placeholder="DE123456789" className={feldKlasse} />
            {errors.ust_idnr && <p className={fehlerKlasse}>{errors.ust_idnr.message}</p>}
          </div>
        )}
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input type="checkbox" {...register('bezieht_transferleistungen')} className="mt-0.5 h-4 w-4 rounded" />
        <div>
          <span className="text-sm font-medium text-foreground">Ich beziehe Transferleistungen (ALG II / Grundsicherung, früher Bürgergeld)</span>
          <p className="text-xs text-muted-foreground mt-0.5">Aktiviert den EKS-Export (Anlage EKS) für das Jobcenter.</p>
        </div>
      </label>
    </SchrittFormular>
  )
}
