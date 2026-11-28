import { useState, useEffect, useRef } from 'react'
import type React from 'react'
import { ImportDialog } from '../../components/ImportDialog'
import { LieferantErstellenModal } from '../../components/LieferantErstellenModal'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  getArtikel, createArtikel, updateArtikel, getArtikelRechnungen,
  getLieferanten, getUstSaetze, type Artikel, type ArtikelTyp,
  getArtikelGruppen, createArtikelGruppe, updateArtikelGruppe,
  toggleArtikelGruppeAktiv, deleteArtikelGruppe, getUnternehmen,
  archiviereArtikel, deleteArtikel,
} from '../../api/client'
import { artikelNrAnzeige } from '../../utils/artikelnummer'
import { Agreement01Icon, Archive02Icon, CheckmarkCircle02Icon, GridViewIcon, PackageIcon, Search01Icon, Wrench01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Button as ShadcnButton } from '@/components/ui/button'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { SeitenPanel } from '@/components/seiten-panel'
import { VorschlagCombobox } from '@/components/VorschlagCombobox'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { useMxAuto } from '../../hooks/useAnsicht'
import { SegmentTabs } from '@/components/SegmentTabs'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'

// ---------------------------------------------------------------------------
// Typen-Config
// ---------------------------------------------------------------------------

const TYP_LABELS: Record<ArtikelTyp, string> = {
  artikel: 'Artikel',
  dienstleistung: 'Dienstleistung',
  fremdleistung: 'Fremdleistung',
}

const TYP_ICONS: Record<ArtikelTyp, IconSvgElement> = {
  artikel: PackageIcon,
  dienstleistung: Wrench01Icon,
  fremdleistung: Agreement01Icon,
}

const TYP_BADGE: Record<ArtikelTyp, 'success' | 'info' | 'merged'> = {
  artikel: 'success',
  dienstleistung: 'info',
  fremdleistung: 'merged',
}

function TypBadge({ typ, size = 'default' }: { typ: ArtikelTyp; size?: 'sm' | 'default' }) {
  return (
    <Badge size={size} shape="rounded" variant={TYP_BADGE[typ]}>
      <HugeiconsIcon icon={TYP_ICONS[typ]} strokeWidth={1.75} />
      {TYP_LABELS[typ]}
    </Badge>
  )
}

/** Abschnitt im Formular/Detail - wie FormAbschnitt im Rechnungsformular */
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

/** Kennzahl-Kachel auf erhabener Notra-Karte */
function Kennzahl({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-[14px] border border-table-card-border bg-table-card px-3 py-2.5 shadow-table-card', className)}>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">{label}</div>
      {children}
    </div>
  )
}

const GRUPPE_LABELS: Record<ArtikelTyp, string> = {
  artikel: 'Warengruppe',
  dienstleistung: 'Servicegruppe',
  fremdleistung: 'Fremdleistungsgruppe',
}

function hatEK(typ: ArtikelTyp) { return typ === 'artikel' || typ === 'fremdleistung' }
function hatLieferant(typ: ArtikelTyp) { return typ === 'artikel' || typ === 'fremdleistung' }
function hatHersteller(typ: ArtikelTyp) { return typ === 'artikel' }

// ---------------------------------------------------------------------------
// Einheit-Auswahl (Dropdown + Freitext-Fallback)
// ---------------------------------------------------------------------------

const EINHEITEN = ['Stück', 'Pack', 'Set', 'Lizenz', 'Stunde', 'Tag', 'Monat', 'Pauschal', 'km', 'm²']

// Für Gewicht/Volumen/Länge Dezimalschritt, für alles andere (Stück, Pack …) ganzzahlig
function stepFuerEinheit(einheit: string | undefined | null): number {
  const e = (einheit ?? '').trim().toLowerCase()
  return /^(kg|g|mg|t|l|ml|dl|cl|m[²³]|m|cm|mm)$/.test(e) ? 0.001 : 1
}

