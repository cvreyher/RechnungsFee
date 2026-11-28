import { useState, useEffect, useRef, type ReactNode } from 'react'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { DateInput } from '../../components/DateInput'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  getAuftraege, getRechnung, getKunden, getUstSaetze, getDokumentenPakete, getUnternehmen,
  auftragErstellen, updateRechnung, deleteRechnung,
  rechnungAusAuftrag, lieferscheinAusAuftrag, proformaAusAuftrag, auftragStatusSetzen,
  getApiBase, openUrl, isTauri, openInPdfWindow, oeffnePaketVorschau, meldeVerlauf,
  type Rechnung, type ArtikelSuche,
  dokumentPdfUrl,
} from '../../api/client'
import { ArtikelAutocomplete } from '../../components/ArtikelAutocomplete'
import { MailDialog } from '../../components/MailDialog'
import { StammdatenCombobox } from '../../components/StammdatenCombobox'
import { LieferadresseAuswahl, RechnungsadresseAuswahl } from '../../components/EmpfaengerAuswahl'
import { KundeErstellenModal } from '../../components/KundeErstellenModal'
import { useRechnungVorschau } from '../../hooks/useRechnungVorschau'
import type { RechnungVorschauRequest } from '../../api/client'
import { sendeUeberThunderbird, ThunderbirdNichtGefundenError, paketAnhaenge } from '../../utils/thunderbirdVersand'
import { ThunderbirdInstallHinweis } from '../../components/ThunderbirdInstallHinweis'
import { PaketMailtoWarnung } from '../../components/PaketMailtoWarnung'
import { AbschlagErstellenKnopf, AbschlagListe } from '../../components/AbschlagAusDokument'
import MarkdownTextfeld from '../../components/MarkdownTextfeld'
import { Button, buttonVariants } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { SelectFeld } from '@/components/SelectFeld'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { SeitenPanel } from '@/components/seiten-panel'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table/components/table'
import { TitleCard } from '@/components/card/components/title-card'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { StatusBadge as NotraStatusBadge } from '@/components/status-badge/components/status-badge'
import type { StatusBadgeAppearance } from '@/components/status-badge/types/status-badge'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSet } from '@/components/ui/field'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
  Alert02Icon, ArrowRight01Icon, Attachment01Icon, Cancel01Icon, Clock01Icon, Delete02Icon,
  FloppyDiskIcon, InformationCircleIcon, Invoice01Icon, Loading03Icon, LockIcon, Mail01Icon,
  MinusSignIcon, PencilEdit02Icon, PlusSignIcon, PrinterIcon, RepeatIcon, Search01Icon,
  Tick02Icon, UserAdd01Icon, ViewIcon,
} from '@hugeicons/core-free-icons'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

function formatDatum(iso: string | null | undefined) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function formatEuro(val: string | number): string {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(Number.isNaN(n) ? 0 : n)
}

function heuteIso() {
  return new Date().toISOString().slice(0, 10)
}

const FORM_EINGABE =
  'h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

const FORM_TEXTFELD =
  'min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-y dark:bg-input/30'

/** Eingabe in einer Tabellenzelle: randlos, erst beim Fokus sichtbar umrandet. */
const FORM_ZELLE =
  'w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

const STATUS_LABEL: Record<string, { label: string; appearance: StatusBadgeAppearance }> = {
  offen:              { label: 'Offen',           appearance: { variant: 'info', icon: Clock01Icon } },
  in_bearbeitung:     { label: 'In Bearbeitung',  appearance: { variant: 'warning', icon: Loading03Icon } },
  laufend:            { label: 'Laufend',         appearance: { variant: 'success', icon: RepeatIcon } },
  rechnung_gestellt:  { label: 'Rechnung',        appearance: { variant: 'merged', icon: Invoice01Icon } },
  abgeschlossen:      { label: 'Abgeschlossen',   appearance: { variant: 'secondary', icon: Tick02Icon, square: true } },
  storniert:          { label: 'Storniert',       appearance: { variant: 'destructive', icon: Cancel01Icon } },
}

/** Einheitlicher Status eines Auftrags (Notra StatusBadge), Entwürfe vorrangig */
function AuftragStatusBadge({ auftrag }: { auftrag: Pick<Rechnung, 'ist_entwurf' | 'auftrag_status'> }) {
  if (auftrag.ist_entwurf)
    return <NotraStatusBadge label="Entwurf" appearance={{ variant: 'warning', icon: PencilEdit02Icon }} />
  const info = STATUS_LABEL[auftrag.auftrag_status ?? 'offen'] ?? STATUS_LABEL.offen
  return <NotraStatusBadge label={info.label} appearance={info.appearance} />
}

function FormAbschnitt({ titel, beschreibung, aktion, children }: { titel: string; beschreibung?: string; aktion?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-medium">{titel}</h4>
          {beschreibung && <p className="text-xs text-muted-foreground">{beschreibung}</p>}
        </div>
        {aktion}
      </div>
      {children}
    </section>
  )
}

function Hinweis({ ton = 'warnung', titel, icon, children }: {
  ton?: 'warnung' | 'fehler' | 'info'
  titel?: ReactNode
  icon?: IconSvgElement
  children: ReactNode
}) {
  return (
    <Alert
      className={cn(
        'text-xs',
        ton === 'warnung' && 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
        ton === 'fehler' && 'border-destructive/30 bg-destructive/10 text-destructive',
        ton === 'info' && 'border-border bg-muted/50 text-foreground',
      )}
    >
      <HugeiconsIcon icon={icon ?? (ton === 'info' ? InformationCircleIcon : Alert02Icon)} size={16} />
      {titel && <AlertTitle className="text-xs font-medium">{titel}</AlertTitle>}
      <AlertDescription className="text-xs text-current/90">{children}</AlertDescription>
    </Alert>
  )
}

// ---------------------------------------------------------------------------
// Positions-Tabelle
// ---------------------------------------------------------------------------

interface Pos {
  beschreibung: string
  menge: string
  einheit: string
  einzelpreis: string
  ust_satz: string
  rabatt_prozent?: string
  artikel_id?: number
  leistungsdatum?: string  // Issue #594
  art_lager_aktiv?: boolean
  art_bestand?: string
  art_minusbestand_erlaubt?: boolean
}

function leerePos(): Pos {
  return { beschreibung: '', menge: '1', einheit: 'Stk.', einzelpreis: '', ust_satz: '19' }
}

type EingabeModus = 'brutto' | 'netto'

function stepFuerEinheit(einheit: string | undefined | null): number {
  const e = (einheit ?? '').trim().toLowerCase()
  return /^(kg|g|mg|t|l|ml|dl|cl|m[²³]|m|cm|mm)$/.test(e) ? 0.001 : 1
}

function adjustMenge(current: string, step: number): string {
  const n = parseFloat(current.replace(',', '.')) || 0
  const r = Math.max(0, Math.round((n + step) * 1000) / 1000)
  return r % 1 === 0 ? String(r) : String(r).replace('.', ',')
}

// "0" ist eine gültige Menge (z. B. optionale Position) - anders als bei einem leeren/ungültigen
// Feld darf das "|| 1" hier nicht greifen, sonst verschwindet die 0 wieder (Issue #414).
function parseMenge(menge: string): number {
  const n = parseFloat(menge.replace(',', '.'))
  return Number.isNaN(n) ? 1 : n
}

// Rein optische Rundung auf 2 Nachkommastellen (z. B. bei Artikel-Übernahme mit 4 Nachkommastellen
// aus Issue #332/#344) - der gespeicherte Wert selbst bleibt exakt, siehe editingPreisIdx unten.
function formatPreis(preis: string): string {
  const n = parseFloat(preis.replace(',', '.'))
  return Number.isNaN(n) ? preis : n.toFixed(2).replace('.', ',')
}

function formatMenge(v: string | number): string {
  const n = parseFloat(String(v).replace(',', '.'))
  if (isNaN(n)) return String(v)
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 }).format(n)
}

