import { useState, type ReactNode } from 'react'
import { DateInput } from '../components/DateInput'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useMxAuto } from '../hooks/useAnsicht'
import {
  downloadGobdExport,
  downloadDatevBuchungsstapel,
  downloadBuchhalterCsv,
  getUnternehmen,
  updateUnternehmen,
} from '../api/client'
import { useBuchungsjahre } from '../hooks/useBuchungsjahre'
import {
  Alert02Icon,
  AlertCircleIcon,
  Analytics01Icon,
  Archive02Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  Csv01Icon,
  File02Icon,
  InformationCircleIcon,
  Settings02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { cn } from 'cn'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import { TitleCard } from '@/components/card/components/title-card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/status-badge/components/ui/badge'

const AKTUELLES_JAHR = new Date().getFullYear()

type Zeitraum = 'q1' | 'q2' | 'q3' | 'q4' | 'h1' | 'h2' | 'jahr' | 'custom'

const DATUM_CLS = 'h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

const GOBD_DATEIEN = [
  { datei: 'journal.csv',               beschreibung: 'Alle Journaleinträge (IDEA-kompatibel)' },
  { datei: 'tagesabschluesse.csv',      beschreibung: 'Alle Tagesabschlüsse mit Kennzahlen' },
  { datei: 'kategorien.csv',            beschreibung: 'Kategorie-Stammdaten (SKR03/04/49)' },
  { datei: 'kunden.csv',                beschreibung: 'Kunden-Stammdaten' },
  { datei: 'lieferanten.csv',           beschreibung: 'Lieferanten-Stammdaten' },
  { datei: 'integritaetspruefung.csv',  beschreibung: 'SHA-256-Signaturprüfung aller Datensätze' },
  { datei: 'index.xml',                 beschreibung: 'GDPdU-Beschreibungsdatei (XML)' },
  { datei: 'gobd_pruefbericht.pdf',     beschreibung: 'Zusammenfassender Prüfbericht (PDF)' },
]

function zeitraumZuDaten(z: Zeitraum, jahr: number, vonCustom: string, bisCustom: string) {
  const y = jahr
  const map: Record<Zeitraum, [string, string]> = {
    q1:     [`${y}-01-01`, `${y}-03-31`],
    q2:     [`${y}-04-01`, `${y}-06-30`],
    q3:     [`${y}-07-01`, `${y}-09-30`],
    q4:     [`${y}-10-01`, `${y}-12-31`],
    h1:     [`${y}-01-01`, `${y}-06-30`],
    h2:     [`${y}-07-01`, `${y}-12-31`],
    jahr:   [`${y}-01-01`, `${y}-12-31`],
    custom: [vonCustom, bisCustom],
  }
  return map[z]
}

const HINWEIS = {
  erfolg: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300',
  info: 'border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300',
  warnung: 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  fehler: 'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300',
  neutral: 'border-border bg-muted/40 text-muted-foreground',
} as const

const HINWEIS_ICON = {
  erfolg: CheckmarkCircle02Icon,
  info: InformationCircleIcon,
  warnung: Alert02Icon,
  fehler: AlertCircleIcon,
  neutral: InformationCircleIcon,
} as const

function Hinweis({ ton, children, className }: { ton: keyof typeof HINWEIS; children: ReactNode; className?: string }) {
  return (
    <div role={ton === 'fehler' ? 'alert' : undefined} className={cn('flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm', HINWEIS[ton], className)}>
      <HugeiconsIcon icon={HINWEIS_ICON[ton]} size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function JahrFeld({ id, label, jahr, setJahr }: { id: string; label: string; jahr: number; setJahr: (v: number) => void }) {
  const jahre = useBuchungsjahre()  // Issue #589
  return (
    <Field className="w-auto gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <SelectFeld id={id} value={jahr} onChange={(e) => setJahr(Number(e.target.value))} className="w-28">
        {jahre.map((j) => <option key={j} value={j}>{j}</option>)}
      </SelectFeld>
    </Field>
  )
}

function ZeitraumAuswahl({
  idPrefix, jahr, setJahr, zeitraum, setZeitraum, vonCustom, setVonCustom, bisCustom, setBisCustom,
}: {
  idPrefix: string
  jahr: number; setJahr: (v: number) => void
  zeitraum: Zeitraum; setZeitraum: (v: Zeitraum) => void
  vonCustom: string; setVonCustom: (v: string) => void
  bisCustom: string; setBisCustom: (v: string) => void
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <JahrFeld id={`${idPrefix}-jahr`} label="Jahr" jahr={jahr} setJahr={setJahr} />
      <Field className="w-auto gap-1.5">
        <FieldLabel htmlFor={`${idPrefix}-zeitraum`}>Zeitraum</FieldLabel>
        <SelectFeld id={`${idPrefix}-zeitraum`} value={zeitraum} onChange={(e) => setZeitraum(e.target.value as Zeitraum)} className="w-52">
          <option value="q1">Q1 (Jan–Mär)</option>
          <option value="q2">Q2 (Apr–Jun)</option>
          <option value="q3">Q3 (Jul–Sep)</option>
          <option value="q4">Q4 (Okt–Dez)</option>
          <option value="h1">Halbjahr 1 (Jan–Jun)</option>
          <option value="h2">Halbjahr 2 (Jul–Dez)</option>
          <option value="jahr">Ganzes Jahr</option>
          <option value="custom">Benutzerdefiniert</option>
        </SelectFeld>
      </Field>
      {zeitraum === 'custom' && (
        <>
          <Field className="w-auto gap-1.5">
            <FieldLabel>Von</FieldLabel>
            <DateInput value={vonCustom} onChange={setVonCustom} className={DATUM_CLS} />
          </Field>
          <Field className="w-auto gap-1.5">
            <FieldLabel>Bis</FieldLabel>
            <DateInput value={bisCustom} onChange={setBisCustom} className={DATUM_CLS} />
          </Field>
        </>
      )}
    </div>
  )
}

function FormatInfo({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 rounded-xl border border-border bg-muted/40 px-3 py-2.5">
      <p className="text-xs font-medium text-foreground">{titel}</p>
      {children}
    </div>
  )
}

export function ExportPage() {
  const mxAuto = useMxAuto()

  // GoBD
  const [gobdJahr, setGobdJahr] = useState(AKTUELLES_JAHR)
  const [gobdLaedt, setGobdLaedt] = useState(false)
  const [gobdErfolg, setGobdErfolg] = useState<string | null>(null)
  const [gobdFehler, setGobdFehler] = useState<string | null>(null)

  // DATEV
  const [datevJahr, setDatevJahr] = useState(AKTUELLES_JAHR)
  const [datevZeitraum, setDatevZeitraum] = useState<Zeitraum>('q1')
  const [datevVon, setDatevVon] = useState('')
  const [datevBis, setDatevBis] = useState('')
  const [datevLaedt, setDatevLaedt] = useState(false)
  const [datevMitBelegen, setDatevMitBelegen] = useState(true)
  const [datevErgebnis, setDatevErgebnis] = useState<Awaited<ReturnType<typeof downloadDatevBuchungsstapel>> | null>(null)
  const [datevFehler, setDatevFehler] = useState<string | null>(null)
  const [konfigOffen, setKonfigOffen] = useState(false)
  const [beraternr, setBeraternr] = useState('')
  const [mandantennr, setMandantennr] = useState('')
  const [kontoBar, setKontoBar] = useState('')
  const [kontoBank, setKontoBank] = useState('')
  const [kontoKarte, setKontoKarte] = useState('')
  const [kontoPaypal, setKontoPaypal] = useState('')

  // CSV
  const [csvJahr, setCsvJahr] = useState(AKTUELLES_JAHR)
  const [csvZeitraum, setCsvZeitraum] = useState<Zeitraum>('jahr')
  const [csvVon, setCsvVon] = useState('')
  const [csvBis, setCsvBis] = useState('')
  const [csvLaedt, setCsvLaedt] = useState(false)
  const [csvErgebnis, setCsvErgebnis] = useState<{ filename: string; eintraege: number } | null>(null)
  const [csvFehler, setCsvFehler] = useState<string | null>(null)

  const queryClient = useQueryClient()
  const { data: unt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  const skr = unt?.kontenrahmen ?? 'SKR04'

  function oeffneKonfig() {
    // Nicht leer vorbefüllen, sondern mit den DATEV-Standardwerten (1001/1) - sonst gibt es keine
    // Möglichkeit, "ja, Standardwerte sind ok" mit einem Klick auf Speichern zu bestätigen; leere
    // Felder werden beim Speichern als null abgelegt und der Hinweis erscheint dann bei jedem
    // weiteren Export erneut, obwohl der Nutzer die Defaults bewusst akzeptiert hat (Issue #328).
    setBeraternr(unt?.datev_beraternummer ?? '1001')
    setMandantennr(unt?.datev_mandantennummer ?? '1')
    setKontoBar(unt?.datev_konto_bar ?? '')
    setKontoBank(unt?.datev_konto_bank ?? '')
    setKontoKarte(unt?.datev_konto_karte ?? '')
    setKontoPaypal(unt?.datev_konto_paypal ?? '')
    setKonfigOffen(true)
  }

  const speicherMut = useMutation({
    mutationFn: () => updateUnternehmen({
      datev_beraternummer: beraternr || null,
      datev_mandantennummer: mandantennr || null,
      datev_konto_bar: kontoBar || null,
      datev_konto_bank: kontoBank || null,
      datev_konto_karte: kontoKarte || null,
      datev_konto_paypal: kontoPaypal || null,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['unternehmen'] })
      toast.success('DATEV-Konfiguration gespeichert')
    },
    onError: (e: Error) => toast.error('DATEV-Konfiguration konnte nicht gespeichert werden', { description: e.message }),
  })

  async function handleGobd() {
    setGobdLaedt(true); setGobdErfolg(null); setGobdFehler(null)
    try { setGobdErfolg(await downloadGobdExport(gobdJahr)) }
    catch (e) { setGobdFehler(e instanceof Error ? e.message : 'Unbekannter Fehler') }
    finally { setGobdLaedt(false) }
  }

  async function handleDatev() {
    // Ohne Berater-/Mandantennummer verwendet der Export DATEV-Standardwerte (1001/1) - vor dem
    // ersten Export nachfragen, damit das nicht unbemerkt durchrutscht und der Steuerberater
    // später von Hand nacharbeiten muss (Issue #328).
    if (!unt?.datev_beraternummer || !unt?.datev_mandantennummer) {
      const jetztKonfigurieren = window.confirm(
        'In der DATEV-Konfiguration sind noch keine Berater-/Mandantennummer hinterlegt - ' +
        'ohne diese Angaben verwendet der Export die DATEV-Standardwerte (Beraternummer 1001, Mandant 1).\n\n' +
        'Jetzt konfigurieren? (Abbrechen exportiert trotzdem mit den Standardwerten)'
      )
      if (jetztKonfigurieren) { oeffneKonfig(); return }
    }
    setDatevLaedt(true); setDatevErgebnis(null); setDatevFehler(null)
    const [von, bis] = zeitraumZuDaten(datevZeitraum, datevJahr, datevVon, datevBis)
    if (!von || !bis) { setDatevFehler('Bitte Von- und Bis-Datum angeben'); setDatevLaedt(false); return }
    try { setDatevErgebnis(await downloadDatevBuchungsstapel(von, bis, datevMitBelegen)) }
    catch (e) { setDatevFehler(e instanceof Error ? e.message : 'Unbekannter Fehler') }
    finally { setDatevLaedt(false) }
  }

  async function handleCsv() {
    setCsvLaedt(true); setCsvErgebnis(null); setCsvFehler(null)
    const [von, bis] = zeitraumZuDaten(csvZeitraum, csvJahr, csvVon, csvBis)
    if (!von || !bis) { setCsvFehler('Bitte Von- und Bis-Datum angeben'); setCsvLaedt(false); return }
    try { setCsvErgebnis(await downloadBuchhalterCsv(von, bis)) }
    catch (e) { setCsvFehler(e instanceof Error ? e.message : 'Unbekannter Fehler') }
    finally { setCsvLaedt(false) }
  }

  const KONTO_FELDER: { id: string; label: string; value: string; set: (v: string) => void; placeholder: string }[] = [
    { id: 'datev-konto-bar',    label: 'Bar (Kasse)',        value: kontoBar,    set: setKontoBar,    placeholder: skr === 'SKR03' ? '1000' : '1600' },
    { id: 'datev-konto-bank',   label: 'Bank / Überweisung', value: kontoBank,   set: setKontoBank,   placeholder: skr === 'SKR03' ? '1200' : '1800' },
    { id: 'datev-konto-karte',  label: 'Karte (EC / Kredit)', value: kontoKarte, set: setKontoKarte,  placeholder: skr === 'SKR03' ? '1200' : '1800' },
    { id: 'datev-konto-paypal', label: 'PayPal',             value: kontoPaypal, set: setKontoPaypal, placeholder: skr === 'SKR03' ? '1361' : '1460' },
  ]

  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <div className="mb-8">
        <h1 className="text-5xl font-normal tracking-tight text-foreground">Exporte</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Daten für Betriebsprüfung, Steuerberater oder Tabellenkalkulation exportieren.
        </p>
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* ── GoBD ──────────────────────────────────────────────────────── */}
          <TitleCard
            heading="GoBD-Export"
            headingAs="h2"
            icon={<HugeiconsIcon icon={Archive02Icon} />}
            action={<Badge variant="info" size="sm" shape="rounded">ZIP</Badge>}
            contentClassName="p-5 space-y-5"
            footer={
              <div className="flex w-full justify-end">
                <Button onClick={handleGobd} loading={gobdLaedt}>
                  {gobdLaedt ? 'Wird erstellt…' : 'Export erstellen'}
                </Button>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">
              Vollständiger Datenexport nach GoBD für Betriebsprüfung und Archivierung (Z3-Datenträgerüberlassung).
            </p>

            <JahrFeld id="gobd-jahr" label="Wirtschaftsjahr" jahr={gobdJahr} setJahr={setGobdJahr} />

            {gobdErfolg && (
              <Hinweis ton="erfolg">
                <p className="font-medium">Export erstellt</p>
                <p className="mt-0.5 font-mono text-xs break-all">{gobdErfolg}</p>
              </Hinweis>
            )}
            {gobdFehler && <Hinweis ton="fehler">{gobdFehler}</Hinweis>}

            <FormatInfo titel="Das ZIP-Archiv enthält:">
              <ul className="space-y-1.5 pt-0.5">
                {GOBD_DATEIEN.map(({ datei, beschreibung }) => (
                  <li key={datei} className="flex items-start gap-2">
                    <HugeiconsIcon icon={File02Icon} size={14} className="mt-0.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-foreground">{datei}</p>
                      <p className="text-xs text-muted-foreground">{beschreibung}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="border-t border-border pt-2 text-xs text-muted-foreground">
                UTF-8 mit BOM · Semikolon-getrennt · Dezimalkomma · Datum TT.MM.JJJJ · kompatibel mit IDEA, Excel und LibreOffice
              </p>
            </FormatInfo>

            <Hinweis ton="warnung" className="text-xs">
              Alle Journaldaten sind GoBD-konform unveränderbar gespeichert und durch SHA-256-Signaturen gesichert.
              Bei einer Betriebsprüfung nach §147 AO ist dieser Export als Z3-Datenträgerüberlassung geeignet.
            </Hinweis>
          </TitleCard>

          {/* ── Buchhalter-CSV ────────────────────────────────────────────── */}
          <TitleCard
            heading="Buchhalter-CSV"
            headingAs="h2"
            icon={<HugeiconsIcon icon={Csv01Icon} />}
            action={<Badge variant="secondary" size="sm" shape="rounded">CSV</Badge>}
            contentClassName="p-5 space-y-5"
            footer={
              <div className="flex w-full justify-end">
                <Button onClick={handleCsv} loading={csvLaedt}>
                  {csvLaedt ? 'Wird erstellt…' : 'CSV exportieren'}
                </Button>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">
              Einfaches Journal-CSV für Excel, LibreOffice oder andere Buchhaltungsprogramme ohne DATEV-Import.
            </p>

            <ZeitraumAuswahl
              idPrefix="csv"
              jahr={csvJahr} setJahr={setCsvJahr}
              zeitraum={csvZeitraum} setZeitraum={setCsvZeitraum}
              vonCustom={csvVon} setVonCustom={setCsvVon}
              bisCustom={csvBis} setBisCustom={setCsvBis}
            />

            {csvErgebnis && (
              <Hinweis ton="erfolg">
                <p className="font-medium">CSV exportiert</p>
                <p className="mt-0.5 font-mono text-xs break-all">{csvErgebnis.filename}</p>
                <p className="mt-1 text-xs">{csvErgebnis.eintraege} Buchung{csvErgebnis.eintraege !== 1 ? 'en' : ''}</p>
                <p className="mt-0.5 text-xs opacity-70">Datei gespeichert im Downloads-Ordner</p>
              </Hinweis>
            )}
            {csvFehler && <Hinweis ton="fehler">{csvFehler}</Hinweis>}

            <FormatInfo titel="Spalten:">
              <p className="font-mono text-xs text-muted-foreground">
                Datum · Belegnr · Externe Belegnr · Beschreibung · Kategorie · Zahlungsart · Art · Netto · USt-Satz % · USt-Betrag · Brutto
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                UTF-8 mit BOM · Semikolon-getrennt · Dezimalkomma · Datum TT.MM.JJJJ · direkt in Excel / LibreOffice öffenbar
              </p>
            </FormatInfo>
          </TitleCard>
        </div>

        {/* ── DATEV ─────────────────────────────────────────────────────── */}
        <TitleCard
          heading="DATEV-Export"
          headingAs="h2"
          icon={<HugeiconsIcon icon={Analytics01Icon} />}
          action={<Badge variant="warning" size="sm" shape="rounded">Beta</Badge>}
          contentClassName="p-5 space-y-5"
          footer={
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <Button
                variant="ghost-muted"
                size="sm"
                onClick={() => konfigOffen ? setKonfigOffen(false) : oeffneKonfig()}
                aria-expanded={konfigOffen}
              >
                <HugeiconsIcon icon={Settings02Icon} size={16} />
                DATEV-Konfiguration
                <HugeiconsIcon icon={konfigOffen ? ArrowUp01Icon : ArrowDown01Icon} size={14} />
              </Button>
              <Button onClick={handleDatev} loading={datevLaedt}>
                {datevLaedt ? 'Wird erstellt…' : 'DATEV exportieren'}
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted-foreground">
            Buchungsstapel im DATEV EXTF-Format (v700/9) für den Steuerberater – Modus A (Zuflussprinzip).
          </p>

          <ZeitraumAuswahl
            idPrefix="datev"
            jahr={datevJahr} setJahr={setDatevJahr}
            zeitraum={datevZeitraum} setZeitraum={setDatevZeitraum}
            vonCustom={datevVon} setVonCustom={setDatevVon}
            bisCustom={datevBis} setBisCustom={setDatevBis}
          />

          <Field orientation="horizontal" className="gap-2">
            <Checkbox
              id="datev-belege"
              checked={datevMitBelegen}
              onCheckedChange={(c) => setDatevMitBelegen(c === true)}
            />
            <FieldLabel htmlFor="datev-belege" className="font-normal">
              Belege mitexportieren (ZIP mit Belege/-Ordner, benannt nach Belegnummer)
            </FieldLabel>
          </Field>

          {datevErgebnis && (
            <Hinweis ton="erfolg">
              <p className="font-medium">Buchungsstapel exportiert</p>
              <p className="mt-0.5 font-mono text-xs break-all">{datevErgebnis.filename}</p>
              <p className="mt-1 text-xs">
                {datevErgebnis.eintraege} Buchung{datevErgebnis.eintraege !== 1 ? 'en' : ''} exportiert
                {datevErgebnis.belege !== null && (
                  <span className="ml-2">· {datevErgebnis.belege} Beleg{datevErgebnis.belege !== 1 ? 'e' : ''} mitexportiert</span>
                )}
                {datevErgebnis.uebersprungen > 0 && (
                  <span className="ml-2 text-red-600 dark:text-red-400">
                    · {datevErgebnis.uebersprungen} übersprungen (kein Zahlungskonto)
                  </span>
                )}
                {datevErgebnis.leer_konto > 0 && (
                  <span className="ml-2 text-amber-600 dark:text-amber-400">
                    · {datevErgebnis.leer_konto} ohne Sachkonto (DATEV meldet Importfehler – im Programm ergänzen)
                  </span>
                )}
              </p>
              {datevErgebnis.verrechnung > 0 && (
                <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
                  Davon {datevErgebnis.verrechnung} Guthaben-Verrechnung{datevErgebnis.verrechnung !== 1 ? 'en' : ''}:
                  Diese Buchungen enthalten Aufwand bzw. Erlös samt Steuer, haben aber noch kein Gegenkonto und
                  fehlen deshalb im Export. Bitte deinem Steuerbüro melden
                  {datevErgebnis.verrechnung_belege.length > 0 && <> (Belegnummern: {datevErgebnis.verrechnung_belege.join(', ')}
                    {datevErgebnis.verrechnung > datevErgebnis.verrechnung_belege.length && ' …'})</>}.
                </p>
              )}
              {datevErgebnis.geldtransit_kollision > 0 && (
                <p role="alert" className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                  {datevErgebnis.geldtransit_kollision} Zahlung{datevErgebnis.geldtransit_kollision !== 1 ? 'en' : ''} (meist
                  PayPal) {datevErgebnis.geldtransit_kollision !== 1 ? 'liegen' : 'liegt'} im Export auf dem Konto für
                  Geldtransit und {datevErgebnis.geldtransit_kollision !== 1 ? 'vermischen' : 'vermischt'} sich dort mit
                  Umbuchungen. Gib dem Konto unter Einstellungen → Konten eine eigene DATEV-Nummer, dort steht ein
                  Vorschlag zum Übernehmen.
                </p>
              )}
              <p className="mt-0.5 text-xs opacity-70">Datei gespeichert im Downloads-Ordner</p>
            </Hinweis>
          )}
          {datevFehler && <Hinweis ton="fehler">{datevFehler}</Hinweis>}

          {/* Konfiguration */}
          {konfigOffen && (
            <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-4">
              <div>
                <p className="text-sm font-medium text-foreground">DATEV-Konfiguration (Berater- / Kontonummern)</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Diese Nummern bekommst du von deinem Steuerberater. Ohne Konfiguration werden SKR-Standardkonten und Beraternr. 1001 / Mandant 1 verwendet.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="datev-beraternr">Beraternummer</FieldLabel>
                  <Input id="datev-beraternr" value={beraternr} onChange={(e) => setBeraternr(e.target.value)} placeholder="z. B. 12345" />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel htmlFor="datev-mandantennr">Mandantennummer</FieldLabel>
                  <Input id="datev-mandantennr" value={mandantennr} onChange={(e) => setMandantennr(e.target.value)} placeholder="z. B. 1" />
                </Field>
              </div>
              <div>
                <p className="text-xs font-medium text-foreground">Gegenkonto-Nummern</p>
                <FieldDescription className="text-xs">Zahlungsweg → DATEV-Konto</FieldDescription>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {KONTO_FELDER.map((f) => (
                  <Field key={f.id} className="gap-1.5">
                    <FieldLabel htmlFor={f.id}>{f.label}</FieldLabel>
                    <Input id={f.id} value={f.value} onChange={(e) => f.set(e.target.value)} placeholder={f.placeholder} className="tabular-nums" />
                  </Field>
                ))}
              </div>
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => speicherMut.mutate()} loading={speicherMut.isPending}>
                  Speichern
                </Button>
              </div>
            </div>
          )}

          <FormatInfo titel="BU-Schlüssel werden automatisch gesetzt:">
            <p className="text-xs text-muted-foreground">
              leer = steuerfrei / §19 · <strong className="text-foreground">2</strong> = 7 % · <strong className="text-foreground">9</strong> = 19 % · <strong className="text-foreground">89/93</strong> = ig. Erwerb · <strong className="text-foreground">94</strong> = §13b · <strong className="text-foreground">57</strong> = §25a Marge
            </p>
          </FormatInfo>

          <Hinweis ton="warnung" className="text-xs">
            <span className="font-semibold">Beta:</span> Das EXTF-Format wurde nach DATEV-Spezifikation implementiert, konnte mangels DATEV-Lizenz aber nicht gegen die echte Software getestet werden.
            Wir bitten um Rückmeldung – Fehler gerne als{' '}
            <a href="https://github.com/nicolettas-muggelbude/RechnungsFee/issues" target="_blank" rel="noreferrer" className="underline">GitHub-Issue</a> melden.
          </Hinweis>
        </TitleCard>
      </div>
    </div>
  )
}
