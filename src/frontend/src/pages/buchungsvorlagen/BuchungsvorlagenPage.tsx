import { useState } from 'react'
import type React from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Alert02Icon, Attachment01Icon, BookOpen01Icon, Calendar03Icon, CheckmarkCircle02Icon,
  Delete02Icon, FileUploadIcon, FlashIcon, GridViewIcon, InformationCircleIcon, Invoice01Icon,
  Loading03Icon, MoneyReceive02Icon, MoneySend02Icon, PauseCircleIcon, PencilEdit02Icon,
  Search01Icon, ArrowRight01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { DateInput } from '../../components/DateInput'
import {
  getBuchungsvorlagen, createBuchungsvorlage, updateBuchungsvorlage,
  deleteBuchungsvorlage, buchungAusfuehren,
  uploadBuchungsvorlageBeleg, deleteBuchungsvorlageBeleg,
  uploadJournalAnhangVorab,
  analysiereRechnung,
  dateiInSpeicher,
  getKategorien, getLieferanten, getKonten, getUnternehmen, getKunden,
  type Buchungsvorlage, type BuchungsvorlageCreate, type AnalyseErgebnis,
} from '../../api/client'
import { LieferantErstellenModal } from '../../components/LieferantErstellenModal'
import { BuchungsHinweisDialog } from '../../components/BuchungsHinweisDialog'
import { SelectFeld } from '@/components/SelectFeld'
import { SegmentTabs } from '@/components/SegmentTabs'
import { SeitenPanel } from '@/components/seiten-panel'
import { Dialog, DialogContent, DialogTitle } from '@/components/dialog/components/dialog'
import { Button } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { TitleCard } from '@/components/card/components/title-card'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'

// ---------------------------------------------------------------------------
// Konstanten & Helfer
// ---------------------------------------------------------------------------

type Intervall = Buchungsvorlage['intervall']
type Art = Buchungsvorlage['art']
type Modus = Buchungsvorlage['modus']

const INTERVALL_LABEL: Record<Intervall, string> = {
  monatlich: 'Monatlich',
  quartalsweise: 'Quartalsweise',
  jaehrlich: 'Jährlich',
}

/** Anteil pro Monat - für die Monatssumme in der Übersicht */
const INTERVALL_PRO_MONAT: Record<Intervall, number> = {
  monatlich: 1,
  quartalsweise: 1 / 3,
  jaehrlich: 1 / 12,
}

const ART_ICON: Record<Art, IconSvgElement> = {
  Einnahme: MoneyReceive02Icon,
  Ausgabe: MoneySend02Icon,
}

const MODUS_LABEL: Record<Modus, string> = {
  direkt: 'Dauerauftrag/SEPA',
  beleg: 'Warte auf Beleg',
}

const MODUS_ICON: Record<Modus, IconSvgElement> = {
  direkt: FlashIcon,
  beleg: Invoice01Icon,
}

function heuteIso() {
  return new Date().toISOString().slice(0, 10)
}

function fmt(d: string) {
  const [y, m, t] = d.split('-')
  return `${t}.${m}.${y}`
}

function istFaellig(datum: string) {
  return datum <= heuteIso()
}