function EinheitAuswahl({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const istBekannt = EINHEITEN.includes(value)
  const [freitext, setFreitext] = useState(!istBekannt)

  useEffect(() => {
    if (EINHEITEN.includes(value)) setFreitext(false)
  }, [value])

  if (freitext) {
    return (
      <div className="relative">
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 pr-9"
          placeholder="Einheit eingeben"
          autoFocus
        />
        <Button
          type="button"
          variant="ghost-muted"
          size="icon-xs"
          title="Zur Liste zurück"
          aria-label="Zur Liste zurück"
          onClick={() => { setFreitext(false); onChange('Stück') }}
          className="absolute top-1/2 right-1.5 -translate-y-1/2"
        >
          ↩
        </Button>
      </div>
    )
  }

  return (
    <SelectFeld
      value={value}
      onChange={(e) => {
        if (e.target.value === '__freitext__') { setFreitext(true); onChange('') }
        else onChange(e.target.value)
      }}
      className="w-full"
    >
      {EINHEITEN.map((e) => <option key={e} value={e}>{e}</option>)}
      <option value="__freitext__">Freitext…</option>
    </SelectFeld>
  )
}

// ---------------------------------------------------------------------------
// Gruppenverwaltung – Modal
// ---------------------------------------------------------------------------

function GruppenModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const [aktiverTyp, setAktiverTyp] = useState<ArtikelTyp>('artikel')
  const [neuerName, setNeuerName] = useState('')
  const [editId, setEditId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [fehler, setFehler] = useState('')

  const { data: gruppen = [] } = useQuery({
    queryKey: ['artikel-gruppen'],
    queryFn: () => getArtikelGruppen(),
  })

  const gefiltert = gruppen.filter(g => g.typ === aktiverTyp)

  const createMut = useMutation({
    mutationFn: () => createArtikelGruppe({ typ: aktiverTyp, name: neuerName.trim() }),
    onSuccess: (g) => { qc.invalidateQueries({ queryKey: ['artikel-gruppen'] }); setNeuerName(''); setFehler(''); toast.success(`Gruppe „${g.name}“ angelegt`) },
    onError: (e: Error) => setFehler(e.message),
  })

  const updateMut = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => updateArtikelGruppe(id, name),
    onSuccess: (g) => { qc.invalidateQueries({ queryKey: ['artikel-gruppen'] }); setEditId(null); setFehler(''); toast.success(`Gruppe „${g.name}“ umbenannt`) },
    onError: (e: Error) => setFehler(e.message),
  })

  const toggleMut = useMutation({
    mutationFn: (id: number) => toggleArtikelGruppeAktiv(id),
    onSuccess: (g) => {
      qc.invalidateQueries({ queryKey: ['artikel-gruppen'] })
      toast.success(`Gruppe „${g.name}“ ${g.aktiv ? 'aktiviert' : 'deaktiviert'}`)
    },
    onError: (e: Error) => toast.error('Status der Gruppe konnte nicht geändert werden', { description: e.message }),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => deleteArtikelGruppe(id),
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: ['artikel-gruppen'] })
      const name = gruppen.find(g => g.id === id)?.name
      toast.success(name ? `Gruppe „${name}“ gelöscht` : 'Gruppe gelöscht')
    },
    onError: (e: Error) => setFehler(e.message),
  })

  function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!neuerName.trim()) return
    createMut.mutate()
  }

  function handleUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!editId || !editName.trim()) return
    updateMut.mutate({ id: editId, name: editName })
  }

  const TYPEN: ArtikelTyp[] = ['artikel', 'dienstleistung', 'fremdleistung']

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className="sm:max-w-lg max-h-[85vh] p-0 gap-0 flex flex-col overflow-hidden"
        aria-describedby={undefined}
      >
        {/* Header */}
        <DialogHeader className="px-6 py-4 pr-12 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <DialogTitle>Gruppen verwalten</DialogTitle>
        </DialogHeader>

        {/* Tabs */}
        <div className="px-6 pt-4 shrink-0">
          <SegmentTabs
            value={aktiverTyp}
            onChange={t => { setAktiverTyp(t); setFehler(''); setEditId(null) }}
            tabs={TYPEN.map(t => ({ value: t, label: `${GRUPPE_LABELS[t]}n`, icon: TYP_ICONS[t] }))}
            aria-label="Gruppentyp"
            breit
          />
        </div>

        {/* Liste */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-1 min-h-0">
          {gefiltert.length === 0 && (
            <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-4">Noch keine Gruppen angelegt.</p>
          )}
          {gefiltert.map(g => (
            <div
              key={g.id}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
                g.aktiv ? 'bg-slate-50 dark:bg-slate-700/50' : 'bg-slate-100/50 dark:bg-slate-800/50 opacity-60'
              }`}
            >
              {editId === g.id ? (
                <form onSubmit={handleUpdate} className="flex-1 flex gap-2">
                  <input
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    autoFocus
                    className="flex-1 border border-slate-300 dark:border-slate-600 rounded px-2 py-1 text-sm dark:bg-slate-700 dark:text-slate-100"
                  />
                  <Button type="submit" size="sm" disabled={updateMut.isPending}>
                    OK
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditId(null)}>
                    Abbruch
                  </Button>
                </form>
              ) : (
                <>
                  <span className="flex-1 text-sm text-slate-700 dark:text-slate-200">{g.name}</span>
                  <span className="text-xs text-slate-400 dark:text-slate-500">{g.artikel_anzahl} Artikel</span>
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    onClick={() => { setEditId(g.id); setEditName(g.name); setFehler('') }}
                    title="Umbenennen"
                    aria-label="Umbenennen"
                  >✎</Button>
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    onClick={() => toggleMut.mutate(g.id)}
                    className={g.aktiv ? undefined : 'text-green-600 dark:text-green-400'}
                    title={g.aktiv ? 'Deaktivieren' : 'Aktivieren'}
                    aria-label={g.aktiv ? 'Deaktivieren' : 'Aktivieren'}
                  >{g.aktiv ? '⊘' : '✓'}</Button>
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    onClick={() => { setFehler(''); deleteMut.mutate(g.id) }}
                    disabled={g.artikel_anzahl > 0}
                    title={g.artikel_anzahl > 0 ? 'In Verwendung – nicht löschbar' : 'Löschen'}
                    aria-label="Löschen"
                  >🗑</Button>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Neue Gruppe */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 shrink-0">
          {fehler && <p className="text-red-600 dark:text-red-400 text-xs mb-2">{fehler}</p>}
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              value={neuerName}
              onChange={e => setNeuerName(e.target.value)}
              placeholder={`Neue ${GRUPPE_LABELS[aktiverTyp]} …`}
              className="flex-1 border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-400"
            />
            <Button
              type="submit"
              size="lg"
              disabled={!neuerName.trim() || createMut.isPending}
            >
              Anlegen
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const schema = z.object({
  typ: z.enum(['artikel', 'dienstleistung', 'fremdleistung']),
  bezeichnung: z.string().min(1, 'Bezeichnung erforderlich'),
  einheit: z.string().min(1, 'Einheit erforderlich'),
  steuersatz: z.string().min(1, 'Steuersatz erforderlich'),
  vk_brutto: z.string().refine(v => parseFloat(v) >= 0, 'VK darf nicht negativ sein'),
  ek_netto: z.string().optional(),
  lieferant_id: z.string().optional(),
  lieferanten_artikelnr: z.string().optional(),
  hersteller: z.string().optional(),
  artikelcode: z.string().optional(),
  beschreibung: z.string().optional(),
  gruppe_id: z.string().optional(),
  differenzbesteuerung: z.boolean(),
  // Lagerführung
  lager_aktiv: z.boolean(),
  bestand_aktuell: z.string().optional(),
  mindestbestand: z.string().optional(),
  minusbestand_erlaubt: z.boolean(),
})

type FormValues = z.infer<typeof schema>

function formatEuro(v: string | null | undefined) {
  if (!v) return '–'
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(parseFloat(v))
}

// ---------------------------------------------------------------------------
// Formular
// ---------------------------------------------------------------------------

function PreisFeld({ label, title, value, onChange, invalid }: {
  label: string
  title?: string
  value: string
  onChange: (v: string) => void
  invalid?: boolean
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground" title={title}>{label}</span>
      <div className="relative">
        <Input
          type="number" step="0.01" min="0" placeholder="0,00"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid || undefined}
          className="h-9 pr-7 text-right tabular-nums"
        />
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">€</span>
      </div>
    </div>
  )
}

function MargenRechnung({ vk, ek, titel }: { vk: number; ek: number; titel?: string }) {
  if (!(vk > 0 && ek >= 0 && vk > ek)) return null
  const marge = vk - ek
  const ust = Math.round(marge * 19 / 119 * 100) / 100
  const nettoMarge = Math.round((marge - ust) * 100) / 100
  const eur = (v: number) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 2 })} €`
  return (
    <div className="mt-2 space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
      {titel && <p className="mb-1 font-medium text-amber-700 dark:text-amber-300">{titel}</p>}
      <div className="flex justify-between text-muted-foreground"><span>Marge (VK − EK)</span><span className="font-medium text-foreground tabular-nums">{eur(marge)}</span></div>
      <div className="flex justify-between text-muted-foreground"><span>USt auf Marge (19/119)</span><span className="tabular-nums">{eur(ust)}</span></div>
      <div className="flex justify-between border-t border-amber-500/20 pt-1 font-medium text-foreground"><span>Netto-Marge</span><span className="tabular-nums">{eur(nettoMarge)}</span></div>
    </div>
  )
}

export function ArtikelFormModal({
  initial, onClose, onSuccess, onSaveArtikel, inline = false,
}: {
  initial?: Artikel
  onClose: () => void
  onSuccess: () => void
  onSaveArtikel?: (a: Artikel) => void
  inline?: boolean
}) {
  const qc = useQueryClient()
  const { data: lieferanten } = useQuery({ queryKey: ['lieferanten'], queryFn: getLieferanten })
  const [showNeuLieferant, setShowNeuLieferant] = useState(false)
  const { data: ustSaetze = [] } = useQuery({ queryKey: ['ust-saetze'], queryFn: getUstSaetze, staleTime: 1000 * 60 * 10 })
  const { data: unt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  const aktiveSaetze = ustSaetze.filter((s) => s.ist_aktiv)
  // Für Kleinunternehmer+Dienstleistung ist das Feld ohnehin unsichtbar (siehe istKleinunternehmer
  // unten) - der Default ist dort also irrelevant. Für Artikel/Fremdleistung speist er den
  // Einkaufspreis und MUSS beim allgemeinen Standardsatz bleiben, nicht bei 0% (Issue
  // #412-Folgefund: ein übersehener 0%-Default beim Einkauf berechnete 10€ netto fälschlich
  // auch als 10€ brutto statt 11,90€).
  const defaultSatz = ustSaetze.find((s) => s.ist_default)?.satz
    ? String(parseFloat(ustSaetze.find((s) => s.ist_default)!.satz))
    : '19'

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: initial ? {
      typ: initial.typ,
      bezeichnung: initial.bezeichnung,
      einheit: initial.einheit,
      steuersatz: String(parseFloat(String(initial.steuersatz))),
      vk_brutto: initial.vk_brutto,
      ek_netto: initial.ek_netto ?? '',
      lieferant_id: initial.lieferant_id ? String(initial.lieferant_id) : '',
      lieferanten_artikelnr: initial.lieferanten_artikelnr ?? '',
      hersteller: initial.hersteller ?? '',
      artikelcode: initial.artikelcode ?? '',
      beschreibung: initial.beschreibung ?? '',
      gruppe_id: initial.gruppe_id ? String(initial.gruppe_id) : '',
      differenzbesteuerung: initial.differenzbesteuerung ?? false,
      lager_aktiv: initial.lager_aktiv ?? false,
      bestand_aktuell: String(parseFloat(String(initial.bestand_aktuell ?? '0'))),
      mindestbestand: String(parseFloat(String(initial.mindestbestand ?? '0'))),
      minusbestand_erlaubt: initial.minusbestand_erlaubt ?? false,
    } : {
      typ: 'artikel',
      steuersatz: defaultSatz,
      einheit: 'Stück',
      differenzbesteuerung: false,
      lager_aktiv: false,
      bestand_aktuell: '0',
      mindestbestand: '0',
      minusbestand_erlaubt: false,
    },
  })

  const typ = watch('typ') as ArtikelTyp
  const differenzbesteuerung = watch('differenzbesteuerung')
  const steuersatz = differenzbesteuerung ? 0 : parseFloat(watch('steuersatz') || '0')
  // §19: Steuersatz-Feld bleibt nur sichtbar, wenn es noch gebraucht wird - für den
  // Einkaufspreis bei Artikel/Fremdleistung (der Lieferant berechnet real USt, unabhängig
  // davon ob man selbst Kleinunternehmer ist). Ohne Einkauf (Dienstleistung) entfällt es
  // komplett, der Verkauf ist für Kleinunternehmer immer ohne USt-Ausweis (Issue #412-Folgefund).
  const istKleinunternehmer = unt?.ist_kleinunternehmer ?? false
  const lager_aktiv = watch('lager_aktiv')
  const einheit = watch('einheit')

  const { data: gruppen = [] } = useQuery({
    queryKey: ['artikel-gruppen', typ],
    queryFn: () => getArtikelGruppen(typ, true),
  })

  // Hilfswerte für die jeweils berechnete Seite (nicht im RHF-Schema)
  const [vkNetto, setVkNetto] = useState(
    initial?.vk_netto ? String(parseFloat(initial.vk_netto)) : ''
  )
  // Merkt sich welcher der beiden Preise die eingegebene Wahrheit ist - der andere wird daraus
  // abgeleitet. Ohne diese Unterscheidung "wanderte" ein direkt eingegebener Netto-Preis beim
  // nächsten Speichern weg, weil er aus dem gerundeten Brutto-Preis neu berechnet wurde
  // (Nutzer-Feedback 2026-08-05).
  const [vkEingabe, setVkEingabe] = useState<'netto' | 'brutto'>(
    (initial?.vk_eingabe as 'netto' | 'brutto') ?? 'brutto'
  )
  const [ekBrutto, setEkBrutto] = useState(
    initial?.ek_brutto ? String(parseFloat(initial.ek_brutto)) : ''
  )
  useEffect(() => {
    setVkNetto(initial?.vk_netto ? String(parseFloat(initial.vk_netto)) : '')
    setVkEingabe((initial?.vk_eingabe as 'netto' | 'brutto') ?? 'brutto')
    setEkBrutto(initial?.ek_brutto ? String(parseFloat(initial.ek_brutto)) : '')
  }, [initial?.id])

  // Gruppe zurücksetzen wenn Typ wechselt – nicht beim Mounten (initial?.typ als Startwert)
  const prevTypRef = useRef(initial?.typ ?? 'artikel')
  useEffect(() => {
    if (prevTypRef.current === typ) return
    prevTypRef.current = typ
    setValue('gruppe_id', '')
  }, [typ, setValue])


  function bruttoAusNetto(netto: number) {
    if (differenzbesteuerung) return netto  // §25a: Brutto = Netto (kein USt-Aufschlag)
    // 4 Nachkommastellen wie beim Speichern (_berechne_preise in api/artikel.py) - sonst weicht
    // eine Brutto-Rechnung mit diesem Artikel von einer Netto-Rechnung ab (Nutzer-Feedback
    // 2026-08-05: 2,94€ netto x 1,19 auf 2 Stellen gerundet ergibt bei 100 Stück 350,00€ brutto
    // statt der zur Netto-Rechnung passenden 349,86€).
    return Math.round(netto * (1 + steuersatz / 100) * 10000) / 10000
  }
  function nettoAusBrutto(brutto: number) {
    if (differenzbesteuerung) return brutto  // §25a: Netto = Brutto
    // 4 Nachkommastellen wie beim Speichern (_berechne_preise in api/artikel.py) - sonst zeigt
    // die Live-Vorschau beim Anlegen "2,94€", während tatsächlich "2,9412€" gespeichert wird
    // und in Angebot/Rechnung verwendet wird (Nutzer-Feedback 2026-08-05).
    return Math.round(brutto / (1 + steuersatz / 100) * 10000) / 10000
  }

  function onVkNettoChange(val: string) {
    setVkNetto(val)
    setVkEingabe('netto')
    const n = parseFloat(val)
    if (!isNaN(n) && n >= 0) setValue('vk_brutto', String(bruttoAusNetto(n)), { shouldValidate: true })
  }
  function onVkBruttoChange(val: string) {
    setValue('vk_brutto', val, { shouldValidate: true })
    setVkEingabe('brutto')
    const b = parseFloat(val)
    if (!isNaN(b) && b >= 0) setVkNetto(String(nettoAusBrutto(b)))
    else setVkNetto('')
  }
  function onEkBruttoChange(val: string) {
    setEkBrutto(val)
    const b = parseFloat(val)
    if (!isNaN(b) && b >= 0) setValue('ek_netto', String(nettoAusBrutto(b)), { shouldValidate: true })
    else setValue('ek_netto', '')
  }
  function onEkNettoChange(val: string) {
    setValue('ek_netto', val, { shouldValidate: true })
    const n = parseFloat(val)
    if (!isNaN(n) && n >= 0) setEkBrutto(String(bruttoAusNetto(n)))
    else setEkBrutto('')
  }

  const mutation = useMutation({
    mutationFn: (v: FormValues) => {
      const payload = {
        typ: v.typ,
        bezeichnung: v.bezeichnung,
        einheit: v.einheit,
        // §25a: Steuersatz 0 senden, da keine USt ausgewiesen wird
        steuersatz: v.differenzbesteuerung ? '0' : v.steuersatz,
        vk_brutto: v.vk_brutto,
        // Welcher der beiden Preise die eingegebene Wahrheit ist (der andere wird daraus
        // abgeleitet) - bei §25a sind Netto=Brutto ohnehin identisch, daher immer 'brutto'.
        vk_eingabe: v.differenzbesteuerung ? 'brutto' : vkEingabe,
        vk_netto: !v.differenzbesteuerung && vkEingabe === 'netto' && vkNetto ? vkNetto : undefined,
        ek_netto: hatEK(v.typ) && v.ek_netto ? v.ek_netto : undefined,
        lieferant_id: hatLieferant(v.typ) && v.lieferant_id ? Number(v.lieferant_id) : undefined,
        lieferanten_artikelnr: hatLieferant(v.typ) ? v.lieferanten_artikelnr || undefined : undefined,
        hersteller: hatHersteller(v.typ) ? v.hersteller || undefined : undefined,
        artikelcode: v.artikelcode || undefined,  // Issue #562: eigene Artikelnummer für alle Typen
        beschreibung: v.beschreibung || null,
        gruppe_id: v.gruppe_id ? Number(v.gruppe_id) : null,
        differenzbesteuerung: v.differenzbesteuerung,
        lager_aktiv: v.lager_aktiv,
        ...(v.lager_aktiv ? { bestand_aktuell: v.bestand_aktuell || '0' } : {}),
        mindestbestand: v.mindestbestand || '0',
        minusbestand_erlaubt: v.minusbestand_erlaubt,
      }
      return initial ? updateArtikel(initial.id, payload) : createArtikel(payload)
    },
    onSuccess: (gespeichert) => {
      qc.invalidateQueries({ queryKey: ['artikel'] })
      toast.success(`Artikel „${gespeichert.bezeichnung}“ ${initial ? 'gespeichert' : 'angelegt'}`)
      if (onSaveArtikel && !initial) onSaveArtikel(gespeichert)
      onSuccess()
    },
  })

  const lieferantenOptionen = lieferanten ?? []
  // Bereits verwendete Hersteller als Vorschläge (alle Artikel, auch archivierte)
  const { data: alleArtikel = [] } = useQuery({
    queryKey: ['artikel', 'hersteller-vorschlaege'],
    queryFn: () => getArtikel({}),
    staleTime: 1000 * 60 * 5,
    enabled: hatHersteller(typ),
  })
  const herstellerVorschlaege = [...new Set(alleArtikel.map(a => a.hersteller?.trim()).filter((h): h is string => !!h))]
    .sort((a, b) => a.localeCompare(b, 'de'))
  const vkBrutto = watch('vk_brutto') ?? ''
  const ekNetto = watch('ek_netto') ?? ''

  function speichern() {
    return new Promise<void>((resolve, reject) => {
      handleSubmit(
        async (v) => {
          try { await mutation.mutateAsync(v); resolve() } catch (e) { reject(e) }
        },
        () => reject(new Error('Bitte Pflichtfelder prüfen')),
      )()
    })
  }

  const formContent = (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation() }} className="flex flex-col gap-7">
      <Abschnitt titel="Typ">
        <SegmentTabs<ArtikelTyp>
          breit
          value={typ}
          onChange={(t) => setValue('typ', t, { shouldValidate: true })}
          aria-label="Artikeltyp"
          tabs={(['artikel', 'dienstleistung', 'fremdleistung'] as const).map(t => ({ value: t, label: TYP_LABELS[t], icon: TYP_ICONS[t] }))}
        />
      </Abschnitt>

      <Abschnitt titel="Allgemein">
        <Field data-invalid={!!errors.bezeichnung || undefined}>
          <FieldLabel htmlFor="artikel-bezeichnung">Bezeichnung *</FieldLabel>
          <Input id="artikel-bezeichnung" {...register('bezeichnung')} className="h-9" aria-invalid={!!errors.bezeichnung} />
          {errors.bezeichnung && <FieldError>{errors.bezeichnung.message}</FieldError>}
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {hatHersteller(typ) && (
            <Field>
              <FieldLabel htmlFor="artikel-hersteller">Hersteller</FieldLabel>
              <VorschlagCombobox
                id="artikel-hersteller"
                value={watch('hersteller') ?? ''}
                onChange={(v) => setValue('hersteller', v, { shouldDirty: true })}
                vorschlaege={herstellerVorschlaege}
                placeholder="Hersteller wählen oder neu eingeben…"
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="artikel-code">Artikelcode</FieldLabel>
            <Input id="artikel-code" {...register('artikelcode')} className="h-9" />
            <FieldDescription className="text-[11px]">
              Eigene Artikelnummer (optional) – erscheint statt der automatischen Nummer in Listen, in der Artikelauswahl und auf Dokumenten.
            </FieldDescription>
          </Field>
        </div>

        <Field>
          <FieldLabel>{GRUPPE_LABELS[typ]}</FieldLabel>
          <SelectFeld
            value={watch('gruppe_id') ?? ''}
            onChange={e => setValue('gruppe_id', e.target.value, { shouldDirty: true })}
            className="w-full"
          >
            <option value="">– keine –</option>
            {gruppen.map(g => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </SelectFeld>
          {gruppen.length === 0 && (
            <FieldDescription>Noch keine {GRUPPE_LABELS[typ]}n angelegt – über „Gruppen“ erstellen.</FieldDescription>
          )}
        </Field>

        <Field>
          <FieldLabel htmlFor="artikel-beschreibung">Beschreibung</FieldLabel>
          <Textarea id="artikel-beschreibung" {...register('beschreibung')} rows={3} placeholder="Ausführlicher Text für Rechnungsposition …" className="min-h-20 resize-y" />
        </Field>
      </Abschnitt>

      <Abschnitt titel="Preise & Steuer">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/40 has-data-[state=checked]:border-amber-500/40 has-data-[state=checked]:bg-amber-500/5">
          <Checkbox
            className="mt-0.5"
            checked={differenzbesteuerung}
            onCheckedChange={(c) => setValue('differenzbesteuerung', c === true, { shouldDirty: true })}
          />
          <span>
            <span className="block text-sm font-medium text-foreground">Differenzbesteuerung § 25a UStG</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Gebrauchtgegenstände – USt auf Marge (VK − EK), kein gesonderter USt-Ausweis</span>
          </span>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field data-invalid={!!errors.einheit || undefined}>
            <FieldLabel>Einheit *</FieldLabel>
            <EinheitAuswahl value={watch('einheit') ?? ''} onChange={(v) => setValue('einheit', v, { shouldValidate: true })} />
            {errors.einheit && <FieldError>{errors.einheit.message}</FieldError>}
          </Field>
          {!differenzbesteuerung && (!istKleinunternehmer || hatEK(typ)) && (
            <Field>
              <FieldLabel>{istKleinunternehmer ? 'Einkaufs-USt *' : 'Steuersatz *'}</FieldLabel>
              <SelectFeld {...register('steuersatz')} className="w-full">
                {aktiveSaetze.map((s) => {
                  const val = String(parseFloat(s.satz))
                  return (
                    <option key={s.id} value={val}>
                      {val} %{s.bezeichnung ? ` – ${s.bezeichnung}` : ''}
                    </option>
                  )
                })}
              </SelectFeld>
              {istKleinunternehmer && (
                <FieldDescription>Nur für den Einkaufspreis - dein Verkauf bleibt als Kleinunternehmer ohne USt-Ausweis.</FieldDescription>
              )}
            </Field>
          )}
          {(differenzbesteuerung || (istKleinunternehmer && !hatEK(typ))) && (
            <Field>
              <FieldLabel className="text-muted-foreground">Steuersatz</FieldLabel>
              <div className="flex h-9 items-center rounded-lg border border-dashed border-border px-2.5 text-sm text-muted-foreground">
                {differenzbesteuerung ? '§ 25a – kein Ausweis' : '§ 19 – keine USt'}
              </div>
            </Field>
          )}
        </div>

        <Field data-invalid={!!errors.vk_brutto || undefined}>
          <FieldLabel>
            Verkaufspreis *
            {(differenzbesteuerung || istKleinunternehmer) && (
              <Badge size="sm" shape="rounded" variant="warning" className="ms-1">
                {differenzbesteuerung ? 'Rechnungspreis (Brutto = Netto)' : 'Keine USt ausgewiesen (Brutto = Netto)'}
              </Badge>
            )}
          </FieldLabel>
          <div className={cn('grid gap-2', differenzbesteuerung || istKleinunternehmer ? 'grid-cols-1' : 'grid-cols-2')}>
            {!differenzbesteuerung && !istKleinunternehmer && (
              <PreisFeld label="Netto" title="ohne MwSt" value={vkNetto} onChange={onVkNettoChange} />
            )}
            <PreisFeld
              label={differenzbesteuerung ? 'Verkaufspreis (inkl. Margensteuer)' : 'Brutto'}
              title={differenzbesteuerung ? 'Verkaufspreis inklusive Margensteuer' : 'mit MwSt'}
              value={vkBrutto}
              onChange={onVkBruttoChange}
              invalid={!!errors.vk_brutto}
            />
          </div>
          {errors.vk_brutto && <FieldError>{errors.vk_brutto.message}</FieldError>}
        </Field>

        {hatEK(typ) && (
          <Field>
            <FieldLabel>
              Einkaufspreis
              {differenzbesteuerung && <Badge size="sm" shape="rounded" variant="warning" className="ms-1">Ankaufspreis (von Privatperson, ohne USt)</Badge>}
            </FieldLabel>
            <div className={cn('grid gap-2', differenzbesteuerung ? 'grid-cols-1' : 'grid-cols-2')}>
              <PreisFeld
                label={differenzbesteuerung ? 'Ankaufspreis' : 'Netto'}
                title={differenzbesteuerung ? 'Ankaufspreis von Privatperson, ohne MwSt' : 'ohne MwSt'}
                value={ekNetto}
                onChange={onEkNettoChange}
              />
              {!differenzbesteuerung && <PreisFeld label="Brutto" title="mit MwSt" value={ekBrutto} onChange={onEkBruttoChange} />}
            </div>
            {differenzbesteuerung && <MargenRechnung vk={parseFloat(vkBrutto || '0')} ek={parseFloat(ekNetto || '0')} />}
          </Field>
        )}
      </Abschnitt>

      {hatLieferant(typ) && (
        <Abschnitt titel="Einkauf">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel>Lieferant{typ === 'fremdleistung' ? ' *' : ''}</FieldLabel>
              <div className="flex gap-1.5">
                <SelectFeld {...register('lieferant_id')} className="w-full flex-1">
                  <option value="">– kein –</option>
                  {lieferantenOptionen.map(l => (
                    <option key={l.id} value={l.id}>{l.firmenname}</option>
                  ))}
                </SelectFeld>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  onClick={() => setShowNeuLieferant(true)}
                  title="Neuen Lieferanten anlegen"
                  aria-label="Neuen Lieferanten anlegen"
                  className="shrink-0 text-base"
                >
                  +
                </Button>
              </div>
              {showNeuLieferant && (
                <LieferantErstellenModal
                  onClose={() => setShowNeuLieferant(false)}
                  onSave={(neu) => { setShowNeuLieferant(false); setValue('lieferant_id', String(neu.id ?? '')) }}
                />
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="artikel-lief-nr">Lieferanten-ArtNr</FieldLabel>
              <Input id="artikel-lief-nr" {...register('lieferanten_artikelnr')} className="h-9" />
            </Field>
          </div>
        </Abschnitt>
      )}

      {unt?.lagerführung_aktiv && typ === 'artikel' && (
        <Abschnitt titel="Lager">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3 transition-colors hover:bg-muted/40 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5">
            <Checkbox
              className="mt-0.5"
              checked={lager_aktiv}
              onCheckedChange={(c) => setValue('lager_aktiv', c === true, { shouldDirty: true })}
            />
            <span>
              <span className="block text-sm font-medium text-foreground">Lagerführung aktivieren</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">Bestand verfolgen, Mindestbestand überwachen</span>
            </span>
          </label>
          {lager_aktiv && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="artikel-bestand">{initial ? 'Lagerbestand' : 'Anfangsbestand'}</FieldLabel>
                <Input id="artikel-bestand" type="number" step={stepFuerEinheit(einheit)} min="0" placeholder="0" {...register('bestand_aktuell')} className="h-9 tabular-nums" />
              </Field>
              <Field>
                <FieldLabel htmlFor="artikel-mindest">Mindestbestand</FieldLabel>
                <Input id="artikel-mindest" type="number" step={stepFuerEinheit(einheit)} min="0" placeholder="0" {...register('mindestbestand')} className="h-9 tabular-nums" />
              </Field>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground sm:col-span-2">
                <Checkbox
                  checked={watch('minusbestand_erlaubt')}
                  onCheckedChange={(c) => setValue('minusbestand_erlaubt', c === true, { shouldDirty: true })}
                />
                Minusbestand erlaubt
              </label>
            </div>
          )}
        </Abschnitt>
      )}

      {mutation.isError && (
        <p className="text-sm text-destructive">{(mutation.error as Error).message}</p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-5">
        <Button type="button" variant="ghost" size="lg" onClick={onClose}>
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

  return inline ? formContent : (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose() }}>
      <DialogContent
        className="sm:max-w-lg max-h-[90vh] overflow-y-auto p-6 block"
        showCloseButton={false}
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogTitle className="mb-4">
          {initial ? 'Artikel bearbeiten' : 'Neuer Artikel'}
        </DialogTitle>
        {formContent}
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel
// ---------------------------------------------------------------------------

function ArtikelDetail({ artikel, onEdit, onClose }: { artikel: Artikel; onEdit: () => void; onClose: () => void }) {
  const qc = useQueryClient()
  const { data: rechnungen } = useQuery({
    queryKey: ['artikel-rechnungen', artikel.id],
    queryFn: () => getArtikelRechnungen(artikel.id),
  })
  const { data: unt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })

  const [aktionFehler, setAktionFehler] = useState('')
  const archiviereMut = useMutation({
    mutationFn: () => archiviereArtikel(artikel.id),
    onSuccess: () => { setAktionFehler(''); qc.refetchQueries({ queryKey: ['artikel'] }); toast.success(`Artikel „${artikel.bezeichnung}“ archiviert`) },
    onError: (e: Error) => setAktionFehler(e.message),
  })
  const loeschenMut = useMutation({
    mutationFn: () => deleteArtikel(artikel.id),
    onSuccess: () => { setAktionFehler(''); qc.refetchQueries({ queryKey: ['artikel'] }); toast.success(`Artikel „${artikel.bezeichnung}“ gelöscht`) },
    onError: (e: Error) => setAktionFehler(e.message),
  })
  const aktiviereMut = useMutation({
    mutationFn: () => updateArtikel(artikel.id, { aktiv: true }),
    onSuccess: () => { qc.refetchQueries({ queryKey: ['artikel'] }); toast.success(`Artikel „${artikel.bezeichnung}“ reaktiviert`) },
    onError: (e: Error) => toast.error('Artikel konnte nicht reaktiviert werden', { description: e.message }),
  })

  const bestand = parseFloat(String(artikel.bestand_aktuell ?? '0'))
  const kannGeloescht = (rechnungen?.length ?? 0) === 0 && (!artikel.lager_aktiv || bestand === 0)
  const istPending = archiviereMut.isPending || loeschenMut.isPending || aktiviereMut.isPending
  const [loeschenBestaetigung, setLoeschenBestaetigung] = useState(false)

  const [bestandEdit, setBestandEdit] = useState<string | null>(null)
  const bestandMut = useMutation({
    mutationFn: (wert: string) => updateArtikel(artikel.id, { bestand_aktuell: wert }),
    onSuccess: (_d, wert) => { qc.invalidateQueries({ queryKey: ['artikel'] }); setBestandEdit(null); toast.success(`Bestand auf ${wert} ${artikel.einheit} gesetzt`) },
    onError: (e: Error) => toast.error('Bestand konnte nicht gespeichert werden', { description: e.message }),
  })

  const [mindestEdit, setMindestEdit] = useState<string | null>(null)
  const mindestMut = useMutation({
    mutationFn: (wert: string) => updateArtikel(artikel.id, { mindestbestand: wert }),
    onSuccess: (_d, wert) => { qc.invalidateQueries({ queryKey: ['artikel'] }); setMindestEdit(null); toast.success(`Mindestbestand auf ${wert} ${artikel.einheit} gesetzt`) },
    onError: (e: Error) => toast.error('Mindestbestand konnte nicht gespeichert werden', { description: e.message }),
  })

  const lagerBestand = parseFloat(String(artikel.bestand_aktuell))
  const lagerMindest = parseFloat(String(artikel.mindestbestand))
  const unterschritten = lagerBestand <= lagerMindest
  const menge = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 3 })

  const details: { label: string; wert: React.ReactNode; mono?: boolean }[] = [
    { label: 'USt-Satz', wert: `${artikel.steuersatz} %` },
    { label: 'Einheit', wert: artikel.einheit },
    ...(artikel.gruppe_obj ? [{ label: GRUPPE_LABELS[artikel.typ], wert: artikel.gruppe_obj.name }] : []),
    ...(artikel.lieferant ? [{ label: 'Lieferant', wert: artikel.lieferant.firmenname }] : []),
    ...(artikel.lieferanten_artikelnr ? [{ label: 'Lief.-ArtNr', wert: artikel.lieferanten_artikelnr, mono: true }] : []),
    ...(artikel.hersteller ? [{ label: 'Hersteller', wert: artikel.hersteller }] : []),
    ...(artikel.artikelcode ? [{ label: 'Artikelcode', wert: artikel.artikelcode, mono: true }] : []),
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
          <h3 className="min-w-0 truncate text-2xl font-normal tracking-tight text-foreground" title={artikel.bezeichnung}>{artikel.bezeichnung}</h3>
          <Button variant="outline" size="sm" onClick={onEdit} className="shrink-0">Bearbeiten</Button>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {artikelNrAnzeige(artikel)}
          {artikel.artikelcode?.trim() && (
            <span className="ml-2" title="Automatisch vergebene Nummer (intern)">· {artikel.artikelnummer}</span>
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <TypBadge typ={artikel.typ} />
          {artikel.differenzbesteuerung && <Badge shape="rounded" variant="warning">§ 25a UStG</Badge>}
          {!artikel.aktiv && <Badge shape="rounded" variant="secondary">Inaktiv</Badge>}
        </div>
      </div>

      {/* Inhalt */}
      <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-5">
        <Abschnitt titel="Preise">
          {artikel.differenzbesteuerung ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Kennzahl label="Verkaufspreis"><p className="text-lg font-semibold tabular-nums text-foreground">{formatEuro(artikel.vk_brutto)}</p></Kennzahl>
                {artikel.ek_netto && <Kennzahl label="Ankaufspreis"><p className="text-lg tabular-nums text-foreground">{formatEuro(artikel.ek_netto)}</p></Kennzahl>}
              </div>
              {artikel.ek_netto && <MargenRechnung titel="Margenberechnung § 25a" vk={parseFloat(artikel.vk_brutto)} ek={parseFloat(artikel.ek_netto)} />}
            </>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <Kennzahl label="VK brutto"><p className="text-lg font-semibold tabular-nums text-foreground">{formatEuro(artikel.vk_brutto)}</p></Kennzahl>
              <Kennzahl label="VK netto"><p className="text-lg tabular-nums text-foreground">{formatEuro(artikel.vk_netto)}</p></Kennzahl>
              {artikel.ek_netto && <Kennzahl label="EK netto"><p className="text-lg tabular-nums text-foreground">{formatEuro(artikel.ek_netto)}</p></Kennzahl>}
            </div>
          )}
        </Abschnitt>

        <Abschnitt titel="Details">
          <dl className="divide-y divide-border/60 overflow-hidden rounded-[14px] border border-table-card-border bg-table-card shadow-table-card">
            {details.map(d => (
              <div key={d.label} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-sm">
                <dt className="text-muted-foreground">{d.label}</dt>
                <dd className={cn('truncate text-right text-foreground', d.mono && 'font-mono text-xs')}>{d.wert}</dd>
              </div>
            ))}
          </dl>
        </Abschnitt>

        {unt?.lagerführung_aktiv && artikel.lager_aktiv && (
          <Abschnitt titel="Lager">
            <div className="grid grid-cols-3 gap-2">
              <Kennzahl label={<>Bestand <Button variant="ghost-muted" size="icon-xs" onClick={() => setBestandEdit(String(lagerBestand))} aria-label="Bestand bearbeiten">✎</Button></>}>
                {bestandEdit === null ? (
                  <p className={cn('text-lg font-semibold tabular-nums', unterschritten ? 'text-red-600 dark:text-red-400' : 'text-foreground')}>
                    {menge(lagerBestand)} <span className="text-xs font-normal text-muted-foreground">{artikel.einheit}</span>
                  </p>
                ) : (
                  <InlineZahl
                    wert={bestandEdit}
                    step={stepFuerEinheit(artikel.einheit)}
                    onChange={setBestandEdit}
                    onSave={() => bestandMut.mutate(bestandEdit)}
                    onCancel={() => setBestandEdit(null)}
                    saving={bestandMut.isPending}
                    label="Bestand"
                  />
                )}
              </Kennzahl>
              <Kennzahl label={<>Schwellwert <Button variant="ghost-muted" size="icon-xs" onClick={() => setMindestEdit(String(lagerMindest))} aria-label="Schwellwert bearbeiten">✎</Button></>}>
                {mindestEdit === null ? (
                  <p className="text-lg tabular-nums text-foreground">
                    {menge(lagerMindest)} <span className="text-xs text-muted-foreground">{artikel.einheit}</span>
                  </p>
                ) : (
                  <InlineZahl
                    wert={mindestEdit}
                    step={stepFuerEinheit(artikel.einheit)}
                    min="0"
                    onChange={setMindestEdit}
                    onSave={() => mindestMut.mutate(mindestEdit)}
                    onCancel={() => setMindestEdit(null)}
                    saving={mindestMut.isPending}
                    label="Schwellwert"
                  />
                )}
              </Kennzahl>
              <Kennzahl label="Minusbestand">
                <Badge shape="rounded" variant={artikel.minusbestand_erlaubt ? 'secondary' : 'warning'}>
                  {artikel.minusbestand_erlaubt ? 'Erlaubt' : 'Nicht erlaubt'}
                </Badge>
              </Kennzahl>
            </div>
            {unterschritten && (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                Bestand hat den Schwellwert erreicht oder unterschritten.
              </p>
            )}
          </Abschnitt>
        )}

        {artikel.beschreibung && (
          <Abschnitt titel="Beschreibung">
            <p className="whitespace-pre-wrap rounded-[14px] border border-table-card-border bg-table-card p-3.5 text-sm text-foreground shadow-table-card">{artikel.beschreibung}</p>
          </Abschnitt>
        )}

        <Abschnitt titel={`Verknüpfte Rechnungen (${rechnungen?.length ?? 0})`}>
          {rechnungen && rechnungen.length > 0 ? (
            <div className="divide-y divide-border/60 overflow-hidden rounded-[14px] border border-table-card-border bg-table-card shadow-table-card">
              {rechnungen.map((r, i) => (
                <div key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-foreground">{r.rechnungsnummer ?? `RE-${r.rechnung_id}`}</span>
                    {r.kunde_name && <span className="ms-2 text-muted-foreground">{r.kunde_name}</span>}
                  </div>
                  <div className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                    <div>{r.menge} {r.einheit}</div>
                    <div>{new Date(r.datum).toLocaleDateString('de-DE')}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Noch in keiner Rechnung verwendet.</p>
          )}
        </Abschnitt>
      </div>

      {/* Fuß */}
      <div className="shrink-0 border-t border-border px-5 py-3">
        {aktionFehler && <p className="mb-2 text-xs text-destructive">{aktionFehler}</p>}
        {!artikel.aktiv ? (
          <Button variant="outline" size="sm" onClick={() => aktiviereMut.mutate()} disabled={istPending} loading={aktiviereMut.isPending}>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} />
            Wieder aktivieren
          </Button>
        ) : kannGeloescht ? (
          loeschenBestaetigung ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-destructive">Wirklich löschen?</span>
              <Button variant="destructive" size="sm" onClick={() => { setAktionFehler(''); setLoeschenBestaetigung(false); loeschenMut.mutate() }} disabled={istPending}>
                Ja, löschen
              </Button>
              <Button variant="ghost-muted" size="sm" onClick={() => setLoeschenBestaetigung(false)}>Abbrechen</Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setLoeschenBestaetigung(true)} disabled={istPending} className="text-destructive">
              Löschen
            </Button>
          )
        ) : (
          <Button variant="ghost-muted" size="sm" onClick={() => { setAktionFehler(''); archiviereMut.mutate() }} disabled={istPending} loading={archiviereMut.isPending}>
            <HugeiconsIcon icon={Archive02Icon} size={16} />
            Archivieren
          </Button>
        )}
      </div>
    </div>
  )
}

function InlineZahl({ wert, step, min, onChange, onSave, onCancel, saving, label }: {
  wert: string
  step: number
  min?: string
  onChange: (v: string) => void
  onSave: () => void
  onCancel: () => void
  saving: boolean
  label: string
}) {
  return (
    <div className="flex items-center gap-1">
      <Input
        type="number" step={step} min={min}
        value={wert}
        onChange={e => onChange(e.target.value)}
        autoFocus
        aria-label={label}
        onKeyDown={e => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onCancel() }}
        className="h-7 px-1.5 text-right text-xs tabular-nums"
      />
      <Button size="icon-xs" onClick={onSave} disabled={saving} aria-label={`${label} speichern`}>✓</Button>
      <Button variant="ghost-muted" size="icon-xs" onClick={onCancel} aria-label="Abbrechen">×</Button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hauptseite
// ---------------------------------------------------------------------------

export function ArtikelPage() {
  const mxAuto = useMxAuto()
  const detailBreite = useDetailBreite('artikel')
  const formularBreite = useDetailBreite('artikel-formular', 560, 'w-[36rem]')
  const [suche, setSuche] = useState('')
  const [typFilter, setTypFilter] = useState<ArtikelTyp | ''>('')
  const [gruppeFilter, setGruppeFilter] = useState<number | ''>('')
  const [aktiv, setAktiv] = useState<boolean | undefined>(true)
  const [selected, setSelected] = useState<Artikel | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editArtikel, setEditArtikel] = useState<Artikel | undefined>()
  const [showGruppen, setShowGruppen] = useState(false)
  const [importOffen, setImportOffen] = useState(false)

  const { data: artikel, isLoading } = useQuery({
    queryKey: ['artikel', aktiv, typFilter],
    queryFn: () => getArtikel({ aktiv, typ: typFilter || undefined }),
  })

  const { data: alleGruppen = [] } = useQuery({
    queryKey: ['artikel-gruppen', typFilter || undefined],
    queryFn: () => getArtikelGruppen(typFilter || undefined, true),
  })

  // selected mit aktuellem Listeneintrag synchronisieren; schließt Detail-Panel wenn Item aus Liste verschwindet
  useEffect(() => {
    if (!selected || !artikel) return
    const aktuell = artikel.find(a => a.id === selected.id)
    if (aktuell) setSelected(aktuell)
    else setSelected(null)
  }, [artikel])

  const gefiltert = (artikel ?? []).filter(a => {
    if (gruppeFilter !== '' && a.gruppe_id !== gruppeFilter) return false
    if (!suche) return true
    const s = suche.toLowerCase()
    return (
      a.bezeichnung.toLowerCase().includes(s) ||
      a.artikelnummer.toLowerCase().includes(s) ||
      // Issue #471: eigener Artikelcode und Lieferanten-Artikelnummer durchsuchbar
      (a.artikelcode?.toLowerCase().includes(s) ?? false) ||
      (a.lieferanten_artikelnr?.toLowerCase().includes(s) ?? false) ||
      (a.lieferant?.firmenname.toLowerCase().includes(s) ?? false) ||
      (a.gruppe_obj?.name.toLowerCase().includes(s) ?? false)
    )
  })

  function openEdit(a: Artikel) {
    setEditArtikel(a)
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditArtikel(undefined)
  }

  const spalten: TableColumn<Artikel>[] = [
    {
      key: 'bezeichnung',
      header: 'Bezeichnung',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (a) => a.bezeichnung.toLowerCase(),
      cell: (a) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{a.bezeichnung}</span>
            {a.differenzbesteuerung && <Badge size="sm" shape="rounded" variant="warning">§25a</Badge>}
            {!a.aktiv && <Badge size="sm" shape="rounded" variant="secondary">inaktiv</Badge>}
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">{artikelNrAnzeige(a)}</span>
        </div>
      ),
    },
    {
      key: 'typ',
      header: 'Typ',
      width: '9.5rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 2,
      sortValue: (a) => TYP_LABELS[a.typ],
      cell: (a) => <TypBadge typ={a.typ} />,
    },
    {
      key: 'gruppe',
      header: 'Gruppe',
      width: '9rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 1,
      sortValue: (a) => a.gruppe_obj?.name ?? '',
      cell: (a) => a.gruppe_obj ? <span className="text-muted-foreground">{a.gruppe_obj.name}</span> : <span className="text-muted-foreground/50">—</span>,
    },
    {
      key: 'vk_brutto',
      header: 'VK brutto',
      width: '7.5rem',
      align: 'right',
      sortable: true,
      verticalAlign: 'middle',
      sortValue: (a) => parseFloat(a.vk_brutto || '0'),
      cell: (a) => <span className="font-medium text-foreground tabular-nums">{formatEuro(a.vk_brutto)}</span>,
    },
  ]

  return (
    <div className="flex h-full">
      {/* Liste – Inhalt wie auf dem Dashboard begrenzt und ausgerichtet */}
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-4">
          <div className="mb-8 flex items-center justify-between gap-3">
            <h1 className="text-5xl font-normal tracking-tight text-foreground">Artikel</h1>
            <div className="flex gap-2">
              <Button
                variant="ghost-muted"
                size="icon-lg"
                onClick={() => setImportOffen(true)}
                title="CSV importieren"
                aria-label="CSV importieren"
              >
                <span className="material-symbols-outlined text-xl">upload_file</span>
              </Button>
              <Button variant="outline" size="lg" onClick={() => setShowGruppen(true)}>
                Gruppen
              </Button>
              <Button size="lg" onClick={() => { setEditArtikel(undefined); setSelected(null); setShowForm(true) }}>
                + Neu
              </Button>
            </div>
          </div>

          {/* Suche */}
          <div className="relative mb-3">
            <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <Input
              data-search-input
              type="search"
              value={suche}
              onChange={e => setSuche(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape' && suche) { e.stopPropagation(); setSuche('') } }}
              placeholder="Suche nach Bezeichnung, Artikelnummer, Artikelcode, Gruppe …"
              aria-label="Artikel durchsuchen"
              className="h-10 rounded-xl pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {suche && (
              <ShadcnButton
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setSuche('')}
                aria-label="Suche leeren"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground"
              >
                <XIcon />
              </ShadcnButton>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentTabs
              value={typFilter || 'alle'}
              onChange={t => { setTypFilter(t === 'alle' ? '' : t); setGruppeFilter('') }}
              tabs={[
                { value: 'alle', label: 'Alle Typen', icon: GridViewIcon },
                ...(['artikel', 'dienstleistung', 'fremdleistung'] as const).map(t => ({ value: t, label: TYP_LABELS[t], icon: TYP_ICONS[t] })),
              ]}
              aria-label="Typ"
            />
            <SegmentTabs<'aktiv' | 'archiv'>
              className="ms-auto"
              value={aktiv === true ? 'aktiv' : 'archiv'}
              onChange={v => setAktiv(v === 'aktiv')}
              tabs={[
                { value: 'aktiv', label: 'Aktiv', icon: CheckmarkCircle02Icon },
                { value: 'archiv', label: 'Archiv', icon: Archive02Icon },
              ]}
              aria-label="Aktiv oder Archiv"
            />
          </div>
          {alleGruppen.length > 0 && (
            <SelectFeld
              value={gruppeFilter}
              onChange={e => setGruppeFilter(e.target.value === '' ? '' : Number(e.target.value))}
              aria-label="Gruppe"
              className="mt-2 w-full"
            >
              <option value="">Alle Gruppen</option>
              {alleGruppen.map(g => (
                <option key={g.id} value={g.id}>
                  {typFilter === '' ? `${GRUPPE_LABELS[g.typ]}: ` : ''}{g.name}
                </option>
              ))}
            </SelectFeld>
          )}
        </div>

        {/* Tabelle */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <DataTable<Artikel>
            data={gefiltert}
            columns={spalten}
            getRowId={(a) => String(a.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            defaultSort={{ key: 'bezeichnung', direction: 'asc' }}
            onRowClick={(a) => { setSelected(a); setShowForm(false); setEditArtikel(undefined) }}
            getRowClassName={(a) => cn(
              selected?.id === a.id && !showForm && 'bg-muted hover:bg-muted',
              !a.aktiv && 'opacity-60',
            )}
            emptyState={<p className="p-8 text-center text-sm text-muted-foreground">Keine Artikel gefunden.</p>}
          />
        </div>
      </div>

      {/* Formular als eigene Karte rechts neben dem Seitenbereich */}
      {showForm && (
        <SeitenPanel breite={formularBreite}>
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="flex items-center justify-between px-6 pt-6 pb-2">
              <h3 className="text-2xl font-normal tracking-tight text-foreground">
                {editArtikel ? 'Artikel bearbeiten' : 'Neuer Artikel'}
              </h3>
              <ShadcnButton onClick={closeForm} variant="ghost" size="icon" aria-label="Schließen">
                <XIcon />
              </ShadcnButton>
            </div>
            <div className="p-6 pt-4">
              <ArtikelFormModal
                key={editArtikel?.id ?? 'neu'}
                initial={editArtikel}
                onClose={closeForm}
                onSuccess={closeForm}
                onSaveArtikel={(neu) => setSelected(neu)}
                inline
              />
            </div>
          </div>
        </SeitenPanel>
      )}

      {/* Detail-Panel nur bei Auswahl, als eigene Karte rechts neben dem Seitenbereich */}
      {!showForm && selected && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <ArtikelDetail
              key={selected.id}
              artikel={selected}
              onEdit={() => openEdit(selected)}
              onClose={() => setSelected(null)}
            />
          </div>
        </SeitenPanel>
      )}

      {/* Gruppen-Modal */}
      {showGruppen && <GruppenModal onClose={() => setShowGruppen(false)} />}
      {importOffen && <ImportDialog typ="artikel" onClose={() => setImportOffen(false)} />}
    </div>
  )
}