function PositionenTabelle({
  positionen, onChange, ustSaetze, onArtikelWahl, eingabeModus, summen, istKleinunternehmer, mitDatum,
}: {
  positionen: Pos[]
  onChange: (p: Pos[]) => void
  ustSaetze: { satz: string }[]
  onArtikelWahl: (i: number, a: ArtikelSuche) => void
  eingabeModus: EingabeModus
  summen: { netto: number; ust: number; brutto: number }
  istKleinunternehmer: boolean
  mitDatum: boolean  // Issue #594: Leistungsdatum je Position
}) {
  function update(i: number, field: keyof Pos, val: string) {
    onChange(positionen.map((p, idx) => idx === i ? { ...p, [field]: val } : p))
  }

  // Während der Bearbeitung den vollen eingegebenen/exakten Wert zeigen, sonst gerundet auf
  // 2 Nachkommastellen (nur die Anzeige - der Wert selbst bleibt für die Berechnung exakt).
  const [editingPreisIdx, setEditingPreisIdx] = useState<number | null>(null)

  return (
    <div className="flex flex-col gap-3">
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            {mitDatum && <TableHead className="w-32 px-3">Datum</TableHead>}
            <TableHead className="px-3">Beschreibung</TableHead>
            <TableHead className="w-24 px-3 text-right">Menge</TableHead>
            <TableHead className="w-20 px-3">Einheit</TableHead>
            <TableHead className="w-24 px-3 text-right" title={eingabeModus === 'netto' ? 'ohne MwSt' : 'mit MwSt'}>
              {eingabeModus === 'netto' ? 'Netto (€)' : 'Brutto (€)'}
            </TableHead>
            <TableHead className="w-16 px-3 text-right">Rabatt %</TableHead>
            <TableHead className="w-24 px-3 text-right">USt</TableHead>
            <TableHead className="w-10 px-2"><span className="sr-only">Aktionen</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {positionen.map((pos, i) => (
            <TableRow key={i}>
              {mitDatum && (
                <TableCell className="h-auto px-2 py-1.5">
                  <input type="date" value={pos.leistungsdatum ?? ''} aria-label="Leistungsdatum"
                    onChange={e => update(i, 'leistungsdatum', e.target.value)} className={FORM_ZELLE} />
                </TableCell>
              )}
              <TableCell className="h-auto px-2 py-1.5">
                <ArtikelAutocomplete
                  value={pos.beschreibung}
                  onChange={v => update(i, 'beschreibung', v)}
                  onArtikelWahl={a => onArtikelWahl(i, a)}
                  placeholder="Beschreibung oder Artikel suchen"
                  inputClassName={cn(FORM_ZELLE, 'py-1.5')}
                />
              </TableCell>
              <TableCell className="h-auto px-1 py-1.5">
                <div className="flex items-center justify-end gap-0.5">
                  <Button type="button" tabIndex={-1} variant="ghost-muted" size="icon-xs" aria-label="Menge verringern" className="shrink-0"
                    onClick={() => update(i, 'menge', adjustMenge(pos.menge, -stepFuerEinheit(pos.einheit)))}>
                    <HugeiconsIcon icon={MinusSignIcon} size={12} />
                  </Button>
                  <input value={pos.menge} onChange={e => update(i, 'menge', e.target.value)} aria-label="Menge"
                    type="text" className={cn(FORM_ZELLE, 'w-10 px-1 text-center')} />
                  <Button type="button" tabIndex={-1} variant="ghost-muted" size="icon-xs" aria-label="Menge erhöhen" className="shrink-0"
                    onClick={() => update(i, 'menge', adjustMenge(pos.menge, +stepFuerEinheit(pos.einheit)))}>
                    <HugeiconsIcon icon={PlusSignIcon} size={12} />
                  </Button>
                </div>
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                <input value={pos.einheit} onChange={e => update(i, 'einheit', e.target.value)} aria-label="Einheit"
                  placeholder="Stk." className={FORM_ZELLE} />
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                <input
                  value={editingPreisIdx === i ? pos.einzelpreis : formatPreis(pos.einzelpreis)}
                  onChange={e => update(i, 'einzelpreis', e.target.value)}
                  onFocus={() => setEditingPreisIdx(i)}
                  onBlur={() => setEditingPreisIdx(null)}
                  aria-label={eingabeModus === 'netto' ? 'Nettopreis' : 'Bruttopreis'}
                  type="text" placeholder="0,00" className={cn(FORM_ZELLE, 'text-right tabular-nums')} />
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                <input value={pos.rabatt_prozent ?? ''} onChange={e => update(i, 'rabatt_prozent', e.target.value)}
                  aria-label="Rabatt in Prozent"
                  type="text" placeholder="0" className={cn(FORM_ZELLE, 'text-right tabular-nums')} />
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                {istKleinunternehmer ? (
                  <div className="px-1 text-right text-xs text-muted-foreground">§19</div>
                ) : (
                  <SelectFeld value={pos.ust_satz} onChange={e => update(i, 'ust_satz', e.target.value)}
                    aria-label="USt-Satz" className="h-7 w-full text-xs">
                    {ustSaetze.map(u => (
                      <option key={u.satz} value={u.satz}>{u.satz} %</option>
                    ))}
                  </SelectFeld>
                )}
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5 text-center">
                {positionen.length > 1 && (
                  <Button type="button" variant="ghost-muted" size="icon-xs" aria-label="Position entfernen" className="hover:text-destructive"
                    onClick={() => onChange(positionen.filter((_, idx) => idx !== i))}>
                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <dl className="ml-auto w-full max-w-xs space-y-1 text-sm">
        {!istKleinunternehmer && (
          <>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground" title="ohne MwSt">
                Netto{eingabeModus === 'brutto' && <span className="text-muted-foreground/70"> (berechnet)</span>}
              </dt>
              <dd className="font-medium text-foreground tabular-nums">{formatEuro(summen.netto)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-xs">
              <dt className="text-muted-foreground">USt</dt>
              <dd className="text-muted-foreground tabular-nums">{formatEuro(summen.ust)}</dd>
            </div>
          </>
        )}
        <div className="flex justify-between gap-4 border-t border-border pt-1">
          <dt className="font-semibold text-foreground" title="mit MwSt">Brutto</dt>
          <dd className="font-semibold text-foreground tabular-nums">{formatEuro(summen.brutto)}</dd>
        </div>
      </dl>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Formular
// ---------------------------------------------------------------------------

function AuftragFormular({
  initial,
  vorKundeId,
  onSpeichern,
  onAbbrechen,
}: {
  initial?: Rechnung
  vorKundeId?: string
  onSpeichern: (id: number) => void
  onAbbrechen: () => void
}) {
  const qc = useQueryClient()
  const [fehler, setFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(false)

  const { data: kunden } = useQuery({ queryKey: ['kunden'], queryFn: getKunden })
  const { data: ustSaetze } = useQuery({ queryKey: ['ust-saetze'], queryFn: getUstSaetze })
  const { data: pakete } = useQuery({ queryKey: ['dokumentenpakete'], queryFn: getDokumentenPakete })
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 5 })

  const [partnerId, setPartnerId] = useState(initial?.kunde_id?.toString() ?? vorKundeId ?? '')
  // Issue #495: Rechnungsadresse (Filiale statt Stammanschrift) und Lieferadresse ('' = keine)
  const [empfaengerId, setEmpfaengerId] = useState(initial?.empfaenger_adresse_id?.toString() ?? '')
  const [lieferadresseId, setLieferadresseId] = useState(initial?.lieferadresse_id?.toString() ?? '')
  const [partnerFreitext, setPartnerFreitext] = useState(initial?.partner_freitext ?? '')
  const [partnerStrasse, setPartnerStrasse] = useState(initial?.partner_strasse ?? '')
  const [partnerHausnummer, setPartnerHausnummer] = useState(initial?.partner_hausnummer ?? '')
  const [partnerPlz, setPartnerPlz] = useState(initial?.partner_plz ?? '')
  const [partnerOrt, setPartnerOrt] = useState(initial?.partner_ort ?? '')
  const [partnerLand, setPartnerLand] = useState(initial?.partner_land ?? '')
  const [showNeuKunde, setShowNeuKunde] = useState(false)
  const [datum, setDatum] = useState(initial?.datum ?? heuteIso())
  const [notizen, setNotizen] = useState(initial?.notizen ?? '')
  const [einleitungstext, setEinleitungstext] = useState(initial?.einleitungstext ?? '')
  const [schlusstext, setSchlusstext] = useState(initial?.schlusstext ?? '')
  const [paketId, setPaketId] = useState(initial?.dokumentenpaket_id?.toString() ?? '')
  const [eingabeModus, setEingabeModus] = useState<EingabeModus>(initial?.eingabemodus ?? 'brutto')
  const [rabattModus, setRabattModus] = useState<'prozent' | 'betrag'>(
    initial?.rabatt_betrag && parseFloat(String(initial.rabatt_betrag)) > 0 ? 'betrag' : 'prozent'
  )
  const [rabatt, setRabatt] = useState<string>(
    initial?.rabatt_betrag && parseFloat(String(initial.rabatt_betrag)) > 0
      ? String(parseFloat(String(initial.rabatt_betrag)))
      : initial?.rabatt_prozent && parseFloat(String(initial.rabatt_prozent)) > 0
        ? String(parseFloat(String(initial.rabatt_prozent)))
        : ''
  )
  const rabattNum = parseFloat(rabatt.replace(',', '.')) || 0

  // Automatisch auf Netto wechseln wenn eine Firma (B2B) gewählt wird - nur bei neuen
  // Aufträgen, nicht beim Bearbeiten (sonst würde das Öffnen zum Editieren still die
  // Berechnungsgrundlage wechseln, siehe Issue #332)
  useEffect(() => {
    if (initial || !partnerId || !kunden) return
    const k = kunden.find(k => String(k.id) === partnerId)
    if (k) setEingabeModus(k.firmenname?.trim() ? 'netto' : 'brutto')
  }, [partnerId, kunden])

  const ausgewaehlterKunde = partnerId ? kunden?.find((k) => String(k.id) === partnerId) : undefined
  const ausgewaehlterKundeGesperrt = !!ausgewaehlterKunde?.mahnung_gesperrt
  const ausgewaehlterKundeWarnung = !ausgewaehlterKundeGesperrt && !!ausgewaehlterKunde?.mahnung_warnung

  const ustSaetzeListe = ustSaetze?.filter(u => u.ist_aktiv) ?? []
  const defaultSatz = unternehmen?.ist_kleinunternehmer
    ? '0'
    : (ustSaetze?.find(u => u.ist_default)?.satz
        ?? ustSaetze?.find(u => parseFloat(u.satz) === 19)?.satz
        ?? '19')

  const [positionen, setPositionen] = useState<Pos[]>(() => {
    if (initial?.positionen?.length) {
      return initial.positionen.map(p => ({
        beschreibung: p.beschreibung,
        menge: String(p.menge),
        einheit: p.einheit,
        einzelpreis: String(p.netto),
        ust_satz: String(p.ust_satz),
        rabatt_prozent: p.rabatt_prozent && parseFloat(p.rabatt_prozent) > 0 ? String(parseFloat(p.rabatt_prozent)) : '',
        leistungsdatum: p.leistungsdatum ?? '',
      }))
    }
    return [leerePos()]
  })

  useEffect(() => {
    if (!ustSaetze?.length || initial) return
    setPositionen(prev => prev.map(p =>
      p.einzelpreis === '' ? { ...p, ust_satz: defaultSatz } : p
    ))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ustSaetze, unternehmen?.ist_kleinunternehmer])

  // Summen kommen ausschließlich vom Backend (Issue #332) - das Formular rechnet nicht selbst
  const vorschauRequest: RechnungVorschauRequest | null = positionen.some(p => p.beschreibung.trim() && p.einzelpreis.trim())
    ? {
        eingabemodus: eingabeModus,
        positionen: positionen
          .filter(p => p.einzelpreis.trim())
          .map(p => ({
            beschreibung: p.beschreibung || '-',
            menge: String(parseMenge(p.menge)),
            einheit: p.einheit || 'Stk.',
            netto: p.einzelpreis.replace(',', '.'),
            ust_satz: unternehmen?.ist_kleinunternehmer ? '0' : String(parseFloat(p.ust_satz) || 0),
            artikel_id: p.artikel_id,
            rabatt_prozent: parseFloat((p.rabatt_prozent ?? '').replace(',', '.')) || undefined,
          })),
        rabatt_prozent: rabattNum > 0 && rabattModus === 'prozent' ? rabattNum : undefined,
        rabatt_betrag: rabattNum > 0 && rabattModus === 'betrag' ? rabattNum : undefined,
      }
    : null
  const { vorschau } = useRechnungVorschau(vorschauRequest)
  const summen = vorschau
    ? { netto: parseFloat(vorschau.netto_gesamt), ust: parseFloat(vorschau.ust_gesamt), brutto: parseFloat(vorschau.brutto_gesamt) }
    : { netto: 0, ust: 0, brutto: 0 }

  function fillPositionFromArtikel(i: number, a: ArtikelSuche) {
    const ust_satz = a.differenzbesteuerung ? '0'
      : (ustSaetze?.find(u => parseFloat(u.satz) === parseFloat(a.steuersatz))?.satz ?? a.steuersatz)
    // Weder vk_netto noch vk_brutto auf 2 Nachkommastellen runden (Issue #332/#344) - je nachdem
    // welcher der beiden Preise beim Artikel die eingegebene Wahrheit war, ist der jeweils andere
    // nur mit 4 Nachkommastellen exakt reproduzierbar (sonst weicht eine Netto-Rechnung von einer
    // Brutto-Rechnung mit demselben Artikel ab).
    const preis = eingabeModus === 'netto' ? a.vk_netto : a.vk_brutto
    setPositionen(prev => prev.map((p, idx) =>
      idx !== i ? p : {
        ...p,
        beschreibung: a.beschreibung ? `${a.bezeichnung}\n${a.beschreibung}` : a.bezeichnung,
        einheit: a.einheit,
        einzelpreis: preis,
        ust_satz,
        artikel_id: a.id,
        art_lager_aktiv: a.lager_aktiv,
        art_bestand: a.bestand_aktuell,
        art_minusbestand_erlaubt: a.minusbestand_erlaubt,
      }
    ))
  }

  /** Speichert das Dokument; true bei Erfolg (der Slider zeigt sonst seinen Fehlerzustand) */
  async function submit(e: React.FormEvent | undefined, istEntwurf: boolean): Promise<boolean> {
    e?.preventDefault()
    if (!partnerId && !partnerFreitext.trim()) { setFehler('Bitte einen Kunden wählen oder einen Namen eingeben.'); return false }
    if (positionen.some(p => !p.beschreibung.trim())) { setFehler('Alle Positionen benötigen eine Beschreibung.'); return false }

    setLaedt(true)
    setFehler(null)
    try {
      const posPayload = positionen.map((p) => {
        const rabatt = parseFloat((p.rabatt_prozent ?? '').replace(',', '.')) || 0
        return {
          beschreibung: p.beschreibung.trim(),
          menge: String(parseMenge(p.menge)),
          einheit: p.einheit || 'Stk.',
          netto: p.einzelpreis.replace(',', '.') || '0',
          ust_satz: unternehmen?.ist_kleinunternehmer ? '0' : String(parseFloat(p.ust_satz) || 0),
          artikel_id: p.artikel_id,
          rabatt_prozent: rabatt > 0 ? rabatt : undefined,
          leistungsdatum: p.leistungsdatum || undefined,
        }
      })

      const payload = {
        typ: 'ausgang' as const,
        datum,
        kunde_id: partnerId ? parseInt(partnerId) : undefined,
        partner_freitext: partnerFreitext || undefined,
        // null statt undefined: „wieder an den Kunden“ muss beim Bearbeiten ankommen
        empfaenger_adresse_id: partnerId && empfaengerId ? parseInt(empfaengerId) : null,
        lieferadresse_id: partnerId && lieferadresseId ? parseInt(lieferadresseId) : null,
        partner_strasse: !partnerId && partnerStrasse ? partnerStrasse : undefined,
        partner_hausnummer: !partnerId && partnerHausnummer ? partnerHausnummer : undefined,
        partner_plz: !partnerId && partnerPlz ? partnerPlz : undefined,
        partner_ort: !partnerId && partnerOrt ? partnerOrt : undefined,
        partner_land: !partnerId && partnerLand && partnerLand !== 'DE' ? partnerLand : undefined,
        notizen: notizen || null,  // Issue #522: null, damit eine entfernte Notiz beim Backend ankommt
        // Issue #368: null statt undefined - nur so kommt ein bewusst geleertes Feld beim
        // Bearbeiten als "explizit geleert" im Backend an (model_fields_set).
        einleitungstext: einleitungstext || null,
        schlusstext: schlusstext || null,
        dokument_typ: 'Auftrag' as const,
        dokumentenpaket_id: paketId ? parseInt(paketId) : null,
        ist_entwurf: istEntwurf,
        eingabemodus: eingabeModus,
        rabatt_prozent: rabattNum > 0 && rabattModus === 'prozent' ? rabattNum : undefined,
        rabatt_betrag: rabattNum > 0 && rabattModus === 'betrag' ? rabattNum : undefined,
        positionen: posPayload,
      }

      let result: Rechnung
      if (initial) {
        result = await updateRechnung(initial.id, payload)
      } else {
        result = await auftragErstellen(payload)
      }
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      toast.success(`Auftrag${result.rechnungsnummer ? ' ' + result.rechnungsnummer : ''} ${istEntwurf ? 'als Entwurf ' : ''}gespeichert`)
      onSpeichern(result.id)
      return true
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Fehler beim Speichern.')
      return false
    } finally {
      setLaedt(false)
    }
  }

  const lagerWarnungen = positionen.filter(p =>
    p.art_lager_aktiv && p.art_minusbestand_erlaubt === false &&
    parseFloat(p.menge || '1') > parseFloat(p.art_bestand || '0')
  )

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-8">
      <div className="flex flex-col gap-6">
        <FormAbschnitt titel="Kunde">
          <Field>
            <FieldLabel>Kunde *</FieldLabel>
            <div className="flex gap-1">
              <div className="flex-1">
                <StammdatenCombobox
                  items={(kunden ?? []).filter(k => k.id != null).map(k => ({
                    id: k.id as number,
                    label: k.firmenname || [k.vorname, k.nachname].filter(Boolean).join(' '),
                  }))}
                  selectedId={partnerId ? parseInt(partnerId) : null}
                  freitext={partnerFreitext}
                  onChange={(id, text) => {
                    setPartnerId(id != null ? String(id) : '')
                    setPartnerFreitext(text)
                    if (id != null) {
                      setPartnerStrasse(''); setPartnerHausnummer('')
                      setPartnerPlz(''); setPartnerOrt(''); setPartnerLand('')
                    }
                  }}
                  placeholder="Kunde suchen oder frei eingeben…"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                onClick={() => setShowNeuKunde(true)}
                title="Neuen Kunden anlegen"
                aria-label="Neuen Kunden anlegen"
                className="shrink-0"
              >
                <HugeiconsIcon icon={UserAdd01Icon} size={16} />
              </Button>
            </div>
          </Field>
          {showNeuKunde && (
            <KundeErstellenModal
              onClose={() => setShowNeuKunde(false)}
              onSave={(neu) => {
                setShowNeuKunde(false)
                setPartnerId(String(neu.id ?? ''))
                setPartnerFreitext(neu.firmenname ?? [neu.vorname, neu.nachname].filter(Boolean).join(' '))
              }}
            />
          )}
          {ausgewaehlterKundeGesperrt && (
            <Hinweis ton="fehler" icon={LockIcon}>
              Dieser Kunde ist wegen ausstehender Mahnungen gesperrt. Neue Dokumente können erst nach Entsperren (Kundenstamm) angelegt werden.
            </Hinweis>
          )}
          {ausgewaehlterKundeWarnung && (
            <Hinweis>
              Dieser Kunde hat ausstehende Mahnungen. Neue Dokumente sind weiterhin möglich, bitte offene Mahnungen prüfen.
            </Hinweis>
          )}

          {/* Einmalkunde-Adresse */}
          {!partnerId && partnerFreitext.trim() && (
            <FieldSet className="gap-3 rounded-2xl border border-dashed border-border p-3">
              <FieldDescription className="text-xs">Adresse des Einmalkunden (optional – erscheint im PDF)</FieldDescription>
              <div className="flex gap-2">
                <Input value={partnerStrasse} onChange={e => setPartnerStrasse(e.target.value)} placeholder="Straße" aria-label="Straße" className="h-9 flex-1" />
                <Input value={partnerHausnummer} onChange={e => setPartnerHausnummer(e.target.value)} placeholder="Nr." aria-label="Hausnummer" className="h-9 w-24" />
              </div>
              <div className="flex gap-2">
                <Input value={partnerPlz} onChange={e => setPartnerPlz(e.target.value)} placeholder="PLZ" aria-label="PLZ" className="h-9 w-28" />
                <Input value={partnerOrt} onChange={e => setPartnerOrt(e.target.value)} placeholder="Ort" aria-label="Ort" className="h-9 flex-1" />
                <Input value={partnerLand} onChange={e => setPartnerLand(e.target.value.toUpperCase().slice(0, 2))} placeholder="DE" maxLength={2} aria-label="Land" className="h-9 w-20 uppercase" />
              </div>
            </FieldSet>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <RechnungsadresseAuswahl
              kundeId={partnerId ? parseInt(partnerId) : null}
              value={empfaengerId}
              onChange={setEmpfaengerId}
              className={FORM_EINGABE}
            />
            <LieferadresseAuswahl
              kundeId={partnerId ? parseInt(partnerId) : null}
              value={lieferadresseId}
              onChange={setLieferadresseId}
              className={FORM_EINGABE}
            />
          </div>
        </FormAbschnitt>

        <FormAbschnitt titel="Auftrag">
          <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel>Auftragsdatum</FieldLabel>
              <DateInput value={datum} onChange={setDatum} className={FORM_EINGABE} />
            </Field>
            <Field>
              <FieldLabel>Dokumentenpaket</FieldLabel>
              <SelectFeld value={paketId} onChange={e => setPaketId(e.target.value)} aria-label="Dokumentenpaket" className="h-9 w-full">
                <option value="">— Kein Paket —</option>
                {pakete?.filter(p => p.aktiv).map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </SelectFeld>
            </Field>
          </FieldGroup>
        </FormAbschnitt>
      </div>

      <Separator />
      <FormAbschnitt
        titel="Positionen *"
        aktion={
          <div className="flex items-center gap-2">
            <Button type="button" variant="link" size="xs" onClick={() => setEingabeModus(eingabeModus === 'netto' ? 'brutto' : 'netto')}
              title={eingabeModus === 'netto' ? 'mit MwSt' : 'ohne MwSt'}>
              {eingabeModus === 'netto' ? 'Brutto eingeben' : 'Netto eingeben'}
            </Button>
            <Button type="button" variant="outline" size="sm"
              onClick={() => setPositionen(prev => [...prev, { ...leerePos(), ust_satz: defaultSatz }])}>
              <HugeiconsIcon icon={PlusSignIcon} size={14} />
              Position hinzufügen
            </Button>
          </div>
        }
      >
        <PositionenTabelle
          positionen={positionen}
          onChange={setPositionen}
          ustSaetze={ustSaetzeListe}
          onArtikelWahl={fillPositionFromArtikel}
          eingabeModus={eingabeModus}
          summen={summen}
          istKleinunternehmer={unternehmen?.ist_kleinunternehmer ?? false}
          mitDatum={!!unternehmen?.pdf_positionsdatum}
        />
        {lagerWarnungen.length > 0 && (
          <Hinweis titel="Bestand möglicherweise nicht ausreichend:">
            <ul className="list-disc space-y-0.5 pl-4">
              {lagerWarnungen.map((p, i) => (
                <li key={i}>{p.beschreibung}: benötigt {p.menge} {p.einheit}, verfügbar {parseFloat(p.art_bestand || '0').toLocaleString('de-DE', { maximumFractionDigits: 3 })} {p.einheit}</li>
              ))}
            </ul>
            <p className="pt-1">Bestand wird erst beim Finalisieren der Rechnung gebucht.</p>
          </Hinweis>
        )}
      </FormAbschnitt>

      <Separator />
      <FormAbschnitt titel="Rabatt">
        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="af-rabatt">
              Rabatt <span className="font-normal text-muted-foreground">(optional, auf Gesamtbetrag)</span>
            </FieldLabel>
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              spacing={0}
              value={rabattModus}
              onValueChange={(v) => { if (v) { setRabattModus(v as 'prozent' | 'betrag'); setRabatt('') } }}
              aria-label="Rabatt in Prozent oder Euro"
            >
              <ToggleGroupItem value="prozent" className="h-6 px-2 text-xs">%</ToggleGroupItem>
              <ToggleGroupItem value="betrag" className="h-6 px-2 text-xs">€</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <Input
            id="af-rabatt"
            type="text"
            inputMode="decimal"
            max={rabattModus === 'prozent' ? 100 : undefined}
            step={rabattModus === 'prozent' ? 0.5 : 0.01}
            value={rabatt}
            onChange={(e) => setRabatt(e.target.value)}
            placeholder={rabattModus === 'prozent' ? 'z. B. 5' : 'z. B. 50,00'}
            className="h-9"
          />
        </Field>
      </FormAbschnitt>

      <Separator />
      <section className="flex flex-col gap-5">
        <h4 className="text-sm font-medium">Texte</h4>
        <Field>
          <FieldLabel>Einleitungstext</FieldLabel>
          <MarkdownTextfeld value={einleitungstext} onChange={setEinleitungstext} vorschau aria-label="Einleitungstext"
            rows={3} className={FORM_TEXTFELD}
            placeholder="Erscheint vor der Positionstabelle. Leer = Standard aus den Einstellungen für Aufträge." />
        </Field>
        <Field>
          <FieldLabel>Schlusstext</FieldLabel>
          <MarkdownTextfeld value={schlusstext} onChange={setSchlusstext} vorschau aria-label="Schlusstext"
            rows={3} className={FORM_TEXTFELD}
            placeholder="Erscheint nach den Positionen/Summen. Leer = Standard aus den Einstellungen für Aufträge." />
        </Field>
        <Field>
          <FieldLabel htmlFor="af-notizen">Notizen</FieldLabel>
          <Textarea id="af-notizen" value={notizen} onChange={e => setNotizen(e.target.value)}
            rows={3} className="resize-none"
            placeholder="Erscheint als Fußtext auf dem PDF" />
        </Field>
      </section>

      <div className="flex flex-col gap-3">
        {fehler && <p className="text-sm text-destructive">{fehler}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" size="lg" onClick={onAbbrechen}>
            Abbrechen
          </Button>
          <Button type="button" size="lg" loading={laedt} onClick={(e) => submit(e, true)}>
            <HugeiconsIcon icon={FloppyDiskIcon} size={16} />
            Entwurf speichern
          </Button>
          <FunSlider

            className="min-w-64 flex-1"

            disabled={laedt}

            label={initial ? 'Zum Speichern schieben' : 'Zum Erstellen schieben'}

            hint="Bis zum Ende schieben oder Enter drücken"

            pendingLabel={initial ? 'Wird gespeichert…' : 'Wird erstellt…'}

            successLabel={initial ? 'Gespeichert' : 'Auftrag erstellt'}

            errorLabel="Nicht gespeichert – bitte Angaben prüfen"

            onConfirm={async () => {

              const ok = await submit(undefined, false)

              if (!ok) throw new Error('Auftrag nicht gespeichert')

            }}

          />
        </div>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel
// ---------------------------------------------------------------------------

function AuftragDetail({
  auftrag,
  onEdit,
  onClose,
  onDelete,
}: {
  auftrag: Rechnung
  onEdit: () => void
  onClose: () => void
  onDelete: () => void
}) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [statusLaedt, setStatusLaedt] = useState(false)
  const [finLaedt, setFinLaedt] = useState(false)
  const [reLaedt, setReLaedt] = useState(false)
  const [lsLaedt, setLsLaedt] = useState(false)
  const [pfLaedt, setPfLaedt] = useState(false)
  const [pdfLaedt, setPdfLaedt] = useState(false)
  const [zeigMailDialog, setZeigMailDialog] = useState(false)
  const [zeigSmtpHinweis, setZeigSmtpHinweis] = useState(false)
  const [zeigThunderbirdHinweis, setZeigThunderbirdHinweis] = useState(false)
  const [thunderbirdFehlerDetails, setThunderbirdFehlerDetails] = useState<{ programm: string; fehler: string }[]>([])
  const [thunderbirdLaeuft, setThunderbirdLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 5 })

  async function handleFinalisieren() {
    setFinLaedt(true)
    try {
      const fin = await updateRechnung(auftrag.id, { ist_entwurf: false })
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      toast.success(`Auftrag${fin.rechnungsnummer ? ' ' + fin.rechnungsnummer : ''} finalisiert`)
    } catch (e: any) { setFehler(e?.message) }
    finally { setFinLaedt(false) }
  }

  // Direkte PDF-URL statt Blob-Umweg: ein separates natives Tauri-Fenster lädt echte URLs
  // eigenständig, kann aber eine im Hauptfenster erzeugte blob:-URL nicht auflösen - zeigte
  // unter WebKitGTK/Linux ein leeres Fenster (analog zu Issue #371, dort für Rechnungen bereits
  // gefixt). Issue #415.
  async function handlePdf() {
    setPdfLaedt(true)
    try {
      const base = await getApiBase()
      const url = dokumentPdfUrl(base, auftrag)
      // Issue #596: Ausgabe im Dokumentverlauf festhalten
      if (!auftrag.ist_entwurf) void meldeVerlauf(auftrag.id, { art: 'pdf', kanal: 'druck', kopie: auftrag.ausgegeben })
      if (isTauri()) {
        openInPdfWindow(url, `Auftrag ${auftrag.rechnungsnummer ?? ''}`)
      } else {
        window.open(url, '_blank')
      }
    } finally { setPdfLaedt(false) }
  }

  async function handleDrucken() {
    setPdfLaedt(true)
    try {
      const base = await getApiBase()
      const url = dokumentPdfUrl(base, auftrag)
      if (!auftrag.ist_entwurf) void meldeVerlauf(auftrag.id, { art: 'gedruckt', kanal: 'druck', kopie: auftrag.ausgegeben })
      if (isTauri()) {
        openInPdfWindow(url, 'Auftrag drucken')
      } else {
        const win = window.open(url, '_blank')
        if (win) win.addEventListener('load', () => win.print())
      }
    } finally { setPdfLaedt(false) }
  }

  function mailBetreffUndText(mitAnhangHinweis: boolean): { betreff: string; text: string } {
    const datumDe = auftrag.datum.split('-').reverse().join('.')
    const kundeName = auftrag.kunde_name ?? auftrag.partner_freitext ?? ''
    const firmenname = unternehmen?.firmenname ?? [unternehmen?.vorname, unternehmen?.nachname].filter(Boolean).join(' ') ?? 'RechnungsFee'
    const brutto = (parseFloat(auftrag.brutto_gesamt as any) || 0).toFixed(2).replace('.', ',')
    return {
      betreff: `Auftragsbestätigung ${auftrag.rechnungsnummer ?? ''} – ${firmenname}`,
      text: `Guten Tag ${kundeName},\n\nvielen Dank für Ihren Auftrag. Anbei finden Sie die Auftragsbestätigung ${auftrag.rechnungsnummer ?? ''} vom ${datumDe}.\n\nAuftragswert: ${brutto} €\n\n${mitAnhangHinweis ? 'Bitte fügen Sie die heruntergeladene PDF-Datei als Anhang hinzu.\n\n' : ''}Mit freundlichen Grüßen\n${firmenname}${unternehmen?.mail_signatur ? '\n\n' + unternehmen.mail_signatur : ''}`,
    }
  }

  async function handleMail() {
    if (unternehmen?.thunderbird_aktiv) {
      setThunderbirdLaeuft(true)
      setZeigThunderbirdHinweis(false)
      try {
        const base = await getApiBase()
        const { betreff, text } = mailBetreffUndText(false)
        await sendeUeberThunderbird({
          an: auftrag.kunde_email ?? '', betreff, text,
          anhaenge: [
            { url: `${base}/rechnungen/${auftrag.id}/pdf?download=1`, dateiname: `Auftrag_${auftrag.rechnungsnummer ?? auftrag.id}.pdf` },
            ...(await paketAnhaenge(auftrag.dokumentenpaket_id)),
          ],
        })
        await meldeVerlauf(auftrag.id, {
          art: 'mail_uebergeben', kanal: 'thunderbird', kopie: auftrag.ausgegeben, empfaenger: auftrag.kunde_email ?? undefined, betreff,
        })
        toast.success('E-Mail an Thunderbird übergeben')
      } catch (e) {
        if (e instanceof ThunderbirdNichtGefundenError) {
          setThunderbirdFehlerDetails(e.details)
          setZeigThunderbirdHinweis(true)
        } else {
          setFehler(e instanceof Error ? e.message : 'Unbekannter Fehler beim Thunderbird-Versand')
        }
      } finally {
        setThunderbirdLaeuft(false)
      }
      return
    }
    if (unternehmen?.smtp_aktiv) { setZeigMailDialog(true); return }
    setPdfLaedt(true)
    try {
      const base = await getApiBase()
      await openUrl(`${base}/rechnungen/${auftrag.id}/pdf?download=1`)
    } finally { setPdfLaedt(false) }

    const { betreff, text } = mailBetreffUndText(true)
    const subject = encodeURIComponent(betreff)
    const body = encodeURIComponent(text)
    const mailtoUrl = `mailto:?subject=${subject}&body=${body}`
    if (isTauri()) {
      await openUrl(mailtoUrl)
    } else {
      window.location.href = mailtoUrl
    }
    await meldeVerlauf(auftrag.id, {
      art: 'mail_uebergeben', kanal: 'mailprogramm', kopie: auftrag.ausgegeben, empfaenger: undefined, betreff,
    })
    setZeigSmtpHinweis(true)
    // Issue #477: fehlt ein Paket, bleibt der Hinweis stehen bis er weggeklickt wird
    if (!auftrag.dokumentenpaket_id) setTimeout(() => setZeigSmtpHinweis(false), 6000)
  }

  async function handleStatusChange(s: string) {
    setStatusLaedt(true)
    try {
      await auftragStatusSetzen(auftrag.id, s)
      qc.invalidateQueries({ queryKey: ['auftraege'] })
    } catch (e: any) { setFehler(e?.message) }
    finally { setStatusLaedt(false) }
  }

  async function handleRechnungErstellen() {
    setReLaedt(true)
    try {
      const re = await rechnungAusAuftrag(auftrag.id)
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      toast.success(`Rechnung${re.rechnungsnummer ? ' ' + re.rechnungsnummer : ''} aus Auftrag erstellt`)
      navigate(`/rechnungen?id=${re.id}`)
    } catch (e: any) { setFehler(e?.message) }
    finally { setReLaedt(false) }
  }

  async function handleLieferscheinErstellen() {
    setLsLaedt(true)
    try {
      const ls = await lieferscheinAusAuftrag(auftrag.id)
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      toast.success(`Lieferschein${ls.rechnungsnummer ? ' ' + ls.rechnungsnummer : ''} aus Auftrag erstellt`)
      navigate(`/lieferscheine?id=${ls.id}`)
    } catch (e: any) { setFehler(e?.message) }
    finally { setLsLaedt(false) }
  }

  async function handleProformaErstellen() {
    setPfLaedt(true)
    try {
      const pf = await proformaAusAuftrag(auftrag.id)
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      toast.success(`Proforma${pf.rechnungsnummer ? ' ' + pf.rechnungsnummer : ''} aus Auftrag erstellt`)
      navigate(`/proformas?id=${pf.id}`)
    } catch (e: any) { setFehler(e?.message) }
    finally { setPfLaedt(false) }
  }

  const brutto = parseFloat(auftrag.brutto_gesamt as any) || 0
  const hatBezug = !!(auftrag.rechnung_zu_auftrag_id || auftrag.lieferschein_zu_auftrag_id || auftrag.proforma_zu_auftrag_id)
  const st = auftrag.auftrag_status
  const bearbeitenGesperrt = hatBezug || st === 'in_bearbeitung' || st === 'laufend' || st === 'rechnung_gestellt' || st === 'abgeschlossen' || st === 'storniert'
  // Folgedokumente: gesperrt für Entwürfe und nicht mehr offene Aufträge
  const folgeGesperrt = !!auftrag.ist_entwurf || st === 'storniert' || st === 'in_bearbeitung' || st === 'rechnung_gestellt' || st === 'abgeschlossen'
  const folgeGesperrtTitel = st === 'in_bearbeitung' || st === 'rechnung_gestellt' || st === 'abgeschlossen' ? 'Auftrag ist bereits in Bearbeitung' : undefined
  const loeschenGesperrt = hatBezug || (auftrag.abschlaege?.length ?? 0) > 0
  const icon = (i: IconSvgElement) => <HugeiconsIcon icon={i} size={16} />

  return (
    <div className="flex h-full flex-col">
      {/* Kopf */}
      <div className="flex shrink-0 flex-col px-5 pt-3 pb-4">
        <div className="flex justify-end">
          <ShadcnButton onClick={onClose} variant="ghost" size="icon" aria-label="Schließen" className="-mr-2">
            <XIcon />
          </ShadcnButton>
        </div>
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-2xl font-normal tracking-tight text-foreground">
            {auftrag.rechnungsnummer ?? '(keine Nummer)'}
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={onEdit}
            disabled={bearbeitenGesperrt}
            title={hatBezug ? 'Bereits ein Folgedokument vorhanden' : st !== 'offen' ? 'Nur offene Aufträge können bearbeitet werden' : undefined}
            className="shrink-0"
          >
            Bearbeiten
          </Button>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Auftrag · {formatDatum(auftrag.datum)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <AuftragStatusBadge auftrag={auftrag} />
          {auftrag.angebot_zu_auftrag_nr && (
            <Badge shape="rounded" variant="outline">aus {auftrag.angebot_zu_auftrag_nr}</Badge>
          )}
        </div>
      </div>

      {/* Inhalt */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-5">

        {zeigThunderbirdHinweis && (
          <ThunderbirdInstallHinweis onClose={() => setZeigThunderbirdHinweis(false)} details={thunderbirdFehlerDetails} />
        )}

        {zeigSmtpHinweis && (
          <div className="fixed right-6 bottom-6 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg">
            <HugeiconsIcon icon={InformationCircleIcon} size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {auftrag.dokumentenpaket_id ? 'Dokumentenpaket nicht angehängt' : 'Tipp: SMTP einrichten'}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {auftrag.dokumentenpaket_id
                  ? 'Über dein Standard-Mailprogramm lassen sich keine Anhänge übergeben. Mit SMTP oder Thunderbird gehen PDF und Dokumentenpaket automatisch mit.'
                  : 'Mit SMTP-Versand werden PDF und Dokumentenpakete automatisch als Anhang beigefügt.'}
              </p>
              <Button variant="link" size="xs" onClick={() => { setZeigSmtpHinweis(false); navigate('/unternehmen?tab=email') }}
                className="mt-2 h-auto p-0 underline">
                Jetzt einrichten →
              </Button>
            </div>
            <Button variant="ghost-muted" size="icon-xs" onClick={() => setZeigSmtpHinweis(false)} aria-label="Hinweis schließen">
              <XIcon />
            </Button>
          </div>
        )}

        {zeigMailDialog && (
          <MailDialog
            dokument={auftrag}
            dokumentTyp="Auftrag"
            unternehmen={unternehmen}
            onClose={() => setZeigMailDialog(false)}
          />
        )}

        {fehler && (
          <div className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
            <span>{fehler}</span>
            <Button onClick={() => setFehler(null)} variant="ghost-muted" size="icon-xs" aria-label="Fehlermeldung schließen">×</Button>
          </div>
        )}

        {/* Issue #477: per mailto kann kein Paket mitgehen - vorher sichtbar machen statt still weglassen */}
        {!!auftrag.dokumentenpaket_id && !unternehmen?.smtp_aktiv && !unternehmen?.thunderbird_aktiv && !auftrag.ist_entwurf && (
          <PaketMailtoWarnung onEinrichten={() => navigate('/unternehmen?tab=email')} />
        )}

        {/* Entwurf-Hinweis */}
        {auftrag.ist_entwurf && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
            <span className="flex items-center gap-2">
              <HugeiconsIcon icon={PencilEdit02Icon} size={16} className="shrink-0" />
              <span className="font-medium">Entwurf</span>
              <span className="text-xs text-muted-foreground">– noch nicht versendbar</span>
            </span>
            <Button size="sm" onClick={handleFinalisieren} loading={finLaedt} className="shrink-0">
              Finalisieren
            </Button>
          </div>
        )}

        {/* Aktionsleiste */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleDrucken} disabled={pdfLaedt || !!auftrag.ist_entwurf}>
            {icon(PrinterIcon)} Drucken
          </Button>
          <Button variant="outline" onClick={handlePdf} disabled={pdfLaedt || !!auftrag.ist_entwurf}>
            {icon(ViewIcon)} {pdfLaedt ? 'Lädt…' : 'PDF öffnen'}
          </Button>
          <Button variant="outline" onClick={handleMail} disabled={pdfLaedt || thunderbirdLaeuft || !!auftrag.ist_entwurf}>
            {icon(Mail01Icon)} {thunderbirdLaeuft ? 'Thunderbird…' : 'Mail senden'}
          </Button>

          {/* → Rechnung */}
          {!auftrag.rechnung_zu_auftrag_id ? (
            <Button
              onClick={handleRechnungErstellen}
              loading={reLaedt}
              disabled={reLaedt || folgeGesperrt}
              title={folgeGesperrtTitel}
            >
              {icon(ArrowRight01Icon)} Rechnung
            </Button>
          ) : (
            <Button variant="outline" className="font-mono" onClick={() => navigate(`/rechnungen?id=${auftrag.rechnung_zu_auftrag_id}`)}>
              {icon(ArrowRight01Icon)} {auftrag.rechnung_zu_auftrag_nr ?? `RE #${auftrag.rechnung_zu_auftrag_id}`}
            </Button>
          )}

          {/* → Abschlagsrechnung (Issue #597) */}
          {unternehmen?.abschlagsrechnungen_aktiv && !auftrag.rechnung_zu_auftrag_id && (
            <AbschlagErstellenKnopf
              dokument={auftrag}
              className={buttonVariants({ variant: 'outline' })}
              gesperrt={!!auftrag.ist_entwurf || st === 'storniert' || st === 'abgeschlossen'}
              gesperrtTitel={auftrag.ist_entwurf ? 'Erst finalisieren' : 'Auftrag ist abgeschlossen oder storniert'}
            />
          )}

          {/* → Lieferschein */}
          {unternehmen?.lieferschein_aktiv && (
            !auftrag.lieferschein_zu_auftrag_id ? (
              <Button
                variant="outline"
                onClick={handleLieferscheinErstellen}
                loading={lsLaedt}
                disabled={lsLaedt || folgeGesperrt}
                title={folgeGesperrtTitel}
              >
                {icon(ArrowRight01Icon)} Lieferschein
              </Button>
            ) : (
              <Button variant="outline" className="font-mono" onClick={() => navigate(`/lieferscheine?id=${auftrag.lieferschein_zu_auftrag_id}`)}>
                {icon(ArrowRight01Icon)} {auftrag.lieferschein_zu_auftrag_nr ?? `LS #${auftrag.lieferschein_zu_auftrag_id}`}
              </Button>
            )
          )}

          {/* → Proforma */}
          {unternehmen?.proforma_aktiv && (
            !auftrag.proforma_zu_auftrag_id ? (
              <Button
                variant="outline"
                onClick={handleProformaErstellen}
                loading={pfLaedt}
                disabled={pfLaedt || folgeGesperrt}
                title={folgeGesperrtTitel}
              >
                {icon(ArrowRight01Icon)} Proforma
              </Button>
            ) : (
              <Button variant="outline" className="font-mono" onClick={() => navigate(`/proformas?id=${auftrag.proforma_zu_auftrag_id}`)}>
                {icon(ArrowRight01Icon)} {auftrag.proforma_zu_auftrag_nr ?? `PRF #${auftrag.proforma_zu_auftrag_id}`}
              </Button>
            )
          )}

          {/* → Wiederkehrende Vorlage */}
          {unternehmen?.wiederkehrend_aktiv && st !== 'storniert' && st !== 'abgeschlossen' && (
            <Button variant="outline"
              onClick={() => navigate('/wiederkehrend', { state: { auftrag } })}
              title="Wiederkehrende Vorlage für diesen Auftrag erstellen"
            >
              {icon(RepeatIcon)} Wiederkehrend
            </Button>
          )}

          {!!auftrag.dokumentenpaket_id && (
            <Button variant="outline" onClick={() => oeffnePaketVorschau(auftrag.dokumentenpaket_id!)}
              title="Alle Dokumente des Pakets als ein PDF ansehen und drucken">
              {icon(Attachment01Icon)} Paket ansehen
            </Button>
          )}
        </div>

        {/* Rückverlinkung zum Angebot */}
        {auftrag.angebot_zu_auftrag_id && (
          <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
            <span className="text-muted-foreground">Erstellt aus Angebot </span>
            <Button variant="link" size="xs" className="h-auto p-0 font-medium"
              onClick={() => navigate(`/angebote?id=${auftrag.angebot_zu_auftrag_id}`)}>
              {auftrag.angebot_zu_auftrag_nr ?? `#${auftrag.angebot_zu_auftrag_id}`}
            </Button>
          </div>
        )}

        <AbschlagListe dokument={auftrag} />

        {/* Status */}
        <InstrumentModule variant="table-compact" eyebrow="Status" bodyClassName="text-sm">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Auftragsstatus">
            {Object.entries(STATUS_LABEL).map(([s, info]) => (
              <Button
                key={s}
                type="button"
                role="radio"
                aria-checked={st === s}
                size="sm"
                variant={st === s ? 'default' : 'outline'}
                disabled={statusLaedt}
                onClick={() => handleStatusChange(s)}
              >
                {info.label}
              </Button>
            ))}
          </div>
        </InstrumentModule>

        {/* Stammdaten */}
        <InstrumentModule variant="table-compact" eyebrow="Details" bodyClassName="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Kunde</span>
            <span className="text-right font-medium text-foreground">{auftrag.kunde_name ?? auftrag.partner_freitext ?? '—'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Datum</span>
            <span className="text-foreground tabular-nums">{formatDatum(auftrag.datum)}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground" title="mit MwSt">Brutto</span>
            <span className="font-semibold text-foreground tabular-nums">{formatEuro(brutto)}</span>
          </div>
          {auftrag.einleitungstext && (
            <div className="border-t border-border pt-2 text-xs whitespace-pre-wrap text-muted-foreground">
              {auftrag.einleitungstext}
            </div>
          )}
          {auftrag.schlusstext && (
            <div className="border-t border-border pt-2 text-xs whitespace-pre-wrap text-muted-foreground">
              {auftrag.schlusstext}
            </div>
          )}
          {auftrag.notizen && (
            <div className="border-t border-border pt-2 text-xs whitespace-pre-wrap text-muted-foreground">
              {auftrag.notizen}
            </div>
          )}
        </InstrumentModule>

        {/* Positionen */}
        {auftrag.positionen?.length > 0 && (
          <InstrumentModule
            variant="table-compact"
            eyebrow="Positionen"
            readout={`${auftrag.positionen.length} Position${auftrag.positionen.length !== 1 ? 'en' : ''}`}
            bodyClassName="overflow-hidden p-0"
          >
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-muted-foreground">Beschreibung</th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">Menge</th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">Einzelpreis</th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground">USt</th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground" title="ohne MwSt">Netto</th>
                  <th className="px-3 py-2 text-right font-medium text-muted-foreground" title="mit MwSt">Brutto</th>
                </tr>
              </thead>
              <tbody>
                {auftrag.positionen.map((pos, i) => {
                  const posRabatt = parseFloat(pos.rabatt_prozent ?? '0') || 0
                  // pos.netto ist der eingegebene Einzelpreis, pos.brutto/pos.ust_betrag sind
                  // bereits fertige Positionssummen (inkl. Menge, nach Positionsrabatt) - die
                  // Netto-Spalte hier muss daraus abgeleitet werden, sonst steht bei Menge 0
                  // ein Einzelpreis > 0 neben einer Gesamtsumme von 0 ohne erklärende Menge-
                  // Spalte (Issue #414, Folgefund).
                  const bruttoPos = parseFloat(pos.brutto as any) || 0
                  const ustPos = parseFloat(pos.ust_betrag as any) || 0
                  const nettoPos = bruttoPos - ustPos
                  return (
                    <tr key={i} className="border-t border-border">
                      <td className="px-3 py-2 whitespace-pre-wrap text-foreground">
                        {pos.beschreibung}
                        {posRabatt > 0 && (
                          <span className="ml-1 text-xs text-muted-foreground">(− {posRabatt} %)</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                        {formatMenge(pos.menge)}{pos.einheit ? ` ${pos.einheit}` : ''}
                      </td>
                      <td className="px-3 py-2 text-right text-foreground tabular-nums">
                        {formatEuro(parseFloat(pos.netto as any) || 0)}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">
                        {pos.differenzbesteuerung ? '§25a' : `${pos.ust_satz}%`}
                      </td>
                      <td className="px-3 py-2 text-right text-foreground tabular-nums">
                        {formatEuro(nettoPos)}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-foreground tabular-nums">
                        {formatEuro(bruttoPos)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t border-border">
                {(() => {
                  const reRabattProz = parseFloat(String(auftrag.rabatt_prozent ?? '0')) || 0
                  const reRabattBetrag = auftrag.rabatt_betrag ? parseFloat(String(auftrag.rabatt_betrag)) : null
                  const hatRabatt = reRabattBetrag != null ? reRabattBetrag > 0 : reRabattProz > 0
                  if (!hatRabatt) return null
                  const zwischensumme = auftrag.positionen.reduce((s, p) => s + (parseFloat(p.brutto as any) || 0), 0)
                  const rabattLbl = reRabattBetrag != null ? 'Abzug' : `Rabatt ${reRabattProz} %`
                  const rabattBetrag = reRabattBetrag != null ? reRabattBetrag : zwischensumme * reRabattProz / 100
                  return (
                    <>
                      <tr className="border-t border-border">
                        <td colSpan={5} className="px-3 py-2 text-right text-xs text-muted-foreground">Zwischensumme</td>
                        <td className="px-3 py-2 text-right text-foreground tabular-nums">{formatEuro(zwischensumme)}</td>
                      </tr>
                      <tr>
                        <td colSpan={5} className="px-3 py-2 text-right text-xs text-muted-foreground">{rabattLbl}</td>
                        <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular-nums">− {formatEuro(rabattBetrag)}</td>
                      </tr>
                    </>
                  )
                })()}
                <tr className="border-t border-border">
                  <td colSpan={5} className="px-3 py-2 text-right font-medium text-muted-foreground">Gesamt</td>
                  <td className="px-3 py-2 text-right font-bold text-foreground tabular-nums">
                    {formatEuro(brutto)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </InstrumentModule>
        )}
      </div>

      {/* Fuß */}
      <div className="shrink-0 border-t border-border px-5 py-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          disabled={loeschenGesperrt}
          title={loeschenGesperrt ? 'Kann nicht gelöscht werden – es wurden bereits Dokumente erstellt' : undefined}
          className="text-destructive"
        >
          <HugeiconsIcon icon={Delete02Icon} size={16} />
          Löschen
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Haupt-Seite
// ---------------------------------------------------------------------------

type Sortierung = { key: string; direction: 'asc' | 'desc' }

function sortWert(a: Rechnung, key: string): string | number {
  switch (key) {
    case 'datum': return a.datum ?? ''
    case 'nummer': return (a.rechnungsnummer ?? '').toLowerCase()
    case 'kunde': return (a.kunde_name ?? a.partner_freitext ?? '').toLowerCase()
    case 'brutto': return parseFloat(a.brutto_gesamt as any) || 0
    default: return ''
  }
}

export function AuftraegePage() {
  const mxAuto = useMxAuto()
  const detailBreite = useDetailBreite('auftraege', 512, 'w-[32rem]')
  // Formular-Panel: ohne manuelle Breite doppelt so breit wie die Liste
  const formularBreite = useDetailBreite('auftraege-formular', 720, 'flex-[2]')
  const [searchParams, setSearchParams] = useSearchParams()
  const qc = useQueryClient()

  const { data: auftraege, isLoading } = useQuery({ queryKey: ['auftraege'], queryFn: getAuftraege })
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 5 })

  const [selId, setSelId] = useState<number | null>(null)
  const [pendingAuftrag, setPendingAuftrag] = useState<Rechnung | null>(null)
  const [zeigFormular, setZeigFormular] = useState(false)
  const [editAuftrag, setEditAuftrag] = useState<Rechnung | undefined>()
  const [vorKundeId, setVorKundeId] = useState<string | undefined>()
  const [suche, setSuche] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortierung, setSortierung] = useState<Sortierung | null>(null)

  const selAuftrag =
    (pendingAuftrag?.id === selId ? pendingAuftrag : null) ??
    auftraege?.find(a => a.id === selId) ??
    null

  const auftraegeGefiltert = (auftraege ?? []).filter(a => {
    if (statusFilter) {
      if (statusFilter === 'entwurf' && !a.ist_entwurf) return false
      if (statusFilter !== 'entwurf' && (a.ist_entwurf || a.auftrag_status !== statusFilter)) return false
    }
    if (suche) {
      const q = suche.toLowerCase()
      return (
        (a.rechnungsnummer ?? '').toLowerCase().includes(q) ||
        (a.kunde_name ?? a.partner_freitext ?? '').toLowerCase().includes(q)
      )
    }
    return true
  })

  // Sortierung hier statt in der Tabelle, damit die Pfeiltasten-Navigation dieselbe Reihenfolge nutzt
  const auftraegeListe = sortierung
    ? [...auftraegeGefiltert].sort((a, b) => {
        const va = sortWert(a, sortierung.key)
        const vb = sortWert(b, sortierung.key)
        const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb))
        return sortierung.direction === 'asc' ? cmp : -cmp
      })
    : auftraegeGefiltert

  const listContainerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (zeigFormular) return
      if (!auftraegeListe.length) return
      e.preventDefault()
      const idx = selId != null ? auftraegeListe.findIndex(a => a.id === selId) : -1
      const nextIdx = e.key === 'ArrowDown' ? Math.min(idx + 1, auftraegeListe.length - 1) : Math.max(idx - 1, 0)
      const next = auftraegeListe[nextIdx]
      if (!next) return
      setSelId(next.id)
      listContainerRef.current?.focus({ preventScroll: true })
      requestAnimationFrame(() => {
        listContainerRef.current?.querySelector(`[data-auftrag-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [auftraegeListe, selId, zeigFormular])

  // ?id=X / ?neue_aus_kunde=X beim ersten Mount
  useEffect(() => {
    const neuAusKunde = searchParams.get('neue_aus_kunde')
    if (neuAusKunde) {
      setVorKundeId(neuAusKunde)
      setEditAuftrag(undefined)
      setZeigFormular(true)
      setSelId(null)
      setSearchParams({}, { replace: true })
      return
    }
    const openId = searchParams.get('id')
    if (openId) {
      const id = parseInt(openId, 10)
      if (!isNaN(id)) {
        getRechnung(id)
          .then((r) => {
            setSelId(r.id)
            setPendingAuftrag(r)
            setSuche(r.rechnungsnummer ?? '')
            qc.invalidateQueries({ queryKey: ['auftraege'] })
            setSearchParams({}, { replace: true })
          })
          .catch(() => setSearchParams({}, { replace: true }))
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const deleteMut = useMutation({
    mutationFn: (id: number) => deleteRechnung(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      setSelId(null)
      toast.success('Auftrag gelöscht')
    },
    onError: (e: any) => toast.error('Auftrag konnte nicht gelöscht werden', { description: e?.message }),
  })

  function handleNeu() {
    setEditAuftrag(undefined)
    setZeigFormular(true)
    setSelId(null)
  }

  function handleEdit(a: Rechnung) {
    setEditAuftrag(a)
    setZeigFormular(true)
  }

  function handleSpeichern(id: number) {
    setZeigFormular(false)
    setEditAuftrag(undefined)
    setSelId(id)
  }

  function handleDelete(id: number) {
    if (!confirm('Auftrag löschen?')) return
    deleteMut.mutate(id)
  }

  function formularSchliessen() {
    setZeigFormular(false)
    setEditAuftrag(undefined)
  }

  const spalten: TableColumn<Rechnung>[] = [
    {
      key: 'datum',
      header: 'Datum',
      width: '7rem',
      sortable: true,
      verticalAlign: 'middle',
      // data-auftrag-id: Ziel für das Scrollen bei Pfeiltasten-Navigation
      cell: (a) => <span data-auftrag-id={a.id} className="text-muted-foreground tabular-nums">{formatDatum(a.datum)}</span>,
    },
    {
      key: 'nummer',
      header: 'Nummer',
      width: '1.4fr',
      sortable: true,
      verticalAlign: 'middle',
      cell: (a) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs text-muted-foreground">{a.rechnungsnummer ?? (a.ist_entwurf ? 'Entwurf' : '—')}</span>
          {a.angebot_zu_auftrag_nr && (
            <Badge size="sm" shape="rounded" variant="outline">aus {a.angebot_zu_auftrag_nr}</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'kunde',
      header: 'Kunde',
      width: '1.2fr',
      sortable: true,
      verticalAlign: 'middle',
      cell: (a) => <span className="text-foreground">{a.kunde_name ?? a.partner_freitext ?? '—'}</span>,
    },
    {
      key: 'brutto',
      header: 'Brutto',
      hint: 'mit MwSt',
      width: '8rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      cell: (a) => <span className="font-medium text-foreground tabular-nums">{formatEuro(a.brutto_gesamt as any)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      width: '9.5rem',
      verticalAlign: 'middle',
      cell: (a) => <AuftragStatusBadge auftrag={a} />,
    },
  ]

  if (!unternehmen?.auftraege_aktiv) {
    return (
      <div className="p-8 max-w-lg mx-auto text-center space-y-4">
        <p className="text-4xl">📋</p>
        <h1 className="text-5xl font-normal tracking-tight text-foreground">Aufträge nicht aktiviert</h1>
        <p className="text-foreground text-sm">
          Aktiviere Aufträge unter <strong>Einstellungen → Unternehmensdaten → Rechnungen</strong>.
        </p>
      </div>
    )
  }

  const kennzahlen = auftraege && auftraege.length > 0
    ? [
        { label: 'Aufträge', wert: auftraege.length },
        { label: 'Offen', wert: auftraege.filter(a => !a.ist_entwurf && a.auftrag_status === 'offen').length, farbe: 'text-blue-600 dark:text-blue-400' },
        { label: 'In Bearb. / Laufend', wert: auftraege.filter(a => !a.ist_entwurf && (a.auftrag_status === 'in_bearbeitung' || a.auftrag_status === 'laufend')).length, farbe: 'text-amber-600 dark:text-amber-400' },
        { label: 'Rechnung', wert: auftraege.filter(a => !a.ist_entwurf && a.auftrag_status === 'rechnung_gestellt').length, farbe: 'text-violet-600 dark:text-violet-400' },
      ]
    : []

  return (
    <div className="flex h-full">
      {/* Linke Spalte – Inhalt wie auf dem Dashboard begrenzt und ausgerichtet */}
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-5xl font-normal tracking-tight text-foreground">Aufträge</h2>
            <div className="flex gap-2">
              <Button size="lg" onClick={handleNeu}>
                + Neuer Auftrag
              </Button>
            </div>
          </div>

          {/* Suche + Status */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                data-search-input
                value={suche}
                onChange={e => setSuche(e.target.value)}
                placeholder="Nummer oder Kunde suchen…"
                aria-label="Aufträge durchsuchen"
                className="h-9 pl-9"
              />
            </div>
            <SelectFeld
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label="Status"
              className="min-w-44"
            >
              <option value="">Alle Status</option>
              <option value="offen">Offen</option>
              <option value="in_bearbeitung">In Bearbeitung</option>
              <option value="laufend">Laufend</option>
              <option value="rechnung_gestellt">Rechnung</option>
              <option value="abgeschlossen">Abgeschlossen</option>
              <option value="storniert">Storniert</option>
              <option value="entwurf">Entwurf</option>
            </SelectFeld>
          </div>
        </div>

        {/* Kennzahlen */}
        {kennzahlen.length > 0 && (
          <div className="shrink-0 px-6 pb-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {kennzahlen.map(k => (
                <TitleCard key={k.label} heading={k.label} headingAs="h2" contentClassName="px-4 py-3">
                  <p className={cn('text-2xl leading-none font-semibold tracking-tight tabular-nums', k.farbe ?? 'text-foreground')}>{k.wert}</p>
                </TitleCard>
              ))}
            </div>
          </div>
        )}

        {/* Tabelle */}
        <div ref={listContainerRef} tabIndex={0} className="flex-1 overflow-y-auto min-h-0 px-6 pb-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 rounded-sm">
          <DataTable<Rechnung>
            data={auftraegeListe}
            columns={spalten}
            getRowId={(a) => String(a.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            onRowClick={(a) => { setSelId(a.id); setZeigFormular(false) }}
            getRowClassName={(a) => cn(selId === a.id && 'bg-muted hover:bg-muted')}
            manualSort
            sort={sortierung}
            onSortChange={setSortierung}
            emptyState={
              !auftraege || auftraege.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="text-sm text-muted-foreground">Noch keine Aufträge vorhanden.</p>
                  <p className="mt-1 text-xs text-muted-foreground">Klicke auf „+ Neuer Auftrag" um zu starten.</p>
                </div>
              ) : (
                <div className="p-10 text-center">
                  <p className="text-sm text-muted-foreground">Keine Aufträge für diese Filter.</p>
                  <Button variant="link" onClick={() => { setSuche(''); setStatusFilter('') }} className="mt-2">Filter zurücksetzen</Button>
                </div>
              )
            }
          />
        </div>
      </div>

      {/* Formular als eigene Karte rechts neben dem Seitenbereich */}
      {zeigFormular && (
        <SeitenPanel breite={formularBreite}>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="px-6 pt-6 pb-2">
              <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
                <h3 className="text-2xl font-normal tracking-tight text-foreground">
                  {editAuftrag ? 'Auftrag bearbeiten' : 'Neuer Auftrag'}
                </h3>
                <ShadcnButton onClick={formularSchliessen} variant="ghost" size="icon" aria-label="Schließen">
                  <XIcon />
                </ShadcnButton>
              </div>
            </div>
            <div className="p-6">
              <div className="mx-auto w-full max-w-4xl">
                <AuftragFormular
                  initial={editAuftrag}
                  vorKundeId={!editAuftrag ? vorKundeId : undefined}
                  onSpeichern={handleSpeichern}
                  onAbbrechen={formularSchliessen}
                />
              </div>
            </div>
          </div>
        </SeitenPanel>
      )}

      {/* Detail-Panel nur bei Auswahl, als eigene Karte rechts neben dem Seitenbereich */}
      {!zeigFormular && selAuftrag && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <AuftragDetail
              auftrag={selAuftrag}
              onEdit={() => handleEdit(selAuftrag)}
              onClose={() => setSelId(null)}
              onDelete={() => handleDelete(selAuftrag.id)}
            />
          </div>
        </SeitenPanel>
      )}
    </div>
  )
}
