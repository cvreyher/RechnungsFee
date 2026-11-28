import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  berechneUStVA, speichereUStVA, getUStVAHistorie, getUStVAPdfUrl, getUStVAPosten,
  getJournalBelegUrl, getUnternehmen, openUrl, downloadUstvaXml,
  type UStVAErgebnis, type UStVAPosten,
} from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { ExportButtons } from '../../components/ExportButtons'
import { useBuchungsjahre } from '../../hooks/useBuchungsjahre'
import { SegmentTabs } from '@/components/SegmentTabs'
import { Alert02Icon, ArrowDown01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Calendar03Icon, CalendarRangeIcon, CreditCardIcon, Invoice01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { cn } from 'cn'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import { InstrumentModule } from '@/components/card/components/instrument-module'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// ---------------------------------------------------------------------------
// KZ-Metadaten – Reihenfolge wie im amtlichen Formular USt 1 A 2026
// [abschnitt, kz_nr, bezeichnung, ist_steuer, auto_berechenbar]
// ---------------------------------------------------------------------------
type KZMeta = [string, string, string, boolean, boolean]
const KZ_META: KZMeta[] = [
  ['A. Steuerpflichtige Ausgangsumsätze', '81', 'Umsätze 19 % – Bemessungsgrundlage', false, true],
  ['', '86', 'Umsätze 7 % – Bemessungsgrundlage', false, true],
  // Issue #457: KZ 87 laut Vordruck = steuerpflichtige Umsätze zu 0 % (nicht Ausfuhr) – manuell
  ['', '87', 'Umsätze zum Steuersatz von 0 % (§12 Abs. 3 UStG, z. B. Photovoltaik)', false, false],
  ['B. Steuerfreie Umsätze mit Vorsteuerabzug', '41', 'Innergemeinschaftliche Lieferungen (§4 Nr. 1b) an Abnehmer mit USt-IdNr.', false, true],
  ['', '43', 'Weitere steuerfreie Umsätze mit Vorsteuerabzug (z. B. Ausfuhrlieferungen, §4 Nr. 1a i. V. m. §6 UStG)', false, true],
  // Issue #492
  ['Steuerfreie Umsätze ohne Vorsteuerabzug', '48', 'Umsätze nach §4 Nr. 8 bis 29 UStG (z. B. Heilberufe, Unterricht)', false, true],
  ['Nicht im Inland steuerbare Umsätze', '21', 'Nicht steuerbare sonstige Leistungen im übrigen Gemeinschaftsgebiet (§3a Abs. 2 UStG)', false, true],
  ['', '45', 'Übrige nicht im Inland steuerbare Umsätze (u. a. §3a Abs. 2 UStG Drittland)', false, true],
  ['C. Innergemeinschaftliche Erwerbe', '89', 'Steuerpflichtige Erwerbe 19 % – Bemessungsgrundlage', false, true],
  ['', '93', 'Steuerpflichtige Erwerbe 7 % – Bemessungsgrundlage', false, true],
  ['', '90', 'Steuerpflichtige Erwerbe 0 % – Bemessungsgrundlage', false, true],
  ['', '95', 'Steuerpflichtige Erwerbe zu anderen Steuersätzen – Bemessungsgrundlage', false, true],
  ['', '98', 'Umsatzsteuer zu anderen Steuersätzen (ig. Erwerb)', true, true],
  ['D. Leistungsempfänger als Steuerschuldner (§13b UStG)', '46', 'Sonstige Leistungen EU-Unternehmer (§13b Abs. 1)', false, true],
  ['', '47', 'Umsatzsteuer §13b Abs. 1', true, true],
  ['', '84', 'Andere §13b-Leistungen (Abs. 2 Nr. 1, 2, 4–12)', false, true],
  ['', '85', 'Umsatzsteuer §13b Abs. 2', true, true],
  ['F. Abziehbare Vorsteuerbeträge', '66', 'Vorsteuer aus Rechnungen (§15 Abs. 1 Satz 1 Nr. 1 UStG)', false, true],
  ['', '61', 'Vorsteuer ig. Erwerb (§15 Abs. 1 Satz 1 Nr. 3 UStG)', false, true],
  ['', '62', 'Entstandene Einfuhrumsatzsteuer (§15 Abs. 1 Satz 1 Nr. 2 UStG)', false, true],
  ['', '67', 'Vorsteuer aus §13b-Leistungen (§15 Abs. 1 Satz 1 Nr. 4 UStG)', false, true],
]

const MONATE = ['', 'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

function zeitraumLabel(zeitraum: string): string {
  if (zeitraum.includes('-Q')) {
    const [jahr, q] = zeitraum.split('-Q')
    return `Q${q}/${jahr}`
  }
  try {
    const [jahr, mon] = zeitraum.split('-')
    return `${MONATE[parseInt(mon)]} ${jahr}`
  } catch { return zeitraum }
}

function euroFmt(v: string | number): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function kzKey(nr: string): keyof UStVAErgebnis {
  return `kz_${nr}` as keyof UStVAErgebnis
}

function formatDatumKurz(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

/** Aufklappbare KZ-Zeile (Issue #353) - zeigt bei Klick die einzelnen Journaleinträge/
 * Vorsteuer-Ansprüche, die zur Summe beigetragen haben. Nur aufklappbar wenn ein zeitraum
 * mitgegeben wurde (Zahllast-Zeile z.B. hat keine eigene KZ und bleibt starr).
 * Storno-Bündelung wie EÜR-Aufschlüsselung: Gegenbuchung eingerückt unter dem Original,
 * Badge „storniert"; stornierteAusblenden entfernt beide Paar-Hälften aus ihren KZ-Listen
 * (jeweils eine Zeile, Summen bleiben konsistent). */
function KZZeile({ kz, label, wert, istSteuer = false, bold = false, zeitraum, gerundetWert, stornierteAusblenden = false }:
  { kz: string; label: string; wert: string; istSteuer?: boolean; bold?: boolean; zeitraum?: string; gerundetWert?: string; stornierteAusblenden?: boolean }) {
  const navigate = useNavigate()
  const [offen, setOffen] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const n = parseFloat(wert)
  const negativ = n < 0
  const aufklappbar = !!zeitraum && kz !== '—' && n !== 0

  const { data: posten, isLoading } = useQuery({
    queryKey: ['ustva-posten', zeitraum, kz],
    queryFn: () => getUStVAPosten(zeitraum!, kz),
    enabled: offen && aufklappbar,
  })

  // Paarbildung innerhalb dieser KZ-Liste: Gegenbuchung → Original (referenz = Belegnr.)
  const sichtbar: { original: UStVAPosten; gegenbuchung: UStVAPosten | null }[] = []
  if (posten?.length) {
    const nachReferenz = new Map(posten.map(p => [p.referenz, p]))
    for (const p of posten) {
      if (p.ist_storno) {
        const original = p.storno_von_belegnr ? nachReferenz.get(p.storno_von_belegnr) : undefined
        if (original) {
          const paar = sichtbar.find(g => g.original === original)
          if (paar) paar.gegenbuchung = p
          else sichtbar.push({ original, gegenbuchung: p })
          continue
        }
      }
      sichtbar.push({ original: p, gegenbuchung: null })
    }
  }
  // Filter: komplette Paar-Hälften ausblenden (Original und Gegenbuchung können in
  // unterschiedlichen KZ-Listen liegen - beide verschwinden, keine Liste verliert Konsistenz)
  const gefiltert = stornierteAusblenden
    ? sichtbar.filter(g => !(g.original.storniert || (g.original.ist_storno && !g.gegenbuchung)))
    : sichtbar

  async function oeffneZahlungsbeleg(id: number) {
    setFehler(null)
    try { await openUrl(await getJournalBelegUrl(id)) }
    catch (e) { setFehler(e instanceof Error ? e.message : 'Zahlungsbeleg konnte nicht geöffnet werden') }
  }

  const postenZeile = (p: UStVAPosten, istGegenbuchung: boolean) => (
    <div
      key={`${p.quelle}-${p.quelle_id}`}
      className={cn('flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs', istGegenbuchung && 'ml-5')}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="shrink-0 tabular-nums text-muted-foreground">{formatDatumKurz(p.datum)}</span>
        <span className={cn('truncate', p.storniert ? 'text-muted-foreground line-through' : 'text-foreground')}>{p.beschreibung}</span>
        {p.storniert && p.storno_belegnr && (
          <Badge variant="warning" size="sm" shape="rounded">storniert ↯ {p.storno_belegnr}</Badge>
        )}
        {istGegenbuchung && p.storno_von_belegnr && (
          <Badge variant="warning" size="sm" shape="rounded">↳ Storno zu {p.storno_von_belegnr}</Badge>
        )}
        {!istGegenbuchung && p.referenz && <span className="shrink-0 text-muted-foreground">({p.referenz})</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className={cn('font-medium tabular-nums', parseFloat(p.betrag) < 0 ? 'text-destructive' : 'text-foreground')}>{euroFmt(p.betrag)}</span>
        {p.rechnung_id != null && p.rechnungsnummer && (
          <Badge
            variant="info"
            shape="rounded"
            render={<button type="button" />}
            title={`Zur Rechnung ${p.rechnungsnummer} springen`}
            onClick={(e) => { e.stopPropagation(); navigate(`/rechnungen?open=${p.rechnung_id}`) }}
            className="cursor-pointer"
          >
            <HugeiconsIcon icon={Invoice01Icon} />
            {p.rechnungsnummer}
            <HugeiconsIcon icon={ArrowUpRight01Icon} />
          </Badge>
        )}
        {p.quelle === 'journal' && (
          <Badge
            variant="secondary"
            shape="rounded"
            render={<button type="button" />}
            title="Zahlungsbeleg öffnen"
            onClick={(e) => { e.stopPropagation(); oeffneZahlungsbeleg(p.quelle_id) }}
            className="cursor-pointer font-mono"
          >
            <HugeiconsIcon icon={CreditCardIcon} />
            {p.referenz}
            <HugeiconsIcon icon={ArrowUpRight01Icon} />
          </Badge>
        )}
      </div>
    </div>
  )

  return (
    <div>
      <div
        onClick={() => aufklappbar && setOffen(o => !o)}
        className={cn('flex items-center gap-3 px-4 py-2.5', bold && 'py-3', aufklappbar && 'cursor-pointer select-none hover:bg-muted/50')}
      >
        <Badge variant={bold || kz === '—' ? 'secondary' : 'default'} shape="rounded" className="w-9 shrink-0 font-semibold tabular-nums">
          {kz}
        </Badge>
        <span className={cn(
          'flex flex-1 items-center gap-1.5 text-sm',
          istSteuer ? 'text-xs text-muted-foreground' : bold ? 'font-medium text-foreground' : 'text-foreground',
        )}>
          {label}
          {aufklappbar && (
            <HugeiconsIcon icon={offen ? ArrowDown01Icon : ArrowRight01Icon} size={14} className="text-muted-foreground" />
          )}
        </span>
        <span className={cn('text-sm font-medium tabular-nums', negativ ? 'text-green-600 dark:text-green-400' : 'text-foreground')}>
          {n === 0 ? <span className="text-muted-foreground">—</span> : euroFmt(wert)}
        </span>
      </div>
      {gerundetWert !== undefined && gerundetWert !== wert && (
        <p className="-mt-1.5 pb-2 pl-16 pr-4 text-xs text-muted-foreground">
          ELSTER-Eingabewert (volle Euro, §123 AO): <span className="tabular-nums">{euroFmt(gerundetWert)}</span>
        </p>
      )}
      {offen && aufklappbar && (
        <div className="space-y-1 pb-3 pl-16 pr-4">
          {fehler && <p className="py-1 text-xs text-destructive">{fehler}</p>}
          {isLoading ? (
            <p className="py-1 text-xs text-muted-foreground">Lade Posten…</p>
          ) : !posten?.length ? (
            <p className="py-1 text-xs text-muted-foreground">Keine Einzelposten gefunden.</p>
          ) : (
            // Index im Key: eine Rechnung ab dem Stichtag (Issue #497) kann im selben Monat mehrere
            // Posten mit gleicher quelle_id haben (Rechnung, Storno, Skonto)
            gefiltert.map((g, i) => (
              <div key={g.original.quelle + '-' + g.original.quelle_id + '-' + i} className={g.original.storniert ? 'opacity-60' : ''}>
                {postenZeile(g.original, false)}
                {g.gegenbuchung && postenZeile(g.gegenbuchung, true)}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function Abschnitt({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <InstrumentModule variant="table" eyebrow={titel} className="mb-4" bodyClassName="divide-y divide-border overflow-hidden p-0">
      {children}
    </InstrumentModule>
  )
}

export function UStVAPage() {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()
  const now = new Date()
  const [modus, setModus] = useState<'monat' | 'quartal'>('quartal')
  const [modusInitialisiert, setModusInitialisiert] = useState(false)
  const [jahr, setJahr] = useState(now.getFullYear())
  const [monat, setMonat] = useState(now.getMonth() + 1)
  const [quartal, setQuartal] = useState(Math.ceil((now.getMonth() + 1) / 3))
  const [exportFehler, setExportFehler] = useState<string | null>(null)
  const [pdfGeoeffnet, setPdfGeoeffnet] = useState(false)
  const [stornierteAusblenden, setStornierteAusblenden] = useState(false)
  // Manuelle Korrekturen für nicht-auto-berechnete KZs
  const [manuell, setManuell] = useState<Partial<Record<string, string>>>({})
  const [manuellOffen, setManuellOffen] = useState(false)

  const zeitraum = modus === 'quartal'
    ? `${jahr}-Q${quartal}`
    : `${jahr}-${String(monat).padStart(2, '0')}`

  const { data: unt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  const { data: historie } = useQuery({ queryKey: ['ustva-historie'], queryFn: getUStVAHistorie })

  // Modus einmalig aus den Stammdaten übernehmen, sobald sie geladen sind - State beim Laden
  // direkt im Rendern anpassen statt per Effekt (kein Zusatz-Render)
  if (unt && !modusInitialisiert) {
    setModusInitialisiert(true)
    const r = unt.voranmeldungsrhythmus
    if (r === 'monat' || r === 'quartal') setModus(r)
  }

  const { data: ergebnis, isLoading, error } = useQuery({
    queryKey: ['ustva-berechnen', zeitraum],
    queryFn: () => berechneUStVA(zeitraum),
    // Issue #430: zusätzlich zu Kleinunternehmern auch bei Finanzamt-Befreiung (§18 Abs. 2
    // Satz 3 UStG, voranmeldungsrhythmus="keine") die Berechnung nicht unnötig anstoßen.
    // Issue #459: Kleinunternehmer trotzdem berechnen lassen - das Backend meldet für sie nur
    // §13b/ig. Erwerb und sonst "befreit".
    enabled: !!unt && (!!unt.ist_kleinunternehmer || unt.voranmeldungsrhythmus !== 'keine'),
  })

  const speichernMut = useMutation({
    mutationFn: speichereUStVA,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ustva-historie'] })
      toast.success(`Voranmeldung ${zeitraumLabel(zeitraum)} gespeichert`)
    },
    onError: (e: Error) => toast.error('Voranmeldung konnte nicht gespeichert werden', { description: e.message }),
  })

  async function handleExport(format: 'pdf' | 'xml') {
    setExportFehler(null); setPdfGeoeffnet(false)
    try {
      if (format === 'xml') {
        await downloadUstvaXml(zeitraum)
      } else {
        await openUrl(await getUStVAPdfUrl(zeitraum))
        setPdfGeoeffnet(true)
      }
    } catch (e) {
      setExportFehler(e instanceof Error ? e.message : 'Export fehlgeschlagen')
    }
  }

  // Wert aus Ergebnis + manuelle Überschreibung
  function kzWert(nr: string): string {
    if (manuell[nr] !== undefined) return manuell[nr]!
    if (!ergebnis) return '0'
    return String(ergebnis[kzKey(nr)] ?? '0')
  }

  // Alle KZ zusammenbauen (auto + manuell) für Speichern
  function alleKZ() {
    const base: Record<string, string> = {}
    for (const [,nr] of KZ_META) base[`kz_${nr}`] = kzWert(nr)
    base['zahllast'] = berechneZahllast()
    return base
  }

  // Speichern braucht zusätzlich den Zeitraum (Pflichtfeld im Backend) - fehlte bisher, versteckt
  // hinter einem „as any“: jede gespeicherte Voranmeldung scheiterte mit einem Validierungsfehler
  function speicherDaten(): Parameters<typeof speichereUStVA>[0] {
    return { ...alleKZ(), zeitraum } as unknown as Parameters<typeof speichereUStVA>[0]
  }

  function berechneZahllast(): string {
    // kz_89/93/90 sind reine Bemessungsgrundlagen (feste Sätze 19%/7%/0% – die Steuer wird
    // bei festen Sätzen nicht separat gemeldet, siehe Backend-Kommentar). Für die Zahllast
    // hier aus BG × Satz ableiten, analog zur Backend-Berechnung (Issue #272).
    const steuerIge = parseFloat(kzWert('89') || '0') * 0.19 + parseFloat(kzWert('93') || '0') * 0.07
    const ust = ['83','88','98','47','85'].reduce((s, nr) => s + parseFloat(kzWert(nr) || '0'), 0) + steuerIge
    const vst = ['66','61','62','67'].reduce((s, nr) => s + parseFloat(kzWert(nr) || '0'), 0)
    return (ust - vst).toFixed(2)
  }

  const jahre = useBuchungsjahre()  // Issue #589: nur Jahre mit Buchungen + aktuelles
  const rhythmus = unt?.voranmeldungsrhythmus ?? 'quartal'

  // Abschnitte mit mindestens einem Nicht-Null-Wert für die Anzeige ermitteln
  function renderKZTabelle() {
    const gruppen: { abschnitt: string; zeilen: KZMeta[] }[] = []
    let aktGruppe: { abschnitt: string; zeilen: KZMeta[] } | null = null

    // Abschnitt aus KZ_META mitführen, auch über KZs ohne Wert hinweg - sonst landet z. B. KZ 43
    // unter „A.“, wenn im Zeitraum nur KZ 81 und KZ 43 belegt sind
    let metaAbschnitt = ''
    for (const meta of KZ_META) {
      const [abschnitt, nr] = meta
      if (abschnitt) metaAbschnitt = abschnitt
      const wert = parseFloat(kzWert(nr) || '0')
      if (wert === 0) continue

      const effAbschnitt: string = metaAbschnitt
      if (!aktGruppe || effAbschnitt !== aktGruppe.abschnitt) {
        aktGruppe = { abschnitt: effAbschnitt, zeilen: [] }
        gruppen.push(aktGruppe)
      }
      aktGruppe.zeilen.push(meta)
    }
    return gruppen
  }

  const zahllast = ergebnis ? berechneZahllast() : null
  const gruppen = ergebnis && !ergebnis.befreit ? renderKZTabelle() : []
  // Issue #428: die vom Backend mitgelieferte ELSTER-Voraussicht berücksichtigt nur die
  // automatisch berechneten KZs - bei einer manuellen Ergänzung (z.B. KZ 41 EU-Lieferungen)
  // wäre der Vergleich irreführend, da zahllast_elster_voraussichtlich die Ergänzung nicht kennt.
  const hatManuelleUeberschreibung = Object.values(manuell).some(v => v !== undefined && v !== '')
  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <h1 className="text-5xl font-normal tracking-tight text-foreground">UStVA – Anzeigehilfe</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Berechnet Kennziffern aus deinen Journalbuchungen (Ist-Versteuerung).
        Trage die Beträge in{' '}
        <Button variant="link" type="button" onClick={() => openUrl('https://www.elster.de')}
          className="h-auto p-0 align-baseline">ELSTER</Button>{' '}
        ein oder gib sie an deinen Steuerberater.
      </p>

      {/* Zeitraum-Auswahl */}
      <InstrumentModule
        variant="table-compact"
        eyebrow="Zeitraum"
        className="mb-6"
        readout={isLoading ? 'Berechne…' : undefined}
        action={ergebnis && (
          <div className="flex items-center gap-2">
            <ExportButtons formats={hatManuelleUeberschreibung ? ['pdf'] : ['pdf', 'xml']} onExport={handleExport} />
            <Button size="lg" type="button" onClick={() => speichernMut.mutate(speicherDaten())}
              loading={speichernMut.isPending} disabled={ergebnis.befreit}>
              Speichern
            </Button>
          </div>
        )}
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Typ</Label>
            <SegmentTabs
              value={modus}
              onChange={setModus}
              aria-label="Typ"
              tabs={[
                { value: 'quartal', label: 'Vierteljährlich', icon: CalendarRangeIcon },
                { value: 'monat', label: 'Monatlich', icon: Calendar03Icon },
              ]}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Jahr</Label>
            <SelectFeld value={jahr} onChange={e => setJahr(Number(e.target.value))} aria-label="Jahr">
              {jahre.map(j => <option key={j} value={j}>{j}</option>)}
            </SelectFeld>
          </div>
          {modus === 'quartal' ? (
            <div className="space-y-1.5">
              <Label>Quartal</Label>
              <SelectFeld value={quartal} onChange={e => setQuartal(Number(e.target.value))} aria-label="Quartal">
                {[1,2,3,4].map(q => <option key={q} value={q}>Q{q}</option>)}
              </SelectFeld>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Monat</Label>
              <SelectFeld value={monat} onChange={e => setMonat(Number(e.target.value))} aria-label="Monat">
                {MONATE.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
              </SelectFeld>
            </div>
          )}
          {ergebnis && (
            <Label className="ml-auto h-8 cursor-pointer font-normal">
              <Checkbox checked={stornierteAusblenden} onCheckedChange={(v) => setStornierteAusblenden(v === true)} />
              Stornierte ausblenden
            </Label>
          )}
        </div>
        {(rhythmus !== modus || hatManuelleUeberschreibung || pdfGeoeffnet || exportFehler) && (
          <div className="mt-3 space-y-1 text-xs">
            {rhythmus !== modus && (
              <p className="text-amber-600 dark:text-amber-400">
                Hinweis: Einstellung ist <strong>{rhythmus === 'quartal' ? 'Vierteljährlich' : 'Monatlich'}</strong>.
              </p>
            )}
            {hatManuelleUeberschreibung && <p className="text-amber-600 dark:text-amber-400">ELSTER-XML nur ohne manuelle Felder – trag sie direkt in Mein ELSTER ein.</p>}
            {pdfGeoeffnet && <p className="text-emerald-600 dark:text-emerald-400">✓ PDF geöffnet</p>}
            {exportFehler && <p className="text-destructive">{exportFehler}</p>}
          </div>
        )}
      </InstrumentModule>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <HugeiconsIcon icon={Alert02Icon} />
          <AlertDescription>{(error as Error).message}</AlertDescription>
        </Alert>
      )}

      {ergebnis && (
        <>
          <h2 className="mb-3 text-lg font-medium tracking-tight text-foreground">{zeitraumLabel(zeitraum)}</h2>

          {ergebnis.hinweis && (
            <Alert className="mb-4">
              <HugeiconsIcon icon={Alert02Icon} />
              <AlertDescription>{ergebnis.hinweis}</AlertDescription>
            </Alert>
          )}

          {!ergebnis.befreit && (
            <>
              {/* Auto-berechnete Felder – nur mit Wert */}
              {gruppen.length === 0 ? (
                <p className="mb-4 text-sm text-muted-foreground">Keine Buchungen im Zeitraum.</p>
              ) : gruppen.map(({ abschnitt, zeilen }) => (
                <Abschnitt key={abschnitt} titel={abschnitt}>
                  {zeilen.map(([, nr, bezeichnung, istSteuer]) => (
                    <KZZeile key={nr} kz={nr} label={bezeichnung}
                      wert={kzWert(nr)} istSteuer={istSteuer} zeitraum={zeitraum}
                      gerundetWert={manuell[nr] === undefined ? ergebnis.gerundet?.[nr] : undefined}
                      stornierteAusblenden={stornierteAusblenden} />
                  ))}
                </Abschnitt>
              ))}

              {/* Manuelle Felder – nicht für Kleinunternehmer (melden nur §13b/ig. Erwerb, Issue #459) */}
              {!ergebnis.ist_kleinunternehmer && (
                <InstrumentModule
                  variant="table"
                  eyebrow="Manuelle Felder (Umsätze 0 %)"
                  className="mb-4"
                  bareBody={!manuellOffen}
                  action={
                    <Button type="button" variant="ghost" size="sm" onClick={() => setManuellOffen(o => !o)} aria-expanded={manuellOffen}>
                      {manuellOffen ? 'Ausblenden' : 'Einblenden'}
                    </Button>
                  }
                  bodyClassName="divide-y divide-border overflow-hidden p-0"
                >
                  {manuellOffen ? KZ_META.filter(([,,, , auto]) => !auto).map(([, nr, bezeichnung]) => (
                    <div key={nr} className="flex items-center gap-3 px-4 py-2">
                      <Badge variant="secondary" shape="rounded" className="w-9 shrink-0 font-semibold tabular-nums">{nr}</Badge>
                      <span className="flex-1 text-xs text-muted-foreground">{bezeichnung}</span>
                      <Input
                        type="number" step="0.01" min="0"
                        value={manuell[nr] ?? ''}
                        onChange={e => setManuell(m => ({ ...m, [nr]: e.target.value }))}
                        placeholder="0,00"
                        aria-label={`KZ ${nr}`}
                        className="w-28 text-right"
                      />
                    </div>
                  )) : null}
                </InstrumentModule>
              )}

              {/* Zahllast */}
              {zahllast !== null && (
                <Abschnitt titel="H. Vorauszahlung / Überschuss">
                  <KZZeile kz="—"
                    label={`${parseFloat(zahllast) < 0 ? 'Verbleibender Überschuss (Erstattung)' : 'Umsatzsteuer-Vorauszahlung'} (centgenau laut Buchhaltung)`}
                    wert={zahllast} bold />
                  {!hatManuelleUeberschreibung && ergebnis.zahllast_rundungsdifferenz !== undefined
                    && parseFloat(ergebnis.zahllast_rundungsdifferenz) !== 0 && (
                    <KZZeile kz="—"
                      label={`${parseFloat(ergebnis.zahllast_elster_voraussichtlich ?? '0') < 0 ? 'Verbleibender Überschuss (Erstattung)' : 'Umsatzsteuer-Vorauszahlung'} (voraussichtlich laut ELSTER)`}
                      wert={ergebnis.zahllast_elster_voraussichtlich ?? '0'} istSteuer />
                  )}
                </Abschnitt>
              )}

              {!hatManuelleUeberschreibung && ergebnis.zahllast_rundungsdifferenz !== undefined
                && parseFloat(ergebnis.zahllast_rundungsdifferenz) !== 0 && (
                <p className="mb-4 text-xs text-amber-600 dark:text-amber-400">
                  ELSTER erwartet Bemessungsgrundlagen in vollen Euro (§123 AO) und berechnet die
                  Steuer bei festen Sätzen daraus selbst – die tatsächliche ELSTER-Zahllast weicht
                  dadurch um {euroFmt(ergebnis.zahllast_rundungsdifferenz)} von der hier centgenau
                  nach deinen Buchungen berechneten ab. Das ist normal und kein Fehler.
                </p>
              )}

              <p className="mt-2 text-xs text-muted-foreground">
                Grundlage: Journalbuchungen {ergebnis.von} bis {ergebnis.bis} (Ist-Versteuerung).
                Felder mit grauem KZ-Chip sind manuell einzutragen.
              </p>
            </>
          )}
        </>
      )}

      {/* Historie */}
      {historie && historie.length > 0 && (
        <InstrumentModule variant="table" eyebrow="Gespeicherte Voranmeldungen" className="mt-8" bodyClassName="divide-y divide-border overflow-hidden p-0">
          {historie.map(e => (
            <div key={e.zeitraum} className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">{zeitraumLabel(e.zeitraum)}</span>
                <Badge variant="secondary" size="sm" shape="rounded">{e.zeitraum_typ}</Badge>
              </div>
              <span className={cn('text-sm font-medium tabular-nums', e.zahllast < 0 ? 'text-green-600 dark:text-green-400' : 'text-foreground')}>
                {euroFmt(e.zahllast)}
              </span>
            </div>
          ))}
        </InstrumentModule>
      )}
    </div>
  )
}
