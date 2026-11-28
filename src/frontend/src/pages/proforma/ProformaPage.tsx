import { useState, useEffect, useRef, type ReactNode } from 'react'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { DateInput } from '../../components/DateInput'
import { letzteZahlungsdatumWahl, merkeZahlungsdatumWahl } from '../../utils/zahlungsdatumWahl'
import { letzteZahlungsart, merkeZahlungsart } from '../../utils/zahlungsartWahl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  getProformas, getKunden, getUstSaetze, getUnternehmen,
  createRechnung, updateRechnung, deleteRechnung,
  rechnungAusProforma,
  openUrl, getApiBase, isTauri, openInPdfWindow, downloadPdfForMail, meldeVerlauf,
  getDokumentenPakete, oeffnePaketVorschau,
  type Rechnung, type ArtikelSuche,
  dokumentPdfUrl,
} from '../../api/client'
import { ArtikelAutocomplete } from '../../components/ArtikelAutocomplete'
import { MailDialog } from '../../components/MailDialog'
import { sendeUeberThunderbird, ThunderbirdNichtGefundenError, paketAnhaenge } from '../../utils/thunderbirdVersand'
import { ThunderbirdInstallHinweis } from '../../components/ThunderbirdInstallHinweis'
import { PaketMailtoWarnung } from '../../components/PaketMailtoWarnung'
import { StammdatenCombobox } from '../../components/StammdatenCombobox'
import { LieferadresseAuswahl, RechnungsadresseAuswahl } from '../../components/EmpfaengerAuswahl'
import { KundeErstellenModal } from '../../components/KundeErstellenModal'
import { useRechnungVorschau } from '../../hooks/useRechnungVorschau'
import type { RechnungVorschauRequest } from '../../api/client'
import MarkdownTextfeld from '../../components/MarkdownTextfeld'
import { Button } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { SelectFeld } from '@/components/SelectFeld'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { SegmentTabs } from '@/components/SegmentTabs'
import { SeitenPanel } from '@/components/seiten-panel'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table/components/table'
import { TitleCard } from '@/components/card/components/title-card'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { StatusBadge as NotraStatusBadge } from '@/components/status-badge/components/status-badge'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet } from '@/components/ui/field'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
  Alert02Icon, ArrowRight01Icon, Attachment01Icon, Clock01Icon, Delete02Icon, FloppyDiskIcon, GridViewIcon,
  LockIcon, Mail01Icon, MinusSignIcon, PencilEdit02Icon, PlusSignIcon, PrinterIcon, Search01Icon, Tick02Icon,
  UserAdd01Icon, ViewIcon,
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

function heuteIso() {
  return new Date().toISOString().slice(0, 10)
}

function formatBetrag(wert: number): string {
  return `${wert.toFixed(2).replace('.', ',')} €`
}

const FORM_EINGABE =
  'h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

const FORM_TEXTFELD =
  'min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-y dark:bg-input/30'

/** Eingabe in einer Tabellenzelle: randlos, erst beim Fokus sichtbar umrandet. */
const FORM_ZELLE =
  'w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

function FormAbschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h4 className="text-sm font-medium">{titel}</h4>
      {children}
    </section>
  )
}

function Hinweis({ ton = 'warnung', icon, children }: { ton?: 'warnung' | 'fehler'; icon?: IconSvgElement; children: ReactNode }) {
  return (
    <Alert
      className={cn(
        'text-xs',
        ton === 'warnung' && 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300',
        ton === 'fehler' && 'border-destructive/30 bg-destructive/10 text-destructive',
      )}
    >
      <HugeiconsIcon icon={icon ?? Alert02Icon} size={16} />
      <AlertDescription className="text-xs text-current/90">{children}</AlertDescription>
    </Alert>
  )
}

function SummenZeile({ label, wert }: { label: ReactNode; wert: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-muted-foreground">
      <span>{label}</span>
      <span className="tabular-nums text-foreground">{wert}</span>
    </div>
  )
}

/** Tage seit dem Proforma-Datum, solange noch keine Rechnung daraus erstellt wurde */
function tageOffen(p: Rechnung): number {
  return p.datum && !p.rechnung_zu_proforma_id
    ? Math.floor((Date.now() - new Date(p.datum).getTime()) / 86_400_000)
    : 0
}

function ProformaStatusBadge({ p }: { p: Rechnung }) {
  if (p.rechnung_zu_proforma_id) {
    return (
      <NotraStatusBadge
        label="Abgerechnet"
        appearance={{ variant: 'success', icon: Tick02Icon, square: true }}
        title="Aus dieser Proforma-Rechnung wurde bereits eine echte Rechnung erstellt."
      />
    )
  }
  const tage = tageOffen(p)
  if (tage > 14) {
    return (
      <NotraStatusBadge
        label={`${tage}d offen`}
        appearance={{ variant: 'warning', icon: Clock01Icon }}
        title={`Seit ${tage} Tagen offen, noch nicht in eine Rechnung umgewandelt (ab 14 Tagen hervorgehoben). Kein Zusammenhang mit dem Mahnwesen.`}
      />
    )
  }
  return (
    <NotraStatusBadge
      label="Offen"
      appearance={{ variant: 'info', icon: Clock01Icon }}
      title="Noch nicht in eine Rechnung umgewandelt (weniger als 14 Tage seit dem Proforma-Datum)."
    />
  )
}

