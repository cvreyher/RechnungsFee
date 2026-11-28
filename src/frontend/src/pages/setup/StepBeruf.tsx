import { useForm } from 'react-hook-form'
import type { Unternehmen } from '../../api/client'
import { findeBerufsgruppe } from './berufsgruppen'
import { SchrittFormular } from './SchrittFormular'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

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
      <Field>
        <FieldLabel htmlFor="setup-berufsbezeichnung">Berufsbezeichnung</FieldLabel>
        <Input
          id="setup-berufsbezeichnung"
          {...register('berufsbezeichnung')}
          placeholder="z.B. Rechtsanwältin, IT-Berater, Grafikdesignerin"
        />
        <FieldDescription>Erscheint auf deinen Rechnungen. Optional – kannst du später unter Einstellungen ergänzen.</FieldDescription>
      </Field>
      {beruf?.label === 'Handwerk / Gewerbe' && (
        <Field>
          <FieldLabel htmlFor="setup-gewerbe">Bezeichnung des Gewerbes</FieldLabel>
          <Input
            id="setup-gewerbe"
            {...register('bezeichnung_des_gewerbes')}
            placeholder="z.B. Tischlerei, IT-Dienstleistungen, Buchhandlung"
          />
          <FieldDescription>Für die Anlage G, Zeile 4.</FieldDescription>
        </Field>
      )}
      {beruf?.kammer && (
        <Field>
          <FieldLabel htmlFor="setup-kammer">Kammermitgliedschaft</FieldLabel>
          <Input
            id="setup-kammer"
            {...register('kammer_mitgliedschaft')}
            placeholder={`${beruf.kammer} [Stadt], Mitgl.-Nr. …`}
          />
          <FieldDescription>Optional, erscheint im Rechnungs-Footer.</FieldDescription>
        </Field>
      )}
    </SchrittFormular>
  )
}
