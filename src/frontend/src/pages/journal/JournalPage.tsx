import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useQuery } from '@tanstack/react-query'
import { getJournal, getJournalJahre, getKategorien, getKassenbuchExportUrl, getJournalExportUrl, openUrl, type JournalEintrag, type Schnellbuchung } from '../../api/client'
import { BuchungForm } from './BuchungForm'
import { BuchungsHinweisDialog } from '../../components/BuchungsHinweisDialog'
import { TagesabschlussDialog } from './TagesabschlussDialog'
import { BuchungDetail } from './BuchungDetail'
import { SchnellbuchungenLeiste } from './SchnellbuchungenLeiste'
import { DateInput } from '../../components/DateInput'
import { journalFilter } from '../../store/filterStore'
import { betragPasst, jahresAuswahl } from '../../utils/betragssuche'
import { SegmentTabs } from '@/components/SegmentTabs'
import {
  ArrowDownLeft01Icon, ArrowUpRight01Icon, Calendar01Icon, Calendar03Icon, Calendar04Icon, CalendarAdd01Icon,
  Csv01Icon, GridViewIcon, Invoice01Icon, Link01Icon, MoreHorizontalIcon, Notebook01Icon, Pdf01Icon, Search01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { XIcon } from 'lucide-react'
import { cn } from 'cn'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { TitleCard } from '@/components/card/components/title-card'
import { Badge } from '@/components/status-badge/components/ui/badge'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/dropdown-menu/components/dropdown-menu'
import { SeitenPanel } from '@/components/seiten-panel'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useDetailBreite } from '../../hooks/useDetailBreite'

const FILTER_FELD =
  'h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

const AUSGEWAEHLT = 'bg-primary/10 shadow-[inset_2px_0_0_var(--color-primary)] hover:bg-primary/15'

