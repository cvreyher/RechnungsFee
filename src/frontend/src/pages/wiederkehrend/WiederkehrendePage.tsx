import { useState, useEffect } from 'react'
import type React from 'react'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { useMxAuto } from '../../hooks/useAnsicht'
import { DateInput } from '../../components/DateInput'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams, useLocation } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  getVorlagen, createVorlage, updateVorlage, deleteVorlage, beendenVorlage,
  entwurfJetzt, preiseSynchronisieren, getKunden, getUstSaetze,
  getAuftraege, getUnternehmen, uploadVertragVorlage, deleteVertragVorlage,
  getVorlageRechnungen, pruefenWiederkehrend,
  type Rechnungsvorlage, type VorlageCreate, type EntwurfErgebnis,
  type ArtikelSuche, type Rechnung, type VorlageRechnungKompakt,
} from '../../api/client'
import { ArtikelAutocomplete } from '../../components/ArtikelAutocomplete'
import { SelectFeld } from '@/components/SelectFeld'
import { SegmentTabs } from '@/components/SegmentTabs'
import { Button } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table/components/table'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { TitleCard } from '@/components/card/components/title-card'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { StatusBadge } from '@/components/status-badge/components/status-badge'
import type { StatusBadgeAppearance } from '@/components/status-badge/types/status-badge'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { SeitenPanel } from '@/components/seiten-panel'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import {
  Attachment01Icon, Calendar01Icon, Calendar03Icon, Calendar04Icon, Cancel01Icon, CheckmarkCircle02Icon,
  Clock01Icon, Delete02Icon, File01Icon, GridViewIcon, Invoice01Icon, Loading03Icon, MinusSignIcon,
  PauseIcon, PencilEdit02Icon, PlusSignIcon, RefreshIcon, Search01Icon, StopCircleIcon, Task01Icon, Tick02Icon,
} from '@hugeicons/core-free-icons'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'

// ---------------------------------------------------------------------------
// Konstanten & Hilfsfunktionen
// ---------------------------------------------------------------------------

const INTERVALL_LABEL: Record<string, string> = {
  monatlich: 'Monatlich',
  quartalsweise: 'Quartalsweise',
  jaehrlich: 'Jährlich',
}

const INTERVALL_ICON: Record<string, IconSvgElement> = {
  monatlich: Calendar03Icon,
  quartalsweise: Calendar01Icon,
  jaehrlich: Calendar04Icon,
}

const FORM_EINGABE =
  'h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

/** Eingabe in einer Tabellenzelle: randlos, erst beim Fokus sichtbar umrandet. */
const FORM_ZELLE =
  'w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

type EingabeModus = 'netto' | 'brutto'
type AktivFilter = '' | 'aktiv' | 'pausiert' | 'beendet'

