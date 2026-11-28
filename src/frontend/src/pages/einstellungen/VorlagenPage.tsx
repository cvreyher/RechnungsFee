import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { File01Icon, PaintBoardIcon, TableIcon, ViewIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { getUnternehmen, updateUnternehmen, getPdfVorlagen, openDemoPdf } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { Button } from '@/components/button/components/button'
import { TitleCard } from '@/components/card/components/title-card'
import { IconTabs, IconTabsList, IconTabsTrigger } from '@/components/icon-tabs/components/icon-tabs'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'

function SpaltenSchalter({ id, titel, beschreibung, checked, onChange }: {
  id: string
  titel: string
  beschreibung: string
  checked: boolean
  onChange: (an: boolean) => void
}) {
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal">
        <Checkbox id={id} checked={checked} onCheckedChange={(an) => onChange(an === true)} />
        <FieldContent>
          <FieldTitle>{titel}</FieldTitle>
          <FieldDescription className="text-pretty">{beschreibung}</FieldDescription>
        </FieldContent>
      </Field>
    </FieldLabel>
  )
}

export function VorlagenPage() {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()

  const { data: unt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  const { data: vorlagen = [], isLoading } = useQuery({ queryKey: ['pdf-vorlagen'], queryFn: getPdfVorlagen })

  const mutation = useMutation({
    mutationFn: (id: number) => updateUnternehmen({ pdf_vorlage: id }),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['unternehmen'] })
      const name = vorlagen.find((v) => v.id === id)?.name
      toast.success(name ? `Vorlage „${name}“ aktiv` : 'Rechnungsvorlage gespeichert')
    },
    onError: (e: Error) => toast.error('Vorlage konnte nicht gespeichert werden', { description: e.message }),
  })

  const posMutation = useMutation({
    mutationFn: (an: boolean) => updateUnternehmen({ pdf_positionsnummern: an }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['unternehmen'] }),
    onError: (e: Error) => toast.error('Einstellung konnte nicht gespeichert werden', { description: e.message }),
  })

  // Issue #562: Spalte „Art.-Nr.“ – gilt für beide Vorlagen
  const artNrMutation = useMutation({
    mutationFn: (an: boolean) => updateUnternehmen({ pdf_artikelnummer: an }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['unternehmen'] }),
    onError: (e: Error) => toast.error('Einstellung konnte nicht gespeichert werden', { description: e.message }),
  })

  // Issue #594: Spalte „Datum“ und Datumsfeld je Position – gilt für beide Vorlagen
  const datumMutation = useMutation({
    mutationFn: (an: boolean) => updateUnternehmen({ pdf_positionsdatum: an }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['unternehmen'] }),
    onError: (e: Error) => toast.error('Einstellung konnte nicht gespeichert werden', { description: e.message }),
  })

  const aktuelleVorlage = unt?.pdf_vorlage ?? 0
  const aktiv = vorlagen.find((v) => v.id === aktuelleVorlage) ?? vorlagen[0]
  const vorlageIcon = (id: number) => (id === 0 ? File01Icon : PaintBoardIcon)

  return (
    <div className={`w-full max-w-5xl ${mxAuto} px-6 pt-8 pb-6`}>
      <h1 className="text-5xl font-normal tracking-tight text-foreground">Rechnungsvorlagen</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Wähle die Vorlage, die für alle Ausgangsrechnungen verwendet wird.
      </p>

      <div className="space-y-10">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">Vorlage</h2>
          {isLoading ? (
            <>
              <Skeleton className="h-8 w-64 rounded-lg" />
              <Skeleton className="h-32 rounded-2xl" />
            </>
          ) : aktiv && (
            <>
              <IconTabs value={String(aktuelleVorlage)} onValueChange={(v) => mutation.mutate(Number(v))}>
                <IconTabsList value={String(aktuelleVorlage)} aria-label="Rechnungsvorlage" className="max-w-full overflow-x-auto">
                  {vorlagen.map((v) => (
                    <IconTabsTrigger
                      key={v.id}
                      value={String(v.id)}
                      disabled={mutation.isPending}
                      icon={<HugeiconsIcon icon={vorlageIcon(v.id)} size={16} />}
                    >
                      {v.name}
                    </IconTabsTrigger>
                  ))}
                </IconTabsList>
              </IconTabs>
              <TitleCard
                heading={aktiv.name}
                headingAs="p"
                icon={<HugeiconsIcon icon={vorlageIcon(aktiv.id)} />}
                action={<Badge shape="rounded" variant="success">Aktiv</Badge>}
                footer={
                  <>
                    <p className="text-xs text-muted-foreground">Gilt für alle neu finalisierten Ausgangsrechnungen.</p>
                    <Button variant="outline" size="sm" type="button" onClick={() => openDemoPdf(aktiv.id)}>
                      <HugeiconsIcon icon={ViewIcon} size={14} />
                      Vorschau
                    </Button>
                  </>
                }
              >
                <p className="text-sm text-muted-foreground text-pretty">{aktiv.beschreibung}</p>
              </TitleCard>
            </>
          )}
        </section>

        {/* Issue #594: alle Spalten-Schalter gelten für beide Vorlagen */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">Spalten im Dokument</h2>
          <TitleCard
            heading="Zusätzliche Spalten"
            headingAs="p"
            icon={<HugeiconsIcon icon={TableIcon} />}
            contentClassName="py-4"
            footer={<p className="text-xs text-muted-foreground">Gilt für beide Vorlagen und für neu finalisierte Dokumente – bereits finalisierte bleiben unverändert.</p>}
          >
            <FieldGroup className="gap-3">
              <SpaltenSchalter
                id="vorlage-posnr"
                titel="Positionsnummern anzeigen"
                beschreibung="Zusätzliche Spalte „Pos.“ (1, 2, 3 …) in Rechnungen, Angeboten, Aufträgen, Proforma-Rechnungen, Lieferscheinen und Gutschriften."
                checked={!!unt?.pdf_positionsnummern}
                onChange={(an) => posMutation.mutate(an)}
              />
              <SpaltenSchalter
                id="vorlage-posdatum"
                titel="Leistungsdatum je Position"
                beschreibung="Im Formular bekommt jede Position ein eigenes Datumsfeld, im Dokument erscheint die Spalte „Datum“ – praktisch für Sammelrechnungen. Ohne eigenes Datum steht dort der Leistungsbeginn bzw. das Rechnungsdatum. Ist kein Leistungszeitraum eingetragen, wird er aus dem frühesten und spätesten Positionsdatum gebildet."
                checked={!!unt?.pdf_positionsdatum}
                onChange={(an) => datumMutation.mutate(an)}
              />
              <SpaltenSchalter
                id="vorlage-artnr"
                titel="Artikelnummern anzeigen"
                beschreibung="Zusätzliche Spalte „Art.-Nr.“ bei Positionen mit Artikel. Steht beim Artikel etwas im Feld „Artikelcode“, erscheint dieser Eintrag, sonst die automatisch vergebene Nummer (z. B. ART-0005)."
                checked={!!unt?.pdf_artikelnummer}
                onChange={(an) => artNrMutation.mutate(an)}
              />
            </FieldGroup>
          </TitleCard>
        </section>
      </div>
    </div>
  )
}
