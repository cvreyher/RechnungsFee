import { useForm } from 'react-hook-form'
import type { Unternehmen } from '../../api/client'
import { findeBerufsgruppe } from './berufsgruppen'
import { SchrittFormular, feldKlasse, labelKlasse } from './SchrittFormular'

type FormData = {
  berufsbezeichnung: string
  bezeichnung_des_gewerbes: string
  kammer_mitgliedschaft: string
}

type Props = {
  onNext: (data: Partial<Unternehmen>) => void
  onBack: () => void
  defaultValues?: Partial<Unternehmen>
  berufsgruppe?: string | null
}

export function StepBeruf({ onNext, onBack, defaultValues, berufsgruppe }: Props) {
  const beruf = findeBerufsgruppe(berufsgruppe)
  const { register, handleSubmit } = useForm<FormData>({
    defaultValues: {
      berufsbezeichnung:        defaultValues?.berufsbezeichnung ?? '',
      bezeichnung_des_gewerbes: defaultValues?.bezeichnung_des_gewerbes ?? '',
      kammer_mitgliedschaft:    defaultValues?.kammer_mitgliedschaft ?? '',
    },
  })

  return (
    <SchrittFormular onSubmit={handleSubmit((data) => onNext(data))} onBack={onBack}>
      <div>
        <label className={labelKlasse}>
          Berufsbezeichnung <span className="text-muted-foreground font-normal">(erscheint auf Rechnungen)</span>
        </label>
        <input
          {...register('berufsbezeichnung')}
          placeholder="z.B. Rechtsanwältin, IT-Berater, Grafikdesignerin"
          className={feldKlasse}
        />
      </div>
      {beruf?.label === 'Handwerk / Gewerbe' && (
        <div>
          <label className={labelKlasse}>
            Bezeichnung des Gewerbes <span className="text-muted-foreground font-normal">(Anlage G Z. 4)</span>
          </label>
          <input
            {...register('bezeichnung_des_gewerbes')}
            placeholder="z.B. Tischlerei, IT-Dienstleistungen, Buchhandlung"
            className={feldKlasse}
          />
        </div>
      )}
      {beruf?.kammer && (
        <div>
          <label className={labelKlasse}>
            Kammermitgliedschaft <span className="text-muted-foreground font-normal">(optional, erscheint im Rechnungs-Footer)</span>
          </label>
          <input
            {...register('kammer_mitgliedschaft')}
            placeholder={`${beruf.kammer} [Stadt], Mitgl.-Nr. …`}
            className={feldKlasse}
          />
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Optional – du kannst das Feld auch leer lassen und später unter Einstellungen ergänzen.
      </p>
    </SchrittFormular>
  )
}