function euro(n: number) {
  return `${n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
}

function fehlertext(e: unknown) {
  return e instanceof Error ? e.message : undefined
}

const HINWEIS = {
  info: 'border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300',
  warnung: 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  fehler: 'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300',
  neutral: 'border-border bg-muted/40 text-muted-foreground',
} as const

function Hinweis({ ton, children, className }: { ton: keyof typeof HINWEIS; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm', HINWEIS[ton], className)}>
      <HugeiconsIcon icon={ton === 'info' || ton === 'neutral' ? InformationCircleIcon : Alert02Icon} size={16} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

/** Abschnitt im Formular - wie im Artikel-Formular */
function Abschnitt({ titel, beschreibung, children, className }: {
  titel: string
  beschreibung?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col gap-3', className)}>
      <div>
        <h4 className="text-sm font-medium text-foreground">{titel}</h4>
        {beschreibung && <p className="text-xs text-muted-foreground">{beschreibung}</p>}
      </div>
      {children}
    </section>
  )
}

function ArtBadge({ art }: { art: Art }) {
  return (
    <Badge size="sm" shape="rounded" variant={art === 'Einnahme' ? 'success' : 'destructive'}>
      <HugeiconsIcon icon={ART_ICON[art]} strokeWidth={1.75} />
      {art}
    </Badge>
  )
}

function ModusBadge({ modus }: { modus: Modus }) {
  return (
    <Badge size="sm" shape="rounded" variant={modus === 'direkt' ? 'info' : 'secondary'}>
      <HugeiconsIcon icon={MODUS_ICON[modus]} strokeWidth={1.75} />
      {modus === 'direkt' ? 'Direkt' : 'Beleg'}
    </Badge>
  )
}

/** „fällig“ (heute) bzw. „überfällig“ (Datum in der Vergangenheit) - nur bei aktiven Vorlagen */
function FaelligBadge({ vorlage }: { vorlage: Buchungsvorlage }) {
  if (!vorlage.aktiv || !istFaellig(vorlage.naechstes_datum)) return null
  const ueberfaellig = vorlage.naechstes_datum < heuteIso()
  return (
    <Badge size="sm" shape="rounded" variant={ueberfaellig ? 'destructive' : 'warning'}>
      {ueberfaellig ? 'überfällig' : 'fällig'}
    </Badge>
  )
}

const dateCls = 'h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

// ---------------------------------------------------------------------------
// Formular
// ---------------------------------------------------------------------------

type FormData = {
  bezeichnung: string
  lieferant_id: number | null
  kategorie_id: number | null
  konto_id: number | null
  zahlungsart: 'Bank' | 'Bar' | 'Karte' | 'PayPal'
  kunde_id: number | null
  betrag: string
  ist_brutto: boolean
  ust_satz: string
  intervall: Intervall
  naechstes_datum: string
  aktiv: boolean
  modus: Modus
  art: Art
  notizen: string
}

function leereForm(): FormData {
  return {
    bezeichnung: '',
    lieferant_id: null,
    kategorie_id: null,
    konto_id: null,
    zahlungsart: 'Bank',
    kunde_id: null,
    betrag: '',
    ist_brutto: true,
    ust_satz: '0',
    intervall: 'monatlich',
    naechstes_datum: heuteIso(),
    aktiv: true,
    modus: 'direkt',
    art: 'Ausgabe',
    notizen: '',
  }
}

function fromVorlage(v: Buchungsvorlage): FormData {
  return {
    bezeichnung: v.bezeichnung,
    lieferant_id: v.lieferant_id,
    kategorie_id: v.kategorie_id,
    konto_id: v.konto_id,
    zahlungsart: v.zahlungsart ?? 'Bank',
    kunde_id: v.kunde_id ?? null,
    betrag: v.betrag,
    ist_brutto: v.ist_brutto,
    ust_satz: v.ust_satz,
    intervall: v.intervall,
    naechstes_datum: v.naechstes_datum,
    aktiv: v.aktiv,
    modus: v.modus,
    art: v.art,
    notizen: v.notizen ?? '',
  }
}

function VorlageFormular({
  initial,
  onSave,
  onAbbrechen,
  kategorien,
  lieferanten,
  konten,
  kunden,
}: {
  initial?: Buchungsvorlage
  onSave: (d: BuchungsvorlageCreate) => Promise<unknown>
  onAbbrechen: () => void
  kategorien: { id: number; name: string; kontenart: string }[]
  lieferanten: { id: number; name: string }[]
  konten: { id: number; bezeichnung: string; kontoart: string }[]
  kunden: { id: number; name: string }[]
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FormData>(initial ? fromVorlage(initial) : leereForm())
  const [versucht, setVersucht] = useState(false)
  const [showNeuLieferant, setShowNeuLieferant] = useState(false)
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  // §19 UStG betrifft nur die eigenen Einnahmen (keine USt auf eigene Umsätze) - bei einer
  // Ausgabe (z.B. Miete) bleibt der reale USt-Satz des Vermieters/Lieferanten erlaubt, nur der
  // Vorsteuerabzug entfällt serverseitig (Issue #400-Folgefund).
  const istKleinunternehmer = unternehmen?.ist_kleinunternehmer ?? false
  const sperreUstAufNull = istKleinunternehmer && form.art === 'Einnahme'

  const set = <K extends keyof FormData>(k: K, v: FormData[K]) => setForm(f => ({ ...f, [k]: v }))

  const relevanteKategorien = form.art === 'Einnahme'
    ? kategorien.filter(k => k.kontenart === 'Erlös')
    : kategorien.filter(k => k.kontenart === 'Aufwand')
  // Issue #566: Konto passend zur Zahlungsart (PayPal = Zahlungsdienstleister, bar = keins)
  const passendeKonten = konten.filter(k =>
    form.zahlungsart === 'PayPal' ? k.kontoart === 'zahlungsdienstleister' : k.kontoart === 'bank')
  const kontoWaehlbar = form.zahlungsart !== 'Bar'
  const direkt = form.modus === 'direkt'

  const bezeichnungFehlt = versucht && !form.bezeichnung.trim()
  const datumFehlt = versucht && !form.naechstes_datum

  function setArt(neu: Art) {
    setForm(f => ({
      ...f,
      art: neu,
      kategorie_id: null,
      modus: neu === 'Einnahme' ? 'direkt' : f.modus,
      ust_satz: (istKleinunternehmer && neu === 'Einnahme') ? '0' : f.ust_satz,
    }))
  }

  async function speichern() {
    setVersucht(true)
    if (!form.bezeichnung.trim() || !form.naechstes_datum) throw new Error('Bitte Pflichtfelder prüfen')
    await onSave({
      bezeichnung: form.bezeichnung.trim(),
      lieferant_id: form.art === 'Einnahme' ? null : form.lieferant_id,
      kategorie_id: form.kategorie_id,
      konto_id: kontoWaehlbar && passendeKonten.some(k => k.id === form.konto_id) ? form.konto_id : null,
      zahlungsart: form.zahlungsart,
      kunde_id: form.art === 'Einnahme' ? form.kunde_id : null,
      betrag: form.betrag,
      ist_brutto: form.ist_brutto,
      ust_satz: sperreUstAufNull ? '0' : form.ust_satz,
      intervall: form.intervall,
      naechstes_datum: form.naechstes_datum,
      aktiv: form.aktiv,
      modus: form.modus,
      art: form.art,
      notizen: form.notizen || null,
    } as BuchungsvorlageCreate)
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation() }} className="flex flex-col gap-7">
      <Abschnitt titel="Art">
        <SegmentTabs<Art>
          breit
          value={form.art}
          onChange={setArt}
          aria-label="Art"
          tabs={[
            { value: 'Ausgabe', label: 'Ausgabe', icon: MoneySend02Icon },
            { value: 'Einnahme', label: 'Einnahme', icon: MoneyReceive02Icon },
          ]}
        />
      </Abschnitt>

      <Abschnitt titel="Allgemein">
        <Field data-invalid={bezeichnungFehlt || undefined}>
          <FieldLabel htmlFor="bv-bezeichnung">Bezeichnung *</FieldLabel>
          <Input id="bv-bezeichnung" value={form.bezeichnung} onChange={e => set('bezeichnung', e.target.value)}
            placeholder="z. B. Büromiete, Eigenverbrauch Telefon" className="h-9" aria-invalid={bezeichnungFehlt} />
          {bezeichnungFehlt && <FieldError>Bitte eine Bezeichnung eingeben.</FieldError>}
        </Field>

        {/* Issue #566: Kunde bei Einnahme-Vorlagen (z. B. Honorar aus Honorarvertrag) */}
        {form.art === 'Einnahme' ? (
          <Field>
            <FieldLabel htmlFor="bv-kunde">Kunde</FieldLabel>
            <SelectFeld id="bv-kunde" value={form.kunde_id ?? ''} className="w-full"
              onChange={e => set('kunde_id', e.target.value ? Number(e.target.value) : null)}>
              <option value="">– kein Kunde –</option>
              {kunden.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
            </SelectFeld>
          </Field>
        ) : (
          <Field>
            <FieldLabel htmlFor="bv-lieferant">Lieferant</FieldLabel>
            <div className="flex gap-1.5">
              <SelectFeld id="bv-lieferant" value={form.lieferant_id ?? ''} className="w-full flex-1"
                onChange={e => set('lieferant_id', e.target.value ? Number(e.target.value) : null)}>
                <option value="">– kein Lieferant –</option>
                {lieferanten.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </SelectFeld>
              <Button variant="outline" size="icon-lg" type="button" onClick={() => setShowNeuLieferant(true)}
                title="Neuen Lieferanten anlegen" aria-label="Neuen Lieferanten anlegen" className="shrink-0 text-base">
                +
              </Button>
            </div>
            {showNeuLieferant && (
              <LieferantErstellenModal
                onClose={() => setShowNeuLieferant(false)}
                onSave={(neu) => {
                  setShowNeuLieferant(false)
                  set('lieferant_id', neu.id ?? null)
                  qc.invalidateQueries({ queryKey: ['lieferanten'] })
                }}
              />
            )}
          </Field>
        )}

        <Field>
          <FieldLabel htmlFor="bv-kategorie">Kategorie ({form.art === 'Einnahme' ? 'Erlös' : 'Aufwand'})</FieldLabel>
          <SelectFeld id="bv-kategorie" value={form.kategorie_id ?? ''} className="w-full"
            onChange={e => set('kategorie_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">– keine Kategorie –</option>
            {relevanteKategorien.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
          </SelectFeld>
        </Field>
      </Abschnitt>

      <Abschnitt titel="Rhythmus">
        <Field>
          <FieldLabel>Intervall *</FieldLabel>
          <SegmentTabs<Intervall>
            breit
            value={form.intervall}
            onChange={v => set('intervall', v)}
            aria-label="Intervall"
            tabs={(['monatlich', 'quartalsweise', 'jaehrlich'] as const).map(i => ({ value: i, label: INTERVALL_LABEL[i], icon: Calendar03Icon }))}
          />
        </Field>
        <Field data-invalid={datumFehlt || undefined}>
          <FieldLabel>Nächste Fälligkeit *</FieldLabel>
          <DateInput value={form.naechstes_datum} onChange={(v) => set('naechstes_datum', v)} required className={dateCls} />
          {datumFehlt && <FieldError>Bitte ein Datum angeben.</FieldError>}
        </Field>
      </Abschnitt>

      <Abschnitt titel="Betrag & Steuer">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="bv-betrag" title={form.ist_brutto ? 'mit MwSt' : 'ohne MwSt'}>
              {form.ist_brutto ? 'Brutto-Betrag *' : 'Netto-Betrag *'}
            </FieldLabel>
            <Input id="bv-betrag" type="number" step="0.01" min="0" value={form.betrag}
              onChange={e => set('betrag', e.target.value)} placeholder="0,00 (variabel)" className="h-9 tabular-nums" />
          </Field>
          <Field>
            <FieldLabel htmlFor="bv-ust">USt-Satz</FieldLabel>
            <SelectFeld id="bv-ust" value={form.ust_satz} onChange={e => set('ust_satz', e.target.value)}
              disabled={sperreUstAufNull} className="w-full">
              {sperreUstAufNull ? (
                <option value="0">0 % (§19)</option>
              ) : (
                <>
                  <option value="0">0 %</option>
                  <option value="7">7 %</option>
                  <option value="19">19 %</option>
                </>
              )}
            </SelectFeld>
          </Field>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <Checkbox checked={form.ist_brutto} onCheckedChange={(c) => set('ist_brutto', c === true)} />
          <span title="mit MwSt">Brutto-Eingabe</span>
        </label>
        <FieldDescription className="text-[11px]">Betrag leer lassen oder 0 eintragen, wenn er jedes Mal variiert.</FieldDescription>
      </Abschnitt>

      <Abschnitt titel="Buchung">
        <Field>
          <FieldLabel>Modus *</FieldLabel>
          <SegmentTabs<Modus>
            breit
            value={form.modus}
            onChange={v => set('modus', v)}
            aria-label="Modus"
            tabs={[
              { value: 'direkt', label: 'Direkt buchen', icon: FlashIcon },
              { value: 'beleg', label: 'Warte auf Beleg', icon: Invoice01Icon, disabled: form.art === 'Einnahme' },
            ]}
          />
          <FieldDescription>
            {form.art === 'Einnahme'
              ? 'Einnahmen werden immer direkt gebucht.'
              : direkt
                ? 'Dauerauftrag/SEPA - der Journal-Eintrag wird direkt erstellt.'
                : 'Monatliche Rechnung - wird als Eingangsrechnung erfasst, sobald der Beleg vorliegt.'}
          </FieldDescription>
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {direkt && (
            <Field>
              <FieldLabel htmlFor="bv-zahlungsart">Zahlungsart</FieldLabel>
              <SelectFeld id="bv-zahlungsart" value={form.zahlungsart} className="w-full"
                onChange={e => set('zahlungsart', e.target.value as FormData['zahlungsart'])}>
                <option value="Bank">Bank</option>
                <option value="Bar">Bar</option>
                <option value="Karte">Karte</option>
                <option value="PayPal">PayPal</option>
              </SelectFeld>
            </Field>
          )}
          {(!direkt || kontoWaehlbar) && (
            <Field>
              <FieldLabel htmlFor="bv-konto">Konto</FieldLabel>
              <SelectFeld id="bv-konto" value={form.konto_id ?? ''} className="w-full"
                onChange={e => set('konto_id', e.target.value ? Number(e.target.value) : null)}>
                <option value="">– kein Konto –</option>
                {(direkt ? passendeKonten : konten.filter(k => k.kontoart === 'bank')).map(k =>
                  <option key={k.id} value={k.id}>{k.bezeichnung ?? ''}</option>)}
              </SelectFeld>
            </Field>
          )}
        </div>
        {direkt && form.zahlungsart === 'Bar' && form.art === 'Ausgabe' && (
          <Hinweis ton="info">
            Bar-Ausgaben werden aus der Kasse gebucht. Reicht der Kassenbestand nicht, wird die Buchung abgelehnt.
          </Hinweis>
        )}
      </Abschnitt>

      <Abschnitt titel="Sonstiges">
        <Field>
          <FieldLabel htmlFor="bv-notizen">Notizen</FieldLabel>
          <Textarea id="bv-notizen" value={form.notizen} onChange={e => set('notizen', e.target.value)}
            rows={2} placeholder="z. B. Vertragsnummer, Kostenstelle…" className="min-h-16 resize-y" />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/40 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5">
          <Checkbox className="mt-0.5" checked={form.aktiv} onCheckedChange={(c) => set('aktiv', c === true)} />
          <span>
            <span className="block text-sm font-medium text-foreground">Vorlage aktiv</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Pausierte Vorlagen werden nicht als fällig gemeldet</span>
          </span>
        </label>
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

/** Beleg-Auswahl für den Buchen-Bestätigungsdialog (Issue #355) - gleiches Aussehen wie der
 * Beleg-Anhang bei Eingangsrechnungen. Die Datei wird erst beim Bestätigen hochgeladen
 * (siehe handleBuchenBestaetigen), da der Journal-Eintrag noch nicht existiert. */
function BelegDropzone({ dateien, onChange, vertrag }: {
  dateien: File[]; onChange: (f: File[]) => void; vertrag?: string | null
}) {
  return (
    <div className="mt-4 space-y-1.5">
      {/* Issue #568 Stufe 2: der Vertrag der Vorlage wird immer zusätzlich angehängt */}
      {vertrag && (
        <Hinweis ton="neutral" className="mb-2">
          Der Vertrag „{vertrag}“ wird {dateien.length ? 'zusätzlich ' : ''}an die Buchung angehängt.
        </Hinweis>
      )}
      {dateien.map((d, i) => (
        <div key={`${d.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
          <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
            <HugeiconsIcon icon={Attachment01Icon} size={16} className="shrink-0 text-muted-foreground" />
            <span className="truncate">{d.name}</span>
          </span>
          <Button variant="ghost" size="icon-xs" type="button" onClick={() => onChange(dateien.filter((_, j) => j !== i))}
            className="shrink-0 text-destructive" title="Entfernen" aria-label={`${d.name} entfernen`}>
            <HugeiconsIcon icon={Delete02Icon} size={14} />
          </Button>
        </div>
      ))}
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:border-ring hover:bg-muted">
        <HugeiconsIcon icon={Attachment01Icon} size={16} className="shrink-0" />
        <span>{dateien.length ? 'Weiteren Beleg anhängen' : 'Beleg anhängen (optional, auch mehrere)'}</span>
        <input
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png,image/tiff"
          className="hidden"
          onChange={(e) => { const neu = Array.from(e.target.files ?? []); if (neu.length) onChange([...dateien, ...neu]); e.target.value = '' }}
        />
      </label>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel
