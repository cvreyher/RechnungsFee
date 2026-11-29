import { useState } from 'react'
import type React from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Alert02Icon, Building03Icon, Car01Icon, ComputerIcon, Delete02Icon, GridViewIcon,
  InformationCircleIcon, PencilEdit02Icon, Search01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import {
  getAnlagegueter, createAnlagegut, updateAnlagegut, deleteAnlagegut,
  getAfaPlan, getAveurPdfUrl, getAveurZusammenfassung, getAnlagegutVorschlag, openUrl,
  type Anlagegut, type AnlagegutCreate, type AnlagegutTyp, type AnlagegutVorschlag,
} from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { useBuchungsjahre } from '../../hooks/useBuchungsjahre'
import { DateInput } from '../../components/DateInput'
import { ExportButtons } from '../../components/ExportButtons'
import { InfoTooltip } from '../../components/InfoTooltip'
import { SelectFeld } from '@/components/SelectFeld'
import { SegmentTabs } from '@/components/SegmentTabs'
import { SeitenPanel } from '@/components/seiten-panel'
import { Button } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { TitleCard } from '@/components/card/components/title-card'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'

const AKTUELLES_JAHR = new Date().getFullYear()

const TYP_LABEL: Record<AnlagegutTyp, string> = {
  kfz:     'KFZ',
  edv:     'EDV / Software',
  sonstig: 'Sonstiges',
}

const TYP_ICON: Record<AnlagegutTyp, IconSvgElement> = {
  kfz: Car01Icon,
  edv: ComputerIcon,
  sonstig: Building03Icon,
}

const TYP_BADGE: Record<AnlagegutTyp, 'info' | 'merged' | 'secondary'> = {
  kfz: 'info',
  edv: 'merged',
  sonstig: 'secondary',
}

const TYPEN: AnlagegutTyp[] = ['kfz', 'edv', 'sonstig']

const ND_VORSCHLAEGE: Record<AnlagegutTyp, number> = {
  kfz: 6, edv: 3, sonstig: 5,
}

const DATUM_KLASSE = 'h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