function fmt(iso: string) {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function heuteIso() {
  return new Date().toISOString().slice(0, 10)
}

function formatEuro(n: number) {
  return `${n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
}

function vorlageBrutto(vorlage: Rechnungsvorlage) {
  return vorlage.positionen.reduce((s, p) => {
    const n = parseFloat(p.netto || '0')
    const u = parseFloat(p.ust_satz || '0')
    return s + parseFloat(p.menge || '1') * n * (1 + u / 100)
  }, 0)
}

function VorlageStatusBadge({ vorlage }: { vorlage: Rechnungsvorlage }) {
  if (vorlage.beendet)
    return <StatusBadge label="Beendet" appearance={{ variant: 'secondary', icon: StopCircleIcon }} />
  if (!vorlage.aktiv)
    return <StatusBadge label="Pausiert" appearance={{ variant: 'warning', icon: PauseIcon }} />
  return <StatusBadge label="Aktiv" appearance={{ variant: 'success', icon: Tick02Icon, square: true }} />
}

function IntervallBadge({ intervall, size = 'default' }: { intervall: string; size?: 'sm' | 'default' }) {
  return (
    <Badge size={size} shape="rounded" variant="outline">
      <HugeiconsIcon icon={INTERVALL_ICON[intervall] ?? Calendar03Icon} strokeWidth={1.75} />
      {INTERVALL_LABEL[intervall] ?? intervall}
    </Badge>
  )
}

/** Abschnitt im Formular/Detail - wie im Artikel-/Rechnungsformular */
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

// ---------------------------------------------------------------------------
// Positions-Typen & Berechnungen
// ---------------------------------------------------------------------------

interface PositionEntwurf {
  beschreibung: string
  menge: string
  einheit: string
  einzelpreis: string
  ust_satz: string
  artikel_id: number | null
}

function leerPosition(defaultSatz = '19'): PositionEntwurf {
  return { beschreibung: '', menge: '1', einheit: 'Stk.', einzelpreis: '', ust_satz: defaultSatz, artikel_id: null }
}

function nettoProStueck(pos: PositionEntwurf, modus: EingabeModus): number {
  const ep = parseFloat(pos.einzelpreis.replace(',', '.')) || 0
  const ust = parseFloat(pos.ust_satz) || 0
  return modus === 'brutto' ? ep / (1 + ust / 100) : ep
}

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

function berechneGesamt(positionen: PositionEntwurf[], modus: EingabeModus) {
  return positionen.reduce((acc, p) => {
    const menge = parseFloat(p.menge) || 0
    const netto = nettoProStueck(p, modus) * menge
    const ust = (netto * (parseFloat(p.ust_satz) || 0)) / 100
    return { netto: acc.netto + netto, ust: acc.ust + ust, brutto: acc.brutto + netto + ust }
  }, { netto: 0, ust: 0, brutto: 0 })
}

// ---------------------------------------------------------------------------
// Positionen-Tabelle
// ---------------------------------------------------------------------------

function PositionenTabelle({
  positionen, onChange, ustSaetze, onArtikelWahl, eingabeModus, sperreUstAufNull = false,
}: {
  positionen: PositionEntwurf[]
  onChange: (p: PositionEntwurf[]) => void
  ustSaetze: { satz: string }[]
  onArtikelWahl: (i: number, a: ArtikelSuche) => void
  eingabeModus: EingabeModus
  sperreUstAufNull?: boolean
}) {
  function update(i: number, field: keyof PositionEntwurf, val: string | number | null) {
    onChange(positionen.map((p, idx) => idx === i ? { ...p, [field]: val } : p))
  }

  // Während der Bearbeitung den vollen eingegebenen/exakten Wert zeigen, sonst gerundet auf
  // 2 Nachkommastellen (nur die Anzeige - der Wert selbst bleibt für die Berechnung exakt).
  const [editingPreisIdx, setEditingPreisIdx] = useState<number | null>(null)

  const gesamt = berechneGesamt(positionen, eingabeModus)

  return (
    <div className="flex flex-col gap-3">
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead className="px-3">Beschreibung</TableHead>
            <TableHead className="w-24 px-3 text-right">Menge</TableHead>
            <TableHead className="w-20 px-3">Einheit</TableHead>
            <TableHead className="w-24 px-3 text-right" title={eingabeModus === 'netto' ? 'ohne MwSt' : 'mit MwSt'}>
              {eingabeModus === 'netto' ? 'Netto (€)' : 'Brutto (€)'}
            </TableHead>
            <TableHead className="w-24 px-3 text-right">USt</TableHead>
            <TableHead className="w-10 px-2"><span className="sr-only">Aktionen</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {positionen.map((pos, i) => (
            <TableRow key={i}>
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
                  <Button type="button" tabIndex={-1}
                    onClick={() => update(i, 'menge', adjustMenge(pos.menge, -stepFuerEinheit(pos.einheit)))}
                    aria-label="Menge verringern"
                    variant="ghost-muted" size="icon-xs" className="shrink-0">
                    <HugeiconsIcon icon={MinusSignIcon} size={12} />
                  </Button>
                  <input value={pos.menge} onChange={e => update(i, 'menge', e.target.value)}
                    type="text" aria-label="Menge" className={cn(FORM_ZELLE, 'w-10 px-1 text-center')} />
                  <Button type="button" tabIndex={-1}
                    onClick={() => update(i, 'menge', adjustMenge(pos.menge, +stepFuerEinheit(pos.einheit)))}
                    aria-label="Menge erhöhen"
                    variant="ghost-muted" size="icon-xs" className="shrink-0">
                    <HugeiconsIcon icon={PlusSignIcon} size={12} />
                  </Button>
                </div>
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                <input value={pos.einheit} onChange={e => update(i, 'einheit', e.target.value)}
                  placeholder="Stk." aria-label="Einheit" className={FORM_ZELLE} />
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                <input
                  value={editingPreisIdx === i ? pos.einzelpreis : formatPreis(pos.einzelpreis)}
                  onChange={e => onChange(positionen.map((p, idx) =>
                    idx === i ? { ...p, einzelpreis: e.target.value, artikel_id: null } : p))}
                  onFocus={() => setEditingPreisIdx(i)}
                  onBlur={() => setEditingPreisIdx(null)}
                  aria-label={eingabeModus === 'netto' ? 'Nettopreis' : 'Bruttopreis'}
                  type="text" placeholder="0,00" className={cn(FORM_ZELLE, 'text-right tabular-nums')} />
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5">
                {sperreUstAufNull ? (
                  <div className="px-1 text-right text-xs text-muted-foreground" title="0 % (§19)">§19</div>
                ) : (
                  <SelectFeld value={pos.ust_satz} onChange={e => update(i, 'ust_satz', e.target.value)}
                    aria-label="USt-Satz"
                    className="h-7 w-full text-xs">
                    {ustSaetze.map(u => (
                      <option key={u.satz} value={u.satz}>{u.satz} %</option>
                    ))}
                  </SelectFeld>
                )}
              </TableCell>
              <TableCell className="h-auto px-2 py-1.5 text-center">
                {positionen.length > 1 && (
                  <Button type="button" variant="ghost-muted" size="icon-xs" aria-label="Position entfernen"
                    onClick={() => onChange(positionen.filter((_, idx) => idx !== i))}
                    className="hover:text-destructive">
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
        <div className="flex items-baseline justify-between gap-4 text-muted-foreground">
          <span title="ohne MwSt">Netto{eingabeModus === 'brutto' && <span> (berechnet)</span>}</span>
          <span className="text-foreground tabular-nums">{gesamt.netto.toFixed(2).replace('.', ',')} €</span>
        </div>
        <div className="flex items-baseline justify-between gap-4 text-muted-foreground">
          <span>USt</span>
          <span className="text-foreground tabular-nums">{gesamt.ust.toFixed(2).replace('.', ',')} €</span>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-border pt-2">
          <span className="font-medium text-foreground" title="mit MwSt">Brutto</span>
          <span className="text-lg font-semibold tracking-tight text-foreground tabular-nums">{gesamt.brutto.toFixed(2).replace('.', ',')} €</span>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Formular
// ---------------------------------------------------------------------------

function VorlageFormular({
  initial,
  isSaving,
  onSpeichern,
  onAbbrechen,
  auftraegeAktiv = false,
  auftraege = [],
  defaultAuftragId,
  defaultAuftrag,
  onVertragUpload,
  onVertragDelete,
  isVertragUploading = false,
}: {
  initial?: Rechnungsvorlage
  isSaving: boolean
  onSpeichern: (data: VorlageCreate) => void
  onAbbrechen: () => void
  auftraegeAktiv?: boolean
  auftraege?: Rechnung[]
  defaultAuftragId?: number
  defaultAuftrag?: Rechnung
  onVertragUpload?: (file: File) => void
  onVertragDelete?: () => void
  isVertragUploading?: boolean
}) {
  const { data: kunden } = useQuery({ queryKey: ['kunden'], queryFn: getKunden })
  const { data: ustSaetze } = useQuery({ queryKey: ['ust-saetze'], queryFn: getUstSaetze })
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  // §19 UStG: wiederkehrende Rechnungen sind immer Ausgangsrechnungen (typ="ausgang" in
  // api/wiederkehrend.py::_erstelle_entwurf()) - wie bei Angebot/Auftrag/Proforma/Rechnung
  // darf hier nie mit einem echten USt-Satz gerechnet werden (Issue #400).
  const istKleinunternehmer = unternehmen?.ist_kleinunternehmer ?? false

  const ustSaetzeListe = ustSaetze?.filter(u => u.ist_aktiv) ?? []
  const defaultSatz = istKleinunternehmer
    ? '0'
    : (ustSaetze?.find(u => u.ist_default)?.satz
        ?? ustSaetze?.find(u => parseFloat(u.satz) === 19)?.satz
        ?? '19')

  const [bezeichnung, setBezeichnung] = useState(() => {
    if (initial?.bezeichnung) return initial.bezeichnung
    if (defaultAuftrag) return `${defaultAuftrag.rechnungsnummer ?? ''} – Wiederkehrend`.trimStart()
    return ''
  })
  const [intervall, setIntervall] = useState(initial?.intervall ?? 'monatlich')
  const [naechstesDatum, setNaechstesDatum] = useState(initial?.naechstes_datum ?? heuteIso())
  const [aktiv, setAktiv] = useState(initial?.aktiv ?? true)
  const [kundeId, setKundeId] = useState(() => {
    if (initial?.kunde_id) return String(initial.kunde_id)
    if (defaultAuftrag?.kunde_id) return String(defaultAuftrag.kunde_id)
    return ''
  })
  const [zahlungsziel, setZahlungsziel] = useState(initial?.zahlungsziel_tage ? String(initial.zahlungsziel_tage) : '')
  const [notizen, setNotizen] = useState(initial?.notizen ?? '')
  const [auftragId, setAuftragId] = useState(() => {
    if (initial?.auftrag_id) return String(initial.auftrag_id)
    if (defaultAuftragId) return String(defaultAuftragId)
    if (defaultAuftrag?.id) return String(defaultAuftrag.id)
    return ''
  })
  const [eingabeModus, setEingabeModus] = useState<EingabeModus>('netto')
  const [fehler, setFehler] = useState<string | null>(null)

  const [positionen, setPositionen] = useState<PositionEntwurf[]>(() => {
    if (initial?.positionen?.length) {
      return initial.positionen.map(p => ({
        beschreibung: p.beschreibung,
        menge: String(p.menge),
        einheit: p.einheit,
        einzelpreis: String(p.netto),
        ust_satz: String(p.ust_satz),
        artikel_id: p.artikel_id ?? null,
      }))
    }
    if (defaultAuftrag?.positionen?.length) {
      return defaultAuftrag.positionen.map(p => ({
        beschreibung: p.beschreibung,
        menge: String(p.menge),
        einheit: p.einheit,
        einzelpreis: String(p.netto),
        ust_satz: String(p.ust_satz),
        artikel_id: p.artikel_id ?? null,
      }))
    }
    return [leerPosition()]
  })

  // Gewerbekunde → Netto, Privatkunde → Brutto
  useEffect(() => {
    if (!kundeId || !kunden) return
    const k = kunden.find(k => String(k.id) === kundeId)
    if (k) setEingabeModus(k.firmenname?.trim() ? 'netto' : 'brutto')
  }, [kundeId, kunden])

  // Default-USt setzen sobald Sätze geladen sind
  useEffect(() => {
    if (!ustSaetze?.length || initial) return
    setPositionen(prev => prev.map(p =>
      p.einzelpreis === '' ? { ...p, ust_satz: defaultSatz } : p
    ))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ustSaetze])

  function fillPositionFromArtikel(i: number, a: ArtikelSuche) {
    const ust_satz = istKleinunternehmer
      ? '0'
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

  function handleSpeichern() {
    if (!bezeichnung.trim()) { setFehler('Bezeichnung ist erforderlich.'); return }
    if (!naechstesDatum) { setFehler('Datum ist erforderlich.'); return }
    setFehler(null)

    onSpeichern({
      bezeichnung: bezeichnung.trim(),
      intervall: intervall as VorlageCreate['intervall'],
      naechstes_datum: naechstesDatum,
      aktiv,
      kunde_id: kundeId ? parseInt(kundeId) : null,
      auftrag_id: auftragId ? parseInt(auftragId) : null,
      zahlungsziel_tage: zahlungsziel ? parseInt(zahlungsziel) : null,
      notizen: notizen.trim() || null,
      positionen: positionen
        .filter(p => p.beschreibung.trim())
        .map(p => ({
          beschreibung: p.beschreibung.trim(),
          menge: String(parseMenge(p.menge)),
          einheit: p.einheit || 'Stk.',
          netto: String(nettoProStueck(p, eingabeModus)),
          ust_satz: String(parseFloat(p.ust_satz) || 0),
          artikel_id: p.artikel_id ?? null,
          kategorie_id: null,
        })),
    })
  }

  return (
    <form onSubmit={e => e.preventDefault()} className="flex flex-col gap-7">
      <Abschnitt titel="Allgemein">
        <Field>
          <FieldLabel htmlFor="vorlage-bezeichnung">Bezeichnung *</FieldLabel>
          <Input
            id="vorlage-bezeichnung"
            value={bezeichnung}
            onChange={e => setBezeichnung(e.target.value)}
            placeholder="z. B. Webhosting Muster GmbH"
            className="h-9"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel>Intervall *</FieldLabel>
            <SelectFeld value={intervall} onChange={e => setIntervall(e.target.value as 'monatlich' | 'quartalsweise' | 'jaehrlich')} className="w-full">
              <option value="monatlich">Monatlich</option>
              <option value="quartalsweise">Quartalsweise</option>
              <option value="jaehrlich">Jährlich</option>
            </SelectFeld>
          </Field>
          <Field>
            <FieldLabel>Erster / nächster Entwurf *</FieldLabel>
            <DateInput
              value={naechstesDatum}
              onChange={setNaechstesDatum}
              className={FORM_EINGABE}
            />
          </Field>
        </div>
      </Abschnitt>

      <Abschnitt titel="Rechnung">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel>Kunde</FieldLabel>
            <SelectFeld value={kundeId} onChange={e => setKundeId(e.target.value)} className="w-full">
              <option value="">— Kein Kunde —</option>
              {kunden?.map(k => (
                <option key={k.id} value={k.id}>
                  {k.firmenname || [k.vorname, k.nachname].filter(Boolean).join(' ')}
                </option>
              ))}
            </SelectFeld>
          </Field>
          <Field>
            <FieldLabel htmlFor="vorlage-zahlungsziel">Zahlungsziel (Tage)</FieldLabel>
            <Input
              id="vorlage-zahlungsziel"
              type="number"
              value={zahlungsziel}
              onChange={e => setZahlungsziel(e.target.value)}
              placeholder="Unternehmens-Standard"
              className="h-9 tabular-nums"
            />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="vorlage-notizen">Notizen</FieldLabel>
          <Textarea
            id="vorlage-notizen"
            value={notizen}
            onChange={e => setNotizen(e.target.value)}
            rows={2}
            className="min-h-16 resize-none"
            placeholder="Erscheint als Fußtext auf der Rechnung"
          />
        </Field>

        {auftraegeAktiv && (
          <Field>
            <FieldLabel>Auftrag verknüpfen</FieldLabel>
            <SelectFeld value={auftragId} onChange={e => setAuftragId(e.target.value)} className="w-full">
              <option value="">— Kein Auftrag —</option>
              {auftraege.map(a => (
                <option key={a.id} value={a.id}>
                  {a.rechnungsnummer} · {a.kunde_name ?? ''}
                </option>
              ))}
            </SelectFeld>
            {auftragId && (
              <FieldDescription>
                Der Auftrag wird auf „Laufend" gesetzt, solange diese Vorlage aktiv ist.
              </FieldDescription>
            )}
          </Field>
        )}
      </Abschnitt>

      {initial && (
        <Abschnitt titel="Vertragsdokument (PDF)">
          {initial.beleg_name ? (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
              <HugeiconsIcon icon={File01Icon} size={16} className="shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate text-sm text-foreground">{initial.beleg_name}</span>
              <Button type="button" variant="ghost" size="xs" onClick={onVertragDelete}
                disabled={isVertragUploading}
                className="shrink-0 text-destructive">
                Entfernen
              </Button>
            </div>
          ) : (
            <label className={cn(
              'flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 transition-colors hover:border-ring hover:bg-muted/40',
              isVertragUploading && 'pointer-events-none opacity-50',
            )}>
              <HugeiconsIcon icon={Attachment01Icon} size={20} className="shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {isVertragUploading ? 'Wird hochgeladen…' : 'Vertragsdokument hochladen'}
                </p>
                <p className="text-xs text-muted-foreground">PDF, JPG, PNG – max. 20 MB</p>
              </div>
              <input
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) onVertragUpload?.(f) }}
              />
            </label>
          )}
        </Abschnitt>
      )}

      <Abschnitt
        titel="Positionen"
        aktion={
          <div className="flex items-center gap-2">
            {!istKleinunternehmer && (
              <Button type="button" variant="link" size="xs"
                onClick={() => setEingabeModus(eingabeModus === 'netto' ? 'brutto' : 'netto')}
                title={eingabeModus === 'netto' ? 'mit MwSt' : 'ohne MwSt'}>
                {eingabeModus === 'netto' ? 'Brutto eingeben' : 'Netto eingeben'}
              </Button>
            )}
            <Button type="button" variant="outline" size="xs"
              onClick={() => setPositionen(prev => [...prev, leerPosition(defaultSatz)])}>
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
          sperreUstAufNull={istKleinunternehmer}
        />
      </Abschnitt>

      <label htmlFor="vorlage-aktiv" className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/40 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5">
        <Checkbox
          id="vorlage-aktiv"
          className="mt-0.5"
          checked={aktiv}
          onCheckedChange={c => setAktiv(c === true)}
        />
        <span>
          <span className="block text-sm font-medium text-foreground">Vorlage aktiv</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">Automatisch Entwürfe erstellen</span>
        </span>
      </label>

      {fehler && <p className="text-sm text-destructive">{fehler}</p>}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button type="button" variant="ghost" size="lg" onClick={onAbbrechen}>
          Abbrechen
        </Button>
        <Button type="button" size="lg" onClick={handleSpeichern} loading={isSaving}
          className="flex-1">
          {initial ? 'Speichern' : 'Vorlage erstellen'}
        </Button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel – generierte Rechnungen
// ---------------------------------------------------------------------------

const ZS_BADGE: Record<string, { label: string; appearance: StatusBadgeAppearance }> = {
  offen:          { label: 'Offen',          appearance: { variant: 'info', icon: Clock01Icon } },
  bezahlt:        { label: 'Bezahlt',        appearance: { variant: 'success', icon: Tick02Icon, square: true } },
  teilbezahlt:    { label: 'Teilbezahlt',    appearance: { variant: 'warning', icon: Loading03Icon } },
  teilweise:      { label: 'Teilbezahlt',    appearance: { variant: 'warning', icon: Loading03Icon } },
  ueberfaellig:   { label: 'Überfällig',     appearance: { variant: 'destructive', icon: Clock01Icon } },
  uneinbringlich: { label: 'Uneinbringlich', appearance: { variant: 'secondary', icon: MinusSignIcon } },
}

type VorlagePosition = Rechnungsvorlage['positionen'][number]

const positionsSpalten: TableColumn<VorlagePosition>[] = [
  {
    key: 'beschreibung',
    header: 'Beschreibung',
    verticalAlign: 'middle',
    cell: (p) => <span className="whitespace-pre-wrap text-foreground">{p.beschreibung}</span>,
  },
  {
    key: 'menge',
    header: 'Menge',
    width: '6rem',
    align: 'right',
    verticalAlign: 'middle',
    cell: (p) => <span className="text-muted-foreground tabular-nums">{parseFloat(p.menge || '0').toLocaleString('de-DE', { maximumFractionDigits: 3 })} {p.einheit}</span>,
  },
  {
    key: 'netto',
    header: 'Netto',
    hint: 'Einzelpreis ohne MwSt',
    width: '7rem',
    align: 'right',
    verticalAlign: 'middle',
    cell: (p) => <span className="font-medium text-foreground tabular-nums">{formatEuro(parseFloat(p.netto || '0'))}</span>,
  },
]

function VorlageDetail({
  vorlage,
  onClose,
  onBearbeiten,
  onBeenden,
  onLoeschen,
  onEntwurfJetzt,
  onPreisSync,
  entwurfLaeuft,
  syncLaeuft,
}: {
  vorlage: Rechnungsvorlage
  onClose: () => void
  onBearbeiten: () => void
  onBeenden: () => void
  onLoeschen: () => void
  onEntwurfJetzt: () => void
  onPreisSync: () => void
  entwurfLaeuft: boolean
  syncLaeuft: boolean
}) {
  const navigate = useNavigate()
  const { data: rechnungen = [], isLoading } = useQuery({
    queryKey: ['vorlage-rechnungen', vorlage.id],
    queryFn: () => getVorlageRechnungen(vorlage.id),
  })

  const gesamt = rechnungen.reduce((s, r) => s + parseFloat(r.brutto_gesamt || '0'), 0)
  const kannLoeschen = (vorlage.erstellte_rechnungen === 0) && !vorlage.auftrag_id && !vorlage.beleg_id

  const rechnungsSpalten: TableColumn<VorlageRechnungKompakt>[] = [
    {
      key: 'datum',
      header: 'Datum',
      width: '6.5rem',
      verticalAlign: 'middle',
      cell: (r) => <span className="text-muted-foreground tabular-nums">{fmt(r.datum)}</span>,
    },
    {
      key: 'nummer',
      header: 'Nummer',
      verticalAlign: 'middle',
      cell: (r) => <span className="font-mono text-xs text-muted-foreground">{r.rechnungsnummer ?? '—'}</span>,
    },
    {
      key: 'brutto',
      header: 'Brutto',
      hint: 'mit MwSt',
      width: '7rem',
      align: 'right',
      verticalAlign: 'middle',
      cell: (r) => <span className="font-medium text-foreground tabular-nums">{formatEuro(parseFloat(r.brutto_gesamt || '0'))}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      width: '8.5rem',
      verticalAlign: 'middle',
      cell: (r) => {
        if (r.ist_entwurf) return <StatusBadge label="Entwurf" appearance={{ variant: 'warning', icon: PencilEdit02Icon }} />
        const zs = ZS_BADGE[r.zahlungsstatus ?? 'offen'] ?? ZS_BADGE.offen
        return <StatusBadge label={zs.label} appearance={zs.appearance} />
      },
    },
  ]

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
          <h3 className="min-w-0 truncate text-2xl font-normal tracking-tight text-foreground" title={vorlage.bezeichnung}>{vorlage.bezeichnung}</h3>
          {!vorlage.beendet && (
            <Button variant="outline" size="sm" onClick={onBearbeiten} className="shrink-0">Bearbeiten</Button>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {INTERVALL_LABEL[vorlage.intervall]} · {vorlage.kunde_name ?? 'Kein Kunde'}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <VorlageStatusBadge vorlage={vorlage} />
          <IntervallBadge intervall={vorlage.intervall} />
          {vorlage.auftrag_nr && (
            <Badge shape="rounded" variant="info">
              <HugeiconsIcon icon={Task01Icon} strokeWidth={1.75} />
              {vorlage.auftrag_nr}
            </Badge>
          )}
          {vorlage.beleg_name && (
            <Badge shape="rounded" variant="secondary">
              <HugeiconsIcon icon={File01Icon} strokeWidth={1.75} />
              Vertrag hinterlegt
            </Badge>
          )}
        </div>
      </div>

      {/* Inhalt */}
      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-5">
        {/* Statistik */}
        <div className="grid grid-cols-2 gap-3">
          <TitleCard heading="Erstellt" headingAs="h2" contentClassName="px-4 py-3">
            <p className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">{vorlage.erstellte_rechnungen}×</p>
          </TitleCard>
          <TitleCard heading="Gesamtumsatz" headingAs="h2" contentClassName="px-4 py-3">
            <p className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">{formatEuro(gesamt)}</p>
          </TitleCard>
        </div>

        <InstrumentModule variant="table-compact" eyebrow="Details" bodyClassName="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Nächster Entwurf</span>
            <span className="text-foreground tabular-nums">{fmt(vorlage.naechstes_datum)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground" title="mit MwSt">Betrag (ca. brutto)</span>
            <span className="font-medium text-foreground tabular-nums">{formatEuro(vorlageBrutto(vorlage))}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Letzte Erstellung</span>
            <span className="text-foreground tabular-nums">{vorlage.letzte_erstellung ? fmt(vorlage.letzte_erstellung) : '—'}</span>
          </div>
          {vorlage.zahlungsziel_tage != null && (
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">Zahlungsziel</span>
              <span className="text-foreground">{vorlage.zahlungsziel_tage} Tage</span>
            </div>
          )}
          {vorlage.notizen && (
            <div className="flex justify-between gap-4">
              <span className="shrink-0 text-muted-foreground">Notizen</span>
              <span className="text-right whitespace-pre-wrap text-foreground">{vorlage.notizen}</span>
            </div>
          )}
        </InstrumentModule>

        {vorlage.positionen.length > 0 && (
          <Abschnitt titel={`Positionen (${vorlage.positionen.length})`}>
            <DataTable<VorlagePosition>
              data={vorlage.positionen}
              columns={positionsSpalten}
              getRowId={(_, i) => String(i)}
              rowSizing="content"
              autoHeight
              height={120}
            />
          </Abschnitt>
        )}

        <Abschnitt titel="Generierte Rechnungen">
          <DataTable<VorlageRechnungKompakt>
            data={rechnungen}
            columns={rechnungsSpalten}
            getRowId={(r) => String(r.id)}
            rowSizing="content"
            autoHeight
            height={160}
            loading={isLoading}
            onRowClick={(r) => navigate(`/rechnungen?id=${r.id}`)}
            emptyState={<p className="p-5 text-center text-sm text-muted-foreground">Noch keine Rechnungen erstellt.</p>}
          />
        </Abschnitt>
      </div>

      {/* Fuß – Aktionen */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border px-5 py-3">
        <Button variant="outline" size="sm" onClick={onEntwurfJetzt} disabled={vorlage.beendet} loading={entwurfLaeuft}>
          <HugeiconsIcon icon={Invoice01Icon} size={16} />
          RE-Entwurf jetzt erstellen
        </Button>
        <Button variant="outline" size="sm" onClick={onPreisSync} loading={syncLaeuft} title="Artikel-Preise auf aktuellen Stand bringen">
          <HugeiconsIcon icon={RefreshIcon} size={16} />
          Preise sync
        </Button>
        <div className="ms-auto flex items-center gap-2">
          {!vorlage.beendet && (
            <Button variant="ghost-muted" size="sm" onClick={onBeenden}>
              <HugeiconsIcon icon={StopCircleIcon} size={16} />
              Beenden
            </Button>
          )}
          {kannLoeschen && (
            <Button variant="ghost" size="sm" onClick={onLoeschen} className="text-destructive">
              <HugeiconsIcon icon={Delete02Icon} size={16} />
              Löschen
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hauptseite
// ---------------------------------------------------------------------------

export function WiederkehrendePage() {
  const qc = useQueryClient()
  const mxAuto = useMxAuto()
  const detailBreite = useDetailBreite('wiederkehrend', 512, 'w-[32rem]')
  const formularBreite = useDetailBreite('wiederkehrend-formular', 720, 'flex-[2]')
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const [formModus, setFormModus] = useState<'neu' | number | null>(null)
  const [selId, setSelId] = useState<number | null>(null)
  const [defaultAuftragId, setDefaultAuftragId] = useState<number | undefined>()
  const [defaultAuftrag, setDefaultAuftrag] = useState<Rechnung | undefined>()
  const [letzterEntwurf, setLetzterEntwurf] = useState<EntwurfErgebnis | null>(null)
  const [suche, setSuche] = useState('')
  const [intervallFilter, setIntervallFilter] = useState('')
  const [aktivFilter, setAktivFilter] = useState<AktivFilter>('')
  const [bestaetigung, setBestaetigung] = useState<{ art: 'loeschen' | 'beenden'; id: number; bezeichnung: string } | null>(null)

  // Navigation von AuftraegePage: Auftrag-Daten vorausfüllen
  useEffect(() => {
    const stateAuftrag = (location.state as any)?.auftrag as Rechnung | undefined
    if (stateAuftrag) {
      setDefaultAuftrag(stateAuftrag)
      setDefaultAuftragId(stateAuftrag.id)
      setFormModus('neu')
      return
    }
    // Fallback: ?auftrag_id=X per URL-Param
    const aid = searchParams.get('auftrag_id')
    if (aid) {
      const id = parseInt(aid, 10)
      if (!isNaN(id)) { setDefaultAuftragId(id); setFormModus('neu') }
      setSearchParams({}, { replace: true })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { data: vorlagen = [], isLoading } = useQuery({
    queryKey: ['wiederkehrend'],
    queryFn: getVorlagen,
  })

  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  const { data: auftraege = [] } = useQuery({
    queryKey: ['auftraege'],
    queryFn: getAuftraege,
    enabled: !!unternehmen?.auftraege_aktiv,
  })

  const vorlagenGefiltert = vorlagen.filter(v => {
    if (intervallFilter && v.intervall !== intervallFilter) return false
    if (aktivFilter === 'aktiv' && (!v.aktiv || v.beendet)) return false
    if (aktivFilter === 'pausiert' && (v.aktiv || v.beendet)) return false
    if (aktivFilter === 'beendet' && !v.beendet) return false
    if (aktivFilter === '' && v.beendet) return false  // beendet standardmäßig ausblenden
    if (suche) {
      const q = suche.toLowerCase()
      return v.bezeichnung.toLowerCase().includes(q) || (v.kunde_name ?? '').toLowerCase().includes(q)
    }
    return true
  })

  const createMut = useMutation({
    mutationFn: createVorlage,
    onSuccess: (vorlage) => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      setFormModus(null)
      toast.success(`Vorlage „${vorlage.bezeichnung}“ angelegt`)
      // Sofort prüfen ob ein Entwurf fällig ist (naechstes_datum <= heute)
      if (vorlage.aktiv) {
        pruefenWiederkehrend().then(ergebnisse => {
          if (ergebnisse.length > 0) {
            setLetzterEntwurf(ergebnisse[ergebnisse.length - 1])
            qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
            qc.invalidateQueries({ queryKey: ['rechnungen'] })
          }
        }).catch(() => {})
      }
    },
    onError: (e: any) => toast.error('Vorlage konnte nicht angelegt werden', { description: e?.message }),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: VorlageCreate }) => updateVorlage(id, data),
    onSuccess: (vorlage) => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      setFormModus(null)
      toast.success(`Vorlage „${vorlage.bezeichnung}“ gespeichert`)
      if (vorlage.aktiv) {
        pruefenWiederkehrend().then(ergebnisse => {
          if (ergebnisse.length > 0) {
            setLetzterEntwurf(ergebnisse[ergebnisse.length - 1])
            qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
            qc.invalidateQueries({ queryKey: ['rechnungen'] })
          }
        }).catch(() => {})
      }
    },
    onError: (e: any) => toast.error('Vorlage konnte nicht gespeichert werden', { description: e?.message }),
  })

  const deleteMut = useMutation({
    mutationFn: deleteVorlage,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wiederkehrend'] }); setSelId(null); toast.success('Vorlage gelöscht') },
    onError: (e: any) => toast.error('Vorlage konnte nicht gelöscht werden', { description: e?.message }),
  })

  const beendenMut = useMutation({
    mutationFn: beendenVorlage,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      setSelId(null)
      toast.success('Vorlage beendet')
    },
    onError: (e: any) => toast.error('Vorlage konnte nicht beendet werden', { description: e?.message }),
  })

  const entwurfMut = useMutation({
    mutationFn: entwurfJetzt,
    onSuccess: (ergebnis) => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      setLetzterEntwurf(ergebnis)
    },
    onError: (e: any) => toast.error('Rechnungsentwurf konnte nicht erstellt werden', { description: e?.message }),
  })

  const syncMut = useMutation({
    mutationFn: preiseSynchronisieren,
    onSuccess: (vorlage) => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      toast.success(`Preise der Vorlage „${vorlage.bezeichnung}“ synchronisiert`)
    },
    onError: (e: any) => toast.error('Preise konnten nicht synchronisiert werden', { description: e?.message }),
  })

  const vertragUploadMut = useMutation({
    mutationFn: ({ id, datei }: { id: number; datei: File }) => uploadVertragVorlage(id, datei),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      toast.success('Vertrag hochgeladen')
    },
    onError: (e: any) => toast.error('Vertrag konnte nicht hochgeladen werden', { description: e?.message }),
  })

  const vertragDeleteMut = useMutation({
    mutationFn: (id: number) => deleteVertragVorlage(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wiederkehrend'] })
      toast.success('Vertrag entfernt')
    },
    onError: (e: any) => toast.error('Vertrag konnte nicht entfernt werden', { description: e?.message }),
  })

  function handleSave(data: VorlageCreate) {
    if (formModus === 'neu') createMut.mutate(data)
    else if (typeof formModus === 'number') updateMut.mutate({ id: formModus, data })
  }

  function handleLoeschen(id: number, bezeichnung: string) {
    setBestaetigung({ art: 'loeschen', id, bezeichnung })
  }

  function handleBeenden(id: number, bezeichnung: string) {
    setBestaetigung({ art: 'beenden', id, bezeichnung })
  }

  function bestaetigen() {
    if (!bestaetigung) return
    if (bestaetigung.art === 'loeschen') deleteMut.mutate(bestaetigung.id)
    else beendenMut.mutate(bestaetigung.id)
    setBestaetigung(null)
  }

  const editVorlage = typeof formModus === 'number' ? vorlagen.find(v => v.id === formModus) : undefined

  const selVorlage = selId != null ? vorlagen.find(v => v.id === selId) ?? null : null

  const anzahlAktiv = vorlagenGefiltert.filter(v => v.aktiv && !v.beendet).length
  const naechsterTermin = vorlagenGefiltert
    .filter(v => v.aktiv && !v.beendet)
    .map(v => v.naechstes_datum)
    .sort()[0]

  const spalten: TableColumn<Rechnungsvorlage>[] = [
    {
      key: 'bezeichnung',
      header: 'Bezeichnung',
      width: '1.6fr',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (v) => v.bezeichnung.toLowerCase(),
      cell: (v) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{v.bezeichnung}</span>
            {v.auftrag_nr && <Badge size="sm" shape="rounded" variant="info">{v.auftrag_nr}</Badge>}
            {v.beleg_name && <Badge size="sm" shape="rounded" variant="secondary">Vertrag</Badge>}
          </div>
          {v.positionen.length > 0 && (
            <span className="block truncate text-[11px] text-muted-foreground">
              {v.positionen.length} Position{v.positionen.length !== 1 ? 'en' : ''} · {v.positionen[0].beschreibung.split('\n')[0]}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'kunde',
      header: 'Kunde',
      width: '1.1fr',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 2,
      sortValue: (v) => (v.kunde_name ?? '').toLowerCase(),
      cell: (v) => v.kunde_name
        ? <span className="text-foreground">{v.kunde_name}</span>
        : <span className="text-muted-foreground/60">Kein Kunde</span>,
    },
    {
      key: 'intervall',
      header: 'Intervall',
      width: '8.5rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 3,
      sortValue: (v) => INTERVALL_LABEL[v.intervall] ?? v.intervall,
      cell: (v) => <IntervallBadge intervall={v.intervall} />,
    },
    {
      key: 'naechstes_datum',
      header: 'Nächster',
      hint: 'Datum des nächsten Rechnungsentwurfs',
      width: '7rem',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (v) => v.naechstes_datum,
      cell: (v) => <span className="text-muted-foreground tabular-nums">{fmt(v.naechstes_datum)}</span>,
    },
    {
      key: 'betrag',
      header: 'Betrag',
      hint: 'ca. brutto, mit MwSt',
      width: '7.5rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (v) => vorlageBrutto(v),
      cell: (v) => <span className="font-medium text-foreground tabular-nums">{formatEuro(vorlageBrutto(v))}</span>,
    },
    {
      key: 'erstellt',
      header: 'Erstellt',
      width: '7.5rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 1,
      sortValue: (v) => v.erstellte_rechnungen,
      cell: (v) => (
        <span className="text-muted-foreground tabular-nums">
          {v.erstellte_rechnungen}×{v.letzte_erstellung ? ` · ${fmt(v.letzte_erstellung)}` : ''}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: '7.5rem',
      verticalAlign: 'middle',
      cell: (v) => <VorlageStatusBadge vorlage={v} />,
    },
    {
      key: 'aktionen',
      header: <span className="sr-only">Aktionen</span>,
      width: '5rem',
      align: 'right',
      verticalAlign: 'middle',
      cell: (v) => (
        <div className="flex items-center justify-end gap-0.5">
          <Button variant="ghost-muted" size="icon-xs"
            onClick={e => { e.stopPropagation(); entwurfMut.mutate(v.id) }}
            disabled={v.beendet}
            title="RE-Entwurf jetzt erstellen" aria-label="RE-Entwurf jetzt erstellen">
            <HugeiconsIcon icon={Invoice01Icon} size={14} />
          </Button>
          <Button variant="ghost-muted" size="icon-xs"
            onClick={e => { e.stopPropagation(); syncMut.mutate(v.id) }}
            title="Preise sync – Artikel-Preise auf aktuellen Stand bringen" aria-label="Preise synchronisieren">
            <HugeiconsIcon icon={RefreshIcon} size={14} />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="flex h-full">
      {/* Liste – Inhalt wie auf dem Dashboard begrenzt und ausgerichtet */}
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-5xl font-normal tracking-tight text-foreground">Wiederkehrende Rechnungen</h2>
            <div className="flex gap-2">
              <Button size="lg" onClick={() => { setFormModus('neu'); setSelId(null) }}>
                + Neue Vorlage
              </Button>
            </div>
          </div>

          {/* Zeile 1: Status links, Intervall rechts */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentTabs<AktivFilter>
              value={aktivFilter}
              onChange={setAktivFilter}
              aria-label="Status"
              tabs={[
                { value: '', label: 'Aktiv & Pausiert', icon: GridViewIcon },
                { value: 'aktiv', label: 'Aktiv', icon: CheckmarkCircle02Icon },
                { value: 'pausiert', label: 'Pausiert', icon: PauseIcon },
                { value: 'beendet', label: 'Beendet', icon: StopCircleIcon },
              ]}
            />
            <SelectFeld value={intervallFilter} onChange={e => setIntervallFilter(e.target.value)}
              aria-label="Intervall" className="min-w-44">
              <option value="">Alle Intervalle</option>
              <option value="monatlich">Monatlich</option>
              <option value="quartalsweise">Quartalsweise</option>
              <option value="jaehrlich">Jährlich</option>
            </SelectFeld>
          </div>

          {/* Zeile 2: Suche */}
          <div className="relative mt-4">
            <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              data-search-input
              placeholder="Bezeichnung oder Kunde suchen…"
              value={suche}
              onChange={e => setSuche(e.target.value)}
              aria-label="Vorlagen durchsuchen"
              className="h-9 pl-9"
            />
          </div>

          {/* Entwurf-Banner */}
          {letzterEntwurf && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-success/30 bg-success/5 px-4 py-3">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} className="mt-0.5 shrink-0 text-badge-success" />
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Rechnungsentwurf{letzterEntwurf.rechnungsnummer && <> <span className="font-semibold">{letzterEntwurf.rechnungsnummer}</span></>} erstellt aus „{letzterEntwurf.vorlage_bezeichnung}"
                </p>
                {letzterEntwurf.preisaenderungen.length > 0 && (
                  <div>
                    <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">Preisänderungen im Entwurf übernommen:</p>
                    {letzterEntwurf.preisaenderungen.map((pa, i) => (
                      <p key={i} className="ml-3 text-xs text-amber-700 dark:text-amber-400">
                        · {pa.beschreibung}: {parseFloat(pa.preis_vorlage).toFixed(2)} € → {parseFloat(pa.preis_aktuell).toFixed(2)} €
                      </p>
                    ))}
                    <p className="mt-1 text-xs text-muted-foreground">
                      Klicke „Preise sync" um die Vorlage auf die neuen Preise zu aktualisieren.
                    </p>
                  </div>
                )}
              </div>
              <Button variant="ghost-muted" size="icon-xs" onClick={() => setLetzterEntwurf(null)} aria-label="Schließen">
                <HugeiconsIcon icon={Cancel01Icon} size={14} />
              </Button>
            </div>
          )}
        </div>

        {/* Kennzahlen */}
        {vorlagen.length > 0 && (
          <div className="shrink-0 px-6 pb-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: 'Vorlagen', wert: String(vorlagenGefiltert.length) },
                { label: 'Aktiv', wert: String(anzahlAktiv), farbe: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Nächster Entwurf', wert: naechsterTermin ? fmt(naechsterTermin) : '—' },
              ].map(k => (
                <TitleCard key={k.label} heading={k.label} headingAs="h2" contentClassName="px-4 py-3">
                  <p className={cn('text-2xl leading-none font-semibold tracking-tight tabular-nums', k.farbe ?? 'text-foreground')}>{k.wert}</p>
                </TitleCard>
              ))}
            </div>
          </div>
        )}

        {/* Tabelle */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <DataTable<Rechnungsvorlage>
            data={vorlagenGefiltert}
            columns={spalten}
            getRowId={(v) => String(v.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            defaultSort={{ key: 'naechstes_datum', direction: 'asc' }}
            onRowClick={(v) => { setSelId(v.id); setFormModus(null) }}
            getRowClassName={(v) => cn(
              selId === v.id && 'bg-muted hover:bg-muted',
              (!v.aktiv || v.beendet) && 'opacity-60',
            )}
            emptyState={vorlagen.length === 0 ? (
              <div className="space-y-2 p-10 text-center text-muted-foreground">
                <p className="text-sm text-foreground">Noch keine Vorlagen angelegt.</p>
                <p className="text-xs">Erstelle eine Vorlage für regelmäßige Leistungen wie Hosting, Wartung oder Miete.</p>
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-muted-foreground">Keine Vorlagen entsprechen dem Filter.</p>
            )}
          />
        </div>
      </div>

      {/* Formular als eigene Karte rechts neben dem Seitenbereich */}
      {formModus !== null && (
        <SeitenPanel breite={formularBreite}>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="px-6 pt-6 pb-2">
              <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
                <h3 className="text-2xl font-normal tracking-tight text-foreground">
                  {formModus === 'neu' ? 'Neue Vorlage' : 'Vorlage bearbeiten'}
                </h3>
                <ShadcnButton onClick={() => setFormModus(null)} variant="ghost" size="icon" aria-label="Schließen">
                  <XIcon />
                </ShadcnButton>
              </div>
            </div>
            <div className="p-6">
              <div className="mx-auto w-full max-w-4xl">
                <VorlageFormular
                  key={typeof formModus === 'number' ? formModus : 'neu'}
                  initial={editVorlage}
                  isSaving={createMut.isPending || updateMut.isPending}
                  onSpeichern={handleSave}
                  onAbbrechen={() => setFormModus(null)}
                  auftraegeAktiv={!!unternehmen?.auftraege_aktiv}
                  auftraege={auftraege}
                  defaultAuftragId={formModus === 'neu' ? defaultAuftragId : undefined}
                  defaultAuftrag={formModus === 'neu' ? defaultAuftrag : undefined}
                  onVertragUpload={typeof formModus === 'number' ? (datei) => vertragUploadMut.mutate({ id: formModus, datei }) : undefined}
                  onVertragDelete={typeof formModus === 'number' ? () => vertragDeleteMut.mutate(formModus) : undefined}
                  isVertragUploading={vertragUploadMut.isPending || vertragDeleteMut.isPending}
                />
              </div>
            </div>
          </div>
        </SeitenPanel>
      )}

      {/* Detail-Panel nur bei Auswahl, als eigene Karte rechts neben dem Seitenbereich */}
      {selVorlage && formModus === null && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <VorlageDetail
              key={selVorlage.id}
              vorlage={selVorlage}
              onClose={() => setSelId(null)}
              onBearbeiten={() => { setFormModus(selVorlage.id); setSelId(null) }}
              onBeenden={() => handleBeenden(selVorlage.id, selVorlage.bezeichnung)}
              onLoeschen={() => handleLoeschen(selVorlage.id, selVorlage.bezeichnung)}
              onEntwurfJetzt={() => entwurfMut.mutate(selVorlage.id)}
              onPreisSync={() => syncMut.mutate(selVorlage.id)}
              entwurfLaeuft={entwurfMut.isPending && entwurfMut.variables === selVorlage.id}
              syncLaeuft={syncMut.isPending && syncMut.variables === selVorlage.id}
            />
          </div>
        </SeitenPanel>
      )}

      {/* Bestätigung: Löschen / Beenden */}
      <Dialog open={bestaetigung !== null} onOpenChange={(offen) => { if (!offen) setBestaetigung(null) }}>
        <DialogContent variant="shell" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {bestaetigung?.art === 'loeschen' ? 'Vorlage löschen?' : 'Vorlage beenden?'}
            </DialogTitle>
            <DialogDescription>
              {bestaetigung?.art === 'loeschen'
                ? `Vorlage „${bestaetigung?.bezeichnung}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`
                : `Vorlage „${bestaetigung?.bezeichnung}" dauerhaft beenden? Sie wird nicht mehr automatisch ausgeführt. Alle bisherigen Rechnungen bleiben erhalten.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBestaetigung(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={bestaetigen}>
              {bestaetigung?.art === 'loeschen' ? 'Löschen' : 'Beenden'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