function formatEuro(val: string | number): string {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function formatDatum(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function aktuellerMonat(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

type FilterModus = 'monat' | 'datum' | 'zeitraum' | 'alle' | 'jahr'
const STORNOS_AUSBLENDEN_KEY = 'journal_stornos_ausblenden'

function heuteIso(): string {
  return new Date().toISOString().slice(0, 10)
}

// Issue #424 Folgefund: eine Ausgabe ohne Vorsteuerabzug (Kleinunternehmer §19,
// oder jede sonstige nicht abzugsfähige USt) zeigte trotzdem den irreführenden
// Split "Netto + Vorsteuer X%" - als würde tatsächlich Vorsteuer abgezogen. Die
// nicht erstattungsfähige USt ist für die Buchführung schlicht Teil der Ausgabe
// (siehe EÜR/Dashboard-Fix), nicht separat ausgewiesen. Einnahme-Seite und
// Storno-einer-Einnahme (konto_ust 1776/1771, art dabei "Ausgabe") bleiben
// unverändert nach ust_betrag, da dort immer eine echte USt-Buchung vorliegt.
function hatUstZeile(e: JournalEintrag): boolean {
  const istAusgabeAufEinnahmeKonto = e.art === 'Ausgabe'
    && (e.konto_ust_skr03 === '1776' || e.konto_ust_skr03 === '1771')
  return (e.art === 'Einnahme' || istAusgabeAufEinnahmeKonto)
    ? parseFloat(e.ust_betrag) > 0
    : e.vorsteuerabzug && parseFloat(e.ust_betrag) > 0
}

// 1776/1771 = Umsatzsteuer-Konto (auch bei Forderungsausfall art='Ausgabe', Issue #113)
function ustBezeichnung(e: JournalEintrag): string {
  return (e.art === 'Einnahme' || e.konto_ust_skr03 === '1776' || e.konto_ust_skr03 === '1771')
    ? `Umsatzsteuer ${e.ust_satz} %`
    : `Vorsteuer ${e.ust_satz} %`
}

export function JournalPage() {
  const navigate = useNavigate()
  const mxAuto = useMxAuto()
  const detailBreite = useDetailBreite('journal')

  // Filter: Lazy-Init aus Store → bleibt beim Navigieren erhalten bis Programmende
  const [filterModus, _setFilterModus] = useState<FilterModus>(() => journalFilter.modus)
  const setFilterModus = (m: FilterModus) => { journalFilter.modus = m; _setFilterModus(m) }

  const [monat, _setMonat] = useState<string>(() => journalFilter.monat)
  const setMonat = (m: string) => { journalFilter.monat = m; _setMonat(m) }

  const [datum, _setDatum] = useState<string>(() => journalFilter.datum)
  const setDatum = (d: string) => { journalFilter.datum = d; _setDatum(d) }

  const [datumVon, _setDatumVon] = useState<string>(() => journalFilter.datumVon)
  const setDatumVon = (d: string) => { journalFilter.datumVon = d; _setDatumVon(d) }

  const [datumBis, _setDatumBis] = useState<string>(() => journalFilter.datumBis)
  const setDatumBis = (d: string) => { journalFilter.datumBis = d; _setDatumBis(d) }

  const [art, _setArt] = useState<'' | 'Einnahme' | 'Ausgabe'>(() => journalFilter.art)
  const setArt = (a: '' | 'Einnahme' | 'Ausgabe') => { journalFilter.art = a; _setArt(a) }

  const [kategorieId, _setKategorieId] = useState<string>(() => journalFilter.kategorieId)
  const setKategorieId = (k: string) => { journalFilter.kategorieId = k; _setKategorieId(k) }

  const [zahlungsartTyp, _setZahlungsartTyp] = useState<'' | 'bar' | 'unbar'>(() => journalFilter.zahlungsartTyp)
  const setZahlungsartTyp = (z: '' | 'bar' | 'unbar') => { journalFilter.zahlungsartTyp = z; _setZahlungsartTyp(z) }

  const [nurBebuchte, _setNurBebuchte] = useState<boolean>(() => journalFilter.nurBebuchte)
  const setNurBebuchte = (v: boolean) => { journalFilter.nurBebuchte = v; _setNurBebuchte(v) }
  // Issue #565: Jahr wählbar statt fest das aktuelle Jahr, dazu Text-/Betragssuche
  const [jahr, _setJahr] = useState<number>(() => journalFilter.jahr)
  const setJahr = (j: number) => { journalFilter.jahr = j; _setJahr(j) }
  const [suche, _setSuche] = useState<string>(() => journalFilter.suche)
  const setSuche = (s: string) => { journalFilter.suche = s; _setSuche(s) }
  const [gruppeIdFilter, setGruppeIdFilter] = useState<number | null>(null)
  // Issue #602: stornierte Originale + Stornos nur in der Ansicht ausblenden (pro Gerät gespeichert,
  // Standard eingeblendet). Summen, Exporte und Korrektur-Kette bleiben vollständig.
  const [stornosAusblenden, _setStornosAusblenden] = useState<boolean>(() => {
    try { return localStorage.getItem(STORNOS_AUSBLENDEN_KEY) === '1' } catch { return false }
  })
  const setStornosAusblenden = (v: boolean) => {
    _setStornosAusblenden(v)
    try { localStorage.setItem(STORNOS_AUSBLENDEN_KEY, v ? '1' : '0') } catch {}
  }
  const [showBuchung, setShowBuchung] = useState(false)
  const [buchungsHinweis, setBuchungsHinweis] = useState<string | null>(null)  // Issue #497
  const [schnellbuchungWerte, setSchnellbuchungWerte] = useState<Schnellbuchung | null>(null)
  const [showAbschluss, setShowAbschluss] = useState(false)
  const [bearbeitenEintrag, setBearbeitenEintrag] = useState<JournalEintrag | null>(null)
  const [aktiverEintragId, setAktiverEintragId] = useState<number | null>(null)
  const [kassenbuchLaedt, setKassenbuchLaedt] = useState(false)
  const [exportLaedt, setExportLaedt] = useState(false)
  const [csvErfolg, setCsvErfolg] = useState<string | null>(null)

  const aktivesJahr = jahr

  function handleSchnellbuchung(preset: Schnellbuchung) {
    setSchnellbuchungWerte(preset)
    setBearbeitenEintrag(null)
    setShowBuchung(true)
  }

  function datumVorschlagFuerNeueBuchung(): string {
    const t = new Date().toISOString().slice(0, 10)
    if (filterModus === 'monat') return t.startsWith(monat) ? t : ''
    if (filterModus === 'datum') return datum === t ? t : ''
    if (filterModus === 'zeitraum') return datumVon <= t && t <= datumBis ? t : ''
    return t.startsWith(String(jahr)) ? t : '' // 'jahr' / 'alle' → gewähltes Jahr
  }

  const filterParams = filterModus === 'monat'
    ? { monat }
    : filterModus === 'datum'
      ? { datum_von: datum, datum_bis: datum }
      : filterModus === 'zeitraum'
        ? { datum_von: datumVon, datum_bis: datumBis }
        : { datum_von: `${aktivesJahr}-01-01`, datum_bis: `${aktivesJahr}-12-31` }

  function kassenbuchDatumsbereich(): { von: string; bis: string } {
    if (filterModus === 'monat') {
      const [y, m] = monat.split('-').map(Number)
      const von = `${y}-${String(m).padStart(2, '0')}-01`
      const letzterTag = new Date(y, m, 0).getDate()
      const bis = `${y}-${String(m).padStart(2, '0')}-${String(letzterTag).padStart(2, '0')}`
      return { von, bis }
    }
    if (filterModus === 'datum') return { von: datum, bis: datum }
    if (filterModus === 'zeitraum') return { von: datumVon, bis: datumBis }
    return { von: `${aktivesJahr}-01-01`, bis: `${aktivesJahr}-12-31` }
  }

  async function handleKassenbuchExport(format: 'pdf' | 'csv') {
    setKassenbuchLaedt(true)
    setCsvErfolg(null)
    try {
      const { von, bis } = kassenbuchDatumsbereich()
      const url = await getKassenbuchExportUrl(von, bis, format)
      await openUrl(url)
      if (format === 'csv') setCsvErfolg('Kassenbuch als CSV exportiert und in deinen Downloads gespeichert.')
    } catch (e) {
      toast.error('Kassenbuch-Export fehlgeschlagen', { description: e instanceof Error ? e.message : undefined })
    } finally {
      setKassenbuchLaedt(false)
    }
  }

  async function handleJournalExport(format: 'pdf' | 'csv') {
    setExportLaedt(true)
    setCsvErfolg(null)
    try {
      const p: Parameters<typeof getJournalExportUrl>[0] = { format }
      if (filterModus === 'monat') {
        p.monat = monat
      } else if (filterModus === 'datum') {
        p.datum_von = datum
        p.datum_bis = datum
      } else if (filterModus === 'zeitraum') {
        p.datum_von = datumVon
        p.datum_bis = datumBis
      } else {
        p.datum_von = `${aktivesJahr}-01-01`
        p.datum_bis = `${aktivesJahr}-12-31`
      }
      if (art) p.art = art
      if (kategorieId) p.kategorie_id = Number(kategorieId)
      if (zahlungsartTyp) p.zahlungsart_typ = zahlungsartTyp
      const url = await getJournalExportUrl(p)
      await openUrl(url)
      if (format === 'csv') setCsvErfolg('Journal als CSV exportiert und in deinen Downloads gespeichert.')
    } catch (e) {
      toast.error('Journal-Export fehlgeschlagen', { description: e instanceof Error ? e.message : undefined })
    } finally {
      setExportLaedt(false)
    }
  }

  const { data: eintraege, isLoading } = useQuery({
    // jahr gehört in den Schlüssel (Issue #603-Folgemeldung): sonst lud ein Jahreswechsel nichts neu
    queryKey: ['journal', filterModus, monat, datum, datumVon, datumBis, jahr, art, kategorieId, zahlungsartTyp, gruppeIdFilter],
    queryFn: () => gruppeIdFilter
      // Korrektur-Kette anzeigen: ignoriert Datum/Kategorie/Art-Filter bewusst, damit
      // Original+Storno+Neu auch bei abweichendem Datum vollstaendig sichtbar sind.
      ? getJournal({ gruppe_id: gruppeIdFilter })
      : getJournal({
          ...filterParams,
          art: art || undefined,
          kategorie_id: kategorieId ? Number(kategorieId) : undefined,
          zahlungsart_typ: zahlungsartTyp || undefined,
        }),
  })

  // Datum-/Belegdatum-Sortierung (Issue #357, erweitert um Belegdatum in #380) - Standard
  // "desc" entspricht der bisherigen Backend-Sortierung (neueste oben); "asc" für den
  // Vergleich mit Kontoauszügen, die chronologisch aufsteigend sortiert sind. Sekundär nach
  // id sortiert, damit die Reihenfolge bei gleichem Datum stabil bleibt (spiegelt die
  // Backend-Sortierung Journaleintrag.id.desc()). Buchungen ohne Rechnungsbezug haben kein
  // eigenes Belegdatum - beim Sortieren nach Belegdatum fällt das auf das Buchungsdatum
  // zurück, damit sie nicht willkürlich ans Ende/an den Anfang rutschen.
  const [sortSpalte, setSortSpalte] = useState<'datum' | 'belegdatum'>('datum')
  const [sortRichtung, setSortRichtung] = useState<'asc' | 'desc'>('desc')
  function aendereSortierung(sort: { key: string; direction: 'asc' | 'desc' } | null) {
    // Kein "unsortiert" (Tabelle meldet nach "desc" null): dann einfach die Richtung umdrehen.
    // Wechsel auf eine andere Spalte startet wie bisher mit "desc".
    if (!sort) setSortRichtung('asc')
    else if (sort.key !== 'datum' && sort.key !== 'belegdatum') return
    else if (sort.key !== sortSpalte) { setSortSpalte(sort.key); setSortRichtung('desc') }
    else setSortRichtung(sort.direction)
  }
  const eintraegeSortiert = eintraege
    ? [...eintraege].sort((a, b) => {
        const av = sortSpalte === 'belegdatum' ? (a.rechnung_datum ?? a.datum) : a.datum
        const bv = sortSpalte === 'belegdatum' ? (b.rechnung_datum ?? b.datum) : b.datum
        const cmp = av.localeCompare(bv)
        const richtung = sortRichtung === 'asc' ? 1 : -1
        return cmp !== 0 ? cmp * richtung : (a.id - b.id) * richtung
      })
    : eintraege

  // Issue #565: Suche in Beschreibung, Belegnummern, Rechnung, Kunde/Lieferant, Kategorie und Betrag
  const sucheText = suche.trim().toLowerCase()
  const eintraegeGefiltert = sucheText && eintraegeSortiert
    ? eintraegeSortiert.filter((e) =>
        [e.beschreibung, e.belegnr, e.externe_belegnr, e.rechnung_nr, e.kunde_name, e.lieferant_name,
         e.kategorie_name, e.storno_belegnr, e.storno_von_belegnr]
          .some((f) => (f ?? '').toLowerCase().includes(sucheText))
        || betragPasst(sucheText, e.brutto_betrag) || betragPasst(sucheText, e.netto_betrag))
    : eintraegeSortiert

  // Issue #602: Ausblenden gilt nicht in der Korrektur-Kette (dort soll alles sichtbar sein)
  const stornoAusgeblendet = (e: { storniert?: boolean; ist_storno?: boolean }) =>
    stornosAusblenden && gruppeIdFilter === null && (!!e.storniert || !!e.ist_storno)
  const eintraegeSichtbar = eintraegeGefiltert?.filter((e) => !stornoAusgeblendet(e))
  const anzahlAusgeblendet = (eintraegeGefiltert?.length ?? 0) - (eintraegeSichtbar?.length ?? 0)

  const gruppenWurzeln = new Set(
    (eintraege ?? []).map(e => e.gruppe_id).filter((g): g is number => g != null)
  )

  const { data: bebuchteJahre } = useQuery({ queryKey: ['journal', 'jahre'], queryFn: getJournalJahre })

  const { data: kategorien } = useQuery({
    queryKey: ['kategorien', nurBebuchte],
    queryFn: () => getKategorien(false, nurBebuchte),
  })

  const hatAktiveFilter = art !== '' || kategorieId !== '' || zahlungsartTyp !== '' || filterModus !== 'monat' || nurBebuchte || suche !== ''

  function resetFilter() {
    setArt('')
    setKategorieId('')
    setZahlungsartTyp('')
    setNurBebuchte(false)
    setSuche('')
    setJahr(new Date().getFullYear())
    setFilterModus('monat')
    setMonat(aktuellerMonat())
    setDatum(heuteIso())
    setDatumVon(heuteIso())
    setDatumBis(heuteIso())
  }

  function toggleEintrag(id: number) {
    setAktiverEintragId((prev) => (prev === id ? null : id))
  }

  // Detail-Panel nur, solange die Buchung in der aktuellen Liste steht (Filterwechsel schließt es)
  const aktiverEintrag = eintraegeSichtbar?.find((e) => e.id === aktiverEintragId) ?? null
  const detailOffen = aktiverEintrag !== null

  // "+" öffnet "Neue Buchung" ohne Maus (Issue #356) - nur wenn kein Eingabefeld fokussiert
  // ist (sonst würde z.B. eine "+" im Notizfeld ungewollt den Dialog öffnen) und kein anderer
  // Dialog bereits offen ist.
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key !== '+') return
      if (showBuchung || showAbschluss || bearbeitenEintrag || detailOffen) return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return
      e.preventDefault()
      setSchnellbuchungWerte(null)
      setBearbeitenEintrag(null)
      setShowBuchung(true)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [showBuchung, showAbschluss, bearbeitenEintrag, detailOffen])

  const sumEinnahmen = (eintraegeGefiltert ?? []).reduce(
    (s, e) => e.art === 'Einnahme' ? s + parseFloat(e.brutto_betrag) : s, 0)
  const sumAusgaben = (eintraegeGefiltert ?? []).reduce(
    (s, e) => e.art === 'Ausgabe' ? s + parseFloat(e.brutto_betrag) : s, 0)
  const saldo = sumEinnahmen - sumAusgaben

  const betragZelle = (e: JournalEintrag, seite: 'Einnahme' | 'Ausgabe') => {
    if (e.art !== seite) return null
    const hatUst = hatUstZeile(e)
    const farbe = seite === 'Einnahme' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
    return (
      <div className="tabular-nums">
        <div className={cn('font-medium', farbe)}>{formatEuro(hatUst ? e.netto_betrag : e.brutto_betrag)}</div>
        {hatUst && <div className={cn('mt-0.5 text-xs opacity-75', farbe)}>{formatEuro(e.ust_betrag)}</div>}
      </div>
    )
  }

  const spalten: TableColumn<JournalEintrag>[] = [
    {
      key: 'datum',
      header: 'Datum',
      width: '6.5rem',
      sortable: true,
      verticalAlign: 'middle',
      cell: (e) => <span className="text-muted-foreground tabular-nums">{formatDatum(e.datum)}</span>,
    },
    {
      key: 'belegdatum',
      header: 'Belegdatum',
      width: '7rem',
      sortable: true,
      verticalAlign: 'middle',
      collapsePriority: 2,
      cell: (e) => (
        <span className="text-muted-foreground tabular-nums" title="Rechnungsdatum, sofern vorhanden">
          {e.rechnung_datum ? formatDatum(e.rechnung_datum) : '–'}
        </span>
      ),
    },
    {
      key: 'belegnr',
      header: 'Belegnr.',
      width: '9rem',
      verticalAlign: 'middle',
      collapsePriority: 1,
      cell: (e) => (
        <div className="font-mono text-xs">
          <div className="text-muted-foreground">{e.belegnr}</div>
          {hatUstZeile(e) && e.konto_ust_skr03 && (
            <div className="mt-0.5 text-muted-foreground/60">{e.konto_ust_skr03}</div>
          )}
        </div>
      ),
    },
    {
      key: 'beschreibung',
      header: 'Beschreibung',
      verticalAlign: 'middle',
      cell: (e) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-foreground">{e.beschreibung}</span>
            {e.rechnung_nr && e.rechnung_id && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                title="Zur Rechnung springen"
                onClick={(ev) => { ev.stopPropagation(); navigate(`/rechnungen?open=${e.rechnung_id}`) }}
              >
                <HugeiconsIcon icon={Invoice01Icon} size={12} />
                {e.rechnung_nr}
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={12} />
              </Button>
            )}
            {e.kategorie_name && (
              <span className="text-xs text-muted-foreground">· {e.kategorie_name}</span>
            )}
            {e.steuerbefreiung_grund && (
              <span className="text-xs text-muted-foreground">({e.steuerbefreiung_grund})</span>
            )}
            {e.storniert && <Badge size="sm" shape="rounded" variant="secondary">storniert</Badge>}
            {e.ist_storno && <Badge size="sm" shape="rounded" variant="destructive">Storno</Badge>}
            {(e.gruppe_id != null || gruppenWurzeln.has(e.id)) && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                title="Nur die Korrektur-Kette dieser Buchung anzeigen"
                onClick={(ev) => { ev.stopPropagation(); setGruppeIdFilter(e.gruppe_id ?? e.id) }}
              >
                <HugeiconsIcon icon={Link01Icon} size={12} />
                Kette anzeigen
              </Button>
            )}
          </div>
          {hatUstZeile(e) && (
            <div className="mt-0.5 text-xs text-muted-foreground italic">{ustBezeichnung(e)}</div>
          )}
        </div>
      ),
    },
    {
      key: 'zahlungsart',
      header: 'Zahlung',
      width: '6rem',
      verticalAlign: 'middle',
      collapsePriority: 3,
      cell: (e) => <span className="text-muted-foreground">{e.zahlungsart}</span>,
    },
    {
      key: 'einnahme',
      header: 'Einnahme',
      width: '7.5rem',
      align: 'right',
      verticalAlign: 'middle',
      cell: (e) => betragZelle(e, 'Einnahme'),
    },
    {
      key: 'ausgabe',
      header: 'Ausgabe',
      width: '7.5rem',
      align: 'right',
      verticalAlign: 'middle',
      cell: (e) => betragZelle(e, 'Ausgabe'),
    },
  ]

  return (
    <div className="flex h-full">
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        {/* Kopf + Filter – bleibt stehen */}
        <div className="shrink-0 px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-5xl font-normal tracking-tight text-foreground">Journal</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="lg" onClick={() => setShowAbschluss(true)}>
                Tagesabschluss
              </Button>
              <Button size="lg" onClick={() => setShowBuchung(true)}>
                + Neue Buchung
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon-lg"
                    loading={exportLaedt || kassenbuchLaedt}
                    aria-label="Exportieren"
                    title="Exportieren"
                  >
                    <HugeiconsIcon icon={MoreHorizontalIcon} size={18} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-auto min-w-max">
                  <DropdownMenuLabel>Journal</DropdownMenuLabel>
                  <DropdownMenuItem className="whitespace-nowrap" disabled={exportLaedt} onSelect={() => handleJournalExport('pdf')}>
                    <HugeiconsIcon icon={Pdf01Icon} size={16} />
                    Als PDF exportieren
                  </DropdownMenuItem>
                  <DropdownMenuItem className="whitespace-nowrap" disabled={exportLaedt} onSelect={() => handleJournalExport('csv')}>
                    <HugeiconsIcon icon={Csv01Icon} size={16} />
                    Als CSV exportieren
                  </DropdownMenuItem>
                  {zahlungsartTyp === 'bar' && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Kassenbuch</DropdownMenuLabel>
                      <DropdownMenuItem className="whitespace-nowrap" disabled={kassenbuchLaedt} onSelect={() => handleKassenbuchExport('pdf')}>
                        <HugeiconsIcon icon={Notebook01Icon} size={16} />
                        Kassenbuch als PDF
                      </DropdownMenuItem>
                      <DropdownMenuItem className="whitespace-nowrap" disabled={kassenbuchLaedt} onSelect={() => handleKassenbuchExport('csv')}>
                        <HugeiconsIcon icon={Csv01Icon} size={16} />
                        Kassenbuch als CSV
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Schnellbuchungen */}
          <div className="mb-6">
            <SchnellbuchungenLeiste onAuswahl={handleSchnellbuchung} />
          </div>

          {/* Zeile 1: Art links, Zeitraum rechts */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentTabs<'alle' | 'Einnahme' | 'Ausgabe'>
              value={art || 'alle'}
              onChange={(a) => setArt(a === 'alle' ? '' : a)}
              aria-label="Art"
              tabs={[
                { value: 'alle', label: 'Alle', icon: GridViewIcon },
                { value: 'Einnahme', label: 'Einnahmen', icon: ArrowDownLeft01Icon },
                { value: 'Ausgabe', label: 'Ausgaben', icon: ArrowUpRight01Icon },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <SegmentTabs<FilterModus>
                value={filterModus}
                onChange={setFilterModus}
                aria-label="Filtermodus"
                tabs={[
                  { value: 'monat', label: 'Monat', icon: Calendar03Icon },
                  { value: 'datum', label: 'Tag', icon: Calendar01Icon },
                  { value: 'zeitraum', label: 'Zeitraum', icon: CalendarAdd01Icon },
                  { value: 'alle', label: 'Jahr', icon: Calendar04Icon },
                ]}
              />
              {filterModus === 'monat' && (
                <Input type="month" value={monat} onChange={(e) => setMonat(e.target.value)} aria-label="Monat" className="h-9 w-auto tabular-nums" />
              )}
              {filterModus === 'alle' && (
                <SelectFeld
                  value={jahr}
                  onChange={(e) => setJahr(Number(e.target.value))}
                  aria-label="Jahr"
                  className="h-9 min-w-24 tabular-nums"
                >
                  {jahresAuswahl(bebuchteJahre, jahr).map((j) => <option key={j} value={j}>{j}</option>)}
                </SelectFeld>
              )}
              {filterModus === 'datum' && (
                <DateInput value={datum} onChange={setDatum} className={FILTER_FELD} />
              )}
              {filterModus === 'zeitraum' && (
                <div className="flex items-center gap-2">
                  <DateInput value={datumVon} onChange={setDatumVon} className={FILTER_FELD} />
                  <span className="text-sm text-muted-foreground">bis</span>
                  <DateInput value={datumBis} min={datumVon} onChange={setDatumBis} className={FILTER_FELD} />
                </div>
              )}
            </div>
          </div>

          {/* Zeile 2: Suche + weitere Filter */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {/* Suche (Issue #565) – Strg+F fokussiert sie */}
            <div className="relative min-w-56 flex-1">
              <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                data-search-input
                value={suche}
                onChange={(e) => setSuche(e.target.value)}
                placeholder="Suchen: Text, Belegnr., Betrag…"
                aria-label="Journal durchsuchen"
                className="h-9 pl-9"
              />
            </div>

            <SelectFeld
              value={kategorieId}
              onChange={(e) => setKategorieId(e.target.value)}
              aria-label="Kategorie"
              className="h-9 min-w-44"
            >
              <option value="">Alle Kategorien</option>
              {(kategorien ?? []).map((k) => (
                <option key={k.id} value={k.id}>{k.name}</option>
              ))}
            </SelectFeld>

            <SelectFeld
              value={zahlungsartTyp}
              onChange={(e) => setZahlungsartTyp(e.target.value as '' | 'bar' | 'unbar')}
              aria-label="Zahlungsart"
              className="h-9 min-w-36"
            >
              <option value="">Bar &amp; Unbar</option>
              <option value="bar">Nur Bar</option>
              <option value="unbar">Nur Unbar</option>
            </SelectFeld>

            <label
              className="flex h-9 cursor-pointer items-center gap-2 text-sm text-muted-foreground select-none hover:text-foreground"
              title="Nur Kategorien anzeigen, die mindestens eine Buchung haben"
            >
              <Checkbox checked={nurBebuchte} onCheckedChange={(c) => { setNurBebuchte(c === true); setKategorieId('') }} />
              Nur bebuchte
            </label>

            {/* Issue #602: stornierte Buchungen ausblenden (nur Ansicht) */}
            <label
              className="flex h-9 cursor-pointer items-center gap-2 text-sm text-muted-foreground select-none hover:text-foreground"
              title="Stornierte Buchungen und ihre Stornos ausblenden. Summen, Exporte und die Korrektur-Kette bleiben vollständig."
            >
              <Checkbox checked={stornosAusblenden} onCheckedChange={(c) => setStornosAusblenden(c === true)} />
              Stornierte ausblenden
            </label>

            {hatAktiveFilter && (
              <Button variant="ghost-muted" size="sm" className="h-9" onClick={resetFilter} title="Filter zurücksetzen">
                <XIcon />
                Zurücksetzen
              </Button>
            )}
          </div>
        </div>

        {/* Kennzahlen */}
        {!!eintraegeGefiltert?.length && (
          <div className="shrink-0 px-6 pb-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: 'Saldo', wert: formatEuro(saldo), farbe: saldo >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400' },
                { label: 'Einnahmen', wert: formatEuro(sumEinnahmen), farbe: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Ausgaben', wert: formatEuro(sumAusgaben), farbe: 'text-red-600 dark:text-red-400' },
              ].map((k) => (
                <TitleCard key={k.label} heading={k.label} headingAs="h2" contentClassName="px-4 py-3">
                  <p className={cn('text-2xl leading-none font-semibold tracking-tight tabular-nums', k.farbe)}>{k.wert}</p>
                </TitleCard>
              ))}
            </div>
          </div>
        )}

        {csvErfolg && (
          <div className="shrink-0 px-6 pb-3">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              <span className="shrink-0">✓</span>
              <span>{csvErfolg}</span>
              <Button variant="ghost" size="icon-xs" onClick={() => setCsvErfolg(null)} aria-label="Meldung schließen" className="ml-auto">
                <XIcon />
              </Button>
            </div>
          </div>
        )}

        {anzahlAusgeblendet > 0 && (
          <div className="shrink-0 px-6 pb-3">
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/50 px-4 py-2 text-sm text-muted-foreground">
              <span>
                {anzahlAusgeblendet === 1 ? '1 Buchung ist' : `${anzahlAusgeblendet} Buchungen sind`} ausgeblendet (stornierte Buchungen und ihre Stornos). Die Summen oben zählen sie weiterhin mit.
              </span>
              <Button variant="ghost" size="sm" onClick={() => setStornosAusblenden(false)} className="ml-auto">
                Einblenden
              </Button>
            </div>
          </div>
        )}

        {gruppeIdFilter !== null && (
          <div className="shrink-0 px-6 pb-3">
            <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300">
              <HugeiconsIcon icon={Link01Icon} size={16} className="shrink-0" />
              <span>Zeigt nur die Korrektur-Kette dieser Buchung – andere Filter (Datum/Kategorie/Art) sind währenddessen deaktiviert.</span>
              <Button variant="ghost" size="sm" onClick={() => setGruppeIdFilter(null)} className="ml-auto">
                Zurücksetzen
                <XIcon />
              </Button>
            </div>
          </div>
        )}

        {/* Tabelle – scrollbar */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <DataTable<JournalEintrag>
            data={eintraegeSichtbar ?? []}
            columns={spalten}
            getRowId={(e) => String(e.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            onRowClick={(e) => toggleEintrag(e.id)}
            getRowClassName={(e) => cn(
              aktiverEintragId === e.id && AUSGEWAEHLT,
              e.ist_storno && 'opacity-60',
            )}
            manualSort
            sort={{ key: sortSpalte, direction: sortRichtung }}
            onSortChange={aendereSortierung}
            emptyState={
              <p className="p-5 text-sm text-muted-foreground">
                {anzahlAusgeblendet > 0
                  ? 'Im gewählten Zeitraum gibt es nur stornierte Buchungen, sie sind ausgeblendet.'
                  : sucheText && eintraege?.length
                  ? `Keine Buchung zu „${suche.trim()}“ im gewählten Zeitraum gefunden.`
                  : 'Keine Buchungen gefunden.'}
              </p>
            }
          />
        </div>
      </div>

      {/* Buchungsdetails als eigene Karte rechts neben dem Seitenbereich */}
      {aktiverEintrag && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="flex shrink-0 flex-col px-5 pt-3 pb-4">
              <div className="flex justify-end">
                <ShadcnButton onClick={() => setAktiverEintragId(null)} variant="ghost" size="icon" aria-label="Schließen" className="-mr-2">
                  <XIcon />
                </ShadcnButton>
              </div>
              <h3 className="text-2xl font-normal tracking-tight text-foreground">{aktiverEintrag.beschreibung}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {formatDatum(aktiverEintrag.datum)} · <span className="font-mono">{aktiverEintrag.belegnr}</span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Badge shape="rounded" variant={aktiverEintrag.art === 'Einnahme' ? 'success' : 'destructive'}>
                  {aktiverEintrag.art}
                </Badge>
                {aktiverEintrag.storniert && <Badge shape="rounded" variant="secondary">storniert</Badge>}
                {aktiverEintrag.ist_storno && <Badge shape="rounded" variant="destructive">Storno</Badge>}
              </div>
              <p className={cn(
                'mt-4 text-3xl leading-none font-semibold tracking-tight tabular-nums',
                aktiverEintrag.art === 'Einnahme' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
              )}>
                {formatEuro(aktiverEintrag.brutto_betrag)}
              </p>
            </div>
            {/* BuchungDetail rendert eine Tabellenzeile – hier in eine eigene Tabelle gesetzt und
                auf das Panel-Layout umgestellt (untereinander statt nebeneinander, ohne Zeilenrahmen) */}
            <table className="w-full text-sm [&_.gap-6]:flex-col [&_.gap-6]:gap-4 [&_.w-52]:w-full [&_td]:border-0 [&_td]:bg-transparent [&_td]:px-5 [&_td]:pt-0 [&_td]:pb-5">
              <tbody>
                <BuchungDetail
                  key={aktiverEintrag.id}
                  eintrag={aktiverEintrag}
                  bereitsStorniert={!!aktiverEintrag.storniert}
                  onClose={() => setAktiverEintragId(null)}
                  onBearbeiten={(eintrag) => {
                    setAktiverEintragId(null)
                    setBearbeitenEintrag(eintrag)
                    setShowBuchung(true)
                  }}
                />
              </tbody>
            </table>
          </div>
        </SeitenPanel>
      )}

      {showBuchung && (
        <BuchungForm
          bearbeiten={bearbeitenEintrag ?? undefined}
          initialDatum={bearbeitenEintrag ? undefined : datumVorschlagFuerNeueBuchung()}
          initialWerte={schnellbuchungWerte ? {
            art: schnellbuchungWerte.art,
            zahlungsart: schnellbuchungWerte.zahlungsart,
            beschreibung: schnellbuchungWerte.beschreibung,
            kategorie_id: String(schnellbuchungWerte.kategorie_id),
          } : undefined}
          onClose={() => { setShowBuchung(false); setBearbeitenEintrag(null); setSchnellbuchungWerte(null) }}
          onSuccess={(_id, hinweis) => { setShowBuchung(false); setBearbeitenEintrag(null); setSchnellbuchungWerte(null); setBuchungsHinweis(hinweis ?? null) }}
        />
      )}
      {buchungsHinweis && (
        <BuchungsHinweisDialog text={buchungsHinweis} onClose={() => setBuchungsHinweis(null)} />
      )}
      {showAbschluss && (
        <TagesabschlussDialog
          onClose={() => setShowAbschluss(false)}
          onSuccess={() => setShowAbschluss(false)}
        />
      )}
    </div>
  )
}