function fmt(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

// Degressive AfA (§7 Abs. 2 EStG, Investitionsbooster): nur für Anschaffungen 01.07.2025–31.12.2027
function istDegressivMoeglich(kaufdatum: string): boolean {
  if (!kaufdatum) return false
  return kaufdatum >= '2025-07-01' && kaufdatum <= '2027-12-31'
}

function euro(v: number | string) {
  return parseFloat(String(v)).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
}

function methodeLabel(g: Pick<Anlagegut, 'afa_methode' | 'afa_sofort'>) {
  if (g.afa_sofort) return 'Sofortabzug'
  return g.afa_methode === 'degressiv' ? 'Degressiv' : 'Linear'
}

type Status = 'aktiv' | 'abgeschrieben' | 'verkauft' | 'ausgeschieden'

const STATUS_LABEL: Record<Status, string> = {
  aktiv: 'Aktiv',
  abgeschrieben: 'Abgeschrieben',
  verkauft: 'Verkauft',
  ausgeschieden: 'Ausgeschieden',
}

const STATUS_BADGE: Record<Status, 'success' | 'info' | 'secondary' | 'warning'> = {
  aktiv: 'success',
  abgeschrieben: 'info',
  verkauft: 'secondary',
  ausgeschieden: 'warning',
}

function statusVon(g: Anlagegut, afa: number, jahr: number): Status {
  if (g.verkauft_am) return 'verkauft'
  if (!g.aktiv) return 'ausgeschieden'
  if (afa === 0 && new Date(g.kaufdatum).getFullYear() < jahr) return 'abgeschrieben'
  return 'aktiv'
}

function TypBadge({ typ, size = 'default' }: { typ: AnlagegutTyp; size?: 'sm' | 'default' }) {
  return (
    <Badge size={size} shape="rounded" variant={TYP_BADGE[typ]}>
      <HugeiconsIcon icon={TYP_ICON[typ]} strokeWidth={1.75} />
      {TYP_LABEL[typ]}
    </Badge>
  )
}

/** Abschnitt im Formular/Detail */
function Abschnitt({ titel, beschreibung, aktion, children, className }: {
  titel: string
  beschreibung?: string
  aktion?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-medium text-foreground">{titel}</h4>
          {beschreibung && <p className="text-xs text-muted-foreground">{beschreibung}</p>}
        </div>
        {aktion}
      </div>
      {children}
    </section>
  )
}

function Hinweis({ ton, children, className }: { ton: 'amber' | 'blue' | 'red' | 'emerald'; children: React.ReactNode; className?: string }) {
  const klassen = {
    amber: 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
    blue: 'border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300',
    red: 'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300',
    emerald: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
  }[ton]
  const icon = ton === 'amber' || ton === 'red' ? Alert02Icon : InformationCircleIcon
  return (
    <div className={cn('flex items-start gap-2 rounded-xl border px-3 py-2 text-xs', klassen, className)}>
      <HugeiconsIcon icon={icon} size={14} className="mt-px shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Formular
// ---------------------------------------------------------------------------
const LEER: AnlagegutCreate = {
  bezeichnung: '', typ: 'sonstig', kaufdatum: '', kaufpreis_netto: '0',
  nutzungsdauer_jahre: 5, afa_methode: 'linear',
  kennzeichen: null, privat_anteil_prozent: '0',
  verkauft_am: null, notizen: null, aktiv: true,
}

// Nutzungsdauer waehrend der Eingabe auch leer erlauben (sonst springt das Feld beim
// Loeschen auf 1 zurueck, da parseInt("") sonst per Fallback ersetzt werden muesste – Issue #294)
type AnlagegutFormState = Omit<AnlagegutCreate, 'nutzungsdauer_jahre'> & { nutzungsdauer_jahre: number | '' }

function AnlagegutFormular({
  initial, vorschlag, onSave, onAbbrechen,
}: {
  initial?: Anlagegut
  vorschlag?: AnlagegutVorschlag
  onSave: (d: AnlagegutCreate) => Promise<unknown>
  onAbbrechen: () => void
}) {
  const [form, setForm] = useState<AnlagegutFormState>(
    initial
      ? {
          bezeichnung: initial.bezeichnung,
          typ: initial.typ,
          kaufdatum: initial.kaufdatum,
          kaufpreis_netto: initial.kaufpreis_netto,
          nutzungsdauer_jahre: initial.nutzungsdauer_jahre,
          afa_methode: initial.afa_methode,
          afa_sofort: initial.afa_sofort ?? false,
          kennzeichen: initial.kennzeichen,
          privat_anteil_prozent: initial.privat_anteil_prozent,
          verkauft_am: initial.verkauft_am,
          notizen: initial.notizen,
          aktiv: initial.aktiv,
        }
      : { ...LEER, ...vorschlag }
  )

  function set(key: keyof AnlagegutCreate, val: unknown) {
    setForm(f => {
      const next = { ...f, [key]: val }
      if (key === 'typ') {
        next.nutzungsdauer_jahre = ND_VORSCHLAEGE[val as AnlagegutTyp] ?? 5
        if (val !== 'kfz') { next.kennzeichen = null; next.privat_anteil_prozent = '0' }
      }
      if (key === 'kaufdatum' && next.afa_methode === 'degressiv' && !istDegressivMoeglich(val as string)) {
        next.afa_methode = 'linear'
      }
      // Issue #578: voller Abzug im Anschaffungsjahr nur für EDV mit ND 1 (linear). Bei neuen
      // Einträgen vorausgewählt, sobald die Bedingung erfüllt ist; bestehende bleiben, wie sie sind.
      const sofortMoeglich = next.typ === 'edv' && next.nutzungsdauer_jahre === 1 && next.afa_methode === 'linear'
      if (!sofortMoeglich) next.afa_sofort = false
      else if (!initial && (key === 'typ' || key === 'nutzungsdauer_jahre' || key === 'afa_methode')) next.afa_sofort = true
      return next
    })
  }

  const degressivMoeglich = istDegressivMoeglich(form.kaufdatum)
  const kaufpreis = parseFloat(String(form.kaufpreis_netto))
  const nd = form.nutzungsdauer_jahre

  async function speichern() {
    if (!form.bezeichnung.trim()) throw new Error('Bitte eine Bezeichnung angeben')
    if (!form.kaufdatum) throw new Error('Bitte das Kaufdatum angeben')
    if (!(kaufpreis > 0)) throw new Error('Kaufpreis muss größer als 0 sein')
    if (nd === '' || nd < 1) throw new Error('Nutzungsdauer muss mindestens 1 Jahr sein')
    await onSave({ ...form, nutzungsdauer_jahre: nd })
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation() }} className="flex flex-col gap-7">
      {vorschlag?.journal_id && (
        <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-200">
          Die Angaben stammen aus der Buchung. Prüfe sie kurz und lege das Wirtschaftsgut dann an.
        </p>
      )}
      <Abschnitt titel="Art des Wirtschaftsguts">
        <SegmentTabs<AnlagegutTyp>
          breit
          value={form.typ}
          onChange={(t) => set('typ', t)}
          aria-label="Typ"
          tabs={TYPEN.map(t => ({ value: t, label: TYP_LABEL[t], icon: TYP_ICON[t] }))}
        />
      </Abschnitt>

      <Abschnitt titel="Allgemein">
        <Field>
          <FieldLabel htmlFor="anlage-bezeichnung">Bezeichnung *</FieldLabel>
          <Input
            id="anlage-bezeichnung"
            className="h-9"
            value={form.bezeichnung}
            onChange={e => set('bezeichnung', e.target.value)}
            placeholder="z. B. Laptop Dell XPS, Ford Transit"
          />
        </Field>

        {form.typ === 'kfz' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="anlage-kennzeichen">Kennzeichen</FieldLabel>
              <Input
                id="anlage-kennzeichen"
                className="h-9"
                value={form.kennzeichen ?? ''}
                onChange={e => set('kennzeichen', e.target.value || null)}
                placeholder="z. B. M-AB 1234"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="anlage-privat">
                Privatanteil
                <span className="font-normal text-muted-foreground">(Nettomethode)</span>
              </FieldLabel>
              <div className="relative">
                <Input
                  id="anlage-privat"
                  type="number" min="0" max="100" step="1"
                  className="h-9 pr-7 text-right tabular-nums"
                  value={form.privat_anteil_prozent}
                  onChange={e => set('privat_anteil_prozent', e.target.value)}
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">%</span>
              </div>
            </Field>
            <Hinweis ton="blue" className="sm:col-span-2">
              Der Privatanteil kürzt die absetzbare AfA (Nettomethode). <strong>Nicht</strong> für die 1%-Regelung – dort bleibt
              das Feld 0, die private Nutzung wird stattdessen monatlich als Einnahme im Journal gebucht.
            </Hinweis>
          </div>
        )}
      </Abschnitt>

      <Abschnitt titel="Anschaffung & Abschreibung">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel>Kaufdatum *</FieldLabel>
            <DateInput className={DATUM_KLASSE} value={form.kaufdatum} onChange={(v) => set('kaufdatum', v)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="anlage-kaufpreis">Kaufpreis netto *</FieldLabel>
            <div className="relative">
              <Input
                id="anlage-kaufpreis"
                type="number" min="0" step="0.01" placeholder="0,00"
                className="h-9 pr-7 text-right tabular-nums"
                value={form.kaufpreis_netto}
                onChange={e => set('kaufpreis_netto', e.target.value)}
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">€</span>
            </div>
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="anlage-nd">
            Nutzungsdauer *
            <InfoTooltip text="AfA-Tabelle BMF: KFZ = 6 Jahre, Büromöbel = 13 Jahre. Computerhardware und Software: 1 Jahr zulässig (BMF-Schreiben)." />
          </FieldLabel>
          <div className="relative sm:w-1/2 sm:pr-1.5">
            <Input
              id="anlage-nd"
              type="number" min="1" max="50"
              className="h-9 pr-14 text-right tabular-nums"
              value={form.nutzungsdauer_jahre}
              onChange={e => {
                const n = parseInt(e.target.value)
                set('nutzungsdauer_jahre', Number.isNaN(n) ? '' : n)
              }}
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs text-muted-foreground">Jahre</span>
          </div>
          <FieldDescription>Vorschlag für {TYP_LABEL[form.typ]}: {ND_VORSCHLAEGE[form.typ]} Jahre</FieldDescription>
        </Field>

        <Field>
          <FieldLabel>AfA-Methode</FieldLabel>
          <SegmentTabs<'linear' | 'degressiv'>
            breit
            value={form.afa_methode === 'degressiv' ? 'degressiv' : 'linear'}
            onChange={(m) => set('afa_methode', m)}
            aria-label="AfA-Methode"
            tabs={[
              { value: 'linear', label: 'Linear', icon: GridViewIcon },
              { value: 'degressiv', label: 'Degressiv (bis 30 %)', icon: GridViewIcon, disabled: !degressivMoeglich },
            ]}
          />
          <Hinweis ton={degressivMoeglich ? 'blue' : 'amber'}>
            {degressivMoeglich
              ? 'Investitionsbooster §7 Abs. 2 EStG: bis zu 30 % vom Restbuchwert – wechselt automatisch zu linear, sobald das günstiger ist.'
              : 'Degressive AfA nur für Anschaffungen zwischen 01.07.2025 und 31.12.2027 (Investitionsbooster §7 Abs. 2 EStG).'}
          </Hinweis>
        </Field>

        {/* Issue #578: Sofortabzug für Computerhardware/Software mit Nutzungsdauer 1 Jahr */}
        {form.typ === 'edv' && form.nutzungsdauer_jahre === 1 && form.afa_methode === 'linear' && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/40 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5">
            <Checkbox
              className="mt-0.5"
              checked={!!form.afa_sofort}
              onCheckedChange={(c) => set('afa_sofort', c === true)}
            />
            <span>
              <span className="block text-sm font-medium text-foreground">Voller Abzug im Anschaffungsjahr</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Nach dem BMF-Schreiben zu Computerhardware und Software wird der gesamte Betrag im Jahr der
                Anschaffung abgeschrieben, ohne Verteilung nach Monaten. Ohne Häkchen wird ab dem Kaufmonat
                anteilig auf zwölf Monate verteilt.
              </span>
            </span>
          </label>
        )}
      </Abschnitt>

      <Abschnitt titel="Bestand & Abgang">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/40 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5">
          <Checkbox
            className="mt-0.5"
            checked={form.aktiv}
            onCheckedChange={(c) => set('aktiv', c === true)}
          />
          <span>
            <span className="block text-sm font-medium text-foreground">Noch im Bestand (aktiv)</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Häkchen entfernen, wenn das Wirtschaftsgut ausgeschieden ist</span>
          </span>
        </label>
        <Field>
          <FieldLabel>Verkauft am</FieldLabel>
          <div className="sm:w-1/2 sm:pr-1.5">
            <DateInput className={DATUM_KLASSE} value={form.verkauft_am ?? ''} onChange={(v) => set('verkauft_am', v || null)} />
          </div>
        </Field>
      </Abschnitt>

      <Abschnitt titel="Notizen">
        <Textarea
          aria-label="Notizen"
          rows={3}
          className="min-h-20 resize-y"
          value={form.notizen ?? ''}
          onChange={e => set('notizen', e.target.value || null)}
        />
      </Abschnitt>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button type="button" variant="ghost" size="lg" onClick={onAbbrechen}>
          Abbrechen
        </Button>
        <FunSlider
          className="min-w-56 flex-1"
          label={initial ? 'Zum Speichern schieben' : 'Zum Anlegen schieben'}
          hint="Bis zum Ende schieben oder Enter drücken"
          pendingLabel="Wird gespeichert…"
          successLabel={initial ? 'Gespeichert' : 'Angelegt'}
          errorLabel="Nicht gespeichert – bitte Angaben prüfen"
          onConfirm={speichern}
        />
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel inkl. Abschreibungsplan
// ---------------------------------------------------------------------------
function AnlagegutDetail({ gut, jahr, afaJahr, onEdit, onDelete, loeschtGerade, onClose }: {
  gut: Anlagegut
  jahr: number
  afaJahr: number
  onEdit: () => void
  onDelete: () => void
  loeschtGerade: boolean
  onClose: () => void
}) {
  const { data: plan = [], isLoading } = useQuery({
    queryKey: ['afa-plan', gut.id],
    queryFn: () => getAfaPlan(gut.id),
  })
  const [loeschenBestaetigung, setLoeschenBestaetigung] = useState(false)

  const privat = parseFloat(gut.privat_anteil_prozent)
  const vollAbgeschrieben = plan.length > 0 && plan[plan.length - 1].restbuchwert_ende === 0
  const status = statusVon(gut, afaJahr, jahr)

  // Restbuchwert am Ende des gewählten Jahres aus dem Backend-Plan ableiten
  let restbuchwert: number | null = null
  if (plan.length > 0) {
    const zeile = plan.find(z => z.jahr === jahr)
    if (zeile) restbuchwert = zeile.restbuchwert_ende
    else if (jahr < plan[0].jahr) restbuchwert = parseFloat(gut.kaufpreis_netto)
    else restbuchwert = plan[plan.length - 1].restbuchwert_ende
  }

  const details: { label: string; wert: React.ReactNode }[] = [
    { label: 'Kaufdatum', wert: fmt(gut.kaufdatum) },
    { label: 'Kaufpreis netto', wert: euro(gut.kaufpreis_netto) },
    { label: 'Nutzungsdauer', wert: `${gut.nutzungsdauer_jahre} Jahre` },
    { label: 'AfA-Methode', wert: methodeLabel(gut) },
    ...(privat > 0 ? [{ label: 'Privatanteil', wert: `${privat.toFixed(0)} %` }] : []),
    ...(gut.kennzeichen ? [{ label: 'Kennzeichen', wert: gut.kennzeichen }] : []),
    { label: `AfA ${jahr}`, wert: euro(afaJahr) },
    { label: `Restwert Ende ${jahr}`, wert: restbuchwert === null ? '–' : euro(restbuchwert) },
    { label: 'Status', wert: <Badge size="sm" shape="rounded" variant={STATUS_BADGE[status]}>{STATUS_LABEL[status]}</Badge> },
  ]

  return (
    <div className="h-full overflow-auto flex flex-col">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div className="min-w-0">
          <p className="truncate text-lg font-medium tracking-tight text-foreground" title={gut.bezeichnung}>{gut.bezeichnung}</p>
          <p className="text-xs text-muted-foreground">{TYP_LABEL[gut.typ]}</p>
        </div>
        <Button onClick={onClose} variant="ghost-muted" size="icon-sm" aria-label="Schließen" className="text-xl">×</Button>
      </div>

      <div className="p-5 space-y-5 flex-1">
        <InstrumentModule variant="table-compact" eyebrow="Details" bodyClassName="space-y-2 text-sm">
          {details.map(d => (
            <div key={d.label} className="flex justify-between gap-4">
              <span className="text-muted-foreground">{d.label}</span>
              <span className="text-right font-medium text-foreground tabular-nums">{d.wert}</span>
            </div>
          ))}
        </InstrumentModule>

        <InstrumentModule
          variant="table-compact"
          eyebrow="Abschreibungsplan"
          readout={`${gut.nutzungsdauer_jahre} Jahre · ${methodeLabel(gut)}`}
          bodyClassName="overflow-hidden p-0"
        >
          {isLoading ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">Wird geladen…</p>
          ) : plan.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">Kein Abschreibungsplan vorhanden.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left text-muted-foreground font-medium">Jahr</th>
                  <th className="px-3 py-2 text-right text-muted-foreground font-medium">AfA</th>
                  {privat > 0 && <th className="px-3 py-2 text-right text-muted-foreground font-medium" title={`Nach ${privat.toFixed(0)} % Privatanteil`}>Abziehbar</th>}
                  <th className="px-3 py-2 text-right text-muted-foreground font-medium">Restbuchwert</th>
                </tr>
              </thead>
              <tbody>
                {plan.map(z => (
                  <tr key={z.jahr} className={cn('border-t border-border', z.jahr === jahr && 'bg-muted')}>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={cn('tabular-nums text-foreground', z.jahr === jahr && 'font-medium')}>{z.jahr}</span>
                        {z.jahr === AKTUELLES_JAHR && <Badge size="sm" shape="rounded" variant="info">aktuell</Badge>}
                        {z.wechsel_zu_linear && (
                          <span title="Ab hier ist linear günstiger als degressiv – automatischer Wechsel">
                            <Badge size="sm" shape="rounded" variant="warning">Wechsel zu linear</Badge>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-foreground">{euro(z.afa_brutto)}</td>
                    {privat > 0 && <td className="px-3 py-2 text-right font-medium tabular-nums text-foreground">{euro(z.afa_abziehbar)}</td>}
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{euro(z.restbuchwert_ende)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </InstrumentModule>
        {vollAbgeschrieben && <Hinweis ton="emerald">Vollständig abgeschrieben</Hinweis>}

        {(gut.verkauft_am || !gut.aktiv) && (
          <InstrumentModule variant="table-compact" eyebrow="Abgang" bodyClassName="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Im Bestand</span>
              <span className="text-right font-medium text-foreground">{gut.aktiv ? 'Ja' : 'Nein'}</span>
            </div>
            {gut.verkauft_am && (
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Verkauft am</span>
                <span className="text-right font-medium text-foreground tabular-nums">{fmt(gut.verkauft_am)}</span>
              </div>
            )}
          </InstrumentModule>
        )}

        {gut.notizen && (
          <InstrumentModule variant="table-compact" eyebrow="Notizen" bodyClassName="text-sm">
            <p className="whitespace-pre-wrap text-foreground">{gut.notizen}</p>
          </InstrumentModule>
        )}
      </div>

      <div className="p-5 border-t border-border space-y-2">
        {loeschenBestaetigung ? (
          <>
            <p className="text-xs text-destructive">„{gut.bezeichnung}“ wirklich löschen?</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="lg" onClick={() => setLoeschenBestaetigung(false)}>Abbrechen</Button>
              <Button variant="destructive" size="lg" loading={loeschtGerade} onClick={() => { setLoeschenBestaetigung(false); onDelete() }}>
                <HugeiconsIcon icon={Delete02Icon} size={16} />
                Ja, löschen
              </Button>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={onEdit} variant="outline" size="lg">
              <HugeiconsIcon icon={PencilEdit02Icon} size={16} />
              Bearbeiten
            </Button>
            <Button onClick={() => setLoeschenBestaetigung(true)} variant="destructive" size="lg" disabled={loeschtGerade}>
              <HugeiconsIcon icon={Delete02Icon} size={16} />
              Löschen
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hauptseite
// ---------------------------------------------------------------------------
export function AnlageverzeichnisPage() {
  const qc = useQueryClient()
  const mxAuto = useMxAuto()
  const detailBreite = useDetailBreite('anlageverzeichnis')
  const formularBreite = useDetailBreite('anlageverzeichnis-formular', 560, 'w-[36rem]')
  const [jahr, setJahr] = useState(AKTUELLES_JAHR)
  const buchungsjahre = useBuchungsjahre()  // Issue #589
  const [formModus, setFormModus] = useState<'neu' | 'bearbeiten' | null>(null)
  const [selId, setSelId] = useState<number | null>(null)
  const [typFilter, setTypFilter] = useState<AnlagegutTyp | 'alle'>('alle')
  const [suche, setSuche] = useState('')

  // Issue #607: „Jetzt eintragen“ aus Cockpit/EÜR öffnet das Formular vorausgefüllt
  const [searchParams, setSearchParams] = useSearchParams()
  const ausJournal = Number(searchParams.get('aus_journal')) || null
  const { data: vorschlag } = useQuery({
    queryKey: ['anlagegut-vorschlag', ausJournal],
    queryFn: () => getAnlagegutVorschlag(ausJournal!),
    enabled: ausJournal !== null,
  })
  const [vorschlagOffen, setVorschlagOffen] = useState<number | null>(null)
  if (vorschlag && vorschlagOffen !== vorschlag.journal_id) {
    setVorschlagOffen(vorschlag.journal_id)
    setFormModus('neu')
    setSelId(null)
  }
  function vorschlagSchliessen() {
    if (ausJournal !== null) setSearchParams({}, { replace: true })
  }

  const { data: gueter = [], isLoading } = useQuery({ queryKey: ['anlagegueter'], queryFn: getAnlagegueter })
  const selGut = gueter.find(g => g.id === selId)

  // AfA-Beträge kommen vom Backend (_afa_jahresplan) statt einer eigenen Neuberechnung im
  // Frontend – die frühere lokale Kopie kannte nur lineare AfA und zeigte bei degressiven
  // Wirtschaftsgütern dauerhaft den falschen (linearen) Betrag an (Issue #294).
  const { data: zusammenfassung } = useQuery({
    queryKey: ['aveur-zusammenfassung', jahr],
    queryFn: () => getAveurZusammenfassung(jahr),
  })
  const afaById = new Map((zusammenfassung?.einzel ?? []).map(e => [e.id, e.afa_abziehbar]))
  const gesamtAfa = zusammenfassung?.gesamt_afa ?? 0
  const anschaffungGesamt = gueter.reduce((s, g) => s + (parseFloat(g.kaufpreis_netto) || 0), 0)
  const imBestand = gueter.filter(g => g.aktiv && !g.verkauft_am).length

  function invalidateAfa() {
    qc.invalidateQueries({ queryKey: ['anlagegueter'] })
    qc.invalidateQueries({ queryKey: ['aveur-zusammenfassung'] })
    qc.invalidateQueries({ queryKey: ['afa-plan'] })
    // AVEÜR-AfA fließt in EÜR Zeile 33 ein – sonst bleibt die EÜR-Seite auf altem Stand,
    // bis dort zufällig ein Requery ausgelöst wird (Issue #294)
    qc.invalidateQueries({ queryKey: ['euer-berechnen'] })
    qc.invalidateQueries({ queryKey: ['euer-kategorien'] })
    qc.invalidateQueries({ queryKey: ['cockpit'] })  // Issue #607: AfA im Cockpit
  }

  const createMut = useMutation({
    mutationFn: createAnlagegut,
    onSuccess: (gut) => { invalidateAfa(); setFormModus(null); setSelId(gut.id); vorschlagSchliessen(); toast.success(`Anlagegut „${gut.bezeichnung}“ angelegt`) },
    onError: (e: Error) => toast.error('Anlagegut konnte nicht angelegt werden', { description: e?.message }),
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: AnlagegutCreate }) => updateAnlagegut(id, data),
    onSuccess: (gut) => { invalidateAfa(); setFormModus(null); toast.success(`Anlagegut „${gut.bezeichnung}“ gespeichert`) },
    onError: (e: Error) => toast.error('Anlagegut konnte nicht gespeichert werden', { description: e?.message }),
  })
  const deleteMut = useMutation({
    mutationFn: deleteAnlagegut,
    onSuccess: () => { invalidateAfa(); setSelId(null); toast.success('Anlagegut gelöscht') },
    onError: (e: Error) => toast.error('Anlagegut konnte nicht gelöscht werden', { description: e?.message }),
  })

  async function handlePdf() {
    try {
      const url = await getAveurPdfUrl(jahr)
      await openUrl(url)
    } catch (e) {
      toast.error('AVEÜR-PDF konnte nicht geöffnet werden', { description: e instanceof Error ? e.message : undefined })
    }
  }

  const gefiltert = gueter.filter(g => {
    if (typFilter !== 'alle' && g.typ !== typFilter) return false
    if (!suche) return true
    const s = suche.toLowerCase()
    return (
      g.bezeichnung.toLowerCase().includes(s) ||
      (g.kennzeichen?.toLowerCase().includes(s) ?? false) ||
      (g.notizen?.toLowerCase().includes(s) ?? false)
    )
  })

  const spalten: TableColumn<Anlagegut>[] = [
    {
      key: 'bezeichnung',
      header: 'Bezeichnung',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (g) => g.bezeichnung.toLowerCase(),
      cell: (g) => {
        const privat = parseFloat(g.privat_anteil_prozent)
        return (
          <div className="min-w-0">
            <span className="font-medium text-foreground">{g.bezeichnung}</span>
            {(g.kennzeichen || privat > 0) && (
              <p className="text-[11px] text-muted-foreground">
                {g.kennzeichen && <span className="font-mono">{g.kennzeichen}</span>}
                {g.kennzeichen && privat > 0 && ' · '}
                {privat > 0 && `${privat.toFixed(0)} % privat`}
              </p>
            )}
          </div>
        )
      },
    },
    {
      key: 'typ',
      header: 'Typ',
      width: '9.5rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 2,
      sortValue: (g) => TYP_LABEL[g.typ],
      cell: (g) => <TypBadge typ={g.typ} size="sm" />,
    },
    {
      key: 'kaufdatum',
      header: 'Kaufdatum',
      width: '7rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 1,
      sortValue: (g) => g.kaufdatum,
      cell: (g) => <span className="text-muted-foreground tabular-nums">{fmt(g.kaufdatum)}</span>,
    },
    {
      key: 'kaufpreis',
      header: 'Anschaffung',
      hint: 'Anschaffungskosten netto',
      width: '8rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (g) => parseFloat(g.kaufpreis_netto) || 0,
      cell: (g) => <span className="text-foreground tabular-nums">{euro(g.kaufpreis_netto)}</span>,
    },
    {
      key: 'methode',
      header: 'AfA',
      width: '8rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 3,
      sortValue: (g) => methodeLabel(g),
      cell: (g) => (
        <div className="flex flex-col items-start gap-0.5">
          <Badge size="sm" shape="rounded" variant={g.afa_methode === 'degressiv' ? 'warning' : 'outline'}>{methodeLabel(g)}</Badge>
          <span className="text-[11px] text-muted-foreground tabular-nums">{g.nutzungsdauer_jahre} Jahre</span>
        </div>
      ),
    },
    {
      key: 'afa_jahr',
      header: `AfA ${jahr}`,
      hint: 'Abziehbarer AfA-Betrag im gewählten Jahr (nach Privatanteil)',
      width: '8rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (g) => afaById.get(g.id) ?? 0,
      cell: (g) => {
        const afa = afaById.get(g.id) ?? 0
        return <span className={cn('tabular-nums', afa > 0 ? 'font-medium text-foreground' : 'text-muted-foreground')}>{euro(afa)}</span>
      },
    },
    {
      key: 'status',
      header: 'Status',
      width: '8rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 1,
      sortValue: (g) => STATUS_LABEL[statusVon(g, afaById.get(g.id) ?? 0, jahr)],
      cell: (g) => {
        const status = statusVon(g, afaById.get(g.id) ?? 0, jahr)
        return <Badge size="sm" shape="rounded" variant={STATUS_BADGE[status]}>{STATUS_LABEL[status]}</Badge>
      },
    },
  ]

  return (
    <div className="flex min-h-full">
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-5xl font-normal tracking-tight text-foreground">Anlagenverzeichnis</h1>
              <p className="mt-1 text-sm text-muted-foreground">Anlage AVEÜR – Abschreibungsplan</p>
            </div>
            <div className="flex items-center gap-2">
              <SelectFeld value={jahr} onChange={e => setJahr(parseInt(e.target.value))} aria-label="Jahr" className="w-24">
                {buchungsjahre.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </SelectFeld>
              <ExportButtons formats={['pdf']} onExport={handlePdf} />
              <Button size="lg" onClick={() => { setFormModus('neu'); setSelId(null) }}>
                + Neues Anlagegut
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentTabs<AnlagegutTyp | 'alle'>
              value={typFilter}
              onChange={setTypFilter}
              aria-label="Typ"
              tabs={[
                { value: 'alle', label: 'Alle', icon: GridViewIcon },
                ...TYPEN.map(t => ({ value: t, label: TYP_LABEL[t], icon: TYP_ICON[t] })),
              ]}
            />
            <div className="relative min-w-48 flex-1">
              <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                data-search-input
                type="search"
                value={suche}
                onChange={e => setSuche(e.target.value)}
                onKeyDown={e => { if (e.key === 'Escape' && suche) { e.stopPropagation(); setSuche('') } }}
                placeholder="Bezeichnung, Kennzeichen, Notizen …"
                aria-label="Anlagegüter durchsuchen"
                className="h-9 pl-9"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 px-6 pb-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TitleCard heading="Anlagegüter" headingAs="h2" contentClassName="px-4 py-3">
              <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{gueter.length}</p>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">{imBestand} im Bestand</p>
            </TitleCard>
            <TitleCard heading="Anschaffungskosten gesamt" headingAs="h2" contentClassName="px-4 py-3">
              <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{euro(anschaffungGesamt)}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">netto, alle Wirtschaftsgüter</p>
            </TitleCard>
            <TitleCard heading={`Gesamt-AfA ${jahr}`} headingAs="h2" contentClassName="px-4 py-3">
              <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{euro(gesamtAfa)}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">→ EÜR Zeile 33</p>
            </TitleCard>
          </div>

          <DataTable<Anlagegut>
            data={gefiltert}
            columns={spalten}
            getRowId={(g) => String(g.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            defaultSort={{ key: 'kaufdatum', direction: 'desc' }}
            onRowClick={(g) => { setSelId(g.id); setFormModus(null) }}
            getRowClassName={(g) => cn(
              selId === g.id && !formModus && 'bg-muted hover:bg-muted',
              (g.verkauft_am || !g.aktiv) && 'opacity-60',
            )}
            emptyState={
              gueter.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-medium text-foreground">Noch keine Wirtschaftsgüter erfasst</p>
                  <p className="mt-1 text-xs text-muted-foreground">Füge KFZ, EDV-Anlagen oder sonstige Wirtschaftsgüter hinzu.</p>
                </div>
              ) : (
                <p className="p-8 text-center text-sm text-muted-foreground">Keine Anlagegüter gefunden.</p>
              )
            }
          />
        </div>
      </div>

      {formModus && (
        <SeitenPanel breite={formularBreite}>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="flex items-center justify-between px-6 pt-6 pb-2">
              <h3 className="text-2xl font-normal tracking-tight text-foreground">
                {formModus === 'neu' ? 'Wirtschaftsgut anlegen' : 'Wirtschaftsgut bearbeiten'}
              </h3>
              <ShadcnButton onClick={() => { setFormModus(null); vorschlagSchliessen() }} variant="ghost" size="icon" aria-label="Schließen">
                <XIcon />
              </ShadcnButton>
            </div>
            <div className="p-6 pt-4">
              <AnlagegutFormular
                key={formModus === 'neu' ? `neu-${ausJournal ?? ''}` : `bearbeiten-${selGut?.id}`}
                initial={formModus === 'bearbeiten' ? selGut : undefined}
                vorschlag={formModus === 'neu' && ausJournal !== null && vorschlag ? vorschlag : undefined}
                onSave={d => formModus === 'bearbeiten' && selGut
                  ? updateMut.mutateAsync({ id: selGut.id, data: d })
                  : createMut.mutateAsync(d)}
                onAbbrechen={() => { setFormModus(null); vorschlagSchliessen() }}
              />
            </div>
          </div>
        </SeitenPanel>
      )}

      {!formModus && selGut && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <AnlagegutDetail
              key={selGut.id}
              gut={selGut}
              jahr={jahr}
              afaJahr={afaById.get(selGut.id) ?? 0}
              onEdit={() => setFormModus('bearbeiten')}
              onDelete={() => deleteMut.mutate(selGut.id)}
              loeschtGerade={deleteMut.isPending}
              onClose={() => setSelId(null)}
            />
          </div>
        </SeitenPanel>
      )}
    </div>
  )
}