// ---------------------------------------------------------------------------
// Positions-Tabelle (identisch zu Angebote)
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
    <>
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

      {/* Summen */}
      <div className="ml-auto w-full max-w-xs space-y-1.5 rounded-2xl border border-table-card-border bg-table-card p-4 text-sm shadow-table-card">
        {!istKleinunternehmer && (
          <>
            <SummenZeile
              label={<span title="ohne MwSt">Netto{eingabeModus === 'brutto' && <span className="text-muted-foreground"> (berechnet)</span>}</span>}
              wert={formatBetrag(summen.netto)}
            />
            <SummenZeile label="USt" wert={formatBetrag(summen.ust)} />
          </>
        )}
        <div className="flex items-baseline justify-between gap-4 border-t border-border pt-2">
          <span className="font-medium" title="mit MwSt">Brutto</span>
          <span className="text-lg font-semibold tracking-tight tabular-nums">{formatBetrag(summen.brutto)}</span>
        </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Formular
// ---------------------------------------------------------------------------

function ProformaFormular({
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
  const [faelligAm, setFaelligAm] = useState(initial?.faellig_am ?? '')
  const [notizen, setNotizen] = useState(initial?.notizen ?? '')
  const [paketId, setPaketId] = useState(initial?.dokumentenpaket_id?.toString() ?? '')
  const { data: pakete } = useQuery({ queryKey: ['dokumentenpakete'], queryFn: getDokumentenPakete })
  const [einleitungstext, setEinleitungstext] = useState(initial?.einleitungstext ?? '')
  const [schlusstext, setSchlusstext] = useState(initial?.schlusstext ?? '')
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
  // Proformarechnungen, nicht beim Bearbeiten (sonst würde das Öffnen zum Editieren still
  // die Berechnungsgrundlage wechseln, siehe Issue #332)
  useEffect(() => {
    if (initial || !partnerId || !kunden) return
    const k = kunden.find(k => String(k.id) === partnerId)
    if (k) setEingabeModus(k.firmenname?.trim() ? 'netto' : 'brutto')
  }, [partnerId, kunden])

  // faellig_am aus Unternehmens-Standard berechnen wenn noch leer. Standard-Zahlungsziel
  // explizit 0 = in den Einstellungen deaktiviert (kein eigenes Ein/Aus-Feld dafür
  // vorhanden) - dann keine Fälligkeit vorschlagen statt "fällig heute" (Issue #411).
  useEffect(() => {
    if (initial || faelligAm) return
    if (unternehmen?.standard_zahlungsziel === 0) return
    const tage = unternehmen?.standard_zahlungsziel ?? 14
    const d = new Date(datum)
    d.setDate(d.getDate() + tage)
    setFaelligAm(d.toISOString().slice(0, 10))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unternehmen, datum])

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

  // Sobald UstSätze/Unternehmen geladen sind, default-Satz der leeren Positionen korrigieren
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
      // Issue #468: Artikelbeschreibung mitnehmen, wie in Rechnung/Auftrag
      idx !== i ? p : { ...p, beschreibung: a.beschreibung ? `${a.bezeichnung}\n${a.beschreibung}` : a.bezeichnung, einheit: a.einheit, einzelpreis: preis, ust_satz, artikel_id: a.id }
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
        faellig_am: faelligAm || undefined,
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
        dokumentenpaket_id: paketId ? parseInt(paketId) : null,
        // Issue #368: null statt undefined - nur so kommt ein bewusst geleertes Feld beim
        // Bearbeiten als "explizit geleert" im Backend an (model_fields_set).
        einleitungstext: einleitungstext || null,
        schlusstext: schlusstext || null,
        dokument_typ: 'Proforma' as const,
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
        result = await createRechnung(payload)
      }
      qc.invalidateQueries({ queryKey: ['proformas'] })
      toast.success(`Proforma${result.rechnungsnummer ? ' ' + result.rechnungsnummer : ''} ${istEntwurf ? 'als Entwurf ' : ''}gespeichert`)
      onSpeichern(result.id)
      return true
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Fehler beim Speichern.')
      return false
    } finally {
      setLaedt(false)
    }
  }

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-5">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
        {/* ── Allgemein ─────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-6">
          <FormAbschnitt titel="Kunde">
            <Field>
              <div className="flex gap-2">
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
                  <Input value={partnerLand} onChange={e => setPartnerLand(e.target.value.toUpperCase().slice(0, 2))} placeholder="DE" maxLength={2}
                    aria-label="Land" className="h-9 w-20 uppercase" />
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

          <FormAbschnitt titel="Proforma">
            <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>Datum</FieldLabel>
                <DateInput value={datum} onChange={setDatum} className={FORM_EINGABE} />
              </Field>
              <Field>
                <FieldLabel>Zahlungsziel</FieldLabel>
                <DateInput value={faelligAm} onChange={setFaelligAm} className={FORM_EINGABE} />
              </Field>
            </FieldGroup>
          </FormAbschnitt>
        </div>

        {/* ── Positionen ────────────────────────────────────────────────────── */}
        <Separator />
        <section className="flex flex-col gap-4">
          <h4 className="text-sm font-medium">Positionen *</h4>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              spacing={0}
              value={eingabeModus}
              onValueChange={(v) => { if (v) setEingabeModus(v as EingabeModus) }}
              aria-label="Preise netto oder brutto eingeben"
            >
              <ToggleGroupItem value="netto" title="ohne MwSt">Netto</ToggleGroupItem>
              <ToggleGroupItem value="brutto" title="mit MwSt">Brutto</ToggleGroupItem>
            </ToggleGroup>
            <Button type="button" variant="outline" size="sm"
              onClick={() => setPositionen(prev => [...prev, { ...leerePos(), ust_satz: defaultSatz }])}>
              <HugeiconsIcon icon={PlusSignIcon} size={14} />
              Position
            </Button>
          </div>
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
        </section>

        {/* ── Rabatt ────────────────────────────────────────────────────────── */}
        <Separator />
        <FormAbschnitt titel="Rabatt">
          <Field className="sm:max-w-xs">
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="pf-rabatt">Rabatt</FieldLabel>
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
              id="pf-rabatt"
              type="text"
              inputMode="decimal"
              max={rabattModus === 'prozent' ? 100 : undefined}
              step={rabattModus === 'prozent' ? 0.5 : 0.01}
              value={rabatt}
              onChange={(e) => setRabatt(e.target.value)}
              placeholder={rabattModus === 'prozent' ? 'z. B. 5' : 'z. B. 50,00'}
              className="h-9"
            />
            <FieldDescription className="text-xs">Optional, auf den Gesamtbetrag.</FieldDescription>
          </Field>
        </FormAbschnitt>

        {/* ── Texte ─────────────────────────────────────────────────────────── */}
        <Separator />
        <section className="flex flex-col gap-5">
          <h4 className="text-sm font-medium">Texte</h4>
          <Field>
            <FieldLabel>Einleitungstext</FieldLabel>
            <MarkdownTextfeld value={einleitungstext} onChange={setEinleitungstext} vorschau aria-label="Einleitungstext"
              rows={3} className={FORM_TEXTFELD}
              placeholder="Erscheint vor der Positionstabelle. Leer = Standard aus den Einstellungen für Proforma-Rechnungen." />
          </Field>
          <Field>
            <FieldLabel>Schlusstext</FieldLabel>
            <MarkdownTextfeld value={schlusstext} onChange={setSchlusstext} vorschau aria-label="Schlusstext"
              rows={3} className={FORM_TEXTFELD}
              placeholder="Erscheint nach den Positionen/Summen. Leer = Standard aus den Einstellungen für Proforma-Rechnungen." />
          </Field>
          <Field>
            <FieldLabel htmlFor="pf-notizen">Notizen</FieldLabel>
            <Textarea id="pf-notizen" value={notizen} onChange={e => setNotizen(e.target.value)}
              rows={3} className="resize-none"
              placeholder="Erscheint als Fußtext auf dem PDF" />
          </Field>

          {/* Issue #477: nur wenn überhaupt ein aktives Paket existiert (oder schon eins gewählt ist) */}
          {(!!paketId || !!pakete?.some(p => p.aktiv)) && (
            <Field>
              <FieldLabel>
                Dokumentenpaket <span className="font-normal text-muted-foreground">(optional)</span>
              </FieldLabel>
              <SelectFeld value={paketId} onChange={e => setPaketId(e.target.value)} className="w-full">
                <option value="">— Kein Paket —</option>
                {pakete?.filter(p => p.aktiv || p.id.toString() === paketId).map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </SelectFeld>
            </Field>
          )}
        </section>
      </div>

      {/* ── Aktionen ──────────────────────────────────────────────────────── */}
      <div className="sticky bottom-0 -mx-6 -mb-6 mt-auto border-t border-border bg-neutral-50/95 px-6 py-4 backdrop-blur dark:bg-black/90">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
          {fehler && <FieldError>{fehler}</FieldError>}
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

              successLabel={initial ? 'Gespeichert' : 'Proforma erstellt'}

              errorLabel="Nicht gespeichert – bitte Angaben prüfen"

              onConfirm={async () => {

                const ok = await submit(undefined, false)

                if (!ok) throw new Error('Proforma nicht gespeichert')

              }}

            />
          </div>
        </div>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel
// ---------------------------------------------------------------------------

function ProformaDetail({
  proforma,
  onEdit,
  onClose,
  onDelete,
}: {
  proforma: Rechnung
  onEdit: () => void
  onClose: () => void
  onDelete: () => void
}) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [konvLaedt, setKonvLaedt] = useState(false)
  const [finLaedt, setFinLaedt] = useState(false)
  const [pdfLaedt, setPdfLaedt] = useState(false)
  const hatBezug = !!proforma.rechnung_zu_proforma_id
  const [zeigMailEingabe, setZeigMailEingabe] = useState(false)
  const [mailAdresse, setMailAdresse] = useState('')
  const [zeigMailDialog, setZeigMailDialog] = useState(false)
  const [zeigSmtpHinweis, setZeigSmtpHinweis] = useState(false)
  const [zeigThunderbirdHinweis, setZeigThunderbirdHinweis] = useState(false)
  const [thunderbirdFehlerDetails, setThunderbirdFehlerDetails] = useState<{ programm: string; fehler: string }[]>([])
  const [thunderbirdLaeuft, setThunderbirdLaeuft] = useState(false)
  const [zeigZahlungsForm, setZeigZahlungsForm] = useState(false)
  const [zahlungsart, setZahlungsart] = useState<string>(() => letzteZahlungsart('Bank'))
  const leistungsdatum = proforma.leistung_bis ?? proforma.leistung_von ?? null
  const [bezahltAm, setBezahltAm] = useState(() => {
    const wahl = letzteZahlungsdatumWahl()
    if (wahl === 'rechnungsdatum') return proforma.datum
    if (wahl === 'leistungsdatum' && leistungsdatum) return leistungsdatum
    return heuteIso()
  })
  const [fehler, setFehler] = useState<string | null>(null)

  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 5 })

  async function handleFinalisieren() {
    setFinLaedt(true)
    try {
      const fin = await updateRechnung(proforma.id, { ist_entwurf: false })
      qc.invalidateQueries({ queryKey: ['proformas'] })
      toast.success(`Proforma${fin.rechnungsnummer ? ' ' + fin.rechnungsnummer : ''} finalisiert`)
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
      const url = dokumentPdfUrl(base, proforma)
      // Issue #596: Ausgabe im Dokumentverlauf festhalten
      if (!proforma.ist_entwurf) void meldeVerlauf(proforma.id, { art: 'pdf', kanal: 'druck', kopie: proforma.ausgegeben })
      if (isTauri()) {
        openInPdfWindow(url, `Proforma ${proforma.rechnungsnummer ?? ''}`)
      } else {
        window.open(url, '_blank')
      }
    } finally { setPdfLaedt(false) }
  }

  async function handleDrucken() {
    setPdfLaedt(true)
    try {
      const base = await getApiBase()
      const url = dokumentPdfUrl(base, proforma)
      if (!proforma.ist_entwurf) void meldeVerlauf(proforma.id, { art: 'gedruckt', kanal: 'druck', kopie: proforma.ausgegeben })
      if (isTauri()) {
        openInPdfWindow(url, 'Proforma drucken')
      } else {
        const win = window.open(url, '_blank')
        if (win) win.addEventListener('load', () => win.print())
      }
    } finally { setPdfLaedt(false) }
  }

  function mailBetreffUndText(mitAnhangHinweis: boolean): { betreff: string; text: string } {
    const datumDe = proforma.datum.split('-').reverse().join('.')
    const kundeName = proforma.kunde_name ?? proforma.partner_freitext ?? ''
    const firmenname = unternehmen?.firmenname ?? [unternehmen?.vorname, unternehmen?.nachname].filter(Boolean).join(' ') ?? 'RechnungsFee'
    const brutto = (parseFloat(proforma.brutto_gesamt as any) || 0).toFixed(2).replace('.', ',')
    return {
      betreff: `Proforma-Rechnung ${proforma.rechnungsnummer ?? ''} – ${firmenname}`,
      text: `Guten Tag ${kundeName},\n\nanbei findest du unsere Proforma-Rechnung ${proforma.rechnungsnummer ?? ''} vom ${datumDe}.\n\nBetrag: ${brutto} €\n\n${mitAnhangHinweis ? 'Bitte füge die heruntergeladene PDF-Datei als Anhang hinzu.\n\n' : ''}Mit freundlichen Grüßen\n${firmenname}${unternehmen?.mail_signatur ? '\n\n' + unternehmen.mail_signatur : ''}`,
    }
  }

  async function handleMail() {
    // Issue #477: Thunderbird wie bei Rechnung/Angebot/Auftrag, damit auch das Paket mitgeht
    if (unternehmen?.thunderbird_aktiv) {
      const email = proforma.kunde_email || mailAdresse.trim()
      if (!email) { setZeigMailEingabe(true); return }
      setThunderbirdLaeuft(true)
      setZeigThunderbirdHinweis(false)
      try {
        const base = await getApiBase()
        const { betreff, text } = mailBetreffUndText(false)
        await sendeUeberThunderbird({
          an: email, betreff, text,
          anhaenge: [
            { url: `${base}/rechnungen/${proforma.id}/pdf?download=1`, dateiname: `Proforma_${proforma.rechnungsnummer ?? proforma.id}.pdf` },
            ...(await paketAnhaenge(proforma.dokumentenpaket_id)),
          ],
        })
        await meldeVerlauf(proforma.id, {
          art: 'mail_uebergeben', kanal: 'thunderbird', kopie: proforma.ausgegeben, empfaenger: email, betreff,
        })
        qc.invalidateQueries({ queryKey: ['proformas'] })
        toast.success('E-Mail an Thunderbird übergeben', { description: email })
        setZeigMailEingabe(false)
        setMailAdresse('')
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
    const email = proforma.kunde_email || mailAdresse.trim()
    if (!email) { setZeigMailEingabe(true); return }

    setPdfLaedt(true)
    try {
      await downloadPdfForMail(proforma.id)
    } finally { setPdfLaedt(false) }

    const { betreff, text } = mailBetreffUndText(true)
    const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text)}`
    if (isTauri()) {
      await openUrl(mailtoUrl)
    } else {
      window.location.href = mailtoUrl
    }
    await meldeVerlauf(proforma.id, {
      art: 'mail_uebergeben', kanal: 'mailprogramm', kopie: proforma.ausgegeben, empfaenger: email, betreff,
    })
    setZeigMailEingabe(false)
    setMailAdresse('')
    setZeigSmtpHinweis(true)
    if (!proforma.dokumentenpaket_id) setTimeout(() => setZeigSmtpHinweis(false), 6000)
  }

  async function handleRechnungErstellen() {
    if (!zeigZahlungsForm) { setZeigZahlungsForm(true); return }
    setKonvLaedt(true)
    try {
      merkeZahlungsart(zahlungsart)
      const re = await rechnungAusProforma(proforma.id, { zahlungsart, bezahlt_am: bezahltAm })
      qc.invalidateQueries({ queryKey: ['proformas'] })
      toast.success(`Rechnung${re.rechnungsnummer ? ' ' + re.rechnungsnummer : ''} aus Proforma erstellt`)
      navigate(`/rechnungen?id=${re.id}`)
    } catch (e: any) { setFehler(e?.message) }
    finally { setKonvLaedt(false) }
  }

  const brutto = parseFloat(proforma.brutto_gesamt as any) || 0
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
            {proforma.rechnungsnummer ?? '(keine Nummer)'}
          </h3>
          <Button variant="outline" size="sm" onClick={onEdit} disabled={hatBezug} className="shrink-0"
            title={hatBezug ? 'Bereits eine Rechnung vorhanden' : undefined}>
            Bearbeiten
          </Button>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">Proforma-Rechnung</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <ProformaStatusBadge p={proforma} />
          {proforma.ist_entwurf && (
            <NotraStatusBadge label="Entwurf" appearance={{ variant: 'warning', icon: PencilEdit02Icon }} />
          )}
        </div>
      </div>

      {/* Inhalt */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-5">

        {/* Entwurf-Banner */}
        {proforma.ist_entwurf && (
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
          <Button variant="outline" onClick={handleDrucken} disabled={pdfLaedt || !!proforma.ist_entwurf}>
            {icon(PrinterIcon)} Drucken
          </Button>
          <Button variant="outline" onClick={handlePdf} disabled={pdfLaedt || !!proforma.ist_entwurf}>
            {icon(ViewIcon)} {pdfLaedt ? 'Lädt…' : 'PDF öffnen'}
          </Button>
          <Button variant="outline" onClick={() => handleMail()} disabled={pdfLaedt || thunderbirdLaeuft || !!proforma.ist_entwurf}>
            {icon(Mail01Icon)} {thunderbirdLaeuft ? 'Thunderbird…' : 'Mail senden'}{!proforma.kunde_email ? ' …' : ''}
          </Button>
          {!proforma.rechnung_zu_proforma_id ? (
            <Button variant="default"
              onClick={handleRechnungErstellen}
              disabled={konvLaedt || !!proforma.ist_entwurf}
              loading={konvLaedt}
              title={proforma.ist_entwurf ? 'Erst Entwurf finalisieren' : 'Zahlung eingegangen – Rechnung als bezahlt anlegen'}
            >
              {icon(Tick02Icon)} {konvLaedt ? 'Erstelle…' : 'Zahlung eingegangen'}
            </Button>
          ) : (
            <Button variant="outline" className="font-mono" onClick={() => navigate(`/rechnungen?id=${proforma.rechnung_zu_proforma_id}`)}>
              {icon(ArrowRight01Icon)} {proforma.rechnung_zu_proforma_nr ?? `RE #${proforma.rechnung_zu_proforma_id}`}
            </Button>
          )}
          {!!proforma.dokumentenpaket_id && (
            <Button variant="outline" onClick={() => oeffnePaketVorschau(proforma.dokumentenpaket_id!)}
              title="Alle Dokumente des Pakets als ein PDF ansehen und drucken">
              {icon(Attachment01Icon)} Paket ansehen
            </Button>
          )}
        </div>

        {/* Issue #477: per mailto kann kein Paket mitgehen - vorher sichtbar machen statt still weglassen */}
        {!!proforma.dokumentenpaket_id && !unternehmen?.smtp_aktiv && !unternehmen?.thunderbird_aktiv && !proforma.ist_entwurf && (
          <PaketMailtoWarnung onEinrichten={() => navigate('/unternehmen?tab=email')} />
        )}

        {zeigThunderbirdHinweis && (
          <ThunderbirdInstallHinweis onClose={() => setZeigThunderbirdHinweis(false)} details={thunderbirdFehlerDetails} />
        )}

        {zeigSmtpHinweis && (
          <div className="fixed bottom-6 right-6 z-50 max-w-sm bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-xl p-4 shadow-lg flex gap-3 items-start">
            <span className="text-lg">💡</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                {proforma.dokumentenpaket_id ? 'Dokumentenpaket nicht angehängt' : 'Tipp: SMTP einrichten'}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
                {proforma.dokumentenpaket_id
                  ? 'Über dein Standard-Mailprogramm lassen sich keine Anhänge übergeben. Mit SMTP oder Thunderbird gehen PDF und Dokumentenpaket automatisch mit.'
                  : 'Mit SMTP-Versand werden PDF und Dokumentenpakete automatisch als Anhang beigefügt.'}
              </p>
              <Button variant="link" size="xs" onClick={() => { setZeigSmtpHinweis(false); navigate('/unternehmen?tab=email') }}
                className="mt-2 h-auto p-0 underline">
                Jetzt einrichten →
              </Button>
            </div>
            <Button variant="ghost-muted" size="icon-xs" onClick={() => setZeigSmtpHinweis(false)} aria-label="Hinweis schließen">✕</Button>
          </div>
        )}

        {zeigMailDialog && (
          <MailDialog
            dokument={proforma}
            dokumentTyp="Proforma"
            unternehmen={unternehmen}
            onClose={() => setZeigMailDialog(false)}
          />
        )}

        {/* Mail-Eingabe */}
        {zeigMailEingabe && (
          <div className="flex gap-2 items-center">
            <Input
              type="email"
              value={mailAdresse}
              onChange={e => setMailAdresse(e.target.value)}
              placeholder="E-Mail-Adresse eingeben…"
              aria-label="E-Mail-Adresse"
              className="h-9 flex-1"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleMail()}
            />
            <Button onClick={handleMail} disabled={!mailAdresse.trim()}>
              Öffnen
            </Button>
            <Button variant="outline" onClick={() => { setZeigMailEingabe(false); setMailAdresse('') }}>
              Abbrechen
            </Button>
          </div>
        )}

        {/* Zahlungs-Formular */}
        {zeigZahlungsForm && !proforma.rechnung_zu_proforma_id && (
          <InstrumentModule variant="table-compact" eyebrow="Zahlungseingang buchen" bodyClassName="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>Zahlungsart</FieldLabel>
                <SelectFeld value={zahlungsart} onChange={e => setZahlungsart(e.target.value)} className="w-full">
                  <option value="Bank">Bank</option>
                  <option value="PayPal">PayPal</option>
                  <option value="Karte">Karte</option>
                  <option value="Bar">Bar</option>
                </SelectFeld>
              </Field>
              <Field>
                <FieldLabel>Zahlungsdatum</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  <Button type="button" variant="outline" size="xs"
                    onClick={() => { setBezahltAm(heuteIso()); merkeZahlungsdatumWahl('heute') }}>
                    Heute
                  </Button>
                  <Button type="button" variant="outline" size="xs"
                    onClick={() => { setBezahltAm(proforma.datum); merkeZahlungsdatumWahl('rechnungsdatum') }}>
                    Proforma-Datum
                  </Button>
                  {leistungsdatum && (
                    <Button type="button" variant="outline" size="xs"
                      onClick={() => { setBezahltAm(leistungsdatum); merkeZahlungsdatumWahl('leistungsdatum') }}>
                      Leistungsdatum
                    </Button>
                  )}
                </div>
                <DateInput value={bezahltAm} onChange={setBezahltAm} className={FORM_EINGABE} />
              </Field>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setZeigZahlungsForm(false)}>
                Abbrechen
              </Button>
              <Button onClick={handleRechnungErstellen} disabled={konvLaedt} loading={konvLaedt} className="flex-1">
                {konvLaedt ? 'Erstelle…' : 'Zahlung buchen & Rechnung erstellen'}
              </Button>
            </div>
          </InstrumentModule>
        )}

        {/* Stammdaten + Verlinkungen */}
        <InstrumentModule variant="table-compact" eyebrow="Details" bodyClassName="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Kunde</span>
            <span className="text-right font-medium text-foreground">{proforma.kunde_name ?? proforma.partner_freitext ?? '—'}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Datum</span>
            <span className="text-foreground tabular-nums">{formatDatum(proforma.datum)}</span>
          </div>
          {proforma.faellig_am && (
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Zahlungsziel</span>
              <span className="font-medium text-foreground tabular-nums">{formatDatum(proforma.faellig_am)}</span>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Betrag</span>
            <span className="font-semibold text-foreground tabular-nums">{formatBetrag(brutto)}</span>
          </div>
          {proforma.angebot_zu_proforma_id && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Aus Angebot</span>
              <Button variant="link" size="xs" className="h-auto p-0 font-mono"
                onClick={() => navigate(`/angebote?id=${proforma.angebot_zu_proforma_id}`)}>
                {proforma.angebot_zu_proforma_nr ?? `ANG #${proforma.angebot_zu_proforma_id}`}
              </Button>
            </div>
          )}
          {proforma.rechnung_zu_proforma_id && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Rechnung erstellt</span>
              <Button variant="link" size="xs" className="h-auto p-0 font-mono"
                onClick={() => navigate(`/rechnungen?id=${proforma.rechnung_zu_proforma_id}`)}>
                {proforma.rechnung_zu_proforma_nr ?? `RE #${proforma.rechnung_zu_proforma_id}`}
              </Button>
            </div>
          )}
        </InstrumentModule>

        {/* Positionen */}
        {proforma.positionen && proforma.positionen.length > 0 && (
          <InstrumentModule
            variant="table-compact"
            eyebrow="Positionen"
            readout={`${proforma.positionen.length} Position${proforma.positionen.length !== 1 ? 'en' : ''}`}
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
                {proforma.positionen.map((pos, i) => {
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
                      <td className="px-3 py-2 text-right text-muted-foreground">
                        {formatMenge(pos.menge)}{pos.einheit ? ` ${pos.einheit}` : ''}
                      </td>
                      <td className="px-3 py-2 text-right text-foreground tabular-nums">
                        {formatBetrag(parseFloat(pos.netto as any) || 0)}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">
                        {pos.differenzbesteuerung ? '§25a' : `${pos.ust_satz}%`}
                      </td>
                      <td className="px-3 py-2 text-right text-foreground tabular-nums">
                        {formatBetrag(nettoPos)}
                      </td>
                      <td className="px-3 py-2 text-right font-medium text-foreground tabular-nums">
                        {formatBetrag(bruttoPos)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t border-border">
                {(() => {
                  const reRabattProz = parseFloat(String(proforma.rabatt_prozent ?? '0')) || 0
                  const reRabattBetrag = proforma.rabatt_betrag ? parseFloat(String(proforma.rabatt_betrag)) : null
                  const hatRabatt = reRabattBetrag != null ? reRabattBetrag > 0 : reRabattProz > 0
                  if (!hatRabatt) return null
                  const zwischensumme = proforma.positionen.reduce((s, p) => s + (parseFloat(p.brutto as any) || 0), 0)
                  const rabattLbl = reRabattBetrag != null ? 'Abzug' : `Rabatt ${reRabattProz} %`
                  const rabattBetrag = reRabattBetrag != null ? reRabattBetrag : zwischensumme * reRabattProz / 100
                  return (
                    <>
                      <tr>
                        <td colSpan={5} className="px-3 py-2 text-right text-xs text-muted-foreground">Zwischensumme</td>
                        <td className="px-3 py-2 text-right text-foreground tabular-nums">{formatBetrag(zwischensumme)}</td>
                      </tr>
                      <tr>
                        <td colSpan={5} className="px-3 py-2 text-right text-xs text-muted-foreground">{rabattLbl}</td>
                        <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular-nums">− {formatBetrag(rabattBetrag)}</td>
                      </tr>
                    </>
                  )
                })()}
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-right font-medium text-muted-foreground">Gesamt</td>
                  <td className="px-3 py-2 text-right font-bold text-foreground tabular-nums">{formatBetrag(brutto)}</td>
                </tr>
              </tfoot>
            </table>
          </InstrumentModule>
        )}

        {/* Weitere Angaben */}
        {(() => {
          const angaben: { label: string; wert: string }[] = [
            ...(proforma.einleitungstext ? [{ label: 'Einleitungstext', wert: proforma.einleitungstext }] : []),
            ...(proforma.schlusstext ? [{ label: 'Schlusstext', wert: proforma.schlusstext }] : []),
            ...(proforma.notizen ? [{ label: 'Notizen', wert: proforma.notizen }] : []),
          ]
          if (angaben.length === 0) return null
          return (
            <InstrumentModule variant="table-compact" eyebrow="Weitere Angaben" bodyClassName="space-y-3">
              {angaben.map((x) => (
                <div key={x.label}>
                  <p className="mb-0.5 text-xs text-muted-foreground">{x.label}</p>
                  <p className="text-sm whitespace-pre-wrap text-foreground">{x.wert}</p>
                </div>
              ))}
            </InstrumentModule>
          )
        })()}

        {fehler && <p className="text-sm text-destructive">{fehler}</p>}
      </div>

      {/* Fuß */}
      <div className="shrink-0 border-t border-border px-5 py-3">
        <Button variant="ghost" size="sm" onClick={onDelete} disabled={hatBezug} className="text-destructive"
          title={hatBezug ? 'Kann nicht gelöscht werden – bereits eine Rechnung vorhanden' : undefined}>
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

type StatusFilter = '' | 'offen' | 'abgerechnet' | 'entwurf'

export function ProformaPage() {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()
  const detailBreite = useDetailBreite('proforma', 512, 'w-[32rem]')
  // Formular-Panel: ohne manuelle Breite doppelt so breit wie die Liste
  const formularBreite = useDetailBreite('proforma-formular', 720, 'flex-[2]')
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [filterId, setFilterId] = useState<number | null>(null)
  const [formModus, setFormModus] = useState<'neu' | 'bearbeiten' | null>(null)
  const [vorKundeId, setVorKundeId] = useState<string | undefined>()
  const [suche, setSuche] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('')

  const { data: proformas, isLoading } = useQuery({
    queryKey: ['proformas'],
    queryFn: getProformas,
  })

  // ?id=X / ?neue_aus_kunde=X aus Navigation
  useEffect(() => {
    const neuAusKunde = searchParams.get('neue_aus_kunde')
    if (neuAusKunde) {
      setVorKundeId(neuAusKunde)
      setFormModus('neu')
      setSelectedId(null)
      setSearchParams({}, { replace: true })
      return
    }
    const id = searchParams.get('id')
    if (id) {
      const n = parseInt(id)
      setSelectedId(n)
      setFilterId(n)
      setSearchParams({}, { replace: true })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const deleteMut = useMutation({
    mutationFn: deleteRechnung,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['proformas'] }); setSelectedId(null); toast.success('Proforma gelöscht') },
    onError: (e: any) => toast.error('Proforma konnte nicht gelöscht werden', { description: e?.message }),
  })

  const anzeigeProformas = (proformas ?? []).filter(p => {
    if (filterId && p.id !== filterId) return false
    if (statusFilter) {
      if (statusFilter === 'entwurf' && !p.ist_entwurf) return false
      if (statusFilter === 'abgerechnet' && (p.ist_entwurf || !p.rechnung_zu_proforma_id)) return false
      if (statusFilter === 'offen' && (p.ist_entwurf || !!p.rechnung_zu_proforma_id)) return false
    }
    if (suche) {
      const q = suche.toLowerCase()
      return (
        (p.rechnungsnummer ?? '').toLowerCase().includes(q) ||
        (p.kunde_name ?? p.partner_freitext ?? '').toLowerCase().includes(q)
      )
    }
    return true
  })

  const selected = proformas?.find(p => p.id === selectedId) ?? null

  const listContainerRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (formModus) return
      if (!anzeigeProformas.length) return
      e.preventDefault()
      const idx = selectedId != null ? anzeigeProformas.findIndex(p => p.id === selectedId) : -1
      const nextIdx = e.key === 'ArrowDown' ? Math.min(idx + 1, anzeigeProformas.length - 1) : Math.max(idx - 1, 0)
      const next = anzeigeProformas[nextIdx]
      if (!next) return
      setSelectedId(next.id)
      listContainerRef.current?.focus({ preventScroll: true })
      requestAnimationFrame(() => {
        listContainerRef.current?.querySelector(`[data-proforma-id="${next.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [anzeigeProformas, selectedId, formModus])

  function handleDelete() {
    if (!selected) return
    if (!confirm(`Proforma ${selected.rechnungsnummer} wirklich löschen?`)) return
    deleteMut.mutate(selected.id)
  }

  const spalten: TableColumn<Rechnung>[] = [
    {
      key: 'datum',
      header: 'Datum',
      width: '7rem',
      verticalAlign: 'middle',
      // data-proforma-id: Ziel für das Scrollen bei Pfeiltasten-Navigation
      cell: (p) => <span data-proforma-id={p.id} className="text-muted-foreground tabular-nums">{formatDatum(p.datum)}</span>,
    },
    {
      key: 'nummer',
      header: 'Nummer',
      width: '1.4fr',
      verticalAlign: 'middle',
      cell: (p) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs text-muted-foreground">{p.rechnungsnummer ?? (p.ist_entwurf ? 'Entwurf' : '—')}</span>
          {(p.herkunft_angebot_nr ?? p.herkunft_auftrag_nr) && (
            <Badge size="sm" shape="rounded" variant="outline">aus {p.herkunft_angebot_nr ?? p.herkunft_auftrag_nr}</Badge>
          )}
          {p.ist_entwurf && <Badge size="sm" shape="rounded" variant="warning">Entwurf</Badge>}
        </div>
      ),
    },
    {
      key: 'kunde',
      header: 'Kunde',
      width: '1.2fr',
      verticalAlign: 'middle',
      cell: (p) => <span className="text-foreground">{p.kunde_name ?? p.partner_freitext ?? '—'}</span>,
    },
    {
      key: 'brutto',
      header: 'Brutto',
      hint: 'mit MwSt',
      width: '8rem',
      align: 'right',
      verticalAlign: 'middle',
      cell: (p) => <span className="font-medium text-foreground tabular-nums">{formatBetrag(parseFloat(p.brutto_gesamt as any) || 0)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      width: '9.5rem',
      verticalAlign: 'middle',
      cell: (p) => <ProformaStatusBadge p={p} />,
    },
  ]

  const anzahlOffen = (proformas ?? []).filter(p => !p.ist_entwurf && !p.rechnung_zu_proforma_id).length
  const anzahlAbgerechnet = (proformas ?? []).filter(p => !!p.rechnung_zu_proforma_id).length

  return (
    <div className="flex h-full">
      {/* Liste – Inhalt wie auf dem Dashboard begrenzt und ausgerichtet */}
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h2 className="text-5xl font-normal tracking-tight text-foreground">Proforma</h2>
              {filterId && (
                <Button variant="outline" size="sm" onClick={() => setFilterId(null)}>
                  Gefiltert <XIcon className="size-3.5" /> alle anzeigen
                </Button>
              )}
            </div>
            <Button size="lg" onClick={() => { setFormModus('neu'); setSelectedId(null) }}>
              + Neue Proforma
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                data-search-input
                placeholder="Nummer oder Kunde suchen…"
                value={suche}
                onChange={e => setSuche(e.target.value)}
                aria-label="Proformas durchsuchen"
                className="h-9 pl-9"
              />
            </div>
            <SegmentTabs<'alle' | Exclude<StatusFilter, ''>>
              value={statusFilter || 'alle'}
              onChange={(v) => setStatusFilter(v === 'alle' ? '' : v)}
              aria-label="Status"
              tabs={[
                { value: 'alle', label: 'Alle', icon: GridViewIcon },
                { value: 'offen', label: 'Offen', icon: Clock01Icon },
                { value: 'abgerechnet', label: 'Abgerechnet', icon: Tick02Icon },
                { value: 'entwurf', label: 'Entwurf', icon: PencilEdit02Icon },
              ]}
            />
          </div>
        </div>

        {/* Kennzahlen */}
        {(proformas?.length ?? 0) > 0 && (
          <div className="shrink-0 px-6 pb-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: 'Proformas', wert: String(proformas!.length) },
                { label: 'Offen', wert: String(anzahlOffen), farbe: 'text-amber-600 dark:text-amber-400' },
                { label: 'Abgerechnet', wert: String(anzahlAbgerechnet), farbe: 'text-emerald-600 dark:text-emerald-400' },
              ].map(k => (
                <TitleCard key={k.label} heading={k.label} headingAs="h2" contentClassName="px-4 py-3">
                  <p className={cn('text-2xl leading-none font-semibold tracking-tight tabular-nums', k.farbe ?? 'text-foreground')}>{k.wert}</p>
                </TitleCard>
              ))}
            </div>
          </div>
        )}

        {/* Tabelle */}
        <div ref={listContainerRef} tabIndex={0} className="flex-1 overflow-y-auto min-h-0 px-6 pb-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-sm">
          <DataTable<Rechnung>
            data={anzeigeProformas}
            columns={spalten}
            getRowId={(p) => String(p.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            onRowClick={(p) => { setSelectedId(p.id); setFormModus(null) }}
            getRowClassName={(p) => cn(selectedId === p.id && 'bg-muted hover:bg-muted')}
            emptyState={!proformas?.length ? (
              <div className="p-10 text-center">
                <p className="text-sm text-muted-foreground">Noch keine Proforma-Rechnungen vorhanden.</p>
                <p className="mt-1 text-sm text-muted-foreground/70">Klicke auf „+ Neue Proforma" oder erstelle eine aus einem Angebot.</p>
              </div>
            ) : (
              <div className="p-10 text-center">
                <p className="text-sm text-muted-foreground">Keine Proformas für diese Filter.</p>
                <Button variant="link" onClick={() => { setSuche(''); setStatusFilter('') }} className="mt-2">Filter zurücksetzen</Button>
              </div>
            )}
          />
        </div>
      </div>

      {/* Formular als eigene Karte rechts neben dem Seitenbereich */}
      {formModus && (
        <SeitenPanel breite={formularBreite}>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="px-6 pt-6 pb-2">
              <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
                <h3 className="text-2xl font-normal tracking-tight text-foreground">
                  {formModus === 'bearbeiten' ? 'Proforma bearbeiten' : 'Neue Proforma-Rechnung'}
                </h3>
                <ShadcnButton onClick={() => setFormModus(null)} variant="ghost" size="icon" aria-label="Schließen">
                  <XIcon />
                </ShadcnButton>
              </div>
            </div>
            <div className="p-6">
              <ProformaFormular
                key={`${formModus}-${selectedId ?? 'neu'}`}
                initial={formModus === 'bearbeiten' && selected ? selected : undefined}
                vorKundeId={formModus === 'neu' ? vorKundeId : undefined}
                onSpeichern={(id) => { setSelectedId(id); setFormModus(null) }}
                onAbbrechen={() => setFormModus(null)}
              />
            </div>
          </div>
        </SeitenPanel>
      )}

      {/* Detail-Panel nur bei Auswahl, als eigene Karte rechts neben dem Seitenbereich */}
      {!formModus && selected && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <ProformaDetail
              key={selected.id}
              proforma={selected}
              onEdit={() => setFormModus('bearbeiten')}
              onClose={() => setSelectedId(null)}
              onDelete={handleDelete}
            />
          </div>
        </SeitenPanel>
      )}
    </div>
  )
}