// ---------------------------------------------------------------------------

function Zeile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-foreground tabular-nums">{children}</span>
    </div>
  )
}

function VorlageDetail({
  vorlage,
  onBearbeiten,
  onLoeschen,
  loeschtGerade,
  onBuchen,
  onAktivUmschalten,
  schaltetGerade,
  onBelegUpload,
  onBelegLoeschen,
  onClose,
}: {
  vorlage: Buchungsvorlage
  onBearbeiten: () => void
  onLoeschen: () => void
  loeschtGerade: boolean
  onBuchen: () => void
  onAktivUmschalten: () => void
  schaltetGerade: boolean
  onBelegUpload: (f: File) => void
  onBelegLoeschen: () => void
  onClose: () => void
}) {
  const navigate = useNavigate()
  const [ocrLaed, setOcrLaed] = useState(false)
  const [loeschenBestaetigung, setLoeschenBestaetigung] = useState(false)
  const faellig = istFaellig(vorlage.naechstes_datum) && vorlage.aktiv
  const betragNum = parseFloat(vorlage.betrag)
  const variabel = !betragNum
  const loeschbar = vorlage.erstellte_buchungen === 0

  async function handleRechnungsUpload(file: File) {
    setOcrLaed(true)
    try {
      const ergebnis = await analysiereRechnung(await dateiInSpeicher(file))
      const kombiniert: AnalyseErgebnis = {
        ...ergebnis,
        format: 'vorlage',
        lieferant_vorschlaege: vorlage.lieferant_id
          ? [{ id: vorlage.lieferant_id, name: vorlage.lieferant_name ?? '', score: 1 }]
          : (ergebnis.lieferant_vorschlaege ?? []),
        positionen: ergebnis.positionen?.length
          ? ergebnis.positionen
          : betragNum > 0
            ? [{ beschreibung: vorlage.bezeichnung, menge: '1', einheit: 'Monat', netto: String(betragNum), ust_satz: vorlage.ust_satz }]
            : [],
      }
      sessionStorage.setItem(`vorlage_ocr_${vorlage.id}`, JSON.stringify(kombiniert))
    } catch {
      // OCR fehlgeschlagen – navigieren ohne Vorausfüllung
    }
    navigate(`/rechnungen?typ=eingang&vorlage=${vorlage.id}`)
  }

  return (
    <div className="h-full overflow-auto flex flex-col">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-medium tracking-tight text-foreground" title={vorlage.bezeichnung}>{vorlage.bezeichnung}</p>
          <p className="text-xs text-muted-foreground">{vorlage.art} · {INTERVALL_LABEL[vorlage.intervall]} · {MODUS_LABEL[vorlage.modus]}</p>
        </div>
        <Button onClick={onClose} variant="ghost-muted" size="icon-sm" aria-label="Schließen" className="text-xl">×</Button>
      </div>

      <div className="p-5 space-y-5 flex-1">
        <InstrumentModule
          variant="table-compact"
          eyebrow="Betrag"
          readout={vorlage.ist_brutto ? 'brutto' : 'netto'}
          bodyClassName="space-y-2 text-sm"
        >
          <Zeile label="Betrag">
            {variabel
              ? <span className="font-normal italic text-muted-foreground">variabel</span>
              : <span className={vorlage.art === 'Einnahme' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{euro(betragNum)}</span>}
          </Zeile>
          <Zeile label="USt-Satz">{vorlage.ust_satz} %</Zeile>
          <Zeile label="Art"><ArtBadge art={vorlage.art} /></Zeile>
          {vorlage.kategorie_name && <Zeile label="Kategorie">{vorlage.kategorie_name}</Zeile>}
          {vorlage.lieferant_name && <Zeile label="Lieferant">{vorlage.lieferant_name}</Zeile>}
          {vorlage.kunde_name && <Zeile label="Kunde">{vorlage.kunde_name}</Zeile>}
        </InstrumentModule>

        <InstrumentModule variant="table-compact" eyebrow="Rhythmus" bodyClassName="space-y-2 text-sm">
          <Zeile label="Intervall">{INTERVALL_LABEL[vorlage.intervall]}</Zeile>
          <Zeile label="Nächste Fälligkeit">
            <span className="inline-flex items-center gap-1.5">
              <FaelligBadge vorlage={vorlage} />
              {fmt(vorlage.naechstes_datum)}
            </span>
          </Zeile>
          <Zeile label="Buchungen erstellt">{vorlage.erstellte_buchungen}×</Zeile>
          {vorlage.letzte_buchung && <Zeile label="Letzte Buchung">{fmt(vorlage.letzte_buchung)}</Zeile>}
          <Zeile label="Status">
            <Badge size="sm" shape="rounded" variant={vorlage.aktiv ? 'success' : 'secondary'}>{vorlage.aktiv ? 'Aktiv' : 'Pausiert'}</Badge>
          </Zeile>
        </InstrumentModule>

        <InstrumentModule variant="table-compact" eyebrow="Buchung" bodyClassName="space-y-2 text-sm">
          <Zeile label="Modus"><ModusBadge modus={vorlage.modus} /></Zeile>
          {vorlage.modus === 'direkt' && <Zeile label="Zahlungsart">{vorlage.zahlungsart ?? 'Bank'}</Zeile>}
          {vorlage.konto_name && <Zeile label="Konto">{vorlage.konto_name}</Zeile>}
        </InstrumentModule>

        {vorlage.notizen && (
          <InstrumentModule variant="table-compact" eyebrow="Notizen" bodyClassName="text-sm">
            <p className="whitespace-pre-wrap text-foreground">{vorlage.notizen}</p>
          </InstrumentModule>
        )}

        <InstrumentModule variant="table-compact" eyebrow="Vertragsdokument" bodyClassName="text-sm">
          {vorlage.beleg_id ? (
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-foreground">
                <HugeiconsIcon icon={Attachment01Icon} size={16} className="shrink-0 text-muted-foreground" />
                <span className="truncate">{vorlage.beleg_name}</span>
              </span>
              <Button variant="ghost" size="xs" onClick={onBelegLoeschen} className="shrink-0 text-destructive">Entfernen</Button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2.5 text-muted-foreground transition-colors hover:border-ring hover:bg-muted/40">
              <HugeiconsIcon icon={FileUploadIcon} size={16} className="shrink-0" />
              <span>Vertrag hochladen (PDF/JPG/PNG)</span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                onChange={e => { if (e.target.files?.[0]) onBelegUpload(e.target.files[0]); e.target.value = '' }} />
            </label>
          )}
        </InstrumentModule>

        {/* Warte auf Beleg – Upload + OCR */}
        {vorlage.modus === 'beleg' && (
          <InstrumentModule variant="table-compact" eyebrow="Eingangsrechnung erfassen" bodyClassName="space-y-2 text-sm">
            {faellig && <Hinweis ton="warnung">Fällig – Eingangsrechnung erfassen.</Hinweis>}
            <label className={cn(
              'flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed px-3 py-4 text-center transition-colors',
              ocrLaed ? 'cursor-wait border-border bg-muted/40' : 'cursor-pointer border-border hover:border-ring hover:bg-muted/40',
            )}>
              {ocrLaed ? (
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <HugeiconsIcon icon={Loading03Icon} size={16} className="animate-spin" />
                  Analysiere Rechnung…
                </span>
              ) : (
                <>
                  <span className="flex items-center gap-2 text-sm text-foreground">
                    <HugeiconsIcon icon={FileUploadIcon} size={16} />
                    Rechnung hochladen (PDF / Bild)
                  </span>
                  <span className="text-xs text-muted-foreground">OCR füllt Belegnummer und Betrag automatisch aus</span>
                </>
              )}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" disabled={ocrLaed}
                onChange={e => { if (e.target.files?.[0]) handleRechnungsUpload(e.target.files[0]) }} />
            </label>
            <Button variant="ghost-muted" size="sm" className="w-full"
              onClick={() => navigate(`/rechnungen?typ=eingang&vorlage=${vorlage.id}`)}>
              Ohne Beleg manuell eingeben
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
            </Button>
          </InstrumentModule>
        )}

        {vorlage.modus === 'direkt' && (
          variabel
            ? <Hinweis ton="warnung">Betrag ist variabel – bitte zuerst den Betrag in der Vorlage eintragen.</Hinweis>
            : faellig
              ? <Hinweis ton="warnung">Fällig – jetzt buchen. Erstellt einen Journal-Eintrag über {euro(betragNum)} und rückt das Datum um ein Intervall vor.</Hinweis>
              : <Hinweis ton="neutral">Erstellt einen Journal-Eintrag über {euro(betragNum)} und rückt das Datum um ein Intervall vor.</Hinweis>
        )}
      </div>

      <div className="p-5 border-t border-border space-y-2">
        {loeschenBestaetigung ? (
          <>
            <p className="text-xs text-destructive">Vorlage „{vorlage.bezeichnung}“ wirklich löschen?</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="lg" onClick={() => setLoeschenBestaetigung(false)}>Abbrechen</Button>
              <Button variant="destructive" size="lg" loading={loeschtGerade} onClick={() => { setLoeschenBestaetigung(false); onLoeschen() }}>
                <HugeiconsIcon icon={Delete02Icon} size={16} />
                Ja, löschen
              </Button>
            </div>
          </>
        ) : (
          <>
            {vorlage.modus === 'direkt' && (
              <Button size="lg" className="w-full" onClick={onBuchen} disabled={variabel}>
                <HugeiconsIcon icon={BookOpen01Icon} size={16} />
                Jetzt buchen
              </Button>
            )}
            <Button variant="ghost-muted" size="lg" className="w-full" onClick={onAktivUmschalten} loading={schaltetGerade}>
              <HugeiconsIcon icon={vorlage.aktiv ? PauseCircleIcon : CheckmarkCircle02Icon} size={16} />
              {vorlage.aktiv ? 'Vorlage pausieren' : 'Vorlage aktivieren'}
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={onBearbeiten} variant="outline" size="lg">
                <HugeiconsIcon icon={PencilEdit02Icon} size={16} />
                Bearbeiten
              </Button>
              <Button onClick={() => setLoeschenBestaetigung(true)} variant="destructive" size="lg"
                disabled={!loeschbar || loeschtGerade}
                title={loeschbar ? undefined : 'Aus dieser Vorlage wurden bereits Buchungen erstellt – stattdessen pausieren.'}>
                <HugeiconsIcon icon={Delete02Icon} size={16} />
                Löschen
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hauptseite
// ---------------------------------------------------------------------------

type StatusFilter = 'aktiv' | 'faellig' | 'alle' | 'inaktiv'

export default function BuchungsvorlagenPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const mxAuto = useMxAuto()
  const detailBreite = useDetailBreite('buchungsvorlagen')
  const formularBreite = useDetailBreite('buchungsvorlagen-formular', 560, 'w-[36rem]')
  const [selId, setSelId] = useState<number | null>(null)
  const [formModus, setFormModus] = useState<'neu' | 'bearbeiten' | null>(null)
  const [suche, setSuche] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('aktiv')
  const [modusFilter, setModusFilter] = useState<'alle' | Modus>('alle')
  const [buchungsBestaetigung, setBuchungsBestaetigung] = useState<{ id: number; warnung: boolean; datum: string; bezeichnung: string; vertrag: string | null } | null>(null)
  const [buchenBelegDateien, setBuchenBelegDateien] = useState<File[]>([])
  const [buchenBelegHochladen, setBuchenBelegHochladen] = useState(false)
  const [buchungsHinweis, setBuchungsHinweis] = useState<string | null>(null)  // Issue #497

  const { data: vorlagen = [], isLoading } = useQuery({ queryKey: ['buchungsvorlagen'], queryFn: getBuchungsvorlagen })
  const { data: kategorien = [] } = useQuery({ queryKey: ['kategorien'], queryFn: () => getKategorien() })
  const { data: lieferanten = [] } = useQuery({ queryKey: ['lieferanten'], queryFn: getLieferanten })
  const { data: konten = [] } = useQuery({ queryKey: ['konten'], queryFn: getKonten })
  const { data: kundenListe = [] } = useQuery({ queryKey: ['kunden'], queryFn: getKunden })
  const kontenAuswahl = konten.map(k => ({ id: k.id!, bezeichnung: k.name, kontoart: k.kontoart }))
  const kundenAuswahl = kundenListe.map(k => ({
    id: k.id!, name: k.firmenname || [k.vorname, k.nachname].filter(Boolean).join(' ') || `Kunde ${k.id}`,
  }))
  const lieferantenAuswahl = lieferanten.map(l => ({ id: l.id!, name: l.firmenname }))

  const selVorlage = vorlagen.find(v => v.id === selId)

  const gefiltert = vorlagen.filter(v => {
    const s = suche.toLowerCase()
    if (s && !v.bezeichnung.toLowerCase().includes(s) &&
      !v.lieferant_name?.toLowerCase().includes(s) &&
      !v.kunde_name?.toLowerCase().includes(s) &&
      !v.kategorie_name?.toLowerCase().includes(s)) return false
    if (statusFilter === 'aktiv' && !v.aktiv) return false
    if (statusFilter === 'inaktiv' && v.aktiv) return false
    if (statusFilter === 'faellig' && !(v.aktiv && istFaellig(v.naechstes_datum))) return false
    if (modusFilter !== 'alle' && v.modus !== modusFilter) return false
    return true
  })

  const aktive = vorlagen.filter(v => v.aktiv)
  const faelligCount = aktive.filter(v => istFaellig(v.naechstes_datum)).length
  const proMonat = (art: Art) => aktive
    .filter(v => v.art === art)
    .reduce((s, v) => s + (parseFloat(v.betrag) || 0) * INTERVALL_PRO_MONAT[v.intervall], 0)
  const ausgabenProMonat = proMonat('Ausgabe')
  const einnahmenProMonat = proMonat('Einnahme')

  function invalidieren() {
    qc.invalidateQueries({ queryKey: ['buchungsvorlagen'] })
    qc.invalidateQueries({ queryKey: ['buchungsvorlagen-faellig'] })
    qc.invalidateQueries({ queryKey: ['journal'] })
  }

  const createMut = useMutation({
    mutationFn: createBuchungsvorlage,
    onSuccess: (v) => { invalidieren(); setFormModus(null); setSelId(v.id); toast.success(`Buchungsvorlage „${v.bezeichnung}“ angelegt`) },
    onError: (e) => toast.error('Buchungsvorlage konnte nicht angelegt werden', { description: fehlertext(e) }),
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<BuchungsvorlageCreate> }) => updateBuchungsvorlage(id, data),
    onSuccess: (v) => { invalidieren(); setFormModus(null); toast.success(`Buchungsvorlage „${v.bezeichnung}“ gespeichert`) },
    onError: (e) => toast.error('Buchungsvorlage konnte nicht gespeichert werden', { description: fehlertext(e) }),
  })
  const aktivMut = useMutation({
    mutationFn: ({ id, aktiv }: { id: number; aktiv: boolean }) => updateBuchungsvorlage(id, { aktiv }),
    onSuccess: (v) => { invalidieren(); toast.success(`Buchungsvorlage „${v.bezeichnung}“ ${v.aktiv ? 'aktiviert' : 'pausiert'}`) },
    onError: (e) => toast.error('Status konnte nicht geändert werden', { description: fehlertext(e) }),
  })
  const deleteMut = useMutation({
    mutationFn: deleteBuchungsvorlage,
    onSuccess: () => { invalidieren(); setSelId(null); toast.success('Buchungsvorlage gelöscht') },
    onError: (e) => toast.error('Buchungsvorlage konnte nicht gelöscht werden', { description: fehlertext(e) }),
  })
  const buchenMut = useMutation({
    mutationFn: ({ id, belegIds }: { id: number; belegIds: number[] }) => buchungAusfuehren(id, belegIds),
    onSuccess: (eintrag) => {
      invalidieren()
      if (eintrag.hinweis) setBuchungsHinweis(eintrag.hinweis)  // Issue #497: freie ig. Lieferung ab Stichtag
      toast.success(`Buchung ${eintrag.belegnr} aus Vorlage gebucht`)
    },
    onError: (e) => toast.error('Buchung aus Vorlage fehlgeschlagen', { description: fehlertext(e) }),
  })

  async function handleBuchenBestaetigen(id: number) {
    const belegIds: number[] = []
    if (buchenBelegDateien.length) {
      setBuchenBelegHochladen(true)
      for (const datei of buchenBelegDateien) {
        try {
          const beleg = await uploadJournalAnhangVorab(datei)
          belegIds.push(beleg.id)
        } catch (e) {
          console.error('Beleg-Upload fehlgeschlagen', e)
          toast.error(`Beleg „${datei.name}“ konnte nicht hochgeladen werden`)
        }
      }
      setBuchenBelegHochladen(false)
    }
    buchenMut.mutate({ id, belegIds })
    setBuchungsBestaetigung(null)
    setBuchenBelegDateien([])
  }
  const belegUploadMut = useMutation({
    mutationFn: ({ id, datei }: { id: number; datei: File }) => uploadBuchungsvorlageBeleg(id, datei),
    onSuccess: () => { invalidieren(); toast.success('Beleg hochgeladen') },
    onError: (e) => toast.error('Beleg konnte nicht hochgeladen werden', { description: fehlertext(e) }),
  })
  const belegLoeschenMut = useMutation({
    mutationFn: deleteBuchungsvorlageBeleg,
    onSuccess: () => { invalidieren(); toast.success('Beleg entfernt') },
    onError: (e) => toast.error('Beleg konnte nicht entfernt werden', { description: fehlertext(e) }),
  })

  function handleBuchen(id: number) {
    const v = vorlagen.find(v => v.id === id)
    if (!v) return
    setBuchenBelegDateien([])
    setBuchungsBestaetigung({
      id, warnung: v.naechstes_datum > heuteIso(), datum: v.naechstes_datum, bezeichnung: v.bezeichnung,
      vertrag: v.beleg_name,
    })
  }

  function buchenAbbrechen() {
    setBuchungsBestaetigung(null)
    setBuchenBelegDateien([])
  }

  const spalten: TableColumn<Buchungsvorlage>[] = [
    {
      key: 'bezeichnung',
      header: 'Bezeichnung',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (v) => v.bezeichnung.toLowerCase(),
      cell: (v) => {
        const neben = v.lieferant_name ?? v.kunde_name ?? v.kategorie_name
        return (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-foreground">{v.bezeichnung}</span>
              {v.beleg_name && (
                <span title="Vertrag hinterlegt" className="text-muted-foreground">
                  <HugeiconsIcon icon={Attachment01Icon} size={14} />
                </span>
              )}
            </div>
            <span className="text-xs text-muted-foreground">
              {neben ?? 'Keine Kategorie'}
              {v.lieferant_name && v.kategorie_name ? ` · ${v.kategorie_name}` : ''}
            </span>
          </div>
        )
      },
    },
    {
      key: 'art',
      header: 'Art',
      width: '8rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 2,
      sortValue: (v) => v.art,
      cell: (v) => (
        <div className="flex flex-col items-start gap-1">
          <ArtBadge art={v.art} />
          <ModusBadge modus={v.modus} />
        </div>
      ),
    },
    {
      key: 'intervall',
      header: 'Intervall',
      width: '8rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 1,
      sortValue: (v) => INTERVALL_PRO_MONAT[v.intervall],
      cell: (v) => <span className="text-muted-foreground">{INTERVALL_LABEL[v.intervall]}</span>,
    },
    {
      key: 'naechstes_datum',
      header: 'Nächste Fälligkeit',
      width: '10rem',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (v) => v.naechstes_datum,
      cell: (v) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-foreground tabular-nums">{fmt(v.naechstes_datum)}</span>
          <FaelligBadge vorlage={v} />
        </div>
      ),
    },
    {
      key: 'betrag',
      header: 'Betrag',
      width: '8rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (v) => parseFloat(v.betrag) || 0,
      hint: 'brutto bzw. netto je nach Vorlage',
      cell: (v) => {
        const n = parseFloat(v.betrag)
        if (!n) return <span className="italic text-muted-foreground">variabel</span>
        return (
          <span className={cn('font-medium tabular-nums', v.art === 'Einnahme' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
            {euro(n)}
          </span>
        )
      },
    },
    {
      key: 'status',
      header: 'Status',
      width: '6.5rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 3,
      sortValue: (v) => (v.aktiv ? 0 : 1),
      cell: (v) => (
        <Badge size="sm" shape="rounded" variant={v.aktiv ? 'success' : 'secondary'}>{v.aktiv ? 'Aktiv' : 'Pausiert'}</Badge>
      ),
    },
    {
      key: 'aktion',
      header: '',
      width: '8.5rem',
      align: 'right',
      verticalAlign: 'middle',
      cell: (v) => v.modus === 'direkt' ? (
        <Button variant="outline" size="xs" disabled={!parseFloat(v.betrag)}
          title={parseFloat(v.betrag) ? 'Journal-Eintrag aus dieser Vorlage erstellen' : 'Betrag ist variabel'}
          onClick={(e) => { e.stopPropagation(); handleBuchen(v.id) }}>
          <HugeiconsIcon icon={BookOpen01Icon} size={14} />
          Jetzt buchen
        </Button>
      ) : (
        <Button variant="outline" size="xs" title="Eingangsrechnung erfassen"
          onClick={(e) => { e.stopPropagation(); navigate(`/rechnungen?typ=eingang&vorlage=${v.id}`) }}>
          <HugeiconsIcon icon={Invoice01Icon} size={14} />
          Rechnung erfassen
        </Button>
      ),
    },
  ]

  return (
    <div className="flex min-h-full">
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-5xl font-normal tracking-tight text-foreground">Buchungsvorlagen</h1>
                {faelligCount > 0 && (
                  <Badge size="md" shape="rounded" variant="warning">
                    <HugeiconsIcon icon={Alert02Icon} strokeWidth={1.75} />
                    {faelligCount} Vorlage{faelligCount > 1 ? 'n' : ''} fällig
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">Wiederkehrende Einnahmen und Ausgaben – Daueraufträge, Abos, Mieten</p>
            </div>
            <Button size="lg" onClick={() => { setFormModus('neu'); setSelId(null) }}>
              + Neue Vorlage
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentTabs<StatusFilter>
              value={statusFilter}
              onChange={setStatusFilter}
              aria-label="Status"
              tabs={[
                { value: 'aktiv', label: 'Aktiv', icon: CheckmarkCircle02Icon },
                { value: 'faellig', label: faelligCount ? `Fällig (${faelligCount})` : 'Fällig', icon: Alert02Icon },
                { value: 'inaktiv', label: 'Pausiert', icon: PauseCircleIcon },
                { value: 'alle', label: 'Alle', icon: GridViewIcon },
              ]}
            />
            <SegmentTabs<'alle' | Modus>
              value={modusFilter}
              onChange={setModusFilter}
              aria-label="Modus"
              tabs={[
                { value: 'alle', label: 'Alle Modi', icon: GridViewIcon },
                { value: 'direkt', label: 'Direkt', icon: FlashIcon },
                { value: 'beleg', label: 'Beleg', icon: Invoice01Icon },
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
                placeholder="Bezeichnung, Lieferant, Kunde, Kategorie …"
                aria-label="Buchungsvorlagen durchsuchen"
                className="h-9 pl-9"
              />
            </div>
          </div>
        </div>

        <div className="space-y-4 px-6 pb-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TitleCard heading="Aktive Vorlagen" headingAs="h2" contentClassName="px-4 py-3">
              <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{aktive.length}</p>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">von {vorlagen.length} insgesamt</p>
            </TitleCard>
            <TitleCard heading="Fällig" headingAs="h2" contentClassName="px-4 py-3">
              <p className={cn('text-2xl leading-none font-semibold tracking-tight tabular-nums', faelligCount > 0 && 'text-amber-600 dark:text-amber-400')}>{faelligCount}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">heute oder früher fällig</p>
            </TitleCard>
            <TitleCard heading="Ausgaben pro Monat" headingAs="h2" contentClassName="px-4 py-3">
              <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums">{euro(ausgabenProMonat)}</p>
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">Einnahmen {euro(einnahmenProMonat)} · Ø, ohne variable</p>
            </TitleCard>
          </div>

          <DataTable<Buchungsvorlage>
            data={gefiltert}
            columns={spalten}
            getRowId={(v) => String(v.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            defaultSort={{ key: 'naechstes_datum', direction: 'asc' }}
            onRowClick={(v) => { setSelId(v.id); setFormModus(null) }}
            getRowClassName={(v) => cn(
              selId === v.id && !formModus && 'bg-muted hover:bg-muted',
              !v.aktiv && 'opacity-60',
            )}
            emptyState={
              vorlagen.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-medium text-foreground">Noch keine Buchungsvorlagen angelegt</p>
                  <p className="mt-1 text-xs text-muted-foreground">Lege Vorlagen für Miete, Abos oder Daueraufträge an und buche sie mit einem Klick.</p>
                </div>
              ) : (
                <p className="p-8 text-center text-sm text-muted-foreground">Keine Vorlagen gefunden.</p>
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
                {formModus === 'neu' ? 'Neue Vorlage' : 'Vorlage bearbeiten'}
              </h3>
              <ShadcnButton onClick={() => setFormModus(null)} variant="ghost" size="icon" aria-label="Schließen">
                <XIcon />
              </ShadcnButton>
            </div>
            <div className="p-6 pt-4">
              {(formModus === 'neu' || selVorlage) && (
                <VorlageFormular
                  key={formModus === 'bearbeiten' ? selVorlage?.id : 'neu'}
                  initial={formModus === 'bearbeiten' ? selVorlage : undefined}
                  kategorien={kategorien as { id: number; name: string; kontenart: string }[]}
                  lieferanten={lieferantenAuswahl}
                  konten={kontenAuswahl}
                  kunden={kundenAuswahl}
                  onSave={d => formModus === 'bearbeiten' && selVorlage
                    ? updateMut.mutateAsync({ id: selVorlage.id, data: d })
                    : createMut.mutateAsync(d)}
                  onAbbrechen={() => setFormModus(null)}
                />
              )}
            </div>
          </div>
        </SeitenPanel>
      )}

      {!formModus && selVorlage && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <VorlageDetail
              key={selVorlage.id}
              vorlage={selVorlage}
              onBearbeiten={() => setFormModus('bearbeiten')}
              onLoeschen={() => deleteMut.mutate(selVorlage.id)}
              loeschtGerade={deleteMut.isPending}
              onBuchen={() => handleBuchen(selVorlage.id)}
              onAktivUmschalten={() => aktivMut.mutate({ id: selVorlage.id, aktiv: !selVorlage.aktiv })}
              schaltetGerade={aktivMut.isPending}
              onBelegUpload={f => belegUploadMut.mutate({ id: selVorlage.id, datei: f })}
              onBelegLoeschen={() => belegLoeschenMut.mutate(selVorlage.id)}
              onClose={() => setSelId(null)}
            />
          </div>
        </SeitenPanel>
      )}

      {buchungsHinweis && (
        <BuchungsHinweisDialog text={buchungsHinweis} onClose={() => setBuchungsHinweis(null)} />
      )}

      {/* Buchungs-Bestätigungsdialog (ersetzt window.confirm – funktioniert in Tauri) */}
      {buchungsBestaetigung && (
        <Dialog
          open
          onOpenChange={(open) => { if (!open && !buchenBelegHochladen) buchenAbbrechen() }}
        >
          <DialogContent
            className="sm:max-w-md p-6 block"
            showCloseButton={false}
            aria-describedby={undefined}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <DialogTitle className="mb-2">
              {buchungsBestaetigung.warnung ? 'Vorlage noch nicht fällig' : 'Jetzt buchen?'}
            </DialogTitle>
            {buchungsBestaetigung.warnung ? (
              <Hinweis ton="warnung">
                <span className="font-medium">„{buchungsBestaetigung.bezeichnung}“</span> wurde bereits gebucht und ist erst am{' '}
                <span className="font-medium tabular-nums">{fmt(buchungsBestaetigung.datum)}</span> wieder fällig. Trotzdem jetzt buchen?
              </Hinweis>
            ) : (
              <p className="text-sm text-muted-foreground">
                Erstellt einen Journal-Eintrag für <span className="font-medium text-foreground">„{buchungsBestaetigung.bezeichnung}“</span> und rückt das Datum um ein Intervall vor.
              </p>
            )}
            <BelegDropzone dateien={buchenBelegDateien} onChange={setBuchenBelegDateien} vertrag={buchungsBestaetigung.vertrag} />
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="lg" onClick={buchenAbbrechen} disabled={buchenBelegHochladen}>
                Abbrechen
              </Button>
              <Button size="lg" onClick={() => handleBuchenBestaetigen(buchungsBestaetigung.id)} loading={buchenBelegHochladen}>
                {buchenBelegHochladen ? 'Beleg wird hochgeladen…' : buchungsBestaetigung.warnung ? 'Trotzdem buchen' : 'Jetzt buchen'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
