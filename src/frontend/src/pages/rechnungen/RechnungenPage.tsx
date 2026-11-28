import { useState, useEffect, useRef, Fragment, type ReactNode } from 'react'
import type { IconSvgElement } from '@hugeicons/react'
import { Alert02Icon, Delete02Icon, FloppyDiskIcon, InformationCircleIcon, LockIcon, PackageIcon, PlusSignIcon, SigmaIcon, UserAdd01Icon } from '@hugeicons/core-free-icons'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/table/components/table'
import { FunSlider } from '@/components/fun-slider/components/fun-slider'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from '@/components/ui/field'
import { ChevronsUpDownIcon, XIcon } from 'lucide-react'
import { Button as ShadcnButton } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/dropdown-menu/components/dropdown-menu'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { SeitenPanel } from '@/components/seiten-panel'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { listen } from '@tauri-apps/api/event'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  getRechnungen, getRechnung, createRechnung, updateRechnung, deleteRechnung, barZahlungErstellen,
  stornoRechnung, finalisiereRechnung, createGutschrift, ersatzrechnungErstellen, rechnungDuplizieren, forderungsausbuchenRechnung,
  getKundenguthaben, getLieferantenguthaben, forderungVerrechnen, gutschriftVerrechnen, type Forderung,
  getLieferscheine, rechnungAusLieferschein, sammelrechnungErstellen, lieferscheinAusRechnung,
  getLieferadressen, getOffeneAbschlaege, type OffenerAbschlag,
  getKunden, getLieferanten, getKategorien, getUnternehmen, getApiBase, isTauri, openUrl, openInPdfWindow, downloadPdfForMail,
  getXRechnungUrl, speichereXRechnung, getEInvoiceAnsichtUrl, istXmlDatei,
  getRechnungenExportUrl, korrigiereZahlung,
  getUstSaetze, getKassenstand,
  uploadBeleg, setzeRechnungExternErstellt, getLetzterSteuerfall, getBelegUrl, getBelegPdfaUrl, deleteBeleg, analysiereRechnung, leseGedroppteDatei, dateiInSpeicher,
  getBuchungsvorlage, erledigtVorlage,
  getMahnwesenEinstellungen, getRechnungMahnungen, setzeAltsystemMahnstufe,
  getZugferdAnhaenge, uploadZugferdAnhang, deleteZugferdAnhang,
  STEUERBEFREIUNGEN_4, type Rechnung, type RechnungCreate, type RechnungUpdate, type RechnungspositionCreate, type BarZahlungCreate, type BarZahlungResult,
  getPostfachEingang, postfachAbrufen, postfachVerwerfen, postfachUebernommen, postfachDateiPfad, ladePostfachDatei,
  type PostfachEintrag, type PostfachAbrufErgebnis,
  type ArtikelSuche, type ArtikelTyp, type AnalyseErgebnis, type LieferantVorschlag, type ZahlungSplitPosition, type ZahlungKompakt,
  type RechnungVorschauRequest,
  dokumentPdfUrl, oeffnePaketVorschau, getDokumentenPakete, meldeVerlauf,
} from '../../api/client'
import { useRechnungVorschau } from '../../hooks/useRechnungVorschau'
import { InfoTooltip } from '../../components/InfoTooltip'
import { KategorieErstellenModal } from '../../components/KategorieErstellenModal'
import { LieferantErstellenModal } from '../../components/LieferantErstellenModal'
import { KundeErstellenModal } from '../../components/KundeErstellenModal'
import { ArtikelFormModal } from '../artikel/ArtikelPage'
import { ArtikelAutocomplete } from '../../components/ArtikelAutocomplete'
import { MailDialog } from '../../components/MailDialog'
import { VersandSymbol, VerlaufListe } from '../../components/DokumentVerlauf'
import { ThunderbirdInstallHinweis } from '../../components/ThunderbirdInstallHinweis'
import { sendeUeberThunderbird, ThunderbirdNichtGefundenError, paketAnhaenge } from '../../utils/thunderbirdVersand'
import { PaketMailtoWarnung } from '../../components/PaketMailtoWarnung'
import { StammdatenCombobox } from '../../components/StammdatenCombobox'
import { LieferadresseAuswahl, RechnungsadresseAuswahl } from '../../components/EmpfaengerAuswahl'
import { DateInput } from '../../components/DateInput'
import { useRechnungsdatumFrage } from '../../hooks/useRechnungsdatumFrage'
import { getKontorahmenModus, katLabel, KONTORAHMEN_LS_KEY, type KontorahmenModus } from '../../utils/kontorahmen'
import { istEuLand } from '../../utils/laender'
import { letzteZahlungsdatumWahl, merkeZahlungsdatumWahl } from '../../utils/zahlungsdatumWahl'
import { letzteZahlungsart, merkeZahlungsart } from '../../utils/zahlungsartWahl'
import { LandCombobox } from '../../components/LandCombobox'
import { rechnungenFilter, lieferscheinFilter, abschlagFilter } from '../../store/filterStore'
import MarkdownTextfeld from '../../components/MarkdownTextfeld'
import { SegmentTabs } from '@/components/SegmentTabs'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/dialog/components/dialog'
import { ArrowDownLeft01Icon, ArrowUpRight01Icon, Calendar01Icon, Calendar03Icon, Calendar04Icon, CalendarAdd01Icon } from '@hugeicons/core-free-icons'
import { SelectFeld } from '@/components/SelectFeld'
import { StatusBadge as NotraStatusBadge } from '@/components/status-badge/components/status-badge'
import type { StatusBadgeAppearance } from '@/components/status-badge/types/status-badge'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { cn } from 'cn'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import { TitleCard } from '@/components/card/components/title-card'
import { Cancel01Icon, Clock01Icon as StatusClockIcon, DeliveryTruck01Icon, LinkSquare02Icon, Loading03Icon, MinusSignIcon, PencilEdit02Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { Button, buttonVariants } from '@/components/button/components/button'
import { HugeiconsIcon } from '@hugeicons/react'
import { SentIcon } from '@hugeicons/core-free-icons'
import { ArrowRight01Icon, ArrowTurnBackwardIcon, Attachment01Icon, Copy01Icon, Csv01Icon, File01Icon, Invoice01Icon, Mail01Icon, MoreHorizontalIcon, Pdf01Icon, PrinterIcon, Search01Icon, ViewIcon } from '@hugeicons/core-free-icons'
import { InstrumentModule } from '@/components/card/components/instrument-module'

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

// Issue #567: Erlös-Kategorien, die RechnungsFee selbst wählt (Steuersatz/Steuerfall-Haken) oder
// die nicht aus einer Rechnung entstehen - nicht als Positionskategorie anbieten.
// Gegenstück im Backend: api/rechnungen.py AUSGANG_KATEGORIEN_NICHT_WAEHLBAR.
const AUSGANG_KATEGORIEN_NICHT_WAEHLBAR = new Set([
  'Betriebseinnahmen', 'Betriebseinnahmen (7%)', 'Betriebseinnahmen (0%)',
  'Betriebseinnahmen (Kleinunternehmer)', 'Differenzbesteuerung (§25a)',
  'Innergemeinschaftliche Lieferungen', 'Nicht steuerbare Auslandsumsätze (Drittland)',
  'Steuerfreie Ausfuhrlieferungen (Drittland)',
  'Gewährte Skonti', 'Umsatzsteuer-Erstattung FA', 'Vorsteuererstattung FA',
])

function formatMenge(v: string | number): string {
  const n = parseFloat(String(v).replace(',', '.'))
  if (isNaN(n)) return String(v)
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 }).format(n)
}

function formatEuro(val: string | number): string {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function formatDatum(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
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
// aus Issue #332/#344) - der gespeicherte Wert selbst bleibt exakt, siehe editingPreisIdx oben.
function formatPreis(preis: string): string {
  const n = parseFloat(preis.replace(',', '.'))
  return Number.isNaN(n) ? preis : n.toFixed(2).replace('.', ',')
}

function heuteIso(): string {
  return new Date().toISOString().slice(0, 10)
}

/** Für Toasts: „Rechnung RE-2026-0012“, „Eingangsrechnung 4711“ bzw. ohne Nummer nur der Typ */
function dokBezeichnung(r: { typ?: string; dokument_typ?: string | null; rechnungsnummer?: string | null }): string {
  const art = r.typ === 'eingang' && (r.dokument_typ ?? 'Rechnung') === 'Rechnung' ? 'Eingangsrechnung' : (r.dokument_typ || 'Rechnung')
  return r.rechnungsnummer ? `${art} ${r.rechnungsnummer}` : art
}

// Issue #485/#531: Nachfrage „Rechnungsdatum auf heute?“ beim Finalisieren - siehe
// hooks/useRechnungsdatumFrage.tsx (eigener Dialog statt window.confirm)
function verschiebeIso(iso: string, vonIso: string, bisIso: string): string {
  const tage = (Date.parse(bisIso) - Date.parse(vonIso)) / 86_400_000
  const d = new Date(Date.parse(iso) + tage * 86_400_000)
  return d.toISOString().slice(0, 10)
}


// §14a Abs. 1 UStG: Rechnung über eine Leistung im Sinne des §3a Abs. 2 (Reverse Charge) oder
// §6a (ig. Lieferung) muss bis zum 15. Tag des Monats ausgestellt werden, der auf den Monat der
// Leistungserbringung folgt. Reine string-Arithmetik auf ISO-Daten (yyyy-mm-dd) statt Date-Objekten,
// um Zeitzonen-Verschiebungen bei new Date(isoString) an Monatsgrenzen zu vermeiden (Issue #365).
function nach15TagesFrist(leistungIso: string, rechnungsdatumIso: string): boolean {
  const [ljahr, lmonat] = leistungIso.split('-').map(Number)
  let fjahr = ljahr, fmonat = lmonat + 1
  if (fmonat > 12) { fmonat = 1; fjahr += 1 }
  const fristIso = `${fjahr}-${String(fmonat).padStart(2, '0')}-15`
  return rechnungsdatumIso > fristIso
}

// ---------------------------------------------------------------------------
// Tesseract-Assistent (OCR einrichten)
// ---------------------------------------------------------------------------

type AssistentSchritt =
  | 'pruefe'          // initiale Prüfung
  | 'bereit'          // Voraussetzungen laden, zeige "Einrichten"-Button
  | 'installiere'     // läuft
  | 'erfolg'          // fertig, Neustart nötig
  | 'fehler_brew'     // macOS, Homebrew fehlt
  | 'fehler_winget'   // Windows, winget fehlt
  | 'fehler_pkexec'   // Linux, pkexec fehlt
  | 'fehler_manager'  // Linux, kein Paketmanager
  | 'fehler_sonstig'  // sonstiger Fehler

function TesseractAssistentModal({ onClose }: { onClose: () => void }) {
  const [schritt, setSchritt] = useState<AssistentSchritt>('pruefe')
  const [vorausset, setVorausset] = useState<import('../../api/client').TesseractVoraussetzungen | null>(null)

  useEffect(() => {
    Promise.all([
      import('../../api/client').then(m => m.pruefeTesseract()),
      import('../../api/client').then(m => m.tesseractVoraussetzungen()),
    ]).then(([status, v]) => {
      if (status.installiert) { onClose(); return }
      setVorausset(v)
      setSchritt('bereit')
    }).catch(() => setSchritt('bereit'))
  }, [])

  async function starten() {
    setSchritt('installiere')
    try {
      const { installiereTesseract } = await import('../../api/client')
      const res = await installiereTesseract()
      if (res.erfolg) {
        setSchritt('erfolg')
      } else {
        const f = res.fehler ?? ''
        if (f === 'BREW_FEHLT')        setSchritt('fehler_brew')
        else if (f === 'WINGET_FEHLT') setSchritt('fehler_winget')
        else if (f === 'PKEXEC_FEHLT') setSchritt('fehler_pkexec')
        else if (f === 'KEIN_PAKETMANAGER') setSchritt('fehler_manager')
        else setSchritt('fehler_sonstig')
      }
    } catch {
      setSchritt('fehler_sonstig')
    }
  }

  const os = vorausset?.os ?? (navigator.userAgent.includes('Win') ? 'Windows' : navigator.userAgent.includes('Mac') ? 'Darwin' : 'Linux')
  const osLabel = os === 'Windows' ? 'Windows' : os === 'Darwin' ? 'macOS' : 'Linux'
  const kannAutoInstall =
    (os === 'Windows' && vorausset?.winget) ||
    (os === 'Darwin'  && vorausset?.brew) ||
    (os === 'Linux'   && vorausset?.pkexec && (vorausset.apt || vorausset.dnf || vorausset.pacman))

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className="sm:max-w-md p-0 gap-0 flex flex-col max-h-[90vh] overflow-hidden"
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
      >

        {/* Header */}
        <div className="px-6 py-4 pr-12 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <DialogTitle>🔍 Texterkennung einrichten</DialogTitle>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">

          {/* Prüfen */}
          {schritt === 'pruefe' && (
            <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
              <div className="w-5 h-5 border-2 border-slate-300 border-t-blue-500 rounded-full animate-spin" />
              <span className="text-sm">Prüfe Installation…</span>
            </div>
          )}

          {/* Bereit – kann automatisch installieren */}
          {schritt === 'bereit' && kannAutoInstall && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Für gescannte Eingangsrechnungen und Kassenbons wird <strong>Tesseract OCR</strong> benötigt.
                RechnungsFee richtet es automatisch ein.
              </p>
              <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-4 space-y-1 text-sm text-slate-500 dark:text-slate-400">
                <p>✓ {osLabel}-System erkannt</p>
                {os === 'Windows' && <p>✓ Windows-Paketmanager (winget) verfügbar</p>}
                {os === 'Darwin'  && <p>✓ Homebrew verfügbar</p>}
                {os === 'Linux'   && <p>✓ Paketmanager und Rechteverwaltung verfügbar</p>}
                <p className="text-xs pt-1">Dauer: ca. 1–3 Minuten · benötigt Internetverbindung</p>
              </div>
              {os === 'Linux' && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ℹ️ Dein System fragt gleich nach dem Administratorpasswort – das ist normal.
                </p>
              )}
              <Button
                onClick={starten}
                size="lg"
                className="w-full"
              >
                Texterkennung einrichten
              </Button>
            </>
          )}

          {/* Bereit – KEIN Auto-Install möglich → Anleitung */}
          {schritt === 'bereit' && !kannAutoInstall && (
            <TesseractAnleitung os={os as 'Windows' | 'Darwin' | 'Linux'} vorausset={vorausset} />
          )}

          {/* Läuft */}
          {schritt === 'installiere' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin shrink-0" />
                <p className="text-sm text-slate-600 dark:text-slate-300">Texterkennung wird eingerichtet…</p>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Das kann 1–3 Minuten dauern. Bitte warten.
              </p>
            </div>
          )}

          {/* Erfolg */}
          {schritt === 'erfolg' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                <span className="text-xl">✓</span>
                <p className="font-medium text-sm">Texterkennung erfolgreich eingerichtet!</p>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Bitte starte RechnungsFee neu, damit die Texterkennung aktiv wird.
                Danach einfach den Import erneut starten.
              </p>
              <Button
                onClick={onClose}
                size="lg"
                className="w-full"
              >
                Verstanden
              </Button>
            </div>
          )}

          {/* Fehler: Homebrew fehlt (macOS) */}
          {schritt === 'fehler_brew' && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Homebrew ist nicht installiert</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Homebrew ist ein kostenloser Paketmanager für macOS, der für die Installation benötigt wird.
              </p>
              <Button
                type="button"
                onClick={() => import('../../api/client').then(m => m.openUrl('https://brew.sh'))}
                variant="secondary"
                size="lg"
                className="w-full"
              >
                brew.sh öffnen →
              </Button>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Nach der Homebrew-Installation diesen Assistenten erneut öffnen.
              </p>
            </div>
          )}

          {/* Fehler: winget fehlt (Windows) */}
          {schritt === 'fehler_winget' && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Automatische Installation nicht möglich</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Der Windows-Paketmanager (winget) ist nicht verfügbar. Bitte Tesseract OCR manuell installieren:
              </p>
              <Button
                type="button"
                onClick={() => import('../../api/client').then(m => m.openUrl('https://github.com/UB-Mannheim/tesseract/wiki'))}
                variant="secondary"
                size="lg"
                className="w-full"
              >
                Tesseract Installer herunterladen →
              </Button>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Nach der Installation RechnungsFee neu starten.
              </p>
            </div>
          )}

          {/* Fehler: pkexec oder Paketmanager fehlt (Linux) */}
          {(schritt === 'fehler_pkexec' || schritt === 'fehler_manager') && (
            <TesseractAnleitung os="Linux" vorausset={vorausset} />
          )}

          {/* Fehler: sonstiger Fehler */}
          {schritt === 'fehler_sonstig' && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-red-600 dark:text-red-400">Installation fehlgeschlagen</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Die automatische Installation konnte nicht abgeschlossen werden. Bitte versuche es erneut oder installiere Tesseract OCR manuell.
              </p>
              <div className="flex gap-2">
                <Button
                  onClick={() => { setSchritt('bereit') }}
                  variant="outline"
                  className="flex-1"
                >
                  Erneut versuchen
                </Button>
                <Button
                  onClick={onClose}
                  variant="outline"
                  className="flex-1"
                >
                  Schließen
                </Button>
              </div>
            </div>
          )}

        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Manuelle Anleitung wenn kein Auto-Install möglich (Linux ohne pkexec, etc.) */
function TesseractAnleitung({
  os,
  vorausset,
}: {
  os: 'Windows' | 'Darwin' | 'Linux'
  vorausset: import('../../api/client').TesseractVoraussetzungen | null
}) {
  const pkg = vorausset?.dnf ? 'dnf' : vorausset?.pacman ? 'pacman' : 'apt'
  const schritte: { label: string; url?: string; hinweis?: string }[] = os === 'Windows'
    ? [{ label: 'Tesseract Installer herunterladen und ausführen', url: 'https://github.com/UB-Mannheim/tesseract/wiki', hinweis: 'Deutsch-Sprachpaket im Installer auswählen' }]
    : os === 'Darwin'
      ? [
          { label: 'Homebrew installieren (kostenloser macOS-Paketmanager)', url: 'https://brew.sh' },
          { label: 'Diesen Assistenten erneut öffnen – er richtet Tesseract dann automatisch ein' },
        ]
      : pkg === 'apt'
        ? [{ label: 'Terminal öffnen und folgendes eingeben:', hinweis: 'sudo apt install tesseract-ocr tesseract-ocr-deu' }]
        : pkg === 'dnf'
          ? [{ label: 'Terminal öffnen und folgendes eingeben:', hinweis: 'sudo dnf install tesseract tesseract-langpack-deu' }]
          : [{ label: 'Terminal öffnen und folgendes eingeben:', hinweis: 'sudo pacman -S tesseract tesseract-data-deu' }]

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Für gescannte Eingangsrechnungen und Kassenbons wird <strong>Tesseract OCR</strong> benötigt.
        Bitte einmalig installieren:
      </p>
      <ol className="space-y-2">
        {schritte.map((s, i) => (
          <li key={i} className="text-sm text-slate-600 dark:text-slate-300 flex gap-2">
            <span className="shrink-0 w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 text-xs flex items-center justify-center font-medium">{i + 1}</span>
            <span>
              {s.label}
              {s.url && (
                <Button
                  type="button"
                  onClick={() => import('../../api/client').then(m => m.openUrl(s.url!))}
                  variant="link"
                  className="ml-1 h-auto p-0 underline"
                >
                  {s.url.replace('https://', '')}
                </Button>
              )}
              {s.hinweis && <span className="block mt-0.5 text-xs text-slate-400 font-mono">{s.hinweis}</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-xs text-slate-400 dark:text-slate-500">
        Nach der Installation RechnungsFee neu starten.
      </p>
    </div>
  )
}

/** Kleiner Hinweis-Banner der den Assistenten öffnet */
function OcrInstallHinweis() {
  const [zeigAssistent, setZeigAssistent] = useState(false)
  return (
    <>
      <div className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-orange-700 dark:text-orange-300">
            🔍 Texterkennung (OCR) nicht verfügbar
          </p>
          <p className="text-xs text-orange-600 dark:text-orange-400">
            Für gescannte Belege und Kassenbons wird Tesseract OCR benötigt.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => setZeigAssistent(true)}
          size="sm"
          className="shrink-0"
        >
          Einrichten →
        </Button>
      </div>
      {zeigAssistent && <TesseractAssistentModal onClose={() => setZeigAssistent(false)} />}
    </>
  )
}

// ---------------------------------------------------------------------------
// Status-Badge
// ---------------------------------------------------------------------------

type StatusQuelle = {
  storniert: boolean
  ist_entwurf: boolean
  dokument_typ?: string | null
  zahlungsstatus: string
  verrechnet_in_rechnung_id?: number | null
  verrechnet_in_rechnung_nr?: string | null
  lieferschein_zu_rechnung_id: number | null
  lieferschein_rechnung_ist_entwurf: boolean | null
}

const ZAHLUNGSSTATUS_BADGE: Record<string, { label: string; appearance: StatusBadgeAppearance }> = {
  offen:          { label: 'Offen',          appearance: { variant: 'destructive', icon: StatusClockIcon } },
  teilweise:      { label: 'Teilweise',      appearance: { variant: 'warning', icon: Loading03Icon } },
  bezahlt:        { label: 'Bezahlt',        appearance: { variant: 'success', icon: Tick02Icon, square: true } },
  uneinbringlich: { label: 'Uneinbringlich', appearance: { variant: 'secondary', icon: MinusSignIcon } },
}

/** Einheitlicher Status einer Rechnung/eines Belegs (Notra StatusBadge) */
function RechnungStatusBadge({ r }: { r: StatusQuelle }) {
  if (r.storniert)
    return <NotraStatusBadge label="Storniert" appearance={{ variant: 'secondary', icon: Cancel01Icon }} />
  if (r.ist_entwurf)
    return <NotraStatusBadge label="Entwurf" appearance={{ variant: 'warning', icon: PencilEdit02Icon }} />
  if (r.dokument_typ === 'Lieferschein') {
    if (!r.lieferschein_zu_rechnung_id)
      return <NotraStatusBadge label="Nicht abgerechnet" appearance={{ variant: 'secondary', icon: DeliveryTruck01Icon }} />
    if (r.lieferschein_rechnung_ist_entwurf)
      return <NotraStatusBadge label="Rechnungsentwurf" appearance={{ variant: 'warning', icon: PencilEdit02Icon }} />
    return <NotraStatusBadge label="Abgerechnet" appearance={{ variant: 'success', icon: Tick02Icon, square: true }} />
  }
  if (r.dokument_typ === 'Abschlagsrechnung' && r.verrechnet_in_rechnung_id)
    return (
      <NotraStatusBadge
        label="Verrechnet"
        appearance={{ variant: 'info', icon: LinkSquare02Icon }}
        title={`Verrechnet in ${r.verrechnet_in_rechnung_nr ?? ''}`}
      />
    )
  const cfg = ZAHLUNGSSTATUS_BADGE[r.zahlungsstatus] ?? { label: r.zahlungsstatus, appearance: { variant: 'secondary' } }
  return <NotraStatusBadge label={cfg.label} appearance={cfg.appearance} />
}

const ZAHLUNGSSTATUS_OPTIONEN: { value: string; label: string }[] = [
  { value: 'offen', label: 'Offen' },
  { value: 'teilweise', label: 'Teilweise bezahlt' },
  { value: 'bezahlt', label: 'Bezahlt' },
  { value: 'uneinbringlich', label: 'Uneinbringlich' },
  { value: 'entwurf', label: 'Entwurf' },
  { value: 'storniert', label: 'Storniert' },
]

/** Mehrfachauswahl für den Status-Filter (Issue #351: z.B. "Offen" + "Teilweise bezahlt"
 * gleichzeitig anzeigen können, statt nur einen Status pro Auswahl). */
function StatusMultiSelect({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  function toggle(v: string, an: boolean) {
    onChange(an ? [...value, v] : value.filter((s) => s !== v))
  }

  const label = value.length === 0
    ? 'Alle Status'
    : value.length === 1
      ? (ZAHLUNGSSTATUS_OPTIONEN.find((o) => o.value === value[0])?.label ?? 'Alle Status')
      : `${value.length} Status ausgewählt`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({
          variant: 'outline',
          className: 'h-9 min-w-[11rem] justify-between font-normal active:scale-100',
        })}
      >
        <span>{label}</span>
        <ChevronsUpDownIcon className="pointer-events-none size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[12rem]">
        <DropdownMenuLabel>Status filtern</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ZAHLUNGSSTATUS_OPTIONEN.map((o) => (
          <DropdownMenuCheckboxItem
            key={o.value}
            checked={value.includes(o.value)}
            onCheckedChange={(an) => toggle(o.value, an === true)}
            onSelect={(e) => e.preventDefault()}
          >
            {o.label}
          </DropdownMenuCheckboxItem>
        ))}
        {value.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange([])}>Alle zurücksetzen</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ---------------------------------------------------------------------------
// Zahlungs-Dialog
// ---------------------------------------------------------------------------

type SplitZeile = { beschreibung: string; betrag: string; kategorie_id: string; position_id?: number }

function ZahlungsDialog({
  rechnung,
  offeneMahngebuehr = 0,
  onClose,
  onSuccess,
}: {
  rechnung: Rechnung
  offeneMahngebuehr?: number
  onClose: () => void
  onSuccess: (result: BarZahlungResult) => void
}) {
  const qc = useQueryClient()
  const istGutschrift = rechnung.dokument_typ === 'Gutschrift'
  const restbetrag = parseFloat(rechnung.brutto_gesamt) - parseFloat(rechnung.bezahlt_betrag)
  // Rechnung selbst ist beglichen, aber aus einer Mahnung ist noch Gebühr/Zinsen offen - der
  // Dialog bucht dann ausschließlich dagegen (kein Rechnungsanteil mehr).
  const nurMahngebuehr = !istGutschrift && Math.abs(restbetrag) <= 0.004 && offeneMahngebuehr > 0.004
  const [katModus, setKatModus] = useState<KontorahmenModus>(getKontorahmenModus)
  useEffect(() => {
    const h = (e: StorageEvent) => { if (e.key === KONTORAHMEN_LS_KEY) setKatModus((e.newValue ?? '') as KontorahmenModus) }
    window.addEventListener('storage', h)
    return () => window.removeEventListener('storage', h)
  }, [])
  const [betrag, setBetrag] = useState(
    (nurMahngebuehr ? offeneMahngebuehr : Math.abs(restbetrag)).toFixed(2).replace('.', ',')
  )
  const leistungsdatum = rechnung.leistung_bis ?? rechnung.leistung_von ?? null
  const [datum, setDatum] = useState(() => {
    const wahl = letzteZahlungsdatumWahl()
    if (wahl === 'rechnungsdatum') return rechnung.datum
    if (wahl === 'leistungsdatum' && leistungsdatum) return leistungsdatum
    return heuteIso()
  })
  const [zahlungsart, setZahlungsart] = useState<'Bar' | 'Karte' | 'PayPal' | 'Bank' | 'Privat'>(() => letzteZahlungsart())
  const [beschreibung, setBeschreibung] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)

  // Skonto
  const skontoFrist: string | null = (rechnung.skonto_prozent != null && rechnung.skonto_tage != null)
    ? (() => {
        const d = new Date(rechnung.datum)
        d.setDate(d.getDate() + rechnung.skonto_tage!)
        return d.toISOString().slice(0, 10)
      })()
    : null
  const skontoVerfuegbar = !istGutschrift && skontoFrist !== null && datum <= skontoFrist
  const berechneterSkontoBetrag = skontoVerfuegbar
    ? Math.round(parseFloat(rechnung.brutto_gesamt) * rechnung.skonto_prozent! / 100 * 100) / 100
    : 0
  const [skontoAktiv, setSkontoAktiv] = useState(false)

  // Eingangsrechnung: Kategorie bei Zahlung (Schritt 6+7)
  // rechnung.kategorie_id ist nach erster Teilzahlung gesetzt → Vorausfüllung (Schritt 7)
  const alleKategorienGesetzt = rechnung.positionen.every(p => p.kategorie_id != null)
  const irgendwelcheKategorienGesetzt = rechnung.positionen.some(p => p.kategorie_id != null)
  const [kategorieId, setKategorieId] = useState<string>(() => {
    if (rechnung.kategorie_id) return String(rechnung.kategorie_id)
    if (rechnung.positionen.length === 1 && rechnung.positionen[0].kategorie_id != null)
      return String(rechnung.positionen[0].kategorie_id)
    return ''
  })
  const [showNeuKategorie, setShowNeuKategorie] = useState(false)
  const [splitModus, setSplitModus] = useState(
    rechnung.positionen.length > 1 && irgendwelcheKategorienGesetzt
  )
  const [splitZeilen, setSplitZeilen] = useState<SplitZeile[]>(() =>
    rechnung.positionen.map((pos) => ({
      beschreibung: pos.beschreibung,
      // pos.brutto ist seit Issue #332 bereits die Positionssumme - nicht nochmal × Menge
      betrag: parseFloat(pos.brutto).toFixed(2).replace('.', ','),
      kategorie_id: String(pos.kategorie_id ?? ''),
      position_id: pos.id,
    }))
  )

  const { data: kategorien } = useQuery({ queryKey: ['kategorien', 'aktiv'], queryFn: () => getKategorien(true) })
  const { data: kassenstandData } = useQuery({ queryKey: ['kassenstand'], queryFn: getKassenstand })
  const kassenstand = parseFloat(kassenstandData?.kassenstand ?? '0')
  // Eingangs-Gutschrift per Bar ist ein Kassenzufluss (keine Ausgabe) - keine Kassenstand-Prüfung
  const istBarAusgabe = rechnung.typ === 'eingang' && !istGutschrift && zahlungsart === 'Bar'
  const aufwandKat = (kategorien ?? []).filter((k) => k.kontenart === 'Aufwand')
  const anlageKat  = (kategorien ?? []).filter((k) => k.kontenart === 'Anlage')

  const mutation = useMutation({
    mutationFn: (data: BarZahlungCreate) => barZahlungErstellen(rechnung.id, data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['journal'] })
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      qc.invalidateQueries({ queryKey: ['vorlage-rechnungen'] })
      qc.invalidateQueries({ queryKey: ['zm-pruefen'] })
      toast.success(istGutschrift ? 'Rückerstattung gebucht' : 'Zahlung gebucht', {
        description: `${dokBezeichnung(rechnung)} · Beleg ${result.journaleintrag_belegnr}`,
      })
      onSuccess(result)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const betragDecimal = parseFloat(betrag.replace(',', '.'))
  const kassenstandUeberschritten = istBarAusgabe && !isNaN(betragDecimal) && betragDecimal > kassenstand
  // Überzahlung: bei Ausgangsrechnungen kappt das Backend die Journalbuchung auf den
  // Restbetrag und erfasst den Überschuss zuerst gegen offene Mahngebühr/Verzugszinsen,
  // den Rest als Kundenguthaben - ohne Hinweis war dieser Unterschied für Nutzerinnen
  // unsichtbar (Differenzbetrag fehlte scheinbar im Journal).
  const ueberzahlung = rechnung.typ === 'ausgang' && !istGutschrift && !skontoAktiv && !isNaN(betragDecimal)
    ? betragDecimal - restbetrag
    : 0
  const ueberzahlungMg = Math.min(Math.max(ueberzahlung, 0), offeneMahngebuehr)
  const ueberzahlungGuthaben = Math.max(ueberzahlung - ueberzahlungMg, 0)
  const artLabel = rechnung.typ === 'ausgang'
    ? (istGutschrift ? 'Einnahme (Minderung)' : 'Einnahme')
    : (istGutschrift ? 'Ausgabe (Minderung)' : 'Ausgabe')
  const splitSumme = splitZeilen.reduce((s, z) => s + (parseFloat(z.betrag.replace(',', '.')) || 0), 0)
  const splitSummeOK = !isNaN(betragDecimal) && Math.abs(splitSumme - betragDecimal) < 0.005

  function updateSplitZeile(i: number, field: keyof SplitZeile, val: string) {
    setSplitZeilen((prev) => prev.map((z, idx) => idx === i ? { ...z, [field]: val } : z))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (isNaN(betragDecimal) || betragDecimal <= 0) {
      setFehler('Bitte einen gültigen Betrag eingeben.')
      return
    }
    // Gutschrift: Frontend schickt positiven Betrag, Backend negiert intern

    if (datum > new Date().toISOString().slice(0, 10)) {
      setFehler('Das Zahlungsdatum darf nicht in der Zukunft liegen.')
      return
    }

    const payload: BarZahlungCreate = {
      betrag: betragDecimal.toFixed(2),
      datum,
      zahlungsart,
      beschreibung: beschreibung || undefined,
      ...(skontoAktiv && berechneterSkontoBetrag > 0 ? { skonto_betrag: berechneterSkontoBetrag.toFixed(2) } : {}),
    }

    if (rechnung.typ === 'eingang') {
      if (splitModus) {
        if (!splitSummeOK) {
          setFehler(`Split-Summe (${splitSumme.toFixed(2)} €) stimmt nicht mit Zahlungsbetrag (${betragDecimal.toFixed(2)} €) überein.`)
          return
        }
        const ohneKategorie = splitZeilen.map((z, i) => (!z.kategorie_id ? rechnung.positionen[i]?.beschreibung || `Position ${i + 1}` : null)).filter(Boolean)
        if (ohneKategorie.length > 0) {
          setFehler(`Fehlende Kategorie bei: ${ohneKategorie.join(', ')}`)
          return
        }
        payload.split = splitZeilen.map((z): ZahlungSplitPosition => ({
          kategorie_id: parseInt(z.kategorie_id),
          betrag: parseFloat(z.betrag.replace(',', '.')).toFixed(2),
          beschreibung: z.beschreibung,
          position_id: z.position_id,
        }))
      } else {
        if (!kategorieId) {
          setFehler('Bitte eine Kategorie wählen.')
          return
        }
        payload.kategorie_id = parseInt(kategorieId)
      }
    }

    merkeZahlungsart(zahlungsart)
    mutation.mutate(payload)
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className="sm:max-w-md p-0 gap-0 flex flex-col max-h-[90vh] overflow-hidden"
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="px-6 py-4 pr-12 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <DialogTitle>
            {istGutschrift ? 'Rückerstattung buchen'
              : nurMahngebuehr ? 'Mahngebühr/Verzugszinsen nachbuchen'
              : rechnung.typ === 'ausgang' ? 'Zahlung kassieren' : 'Zahlung buchen'}
          </DialogTitle>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Rechnungsinfo */}
          <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Rechnung</span>
              <span className="font-medium dark:text-slate-200">{rechnung.rechnungsnummer}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Gesamt</span>
              <span className="font-medium dark:text-slate-200">{formatEuro(rechnung.brutto_gesamt)}</span>
            </div>
            {parseFloat(rechnung.bezahlt_betrag) > 0 && (
              <div className="flex justify-between text-green-700 dark:text-green-400">
                <span>Bereits bezahlt</span>
                <span>{formatEuro(rechnung.bezahlt_betrag)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold border-t border-slate-200 dark:border-slate-700 pt-1 mt-1">
              <span className="text-slate-600 dark:text-slate-300">Restbetrag</span>
              <span className="dark:text-slate-100">{formatEuro(restbetrag)}</span>
            </div>
            {nurMahngebuehr && (
              <div className="flex justify-between text-amber-700 dark:text-amber-400 pt-1">
                <span>Offene Mahngebühr/Zinsen</span>
                <span>{formatEuro(offeneMahngebuehr)}</span>
              </div>
            )}
          </div>

          {nurMahngebuehr && (
            <p className="text-xs text-amber-700 dark:text-amber-400 -mt-2">
              Die Rechnung selbst ist beglichen – dieser Betrag wird ausschließlich gegen die
              offene Mahngebühr/Verzugszinsen verrechnet.
            </p>
          )}

          {/* Betrag */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Betrag (€)</label>
            <input
              type="text"
              value={betrag}
              onChange={(e) => setBetrag(e.target.value)}
              className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100"
              placeholder="0,00"
            />
          </div>

          {/* Überzahlungs-Hinweis: Überschuss wird NICHT ignoriert, sondern als
              Mahngebühren-Verrechnung + Kundenguthaben erfasst (Journal bleibt auf den
              Restbetrag gekappt) - ohne diesen Hinweis wirkt der Differenzbetrag verloren. */}
          {ueberzahlung > 0.004 && (
            <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-sm -mt-1">
              <p className="text-amber-800 dark:text-amber-200 font-medium">
                {formatEuro(ueberzahlung)} über dem offenen Restbetrag
              </p>
              <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                {ueberzahlungMg > 0.004 && (
                  <>{formatEuro(ueberzahlungMg)} werden gegen offene Mahngebühr/Verzugszinsen verrechnet. </>
                )}
                {ueberzahlungGuthaben > 0.004 && (
                  <>Der Rest ({formatEuro(ueberzahlungGuthaben)}) wird als <strong>Kundenguthaben</strong> für {rechnung.kunde_name ?? 'den Kunden'} erfasst – sichtbar im Dashboard und auf der Kundenseite, journalwirksam erst bei Verrechnung oder Rücküberweisung.</>
                )}
              </p>
            </div>
          )}

          {/* Skonto-Hinweis */}
          {skontoVerfuegbar && (
            <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-xl p-3 text-sm">
              <p className="text-green-800 dark:text-green-200 font-medium">
                {rechnung.skonto_prozent}% Skonto verfügbar (bis {skontoFrist!.split('-').reverse().join('.')})
              </p>
              <p className="text-green-700 dark:text-green-300 mt-0.5">
                Netto: <strong>{formatEuro(parseFloat(rechnung.brutto_gesamt) - berechneterSkontoBetrag)}</strong>{' '}
                statt {formatEuro(parseFloat(rechnung.brutto_gesamt))} — Nachlass: {formatEuro(berechneterSkontoBetrag)}
              </p>
              <div className="flex gap-2 mt-2">
                <Button
                  type="button"
                  onClick={() => {
                    setSkontoAktiv(true)
                    setBetrag((restbetrag - berechneterSkontoBetrag).toFixed(2).replace('.', ','))
                  }}
                  variant={skontoAktiv ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                >
                  Skonto anwenden
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setSkontoAktiv(false)
                    setBetrag(restbetrag.toFixed(2).replace('.', ','))
                  }}
                  variant={!skontoAktiv ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                >
                  Ohne Skonto
                </Button>
              </div>
            </div>
          )}

          {/* Datum */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Zahlungsdatum</label>
            <div className="flex gap-1.5 mb-1.5">
              <Button type="button"
                onClick={() => { setDatum(heuteIso()); merkeZahlungsdatumWahl('heute') }}
                variant="outline" size="xs">
                Heute
              </Button>
              <Button type="button"
                onClick={() => { setDatum(rechnung.datum); merkeZahlungsdatumWahl('rechnungsdatum') }}
                variant="outline" size="xs">
                Rechnungsdatum
              </Button>
              {leistungsdatum && (
                <Button type="button"
                  onClick={() => { setDatum(leistungsdatum); merkeZahlungsdatumWahl('leistungsdatum') }}
                  variant="outline" size="xs">
                  Leistungsdatum
                </Button>
              )}
            </div>
            <DateInput
              value={datum}
              max={new Date().toISOString().slice(0, 10)}
              onChange={setDatum}
              className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100"
            />
          </div>

          {/* Zahlungsart */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">Zahlungsart</label>
            <div className="flex gap-1">
              {((rechnung.typ === 'eingang' && !istGutschrift
                ? [['Bar', 'Bar'], ['Karte', 'Karte'], ['PayPal', 'PayPal'], ['Bank', 'Bank'], ['Privat', 'Privat bezahlt']]
                : [['Bar', 'Bar'], ['Karte', 'Karte'], ['PayPal', 'PayPal'], ['Bank', 'Bank']]
              ) as ['Bar' | 'Karte' | 'PayPal' | 'Bank' | 'Privat', string][]).map(([val, label]) => (
                <Button
                  key={val}
                  type="button"
                  onClick={() => setZahlungsart(val)}
                  variant={zahlungsart === val ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          {/* Beschreibung (optional) */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1">
              Beschreibung <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={beschreibung}
              onChange={(e) => setBeschreibung(e.target.value)}
              placeholder={`Zahlung ${rechnung.rechnungsnummer ?? ''}`}
              className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100 dark:placeholder-slate-400"
            />
          </div>

          {/* Kategorie / Split – nur Eingangsrechnungen */}
          {rechnung.typ === 'eingang' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Kategorie *
                </label>
                {rechnung.positionen.length > 1 && (
                  <Button
                    type="button"
                    onClick={() => setSplitModus((v) => !v)}
                    variant="link"
                    size="xs"
                  >
                    {splitModus ? '← Einfach buchen' : 'Splitbuchung →'}
                  </Button>
                )}
              </div>
              {/* Alle Kategorien aus Positionen gesetzt: Warnung bei fehlendem Split */}
              {!splitModus && !alleKategorienGesetzt && irgendwelcheKategorienGesetzt && rechnung.positionen.length > 1 && (
                <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  <span className="shrink-0">⚠</span>
                  <span>Einzelne Positionen haben bereits eine Kategorie. Wechsle zu Splitbuchung um alle zu übernehmen.</span>
                </div>
              )}

              {splitModus ? (
                <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium text-slate-500 dark:text-slate-400">Position</th>
                        <th className="px-3 py-2 text-right font-medium text-slate-500 dark:text-slate-400 w-24">Betrag (€)</th>
                        <th className="px-3 py-2 text-left font-medium text-slate-500 dark:text-slate-400 w-36">Kategorie</th>
                      </tr>
                    </thead>
                    <tbody>
                      {splitZeilen.map((z, i) => (
                        <tr key={i} className={`border-t border-slate-100 dark:border-slate-700 ${!z.kategorie_id ? 'bg-amber-50 dark:bg-amber-950/50' : ''}`}>
                          <td className="px-3 py-1.5 text-slate-700 dark:text-slate-200">{z.beschreibung}</td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              value={z.betrag}
                              onChange={(e) => updateSplitZeile(i, 'betrag', e.target.value)}
                              className="w-full border-0 outline-none bg-transparent text-right text-slate-700 dark:text-slate-200"
                            />
                          </td>
                          <td className="px-2 py-1.5">
                            <SelectFeld
                              value={z.kategorie_id}
                              onChange={(e) => updateSplitZeile(i, 'kategorie_id', e.target.value)}
                              className="w-full border-0 outline-none bg-transparent text-xs text-slate-700 dark:text-slate-200"
                            >
                              <option value="">— wählen —</option>
                              <optgroup label="Betriebsausgaben">
                                {aufwandKat.map((k) => <option key={k.id} value={String(k.id)}>{katLabel(k, katModus)}</option>)}
                              </optgroup>
                              {anlageKat.length > 0 && (
                                <optgroup label="Investitionen">
                                  {anlageKat.map((k) => <option key={k.id} value={String(k.id)}>{katLabel(k, katModus)}</option>)}
                                </optgroup>
                              )}
                            </SelectFeld>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <td className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">Summe</td>
                        <td className={`px-3 py-1.5 text-right text-xs font-semibold ${splitSummeOK ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {formatEuro(splitSumme)}
                        </td>
                        <td className="px-3 py-1.5 text-xs text-slate-400 dark:text-slate-500">
                          {splitSummeOK ? '✓ passt' : `≠ ${formatEuro(betragDecimal)}`}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : rechnung.positionen.length === 1 && alleKategorienGesetzt ? (
                <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
                  <span className="shrink-0">✓</span>
                  <span>
                    Aus Rechnung: <strong>{(kategorien ?? []).find(k => String(k.id) === kategorieId)?.name ?? '–'}</strong>
                  </span>
                </div>
              ) : (
                <div className="flex gap-1">
                  <SelectFeld
                    value={kategorieId}
                    onChange={(e) => setKategorieId(e.target.value)}
                    className="flex-1 border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100"
                  >
                    <option value="">— Kategorie wählen —</option>
                    <optgroup label="Betriebsausgaben">
                      {aufwandKat.map((k) => <option key={k.id} value={String(k.id)}>{k.name}</option>)}
                    </optgroup>
                    {anlageKat.length > 0 && (
                      <optgroup label="Investitionen">
                        {anlageKat.map((k) => <option key={k.id} value={String(k.id)}>{k.name}</option>)}
                      </optgroup>
                    )}
                  </SelectFeld>
                  <Button
                    type="button"
                    onClick={() => setShowNeuKategorie(true)}
                    title="Neue Kategorie anlegen"
                    aria-label="Neue Kategorie anlegen"
                    variant="outline"
                    size="icon-lg"
                  >
                    +
                  </Button>
                </div>
              )}
              {showNeuKategorie && (
                <KategorieErstellenModal
                  kontenPflicht
                  onClose={() => setShowNeuKategorie(false)}
                  onSave={(neu) => { setShowNeuKategorie(false); setKategorieId(String(neu.id)) }}
                />
              )}
            </div>
          )}

          {/* Vorschau */}
          {!isNaN(betragDecimal) && betragDecimal > 0 && (
            <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-xl p-3 text-sm">
              <p className="text-blue-700 dark:text-blue-300 font-medium">Journalbuchung wird erstellt:</p>
              <p className="text-blue-600 dark:text-blue-400 mt-0.5">
                {artLabel} {formatEuro(betragDecimal)} via {zahlungsart}
              </p>
            </div>
          )}

          {kassenstandUeberschritten && (
            <div className="flex items-start gap-2 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 text-xs text-red-800 dark:text-red-300">
              <span className="mt-0.5 shrink-0">⛔</span>
              <span>
                <strong>Kassenstand nicht ausreichend.</strong> Aktueller Kassenstand:{' '}
                {formatEuro(kassenstand)} – Ausgabe: {formatEuro(betragDecimal)}
              </span>
            </div>
          )}

          {fehler && (
            <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
              {fehler}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              size="lg"
              className="flex-1"
            >
              Abbrechen
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || kassenstandUeberschritten}
              size="lg"
              className="flex-1"
            >
              {mutation.isPending ? 'Wird gebucht…' : 'Bestätigen'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Rechnungs-Detail
// ---------------------------------------------------------------------------

// Importierte/extern erstellte Ausgangsrechnung: im Altsystem bereits verschickte Mahnstufe
// festhalten, damit die Zählung dort weitergeht (Migration 196). Nur bis zur ersten Mahnung in
// RechnungsFee änderbar.
function AltsystemMahnstufe({ rechnung }: { rechnung: Rechnung }) {
  const qc = useQueryClient()
  const { data: einst } = useQuery({
    queryKey: ['mahnwesen-einstellungen'],
    queryFn: getMahnwesenEinstellungen,
    staleTime: 1000 * 60 * 5,
  })
  const { data: mahnungen = [] } = useQuery({
    queryKey: ['rechnung-mahnungen', rechnung.id],
    queryFn: () => getRechnungMahnungen(rechnung.id),
    enabled: !!einst?.aktiv,
  })
  const [stufe, setStufe] = useState(String(rechnung.altsystem_mahnstufe ?? 0))
  const [datum, setDatum] = useState(rechnung.altsystem_gemahnt_am ?? '')
  const [fehler, setFehler] = useState<string | null>(null)
  const mut = useMutation({
    mutationFn: () => setzeAltsystemMahnstufe(rechnung.id, Number(stufe), Number(stufe) > 0 ? (datum || null) : null),
    onSuccess: () => {
      setFehler(null)
      toast.success('Mahnstufe aus Altsystem gespeichert', { description: dokBezeichnung(rechnung) })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['mahnwesen-kunden'] })
      qc.invalidateQueries({ queryKey: ['mahnwesen-faellig'] })
    },
    onError: (e: Error) => setFehler(e.message),
  })
  if (!einst?.aktiv) return null
  const stufen = [...(einst.mahnstufen ?? [])].sort((a, b) => a.stufe - b.stufe)
  const bezeichnung = (n: number) => stufen.find((s) => s.stufe === n)?.bezeichnung ?? `Stufe ${n}`
  if (mahnungen.length > 0) {
    return rechnung.altsystem_mahnstufe ? (
      <p className="mt-2 text-xs">
        Im Altsystem bereits gemahnt: {bezeichnung(rechnung.altsystem_mahnstufe)}
        {rechnung.altsystem_gemahnt_am && <> am {formatDatum(rechnung.altsystem_gemahnt_am)}</>}
      </p>
    ) : null
  }
  const geaendert = stufe !== String(rechnung.altsystem_mahnstufe ?? 0) || datum !== (rechnung.altsystem_gemahnt_am ?? '')
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <label htmlFor="altsystem-stufe">Im Altsystem bereits gemahnt:</label>
      <SelectFeld
        id="altsystem-stufe"
        value={stufe}
        onChange={(e) => setStufe(e.target.value)}
        className="border border-amber-300 dark:border-amber-700 rounded px-1.5 py-0.5 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
      >
        <option value="0">nein</option>
        {stufen.map((s) => <option key={s.id} value={s.stufe}>{s.bezeichnung}</option>)}
      </SelectFeld>
      {stufe !== '0' && (
        <>
          <span>am</span>
          <DateInput
            value={datum}
            onChange={setDatum}
            className="border border-amber-300 dark:border-amber-700 rounded px-1.5 py-0.5 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
          />
        </>
      )}
      {geaendert && (
        <Button
          type="button"
          onClick={() => mut.mutate()}
          disabled={mut.isPending || (stufe !== '0' && !datum)}
          size="xs"
        >
          Speichern
        </Button>
      )}
      {fehler && <p role="alert" className="w-full text-red-600 dark:text-red-400">{fehler}</p>}
    </div>
  )
}

function RechnungMahnungenSection({ rechnung, navigate }: { rechnung: Rechnung; navigate: ReturnType<typeof useNavigate> }) {
  const { data: einst } = useQuery({
    queryKey: ['mahnwesen-einstellungen'],
    queryFn: getMahnwesenEinstellungen,
    staleTime: 1000 * 60 * 5,
  })
  const { data: mahnungen = [] } = useQuery({
    queryKey: ['rechnung-mahnungen', rechnung.id],
    queryFn: () => getRechnungMahnungen(rechnung.id),
    enabled: !!einst?.aktiv,
  })

  if (!einst?.aktiv) return null
  // Issue #419: eine verrechnete Abschlagsrechnung hat keinen eigenen offenen Anspruch mehr
  // (ihr Zahlungsstand ist in der Schlussrechnung abgebildet) - zeigt sonst trotz fehlender
  // Mahnungen fälschlich einen aktiven "Zum Mahnwesen"-Link.
  const istOffen = (rechnung.zahlungsstatus === 'offen' || rechnung.zahlungsstatus === 'teilweise')
    && !rechnung.verrechnet_in_rechnung_id
  if (mahnungen.length === 0 && !istOffen) return null

  return (
    <div>
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">Mahnstatus</p>
      <div className="space-y-1.5">
        {mahnungen.map((m) => {
          const gebuehrOffen = m.status === 'versendet' && !m.uebertragen_in_mahnung_id
            ? parseFloat(m.mahngebuehr) + parseFloat(m.verzugszinsen) - parseFloat(m.mahngebuehr_bezahlt) - parseFloat(m.verzugszinsen_bezahlt)
            : 0
          return (
            <div key={m.id} className="flex items-center justify-between text-sm rounded-lg px-3 py-2 bg-slate-50 dark:bg-slate-900">
              <div>
                <span className="font-mono text-xs text-slate-400 dark:text-slate-500 mr-2">{m.mahnnummer ?? '–'}</span>
                <span className="text-slate-600 dark:text-slate-300">{m.bezeichnung ?? ''}</span>
                <span className="ml-1.5 text-xs text-slate-400 dark:text-slate-500">{formatDatum(m.erstellt_am)}</span>
                {gebuehrOffen > 0.004 && (
                  <span className="ml-1.5 text-xs text-amber-600 dark:text-amber-400">
                    · {formatEuro(gebuehrOffen)} Gebühr/Zinsen offen
                  </span>
                )}
              </div>
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 shrink-0">
                {m.status === 'entwurf' ? 'Entwurf' : m.status === 'versendet' ? 'Versendet' : m.status}
              </span>
            </div>
          )
        })}
        <Button
          type="button"
          onClick={() => navigate('/mahnwesen')}
          variant="link"
          size="sm"
          className="w-full justify-start"
        >
          → Zum Mahnwesen{mahnungen.length === 0 ? ' (Mahnung erstellen)' : ''}
        </Button>
      </div>
    </div>
  )
}

function RechnungDetail({
  rechnung,
  onClose,
  onEdit,
  onDelete,
  onGutschriftCreated,
  onErsatzrechnungCreated,
  onRechnungAusLs,
  onSelectId,
  onLieferscheinAusRechnung,
  onFinalisiert,
  onZahlungErfasst,
}: {
  rechnung: Rechnung
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onGutschriftCreated?: (gs: Rechnung) => void
  onErsatzrechnungCreated?: (er: Rechnung) => void
  onRechnungAusLs?: (id: number) => void
  onSelectId?: (id: number, isLieferschein?: boolean, filterRechnungId?: number) => void
  onLieferscheinAusRechnung?: (id: number) => void
  onFinalisiert?: (r: Rechnung) => void
  onZahlungErfasst?: (r: Rechnung) => void
}) {
  const navigate = useNavigate()
  const [zahlungsDialog, setZahlungsDialog] = useState(false)
  const [zeigStornoEingabe, setZeigStornoEingabe] = useState(false)
  const [stornoGrund, setStornoGrund] = useState<string | null>(null)
  const [stornoSonstiges, setStornoSonstiges] = useState('')
  const [zeigForderungsausfall, setZeigForderungsausfall] = useState(false)
  const [zeigMailEingabe, setZeigMailEingabe] = useState(false)
  const [mailAdresse, setMailAdresse] = useState('')
  const [zeigMailDialog, setZeigMailDialog] = useState(false)
  const [zeigSmtpHinweis, setZeigSmtpHinweis] = useState(false)
  const [zeigThunderbirdHinweis, setZeigThunderbirdHinweis] = useState(false)
  const [thunderbirdFehlerDetails, setThunderbirdFehlerDetails] = useState<{ programm: string; fehler: string }[]>([])
  const [thunderbirdLaeuft, setThunderbirdLaeuft] = useState(false)
  const [pdfLaeuft, setPdfLaeuft] = useState(false)
  const [pdfHinweis, setPdfHinweis] = useState(false)
  const [belegFehler, setBelegFehler] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const [korrigiereZahlungId, setKorrigiereZahlungId] = useState<number | null>(null)
  const [korrigiereDatum, setKorrigiereDatum] = useState('')
  const [korrigiereBetrag, setKorrigiereBetrag] = useState('')
  const [korrigiereZahlungsart, setKorrigiereZahlungsart] = useState('')  // Issue #576
  const [aufgeklappteGruppen, setAufgeklappteGruppen] = useState<Set<number>>(new Set())
  const qc = useQueryClient()

  const belegUploadMutation = useMutation({
    mutationFn: (datei: File) => uploadBeleg(rechnung.id, datei),
    onSuccess: (_r, datei) => {
      setBelegFehler(null)
      toast.success('Beleg angehängt', { description: datei.name })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
    },
    onError: (e: Error) => setBelegFehler(e.message),
  })

  // Issue #575: wie beleg_festgeschrieben() im Backend
  const belegFestgeschrieben = !!rechnung.beleg && !rechnung.ist_entwurf
    && !['Angebot', 'Auftrag', 'Proforma'].includes(rechnung.dokument_typ ?? '')

  const belegDeleteMutation = useMutation({
    mutationFn: () => deleteBeleg(rechnung.id),
    onSuccess: () => {
      toast.success('Beleg entfernt')
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
    },
    onError: (e: Error) => setBelegFehler(e.message),
  })

  const [zugferdAnhangFehler, setZugferdAnhangFehler] = useState<string | null>(null)

  const korrigiereZahlungMutation = useMutation({
    mutationFn: () => korrigiereZahlung(
      rechnung.id, korrigiereZahlungId!, korrigiereDatum, korrigiereBetrag || undefined,
      (korrigiereZahlungsart || undefined) as 'Bar' | 'Karte' | 'Bank' | 'PayPal' | 'Privat' | undefined,
    ),
    onSuccess: (r) => {
      toast.success(parseFloat(korrigiereBetrag.replace(',', '.')) === 0 ? 'Zahlung zurückgenommen' : 'Zahlung korrigiert', {
        description: dokBezeichnung(r),
      })
      setKorrigiereZahlungId(null)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      onZahlungErfasst?.(r)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  async function _openBeleg() {
    const url = await getBelegUrl(rechnung.id)
    await openUrl(url)
  }
  async function _openBelegPdfa() {
    const url = await getBelegPdfaUrl(rechnung.id)
    await openUrl(url)
  }
  // Issue #598: E-Rechnung lesbar anzeigen (eigene Rechnung bzw. XML-Beleg)
  async function _openEInvoiceAnsicht(pfad: string) {
    await openUrl(await getEInvoiceAnsichtUrl(pfad))
  }
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 10 })
  // Kategorien für den Kategorie-Tooltip an den Positionen - bewusst alle (nicht nur aktive),
  // damit auch deaktivierte Kategorien alter Rechnungen noch ihren Namen zeigen
  const { data: kategorien } = useQuery({ queryKey: ['kategorien'], queryFn: () => getKategorien() })

  // Datenübernahme: „extern erstellt" nachträglich umschalten - nur solange RechnungsFee noch nichts
  // gedruckt/versendet hat (Backend prüft zusätzlich das gespeicherte Original-PDF)
  const externUmschaltbar = rechnung.typ === 'ausgang'
    && (rechnung.dokument_typ ?? 'Rechnung') === 'Rechnung'
    && !!unternehmen?.datenmigration_aktiv
    && (!rechnung.import_quelle || rechnung.import_quelle === 'extern')
    && !rechnung.storniert && !rechnung.ausgegeben && !rechnung.ausgegeben_am
  const [externFehler, setExternFehler] = useState<string | null>(null)
  const externMutation = useMutation({
    mutationFn: (wert: boolean) => setzeRechnungExternErstellt(rechnung.id, wert),
    onSuccess: (_r, wert) => {
      setExternFehler(null)
      toast.success(wert ? 'Als extern erstellt markiert' : 'Markierung „extern erstellt“ entfernt', { description: dokBezeichnung(rechnung) })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
    },
    onError: (e: Error) => setExternFehler(e.message),
  })

  const zeigZugferdAnhaenge = rechnung.typ === 'ausgang' && rechnung.ist_entwurf && !!unternehmen?.zugferd_anhaenge_aktiv
  const { data: zugferdAnhaenge = [] } = useQuery({
    queryKey: ['zugferd-anhaenge', rechnung.id],
    queryFn: () => getZugferdAnhaenge(rechnung.id),
    enabled: zeigZugferdAnhaenge,
  })
  const zugferdAnhangUploadMutation = useMutation({
    mutationFn: (datei: File) => uploadZugferdAnhang(rechnung.id, datei, datei.name),
    onSuccess: (_r, datei) => {
      setZugferdAnhangFehler(null)
      toast.success('Anhang hinzugefügt', { description: datei.name })
      qc.invalidateQueries({ queryKey: ['zugferd-anhaenge', rechnung.id] })
    },
    onError: (e: Error) => setZugferdAnhangFehler(e.message),
  })
  const zugferdAnhangDeleteMutation = useMutation({
    mutationFn: (anhangId: number) => deleteZugferdAnhang(rechnung.id, anhangId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['zugferd-anhaenge', rechnung.id] }),
    onError: (e: Error) => setZugferdAnhangFehler(e.message),
  })

  const restbetrag = parseFloat(rechnung.brutto_gesamt) - parseFloat(rechnung.bezahlt_betrag)
  const fortschritt = Math.abs(parseFloat(rechnung.brutto_gesamt)) > 0.004
    ? Math.min((Math.abs(parseFloat(rechnung.bezahlt_betrag)) / Math.abs(parseFloat(rechnung.brutto_gesamt))) * 100, 100)
    : 0

  // Rechnung kann bereits beglichen sein, aber aus einer Mahnung noch Gebühr/Zinsen offen haben -
  // dieselbe React-Query-Cache-Instanz wie RechnungMahnungenSection (gleicher Key), kein Extra-Request.
  const { data: rechnungMahnungenFuerZahlung = [] } = useQuery({
    queryKey: ['rechnung-mahnungen', rechnung.id],
    queryFn: () => getRechnungMahnungen(rechnung.id),
    enabled: rechnung.typ === 'ausgang',
  })
  const offeneMahngebuehr = rechnungMahnungenFuerZahlung
    .filter((m) => m.status === 'versendet' && !m.uebertragen_in_mahnung_id)
    .reduce((sum, m) =>
      sum + parseFloat(m.mahngebuehr) + parseFloat(m.verzugszinsen)
          - parseFloat(m.mahngebuehr_bezahlt) - parseFloat(m.verzugszinsen_bezahlt),
      0)

  const hatZahlungsoption = (Math.abs(restbetrag) > 0.004 || offeneMahngebuehr > 0.004)
    && !rechnung.storniert && !rechnung.ist_entwurf
    && rechnung.zahlungsstatus !== 'uneinbringlich'
    && rechnung.dokument_typ !== 'Lieferschein'
    // Issue #419: eine bereits in einer Schlussrechnung verrechnete Abschlagsrechnung nicht
    // mehr separat kassierbar - eine weitere Zahlung würde im Abzug der Schlussrechnung nicht
    // mehr berücksichtigt (vom Backend ebenfalls mit 409 abgelehnt).
    && !rechnung.verrechnet_in_rechnung_id

  const zahlungLabel = (rechnung.dokument_typ === 'Gutschrift' ? 'Rückerstattung buchen'
    : Math.abs(restbetrag) <= 0.004 ? 'Mahngebühr/Zinsen nachbuchen'
    : rechnung.typ === 'ausgang' ? 'Zahlung kassieren' : 'Zahlung buchen')
    + (rechnung.zahlungsstatus === 'teilweise' ? ` (Rest ${formatEuro(Math.abs(restbetrag))})` : '')
    + (Math.abs(restbetrag) <= 0.004 && offeneMahngebuehr > 0.004 ? ` (${formatEuro(offeneMahngebuehr)} offen)` : '')
  const [zahlungSliderKey, setZahlungSliderKey] = useState(0)
  const zahlungAusgangRef = useRef<{ resolve: () => void; reject: (e: Error) => void } | null>(null)

  // Ausgangsdokument, das RechnungsFee noch nicht als gedruckt/versendet kennt
  const kannAlsVersendetMarkieren = rechnung.typ === 'ausgang' && !rechnung.ist_entwurf
    && !rechnung.storniert && !rechnung.letzter_versand
  const versendetMutation = useMutation({
    mutationFn: () => meldeVerlauf(rechnung.id, { art: 'ausgegeben', kanal: 'unbekannt' }),
    onSuccess: () => {
      toast.success(`${dokBezeichnung(rechnung)} als versendet markiert`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
    },
    onError: (e: Error) => toast.error('Konnte nicht als versendet markiert werden', { description: e.message }),
  })

  const { data: kundenguthaben } = useQuery({
    queryKey: ['kundenguthaben', rechnung.kunde_id],
    queryFn: () => getKundenguthaben(rechnung.kunde_id!),
    enabled: rechnung.typ === 'ausgang' && !!rechnung.kunde_id && hatZahlungsoption,
    staleTime: 1000 * 60,
  })
  const { data: lieferantenguthaben } = useQuery({
    queryKey: ['lieferantenguthaben', rechnung.lieferant_id],
    queryFn: () => getLieferantenguthaben(rechnung.lieferant_id!),
    enabled: rechnung.typ === 'eingang' && !!rechnung.lieferant_id && hatZahlungsoption,
    staleTime: 1000 * 60,
  })
  const verrechneMut = useMutation({
    mutationFn: (forderungId: number) => forderungVerrechnen(forderungId, rechnung.id),
    onSuccess: () => {
      toast.success(`${rechnung.typ === 'ausgang' ? 'Kundenguthaben' : 'Lieferantenguthaben'} verrechnet`, { description: dokBezeichnung(rechnung) })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['kundenguthaben', rechnung.kunde_id] })
      qc.invalidateQueries({ queryKey: ['lieferantenguthaben', rechnung.lieferant_id] })
      qc.invalidateQueries({ queryKey: ['forderungen'] })
    },
    onError: (e: Error) => toast.error('Guthaben konnte nicht verrechnet werden', { description: e.message }),
  })

  // Gutschrift mit offener Rechnung desselben Partners verrechnen (Issue #366)
  const istGutschriftMitZahlungsoption = rechnung.dokument_typ === 'Gutschrift' && hatZahlungsoption
  const { data: offeneZielRechnungen } = useQuery({
    queryKey: ['offene-zielrechnungen-fuer-gutschrift', rechnung.typ, rechnung.kunde_id, rechnung.lieferant_id],
    queryFn: () => getRechnungen({
      typ: rechnung.typ,
      dokument_typ: 'Rechnung',
      zahlungsstatus: ['offen', 'teilweise'],
      ...(rechnung.typ === 'ausgang' ? { kunde_id: rechnung.kunde_id! } : { lieferant_id: rechnung.lieferant_id! }),
    }),
    enabled: istGutschriftMitZahlungsoption
      && !!(rechnung.typ === 'ausgang' ? rechnung.kunde_id : rechnung.lieferant_id),
    staleTime: 1000 * 60,
  })
  const gutschriftVerrechnenMut = useMutation({
    mutationFn: (zielRechnungId: number) => gutschriftVerrechnen(rechnung.id, zielRechnungId),
    onSuccess: (res) => {
      toast.success(`Gutschrift mit ${dokBezeichnung(res.rechnung)} verrechnet`, { description: formatEuro(res.betrag) })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['offene-zielrechnungen-fuer-gutschrift'] })
    },
    onError: (e: Error) => toast.error('Gutschrift konnte nicht verrechnet werden', { description: e.message }),
  })

  const partnerEmail = rechnung.typ === 'ausgang'
    ? rechnung.kunde_email
    : rechnung.lieferant_email

  const STORNO_GRUENDE = ['Doppelt ausgestellt', 'Falsche Adresse', 'Kundenwiderspruch', 'Sonstiges…']

  const stornoMutation = useMutation({
    mutationFn: (grund: string) => stornoRechnung(rechnung.id, grund),
    onSuccess: (r) => {
      toast.success(`${dokBezeichnung(rechnung)} storniert`, {
        description: r.storno_rechnungsnummer ? `Stornorechnung ${r.storno_rechnungsnummer}` : undefined,
      })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['vorlage-rechnungen'] })
      setZeigStornoEingabe(false)
      setStornoGrund(null)
      setStornoSonstiges('')
    },
  })

  function handleStornoSubmit() {
    const grund = stornoGrund === 'Sonstiges…' ? stornoSonstiges.trim() : stornoGrund
    if (!grund) return
    stornoMutation.mutate(grund)
  }

  const [frageDatum, datumDialog] = useRechnungsdatumFrage()
  const finalisiereMutation = useMutation({
    mutationFn: (datumHeute: boolean) => finalisiereRechnung(rechnung.id, datumHeute),
    onSuccess: (updated) => {
      toast.success(`${dokBezeichnung(updated)} finalisiert`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      qc.invalidateQueries({ queryKey: ['vorlage-rechnungen'] })
      onFinalisiert?.(updated)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  // Slider „Zum Finalisieren schieben“: Abbruch einer Rückfrage = Fehler, damit der Slider zurückspringt
  const [finalisierSliderKey, setFinalisierSliderKey] = useState(0)
  async function finalisieren() {
    try {
      const kategorieFehlt = rechnung.typ === 'eingang' && !rechnung.kategorie_id &&
        !rechnung.positionen.every((p) => p.kategorie_id != null)
      if (kategorieFehlt && !window.confirm(
        'Für mindestens eine Position ist keine Kategorie gesetzt. Die Vorsteuer wird bereits mit dem Rechnungsdatum geltend gemacht und braucht dafür eine Kategorie – ohne sie taucht diese Rechnung nicht in der UStVA auf, und eine finalisierte Rechnung lässt sich nachträglich nicht mehr ändern.\n\nTrotzdem jetzt finalisieren?'
      )) throw new Error('abgebrochen')
      // §14 Abs. 4 UStG: Steuernummer ODER USt-IdNr. ist Pflichtangabe auf einer
      // Ausgangsrechnung. Bewusst kein Pflichtfeld im Setup (Issue #376 – kann bei
      // Neugründung Wochen dauern), aber ein Hinweis genau hier, wo es konkret wird.
      const steuerIdFehlt = rechnung.typ === 'ausgang' &&
        !unternehmen?.steuernummer?.trim() && !unternehmen?.ust_idnr?.trim()
      if (steuerIdFehlt && !window.confirm(
        'Weder Steuernummer noch USt-IdNr. sind in den Unternehmensdaten hinterlegt. Beides zusammen ist eine Pflichtangabe auf Rechnungen (§14 Abs. 4 UStG) – ohne sie ist die Rechnung formal unvollständig und dem Kunden droht im Zweifel der Vorsteuerabzug verwehrt zu werden, bis eine berichtigte Fassung vorliegt.\n\nTrotzdem jetzt finalisieren?'
      )) throw new Error('abgebrochen')
      const datumHeute = rechnung.typ === 'ausgang' && !rechnung.import_quelle &&
        rechnung.dokument_typ !== 'Lieferschein'
        ? await frageDatum(rechnung.datum, rechnung.leistung_bis)
        : false
      if (datumHeute === null) throw new Error('abgebrochen')
      await finalisiereMutation.mutateAsync(datumHeute)
    } catch (e) {
      // Slider nach der Fehleranzeige zurücksetzen, damit erneut geschoben werden kann
      setTimeout(() => setFinalisierSliderKey((k) => k + 1), 1600)
      throw e
    }
  }

  const gutschriftMutation = useMutation({
    mutationFn: () => createGutschrift(rechnung.id),
    onSuccess: (gs) => {
      toast.success(`Gutschrift-Entwurf zu ${dokBezeichnung(rechnung)} erstellt`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      onGutschriftCreated?.(gs)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const ersatzrechnungMutation = useMutation({
    mutationFn: () => ersatzrechnungErstellen(rechnung.id),
    onSuccess: (er) => {
      toast.success(`Ersatzrechnung zu ${dokBezeichnung(rechnung)} erstellt`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      onErsatzrechnungCreated?.(er)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  // Issue #560: neue Rechnung nach dem Muster dieser – öffnet den Entwurf direkt zum Bearbeiten
  const duplizierenMutation = useMutation({
    mutationFn: (mitPositionen: boolean) => rechnungDuplizieren(rechnung.id, mitPositionen),
    onSuccess: (neu, mitPositionen) => {
      toast.success(`${dokBezeichnung(rechnung)} dupliziert`, {
        description: mitPositionen ? 'Neuer Entwurf mit Positionen' : 'Neuer Entwurf ohne Positionen',
      })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      onErsatzrechnungCreated?.(neu)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const forderungsausfallMutation = useMutation({
    mutationFn: () => forderungsausbuchenRechnung(rechnung.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['vorlage-rechnungen'] })
      toast.success(`${dokBezeichnung(rechnung)} als Forderungsausfall ausgebucht`)
      setZeigForderungsausfall(false)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  /** Öffnet eine PDF-URL direkt (kein Blob-Umweg) - ein separates natives Tauri-Fenster
   *  lädt echte URLs eigenständig, kann aber eine im Hauptfenster erzeugte blob:-URL nicht
   *  auflösen (Issue #371, zeigte insb. unter WebKitGTK/Linux eine weiße Seite). */
  function _zeigePdf(url: string, titel: string) {
    if (isTauri()) {
      openInPdfWindow(url, titel)
    } else {
      window.open(url, '_blank')
    }
  }

  async function handleDrucken() {
    const base = await getApiBase()
    const url = dokumentPdfUrl(base, rechnung)
    if (!rechnung.ist_entwurf) void meldeVerlauf(rechnung.id, { art: 'gedruckt', kanal: 'druck', kopie: rechnung.ausgegeben })
    // Archivierung passiert serverseitig beim Laden der URL, unabhängig vom Aufrufer -
    // kurze Verzögerung damit die Liste den neuen "ausgegeben"-Status zuverlässig zeigt.
    setTimeout(() => qc.invalidateQueries({ queryKey: ['rechnungen'] }), 1500)
    if (isTauri()) {
      openInPdfWindow(url, 'Rechnung drucken')
    } else {
      const win = window.open(url, '_blank')
      if (win) win.addEventListener('load', () => win.print())
    }
  }

  async function handlePdfOeffnen() {
    const base = await getApiBase()
    if (!rechnung.ist_entwurf) void meldeVerlauf(rechnung.id, { art: 'pdf', kanal: 'druck', kopie: rechnung.ausgegeben })
    setTimeout(() => qc.invalidateQueries({ queryKey: ['rechnungen'] }), 1500)
    _zeigePdf(dokumentPdfUrl(base, rechnung), 'Rechnung')
  }

  /** stornorechnung=true: die Stornorechnung statt des Originals ansehen (Issue #595) */
  async function handleAnsehen(stornorechnung = false) {
    const base = await getApiBase()
    if (isTauri()) {
      openInPdfWindow(
        `${base}/rechnungen/${rechnung.id}/pdf-ansehen${stornorechnung ? '?stornorechnung=true' : ''}`,
        (stornorechnung ? rechnung.storno_rechnungsnummer : null) ?? rechnung.rechnungsnummer ?? 'Dokument',
      )
    } else {
      window.open(dokumentPdfUrl(base, rechnung, `?nur_ansehen=true${stornorechnung ? '&stornorechnung=true' : ''}`), '_blank')
    }
  }

  /** Betreff/Text aus der hinterlegten Vorlage bzw. Fallback berechnen - von mailto- und
   *  Thunderbird-Versand gleichermaßen genutzt. */
  function berechneBetreffUndText(): { subjectText: string; bodyText: string } {
    const datumDe = rechnung.datum.split('-').reverse().join('.')
    const faelligDe = rechnung.faellig_am ? rechnung.faellig_am.split('-').reverse().join('.') : '—'
    const kundeName = rechnung.kunde_name ?? rechnung.lieferant_name ?? rechnung.partner_freitext ?? ''
    const firmenname = unternehmen?.firmenname ?? 'RechnungsFee'

    function ersetze(vorlage: string): string {
      return vorlage
        .replace(/\{rechnungsnummer\}/g, rechnung.rechnungsnummer ?? '—')
        .replace(/\{datum\}/g, datumDe)
        .replace(/\{betrag\}/g, formatEuro(rechnung.brutto_gesamt))
        .replace(/\{faellig_am\}/g, faelligDe)
        .replace(/\{kunde\}/g, kundeName)
        .replace(/\{firmenname\}/g, firmenname)
    }

    // Issue #570: Lieferschein hat keinen Betrag und keine eigenen Mailvorlagen - nicht die
    // Rechnungsvorlage verwenden
    const istLieferschein = rechnung.dokument_typ === 'Lieferschein'
    const betreffVorlage = istLieferschein
      ? 'Lieferschein {rechnungsnummer}'
      : unternehmen?.mail_betreff_vorlage ?? 'Rechnung {rechnungsnummer}'
    const subjectText = ersetze(betreffVorlage)

    const standardText = istLieferschein
      ? `Anbei der Lieferschein vom ${datumDe}.\n\nLieferschein-Nr.: ${rechnung.rechnungsnummer ?? '—'}\n\nBitte die beigefügte PDF-Datei als Anhang einfügen.`
      : `Anbei die Rechnung vom ${datumDe}.\n\nRechnungsnr.: ${rechnung.rechnungsnummer ?? '—'}\nBetrag: ${formatEuro(rechnung.brutto_gesamt)}\n\nBitte die beigefügte PDF-Datei als Anhang einfügen.`
    const textVorlage = istLieferschein ? standardText : unternehmen?.mail_text_vorlage ?? standardText
    let bodyText = ersetze(textVorlage)
    if (unternehmen?.mail_signatur) {
      bodyText += `\n\n${unternehmen.mail_signatur}`
    }
    return { subjectText, bodyText }
  }

  async function handleMail() {
    const istXRechnung = rechnung.typ === 'ausgang' && !!rechnung.kunde_oeffentlich && !rechnung.ist_entwurf
      && !rechnung.storniert && (rechnung.dokument_typ === 'Rechnung' || rechnung.dokument_typ === 'Abschlagsrechnung')
    if (unternehmen?.thunderbird_aktiv) {
      const email = partnerEmail || mailAdresse.trim()
      if (!email) { setZeigMailEingabe(true); return }

      setThunderbirdLaeuft(true)
      setZeigThunderbirdHinweis(false)
      try {
        const base = await getApiBase()
        const { subjectText, bodyText } = berechneBetreffUndText()
        // Issue #530: an öffentliche Auftraggeber zuerst die XRechnung-XML (das Original)
        const xmlAnhang = istXRechnung
          ? [{ url: await getXRechnungUrl(rechnung.id), dateiname: `XRechnung_${(rechnung.rechnungsnummer ?? String(rechnung.id)).replace(/[/ ]/g, '_')}.xml` }]
          : []
        await sendeUeberThunderbird({
          an: email,
          betreff: subjectText,
          text: bodyText,
          anhaenge: [...xmlAnhang, {
            url: `${base}/rechnungen/${rechnung.id}/pdf?download=1`,
            dateiname: `${rechnung.dokument_typ === 'Lieferschein' ? 'Lieferschein' : 'Rechnung'}_${rechnung.rechnungsnummer ?? rechnung.id}.pdf`,
          }, ...(await paketAnhaenge(rechnung.dokumentenpaket_id))],
        })
        await meldeVerlauf(rechnung.id, {
          art: 'mail_uebergeben', kanal: 'thunderbird', kopie: rechnung.ausgegeben,
          empfaenger: email, betreff: subjectText,
        })
        toast.success(`${dokBezeichnung(rechnung)} an Thunderbird übergeben`, { description: `An ${email}` })
        qc.invalidateQueries({ queryKey: ['rechnungen'] })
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
    const email = partnerEmail || mailAdresse.trim()
    if (!email) { setZeigMailEingabe(true); return }

    setPdfLaeuft(true)
    setPdfHinweis(false)
    try {
      if (istXRechnung) await speichereXRechnung(rechnung.id, rechnung.rechnungsnummer)
      await downloadPdfForMail(rechnung.id)
      setPdfHinweis(true)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Dateien konnten nicht erzeugt werden')
      return
    } finally {
      setPdfLaeuft(false)
    }

    const { subjectText, bodyText } = berechneBetreffUndText()
    const subject = encodeURIComponent(subjectText)
    const body    = encodeURIComponent(bodyText)
    const mailtoUrl = `mailto:${email}?subject=${subject}&body=${body}`
    if (isTauri()) {
      await openUrl(mailtoUrl)
    } else {
      window.location.href = mailtoUrl
    }
    await meldeVerlauf(rechnung.id, {
      art: 'mail_uebergeben', kanal: 'mailprogramm', kopie: rechnung.ausgegeben,
      empfaenger: email, betreff: subjectText,
    })
    toast.success(`${dokBezeichnung(rechnung)} an Mailprogramm übergeben`, { description: `An ${email}` })
    qc.invalidateQueries({ queryKey: ['rechnungen'] })
    setZeigMailEingabe(false)
    setMailAdresse('')
    setZeigSmtpHinweis(true)
    if (!rechnung.dokumentenpaket_id) setTimeout(() => setZeigSmtpHinweis(false), 6000)
  }

  return (
    <div className="h-full overflow-auto flex flex-col">
      {datumDialog}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div>
          <p className="text-lg font-medium tracking-tight text-foreground">{rechnung.rechnungsnummer ?? (rechnung.ist_entwurf ? 'Entwurf – Nummer beim Finalisieren' : '(keine Nummer)')}</p>
          <p className="text-xs text-muted-foreground">{rechnung.typ === 'ausgang' ? 'Ausgangsrechnung' : 'Eingangsrechnung'}</p>
        </div>
        <Button onClick={onClose} variant="ghost-muted" size="icon-sm" aria-label="Schließen" className="text-xl">×</Button>
      </div>

      <div className="p-5 space-y-5 flex-1">
        {rechnung.import_quelle && (
          <div role="note" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            {rechnung.import_quelle === 'extern'
              ? 'Extern erstellt – das Original liegt außerhalb von RechnungsFee.'
              : 'Importiert – Original im Altsystem.'}{' '}
            Diese Rechnung bleibt als offener Posten sichtbar und kann gemahnt werden, aber nicht neu als PDF erzeugt oder versendet werden. Original und ggf. Berichtigung kannst du unten als Beleg anhängen – eine Mahnung schickt dann das Original als Rechnungsanhang mit.
            {rechnung.typ === 'ausgang' && <AltsystemMahnstufe rechnung={rechnung} />}
          </div>
        )}

        {externUmschaltbar && (
          <div className="text-xs">
            <Button
              type="button"
              disabled={externMutation.isPending}
              onClick={() => {
                const setzen = !rechnung.import_quelle
                const frage = setzen
                  ? 'Diese Rechnung als extern erstellt kennzeichnen? RechnungsFee erzeugt dafür dann kein eigenes PDF mehr und versendet sie nicht – maßgeblich ist dein Original. Mahnen bleibt möglich.'
                  : 'Kennzeichnung „extern erstellt" entfernen? Danach kann RechnungsFee wieder ein eigenes PDF erzeugen und versenden.'
                if (window.confirm(frage)) externMutation.mutate(setzen)
              }}
              variant="link" size="xs" className="h-auto p-0"
            >
              {rechnung.import_quelle ? 'Kennzeichnung „extern erstellt" entfernen' : 'Als extern erstellte Rechnung kennzeichnen (Altbestand)'}
            </Button>
            {externFehler && <p role="alert" className="mt-1 text-red-600 dark:text-red-400">{externFehler}</p>}
          </div>
        )}

        {/* Aktionsleiste: Hauptaktionen als Buttons, seltenere im Drei-Punkte-Menü */}
        {(() => {
          const icon = (i: IconSvgElement) => <HugeiconsIcon icon={i} size={16} />
          const nurEingang = rechnung.typ === 'eingang' && !rechnung.import_quelle
          const vorschauModus = rechnung.ist_entwurf || (rechnung.dokument_typ === 'Gutschrift' && rechnung.zahlungsstatus !== 'bezahlt')
          const normal = !nurEingang && !rechnung.import_quelle && !vorschauModus
          const mailMoeglich = normal
          const duplizierenMoeglich = rechnung.typ === 'ausgang' && rechnung.dokument_typ === 'Rechnung' && !zeigStornoEingabe && !zeigForderungsausfall
          const uneinbringlichMoeglich = !rechnung.ist_entwurf && !rechnung.storniert && !zeigStornoEingabe && !zeigForderungsausfall
            && rechnung.dokument_typ !== 'Lieferschein' && rechnung.typ === 'ausgang'
            && (rechnung.zahlungsstatus === 'offen' || rechnung.zahlungsstatus === 'teilweise')
          const mailLaeuft = pdfLaeuft || thunderbirdLaeuft
          const mailText = pdfLaeuft ? 'PDF wird erstellt…' : thunderbirdLaeuft ? 'Thunderbird wird geöffnet…'
            : `${rechnung.storniert ? 'Stornorechnung senden' : rechnung.ausgegeben ? 'Kopie senden' : 'Mail senden'}${!partnerEmail ? ' …' : ''}`

          return (
            <div className="flex flex-wrap items-center gap-2">
              {nurEingang ? (
                // Issue #591: Eingangsrechnung = Dokument des Lieferanten - kein eigenes Rechnungs-PDF,
                // kein Druck als „Original“, kein Versand. Mit Beleg das Original, sonst ein Erfassungsblatt.
                rechnung.beleg ? (
                  <Button onClick={_openBeleg} variant="outline">{icon(File01Icon)} Original öffnen</Button>
                ) : (
                  <Button
                    onClick={async () => {
                      const url = dokumentPdfUrl(await getApiBase(), rechnung)
                      if (isTauri()) openInPdfWindow(url, 'Erfassungsblatt')
                      else window.open(url, '_blank')
                    }}
                    title="Internes Blatt mit den erfassten Daten – das Original des Lieferanten ist noch nicht als Beleg angehängt"
                    variant="outline"
                  >
                    {icon(File01Icon)} Erfassungsblatt
                  </Button>
                )
              ) : rechnung.import_quelle ? (
                <span className="text-xs text-amber-700 dark:text-amber-300">
                  PDF- und Mailversand gesperrt – {rechnung.import_quelle === 'extern' ? 'Original extern erstellt' : 'Original im Altsystem'}
                </span>
              ) : vorschauModus ? (
                <Button onClick={handlePdfOeffnen} variant="outline">{icon(ViewIcon)} Vorschau</Button>
              ) : (
                <>
                  <Button onClick={() => handleAnsehen()} variant="outline">
                    {icon(ViewIcon)} {rechnung.storniert && rechnung.dokument_typ === 'Rechnung' ? 'Original ansehen' : 'Ansehen'}
                  </Button>
                  {rechnung.storniert && rechnung.dokument_typ === 'Rechnung' && (
                    <Button onClick={() => handleAnsehen(true)} variant="outline">{icon(ViewIcon)} Stornorechnung ansehen</Button>
                  )}
                  <Button onClick={handleDrucken} variant="outline">
                    {icon(PrinterIcon)} {rechnung.storniert ? 'Stornorechnung drucken' : rechnung.ausgegeben ? 'Kopie drucken' : 'Drucken'}
                  </Button>
                  {!rechnung.storniert && rechnung.ausgegeben && (
                    <InfoTooltip text="Das Original wurde gespeichert. Alle weiteren Ausdrucke sind Kopien des Originals – mit gleichem Inhalt und KOPIE-Wasserzeichen." side="bottom" align="right" />
                  )}
                </>
              )}
              {rechnung.dokument_typ === 'Lieferschein' && !rechnung.lieferschein_zu_rechnung_id && onRechnungAusLs && (
                <Button onClick={() => onRechnungAusLs(rechnung.id)} variant="outline">{icon(Invoice01Icon)} Rechnung erstellen</Button>
              )}
              {rechnung.dokument_typ === 'Lieferschein' && rechnung.lieferschein_zu_rechnung_id && (
                <Button onClick={() => onSelectId?.(rechnung.lieferschein_zu_rechnung_id!)} variant="outline" className="font-mono">
                  {icon(ArrowRight01Icon)} {rechnung.lieferschein_zu_rechnung_nr ?? `Rechnung #${rechnung.lieferschein_zu_rechnung_id}`}
                  {rechnung.lieferschein_rechnung_ist_entwurf && <span className="font-sans text-xs opacity-70">(Entwurf)</span>}
                </Button>
              )}
              {!rechnung.ist_entwurf && !rechnung.storniert && rechnung.typ === 'ausgang' && rechnung.dokument_typ !== 'Gutschrift' && rechnung.dokument_typ !== 'Lieferschein' && !zeigStornoEingabe && onLieferscheinAusRechnung && (
                rechnung.hat_lieferschein ? (
                  <Button onClick={() => onSelectId?.(rechnung.id, true, rechnung.id)} variant="outline">
                    {icon(DeliveryTruck01Icon)} {rechnung.lieferschein_anzahl === 1 && rechnung.linked_lieferschein_nr
                      ? rechnung.linked_lieferschein_nr
                      : `${rechnung.lieferschein_anzahl} Lieferschein${rechnung.lieferschein_anzahl !== 1 ? 'e' : ''}`}
                  </Button>
                ) : (
                  <Button onClick={() => onLieferscheinAusRechnung(rechnung.id)} variant="outline">{icon(DeliveryTruck01Icon)} Lieferschein erstellen</Button>
                )
              )}
              {!rechnung.ist_entwurf && !rechnung.storniert && rechnung.dokument_typ !== 'Gutschrift' && rechnung.dokument_typ !== 'Lieferschein' && !zeigStornoEingabe && (
                <Button onClick={() => gutschriftMutation.mutate()} loading={gutschriftMutation.isPending} variant="outline">
                  {icon(ArrowTurnBackwardIcon)} Gutschrift
                </Button>
              )}
              {!rechnung.ist_entwurf && !rechnung.storniert && !zeigStornoEingabe && !zeigForderungsausfall
                && rechnung.dokument_typ !== 'Lieferschein' && (
                <Button onClick={() => setZeigStornoEingabe(true)} variant="destructive">{icon(Cancel01Icon)} Stornieren</Button>
              )}
              {rechnung.storniert && rechnung.dokument_typ === 'Rechnung' && !rechnung.ersatzrechnung_id && (
                <Button
                  onClick={() => ersatzrechnungMutation.mutate()}
                  loading={ersatzrechnungMutation.isPending}
                  title={rechnung.typ === 'eingang' ? 'Entwurf mit Lieferant, Positionen und Kategorie aus dieser Rechnung – Rechnungsnummer des Lieferanten, Datum und Beleg trägst du ein' : undefined}
                  variant="outline"
                >
                  {icon(ArrowRight01Icon)} {rechnung.typ === 'eingang' ? 'Korrigierte Rechnung erfassen' : 'Ersatzrechnung erstellen'}
                </Button>
              )}
              {rechnung.ersatzrechnung_id && (
                <Button onClick={() => onSelectId?.(rechnung.ersatzrechnung_id!)} variant="outline" className="font-mono">
                  {icon(ArrowRight01Icon)} {rechnung.ersatzrechnung_nr ?? `RE #${rechnung.ersatzrechnung_id}`}
                </Button>
              )}
              {rechnung.ersatz_fuer_rechnung_id && (
                <Button onClick={() => onSelectId?.(rechnung.ersatz_fuer_rechnung_id!)} variant="outline" className="font-mono">
                  Ersatz für {rechnung.ersatz_fuer_rechnung_nr ?? `RE #${rechnung.ersatz_fuer_rechnung_id}`}
                </Button>
              )}
              {!!rechnung.dokumentenpaket_id && (
                <Button onClick={() => oeffnePaketVorschau(rechnung.dokumentenpaket_id!)} title="Alle Dokumente des Pakets als ein PDF ansehen und drucken" variant="outline">
                  {icon(Attachment01Icon)} Paket ansehen
                </Button>
              )}
              {(mailMoeglich || duplizierenMoeglich || uneinbringlichMoeglich) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" loading={mailLaeuft || duplizierenMutation.isPending} aria-label="Weitere Aktionen" title="Weitere Aktionen">
                      {icon(MoreHorizontalIcon)}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    {mailMoeglich && (
                      <DropdownMenuItem onSelect={handleMail} disabled={mailLaeuft}>
                        {icon(Mail01Icon)} {mailText}
                      </DropdownMenuItem>
                    )}
                    {duplizierenMoeglich && (
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger title="Neue Rechnung nach dem Muster dieser anlegen (Datum heute)">
                          {icon(Copy01Icon)} Duplizieren
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          <DropdownMenuItem onSelect={() => duplizierenMutation.mutate(true)}>Mit Positionen</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => duplizierenMutation.mutate(false)}>Ohne Positionen</DropdownMenuItem>
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    )}
                    {uneinbringlichMoeglich && (
                      <>
                        {(mailMoeglich || duplizierenMoeglich) && <DropdownMenuSeparator />}
                        <DropdownMenuItem onSelect={() => setZeigForderungsausfall(true)}>
                          {icon(Alert02Icon)} Uneinbringlich ausbuchen
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {rechnung.zahlungsstatus === 'uneinbringlich' && rechnung.dokument_typ !== 'Lieferschein' && (
                <span className="text-xs text-muted-foreground italic">Uneinbringlich ausgebucht</span>
              )}
              {rechnung.storniert && (
                <span className="text-xs text-muted-foreground italic">Storniert</span>
              )}
            </div>
          )
        })()}

        {fehler && (
          <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-xl px-4 py-2.5 text-sm text-red-700 dark:text-red-300 flex items-center justify-between">
            <span>{fehler}</span>
            <Button onClick={() => setFehler(null)} variant="ghost-muted" size="icon-xs" aria-label="Fehlermeldung schließen">×</Button>
          </div>
        )}

        {/* Issue #477: per mailto kann kein Paket mitgehen - vorher sichtbar machen statt still weglassen */}
        {!!rechnung.dokumentenpaket_id && !unternehmen?.smtp_aktiv && !unternehmen?.thunderbird_aktiv && !rechnung.ist_entwurf && (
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
                {rechnung.dokumentenpaket_id ? 'Dokumentenpaket nicht angehängt' : 'Tipp: SMTP einrichten'}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
                {rechnung.dokumentenpaket_id
                  ? 'Über dein Standard-Mailprogramm lassen sich keine Anhänge übergeben. Mit SMTP oder Thunderbird gehen PDF und Dokumentenpaket automatisch mit.'
                  : 'Mit SMTP-Versand werden PDF und Dokumentenpakete automatisch als Anhang beigefügt.'}
              </p>
              <Button onClick={() => { setZeigSmtpHinweis(false); navigate('/unternehmen?tab=email') }}
                variant="link" size="xs" className="mt-2 h-auto p-0 underline">
                Jetzt einrichten →
              </Button>
            </div>
            <Button onClick={() => setZeigSmtpHinweis(false)} variant="ghost-muted" size="icon-xs" aria-label="Hinweis schließen">✕</Button>
          </div>
        )}

        {zeigMailDialog && (
          <MailDialog
            dokument={rechnung}
            dokumentTyp={rechnung.dokument_typ === 'Lieferschein' ? 'Lieferschein' : 'Rechnung'}
            unternehmen={unternehmen}
            onClose={() => { setZeigMailDialog(false); qc.invalidateQueries({ queryKey: ['rechnungen'] }) }}
          />
        )}

        {/* Mail-Eingabe */}
        {zeigMailEingabe && (
          <div className="flex gap-2 items-center">
            <input
              type="email"
              value={mailAdresse}
              onChange={(e) => setMailAdresse(e.target.value)}
              placeholder="E-Mail-Adresse eingeben…"
              className="flex-1 border border-input rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 dark:bg-input/30 placeholder:text-muted-foreground"
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleMail()}
            />
            <Button
              onClick={handleMail}
              disabled={!mailAdresse.trim()}
            >
              Öffnen
            </Button>
            <Button
              onClick={() => { setZeigMailEingabe(false); setMailAdresse('') }}
              variant="outline"
            >
              Abbrechen
            </Button>
          </div>
        )}

        {/* PDF-Hinweis nach Mail-Versand */}
        {pdfHinweis && (
          <div className="flex items-start gap-2 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-xl px-3 py-2 text-sm text-blue-800 dark:text-blue-300">
            <span className="mt-0.5 shrink-0">📎</span>
            <span className="flex-1">
              PDF wurde gespeichert. Bitte die Datei als Anhang in dein E-Mail-Programm einfügen.
            </span>
            <Button onClick={() => setPdfHinweis(false)} variant="ghost-muted" size="icon-xs" aria-label="Hinweis schließen" className="shrink-0">×</Button>
          </div>
        )}

        {/* Storno-Dialog */}
        <Dialog
          open={zeigStornoEingabe}
          onOpenChange={(offen) => {
            if (!offen && !stornoMutation.isPending) { setZeigStornoEingabe(false); setStornoGrund(null); setStornoSonstiges('') }
          }}
        >
          <DialogContent variant="shell" className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{rechnung.rechnungsnummer ?? 'Rechnung'} stornieren</DialogTitle>
              <DialogDescription>
                Warum wird diese Rechnung storniert?
                {rechnung.zahlungen.length > 0 && (
                  <> Es werden {rechnung.zahlungen.length} Gegenbuchung{rechnung.zahlungen.length !== 1 ? 'en' : ''} im Journal erstellt.</>
                )}
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-3">
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Storno-Grund">
                {STORNO_GRUENDE.map(g => (
                  <Button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={stornoGrund === g}
                    onClick={() => { setStornoGrund(g); setStornoSonstiges('') }}
                    variant={stornoGrund === g ? 'default' : 'outline'}
                    size="sm"
                  >
                    {g}
                  </Button>
                ))}
              </div>
              {stornoGrund === 'Sonstiges…' && (
                <Input
                  autoFocus
                  placeholder="Begründung eingeben…"
                  aria-label="Begründung"
                  value={stornoSonstiges}
                  onChange={e => setStornoSonstiges(e.target.value)}
                />
              )}
              {stornoMutation.isError && (
                <p className="text-sm text-destructive">{(stornoMutation.error as Error).message}</p>
              )}
            </DialogBody>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => { setZeigStornoEingabe(false); setStornoGrund(null); setStornoSonstiges('') }}
                disabled={stornoMutation.isPending}
              >
                Abbrechen
              </Button>
              <Button
                onClick={handleStornoSubmit}
                loading={stornoMutation.isPending}
                disabled={!stornoGrund || (stornoGrund === 'Sonstiges…' && !stornoSonstiges.trim())}
                variant="destructive"
              >
                Stornieren
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Forderungsausfall-Dialog */}
        {zeigForderungsausfall && (
          <div className="bg-muted/50 border border-border rounded-xl px-3 py-3 space-y-2">
            <p className="text-sm font-medium text-foreground">
              Forderung als uneinbringlich ausbuchen?
            </p>
            <p className="text-xs text-muted-foreground">
              Restbetrag: <strong>{formatEuro(Math.abs(parseFloat(rechnung.brutto_gesamt) - parseFloat(rechnung.bezahlt_betrag)))}</strong> – wird ohne Buchung als uneinbringlich markiert (Ist-Versteuerung: nie gezahltes Geld wurde nie versteuert)
            </p>
            {/* Stichtag = CUTOVER_DATUM in utils/zm_meldezeitraum.py (Issue #497) */}
            {(rechnung.ist_eu_lieferung || rechnung.ist_reverse_charge) && rechnung.dokument_typ !== 'Abschlagsrechnung' && rechnung.datum >= '2027-01-01' && (
              <p className="text-xs text-muted-foreground">
                Zusammenfassende Meldung und UStVA (Kennzahl 41/21) werden im Monat des Ausfalls um den offenen Betrag berichtigt (§17 Abs. 2 Nr. 1 UStG); eine spätere Zahlung meldet wieder in ihrem Monat.
              </p>
            )}
            <div className="flex gap-2 pt-0.5">
              <Button
                onClick={() => forderungsausfallMutation.mutate()}
                disabled={forderungsausfallMutation.isPending}
                variant="secondary"
              >
                {forderungsausfallMutation.isPending ? '…' : 'Ausbuchen bestätigen'}
              </Button>
              <Button
                onClick={() => setZeigForderungsausfall(false)}
                variant="outline"
              >
                Abbrechen
              </Button>
            </div>
          </div>
        )}
        {forderungsausfallMutation.isError && (
          <p className="text-foreground text-xs">{(forderungsausfallMutation.error as Error).message}</p>
        )}

        {/* Entwurf-Hinweis – finalisiert wird über den Slider unten */}
        {rechnung.ist_entwurf && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
            <HugeiconsIcon icon={PencilEdit02Icon} size={16} className="shrink-0" />
            <span className="font-medium">Entwurf</span>
            <span className="text-xs text-muted-foreground">– noch nicht rechtsverbindlich</span>
            <InfoTooltip text="Entwürfe sind noch nicht rechtsverbindlich und können bearbeitet oder gelöscht werden. Erst nach dem Finalisieren erhält die Rechnung ihre offizielle Nummer – danach ist keine Bearbeitung mehr möglich. Entwürfe können nicht kassiert werden." />
          </div>
        )}

        {/* Stammdaten */}
        <InstrumentModule variant="table-compact" eyebrow="Details" bodyClassName="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Partner</span>
            <span className="text-right font-medium text-foreground">
              {rechnung.typ === 'ausgang'
                ? (rechnung.kunde_name ?? rechnung.partner_freitext ?? '—')
                : (rechnung.lieferant_name ?? rechnung.partner_freitext ?? '—')}
            </span>
          </div>
          {rechnung.dokument_typ !== 'Lieferschein' && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rechnungsdatum</span>
              <span className="">{formatDatum(rechnung.datum)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {rechnung.leistung_bis ? 'Leistungszeitraum' : 'Leistungsdatum'}
            </span>
            <span className="">
              {rechnung.leistung_bis
                ? `${formatDatum(rechnung.leistung_von ?? rechnung.datum)} – ${formatDatum(rechnung.leistung_bis)}`
                : formatDatum(rechnung.leistung_von ?? rechnung.datum)}
            </span>
          </div>
          {rechnung.faellig_am && !rechnung.storniert && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fällig bis</span>
              <span className={
                rechnung.zahlungsstatus !== 'bezahlt' && !rechnung.verrechnet_in_rechnung_id && rechnung.faellig_am < heuteIso()
                  ? 'text-red-600 font-medium'
                  : ''
              }>{formatDatum(rechnung.faellig_am)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Status</span>
            <RechnungStatusBadge r={rechnung} />
          </div>
          {rechnung.ausgegeben_am && !rechnung.ist_entwurf && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Original versandt</span>
              <span className="text-xs text-blue-700 dark:text-blue-300">
                {new Date(rechnung.ausgegeben_am).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          )}
          {/* Issue #596: was wann mit dem Dokument passiert ist */}
          {rechnung.typ === 'ausgang' && !rechnung.ist_entwurf && (
            <details className="pt-1">
              <summary className="cursor-pointer text-muted-foreground select-none">
                Verlauf ({rechnung.verlauf?.length ?? 0})
              </summary>
              <div className="mt-2">
                <VerlaufListe eintraege={[...(rechnung.verlauf ?? [])].reverse()} />
              </div>
            </details>
          )}
          {rechnung.typ === 'ausgang' && rechnung.kunde_zugferd_aktiv && !rechnung.ist_entwurf && !rechnung.kunde_oeffentlich && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">E-Rechnung</span>
              <span className="flex items-center gap-2">
                <Button type="button" onClick={() => _openEInvoiceAnsicht(`/rechnungen/${rechnung.id}/xrechnung/ansicht`)}
                  title="Zeigt lesbar an, was in den E-Rechnungsdaten (XML) dieser Rechnung steht"
                  variant="link" size="xs" className="h-auto p-0">Daten ansehen</Button>
                <span className="text-xs px-2 py-0.5 rounded border bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-800">ZUGFeRD ✓</span>
              </span>
            </div>
          )}
          {/* Issue #530: öffentlicher Auftraggeber – Original ist die XRechnung-XML (Upload ins Portal) */}
          {rechnung.typ === 'ausgang' && rechnung.kunde_oeffentlich && !rechnung.ist_entwurf
            && (rechnung.dokument_typ === 'Rechnung' || rechnung.dokument_typ === 'Abschlagsrechnung') && (
            <div className="flex justify-between items-center gap-2">
              <span className="text-muted-foreground">E-Rechnung</span>
              <Button type="button"
                onClick={async () => {
                  try { await speichereXRechnung(rechnung.id, rechnung.rechnungsnummer); qc.invalidateQueries({ queryKey: ['rechnungen'] }) }
                  catch (e) { setFehler(e instanceof Error ? e.message : 'XRechnung konnte nicht erzeugt werden') }
                }}
                title="XRechnung (XML) speichern – zum Hochladen ins Rechnungsportal des Auftraggebers. Die PDF ist nur eine Sichtkopie."
                variant="outline" size="xs">
                ⬇ XRechnung (XML)
              </Button>
              <Button type="button" onClick={() => _openEInvoiceAnsicht(`/rechnungen/${rechnung.id}/xrechnung/ansicht`)}
                title="Zeigt lesbar an, was in der XRechnung steht"
                variant="link" size="xs" className="h-auto p-0">Ansehen</Button>
            </div>
          )}
          {rechnung.storniert && rechnung.storno_datum && (
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground shrink-0">Storniert am</span>
              <span className="text-foreground text-right text-xs">{formatDatum(rechnung.storno_datum)}</span>
            </div>
          )}
          {rechnung.storniert && rechnung.storno_rechnungsnummer && (
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground shrink-0">Stornorechnung-Nr.</span>
              <span className="text-foreground text-right text-xs font-medium">{rechnung.storno_rechnungsnummer}</span>
            </div>
          )}
          {rechnung.storniert && rechnung.storno_grund && (
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground shrink-0">Storno-Grund</span>
              <span className="text-foreground text-right text-xs">{rechnung.storno_grund}</span>
            </div>
          )}
          {rechnung.gutschrift_zu_rechnung_nr && (
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground shrink-0">Gutschrift zur Rechnung</span>
              <span className="text-amber-700 dark:text-amber-400 text-xs font-medium">{rechnung.gutschrift_zu_rechnung_nr}</span>
            </div>
          )}
        </InstrumentModule>

        {/* Positionen */}
        {rechnung.positionen.length > 0 && (
          <InstrumentModule variant="table-compact" eyebrow="Positionen" readout={`${rechnung.positionen.length} Position${rechnung.positionen.length !== 1 ? 'en' : ''}`} bodyClassName="overflow-hidden p-0">
            <div>
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left text-muted-foreground font-medium">Beschreibung</th>
                    {rechnung.dokument_typ === 'Lieferschein' ? <>
                      <th className="px-3 py-2 text-right text-muted-foreground font-medium">Menge</th>
                      <th className="px-3 py-2 text-left text-muted-foreground font-medium">Einheit</th>
                    </> : <>
                      <th className="px-3 py-2 text-right text-muted-foreground font-medium">Menge</th>
                      <th className="px-3 py-2 text-right text-muted-foreground font-medium">Einzelpreis</th>
                      <th className="px-3 py-2 text-right text-muted-foreground font-medium">USt</th>
                      <th className="px-3 py-2 text-right text-muted-foreground font-medium" title={rechnung.eingabemodus === 'netto' ? 'ohne MwSt' : 'mit MwSt'}>
                        {rechnung.eingabemodus === 'netto' ? 'Netto' : 'Brutto'}
                      </th>
                    </>}
                  </tr>
                </thead>
                <tbody>
                  {rechnung.positionen.map((pos) => {
                    // eingabemodus (Issue #332) entscheidet, wie der gespeicherte Einzelpreis
                    // (pos.netto) zu interpretieren ist - NICHT kunde_zugferd_aktiv (das ist ein
                    // unabhängiges Kundenmerkmal). Sonst wird ein bereits brutto erfasster Preis
                    // hier nochmal mit dem USt-Satz hochgerechnet (Nutzer-Feedback 2026-08-04).
                    const istNetto = rechnung.eingabemodus === 'netto'
                    const posRabatt = parseFloat(pos.rabatt_prozent ?? '0') || 0
                    const menge = parseFloat(pos.menge)
                    // pos.netto ist bereits der eingegebene Einzelpreis passend zum jeweiligen
                    // Modus (netto ODER brutto, je nach eingabemodus) - keine Umrechnung mit dem
                    // USt-Satz nötig, in beiden Fällen reine Datenübernahme.
                    const nettoEP = parseFloat(pos.netto)
                    const ep = nettoEP
                    const gesamtVorRabatt = ep * menge
                    // pos.brutto/pos.ust_betrag sind bereits fertige Positionssummen (inkl. Menge,
                    // nach Positionsrabatt - Issue #332), keine Stückpreise mehr - keine weitere
                    // Multiplikation mit menge nötig, gesamtVorRabatt hat die Menge schon oben.
                    const effBrutto = parseFloat(pos.brutto)
                    const rabattAbs = posRabatt > 0
                      ? istNetto
                        ? gesamtVorRabatt - (effBrutto - parseFloat(pos.ust_betrag))
                        : gesamtVorRabatt - effBrutto
                      : 0
                    // Kategorie-Tooltip: Kategorie der Position, Fallback auf Rechnungs-Kategorie
                    // (analog zur Buchungslogik: pos.kategorie_id or rechnung.kategorie_id)
                    const katFuerPos = pos.kategorie_id ?? rechnung.kategorie_id
                    const posKatName = katFuerPos != null
                      ? (kategorien ?? []).find((k) => k.id === katFuerPos)?.name
                      : undefined
                    return (
                    <Fragment key={pos.id}>
                    <tr className="border-t border-border">
                      <td
                        className="px-3 py-2 text-foreground whitespace-pre-wrap"
                        title={posKatName ? `Kategorie: ${posKatName}` : undefined}
                      >
                        {pos.beschreibung}
                        {pos.artikelcode && (
                          <div className="text-xs text-muted-foreground italic mt-0.5">Art.-Nr.: {pos.artikelcode}</div>
                        )}
                      </td>
                      {rechnung.dokument_typ === 'Lieferschein' ? <>
                        <td className="px-3 py-2 text-right">{formatMenge(pos.menge)}</td>
                        <td className="px-3 py-2 text-muted-foreground">{pos.einheit}</td>
                      </> : <>
                        <td className="px-3 py-2 text-right text-muted-foreground">
                          {formatMenge(pos.menge)}{pos.einheit ? ` ${pos.einheit}` : ''}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatEuro(ep.toFixed(2))}
                        </td>
                        <td className="px-3 py-2 text-right text-muted-foreground">
                          {pos.differenzbesteuerung
                            ? <span className="text-xs font-medium text-amber-600 dark:text-amber-400">§25a</span>
                            : `${pos.ust_satz}%`
                          }
                        </td>
                        <td className="px-3 py-2 text-right font-medium">
                          {formatEuro(gesamtVorRabatt.toFixed(2))}
                        </td>
                      </>}
                    </tr>
                    {posRabatt > 0 && rechnung.dokument_typ !== 'Lieferschein' && (
                      <tr key={`${pos.id}-rabatt`} className="bg-muted/30">
                        <td colSpan={2} className="px-3 pb-1.5 pt-0 text-xs text-muted-foreground italic pl-5">
                          {posRabatt} % Rabatt
                        </td>
                        <td className="px-3 pb-1.5 pt-0 text-right text-xs text-muted-foreground italic" colSpan={2}></td>
                        <td className="px-3 pb-1.5 pt-0 text-right text-xs text-muted-foreground italic">
                          − {formatEuro(rabattAbs.toFixed(2))}
                        </td>
                      </tr>
                    )}
                    </Fragment>
                    )
                  })}
                </tbody>
                {rechnung.dokument_typ !== 'Lieferschein' && (() => {
                  const istNetto = rechnung.eingabemodus === 'netto'
                  const reRabattProz = parseFloat(String(rechnung.rabatt_prozent ?? '0')) || 0
                  const reRabattBetrag = rechnung.rabatt_betrag ? parseFloat(String(rechnung.rabatt_betrag)) : null
                  const hatRabatt = reRabattBetrag != null ? reRabattBetrag > 0 : reRabattProz > 0
                  // pos.brutto/pos.ust_betrag sind bereits fertige Positionssummen (inkl. Menge) - Issue #332
                  const posSumNetto = rechnung.positionen.reduce((s, p) => s + (parseFloat(p.brutto) - parseFloat(p.ust_betrag)), 0)
                  const posSumBrutto = rechnung.positionen.reduce((s, p) => s + parseFloat(p.brutto), 0)
                  const rabattLbl = reRabattBetrag != null ? 'Abzug' : `Rabatt ${reRabattProz} %`
                  const rabattNetto = reRabattBetrag != null
                    ? posSumNetto - parseFloat(rechnung.netto_gesamt)
                    : posSumNetto * reRabattProz / 100
                  const rabattBrutto = reRabattBetrag != null
                    ? reRabattBetrag
                    : posSumBrutto * reRabattProz / 100
                  const ustGesamt = parseFloat(rechnung.ust_gesamt)
                  // Netto/USt je Steuersatz gruppiert (Positionssummen, Issue #332) - für die
                  // Netto-nach-Satz-Zeile der Bruttorechnung (Nutzer-Feedback 2026-08-05).
                  const saetzeMitWerten = Object.values(
                    rechnung.positionen.reduce((acc, p) => {
                      const satz = Math.round(parseFloat(String(p.ust_satz)))
                      const brutto = parseFloat(p.brutto)
                      const ust = parseFloat(p.ust_betrag)
                      const eintrag = acc[satz] ?? { satz, netto: 0, ust: 0 }
                      eintrag.netto += brutto - ust
                      eintrag.ust += ust
                      acc[satz] = eintrag
                      return acc
                    }, {} as Record<number, { satz: number; netto: number; ust: number }>)
                  ).filter(e => e.satz > 0).sort((a, b) => a.satz - b.satz)
                  return (
                  <tfoot className="border-t border-border">
                    {istNetto ? <>
                      {hatRabatt && (
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">Zwischensumme</td>
                          <td className="px-3 py-2 text-right text-foreground">{formatEuro(posSumNetto.toFixed(2))}</td>
                        </tr>
                      )}
                      {hatRabatt && (
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">{rabattLbl}</td>
                          <td className="px-3 py-2 text-right text-muted-foreground text-xs">− {formatEuro(rabattNetto.toFixed(2))}</td>
                        </tr>
                      )}
                      <tr>
                        <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">Nettobetrag</td>
                        <td className="px-3 py-2 text-right text-foreground">{formatEuro(rechnung.netto_gesamt)}</td>
                      </tr>
                      {ustGesamt !== 0 && (
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">Umsatzsteuer</td>
                          <td className="px-3 py-2 text-right text-muted-foreground text-xs">{formatEuro(rechnung.ust_gesamt)}</td>
                        </tr>
                      )}
                      <tr>
                        <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground font-medium">Gesamtbetrag</td>
                        <td className="px-3 py-2 text-right font-bold text-foreground">{formatEuro(rechnung.brutto_gesamt)}</td>
                      </tr>
                    </> : <>
                      {hatRabatt && (
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">Zwischensumme</td>
                          <td className="px-3 py-2 text-right text-foreground">{formatEuro(posSumBrutto.toFixed(2))}</td>
                        </tr>
                      )}
                      {hatRabatt && (
                        <tr>
                          <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">{rabattLbl}</td>
                          <td className="px-3 py-2 text-right text-muted-foreground text-xs">− {formatEuro(rabattBrutto.toFixed(2))}</td>
                        </tr>
                      )}
                      {!unternehmen?.ist_kleinunternehmer && (
                        <>
                          {/* Netto nach Steuersatz + Nettobetrag + enthaltene USt - auch auf einer
                              Bruttorechnung Pflichtangabe (§14 Abs. 4 Nr. 7/8 UStG), vor dem
                              Gesamtbetrag (Nutzer-Feedback 2026-08-05). */}
                          <tr>
                            <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">
                              {saetzeMitWerten.length > 1
                                ? `Netto ${saetzeMitWerten.map(e => `${e.satz} %: ${formatEuro(e.netto.toFixed(2))}`).join('  |  ')}`
                                : 'Nettobetrag'}
                            </td>
                            <td className="px-3 py-2 text-right text-muted-foreground text-xs">{formatEuro(rechnung.netto_gesamt)}</td>
                          </tr>
                          {ustGesamt !== 0 && (
                            <tr>
                              <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground text-xs">enthaltene USt</td>
                              <td className="px-3 py-2 text-right text-muted-foreground text-xs">{formatEuro(rechnung.ust_gesamt)}</td>
                            </tr>
                          )}
                        </>
                      )}
                      <tr>
                        <td colSpan={4} className="px-3 py-2 text-right text-muted-foreground font-medium">Gesamtbetrag</td>
                        <td className="px-3 py-2 text-right font-bold text-foreground">{formatEuro(rechnung.brutto_gesamt)}</td>
                      </tr>
                    </>}
                  </tfoot>
                  )
                })()}
              </table>
            </div>
          </InstrumentModule>
        )}

        {/* Zahlungsstatus */}
        {rechnung.dokument_typ !== 'Lieferschein' && <InstrumentModule
          variant="table-compact"
          eyebrow="Zahlung"
          hint="Offen: noch keine Zahlung eingegangen. Teilweise: mindestens eine Teilzahlung verbucht. Bezahlt: Rechnungsbetrag vollständig beglichen. Zahlungen werden automatisch als Journaleinträge gespeichert."
        >
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Bezahlt</span>
              <span className="font-medium">{formatEuro(rechnung.bezahlt_betrag)}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  rechnung.zahlungsstatus === 'bezahlt'
                    ? 'bg-green-500'
                    : rechnung.zahlungsstatus === 'teilweise'
                    ? 'bg-amber-400'
                    : 'bg-muted-foreground/30'
                }`}
                style={{ width: `${fortschritt}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>0 €</span>
              <span>{formatEuro(rechnung.brutto_gesamt)}</span>
            </div>
          </div>
        </InstrumentModule>}

        {/* Mahnungen */}
        {rechnung.typ === 'ausgang' && rechnung.dokument_typ !== 'Lieferschein' && !rechnung.ist_entwurf && (
          <RechnungMahnungenSection rechnung={rechnung} navigate={navigate} />
        )}

        {/* Kunden-/Lieferantenguthaben verrechnen */}
        {hatZahlungsoption && (() => {
          const fmt = (v: string | number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(parseFloat(String(v)))
          const guthaben = rechnung.typ === 'ausgang' ? (kundenguthaben ?? []) : (lieferantenguthaben ?? [])
          const label = rechnung.typ === 'ausgang' ? 'Kundenguthaben' : 'Lieferantenguthaben'
          if (guthaben.length === 0) return null
          return (
            <div className="space-y-1.5">
              {guthaben.map((f: Forderung) => (
                <div key={f.id} className="flex items-center justify-between gap-2 p-2.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-blue-800 dark:text-blue-200">
                      {label} verfügbar: {fmt(f.betrag)}
                    </p>
                    {f.notiz && <p className="text-[10px] text-blue-600 dark:text-blue-400 truncate">{f.notiz}</p>}
                  </div>
                  <Button
                    onClick={() => verrechneMut.mutate(f.id)}
                    disabled={verrechneMut.isPending}
                    size="xs"
                    className="shrink-0"
                  >
                    {verrechneMut.isPending ? '…' : 'Verrechnen'}
                  </Button>
                </div>
              ))}
            </div>
          )
        })()}

        {/* Gutschrift mit offener Rechnung desselben Partners verrechnen (Issue #366) */}
        {istGutschriftMitZahlungsoption && (offeneZielRechnungen?.length ?? 0) > 0 && (
          <div className="space-y-1.5">
            {offeneZielRechnungen!.map((z) => {
              const zRest = Math.abs(parseFloat(z.brutto_gesamt) - parseFloat(z.bezahlt_betrag))
              return (
                <div key={z.id} className="flex items-center justify-between gap-2 p-2.5 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-purple-800 dark:text-purple-200">
                      {z.rechnungsnummer}: {formatEuro(zRest)} offen
                    </p>
                  </div>
                  <Button
                    onClick={() => gutschriftVerrechnenMut.mutate(z.id)}
                    disabled={gutschriftVerrechnenMut.isPending}
                    size="xs"
                    className="shrink-0"
                  >
                    {gutschriftVerrechnenMut.isPending ? '…' : 'Mit dieser Rechnung verrechnen'}
                  </Button>
                </div>
              )
            })}
          </div>
        )}

        {/* Verknüpfte Zahlungen */}
        {rechnung.zahlungen_kette.length > 0 && (
          <InstrumentModule variant="table-compact" eyebrow="Verknüpfte Journalbuchungen">
            <div className="space-y-1">
              {(() => {
                // Buchungen anderer Dokumente der Ersatzrechnungs-Kette (rechnung_id
                // weicht ab) werden nur angezeigt, nicht korrigiert - dafür das jeweils
                // andere Dokument öffnen.
                const istKorrigierbar = (z: ZahlungKompakt) =>
                  z.rechnung_id === rechnung.id && !z.ist_storno && !z.storniert

                const renderZeile = (z: ZahlungKompakt) => {
                  const istStorno = !!z.ist_storno
                  return (
                    <div key={z.id}>
                      <div className={`flex items-center justify-between text-sm rounded-lg px-3 py-2 ${istStorno ? 'bg-red-50 dark:bg-red-950/30' : 'bg-muted/50'}`}>
                        <div>
                          <span className="font-mono text-xs text-muted-foreground mr-2">{z.belegnr}</span>
                          <span className="text-foreground">{formatDatum(z.datum)}</span>
                          <span className="ml-1.5 text-xs text-muted-foreground">{z.zahlungsart}</span>
                          {istStorno && <span className="ml-1.5 text-xs text-red-500">Storno</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`font-medium ${z.art === 'Einnahme' ? 'text-green-600' : 'text-red-600'}`}>
                            {parseFloat(z.brutto_betrag) < 0 ? '−' : (z.art === 'Ausgabe' ? '−' : '+')}{formatEuro(Math.abs(parseFloat(z.brutto_betrag)))}
                          </span>
                          {istKorrigierbar(z) && (
                            <Button
                              onClick={() => { setKorrigiereZahlungId(z.id); setKorrigiereDatum(z.datum); setKorrigiereBetrag(String(Math.abs(parseFloat(z.brutto_betrag)))); setKorrigiereZahlungsart(z.zahlungsart) }}
                              title="Zahlung korrigieren (Datum/Betrag/Zahlungsart)"
                              aria-label="Zahlung korrigieren"
                              variant="ghost-muted"
                              size="icon-xs"
                            >
                              <span className="material-symbols-outlined text-base">edit</span>
                            </Button>
                          )}
                        </div>
                      </div>
                      {korrigiereZahlungId === z.id && (
                        <div className="flex items-center gap-2 mt-1.5 mb-1 px-3">
                          <DateInput
                            value={korrigiereDatum}
                            onChange={setKorrigiereDatum}
                            className="border border-input rounded-lg px-2 py-1 text-sm bg-transparent dark:bg-input/30 text-foreground"
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={korrigiereBetrag}
                            onChange={(e) => setKorrigiereBetrag(e.target.value)}
                            title="0 € nimmt die Zahlung zurück (Storno ohne Neubuchung)"
                            aria-label="Betrag (0 = Zahlung zurücknehmen)"
                            className="w-24 border border-input rounded-lg px-2 py-1 text-sm bg-transparent dark:bg-input/30 text-foreground"
                          />
                          {['Bar', 'Karte', 'Bank', 'PayPal', 'Privat'].includes(z.zahlungsart) && (
                            <SelectFeld
                              value={korrigiereZahlungsart}
                              onChange={(e) => setKorrigiereZahlungsart(e.target.value)}
                              aria-label="Zahlungsart"
                              title="Das Storno läuft mit der alten Zahlungsart, die Neubuchung mit der neuen – die Kasse wird dabei automatisch berichtigt."
                              className="border border-input rounded-lg px-2 py-1 text-sm bg-transparent dark:bg-input/30 text-foreground"
                            >
                              <option value="Bar">Bar</option>
                              <option value="Karte">Karte</option>
                              <option value="Bank">Bank</option>
                              <option value="PayPal">PayPal</option>
                              {z.art === 'Ausgabe' && <option value="Privat">Privat bezahlt</option>}
                            </SelectFeld>
                          )}
                          <Button
                            onClick={() => {
                              // Issue #567-Folgefund: 0 € = Zahlung zurücknehmen (nur Storno)
                              if (parseFloat(korrigiereBetrag.replace(',', '.')) === 0
                                && !window.confirm('Zahlung zurücknehmen? RechnungsFee bucht dafür ein Storno, eine neue Zahlung wird nicht angelegt. Die Rechnung ist danach um diesen Betrag wieder offen.')) return
                              korrigiereZahlungMutation.mutate()
                            }}
                            disabled={korrigiereZahlungMutation.isPending}
                            size="sm"
                          >
                            Speichern
                          </Button>
                          <Button
                            onClick={() => setKorrigiereZahlungId(null)}
                            variant="ghost-muted"
                            size="sm"
                          >
                            Abbrechen
                          </Button>
                        </div>
                      )}
                    </div>
                  )
                }

                // Gruppierung: Original + Storno + ggf. Neu gehören zusammen (gruppe_id
                // zeigt auf die Wurzel-id; das Original selbst hat gruppe_id=null, daher
                // als Schlüssel z.gruppe_id ?? z.id verwenden - das Original landet dadurch
                // automatisch in derselben Gruppe wie seine Storno-/Neu-Buchungen).
                const gruppen = new Map<number, ZahlungKompakt[]>()
                for (const z of rechnung.zahlungen_kette) {
                  const rootId = z.gruppe_id ?? z.id
                  if (!gruppen.has(rootId)) gruppen.set(rootId, [])
                  gruppen.get(rootId)!.push(z)
                }

                return Array.from(gruppen.entries()).map(([rootId, mitglieder]) => {
                  if (mitglieder.length === 1) return renderZeile(mitglieder[0])

                  const sortiert = [...mitglieder].sort((a, b) => a.id - b.id)
                  const letztes = sortiert[sortiert.length - 1]
                  const istStorniert = !!letztes.ist_storno
                  const aktuell = istStorniert ? sortiert[0] : letztes
                  const aufgeklappt = aufgeklappteGruppen.has(rootId)

                  const toggle = () => setAufgeklappteGruppen(prev => {
                    const next = new Set(prev)
                    if (next.has(rootId)) next.delete(rootId); else next.add(rootId)
                    return next
                  })

                  return (
                    <div key={rootId}>
                      <button
                        onClick={toggle}
                        className="w-full flex items-center justify-between text-sm rounded-lg px-3 py-2 bg-muted/50 hover:bg-muted text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-base text-muted-foreground">
                            {aufgeklappt ? 'expand_more' : 'chevron_right'}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground mr-1">{aktuell.belegnr}</span>
                          <span className="text-foreground">{formatDatum(aktuell.datum)}</span>
                          <span className="ml-1.5 text-xs text-muted-foreground">{aktuell.zahlungsart}</span>
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            · {istStorniert ? 'storniert' : 'korrigiert'} ({mitglieder.length})
                          </span>
                        </div>
                        <span className={`font-medium ${istStorniert ? 'text-muted-foreground line-through' : aktuell.art === 'Einnahme' ? 'text-green-600' : 'text-red-600'}`}>
                          {parseFloat(aktuell.brutto_betrag) < 0 ? '−' : (aktuell.art === 'Ausgabe' ? '−' : '+')}{formatEuro(Math.abs(parseFloat(aktuell.brutto_betrag)))}
                        </span>
                      </button>
                      {aufgeklappt && (
                        <div className="pl-5 mt-1 space-y-1">
                          {sortiert.map(renderZeile)}
                        </div>
                      )}
                    </div>
                  )
                })
              })()}
            </div>
          </InstrumentModule>
        )}

        {/* Weitere Angaben */}
        {(() => {
          const angaben: { label: string; wert: string; mehrzeilig?: boolean }[] = [
            ...(rechnung.typ === 'eingang' && rechnung.externe_belegnr ? [{ label: 'Belegnr. Lieferant', wert: rechnung.externe_belegnr }] : []),
            ...(rechnung.typ === 'ausgang' && rechnung.kunden_bestellnummer ? [{ label: 'Bestellnummer Kunde', wert: rechnung.kunden_bestellnummer }] : []),
            ...(rechnung.einleitungstext ? [{ label: 'Einleitungstext', wert: rechnung.einleitungstext, mehrzeilig: true }] : []),
            ...(rechnung.bemerkung_erechnung ? [{ label: 'Bemerkung E-Rechnung (BT-22)', wert: rechnung.bemerkung_erechnung, mehrzeilig: true }] : []),
            ...(rechnung.schlusstext ? [{ label: 'Schlusstext', wert: rechnung.schlusstext, mehrzeilig: true }] : []),
            ...(rechnung.notizen ? [{ label: 'Notizen', wert: rechnung.notizen }] : []),
          ]
          if (angaben.length === 0) return null
          return (
            <InstrumentModule variant="table-compact" eyebrow="Weitere Angaben" bodyClassName="space-y-3">
              {angaben.map((x) => (
                <div key={x.label}>
                  <p className="mb-0.5 text-xs text-muted-foreground">{x.label}</p>
                  <p className={cn('text-sm text-foreground', x.mehrzeilig && 'whitespace-pre-wrap')}>{x.wert}</p>
                </div>
              ))}
            </InstrumentModule>
          )
        })()}

        {/* Beleg-Anhang – Eingangsrechnungen sowie importierte/extern erstellte Ausgangsrechnungen (Original) */}
        {(rechnung.typ === 'eingang' || !!rechnung.import_quelle) && <InstrumentModule variant="table-compact" eyebrow="Beleg">
          {rechnung.beleg ? (
            <div className="bg-muted/50 rounded-lg px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <button
                    onClick={_openBeleg}
                    className="text-sm text-blue-600 dark:text-blue-400 hover:underline truncate block text-left"
                    title={rechnung.beleg.original_name}
                  >
                    📄 {rechnung.beleg.original_name}
                  </button>
                  <span className="text-xs text-muted-foreground">
                    {rechnung.beleg.dateigroesse ? `${Math.round(rechnung.beleg.dateigroesse / 1024)} KB · ` : ''}
                    {rechnung.beleg.hochgeladen_am.slice(0, 10)}
                  </span>
                  {istXmlDatei(rechnung.beleg.mime_type, rechnung.beleg.original_name) && (
                    <Button onClick={() => _openEInvoiceAnsicht(`/rechnungen/${rechnung.id}/beleg/ansicht`)}
                      variant="link" size="xs" className="ml-2 h-auto p-0">
                      🧾 Lesbar anzeigen
                    </Button>
                  )}
                </div>
                {/* Issue #575: nach dem Finalisieren ist der Beleg festgeschrieben (GoBD) */}
                {belegFestgeschrieben ? (
                  <span className="shrink-0 text-xs text-muted-foreground" title="Festgeschrieben – Korrekturen über ein Storno">🔒</span>
                ) : (
                  <Button
                    onClick={() => belegDeleteMutation.mutate()}
                    disabled={belegDeleteMutation.isPending}
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Beleg entfernen"
                    className="shrink-0 text-destructive"
                    title="Beleg entfernen"
                  >
                    🗑
                  </Button>
                )}
              </div>
              {belegFestgeschrieben && (
                <p className="text-xs text-muted-foreground">
                  Festgeschrieben – kann nicht mehr gelöscht oder ersetzt werden. Hochgeladen am{' '}
                  {new Date(rechnung.beleg.hochgeladen_am).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}
                  {rechnung.beleg.sha256 && (
                    <>
                      {' · '}
                      <span className="font-mono" title={`SHA-256: ${rechnung.beleg.sha256}`}>
                        Prüfsumme {rechnung.beleg.sha256.slice(0, 12)}…
                      </span>
                    </>
                  )}
                </p>
              )}
              {rechnung.beleg.pdfa_verfuegbar && (
                <Button
                  onClick={_openBelegPdfa}
                  variant="link"
                  size="xs"
                  className="h-auto p-0"
                  title="GoBD-konforme PDF/A-3-Version öffnen"
                >
                  ✓ PDF/A-3 (GoBD-Archiv)
                </Button>
              )}
            </div>
          ) : (
            <label className="flex items-center gap-2 cursor-pointer text-sm text-muted-foreground bg-muted/50 rounded-lg px-3 py-2.5 border border-dashed border-input hover:border-blue-400 dark:hover:border-blue-500 transition-colors">
              <span>📎</span>
              <span>{belegUploadMutation.isPending ? 'Wird hochgeladen…' : 'PDF oder Bild anhängen'}</span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/tiff"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) belegUploadMutation.mutate(f)
                  e.target.value = ''
                }}
                disabled={belegUploadMutation.isPending}
              />
            </label>
          )}
          {belegFehler && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-1">{belegFehler}</p>
          )}
        </InstrumentModule>}

        {/* ZUGFeRD-Anhänge – rechnungsbegleitende Dokumente, nur bei Entwürfen (Issue #383) */}
        {zeigZugferdAnhaenge && <InstrumentModule variant="table-compact" eyebrow="ZUGFeRD-Anhänge">
          <div className="space-y-1.5">
            {zugferdAnhaenge.map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 bg-muted/50 rounded-lg px-3 py-2">
                <span className="text-sm text-foreground truncate" title={a.beleg.original_name}>
                  📎 {a.beleg.original_name}
                </span>
                <Button
                  onClick={() => zugferdAnhangDeleteMutation.mutate(a.id)}
                  disabled={zugferdAnhangDeleteMutation.isPending}
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Anhang entfernen"
                  className="shrink-0 text-destructive"
                  title="Anhang entfernen"
                >
                  🗑
                </Button>
              </div>
            ))}
            <label className="flex items-center gap-2 cursor-pointer text-sm text-muted-foreground bg-muted/50 rounded-lg px-3 py-2.5 border border-dashed border-input hover:border-blue-400 dark:hover:border-blue-500 transition-colors">
              <span>📎</span>
              <span>{zugferdAnhangUploadMutation.isPending ? 'Wird hochgeladen…' : 'Dokument anhängen (z. B. Stundennachweis, Vertrag)'}</span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/tiff"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) zugferdAnhangUploadMutation.mutate(f)
                  e.target.value = ''
                }}
                disabled={zugferdAnhangUploadMutation.isPending}
              />
            </label>
          </div>
          {zugferdAnhangFehler && (
            <p className="text-xs text-red-600 dark:text-red-400 mt-1">{zugferdAnhangFehler}</p>
          )}
        </InstrumentModule>}
      </div>

      {/* Aktionen */}
      <div className="p-5 border-t border-border space-y-2">
        {(hatZahlungsoption || kannAlsVersendetMarkieren) && (
          <div className="flex flex-wrap items-center gap-2">
            {hatZahlungsoption && (
              <FunSlider
                key={zahlungSliderKey}
                className="min-w-56 flex-1"
                label={zahlungLabel}
                hint="Bis zum Ende schieben oder Enter drücken, dann den Betrag bestätigen"
                pendingLabel="Zahlung wird erfasst…"
                successLabel="Zahlung erfasst"
                errorLabel="Keine Zahlung erfasst"
                onConfirm={() => new Promise<void>((resolve, reject) => {
                  zahlungAusgangRef.current = { resolve, reject }
                  setZahlungsDialog(true)
                })}
              />
            )}
            {kannAlsVersendetMarkieren && (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className={hatZahlungsoption ? undefined : 'w-full'}
                loading={versendetMutation.isPending}
                onClick={() => versendetMutation.mutate()}
                title="Für Rechnungen, die auf einem anderen Weg rausgingen (z. B. Post, Portal, persönlich übergeben)"
              >
                <HugeiconsIcon icon={SentIcon} size={16} />
                Als versendet markieren
              </Button>
            )}
          </div>
        )}
        {rechnung.ist_entwurf && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={onEdit} variant="outline" size="lg">
                <HugeiconsIcon icon={PencilEdit02Icon} size={16} />
                Bearbeiten
              </Button>
              <Button onClick={onDelete} variant="destructive" size="lg">
                <HugeiconsIcon icon={Delete02Icon} size={16} />
                Entwurf löschen
              </Button>
            </div>
            <FunSlider
              key={finalisierSliderKey}
              className="w-full"
              label="Zum Finalisieren schieben"
              hint="Bis zum Ende schieben oder Enter drücken"
              pendingLabel="Wird finalisiert…"
              successLabel="Finalisiert"
              errorLabel="Nicht finalisiert"
              onConfirm={finalisieren}
            />
          </>
        )}
      </div>

      {zahlungsDialog && (
        <ZahlungsDialog
          rechnung={rechnung}
          offeneMahngebuehr={offeneMahngebuehr}
          onClose={() => {
            setZahlungsDialog(false)
            zahlungAusgangRef.current?.reject(new Error('abgebrochen'))
            zahlungAusgangRef.current = null
            // Nach dem Abbruch den Slider zurücksetzen, sobald er den Fehler gezeigt hat
            setTimeout(() => setZahlungSliderKey((k) => k + 1), 1600)
          }}
          onSuccess={(result) => {
            setZahlungsDialog(false)
            zahlungAusgangRef.current?.resolve()
            zahlungAusgangRef.current = null
            onZahlungErfasst?.(result.rechnung)
          }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Einheit-Combo (Select + Freitext-Fallback)
// ---------------------------------------------------------------------------

const EINHEITEN = ['Stück', 'Pack', 'Set', 'Lizenz', 'Stunde', 'Tag', 'Monat', 'Pauschal', 'km', 'm²']

function EinheitZelle({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const istBekannt = EINHEITEN.includes(value)
  const [freitext, setFreitext] = useState(!istBekannt)

  // Wenn der Wert von außen auf einen bekannten zurückgesetzt wird (z.B. Formular-Reset) -
  // State beim Prop-Wechsel direkt im Rendern anpassen statt per Effekt (kein Zusatz-Render)
  const [vorherigerWert, setVorherigerWert] = useState(value)
  if (value !== vorherigerWert) {
    setVorherigerWert(value)
    if (EINHEITEN.includes(value)) setFreitext(false)
  }

  if (freitext) {
    return (
      <div className="flex items-center gap-0.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full border-0 outline-none bg-transparent text-slate-700 dark:text-slate-200 min-w-0"
          placeholder="Einheit"
        />
        <Button
          type="button"
          title="Zur Liste zurück"
          onClick={() => { setFreitext(false); onChange('Stück') }}
          aria-label="Zur Liste zurück"
          variant="ghost-muted"
          size="icon-xs"
          className="shrink-0"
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
        if (e.target.value === '__freitext__') {
          setFreitext(true)
          onChange('')
        } else {
          onChange(e.target.value)
        }
      }}
      className="w-full border-0 outline-none bg-transparent text-slate-700 dark:text-slate-200 cursor-pointer"
    >
      {EINHEITEN.map((e) => <option key={e} value={e}>{e}</option>)}
      <option value="__freitext__">Freitext…</option>
    </SelectFeld>
  )
}


// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Rechnungs-Formular
// ---------------------------------------------------------------------------

type Positionszeile = {
  beschreibung: string
  menge: string
  einheit: string
  netto: string
  ust_satz: string
  rabatt_prozent?: string
  artikel_id?: number
  kategorie_id?: string  // nur Eingang, per-Position-Kategorie
  differenzbesteuerung?: boolean
  art_lager_aktiv?: boolean
  art_bestand?: string
  art_minusbestand_erlaubt?: boolean
  art_typ?: ArtikelTyp  // Artikel-Typ (artikel/dienstleistung/fremdleistung) - fuer ig.Lieferung/Reverse-Charge-Erkennung
  abschlag_rechnung_id?: number  // Issue #419: markiert eine automatisch generierte Abzugszeile
  leistungsdatum?: string  // Issue #594: Leistungsdatum der Position (JJJJ-MM-TT)
  leistung_von_abschlag_id?: number  // Issue #419: markiert eine aus der Abschlagsrechnung übernommene Leistungsposition (nur Frontend, verhindert doppeltes Übernehmen - wird nicht ans Backend gesendet)
}

const leerPosition = (defaultUst = '19'): Positionszeile => ({
  beschreibung: '',
  menge: '1',
  einheit: '',
  netto: '',
  ust_satz: defaultUst,
  rabatt_prozent: '',
  artikel_id: undefined,
  kategorie_id: undefined,
  differenzbesteuerung: false,
})

function RechnungForm({
  typ,
  initial,
  prefillFromAnalyse,
  initialDokumentTyp,
  vorKundeId,
  onSave,
  onCancel,
}: {
  typ: 'eingang' | 'ausgang'
  initial?: Rechnung
  prefillFromAnalyse?: AnalyseErgebnis
  initialDokumentTyp?: 'Lieferschein' | 'Abschlagsrechnung'
  vorKundeId?: string
  onSave: (data: RechnungCreate) => void | Promise<unknown>
  onCancel: () => void
}) {
  const pf = prefillFromAnalyse?.felder
  const pfRing = (key: string) => pf?.konfidenz?.[key] === 'warnung' ? 'ring-2 ring-amber-400 rounded-lg' : ''
  const [zeigeValidierung, setZeigeValidierung] = useState(false)
  const [entwurfLaeuft, setEntwurfLaeuft] = useState(false)
  const fehlerRing = (fehlt: boolean) => (zeigeValidierung && fehlt) ? 'ring-2 ring-red-500 rounded-lg' : ''
  const formatLabel: Record<string, string> = {
    zugferd: 'ZUGFeRD', xrechnung: 'XRechnung', pdf: 'PDF', unbekannt: 'Unbekannt', xml: 'XML',
  }
  const { data: kunden } = useQuery({ queryKey: ['kunden'], queryFn: getKunden })
  const { data: lieferanten } = useQuery({ queryKey: ['lieferanten'], queryFn: getLieferanten })
  const { data: kategorien } = useQuery({ queryKey: ['kategorien', 'aktiv'], queryFn: () => getKategorien(true) })
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen, staleTime: 1000 * 60 * 10 })
  const { data: ustSaetze = [] } = useQuery({ queryKey: ['ust-saetze'], queryFn: getUstSaetze, staleTime: 1000 * 60 * 10 })
  const [katModus, setKatModus] = useState<KontorahmenModus>(getKontorahmenModus)
  useEffect(() => {
    const h = (e: StorageEvent) => { if (e.key === KONTORAHMEN_LS_KEY) setKatModus((e.newValue ?? '') as KontorahmenModus) }
    window.addEventListener('storage', h)
    return () => window.removeEventListener('storage', h)
  }, [])

  const istKleinunternehmer = unternehmen?.ist_kleinunternehmer ?? false
  // §19 UStG betrifft nur die eigenen Ausgangsrechnungen - bei einer Eingangsrechnung ist der
  // USt-Satz des Lieferanten real, nur der Vorsteuerabzug entfällt (Issue #397).
  const sperreUstAufNull = istKleinunternehmer && typ === 'ausgang'
  const aktiveSaetze = ustSaetze.filter((s) => s.ist_aktiv)
  const defaultUstGlobal = sperreUstAufNull
    ? '0'
    : (ustSaetze.find((s) => s.ist_default)?.satz
        ? String(parseFloat(ustSaetze.find((s) => s.ist_default)!.satz))
        : '19')

  const [rechnungsnummer, setRechnungsnummer] = useState(initial?.rechnungsnummer ?? '')
  const [datum, setDatum] = useState(pf?.datum ?? initial?.datum ?? heuteIso())
  const [leistungVon, setLeistungVon] = useState(initial?.leistung_von ?? initial?.datum ?? pf?.datum ?? heuteIso())
  const [leistungBis, setLeistungBis] = useState(initial?.leistung_bis ?? '')
  const [leistungManuell, setLeistungManuell] = useState(
    !!(initial?.leistung_von && initial.leistung_von !== initial.datum)
  )
  const [leistungZeitraum, setLeistungZeitraum] = useState(!!(initial?.leistung_bis))
  const zahlungsziel = unternehmen?.standard_zahlungsziel ?? 14
  const [skontoProzent, setSkontoProzent] = useState<string>(
    initial?.skonto_prozent != null ? String(initial.skonto_prozent) : ''
  )
  const [skontoTage, setSkontoTage] = useState<string>(
    initial?.skonto_tage != null ? String(initial.skonto_tage) : ''
  )
  const [rechnungRabattModus, setRechnungRabattModus] = useState<'prozent' | 'betrag'>(
    initial?.rabatt_betrag && parseFloat(String(initial.rabatt_betrag)) > 0 ? 'betrag' : 'prozent'
  )
  const [rechnungRabatt, setRechnungRabatt] = useState<string>(
    initial?.rabatt_betrag && parseFloat(String(initial.rabatt_betrag)) > 0
      ? String(parseFloat(String(initial.rabatt_betrag)))
      : initial?.rabatt_prozent && parseFloat(String(initial.rabatt_prozent)) > 0
        ? String(parseFloat(String(initial.rabatt_prozent)))
        : ''
  )
  const [faelligAm, setFaelligAm] = useState(() => {
    if (pf?.faellig_am) return pf.faellig_am
    if (initial?.faellig_am) return initial.faellig_am
    if (initial) return ''
    if (prefillFromAnalyse) return ''  // Import ohne Fälligkeit → leer lassen
    // Standard-Zahlungsziel explizit 0 = in den Einstellungen deaktiviert (kein eigenes
    // Ein/Aus-Feld dafür vorhanden) - dann keine Fälligkeit vorschlagen statt "fällig heute"
    // (0 Tage), siehe Issue #411. undefined/null (nie gespeichert) fällt weiterhin auf 14.
    if (unternehmen?.standard_zahlungsziel === 0) return ''
    const d = new Date(heuteIso())
    d.setDate(d.getDate() + (unternehmen?.standard_zahlungsziel ?? 14))
    return d.toISOString().slice(0, 10)
  })
  const [partnerId, setPartnerId] = useState<string>(
    typ === 'ausgang'
      ? String(initial?.kunde_id ?? vorKundeId ?? '')
      : String(initial?.lieferant_id ?? '')
  )
  const [partnerFreitext, setPartnerFreitext] = useState(
    pf?.lieferant_name ?? initial?.partner_freitext ?? ''
  )
  // Issue #438: erkannte Lieferantenadresse aus dem Import vorbelegen ("Musterweg 12a" → Straße + Nr.)
  const pfStrasse = (() => {
    const s = pf?.lieferant_strasse?.trim() ?? ''
    const m = s.match(/^(.*?\D)\s*(\d+\s*[a-zA-Z]?(?:\s*[-/]\s*\d+\s*[a-zA-Z]?)?)$/)
    return m && !/^postfach/i.test(s) ? [m[1].trim(), m[2].replace(/\s+/g, '')] : [s, '']
  })()
  const [partnerStrasse, setPartnerStrasse] = useState(initial?.partner_strasse ?? pfStrasse[0])
  const [partnerHausnummer, setPartnerHausnummer] = useState(initial?.partner_hausnummer ?? pfStrasse[1])
  const [partnerPlz, setPartnerPlz] = useState(initial?.partner_plz ?? pf?.lieferant_plz ?? '')
  const [partnerOrt, setPartnerOrt] = useState(initial?.partner_ort ?? pf?.lieferant_ort ?? '')
  const [partnerLand, setPartnerLand] = useState(initial?.partner_land ?? '')
  const [kategorieId, setKategorieId] = useState<string>(String(initial?.kategorie_id ?? ''))
  const [showNeuKategorieForm, setShowNeuKategorieForm] = useState(false)
  const [showNeuLieferant, setShowNeuLieferant] = useState(false)
  const [showNeuKunde, setShowNeuKunde] = useState(false)
  const [showNeuArtikel, setShowNeuArtikel] = useState(false)
  const [notizen, setNotizen] = useState(initial?.notizen ?? '')
  const [einleitungstext, setEinleitungstext] = useState(initial?.einleitungstext ?? '')
  const [schlusstext, setSchlusstext] = useState(initial?.schlusstext ?? '')
  const [externeBelegnr, setExterneBelegnr] = useState(pf?.externe_belegnr ?? initial?.externe_belegnr ?? '')
  const [kundenBestellnummer, setKundenBestellnummer] = useState(initial?.kunden_bestellnummer ?? '')
  const [bemerkungErechnung, setBemerkungErechnung] = useState(initial?.bemerkung_erechnung ?? '')
  const [paketId, setPaketId] = useState(initial?.dokumentenpaket_id?.toString() ?? '')
  const { data: pakete } = useQuery({ queryKey: ['dokumentenpakete'], queryFn: getDokumentenPakete, enabled: typ === 'ausgang' })
  const [externErstellt, setExternErstellt] = useState(false)
  const [positionen, setPositionen] = useState<Positionszeile[]>(() => {
    if (prefillFromAnalyse?.positionen?.length) {
      return prefillFromAnalyse.positionen.map((p) => ({
        beschreibung: p.artikel_nr ? `${p.artikel_nr} ${p.beschreibung}` : p.beschreibung,
        menge: String(parseFloat(p.menge)),
        einheit: p.einheit || 'Stück',
        netto: p.netto,
        ust_satz: p.ust_satz,
      }))
    }
    if (initial?.positionen?.length) {
      return initial.positionen.map((p) => ({
        beschreibung: p.beschreibung,
        menge: String(parseFloat(p.menge)),
        einheit: p.einheit,
        // p.netto = Original-Einzelpreis vor Rabatt, so wie ursprünglich eingegeben - Bedeutung
        // (Netto oder Brutto) richtet sich nach initial.eingabemodus. Kein eigener Umrechnungs-
        // schritt mehr (Issue #332: Formular zeigt nur noch, was gespeichert ist).
        netto: Math.abs(parseFloat(p.netto)).toFixed(2).replace('.', ','),  // abs() für alte Gutschrift-Einträge
        ust_satz: String(parseFloat(p.ust_satz)),
        rabatt_prozent: p.rabatt_prozent && parseFloat(p.rabatt_prozent) > 0 ? String(parseFloat(p.rabatt_prozent)) : '',
        artikel_id: p.artikel_id ?? undefined,
        kategorie_id: p.kategorie_id != null ? String(p.kategorie_id) : undefined,
        differenzbesteuerung: p.differenzbesteuerung ?? false,
        art_typ: (p.artikel_typ as ArtikelTyp | null) ?? undefined,
        leistungsdatum: p.leistungsdatum ?? '',
      }))
    }
    // Plain-PDF-Prefill: Brutto/Netto-Betrag und USt-Satz aus Texterkennung vorfüllen
    const pos = leerPosition(pf?.ust_satz ?? defaultUstGlobal)
    if (pf?.gesamt_brutto) pos.netto = pf.gesamt_brutto
    else if (pf?.gesamt_netto) pos.netto = pf.gesamt_netto
    return [pos]
  })
  // Während der Bearbeitung den vollen eingegebenen/exakten Wert zeigen, sonst gerundet auf
  // 2 Nachkommastellen (nur die Anzeige - der Wert selbst bleibt für die Berechnung exakt).
  const [editingPreisIdx, setEditingPreisIdx] = useState<number | null>(null)
  const [eingabeModus, setEingabeModus] = useState<'netto' | 'brutto'>(
    initial?.eingabemodus
      ? initial.eingabemodus
      : prefillFromAnalyse?.positionen_modus === 'brutto'
        ? 'brutto'
        : prefillFromAnalyse?.positionen?.length
          ? 'netto'
          : pf?.gesamt_netto && !pf?.gesamt_brutto ? 'netto' : 'brutto'
  )
  const dokumentTyp: 'Rechnung' | 'Lieferschein' | 'Abschlagsrechnung' =
    (initial?.dokument_typ === 'Lieferschein' ? 'Lieferschein'
      : initial?.dokument_typ === 'Abschlagsrechnung' ? 'Abschlagsrechnung'
      : initialDokumentTyp) ?? 'Rechnung'
  const [lieferadresseId, setLieferadresseId] = useState<string>(
    initial?.lieferadresse_id ? String(initial.lieferadresse_id) : ''
  )
  // Issue #495: Rechnungsadresse (Filiale statt Stammanschrift) bei Rechnung/Abschlag – der
  // Lieferschein trägt den Wert aus Angebot/Auftrag nur zur Rechnung weiter
  const [empfaengerId, setEmpfaengerId] = useState<string>(
    initial?.empfaenger_adresse_id ? String(initial.empfaenger_adresse_id) : ''
  )
const kundeIdNum = partnerId ? parseInt(partnerId) : null
  const { data: lieferadressen = [] } = useQuery({
    queryKey: ['lieferadressen', kundeIdNum],
    queryFn: () => getLieferadressen(kundeIdNum!),
    enabled: dokumentTyp === 'Lieferschein' && !!kundeIdNum,
  })

  // Standard-Lieferadresse vorauswählen, wenn nicht bereits explizit gesetzt
  useEffect(() => {
    if (initial?.lieferadresse_id || lieferadresseId) return
    const standard = lieferadressen.find(la => la.ist_standard)
    if (standard) setLieferadresseId(String(standard.id))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lieferadressen])

  // Issue #419 Phase 2: offene Abschlagsrechnungen des gewählten Kunden, zur Verrechnung in
  // dieser Schlussrechnung - nur bei normalen Ausgangsrechnungen, nicht bei Lieferschein o.ä.
  // Leistungszeitraum nur übergeben, wenn er für DIESE Rechnung bewusst gesetzt wurde (nicht der
  // reine Default "= Rechnungsdatum") - ein Kunde kann mehrere parallele Projekte mit je eigenem
  // Abschlag/Schlussrechnung-Zyklus haben, sonst würde der Picker alle offenen Abschläge dieses
  // Kunden zeigen, auch aus einem völlig anderen Projekt.
  const hatEigenenLeistungszeitraum = leistungManuell || leistungZeitraum
  const { data: offeneAbschlaege = [] } = useQuery({
    queryKey: ['offene-abschlaege', kundeIdNum, hatEigenenLeistungszeitraum ? leistungVon : null, hatEigenenLeistungszeitraum ? leistungBis : null],
    queryFn: () => getOffeneAbschlaege(
      kundeIdNum!,
      hatEigenenLeistungszeitraum ? leistungVon : undefined,
      hatEigenenLeistungszeitraum ? leistungBis : undefined,
    ),
    enabled: dokumentTyp === 'Rechnung' && typ === 'ausgang' && !!kundeIdNum && !!unternehmen?.abschlagsrechnungen_aktiv,
  })
  const verrechneteAbschlagIds = new Set(
    positionen.filter(p => p.abschlag_rechnung_id).map(p => p.abschlag_rechnung_id!)
  )

  function abschlagVerrechnen(abschlag: OffenerAbschlag) {
    // Issue #419 Phase 2b: der Abzug richtet sich nach dem TATSÄCHLICH GEZAHLTEN Betrag
    // (abschlag.bezahlt_je_satz, vom Backend bereits korrekt je USt-Satz verteilt), nicht nach
    // dem Rechnungsbetrag der Abschlagsrechnung - deckt Unter- und Überzahlung einheitlich ab.
    const beschreibung = `Abzgl. Abschlagsrechnung ${abschlag.rechnungsnummer} vom ${formatDatum(abschlag.datum)}`
    // bezahlt_je_satz kennt nur Satz + Betrag, keine Einheit (ist über Satz-Gruppen hinweg
    // aggregiert) - die Einheit der Abschlagsrechnung selbst übernehmen (im Regelfall eine
    // einzige Position/Einheit pro Abschlagsrechnung).
    const einheit = abschlag.positionen[0]?.einheit || ''
    const jeSatz = abschlag.bezahlt_je_satz ?? []
    const neuePositionen: Positionszeile[] = jeSatz.length > 0
      ? jeSatz.map(({ ust_satz, brutto }) => {
          const satzNum = parseFloat(ust_satz)
          const nettoWert = satzNum > 0 ? parseFloat(brutto) * 100 / (100 + satzNum) : parseFloat(brutto)
          return {
            beschreibung,
            menge: '-1',
            einheit,
            netto: eingabeModus === 'brutto' ? brutto : String(nettoWert),
            ust_satz,
            abschlag_rechnung_id: abschlag.id,
          }
        })
      // Noch gar nicht bezahlte Abschlagsrechnung: kein Abzug (nichts gezahlt, nichts zu
      // verrechnen), aber trotzdem eine Markierungs-Position mit menge=0, damit die
      // Abschlagsrechnung über abschlag_rechnung_id als verrechnet erkannt wird und nicht
      // nochmal in einer anderen Schlussrechnung ausgewählt werden kann.
      : [{
          beschreibung: `${beschreibung} (noch nicht bezahlt)`,
          menge: '0',
          einheit,
          netto: '0',
          ust_satz: defaultUstGlobal,
          abschlag_rechnung_id: abschlag.id,
        }]

    // Issue #419: Original-Position(en) DIESER Abschlagsrechnung als Ausgangspunkt für die
    // tatsächliche Leistung übernehmen (Nutzer-Erwartung) - bei unverändertem Projektumfang
    // entspricht die Schlussrechnung genau dem, was ursprünglich per Abschlag abgerechnet
    // wurde; frei editierbar. leistung_von_abschlag_id markiert die Herkunft (nur Frontend) -
    // verhindert, dass dieselbe Abschlagsrechnung beim erneuten An-/Abwählen doppelt übernommen
    // wird, erlaubt aber JEDER weiteren, anderen Abschlagsrechnung ihre eigene Leistung
    // beizutragen (z.B. zweite Abschlagsrechnung zu einem bereits befüllten Entwurf).
    const bereitsUebernommen = positionen.some(p => p.leistung_von_abschlag_id === abschlag.id)
    const leistungsPositionen: Positionszeile[] = bereitsUebernommen ? [] : abschlag.positionen.map(pos => ({
      beschreibung: pos.beschreibung,
      menge: pos.menge,
      einheit: pos.einheit,
      netto: pos.netto,
      ust_satz: pos.ust_satz,
      leistung_von_abschlag_id: abschlag.id,
    }))
    // Die leere Default-Zeile (noch unberührter Entwurf) entfernen statt danebenzustellen,
    // sonst bleibt eine leere Positionszeile neben der übernommenen Leistung übrig.
    setPositionen(prev => [
      ...prev.filter(p => p.beschreibung.trim() || p.netto.trim()),
      ...leistungsPositionen,
      ...neuePositionen,
    ])
  }

  function abschlagEntfernen(abschlagId: number) {
    setPositionen(prev => prev.filter(p => p.abschlag_rechnung_id !== abschlagId))
  }

  // Netto-Modus automatisch aktivieren wenn Firmenkunde gewählt wird (B2B)
  useEffect(() => {
    if (typ !== 'ausgang' || !!initial || !partnerId) return
    const kunde = kunden?.find(k => k.id === parseInt(partnerId))
    if (!kunde?.firmenname?.trim()) return
    const preiseNochLeer = positionen.every(p => !p.netto.trim())
    if (preiseNochLeer) setEingabeModus('netto')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId, kunden])

  // Schnellmodus: einfache Betragseingabe für Eingangsrechnungen
  // Standard ist aufgeschlüsselter Modus – Schnellmodus nur bei Bearbeitung bestehender 1-Positions-Rechnungen
  const [schnellmodus, setSchnellmodus] = useState(
    typ === 'eingang' &&
    !!initial && initial.positionen.length <= 1 &&
    (prefillFromAnalyse?.positionen?.length ?? 0) <= 1
  )

  const partnerListe = typ === 'ausgang' ? (kunden ?? []) : (lieferanten ?? [])
  const ausgewaehlterKunde = typ === 'ausgang' && !!partnerId
    ? kunden?.find((k) => String(k.id) === partnerId)
    : undefined
  const ausgewaehlterKundeGesperrt = !!ausgewaehlterKunde?.mahnung_gesperrt
  const ausgewaehlterKundeWarnung = !ausgewaehlterKundeGesperrt && !!ausgewaehlterKunde?.mahnung_warnung

  // Lieferant aus Analyse-Prefill setzen:
  // 1. Backend-Vorschlag (lieferant_vorschlaege[0]) hat Vorrang – das Backend normalisiert
  //    OCR-Artefakte (z.B. "GimbH" → GmbH) bereits korrekt per Fuzzy-Matching.
  // 2. Fallback: einfacher includes()-Vergleich über den erkannten Namen.
  useEffect(() => {
    if (!prefillFromAnalyse || !lieferanten?.length) return

    // Backend-Vorschlag direkt übernehmen (beste Qualität)
    const vorschlagId = prefillFromAnalyse.lieferant_vorschlaege?.[0]?.id
    if (vorschlagId) {
      const found = lieferanten.find((l) => l.id === vorschlagId)
      if (found) {
        setPartnerId(String(found.id))
        setPartnerFreitext('')
        return
      }
    }

    // Fallback: einfacher Namensvergleich
    if (!pf?.lieferant_name) return
    const name = pf.lieferant_name.toLowerCase()
    const match = lieferanten.find(
      (l) => (l.firmenname || `${l.vorname ?? ''} ${l.nachname ?? ''}`).toLowerCase().includes(name)
        || name.includes((l.firmenname || '').toLowerCase())
    )
    if (match?.id) {
      setPartnerId(String(match.id))
      setPartnerFreitext('')
    }
  }, [lieferanten])

  // Default-Kategorie vorwählen (nur neue Rechnung, nicht beim Bearbeiten)
  useEffect(() => {
    if (!kategorien || initial) return
    if (typ === 'ausgang') {
      // Issue #367: "Kleinunternehmer-Einnahmen" existiert seit Commit c8ce4d5 nicht mehr
      // (Duplikat entfernt zugunsten von "Betriebseinnahmen (0%)") - Referenz hier nie
      // nachgezogen, dadurch bekam eine neue Ausgangsrechnung für Kleinunternehmer nie eine
      // Default-Kategorie vorausgewählt.
      const defaultName = istKleinunternehmer ? 'Betriebseinnahmen (0%)' : 'Betriebseinnahmen'
      const kat = kategorien.find((k) => k.name === defaultName)
      if (kat) setKategorieId(String(kat.id))
    }
    // Eingang: keine Default-Kategorie (zu vielfältig)
  }, [kategorien, istKleinunternehmer, typ, initial])

  // Skonto aus Kunde/Unternehmen vorbelegen (nur neue Ausgangsrechnungen)
  useEffect(() => {
    if (initial || typ !== 'ausgang') return
    if (partnerId && kunden) {
      const k = kunden.find((c) => String(c.id) === partnerId)
      if (k && k.skonto_prozent != null) {
        setSkontoProzent(String(k.skonto_prozent))
        setSkontoTage(String(k.skonto_tage ?? ''))
        return
      }
    }
    if (unternehmen?.standard_skonto_prozent != null) {
      setSkontoProzent(String(unternehmen.standard_skonto_prozent))
      setSkontoTage(String(unternehmen.standard_skonto_tage ?? ''))
    } else {
      setSkontoProzent('')
      setSkontoTage('')
    }
  }, [partnerId, kunden, unternehmen, initial, typ])

  // Reverse Charge (§13b UStG, Dienstleistung) und innergemeinschaftliche Lieferung (§4 Nr. 1b
  // UStG, Ware) an EU-Unternehmer - schließen sich gegenseitig aus, ein Rechnungs-weites Flag
  // kann keine gemischte Ware+Dienstleistungs-Rechnung abbilden (Issue #316: bei echtem Mischfall
  // zwei Rechnungen erstellen). Die Kundendaten-Bedingung ist für beide identisch; ob es sich um
  // Ware oder Dienstleistung handelt, wird aus dem Artikel-Typ der Positionen abgeleitet
  // (art_typ) - bei gemischten oder fehlenden Artikeldaten wird keines der beiden vorgeschlagen.
  // Auto-Vorschlag nur bei neuen Ausgangsrechnungen und solange die Nutzerin keines der beiden
  // Häkchen selbst angefasst hat - danach hat die manuelle Wahl Vorrang (kein stilles
  // Zurücksetzen beim Wechseln von Kunde/Positionen, analog zu Issue #309).
  const [istReverseCharge, setIstReverseCharge] = useState(initial?.ist_reverse_charge ?? false)
  const [istEuLieferung, setIstEuLieferung] = useState(initial?.ist_eu_lieferung ?? false)
  const [istDrittlandLeistung, setIstDrittlandLeistung] = useState(initial?.ist_drittland_leistung ?? false)
  const [istAusfuhrlieferung, setIstAusfuhrlieferung] = useState(initial?.ist_ausfuhrlieferung ?? false)
  const [sonderfallManuell, setSonderfallManuell] = useState(false)
  // Issue #492: steuerfreie Leistung nach § 4 UStG - bei neuen Rechnungen vorbelegt, wenn in den
  // Stammdaten ein Befreiungsgrund steht (Unternehmensdaten laden asynchron → per Effekt)
  const [steuerfrei4, setSteuerfrei4] = useState<boolean>(initial?.steuerfrei_4 ?? false)
  const [steuerfrei4Manuell, setSteuerfrei4Manuell] = useState(false)
  const befreiung4 = STEUERBEFREIUNGEN_4.find((s) => s.wert === unternehmen?.steuerbefreiung_4)
  useEffect(() => {
    if (initial || steuerfrei4Manuell || typ !== 'ausgang' || dokumentTyp === 'Lieferschein') return
    setSteuerfrei4(!!befreiung4)
  }, [befreiung4, initial, steuerfrei4Manuell, typ, dokumentTyp])
  // Checkboxen nur einblenden wenn Kunde + Unternehmen überhaupt für ig. Lieferung/Reverse
  // Charge in Frage kommen (gültige USt-IdNr. beidseitig, Kunde in anderem EU-Land) - sonst
  // sehen Nutzer:innen ohne EU-Geschäft zwei Häkchen die sie nie brauchen (Issue #316-Feedback).
  // Ausnahme: ist eines der Flags bereits aktiv (z.B. Kunde nachträglich geändert), bleibt es
  // sichtbar, damit man es sieht/abwählen kann statt dass es "unsichtbar" aktiv bleibt.
  const kunde = kunden?.find((k) => String(k.id) === partnerId)
  const kundeEuFaehig = !!(
    unternehmen?.ust_idnr?.trim() &&
    !istKleinunternehmer &&
    kunde?.ust_idnr?.trim() &&
    kunde.land && kunde.land !== 'DE' && istEuLand(kunde.land)
  )
  // Drittland-Dienstleistung (§3a Abs. 2 UStG, Issue #315): anders als bei EU keine USt-IdNr./
  // VIES-Prüfung möglich - stattdessen genügt die im Kundenstamm hinterlegte ausländische
  // Steuer-/Unternehmens-ID (steuernummer_ausland) als Signal "Kunde ist Unternehmer".
  const kundeDrittlandFaehig = !!(
    !istKleinunternehmer &&
    kunde?.steuernummer_ausland?.trim() &&
    kunde.land && kunde.land !== 'DE' && !istEuLand(kunde.land)
  )
  // Ausfuhrlieferung (§4 Nr. 1a i.V.m. §6 UStG, Issue #323): anders als bei der Drittland-
  // Dienstleistung gilt hier KEINE Unternehmer-Voraussetzung - auch Privatkunden im Drittland
  // koennen steuerfrei beliefert werden, daher hier kein steuernummer_ausland-Erfordernis.
  const kundeAusfuhrFaehig = !!(
    !istKleinunternehmer &&
    kunde?.land && kunde.land !== 'DE' && !istEuLand(kunde.land)
  )
  // Drittland-Hinweis bei Eingangsrechnungen (Issue #315-Folgethema): kein automatisches
  // Umschalten der Kategorie (aus dem Land allein lässt sich nicht ableiten ob USt im
  // Kaufpreis steckt, z.B. Amazon/Ebay-IOSS vs. Alibaba-Direktimport) - nur ein Hinweis,
  // solange noch eine der unspezifischen Standard-Wareneinkauf-Kategorien gewählt ist.
  const lieferant = lieferanten?.find((l) => String(l.id) === partnerId)
  const lieferantLand = typ === 'eingang' ? (partnerId ? lieferant?.land : partnerLand) : undefined
  const lieferantDrittland = !!(lieferantLand && lieferantLand !== 'DE' && !istEuLand(lieferantLand))
  const positionenMitUnspezifischerKat = positionen.some((p) => {
    if (!p.beschreibung.trim()) return false
    if (!p.kategorie_id) return true
    const kat = (kategorien ?? []).find((k) => String(k.id) === p.kategorie_id)
    return !!kat && ['Wareneinkauf', 'Wareneinkauf (7%)', 'Wareneinkauf Nicht-EU'].includes(kat.name)
  })
  const zeigeDrittlandHinweis = typ === 'eingang' && lieferantDrittland && positionenMitUnspezifischerKat
  // EU-Hinweis (Issue #325): Pendant zum Drittland-Hinweis. Auch hier kein Auto-Switch -
  // ob der ig. Erwerb (Wareneinkauf EU) zutrifft, hängt zusätzlich von der USt-IdNr des
  // Lieferanten ab, die nur bei einem Stammdatensatz bekannt ist (Freitext-Modus: unklar).
  const lieferantEuLand = !!(lieferantLand && lieferantLand !== 'DE' && istEuLand(lieferantLand))
  const lieferantUstIdnr = partnerId ? lieferant?.ust_idnr?.trim() : undefined
  const zeigeEuHinweis = typ === 'eingang' && lieferantEuLand && positionenMitUnspezifischerKat
  // Warnung: Zoll/Einfuhrumsatzsteuer-Position gemeinsam mit einer andersartigen Position
  // auf derselben Rechnung. Die Zahlungsbuchung gruppiert Positionen nur nach USt-Satz, nicht
  // nach Kategorie (außer bei §25a-Mischrechnungen) - bei gleichem Satz (meist 0 %) würde die
  // Einfuhr-Position sonst stillschweigend unter der anderen Kategorie mitgebucht und ihr
  // Betrag ginge unter. Zoll/DHL gehört ohnehin auf eine eigene Rechnung (eigener Lieferant).
  const ZOLL_EINFUHR_KAT_NAMEN = new Set(['Zoll / Einfuhrabgaben', 'Einfuhrumsatzsteuer (Zoll/DHL)'])
  const zeigeZollMischWarnung = (() => {
    if (typ !== 'eingang') return false
    const befuellte = positionen.filter((p) => p.beschreibung.trim() && p.kategorie_id)
    const zollPositionen = befuellte.filter((p) => {
      const kat = (kategorien ?? []).find((k) => String(k.id) === p.kategorie_id)
      return !!kat && ZOLL_EINFUHR_KAT_NAMEN.has(kat.name)
    })
    if (zollPositionen.length === 0) return false
    return befuellte.some((p) =>
      !zollPositionen.includes(p) &&
      zollPositionen.some((zp) => zp.ust_satz === p.ust_satz && zp.kategorie_id !== p.kategorie_id)
    )
  })()
  // Issue #464: Steuerfall der letzten Rechnung dieses Kunden - bei Freitext-Positionen (kein
  // Artikel-Typ, aus dem Ware/Dienstleistung ableitbar wäre) wird er übernommen, damit man ihn
  // nicht bei jeder Rechnung neu anhaken muss. Bewusst kein eigenes Feld im Kundenstamm.
  const { data: letzterSteuerfall } = useQuery({
    queryKey: ['letzter-steuerfall', partnerId],
    queryFn: () => getLetzterSteuerfall(parseInt(partnerId)),
    enabled: typ === 'ausgang' && !initial && !!partnerId,
    staleTime: 1000 * 60,
  })
  useEffect(() => {
    if (initial || typ !== 'ausgang' || sonderfallManuell) return
    const artikelTypen = positionen.map((p) => p.art_typ).filter((t): t is ArtikelTyp => !!t)
    const hatWare = artikelTypen.includes('artikel')
    const hatDienstleistung = artikelTypen.some((t) => t === 'dienstleistung' || t === 'fremdleistung')
    if (artikelTypen.length === 0 && letzterSteuerfall) {
      // nur übernehmen, was beim aktuellen Kunden weiterhin zulässig ist
      setIstReverseCharge(kundeEuFaehig && letzterSteuerfall.ist_reverse_charge)
      setIstEuLieferung(kundeEuFaehig && letzterSteuerfall.ist_eu_lieferung)
      setIstDrittlandLeistung(kundeDrittlandFaehig && letzterSteuerfall.ist_drittland_leistung)
      setIstAusfuhrlieferung(kundeAusfuhrFaehig && letzterSteuerfall.ist_ausfuhrlieferung)
      return
    }
    if (kundeEuFaehig) {
      setIstEuLieferung(hatWare && !hatDienstleistung)
      setIstReverseCharge(hatDienstleistung && !hatWare)
      setIstDrittlandLeistung(false)
      setIstAusfuhrlieferung(false)
      return
    }
    if (kundeDrittlandFaehig || kundeAusfuhrFaehig) {
      setIstReverseCharge(false)
      setIstEuLieferung(false)
      setIstDrittlandLeistung(kundeDrittlandFaehig && hatDienstleistung && !hatWare)
      setIstAusfuhrlieferung(kundeAusfuhrFaehig && hatWare && !hatDienstleistung)
      return
    }
    setIstReverseCharge(false)
    setIstEuLieferung(false)
    setIstDrittlandLeistung(false)
    setIstAusfuhrlieferung(false)
  }, [kundeEuFaehig, kundeDrittlandFaehig, kundeAusfuhrFaehig, initial, typ, sonderfallManuell, positionen, letzterSteuerfall])

  // Warnung bei Reverse Charge/ig. Lieferung/Drittland-Dienstleistung/Ausfuhrlieferung, wenn die
  // Artikel-Typen der Positionen nicht dazu passen - nur relevant wenn eines der vier Flags aktiv
  // ist (bei normalen Rechnungen ist Ware+Dienstleistung mischen völlig normal, siehe Issue #316).
  const artikelTypenAlle = positionen.map((p) => p.art_typ).filter((t): t is ArtikelTyp => !!t)
  const hatWareTyp = artikelTypenAlle.includes('artikel')
  const hatDienstleistungTyp = artikelTypenAlle.some((t) => t === 'dienstleistung' || t === 'fremdleistung')
  const zeigeMischwarnung = (istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung) && hatWareTyp && hatDienstleistungTyp
  const zeigeTypMismatch = !zeigeMischwarnung && (
    (istReverseCharge && hatWareTyp && !hatDienstleistungTyp) ||
    (istEuLieferung && hatDienstleistungTyp && !hatWareTyp) ||
    (istDrittlandLeistung && hatWareTyp && !hatDienstleistungTyp) ||
    (istAusfuhrlieferung && hatDienstleistungTyp && !hatWareTyp)
  )

  // §14a Abs. 1 UStG, Issue #365: bei Reverse Charge/ig. Lieferung gilt eine 15-Tage-Rechnungsfrist
  // ab dem Monat der Leistungserbringung - nur ein Hinweis, keine Blockade (Nutzer entscheidet selbst).
  const leistungReferenzdatum = leistungZeitraum && leistungBis ? leistungBis : leistungVon
  const zeig15TagesHinweis = (istReverseCharge || istEuLieferung) && !!leistungReferenzdatum
    && nach15TagesFrist(leistungReferenzdatum, datum)

  // Positionen tragen ihren USt-Satz als eigenen State-Wert (nicht live aus istReverseCharge/
  // istEuLieferung/istDrittlandLeistung/istAusfuhrlieferung berechnet) - wird eine Position VOR
  // der Auto-Erkennung ausgefüllt, steht dort noch der normale Satz. Sobald eines der Flags (auch
  // automatisch) aktiv wird, auf 0% nachziehen, damit die Live-Anzeige nicht von dem abweicht, was
  // beim Speichern ohnehin passiert (das Backend erzwingt 0% serverseitig unabhaengig davon).
  useEffect(() => {
    if (typ !== 'ausgang' || !(istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung || steuerfrei4)) return
    setPositionen((prev) => {
      const geaendert = prev.some((p) => p.ust_satz !== '0')
      if (!geaendert) return prev
      return prev.map((p) => (p.ust_satz === '0' ? p : { ...p, ust_satz: '0' }))
    })
  }, [istReverseCharge, istEuLieferung, istDrittlandLeistung, istAusfuhrlieferung, steuerfrei4, typ])

  // Issue #492: die Auslands-Sonderfälle schließen „steuerfrei nach § 4“ aus (auch wenn sie
  // automatisch für einen EU-/Drittlandkunden gesetzt werden)
  useEffect(() => {
    if (istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung) setSteuerfrei4(false)
  }, [istReverseCharge, istEuLieferung, istDrittlandLeistung, istAusfuhrlieferung])

  // Leistungsdatum synchron mit Rechnungsdatum halten (solange nicht manuell geändert)
  useEffect(() => {
    if (!leistungManuell) setLeistungVon(datum)
  }, [datum, leistungManuell])

  // Fälligkeitsdatum = Rechnungsdatum + Zahlungsziel (nur neue Rechnungen, nicht bei Prefill aus Analyse)
  useEffect(() => {
    if (initial) return
    if (prefillFromAnalyse) return  // Import ohne Fälligkeit → nicht berechnen
    if (!datum) return
    const d = new Date(datum)
    if (isNaN(d.getTime())) return
    d.setDate(d.getDate() + zahlungsziel)
    setFaelligAm(d.toISOString().slice(0, 10))
  }, [datum, zahlungsziel, initial, prefillFromAnalyse])


  // Kategorie-Gruppen analog BuchungForm
  const alle = kategorien ?? []
  const aufwandKat = alle.filter((k) => k.kontenart === 'Aufwand')
  const anlageKat  = alle.filter((k) => k.kontenart === 'Anlage')
  // Issue #567: Ausgangsrechnungen bekommen eine Erlös-Kategorie je Position (leer = automatisch).
  // Bei Sonderfällen legt das Backend die Kategorie fest (ausgangs_positionskategorie_gesperrt) -
  // dann keine Auswahl anzeigen und keine Kategorie mitschicken.
  const erloesKat = alle.filter((k) => k.kontenart === 'Erlös' && !AUSGANG_KATEGORIEN_NICHT_WAEHLBAR.has(k.name))
  const ausgangKatGesperrt = typ === 'ausgang' && (
    istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung || steuerfrei4
    || positionen.some((p) => p.differenzbesteuerung || p.abschlag_rechnung_id)
  )
  const zeigeKatSpalte = typ === 'eingang' || !ausgangKatGesperrt
  // Issue #594: Leistungsdatum je Position (Schalter unter Einstellungen → Rechnungsvorlagen)
  const zeigeDatum = typ === 'ausgang' && !!unternehmen?.pdf_positionsdatum

  // Summenberechnung (Issue #332): das Formular rechnet nicht mehr selbst, sondern fragt beim
  // Backend dieselbe Berechnung ab die auch beim Speichern läuft (debounced) - siehe
  // useRechnungVorschau(). Positions-/USt-/Kleinunternehmer-Sonderfälle laufen dadurch exakt
  // gleich wie in rechnungen.py::_berechne_rechnung(), nicht in einer zweiten, eigenen JS-Kopie.
  const rechnungRabattNum = parseFloat(rechnungRabatt.replace(',', '.')) || 0
  const vorschauPositionenGueltig = positionen.some((p) => p.beschreibung.trim())
  const vorschauRequest: RechnungVorschauRequest | null = vorschauPositionenGueltig ? {
    typ,
    positionen: positionen.map((p) => ({
      beschreibung: p.beschreibung || '-',
      // Issue #411: Menge wurde mit Komma (z.B. "1,5") roh an das Decimal-Feld im Backend
      // durchgereicht ("Input should be a valid decimal") statt wie netto/rabatt_prozent auf
      // Punkt umgewandelt zu werden.
      menge: (p.menge || '1').replace(',', '.'),
      einheit: p.einheit || 'Stück',
      netto: (parseFloat(p.netto.replace(',', '.')) || 0).toFixed(4),
      ust_satz: p.ust_satz || '0',
      differenzbesteuerung: p.differenzbesteuerung ?? false,
      rabatt_prozent: parseFloat((p.rabatt_prozent ?? '').replace(',', '.')) || undefined,
      // Issue #459: Kategorie mitschicken - bei §13b/ig. Erwerb zählt die USt nicht zum Rechnungsbetrag
      kategorie_id: p.kategorie_id ? parseInt(p.kategorie_id) : undefined,
      // Issue #597: Abzugszeilen bleiben vom Rechnungsrabatt ausgenommen - wie beim Speichern
      abschlag_rechnung_id: p.abschlag_rechnung_id,
    })),
    kategorie_id: kategorieId ? parseInt(kategorieId) : undefined,
    eingabemodus: eingabeModus,
    rabatt_prozent: rechnungRabattNum > 0 && rechnungRabattModus === 'prozent' ? rechnungRabattNum : undefined,
    rabatt_betrag: rechnungRabattNum > 0 && rechnungRabattModus === 'betrag' ? rechnungRabattNum : undefined,
    ist_reverse_charge: typ === 'ausgang' ? istReverseCharge : undefined,
    ist_eu_lieferung: typ === 'ausgang' ? istEuLieferung : undefined,
    ist_drittland_leistung: typ === 'ausgang' ? istDrittlandLeistung : undefined,
    ist_ausfuhrlieferung: typ === 'ausgang' ? istAusfuhrlieferung : undefined,
    steuerfrei_4: typ === 'ausgang' ? steuerfrei4 : undefined,
  } : null
  const { vorschau } = useRechnungVorschau(vorschauRequest)

  const summenAusBackend = vorschau
    ? { netto: parseFloat(vorschau.netto_gesamt), ust: parseFloat(vorschau.ust_gesamt), brutto: parseFloat(vorschau.brutto_gesamt) }
    : { netto: 0, ust: 0, brutto: 0 }
  // "Zwischensumme" vor Rechnungsrabatt für die Anzeige - Summe der vom Backend bereits fertig
  // berechneten Positionswerte (nicht neu berechnet, nur aufaddiert, analog zur PDF-Anzeige).
  // vp.netto_eff/.ust_betrag/.brutto sind bereits fertige Positionssummen (inkl. Menge, Issue #332).
  const summen = vorschau
    ? vorschau.positionen.reduce(
        (acc, vp) => ({
          netto: acc.netto + parseFloat(vp.netto_eff),
          ust: acc.ust + parseFloat(vp.ust_betrag),
          brutto: acc.brutto + parseFloat(vp.brutto),
        }),
        { netto: 0, ust: 0, brutto: 0 }
      )
    : { netto: 0, ust: 0, brutto: 0 }

  // Im Import-Modus: Gesamtbeträge aus dem XML nur anzeigen solange Positionen unverändert.
  // Hat der Nutzer Positionen korrigiert (Abweichung > 1 Cent), zeigt die Backend-Vorschau greift.
  const pfN = prefillFromAnalyse?.felder?.gesamt_netto
  const pfU = prefillFromAnalyse?.felder?.gesamt_ust
  const pfB = prefillFromAnalyse?.felder?.gesamt_brutto
  // Issue #450: nicht nur Brutto vergleichen - nach dem Löschen einer Position konnte Brutto
  // weiter passen, während Netto/USt aus dem PDF (z.B. Zwischensumme vor Rabatt → USt −40 €)
  // nicht mehr zu den Positionen passten und trotzdem als Kopfsummen gespeichert wurden.
  // Netto/USt mit 1 Cent Toleranz je Position (Rundung des Lieferanten auf Rechnungsebene),
  // dazu muss der PDF-Kopf in sich stimmig sein (Netto + USt = Brutto, USt nicht gegenläufig).
  // Gleiche Regel serverseitig in rechnungen.py::_overrides_plausibel().
  const overridePasst = (() => {
    if (pfN == null || pfU == null || pfB == null) return false
    const n = Number(pfN), u = Number(pfU), b = Number(pfB)
    if ([n, u, b].some(isNaN)) return false
    if (Math.abs(n + u - b) > 0.01) return false
    if (u !== 0 && Math.sign(u) !== Math.sign(b)) return false
    const toleranz = Math.max(0.02, 0.01 * positionen.length)
    return Math.abs(summenAusBackend.brutto - b) <= 0.01
      && Math.abs(summenAusBackend.netto - n) <= toleranz
      && Math.abs(summenAusBackend.ust - u) <= toleranz
  })()
  const anzeigeSummen = (pfN && pfU && pfB && overridePasst)
    ? { netto: parseFloat(String(pfN)), ust: parseFloat(String(pfU)), brutto: parseFloat(String(pfB)) }
    : summenAusBackend

  function toggleEingabeModus() {
    setEingabeModus((prev) => {
      const naechster = prev === 'netto' ? 'brutto' : 'netto'
      setPositionen((ps) =>
        ps.map((p) => {
          const val = parseFloat(p.netto.replace(',', '.'))
          if (isNaN(val) || val === 0) return { ...p }
          const ust = parseFloat(p.ust_satz) || 0
          if (prev === 'netto') {
            // netto → brutto
            const neuerWert = ust > 0 ? val * (1 + ust / 100) : val
            return { ...p, netto: neuerWert.toFixed(2) }
          } else {
            // brutto → netto
            const neuerWert = ust > 0 ? (val * 100) / (100 + ust) : val
            return { ...p, netto: neuerWert.toFixed(2) }
          }
        })
      )
      return naechster
    })
  }

  function updatePosition(i: number, field: keyof Positionszeile, value: string) {
    setPositionen((prev) => prev.map((p, idx) => {
      if (idx !== i) return p
      const next = { ...p, [field]: value }
      // Kategoriewechsel schlägt den hinterlegten USt-Satz der Kategorie vor (z. B. 0 % bei
      // "Wareneinkauf Drittland (ohne USt)") - sonst bleibt der zuvor gewählte Satz stehen,
      // auch wenn er zur neuen Kategorie nicht mehr passt.
      // Nur Eingang: bei Ausgangsrechnungen bestimmt die Leistung den Satz, nicht die
      // Erlös-Kategorie (Issue #567).
      if (field === 'kategorie_id' && typ === 'eingang' && !sperreUstAufNull) {
        const kat = (kategorien ?? []).find((k) => String(k.id) === value)
        if (kat) next.ust_satz = String(kat.ust_satz_standard)
      }
      return next
    }))
  }

  function zusammenfassenNachSteuersatz() {
    const gruppen: Record<string, number> = {}
    for (const p of positionen) {
      const satz = String(parseFloat(p.ust_satz) || 0)
      const betrag = (parseFloat(p.netto.replace(',', '.')) || 0) * parseMenge(p.menge)
      gruppen[satz] = (gruppen[satz] ?? 0) + betrag
    }
    const labels: Record<string, string> = { '0': 'Waren (0%)', '7': 'Waren (7%)', '19': 'Waren (19%)' }
    setPositionen(
      Object.entries(gruppen)
        .sort(([a], [b]) => parseFloat(a) - parseFloat(b))
        .map(([satz, summe]) => ({
          ...leerPosition(satz),
          beschreibung: labels[satz] ?? `Waren (${satz}%)`,
          netto: summe.toFixed(2).replace('.', ','),
          menge: '1',
        }))
    )
    // eingabeModus bleibt erhalten – war Brutto, bleibt Brutto
  }

  function addPosition() {
    const letztePos = positionen[positionen.length - 1]
    // Steuerfälle ohne USt-Ausweis: neue Zeile gleich mit 0 % anzeigen – gespeichert wurde
    // ohnehin 0 % (Payload), nur das Formular zeigte bisher den Standardsatz.
    const steuerfallOhneUst = istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung || steuerfrei4
    const defaultUst = steuerfallOhneUst
      ? '0'
      : typ === 'ausgang'
      ? defaultUstGlobal
      : String((kategorien ?? []).find((k) => String(k.id) === (letztePos?.kategorie_id ?? ''))?.ust_satz_standard ?? defaultUstGlobal)
    // Ausgang (Issue #567): neue Zeile startet mit „automatisch“ statt die Kategorie der
    // Vorzeile still zu übernehmen.
    setPositionen((prev) => [...prev, { ...leerPosition(defaultUst), kategorie_id: typ === 'ausgang' ? undefined : letztePos?.kategorie_id }])
  }

  function removePosition(i: number) {
    if (positionen.length <= 1) return
    setPositionen((prev) => prev.filter((_, idx) => idx !== i))
  }

  function fillPositionFromArtikel(i: number, a: ArtikelSuche) {
    // §25a: kein USt-Ausweis, VK brutto = VK netto
    const istDiff = a.differenzbesteuerung
    const ust_satz = (sperreUstAufNull || istDiff || istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung || steuerfrei4) ? '0' : String(parseInt(a.steuersatz))
    const preis = istDiff ? a.vk_brutto : (eingabeModus === 'netto' ? a.vk_netto : a.vk_brutto)
    setPositionen((prev) => prev.map((p, idx) =>
      idx === i
        ? {
            ...p,
            beschreibung: a.beschreibung ? `${a.bezeichnung}\n${a.beschreibung}` : a.bezeichnung,
            einheit: a.einheit,
            ust_satz,
            netto: preis.replace('.', ','),
            artikel_id: a.id,
            differenzbesteuerung: istDiff,
            art_lager_aktiv: a.lager_aktiv,
            art_bestand: a.bestand_aktuell,
            art_minusbestand_erlaubt: a.minusbestand_erlaubt,
            art_typ: a.typ,
          }
        : p
    ))
  }

  function buildData(istEntwurf: boolean): RechnungCreate {
    return {
      typ,
      rechnungsnummer: rechnungsnummer || undefined,
      datum,
      leistung_von: leistungVon !== datum ? leistungVon : undefined,
      leistung_bis: leistungBis || undefined,
      faellig_am: dokumentTyp === 'Lieferschein' ? undefined : (faelligAm || undefined),
      kunde_id: typ === 'ausgang' ? (partnerId ? parseInt(partnerId) : undefined) : undefined,
      lieferant_id: typ === 'eingang' ? (partnerId ? parseInt(partnerId) : undefined) : undefined,
      partner_freitext: partnerFreitext || undefined,
      partner_strasse: !partnerId && partnerStrasse ? partnerStrasse : undefined,
      partner_hausnummer: !partnerId && partnerHausnummer ? partnerHausnummer : undefined,
      partner_plz: !partnerId && partnerPlz ? partnerPlz : undefined,
      partner_ort: !partnerId && partnerOrt ? partnerOrt : undefined,
      partner_land: !partnerId && partnerLand && partnerLand !== 'DE' ? partnerLand : undefined,
      kategorie_id: kategorieId ? parseInt(kategorieId) : undefined,
      notizen: notizen || null,  // Issue #522: null, damit eine entfernte Notiz beim Backend ankommt
      // Issue #368: null statt undefined - nur so kann ein bewusst geleertes Feld beim
      // Bearbeiten eines Entwurfs tatsächlich als "explizit geleert" beim Backend ankommen
      // (model_fields_set), ein weggelassenes Feld (undefined) bleibt sonst unangetastet.
      einleitungstext: einleitungstext || null,
      schlusstext: schlusstext || null,
      externe_belegnr: typ === 'eingang' ? (externeBelegnr || undefined) : undefined,
      kunden_bestellnummer: typ === 'ausgang' ? (kundenBestellnummer || undefined) : undefined,
      bemerkung_erechnung: typ === 'ausgang' ? (bemerkungErechnung.trim() || null) : undefined,
      extern_erstellt: !initial && typ === 'ausgang' && externErstellt ? true : undefined,
      ist_entwurf: istEntwurf,
      skonto_prozent: dokumentTyp === 'Lieferschein' ? undefined : (skontoProzent ? parseFloat(skontoProzent) : undefined),
      skonto_tage: dokumentTyp === 'Lieferschein' ? undefined : (skontoTage ? parseInt(skontoTage) : undefined),
      dokument_typ: dokumentTyp !== 'Rechnung' ? dokumentTyp : undefined,
      // null statt undefined: „keine Lieferadresse“ muss beim Bearbeiten eines Entwurfs ankommen (Issue #495)
      lieferadresse_id: typ === 'ausgang' ? (kundeIdNum && lieferadresseId ? parseInt(lieferadresseId) : null) : undefined,
      empfaenger_adresse_id: typ === 'ausgang' && dokumentTyp !== 'Lieferschein'
        ? (kundeIdNum && empfaengerId ? parseInt(empfaengerId) : null)
        : undefined,
      dokumentenpaket_id: typ === 'ausgang' && dokumentTyp !== 'Lieferschein' ? (paketId ? parseInt(paketId) : null) : undefined,
      ist_reverse_charge: typ === 'ausgang' ? istReverseCharge : undefined,
      ist_eu_lieferung: typ === 'ausgang' ? istEuLieferung : undefined,
      ist_drittland_leistung: typ === 'ausgang' ? istDrittlandLeistung : undefined,
      ist_ausfuhrlieferung: typ === 'ausgang' ? istAusfuhrlieferung : undefined,
      steuerfrei_4: typ === 'ausgang' ? steuerfrei4 : undefined,
      eingabemodus: eingabeModus,
      // XML-Import: Gesamtbeträge direkt aus der Rechnung übernehmen – aber nur wenn die
      // Positionen noch mit dem OCR/XML-Wert übereinstimmen (overridePasst, oben aus der
      // Backend-Vorschau abgeleitet). Hat der Nutzer Positionen manuell korrigiert, weicht die
      // Vorschau ab → Override verwerfen, Positionen sind maßgeblich.
      ...(prefillFromAnalyse?.felder?.gesamt_netto && prefillFromAnalyse?.felder?.gesamt_ust
          && prefillFromAnalyse?.felder?.gesamt_brutto && overridePasst
        ? {
            netto_gesamt_override: prefillFromAnalyse.felder.gesamt_netto,
            ust_gesamt_override: prefillFromAnalyse.felder.gesamt_ust,
            brutto_gesamt_override: prefillFromAnalyse.felder.gesamt_brutto,
          }
        : {}),
      // Eingabewert wird unverändert gesendet (Bedeutung durch eingabemodus festgelegt) - das
      // Backend rechnet Netto/Brutto/USt einmal, zentral, in derselben Funktion wie die Vorschau
      // oben (Issue #332: keine zweite, abweichende Umrechnung mehr im Frontend).
      positionen: positionen.map((p) => {
        const istDiff = p.differenzbesteuerung ?? false
        const ust_satz = (sperreUstAufNull || istDiff || istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung || steuerfrei4) ? '0' : (p.ust_satz || '0')
        const rabatt = parseFloat((p.rabatt_prozent ?? '').replace(',', '.')) || 0
        return {
          beschreibung: p.beschreibung,
          menge: (p.menge || '1').replace(',', '.'),
          einheit: p.einheit || 'Stück',
          netto: (parseFloat(p.netto.replace(',', '.')) || 0).toFixed(4),
          ust_satz,
          artikel_id: p.artikel_id,
          kategorie_id: p.kategorie_id && !ausgangKatGesperrt ? parseInt(p.kategorie_id) : undefined,
          differenzbesteuerung: istDiff,
          rabatt_prozent: rabatt > 0 ? rabatt : undefined,
          abschlag_rechnung_id: p.abschlag_rechnung_id,
          leistungsdatum: p.leistungsdatum || undefined,
        } as RechnungspositionCreate
      }),
      rabatt_prozent: rechnungRabattNum > 0 && rechnungRabattModus === 'prozent' ? rechnungRabattNum : undefined,
      rabatt_betrag: rechnungRabattNum > 0 && rechnungRabattModus === 'betrag' ? rechnungRabattNum : undefined,
    }
  }

  const [frageDatum, datumDialog] = useRechnungsdatumFrage()
  const partnerFehlt = !partnerId && !partnerFreitext.trim()
  const positionenFehlen = positionen.every((p) => !p.beschreibung.trim())

  async function absenden(istEntwurf: boolean): Promise<boolean> {
    if (partnerFehlt || positionenFehlen) {
      setZeigeValidierung(true)
      return false
    }
    if (!istEntwurf && typ === 'eingang' && !kategorieId &&
        positionen.some((p) => p.beschreibung.trim() && !p.kategorie_id)) {
      if (!window.confirm(
        'Für mindestens eine Position ist keine Kategorie gesetzt. Die Vorsteuer wird bereits mit dem Rechnungsdatum geltend gemacht und braucht dafür eine Kategorie – ohne sie taucht diese Rechnung nicht in der UStVA auf, und eine finalisierte Rechnung lässt sich nachträglich nicht mehr ändern.\n\nTrotzdem jetzt finalisieren?'
      )) return false
    }
    // §14 Abs. 4 UStG: Steuernummer ODER USt-IdNr. ist Pflichtangabe auf einer Ausgangsrechnung
    // (Issue #376 – bewusst kein Pflichtfeld im Setup, da das bei Neugründung Wochen dauern kann).
    if (!istEntwurf && typ === 'ausgang' &&
        !unternehmen?.steuernummer?.trim() && !unternehmen?.ust_idnr?.trim()) {
      if (!window.confirm(
        'Weder Steuernummer noch USt-IdNr. sind in den Unternehmensdaten hinterlegt. Beides zusammen ist eine Pflichtangabe auf Rechnungen (§14 Abs. 4 UStG) – ohne sie ist die Rechnung formal unvollständig und dem Kunden droht im Zweifel der Vorsteuerabzug verwehrt zu werden, bis eine berichtigte Fassung vorliegt.\n\nTrotzdem jetzt finalisieren?'
      )) return false
    }
    const daten = buildData(istEntwurf)
    // Issue #485: älteres Rechnungsdatum beim Finalisieren auf heute setzen (nur auf Nachfrage)
    const datumHeute = !istEntwurf && typ === 'ausgang' && !externErstellt && !initial?.import_quelle &&
      dokumentTyp !== 'Lieferschein'
      ? await frageDatum(datum, leistungZeitraum ? leistungBis : null)
      : false
    if (datumHeute === null) return false
    if (datumHeute) {
      const heute = heuteIso()
      if (daten.faellig_am) daten.faellig_am = verschiebeIso(daten.faellig_am, datum, heute)
      daten.datum = heute
    }
    await onSave(daten)
    return true
  }

  const zeigeEuSonderfall = typ === 'ausgang' && !istKleinunternehmer && (kundeEuFaehig || istReverseCharge || istEuLieferung)
  const zeigeDrittlandSonderfall = typ === 'ausgang' && !istKleinunternehmer && (kundeDrittlandFaehig || istDrittlandLeistung)
  const zeigeAusfuhrSonderfall = typ === 'ausgang' && !istKleinunternehmer && (kundeAusfuhrFaehig || istAusfuhrlieferung)
  const zeigeSteuerfrei4 = typ === 'ausgang' && dokumentTyp !== 'Lieferschein' && (!!befreiung4 || steuerfrei4)
  const zeigeSonderfaelle = zeigeEuSonderfall || zeigeDrittlandSonderfall || zeigeAusfuhrSonderfall || zeigeSteuerfrei4
  const zeigeKonditionen = dokumentTyp !== 'Lieferschein' || zeigeSonderfaelle
  const zeigeWeiteres = typ === 'ausgang'
  const lagerWarnungen = typ === 'eingang' ? [] : positionen.filter(p =>
    p.art_lager_aktiv && p.art_minusbestand_erlaubt === false &&
    parseFloat(p.menge || '1') > parseFloat(p.art_bestand || '0')
  )
  const finalisierenGesperrt = lagerWarnungen.length > 0
  const finalisierenLabel = initial ? 'Zum Speichern & Finalisieren schieben' : 'Zum Finalisieren schieben'

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-5">
      {datumDialog}
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      {/* Import-Warnungen */}
      {prefillFromAnalyse && prefillFromAnalyse.warnungen.some(w => w === 'TESSERACT_FEHLT') && (
        <OcrInstallHinweis />
      )}
      {prefillFromAnalyse && prefillFromAnalyse.warnungen.filter(w => w !== 'TESSERACT_FEHLT').length > 0 && (
        <Hinweis titel={`Hinweise aus dem Import (${formatLabel[prefillFromAnalyse.format] ?? prefillFromAnalyse.format})`}>
          <ul className="list-disc space-y-0.5 pl-4">
            {prefillFromAnalyse.warnungen.filter(w => w !== 'TESSERACT_FEHLT').map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Hinweis>
      )}

      <div className="flex flex-col gap-8">
        {/* ── Allgemein ─────────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-6">
          <FormAbschnitt titel={typ === 'ausgang' ? 'Kunde' : 'Lieferant'}>
            <Field data-invalid={zeigeValidierung && partnerFehlt || undefined}>
              <div className="flex gap-2">
                <div className={cn('flex-1', pfRing('lieferant_name'), fehlerRing(partnerFehlt))}>
                  <StammdatenCombobox
                    items={partnerListe.map((p) => ({
                      id: p.id as number,
                      label: p.firmenname ?? [p.vorname, p.nachname].filter(Boolean).join(' '),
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
                    placeholder={typ === 'ausgang' ? 'Kunde suchen oder frei eingeben…' : 'Lieferant suchen oder frei eingeben…'}
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => typ === 'ausgang' ? setShowNeuKunde(true) : setShowNeuLieferant(true)}
                  title={typ === 'ausgang' ? 'Neuen Kunden anlegen' : 'Neuen Lieferanten anlegen'}
                  aria-label={typ === 'ausgang' ? 'Neuen Kunden anlegen' : 'Neuen Lieferanten anlegen'}
                  variant="outline"
                  size="icon-lg"
                >
                  <HugeiconsIcon icon={UserAdd01Icon} size={16} />
                </Button>
              </div>
              {zeigeValidierung && partnerFehlt && (
                <FieldError>
                  {typ === 'ausgang' ? 'Bitte einen Kunden auswählen oder einen Namen eingeben.' : 'Bitte einen Lieferanten auswählen oder einen Namen eingeben.'}
                </FieldError>
              )}
            </Field>
            {typ === 'ausgang' && ausgewaehlterKundeGesperrt && (
              <Hinweis ton="fehler" icon={LockIcon}>
                Dieser Kunde ist wegen ausstehender Mahnungen gesperrt. Neue Dokumente können erst nach Entsperren (Kundenstamm) angelegt werden.
              </Hinweis>
            )}
            {typ === 'ausgang' && ausgewaehlterKundeWarnung && (
              <Hinweis>Dieser Kunde hat ausstehende Mahnungen. Neue Dokumente sind weiterhin möglich, bitte offene Mahnungen prüfen.</Hinweis>
            )}
            {showNeuLieferant && (
              <LieferantErstellenModal
                // Issue #438: Daten aus dem Formular übernehmen (dort ggf. aus dem PDF-Import vorbelegt
                // und vom Nutzer bereits korrigiert) – nur wenn noch kein Stammdatensatz gewählt ist
                initial={partnerId ? undefined : {
                  firmenname: partnerFreitext.trim(),
                  strasse: partnerStrasse,
                  hausnummer: partnerHausnummer,
                  plz: partnerPlz,
                  ort: partnerOrt,
                  land: partnerLand,
                  ust_idnr: pf?.lieferant_ust_id,
                  email: pf?.lieferant_email,
                }}
                onClose={() => setShowNeuLieferant(false)}
                onSave={(neu) => {
                  setShowNeuLieferant(false)
                  setPartnerId(String(neu.id ?? ''))
                  setPartnerFreitext(neu.firmenname)
                }}
              />
            )}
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

            {/* Einmalkunde/Freitext-Lieferant-Adresse – nur wenn kein Stammdatensatz gewählt (Freitext-Modus) */}
            {!partnerId && partnerFreitext.trim() && (
              <FieldSet className="gap-3 rounded-2xl border border-dashed border-border p-3">
                <FieldDescription className="text-xs">
                  {typ === 'ausgang'
                    ? 'Adresse des Einmalkunden (optional – erscheint im PDF)'
                    : 'Adresse des Lieferanten (optional – Land wichtig für die richtige Buchungskategorie bei Auslandslieferanten)'}
                </FieldDescription>
                <div className="flex gap-2">
                  <Input value={partnerStrasse} onChange={e => setPartnerStrasse(e.target.value)} placeholder="Straße" aria-label="Straße" className="h-9 flex-1" />
                  <Input value={partnerHausnummer} onChange={e => setPartnerHausnummer(e.target.value)} placeholder="Nr." aria-label="Hausnummer" className="h-9 w-24" />
                </div>
                <div className="flex gap-2">
                  <Input value={partnerPlz} onChange={e => setPartnerPlz(e.target.value)} placeholder="PLZ" aria-label="PLZ" className="h-9 w-28" />
                  <Input value={partnerOrt} onChange={e => setPartnerOrt(e.target.value)} placeholder="Ort" aria-label="Ort" className="h-9 flex-1" />
                  <div className="w-40">
                    <LandCombobox value={partnerLand || 'DE'} onChange={(code) => setPartnerLand(code)} />
                  </div>
                </div>
              </FieldSet>
            )}

            {/* Issue #495: Adressrollen – Lieferschein: Lieferadresse im Adressfeld;
                Rechnung/Abschlag: Rechnungsadresse im Adressfeld + Lieferadresse als eigene Zeile */}
            {typ === 'ausgang' && dokumentTyp === 'Lieferschein' && (
              <LieferadresseAuswahl
                kundeId={kundeIdNum}
                value={lieferadresseId}
                onChange={setLieferadresseId}
                leerText="Kunde (Stammanschrift)"
                className={FORM_EINGABE}
              />
            )}
            {typ === 'ausgang' && dokumentTyp !== 'Lieferschein' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <RechnungsadresseAuswahl kundeId={kundeIdNum} value={empfaengerId} onChange={setEmpfaengerId} className={FORM_EINGABE} />
                <LieferadresseAuswahl kundeId={kundeIdNum} value={lieferadresseId} onChange={setLieferadresseId} className={FORM_EINGABE} />
              </div>
            )}
          </FormAbschnitt>

          <FormAbschnitt titel={dokumentTyp === 'Lieferschein' ? 'Lieferschein' : 'Rechnung'}>
            <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="rf-nummer">
                  {dokumentTyp === 'Lieferschein' ? 'Lieferscheinnummer' : 'Rechnungsnummer'}
                  <span className="font-normal text-muted-foreground">(leer = auto)</span>
                </FieldLabel>
                <Input
                  id="rf-nummer"
                  value={rechnungsnummer}
                  onChange={(e) => setRechnungsnummer(e.target.value)}
                  placeholder="wird beim Finalisieren vergeben"
                  className="h-9"
                />
              </Field>
              <Field>
                <FieldLabel>Rechnungsdatum *</FieldLabel>
                <div className={pfRing('datum')}>
                  <DateInput required value={datum} onChange={setDatum} className={FORM_EINGABE} />
                </div>
              </Field>
              <Field className={leistungZeitraum ? 'sm:col-span-2' : undefined}>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel>
                    {leistungZeitraum ? 'Leistungszeitraum' : 'Leistungsdatum'}
                    {!leistungManuell && !leistungZeitraum && <span className="font-normal text-muted-foreground">(= Rechnungsdatum)</span>}
                  </FieldLabel>
                  <ToggleGroup
                    type="single"
                    size="sm"
                    variant="outline"
                    value={leistungZeitraum ? 'zeitraum' : 'datum'}
                    onValueChange={(v) => {
                      if (!v) return
                      const zeitraum = v === 'zeitraum'
                      setLeistungZeitraum(zeitraum)
                      if (!zeitraum) setLeistungBis('')
                    }}
                    aria-label="Leistungsdatum oder -zeitraum"
                    spacing={0}
                  >
                    <ToggleGroupItem value="datum" className="h-6 px-2 text-xs">Datum</ToggleGroupItem>
                    <ToggleGroupItem value="zeitraum" className="h-6 px-2 text-xs">Zeitraum</ToggleGroupItem>
                  </ToggleGroup>
                </div>
                {leistungZeitraum ? (
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <DateInput
                        value={leistungVon}
                        onChange={(v) => { if (v) { setLeistungVon(v); setLeistungManuell(true) } }}
                        className={FORM_EINGABE}
                      />
                    </div>
                    <span className="text-sm text-muted-foreground">–</span>
                    <div className="flex-1">
                      <DateInput value={leistungBis} min={leistungVon} onChange={setLeistungBis} className={FORM_EINGABE} />
                    </div>
                  </div>
                ) : (
                  <DateInput
                    value={leistungVon}
                    onChange={(v) => {
                      if (v) {
                        setLeistungVon(v)
                        setLeistungManuell(v !== datum)
                      }
                    }}
                    className={FORM_EINGABE}
                  />
                )}
              </Field>
              <Field>
                <FieldLabel>Fällig bis</FieldLabel>
                <div className={pfRing('faellig_am')}>
                  <DateInput value={faelligAm} min={datum} onChange={setFaelligAm} className={FORM_EINGABE} />
                </div>
              </Field>
              {typ === 'eingang' && (
                <Field>
                  <FieldLabel htmlFor="rf-belegnr">
                    Belegnr. des Lieferanten <span className="font-normal text-muted-foreground">(optional)</span>
                  </FieldLabel>
                  <div className={pfRing('externe_belegnr')}>
                    <Input
                      id="rf-belegnr"
                      value={externeBelegnr}
                      onChange={(e) => setExterneBelegnr(e.target.value)}
                      placeholder="z. B. RE-2025-0042"
                      className="h-9"
                    />
                  </div>
                </Field>
              )}
            </FieldGroup>
          </FormAbschnitt>
        </div>

        {/* ── Positionen ────────────────────────────────────────────────────── */}
        <Separator />
        <section className="flex flex-col gap-4">
          <h4 className="text-sm font-medium">{typ === 'eingang' && schnellmodus ? 'Rechnungsbetrag' : 'Positionen'}</h4>
          {/* §19-Hinweis - nur noch für Eingang: beim Ausgang ist das Steuersatz-Feld jetzt
              komplett ausgeblendet statt nur gesperrt, es gibt also nichts mehr zu erklären. */}
          {istKleinunternehmer && typ === 'eingang' && (
            <Hinweis ton="info" titel="Kleinunternehmer §19 UStG">
              Trag den tatsächlich vom Lieferanten ausgewiesenen USt-Satz ein - die Vorsteuer ist als Kleinunternehmer trotzdem nicht abziehbar.
            </Hinweis>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {(!schnellmodus || typ === 'ausgang') && !sperreUstAufNull && dokumentTyp !== 'Lieferschein' && (
                <ToggleGroup
                  type="single"
                  size="sm"
                  variant="outline"
                  spacing={0}
                  value={eingabeModus}
                  onValueChange={(v) => { if (v && v !== eingabeModus) toggleEingabeModus() }}
                  aria-label="Preise netto oder brutto eingeben"
                >
                  <ToggleGroupItem value="netto" title="ohne MwSt">Netto</ToggleGroupItem>
                  <ToggleGroupItem value="brutto" title="mit MwSt">Brutto</ToggleGroupItem>
                </ToggleGroup>
              )}
              {typ === 'eingang' && (
                <Button type="button" onClick={() => setSchnellmodus((v) => !v)} variant="ghost-muted" size="sm">
                  {schnellmodus ? 'Positionen aufschlüsseln' : 'Einfache Eingabe'}
                </Button>
              )}
              {!schnellmodus && typ === 'eingang' && positionen.length > 1 && (
                <Button
                  type="button"
                  onClick={zusammenfassenNachSteuersatz}
                  variant="ghost-muted"
                  size="sm"
                  title="Alle Positionen nach Steuersatz summieren (z.B. alle 7%-Positionen → eine Zeile)"
                >
                  <HugeiconsIcon icon={SigmaIcon} size={14} />
                  Nach Steuersatz zusammenfassen
                </Button>
              )}
            </div>
            {!schnellmodus && (
              <div className="flex items-center gap-2">
                {typ === 'ausgang' && (
                  <Button type="button" onClick={() => setShowNeuArtikel(true)} variant="ghost-muted" size="sm">
                    <HugeiconsIcon icon={PackageIcon} size={14} />
                    Neuer Artikel
                  </Button>
                )}
                <Button type="button" onClick={addPosition} variant="outline" size="sm">
                  <HugeiconsIcon icon={PlusSignIcon} size={14} />
                  Position
                </Button>
              </div>
            )}
          </div>

          {zeigeDrittlandHinweis && (
            <Hinweis>
              Lieferant sitzt außerhalb der EU. Prüfe, ob eine der Kategorien „Wareneinkauf Drittland (USt bereits in Rechnung)", „Wareneinkauf Drittland (ohne USt)" oder „Einfuhrumsatzsteuer (Zoll/DHL)" besser passt als die aktuelle Auswahl – je nachdem ob die Rechnung schon USt ausweist.
            </Hinweis>
          )}
          {zeigeEuHinweis && (
            <Hinweis>
              {partnerId && !lieferantUstIdnr ? (
                <>Lieferant sitzt in der EU, hat aber keine USt-IdNr hinterlegt. Der innergemeinschaftliche Erwerb (§1a UStG, Kategorie „Wareneinkauf EU") setzt eine gültige USt-IdNr beim Verkäufer voraus – prüfe, ob stattdessen „Wareneinkauf EU (ohne USt-IdNr)" zutrifft (ausländische USt, in Deutschland nicht abziehbar).</>
              ) : (
                <>Lieferant sitzt in der EU. Prüfe, ob die Kategorie „Wareneinkauf EU" (innergemeinschaftlicher Erwerb) besser passt als die aktuelle Auswahl – hat der Lieferant keine USt-IdNr, ist stattdessen „Wareneinkauf EU (ohne USt-IdNr)" richtig.</>
              )}
            </Hinweis>
          )}
          {zeigeZollMischWarnung && (
            <Hinweis>
              „Zoll / Einfuhrabgaben" bzw. „Einfuhrumsatzsteuer (Zoll/DHL)" zusammen mit einer anderen Kategorie beim gleichen USt-Satz auf dieser Rechnung – beim Bezahlen würden beide Beträge in einer Buchung zusammengefasst. DHL/Zoll-Rechnungen gehören als eigene Eingangsrechnung erfasst (eigener Lieferant, eigenes Datum), nicht als Position auf der Warenrechnung.
            </Hinweis>
          )}

          {/* Schnellmodus (nur Eingang) */}
          {typ === 'eingang' && schnellmodus ? (
            <TitleCard heading="Einfache Eingabe" headingAs="div" contentClassName="space-y-4 py-4">
              <Field>
                <FieldLabel htmlFor="rf-schnell-beschreibung">Beschreibung / Verwendungszweck</FieldLabel>
                <Input
                  id="rf-schnell-beschreibung"
                  value={positionen[0]?.beschreibung ?? ''}
                  onChange={(e) => updatePosition(0, 'beschreibung', e.target.value)}
                  placeholder="z. B. Lieferantenrechnung Bürobedarf"
                  aria-invalid={zeigeValidierung && positionenFehlen || undefined}
                  className="h-9"
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field>
                  <FieldLabel htmlFor="rf-schnell-betrag" title={eingabeModus === 'netto' ? 'ohne MwSt' : 'mit MwSt'}>
                    {eingabeModus === 'netto' ? 'Nettobetrag (€)' : 'Bruttobetrag (€)'}
                  </FieldLabel>
                  <Input
                    id="rf-schnell-betrag"
                    required
                    value={positionen[0]?.netto ?? ''}
                    onChange={(e) => updatePosition(0, 'netto', e.target.value)}
                    placeholder="0,00"
                    className="h-9 text-right tabular-nums"
                  />
                </Field>
                <Field>
                  <FieldLabel>USt-Satz</FieldLabel>
                  {sperreUstAufNull ? (
                    <div className="flex h-9 items-center rounded-lg border border-input px-2.5 text-sm text-muted-foreground">§19 – keine USt</div>
                  ) : (
                    <SelectFeld
                      value={positionen[0]?.ust_satz ?? defaultUstGlobal}
                      onChange={(e) => updatePosition(0, 'ust_satz', e.target.value)}
                      className="w-full"
                    >
                      {aktiveSaetze.map((s) => {
                        const val = String(parseFloat(s.satz))
                        return <option key={s.id} value={val}>{val} %</option>
                      })}
                    </SelectFeld>
                  )}
                </Field>
              </div>
              <Field>
                <FieldLabel>Kategorie</FieldLabel>
                <div className="flex gap-2">
                  <SelectFeld
                    value={positionen[0]?.kategorie_id ?? ''}
                    onChange={(e) => updatePosition(0, 'kategorie_id', e.target.value)}
                    className="flex-1"
                  >
                    <option value="">— keine Kategorie —</option>
                    <optgroup label="Betriebsausgaben">
                      {aufwandKat.map((k) => <option key={k.id} value={String(k.id)}>{k.name}</option>)}
                    </optgroup>
                    {anlageKat.length > 0 && (
                      <optgroup label="Investitionen">
                        {anlageKat.map((k) => <option key={k.id} value={String(k.id)}>{k.name}</option>)}
                      </optgroup>
                    )}
                  </SelectFeld>
                  <Button
                    type="button"
                    onClick={() => setShowNeuKategorieForm(true)}
                    title="Neue Kategorie anlegen"
                    aria-label="Neue Kategorie anlegen"
                    variant="outline"
                    size="icon-lg"
                  >
                    <HugeiconsIcon icon={PlusSignIcon} size={16} />
                  </Button>
                </div>
                {showNeuKategorieForm && (
                  <KategorieErstellenModal
                    kontenPflicht
                    onClose={() => setShowNeuKategorieForm(false)}
                    onSave={(neu) => { setShowNeuKategorieForm(false); updatePosition(0, 'kategorie_id', String(neu.id)) }}
                  />
                )}
              </Field>
            </TitleCard>
          ) : (
            /* Positionstabelle */
            <Table className="text-xs">
              <TableHeader>
                <TableRow>
                  {zeigeDatum && <TableHead className="w-32 px-3">Datum</TableHead>}
                  <TableHead className="px-3">Beschreibung</TableHead>
                  <TableHead className="w-24 px-3 text-right">Menge</TableHead>
                  <TableHead className="w-20 px-3">Einheit</TableHead>
                  {dokumentTyp !== 'Lieferschein' && <>
                    <TableHead className="w-24 px-3 text-right" title={eingabeModus === 'netto' ? 'ohne MwSt' : 'mit MwSt'}>
                      {eingabeModus === 'netto' ? 'Netto (€)' : 'Brutto (€)'}
                    </TableHead>
                    <TableHead className="w-16 px-3 text-right">Rabatt %</TableHead>
                    <TableHead className="w-24 px-3 text-right">USt</TableHead>
                    {zeigeKatSpalte && (
                      <TableHead className="w-36 px-3">{typ === 'eingang' ? 'Konto' : 'Kategorie'}</TableHead>
                    )}
                  </>}
                  <TableHead className="w-10 px-2"><span className="sr-only">Aktionen</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {positionen.map((pos, i) => (
                  pos.abschlag_rechnung_id ? (
                    // Issue #419: eine verrechnete Abschlagsrechnung ist kein "Menge × Einzelpreis"
                    // - Menge/Einheit sind hier bedeutungslos und würden nur verwirren (Nutzer-
                    // Feedback: "Nenne es nicht Position, sondern Betrag"). Menge/Einheit bleiben
                    // als "–" ausgeblendet, der tatsächliche Abzugsbetrag (bereits das fertige
                    // Vorzeichen-Ergebnis aus Netto × Menge) steht stattdessen klar in einer Zahl.
                    <TableRow key={i} className="[&>td]:text-muted-foreground">
                      {zeigeDatum && <TableCell className="h-10 px-3" />}
                      <TableCell className="h-10 px-3 italic whitespace-pre-wrap">{pos.beschreibung}</TableCell>
                      <TableCell className="h-10 px-3 text-right">–</TableCell>
                      <TableCell className="h-10 px-3">–</TableCell>
                      {dokumentTyp !== 'Lieferschein' && <>
                        <TableCell className="h-10 px-3 text-right font-medium">
                          {formatEuro(parseFloat(pos.netto || '0') * parseFloat(pos.menge || '0'))}
                        </TableCell>
                        <TableCell className="h-10 px-3" />
                        <TableCell className="h-10 px-3 text-right">{pos.ust_satz} %</TableCell>
                        {zeigeKatSpalte && <TableCell className="h-10 px-3" />}
                      </>}
                      <TableCell className="h-10 px-2 text-center">
                        <Button
                          type="button"
                          onClick={() => abschlagEntfernen(pos.abschlag_rechnung_id!)}
                          variant="ghost-muted"
                          size="icon-xs"
                          aria-label="Verrechnung entfernen"
                          title="Verrechnung entfernen"
                        >
                          <HugeiconsIcon icon={Cancel01Icon} size={14} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ) : (
                    <TableRow key={i}>
                      {zeigeDatum && (
                        <TableCell className="h-auto px-2 py-1.5">
                          <input type="date" value={pos.leistungsdatum ?? ''} aria-label="Leistungsdatum"
                            onChange={(e) => updatePosition(i, 'leistungsdatum', e.target.value)}
                            className={FORM_ZELLE} />
                        </TableCell>
                      )}
                      <TableCell className={cn('h-auto px-2 py-1.5', fehlerRing(positionenFehlen && !pos.beschreibung.trim()))}>
                        <ArtikelAutocomplete
                          value={pos.beschreibung}
                          onChange={(v) => updatePosition(i, 'beschreibung', v)}
                          onArtikelWahl={(a) => fillPositionFromArtikel(i, a)}
                          placeholder="Beschreibung oder Artikel suchen"
                          inputClassName={cn(FORM_ZELLE, 'py-1.5')}
                        />
                      </TableCell>
                      <TableCell className="h-auto px-1 py-1.5">
                        <div className="flex items-center justify-end gap-0.5">
                          <Button type="button" tabIndex={-1}
                            onClick={() => updatePosition(i, 'menge', adjustMenge(pos.menge, -stepFuerEinheit(pos.einheit)))}
                            aria-label="Menge verringern"
                            variant="ghost-muted" size="icon-xs" className="shrink-0">
                            <HugeiconsIcon icon={MinusSignIcon} size={12} />
                          </Button>
                          <input
                            type="text"
                            value={pos.menge}
                            onChange={(e) => updatePosition(i, 'menge', e.target.value)}
                            aria-label="Menge"
                            className={cn(FORM_ZELLE, 'w-10 px-1 text-center')}
                          />
                          <Button type="button" tabIndex={-1}
                            onClick={() => updatePosition(i, 'menge', adjustMenge(pos.menge, +stepFuerEinheit(pos.einheit)))}
                            aria-label="Menge erhöhen"
                            variant="ghost-muted" size="icon-xs" className="shrink-0">
                            <HugeiconsIcon icon={PlusSignIcon} size={12} />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="h-auto px-2 py-1.5">
                        <EinheitZelle value={pos.einheit} onChange={(v) => updatePosition(i, 'einheit', v)} />
                      </TableCell>
                      {dokumentTyp !== 'Lieferschein' && <>
                        <TableCell className="h-auto px-2 py-1.5">
                          <input
                            required
                            type="text"
                            value={editingPreisIdx === i ? pos.netto : formatPreis(pos.netto)}
                            onChange={(e) => updatePosition(i, 'netto', e.target.value)}
                            onFocus={() => setEditingPreisIdx(i)}
                            onBlur={() => setEditingPreisIdx(null)}
                            aria-label={eingabeModus === 'netto' ? 'Nettopreis' : 'Bruttopreis'}
                            className={cn(FORM_ZELLE, 'text-right tabular-nums')}
                            placeholder="0,00"
                          />
                        </TableCell>
                        <TableCell className="h-auto px-2 py-1.5">
                          <input
                            type="text"
                            value={pos.rabatt_prozent ?? ''}
                            onChange={(e) => updatePosition(i, 'rabatt_prozent', e.target.value)}
                            aria-label="Rabatt in Prozent"
                            className={cn(FORM_ZELLE, 'text-right tabular-nums')}
                            placeholder="0"
                          />
                        </TableCell>
                        <TableCell className="h-auto px-2 py-1.5">
                          {pos.differenzbesteuerung ? (
                            <div className="px-1 text-right text-xs font-medium text-amber-600 dark:text-amber-400">§25a</div>
                          ) : sperreUstAufNull ? (
                            <div className="px-1 text-right text-xs text-muted-foreground">§19</div>
                          ) : (
                            <SelectFeld
                              value={pos.ust_satz}
                              onChange={(e) => updatePosition(i, 'ust_satz', e.target.value)}
                              aria-label="USt-Satz"
                              className="h-7 w-full text-xs"
                            >
                              {aktiveSaetze.map((s) => {
                                const val = String(parseFloat(s.satz))
                                return <option key={s.id} value={val}>{val} %</option>
                              })}
                            </SelectFeld>
                          )}
                        </TableCell>
                        {typ === 'eingang' && (
                          <TableCell className="h-auto px-2 py-1.5">
                            <SelectFeld
                              value={pos.kategorie_id ?? ''}
                              onChange={(e) => updatePosition(i, 'kategorie_id', e.target.value)}
                              aria-label={`Konto Position ${i + 1}`}
                              className="h-7 w-full text-xs"
                            >
                              <option value="">— Hauptkategorie —</option>
                              {(kategorien ?? []).filter((k) => k.kontenart === 'Aufwand' || k.kontenart === 'Anlage').map((k) => (
                                <option key={k.id} value={String(k.id)}>{katLabel(k, katModus)}</option>
                              ))}
                            </SelectFeld>
                          </TableCell>
                        )}
                        {typ === 'ausgang' && zeigeKatSpalte && (
                          <TableCell className="h-auto px-2 py-1.5">
                            <SelectFeld
                              value={pos.kategorie_id ?? ''}
                              onChange={(e) => updatePosition(i, 'kategorie_id', e.target.value)}
                              aria-label={`Kategorie Position ${i + 1}`}
                              title="Erlös-Kategorie für die Buchung der Zahlung – leer = automatisch (Betriebseinnahmen)"
                              className="h-7 w-full text-xs"
                            >
                              <option value="">— automatisch —</option>
                              {erloesKat.map((k) => (
                                <option key={k.id} value={String(k.id)}>{katLabel(k, katModus)}</option>
                              ))}
                            </SelectFeld>
                          </TableCell>
                        )}
                      </>}
                      <TableCell className="h-auto px-2 py-1.5 text-center">
                        {positionen.length > 1 && (
                          <Button
                            type="button"
                            onClick={() => removePosition(i)}
                            variant="ghost-muted"
                            size="icon-xs"
                            className="hover:text-destructive"
                            aria-label="Position entfernen"
                          >
                            <HugeiconsIcon icon={Delete02Icon} size={14} />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                ))}
              </TableBody>
            </Table>
          )}

          {ausgangKatGesperrt && dokumentTyp !== 'Lieferschein' && (
            <p className="text-xs text-muted-foreground">Die Erlös-Kategorie legt RechnungsFee bei diesem Steuerfall automatisch fest.</p>
          )}
          {zeigeValidierung && positionenFehlen && (
            <FieldError>Bitte mindestens eine Position mit Beschreibung eingeben.</FieldError>
          )}

          {/* Summen */}
          {dokumentTyp !== 'Lieferschein' && (!(typ === 'eingang' && schnellmodus) || parseFloat((positionen[0]?.netto ?? '').replace(',', '.')) !== 0) && (
            <div className="ml-auto w-full max-w-xs space-y-1.5 rounded-2xl border border-table-card-border bg-table-card p-4 text-sm shadow-table-card">
              {!sperreUstAufNull && (
                <>
                  <SummenZeile label={<>Netto{eingabeModus === 'brutto' && <span className="text-muted-foreground"> (berechnet)</span>}</>} wert={formatEuro(anzeigeSummen.netto)} />
                  <SummenZeile label="USt" wert={formatEuro(anzeigeSummen.ust)} />
                </>
              )}
              {rechnungRabattNum > 0 && (
                <>
                  <SummenZeile label="Zwischensumme Brutto" wert={formatEuro(summen.brutto)} />
                  <SummenZeile
                    label={rechnungRabattModus === 'betrag' ? 'Abzug' : `Rabatt ${rechnungRabattNum} %`}
                    wert={`− ${formatEuro(rechnungRabattModus === 'betrag'
                      ? rechnungRabattNum.toFixed(2)
                      : (summen.brutto * rechnungRabattNum / 100).toFixed(2))}`}
                  />
                </>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t border-border pt-2">
                <span className="font-medium">Brutto{eingabeModus === 'netto' && <span className="font-normal text-muted-foreground"> (berechnet)</span>}</span>
                <span className="text-lg font-semibold tracking-tight tabular-nums">{formatEuro(anzeigeSummen.brutto)}</span>
              </div>
            </div>
          )}

          {/* Issue #419: Verrechnung offener Abschlagsrechnungen des gewählten Kunden */}
          {dokumentTyp === 'Rechnung' && typ === 'ausgang' && kundeIdNum && !!unternehmen?.abschlagsrechnungen_aktiv && offeneAbschlaege.length > 0 && (
            <FieldSet className="gap-2">
              <FieldLegend variant="label">Offene Abschlagsrechnungen verrechnen</FieldLegend>
              <div className="space-y-2 rounded-2xl border border-border p-3">
                {offeneAbschlaege.map(abschlag => (
                  <Field key={abschlag.id} orientation="horizontal">
                    <Checkbox
                      id={`rf-abschlag-${abschlag.id}`}
                      checked={verrechneteAbschlagIds.has(abschlag.id)}
                      onCheckedChange={(an) => an === true ? abschlagVerrechnen(abschlag) : abschlagEntfernen(abschlag.id)}
                    />
                    <FieldLabel htmlFor={`rf-abschlag-${abschlag.id}`} className="font-normal">
                      {abschlag.rechnungsnummer} vom {formatDatum(abschlag.datum)} – {formatEuro(abschlag.brutto_gesamt)}
                    </FieldLabel>
                  </Field>
                ))}
              </div>
            </FieldSet>
          )}

          {showNeuArtikel && (
            <ArtikelFormModal
              onClose={() => setShowNeuArtikel(false)}
              onSuccess={() => setShowNeuArtikel(false)}
              onSaveArtikel={(neu) => {
                setShowNeuArtikel(false)
                const istDiff = neu.differenzbesteuerung
                const ust_satz = (sperreUstAufNull || istDiff || istReverseCharge || istEuLieferung || istDrittlandLeistung || istAusfuhrlieferung || steuerfrei4) ? '0' : String(parseInt(neu.steuersatz))
                const preis = istDiff ? neu.vk_brutto : (eingabeModus === 'netto' ? neu.vk_netto : neu.vk_brutto)
                setPositionen(prev => {
                  const letzteIdx = prev.length - 1
                  const lagerFelder = { art_lager_aktiv: neu.lager_aktiv, art_bestand: neu.bestand_aktuell, art_minusbestand_erlaubt: neu.minusbestand_erlaubt, art_typ: neu.typ }
                  if (letzteIdx >= 0 && !prev[letzteIdx].beschreibung) {
                    return prev.map((p, idx) => idx === letzteIdx
                      ? { ...p, beschreibung: neu.beschreibung ? `${neu.bezeichnung}\n${neu.beschreibung}` : neu.bezeichnung, einheit: neu.einheit, ust_satz, netto: preis.replace('.', ','), artikel_id: neu.id, differenzbesteuerung: istDiff, ...lagerFelder }
                      : p)
                  }
                  return [...prev, { beschreibung: neu.beschreibung ? `${neu.bezeichnung}\n${neu.beschreibung}` : neu.bezeichnung, menge: '1', einheit: neu.einheit, ust_satz, netto: preis.replace('.', ','), artikel_id: neu.id, differenzbesteuerung: istDiff, ...lagerFelder }]
                })
              }}
            />
          )}
        </section>

        {/* ── Konditionen ───────────────────────────────────────────────────── */}
        {zeigeKonditionen && (
          <>
          <Separator />
          <div className="flex flex-col gap-6">
            {dokumentTyp !== 'Lieferschein' && (
              <FormAbschnitt titel="Rabatt & Skonto">
                <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Field>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel htmlFor="rf-rabatt">Rechnungsrabatt</FieldLabel>
                      <ToggleGroup
                        type="single"
                        size="sm"
                        variant="outline"
                        spacing={0}
                        value={rechnungRabattModus}
                        onValueChange={(v) => { if (v) { setRechnungRabattModus(v as 'prozent' | 'betrag'); setRechnungRabatt('') } }}
                        aria-label="Rabatt in Prozent oder Euro"
                      >
                        <ToggleGroupItem value="prozent" className="h-6 px-2 text-xs">%</ToggleGroupItem>
                        <ToggleGroupItem value="betrag" className="h-6 px-2 text-xs">€</ToggleGroupItem>
                      </ToggleGroup>
                    </div>
                    <Input
                      id="rf-rabatt"
                      type="number"
                      min="0"
                      max={rechnungRabattModus === 'prozent' ? 100 : undefined}
                      step={rechnungRabattModus === 'prozent' ? 0.5 : 0.01}
                      value={rechnungRabatt}
                      onChange={(e) => setRechnungRabatt(e.target.value)}
                      placeholder={rechnungRabattModus === 'prozent' ? 'z. B. 5' : 'z. B. 50,00'}
                      className="h-9"
                    />
                    <FieldDescription className="text-xs">Optional, auf den Gesamtbetrag.</FieldDescription>
                  </Field>
                  {/* Skonto – Ausgangs- und Eingangsrechnungen (Issue #343-Folgefund: Skonto war im
                      Zahlungsdialog nur für Ausgangsrechnungen verfügbar, obwohl das Backend eigene
                      "Erhaltene Skonti"-Konten für Eingangsrechnungen längst unterstützt) */}
                  <Field>
                    <FieldLabel htmlFor="rf-skonto">Skonto %</FieldLabel>
                    <Input id="rf-skonto" type="number" min="0" max="100" step="0.5" value={skontoProzent}
                      onChange={(e) => setSkontoProzent(e.target.value)} placeholder="z. B. 2" className="h-9" />
                    <FieldDescription className="text-xs">Optional.</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="rf-skonto-tage">Skonto-Frist</FieldLabel>
                    <Input id="rf-skonto-tage" type="number" min="1" max="365" step="1" value={skontoTage}
                      onChange={(e) => setSkontoTage(e.target.value)} placeholder="z. B. 7" className="h-9" />
                    <FieldDescription className="text-xs">In Tagen ab Rechnungsdatum.</FieldDescription>
                  </Field>
                </FieldGroup>
              </FormAbschnitt>
            )}

            {zeigeSonderfaelle && (
              <FormAbschnitt
                titel="Steuerlicher Sonderfall"
                beschreibung="Wird anhand von Kunde und Positionen vorgeschlagen. Es kann nur ein Sonderfall aktiv sein."
              >
                <div className="flex flex-col gap-2">
                  {zeigeEuSonderfall && (
                    <>
                      <SonderfallOption
                        id="rf-rc"
                        checked={istReverseCharge}
                        onChange={(an) => {
                          setIstReverseCharge(an)
                          if (an) { setIstEuLieferung(false); setIstDrittlandLeistung(false); setIstAusfuhrlieferung(false) }
                          setSonderfallManuell(true)
                        }}
                        titel="Innergemeinschaftliche Dienstleistung – Reverse Charge (§13b UStG)"
                        info="Für Dienstleistungen an Unternehmer mit gültiger USt-IdNr. in einem anderen EU-Land. Die Rechnung wird ohne USt gestellt (Rechnungsbetrag = Nettobetrag), mit Hinweis auf die Steuerschuldnerschaft des Leistungsempfängers. Wird automatisch vorgeschlagen, wenn sowohl du als auch der Kunde eine USt-IdNr. hinterlegt haben, der Kunde in einem EU-Land außer Deutschland sitzt und die Positionen als Dienstleistung erkannt werden."
                      />
                      <SonderfallOption
                        id="rf-eu"
                        checked={istEuLieferung}
                        onChange={(an) => {
                          setIstEuLieferung(an)
                          if (an) { setIstReverseCharge(false); setIstDrittlandLeistung(false); setIstAusfuhrlieferung(false) }
                          setSonderfallManuell(true)
                        }}
                        titel="Innergemeinschaftliche Lieferung (§4 Nr. 1b UStG)"
                        info="Für Warenlieferungen an Unternehmer mit gültiger USt-IdNr. in einem anderen EU-Land. Die Rechnung wird ohne USt gestellt (Rechnungsbetrag = Nettobetrag). Voraussetzung ist eine Gelangensbestätigung als Nachweis, dass die Ware tatsächlich ins EU-Ausland transportiert wurde. Wird automatisch vorgeschlagen, wenn sowohl du als auch der Kunde eine USt-IdNr. hinterlegt haben, der Kunde in einem EU-Land außer Deutschland sitzt und die Positionen als Ware erkannt werden. Schließt sich mit Reverse Charge gegenseitig aus – bei gemischten Rechnungen (Ware + Dienstleistung) bitte zwei Rechnungen erstellen."
                      />
                      {zeigeMischwarnung && (istReverseCharge || istEuLieferung) && (
                        <Hinweis>Diese Rechnung enthält sowohl Waren als auch Dienstleistungen. Für die korrekte steuerliche Behandlung (unterschiedliche Konten und Meldungen) bitte auf zwei Rechnungen aufteilen.</Hinweis>
                      )}
                      {zeigeTypMismatch && (istReverseCharge || istEuLieferung) && (
                        <Hinweis>
                          {istReverseCharge
                            ? 'Reverse Charge ist aktiv, die Positionen scheinen aber Waren zu sein.'
                            : 'Innergemeinschaftliche Lieferung ist aktiv, die Positionen scheinen aber Dienstleistungen zu sein.'}
                          {' '}Bitte prüfen, ob das richtige Häkchen gesetzt ist.
                        </Hinweis>
                      )}
                      {zeig15TagesHinweis && (
                        <Hinweis>
                          Für Reverse Charge/ig. Lieferung gilt eine 15-Tage-Rechnungsfrist ab dem Monat der Leistungserbringung (§14a Abs. 1 UStG) – das Rechnungsdatum liegt danach. Du entscheidest selbst, ob das in diesem Fall relevant ist.
                        </Hinweis>
                      )}
                    </>
                  )}

                  {zeigeDrittlandSonderfall && (
                    <>
                      <SonderfallOption
                        id="rf-drittland"
                        checked={istDrittlandLeistung}
                        onChange={(an) => {
                          setIstDrittlandLeistung(an)
                          if (an) { setIstReverseCharge(false); setIstEuLieferung(false); setIstAusfuhrlieferung(false) }
                          setSonderfallManuell(true)
                        }}
                        titel="Drittland-Dienstleistung – nicht steuerbar (§3a Abs. 2 UStG)"
                        info="Für Dienstleistungen an Unternehmer außerhalb der EU (z.B. Schweiz, Großbritannien, USA). Der Leistungsort liegt beim Empfänger - die Rechnung wird ohne USt gestellt (Rechnungsbetrag = Nettobetrag), mit Hinweis, dass der Umsatz in Deutschland nicht steuerbar ist. Anders als beim EU-Reverse-Charge-Fall gibt es keine Zusammenfassende Meldung. Gilt nur für Dienstleistungen - bei Warenlieferungen ins Drittland gilt stattdessen die Ausfuhrlieferung (siehe unten)."
                      />
                      {zeigeMischwarnung && istDrittlandLeistung && (
                        <Hinweis>Diese Rechnung enthält sowohl Waren als auch Dienstleistungen. Für die korrekte steuerliche Behandlung bitte auf zwei Rechnungen aufteilen.</Hinweis>
                      )}
                      {zeigeTypMismatch && istDrittlandLeistung && (
                        <Hinweis>Drittland-Dienstleistung ist aktiv, die Positionen scheinen aber Waren zu sein. Bitte prüfen, ob das richtige Häkchen gesetzt ist.</Hinweis>
                      )}
                    </>
                  )}

                  {zeigeAusfuhrSonderfall && (
                    <>
                      <SonderfallOption
                        id="rf-ausfuhr"
                        checked={istAusfuhrlieferung}
                        onChange={(an) => {
                          setIstAusfuhrlieferung(an)
                          if (an) { setIstReverseCharge(false); setIstEuLieferung(false); setIstDrittlandLeistung(false) }
                          setSonderfallManuell(true)
                        }}
                        titel="Ausfuhrlieferung – steuerfrei (§4 Nr. 1a i.V.m. §6 UStG)"
                        info="Für Warenlieferungen an Kunden außerhalb der EU (z.B. Schweiz, Großbritannien, USA). Anders als bei der innergemeinschaftlichen Lieferung (EU) ist der Kunde nicht zwingend Unternehmer - auch Privatkunden im Drittland können steuerfrei beliefert werden. Voraussetzung ist ein Ausfuhrnachweis (Zollanmeldung/Ausgangsvermerk). Die Rechnung wird ohne USt gestellt (Rechnungsbetrag = Nettobetrag). Gilt nur für Waren - bei Dienstleistungen ins Drittland gilt stattdessen die Drittland-Dienstleistung (siehe oben)."
                      />
                      {zeigeMischwarnung && istAusfuhrlieferung && (
                        <Hinweis>Diese Rechnung enthält sowohl Waren als auch Dienstleistungen. Für die korrekte steuerliche Behandlung bitte auf zwei Rechnungen aufteilen.</Hinweis>
                      )}
                      {zeigeTypMismatch && istAusfuhrlieferung && (
                        <Hinweis>Ausfuhrlieferung ist aktiv, die Positionen scheinen aber Dienstleistungen zu sein. Bitte prüfen, ob das richtige Häkchen gesetzt ist.</Hinweis>
                      )}
                    </>
                  )}

                  {/* Issue #492: steuerfreie Leistung nach § 4 UStG - nur mit Befreiungsgrund in den Stammdaten
                      (oder wenn das Kennzeichen an dieser Rechnung schon gesetzt ist) */}
                  {zeigeSteuerfrei4 && (
                    <SonderfallOption
                      id="rf-steuerfrei4"
                      checked={steuerfrei4}
                      onChange={(an) => {
                        setSteuerfrei4(an)
                        setSteuerfrei4Manuell(true)
                        if (an) {
                          setIstReverseCharge(false); setIstEuLieferung(false); setIstDrittlandLeistung(false); setIstAusfuhrlieferung(false)
                        }
                      }}
                      titel={`Steuerfreie Leistung nach ${befreiung4?.paragraph ?? '§ 4 UStG'}`}
                      info="Die Rechnung wird ohne Umsatzsteuer gestellt und trägt den Pflichthinweis auf die Steuerbefreiung. Steuerpflichtige Leistungen – z. B. ein Gutachten – bitte auf einer eigenen Rechnung ohne diesen Haken abrechnen."
                    />
                  )}
                </div>
              </FormAbschnitt>
            )}
          </div>
          </>
        )}

        {/* ── Texte ─────────────────────────────────────────────────────────── */}
        <Separator />
        <section className="flex flex-col gap-5">
          <h4 className="text-sm font-medium">Texte</h4>
          {typ === 'ausgang' && (
            <Field>
              <FieldLabel>Einleitungstext</FieldLabel>
              <MarkdownTextfeld
                value={einleitungstext}
                onChange={setEinleitungstext}
                vorschau
                aria-label="Einleitungstext"
                rows={3}
                className={FORM_TEXTFELD}
                placeholder="Erscheint vor der Positionstabelle. Leer = Standard aus den Einstellungen für diesen Dokumenttyp."
              />
            </Field>
          )}

          {/* Issue #474: nur mit Schalter sichtbar - oder wenn schon ein Wert drinsteht, damit er nicht unsichtbar mitläuft */}
          {typ === 'ausgang' && (!!unternehmen?.bt22_bemerkung_aktiv || !!bemerkungErechnung) && (
            <Field>
              <FieldLabel htmlFor="rf-bt22">
                Bemerkung für die E-Rechnung <span className="font-normal text-muted-foreground">(optional, BT-22)</span>
              </FieldLabel>
              <Textarea
                id="rf-bt22"
                value={bemerkungErechnung}
                onChange={(e) => setBemerkungErechnung(e.target.value)}
                rows={2}
                placeholder="Genau so, wie dein Kunde es vorgibt. Leer = die Notizen gehen wie bisher in die E-Rechnung."
              />
              <FieldDescription className="text-xs">
                Steht auch im PDF unter dem Einleitungstext. Ist das Feld gefüllt, erscheinen die Notizen nur noch im PDF.
              </FieldDescription>
            </Field>
          )}

          {typ === 'ausgang' && (
            <Field>
              <FieldLabel>Schlusstext</FieldLabel>
              <MarkdownTextfeld
                value={schlusstext}
                onChange={setSchlusstext}
                vorschau
                aria-label="Schlusstext"
                rows={3}
                className={FORM_TEXTFELD}
                placeholder="Erscheint nach den Positionen/Summen. Leer = Standard aus den Einstellungen für diesen Dokumenttyp."
              />
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor="rf-notizen">Notizen</FieldLabel>
            <Textarea
              id="rf-notizen"
              value={notizen}
              onChange={(e) => setNotizen(e.target.value)}
              rows={2}
              placeholder={typ === 'ausgang' && !bemerkungErechnung.trim() ? 'Erscheint als Fußtext auf dem PDF und als Bemerkung (BT-22) in der E-Rechnung' : 'Erscheint als Fußtext auf dem PDF'}
            />
          </Field>
        </section>

        {/* ── Weiteres ──────────────────────────────────────────────────────── */}
        {zeigeWeiteres && (
          <>
          <Separator />
          <section className="flex flex-col gap-5">
          <h4 className="text-sm font-medium">Weiteres</h4>
            <Field>
              <FieldLabel htmlFor="rf-bestellnr">
                Bestellnummer des Kunden <span className="font-normal text-muted-foreground">(optional)</span>
              </FieldLabel>
              <Input
                id="rf-bestellnr"
                value={kundenBestellnummer}
                onChange={(e) => setKundenBestellnummer(e.target.value)}
                placeholder="Bestell-/Referenznummer des Kunden"
                className="h-9"
              />
              <FieldDescription className="text-xs">Steht in der E-Rechnung als BT-13.</FieldDescription>
            </Field>

            {/* Issue #477: nur wenn überhaupt ein aktives Paket existiert (oder schon eins gewählt ist) */}
            {dokumentTyp !== 'Lieferschein' && (!!paketId || !!pakete?.some(p => p.aktiv)) && (
              <Field>
                <FieldLabel>
                  Dokumentenpaket <span className="font-normal text-muted-foreground">(optional)</span>
                </FieldLabel>
                <SelectFeld value={paketId} onChange={(e) => setPaketId(e.target.value)} className="w-full">
                  <option value="">— Kein Paket —</option>
                  {pakete?.filter(p => p.aktiv || p.id.toString() === paketId).map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </SelectFeld>
                <FieldDescription className="text-xs">Geht beim Mailversand mit.</FieldDescription>
              </Field>
            )}

            {/* Datenübernahme: Altrechnung, die außerhalb von RechnungsFee geschrieben und verschickt wurde.
                Nur beim Neuanlegen - danach gilt die gleiche Sperre wie beim CSV-Import. */}
            {!initial && dokumentTyp === 'Rechnung' && unternehmen?.datenmigration_aktiv && (
              <FieldLabel htmlFor="rf-extern">
                <Field orientation="horizontal">
                  <Checkbox id="rf-extern" checked={externErstellt} onCheckedChange={(an) => setExternErstellt(an === true)} />
                  <FieldContent>
                    <FieldTitle>Extern erstellte Rechnung (Altbestand)</FieldTitle>
                    <FieldDescription className="text-xs">
                      Für Rechnungen, die außerhalb von RechnungsFee geschrieben und verschickt wurden – z. B. beim Umstieg
                      mit Originalnummer und -datum. Maßgeblich bleibt das Original: RechnungsFee erzeugt dafür kein eigenes
                      PDF und versendet sie nicht. Zahlungen, Umsatzsteuer, offene Posten und Mahnungen laufen normal.
                      Original und ggf. Berichtigung kannst du danach als Beleg anhängen.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            )}
          </section>
          </>
        )}
      </div>

      </div>

      {/* ── Aktionen ──────────────────────────────────────────────────────── */}
      <div className="sticky bottom-0 -mx-6 -mb-6 mt-auto border-t border-border bg-neutral-50/95 px-6 py-4 backdrop-blur dark:bg-black/90">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
        {/* Lager-Warnungen – nur bei Ausgangsrechnungen */}
        {lagerWarnungen.length > 0 && (
          <Hinweis ton="fehler" titel="Bestand nicht ausreichend – Finalisierung wird blockiert">
            <ul className="list-disc space-y-0.5 pl-4">
              {lagerWarnungen.map((p, i) => (
                <li key={i}>{p.beschreibung}: benötigt {p.menge} {p.einheit}, verfügbar {parseFloat(p.art_bestand || '0').toLocaleString('de-DE', { maximumFractionDigits: 3 })} {p.einheit}</li>
              ))}
            </ul>
            <p className="pt-1">Bestand anpassen oder Minusbestand im Artikelstamm erlauben.</p>
          </Hinweis>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={onCancel} variant="ghost" size="lg">
            Abbrechen
          </Button>
          <Button
            type="button"
            size="lg"
            loading={entwurfLaeuft}
            onClick={async () => {
              setEntwurfLaeuft(true)
              try { await absenden(true) } catch { /* Fehler zeigt die Seite an */ } finally { setEntwurfLaeuft(false) }
            }}
          >
            <HugeiconsIcon icon={FloppyDiskIcon} size={16} />
            Entwurf speichern
          </Button>
          <FunSlider
            className="min-w-64 flex-1"
            disabled={finalisierenGesperrt || entwurfLaeuft}
            label={finalisierenLabel}
            hint="Bis zum Ende schieben oder Enter drücken"
            pendingLabel="Wird finalisiert…"
            successLabel="Finalisiert"
            errorLabel="Nicht finalisiert – bitte Angaben prüfen"
            onConfirm={async () => {
              const ok = await absenden(false)
              if (!ok) throw new Error('Finalisieren abgebrochen')
            }}
          />
        </div>
        </div>
      </div>
    </form>
  )
}

const FILTER_FELD =
  'h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm tabular-nums transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

const FORM_EINGABE =
  'h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

const FORM_TEXTFELD =
  'min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 resize-y dark:bg-input/30'

/** Eingabe in einer Tabellenzelle: randlos, erst beim Fokus sichtbar umrandet. */
const FORM_ZELLE =
  'w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs text-foreground outline-none placeholder:text-muted-foreground/70 hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

function FormAbschnitt({ titel, beschreibung, children }: { titel: string; beschreibung?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h4 className="text-sm font-medium">{titel}</h4>
        {beschreibung && <p className="text-xs text-muted-foreground">{beschreibung}</p>}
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

function SonderfallOption({ id, checked, onChange, titel, info }: {
  id: string
  checked: boolean
  onChange: (an: boolean) => void
  titel: string
  info: string
}) {
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal">
        <Checkbox id={id} checked={checked} onCheckedChange={(an) => onChange(an === true)} />
        <FieldContent>
          <FieldTitle className="font-normal">
            {titel}
            <InfoTooltip text={info} side="bottom" />
          </FieldTitle>
        </FieldContent>
      </Field>
    </FieldLabel>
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

// ---------------------------------------------------------------------------
// Konfidenz-Indikator
// ---------------------------------------------------------------------------

function KonfidenzDot({ level }: { level?: string }) {
  if (!level || level === 'ok') return null
  if (level === 'fehlt') return (
    <span title="Feld nicht erkannt" className="inline-block w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
  )
  return (
    <span title="Plausibilität prüfen" className="inline-block w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
  )
}

function LieferantVorschlagBox({ vorschlaege }: { vorschlaege: LieferantVorschlag[] }) {
  if (vorschlaege.length === 0) return null
  return (
    <div className="ml-0 mt-0.5 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2 text-xs space-y-1">
      <p className="text-blue-600 dark:text-blue-400 font-medium">Möglicher Treffer im Lieferantenstamm:</p>
      {vorschlaege.map(v => (
        <div key={v.id} className="flex justify-between text-slate-700 dark:text-slate-300">
          <span>{v.name}</span>
          <span className="text-slate-400 dark:text-slate-500">{Math.round(v.score * 100)} %</span>
        </div>
      ))}
    </div>
  )
}


// ---------------------------------------------------------------------------
// Postfach-Eingang (Issue #451) – Importliste aus dem Rechnungspostfach
// ---------------------------------------------------------------------------

function PostfachDialog({
  onClose,
  onUebernehmen,
  meldung,
}: {
  onClose: () => void
  onUebernehmen: (eintrag: PostfachEintrag) => void
  // Rückmeldung zur gerade gespeicherten Rechnung (z. B. Mail konnte nicht verschoben werden)
  meldung?: string | null
}) {
  const qc = useQueryClient()
  const { data: eintraege, isLoading } = useQuery({ queryKey: ['postfach-eingang'], queryFn: getPostfachEingang })
  const [abrufErgebnis, setAbrufErgebnis] = useState<PostfachAbrufErgebnis | null>(null)
  const [fehlerText, setFehlerText] = useState<string | null>(meldung ?? null)
  const [verwerfenId, setVerwerfenId] = useState<number | null>(null)
  const [ladeId, setLadeId] = useState<number | null>(null)

  const abrufMut = useMutation({
    mutationFn: postfachAbrufen,
    onSuccess: (r) => { setAbrufErgebnis(r); setFehlerText(null); qc.invalidateQueries({ queryKey: ['postfach-eingang'] }) },
    onError: (e: Error) => { setFehlerText(e.message); setAbrufErgebnis(null) },
  })
  const verwerfenMut = useMutation({
    mutationFn: (id: number) => postfachVerwerfen(id),
    onSuccess: (r) => {
      toast.success('Postfach-Eintrag verworfen')
      setVerwerfenId(null)
      if (r.hinweis) setFehlerText(r.hinweis)
      qc.invalidateQueries({ queryKey: ['postfach-eingang'] })
    },
    onError: (e: Error) => setFehlerText(e.message),
  })

  async function ansehen(e: PostfachEintrag) {
    const base = import.meta.env.DEV
      ? `${window.location.protocol}//${window.location.host}/api`
      : await getApiBase()
    await openUrl(`${base}${postfachDateiPfad(e.id)}`)
  }

  // Issue #598: XRechnung-Anhang lesbar statt als Rohtext
  async function lesbarAnsehen(e: PostfachEintrag) {
    const base = import.meta.env.DEV
      ? `${window.location.protocol}//${window.location.host}/api`
      : await getApiBase()
    await openUrl(`${base}/postfach/eingang/${e.id}/ansicht`)
  }

  async function uebernehmen(e: PostfachEintrag) {
    setLadeId(e.id)
    try { onUebernehmen(e) } finally { setLadeId(null) }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className="sm:max-w-3xl p-0 gap-0 flex flex-col max-h-[85vh] overflow-hidden"
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="px-6 py-4 pr-12 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between gap-3">
          <DialogTitle>📬 Rechnungspostfach</DialogTitle>
          <div className="flex items-center gap-2">
            <Button type="button" onClick={() => abrufMut.mutate()} disabled={abrufMut.isPending}>
              {abrufMut.isPending ? 'Rufe ab…' : 'Postfach abrufen'}
            </Button>
          </div>
        </div>

        <div className="px-6 py-4 space-y-3 overflow-y-auto">
          {fehlerText && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 text-sm text-red-700 dark:text-red-300">{fehlerText}</div>
          )}
          {abrufErgebnis && (
            <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-600 dark:text-slate-300 space-y-1">
              <p>
                {abrufErgebnis.mails_geprueft === 0
                  ? 'Keine neuen Mails seit dem letzten Abruf.'
                  : <>{abrufErgebnis.mails_geprueft} neue Mail{abrufErgebnis.mails_geprueft === 1 ? '' : 's'} geprüft ·{' '}
                      <strong>{abrufErgebnis.neu} neue Rechnung{abrufErgebnis.neu === 1 ? '' : 'en'}</strong>
                      {abrufErgebnis.dubletten > 0 && <> · {abrufErgebnis.dubletten} bereits bekannt</>}</>}
              </p>
              {abrufErgebnis.weitere_mails && <p className="text-amber-700 dark:text-amber-300">Es liegen noch weitere Mails im Ordner – bitte erneut abrufen.</p>}
              {abrufErgebnis.uebersprungen.map((h, i) => <p key={i} className="text-amber-700 dark:text-amber-300">⚠ {h}</p>)}
            </div>
          )}

          {isLoading ? (
            <p className="text-sm text-slate-400">Lade…</p>
          ) : !eintraege?.length ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Keine offenen Rechnungen aus dem Postfach.{!abrufErgebnis && ' Mit „Postfach abrufen" neue Mails holen.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {eintraege.map((e) => (
                <li key={e.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{e.betreff || '(ohne Betreff)'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {e.absender}{e.mail_datum && <> · {new Date(e.mail_datum).toLocaleDateString('de-DE')}</>}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 truncate">
                      {e.mime_type === 'application/xml' ? '🧾' : '📄'} {e.original_name} · {(e.dateigroesse / 1024).toFixed(0)} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {verwerfenId === e.id ? (
                      <>
                        <span className="text-xs text-slate-500 dark:text-slate-400">Wirklich verwerfen?</span>
                        <Button onClick={() => verwerfenMut.mutate(e.id)} disabled={verwerfenMut.isPending}
                          variant="destructive" size="sm">Ja</Button>
                        <Button onClick={() => setVerwerfenId(null)}
                          variant="outline" size="sm">Nein</Button>
                      </>
                    ) : (
                      <>
                        {istXmlDatei(e.mime_type, e.original_name) && (
                          <Button onClick={() => lesbarAnsehen(e)} title="E-Rechnung lesbar anzeigen"
                            variant="outline" size="sm">Lesbar</Button>
                        )}
                        <Button onClick={() => ansehen(e)}
                          variant="outline" size="sm">{istXmlDatei(e.mime_type, e.original_name) ? 'XML' : 'Ansehen'}</Button>
                        <Button onClick={() => setVerwerfenId(e.id)}
                          variant="outline" size="sm">Verwerfen</Button>
                        <Button onClick={() => uebernehmen(e)} disabled={ladeId === e.id}
                          size="sm">Übernehmen</Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-slate-400 dark:text-slate-500">
            „Übernehmen" öffnet den gewohnten Import mit dieser Datei – du prüfst die erkannten Daten und speicherst wie
            beim Einzelimport, die Datei wird als Beleg angehängt. Danach wandert die Mail im Postfach in den Ordner
            „RechnungsFee/verarbeitet“ und dieses Fenster öffnet sich für die nächste Rechnung wieder.
            „Verwerfen" ist für Anhänge, die keine Rechnung sind (z. B. AGB) – die Mail bleibt im Posteingang, wird aber
            nicht erneut angeboten. Ist der Ordner „RechnungsFee/verarbeitet“ in deinem Mailprogramm nicht zu sehen,
            hilft meist ein Neustart des Mailprogramms.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------
// Import-Dialog (Stufe 2 – ZUGFeRD/XRechnung)
// ---------------------------------------------------------------------------

function ImportDialog({
  onClose,
  onWeiter,
  startDatei,
}: {
  onClose: () => void
  onWeiter: (ergebnis: AnalyseErgebnis, datei: File) => void
  // Issue #451: Datei aus dem Postfach-Eingang - startet sofort die Analyse wie nach einem Upload
  startDatei?: File | null
}) {
  const [schritt, setSchritt] = useState<'upload' | 'ergebnis'>('upload')
  const [ergebnis, setErgebnis] = useState<AnalyseErgebnis | null>(null)
  const [ladeFehler, setLadeFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(false)
  const [datei, setDatei] = useState<File | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (startDatei) handleDatei(startDatei)
  }, [startDatei])

  async function handleDatei(original: File) {
    setLaedt(true)
    setLadeFehler(null)
    try {
      const f = await dateiInSpeicher(original)
      setDatei(f)
      const res = await analysiereRechnung(f)
      setErgebnis(res)
      setSchritt('ergebnis')
    } catch (e) {
      setLadeFehler(e instanceof Error ? e.message : String(e))
    } finally {
      setLaedt(false)
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const f = e.dataTransfer.files[0]
    if (f) handleDatei(f)
  }

  // Desktop-App: Tauri fängt Drops nativ ab (unter Windows kommt kein HTML5-Drop an) und liefert
  // nur Pfade. Tauri liest die Datei, danach derselbe Weg wie bei einer ausgewählten Datei
  // (Security-Audit F5: das Backend nimmt keine Pfade an).
  useEffect(() => {
    if (!isTauri() || schritt !== 'upload') return
    let unlisten: (() => void) | undefined
    listen<{ paths: string[] } | string[]>('tauri://drag-drop', async (event) => {
      const payload = event.payload
      const paths = Array.isArray(payload) ? payload : (payload?.paths ?? [])
      const erlaubte = paths.filter((p: string) => /\.(pdf|xml)$/i.test(p))
      if (erlaubte.length === 0) return
      setLadeFehler(null)
      try {
        await handleDatei(await leseGedroppteDatei(erlaubte[0]))
      } catch (e: unknown) {
        setLadeFehler((e as Error).message)
      }
    }).then((fn) => { unlisten = fn })
    return () => { unlisten?.() }
  }, [schritt])

  async function handlePdfOeffnen() {
    if (!ergebnis?.temp_url) return
    // HTTP-Endpunkt statt file://-Pfad – funktioniert plattformübergreifend (auch WSL).
    const base = import.meta.env.DEV
      ? `${window.location.protocol}//${window.location.host}/api`
      : await getApiBase()
    await openUrl(`${base}${ergebnis.temp_url}`)
  }

  // Issue #598: strukturierte E-Rechnung lesbar anzeigen
  async function handleLesbarOeffnen() {
    if (!ergebnis?.temp_url) return
    const base = import.meta.env.DEV
      ? `${window.location.protocol}//${window.location.host}/api`
      : await getApiBase()
    await openUrl(`${base}${ergebnis.temp_url}/ansicht`)
  }

  const formatLabel: Record<string, string> = {
    zugferd: 'ZUGFeRD',
    xrechnung: 'XRechnung',
    pdf: 'PDF (kein XML)',
    unbekannt: 'Unbekannt',
    xml: 'XML',
  }

  const felder = ergebnis?.felder

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        className="sm:max-w-lg p-0 gap-0 flex flex-col max-h-[90vh] overflow-hidden"
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="px-6 py-4 pr-12 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <DialogTitle>Rechnung importieren</DialogTitle>
        </div>

        <div className="p-6 overflow-y-auto">
          {schritt === 'upload' && (
            <>
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => inputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-10 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
              >
                <span className="text-4xl">{laedt ? '⏳' : '📄'}</span>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {laedt ? 'Analysiere…' : 'PDF oder XML hier ablegen'}
                </p>
                <p className="text-xs text-slate-400 dark:text-slate-500">oder klicken zum Auswählen</p>
                <p className="text-xs text-slate-400 dark:text-slate-500">ZUGFeRD · XRechnung · normales PDF</p>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf,.xml"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleDatei(f) }}
                />
              </div>
              {ladeFehler && (
                <p className="mt-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
                  {ladeFehler}
                </p>
              )}
            </>
          )}

          {schritt === 'ergebnis' && ergebnis && (
            <div className="space-y-4">

              {/* Format-Badge */}
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                  ergebnis.format === 'zugferd' || ergebnis.format === 'xrechnung'
                    ? 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600'
                }`}>
                  {formatLabel[ergebnis.format] ?? ergebnis.format}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {ergebnis.format === 'zugferd' || ergebnis.format === 'xrechnung'
                    ? 'Strukturierte Daten erkannt'
                    : felder && Object.keys(felder).some(k => k !== 'konfidenz' && felder[k as keyof typeof felder])
                      ? 'Felder aus PDF-Text extrahiert – bitte prüfen'
                      : 'Keine Daten erkannt – bitte manuell ausfüllen'}
                </span>
                {(ergebnis.format === 'zugferd' || ergebnis.format === 'xrechnung') && ergebnis.temp_url && (
                  <Button type="button" onClick={handleLesbarOeffnen}
                    variant="link" size="xs" className="ml-auto h-auto p-0">
                    🧾 Lesbar anzeigen
                  </Button>
                )}
              </div>

              {/* Warnungen */}
              {ergebnis.warnungen.some(w => w === 'TESSERACT_FEHLT') && (
                <OcrInstallHinweis />
              )}
              {ergebnis.warnungen.filter(w => w !== 'TESSERACT_FEHLT').length > 0 && (
                <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3 space-y-1">
                  {ergebnis.warnungen.filter(w => w !== 'TESSERACT_FEHLT').map((w, i) => (
                    <p key={i} className="text-xs text-amber-700 dark:text-amber-300">⚠️ {w}</p>
                  ))}
                </div>
              )}

              {/* Erkannte Felder */}
              {felder && Object.keys(felder).some(k => k !== 'konfidenz' && felder[k as keyof typeof felder]) && (
                <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-4 space-y-2 text-sm">
                  {felder.lieferant_name && (
                    <div className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-slate-400">Lieferant</span>
                        <div className="flex items-center gap-1.5">
                          <KonfidenzDot level={felder.konfidenz?.lieferant_name} />
                          <span className="font-medium dark:text-slate-200">{felder.lieferant_name}</span>
                        </div>
                      </div>
                      {ergebnis?.lieferant_vorschlaege && ergebnis.lieferant_vorschlaege.length > 0 && (
                        <LieferantVorschlagBox vorschlaege={ergebnis.lieferant_vorschlaege} />
                      )}
                    </div>
                  )}
                  {felder.externe_belegnr && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Rechnungsnr.</span>
                      <div className="flex items-center gap-1.5">
                        <KonfidenzDot level={felder.konfidenz?.externe_belegnr} />
                        <span className="font-medium dark:text-slate-200">{felder.externe_belegnr}</span>
                      </div>
                    </div>
                  )}
                  {felder.datum && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Datum</span>
                      <div className="flex items-center gap-1.5">
                        <KonfidenzDot level={felder.konfidenz?.datum} />
                        <span className="font-medium dark:text-slate-200">{formatDatum(felder.datum)}</span>
                      </div>
                    </div>
                  )}
                  {felder.faellig_am && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 dark:text-slate-400">Fällig bis</span>
                      <div className="flex items-center gap-1.5">
                        <KonfidenzDot level={felder.konfidenz?.faellig_am} />
                        <span className="font-medium dark:text-slate-200">{formatDatum(felder.faellig_am)}</span>
                      </div>
                    </div>
                  )}
                  {felder.gesamt_brutto && (
                    <div className="flex justify-between items-center border-t border-slate-200 dark:border-slate-700 pt-2 mt-2 font-semibold">
                      <span className="text-slate-600 dark:text-slate-300" title="mit MwSt">Brutto</span>
                      <div className="flex items-center gap-1.5">
                        <KonfidenzDot level={felder.konfidenz?.gesamt_brutto} />
                        <span className="dark:text-slate-100">{formatEuro(felder.gesamt_brutto)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {ergebnis.positionen.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ergebnis.positionen.length} Position{ergebnis.positionen.length !== 1 ? 'en' : ''} erkannt
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <Button
                  onClick={() => { setSchritt('upload'); setErgebnis(null); setDatei(null) }}
                  variant="outline"
                  size="lg"
                  className="flex-1"
                >
                  Andere Datei
                </Button>
                <Button
                  onClick={() => {
                    handlePdfOeffnen()   // öffnet PDF zur Kontrolle – kein-op wenn kein temp_url
                    if (datei) onWeiter(ergebnis, datei)
                  }}
                  size="lg"
                  className="flex-1"
                >
                  Rechnung erstellen →
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}


// ---------------------------------------------------------------------------
// Haupt-Seite
// ---------------------------------------------------------------------------

type FilterModus = 'monat' | 'datum' | 'zeitraum' | 'jahr' | 'alle'

export function RechnungenPage({ modus = 'rechnungen' }: { modus?: 'rechnungen' | 'lieferscheine' | 'abschlag' } = {}) {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()
  const detailBreite = useDetailBreite('rechnungen', 512, 'w-[32rem]')
  // Formular-Panel: ohne manuelle Breite doppelt so breit wie die Liste
  const formularBreite = useDetailBreite('rechnungen-formular', 720, 'flex-[2]')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [typ, setTyp] = useState<'eingang' | 'ausgang'>('ausgang')
  const istLieferscheinSeite = modus === 'lieferscheine'
  const lieferscheinModus = istLieferscheinSeite
  const istAbschlagSeite = modus === 'abschlag'
  const [zahlungsstatus, setZahlungsstatus] = useState<string[]>([])
  const [ketteFilterId, setKetteFilterId] = useState<number | null>(null)
  const [lsAbrechnungFilter, setLsAbrechnungFilter] = useState<'' | 'offen' | 'entwurf' | 'abgerechnet'>('')
  const [suche, setSuche] = useState('')
  const store = istLieferscheinSeite ? lieferscheinFilter : istAbschlagSeite ? abschlagFilter : rechnungenFilter
  const [filterModus, _setFilterModus] = useState<FilterModus>(() => store.modus as FilterModus)
  const setFilterModus = (m: FilterModus) => { store.modus = m; _setFilterModus(m) }
  const [monat, _setMonat] = useState<string>(() => store.monat)
  const setMonat = (m: string) => { store.monat = m; _setMonat(m) }
  const [datum, _setDatum] = useState<string>(() => store.datum)
  const setDatum = (d: string) => { store.datum = d; _setDatum(d) }
  const [datumVon, _setDatumVon] = useState<string>(() => store.datumVon)
  const setDatumVon = (d: string) => { store.datumVon = d; _setDatumVon(d) }
  const [datumBis, _setDatumBis] = useState<string>(() => store.datumBis)
  const setDatumBis = (d: string) => { store.datumBis = d; _setDatumBis(d) }
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [pendingEditRechnung, setPendingEditRechnung] = useState<Rechnung | null>(null)
  const [detailVersion, setDetailVersion] = useState(0)

  // ?open=ID oder ?id=ID: direkt zu einem Dokument springen
  useEffect(() => {
    const neuAusKunde = searchParams.get('neue_aus_kunde')
    if (neuAusKunde) {
      setVorKundeId(neuAusKunde)
      setTyp('ausgang')
      setFormModus('neu')
      setSearchParams({}, { replace: true })
      return
    }
    const openId = searchParams.get('open') ?? searchParams.get('id')
    if (openId) {
      const id = parseInt(openId, 10)
      if (!isNaN(id)) {
        getRechnung(id)
          .then((r) => {
            setTyp(r.typ)
            setFilterModus('alle')
            setSelectedId(r.id)
            setPendingEditRechnung(r)
            setSuche(r.rechnungsnummer ?? '')
            setSearchParams({}, { replace: true })
          })
          .catch(() => setSearchParams({}, { replace: true }))
        return
      }
    }
    // ?typ=eingang|ausgang: direkt zum Typ springen (z.B. per Tastaturkürzel)
    const typParam = searchParams.get('typ')
    if (typParam === 'eingang' || typParam === 'ausgang') {
      setTyp(typParam)
      // ?postfach=1: Rechnungspostfach direkt öffnen (Dashboard, Issue #592)
      if (typParam === 'eingang' && searchParams.get('postfach') === '1') setZeigPostfach(true)
      // ?vorlage=ID: Eingangsrechnung aus Buchungsvorlage vorausfüllen (Warte-auf-Beleg)
      const vorlageParam = searchParams.get('vorlage')
      if (typParam === 'eingang' && vorlageParam) {
        const vorlageId = parseInt(vorlageParam, 10)
        if (!isNaN(vorlageId)) {
          setActiveVorlageId(vorlageId)
          // OCR-Daten aus BuchungsvorlagenPage (Upload-Schritt) nutzen wenn vorhanden
          const ocrKey = `vorlage_ocr_${vorlageId}`
          const stored = sessionStorage.getItem(ocrKey)
          if (stored) {
            sessionStorage.removeItem(ocrKey)
            try {
              const ocrData: AnalyseErgebnis = JSON.parse(stored)
              setImportPrefill(ocrData)
              setImportKey(k => k + 1)
              setFormModus('neu')
            } catch {
              setFormModus('neu')
            }
          } else {
            // Fallback: Vorlage-Daten manuell vorausfüllen (kein PDF hochgeladen)
            getBuchungsvorlage(vorlageId).then(v => {
              const ustSatz = parseFloat(v.ust_satz)
              const betrag = parseFloat(v.betrag)
              const netto = v.ist_brutto && ustSatz > 0
                ? (betrag / (1 + ustSatz / 100)).toFixed(2).replace('.', ',')
                : betrag.toFixed(2).replace('.', ',')
              const prefill: AnalyseErgebnis = {
                format: 'vorlage',
                felder: {},
                positionen: [{
                  beschreibung: v.bezeichnung,
                  menge: '1',
                  einheit: 'Monat',
                  netto,
                  ust_satz: String(ustSatz),
                }],
                warnungen: [],
                positionen_modus: 'netto',
                lieferant_vorschlaege: v.lieferant_id
                  ? [{ id: v.lieferant_id, name: v.lieferant_name ?? '', score: 1 }]
                  : [],
              }
              setImportPrefill(prefill)
              setImportKey(k => k + 1)
              setFormModus('neu')
            }).catch(() => setFormModus('neu'))
          }
        }
      }
      setSearchParams({}, { replace: true })
      return
    }
    // ?filterRechnungId=ID: Lieferscheine einer bestimmten Rechnung anzeigen
    const filterRId = searchParams.get('filterRechnungId')
    if (filterRId) {
      const id = parseInt(filterRId, 10)
      if (!isNaN(id)) {
        setLsFilterRechnungId(id)
        setLsFilterLabel(`Rechnung #${id}`)
        setSearchParams({}, { replace: true })
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [formModus, setFormModus] = useState<'neu' | 'bearbeiten' | null>(null)
  const [vorKundeId, setVorKundeId] = useState<string | undefined>()
  const [fehler, setFehler] = useState<string | null>(null)
  const [sortFaellig, setSortFaellig] = useState<'asc' | 'desc' | null>(null)
  // Issue #596: nur Dokumente, die noch nicht gedruckt oder versendet wurden
  const [nurUnversendet, setNurUnversendet] = useState(false)
  const listContainerRef = useRef<HTMLDivElement>(null)
  const [zeigImport, setZeigImport] = useState(false)
  const [importPrefill, setImportPrefill] = useState<AnalyseErgebnis | null>(null)
  const [importDatei, setImportDatei] = useState<File | null>(null)
  const [importKey, setImportKey] = useState(0)
  // Issue #451: Import aus dem Postfach-Eingang - Startdatei für den Import-Dialog und Eintrag,
  // der nach dem Speichern als übernommen markiert wird
  const [zeigPostfach, setZeigPostfach] = useState(false)
  const [postfachMeldung, setPostfachMeldung] = useState<string | null>(null)
  const [importStartDatei, setImportStartDatei] = useState<File | null>(null)
  const [importPostfachId, setImportPostfachId] = useState<number | null>(null)
  const [activeVorlageId, setActiveVorlageId] = useState<number | null>(null)
  const [selectedLsIds, setSelectedLsIds] = useState<Set<number>>(new Set())
  const [zeigSammelrechnung, setZeigSammelrechnung] = useState(false)
  const [srDatum, setSrDatum] = useState(heuteIso())
  const [srLeistungVon, setSrLeistungVon] = useState('')
  const [srLeistungBis, setSrLeistungBis] = useState('')
  const [lsFilterRechnungId, setLsFilterRechnungId] = useState<number | null>(null)
  const [lsFilterLabel, setLsFilterLabel] = useState<string>('')
  const [exportLaedt, setExportLaedt] = useState(false)

  const aktivesJahr = new Date().getFullYear()
  const filterParams =
    filterModus === 'monat'
      ? { monat }
      : filterModus === 'datum'
        ? { datum_von: datum, datum_bis: datum }
        : filterModus === 'zeitraum'
          ? { datum_von: datumVon, datum_bis: datumBis }
          : filterModus === 'alle'
            ? {}  // kein Datumsfilter – alle Rechnungen
            : { datum_von: `${aktivesJahr}-01-01`, datum_bis: `${aktivesJahr}-12-31` }

  async function handleRechnungenExport(format: 'pdf' | 'csv') {
    setExportLaedt(true)
    try {
      const url = await getRechnungenExportUrl({
        typ, zahlungsstatus: zahlungsstatus.length ? zahlungsstatus : undefined, ...filterParams, format,
      })
      await openUrl(url)
    } finally {
      setExportLaedt(false)
    }
  }

  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })
  const lieferscheinAktiv = !!unternehmen?.lieferschein_aktiv
  const postfachAktiv = !!unternehmen?.postfach_aktiv
  const { data: postfachEintraege } = useQuery({
    queryKey: ['postfach-eingang'],
    queryFn: getPostfachEingang,
    enabled: postfachAktiv,
  })
  const postfachOffen = postfachEintraege?.length ?? 0

  const { data: mahnwesenEinst } = useQuery({
    queryKey: ['mahnwesen-einstellungen'],
    queryFn: getMahnwesenEinstellungen,
    staleTime: 1000 * 60 * 5,
  })
  const mahnstufeBezeichnung = (stufe: number): string =>
    mahnwesenEinst?.mahnstufen.find((s) => s.stufe === stufe)?.bezeichnung ?? `Mahnstufe ${stufe}`

  const { data: rechnungen, isLoading } = useQuery({
    queryKey: ['rechnungen', typ, zahlungsstatus, filterModus, monat, datum, datumVon, datumBis, lieferscheinModus, istAbschlagSeite, ketteFilterId],
    queryFn: () => ketteFilterId !== null
      // Ersatzrechnungs-Kette anzeigen: ignoriert alle anderen Filter bewusst, damit die
      // Kette auch bei abweichendem Zeitraum/Status vollstaendig sichtbar ist.
      ? getRechnungen({ kette_von_id: ketteFilterId })
      : lieferscheinModus
        ? getLieferscheine()
        : istAbschlagSeite
          ? getRechnungen({ typ: 'ausgang', dokument_typ: 'Abschlagsrechnung', zahlungsstatus: zahlungsstatus.length ? zahlungsstatus : undefined, ...filterParams })
          : getRechnungen({ typ, zahlungsstatus: zahlungsstatus.length ? zahlungsstatus : undefined, ...filterParams }),
  })

  const _fromQuery = rechnungen?.find((r) => r.id === selectedId) ?? null
  const _fromPending = (pendingEditRechnung?.id === selectedId ? pendingEditRechnung : null)
  // Query-Version bevorzugen wenn bezahlt_betrag höher (Zahlung wurde gebucht)
  const selectedRechnung = (() => {
    if (!_fromQuery && !_fromPending) return null
    if (!_fromQuery) return _fromPending
    if (!_fromPending) return _fromQuery
    const qBez = parseFloat(_fromQuery.bezahlt_betrag ?? '0')
    const pBez = parseFloat(_fromPending.bezahlt_betrag ?? '0')
    return qBez >= pBez ? _fromQuery : _fromPending
  })()

  const createMutation = useMutation({
    mutationFn: createRechnung,
    onSuccess: async (r) => {
      if (importDatei) {
        try { await uploadBeleg(r.id, importDatei) } catch { /* Rechnung ist gespeichert, Beleg lässt sich nachträglich anhängen */ }
        setImportDatei(null)
      }
      if (importPostfachId) {
        // Eintrag erledigt + Mail verschieben, danach direkt mit der nächsten Rechnung weiter
        let hinweis: string | null = null
        try {
          hinweis = (await postfachUebernommen(importPostfachId, r.id)).hinweis ?? null
        } catch (e) {
          hinweis = `Die Rechnung ist gespeichert, der Postfach-Eintrag konnte aber nicht abgeschlossen werden: ${(e as Error).message}`
        }
        setImportPostfachId(null)
        await qc.invalidateQueries({ queryKey: ['postfach-eingang'] })
        const nochOffen = (await getPostfachEingang().catch(() => [])).length
        if (nochOffen > 0 || hinweis) {
          setPostfachMeldung(hinweis)
          setZeigPostfach(true)
        }
      }
      if (activeVorlageId) {
        try { await erledigtVorlage(activeVorlageId) } catch { /* Vorlage bleibt fällig, die Rechnung ist trotzdem gespeichert */ }
        setActiveVorlageId(null)
        qc.invalidateQueries({ queryKey: ['buchungsvorlagen'] })
      }
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      setFormModus(null)
      setSelectedId(r.id)
      setFehler(null)
      toast.success(
        r.ist_entwurf ? `${r.dokument_typ || 'Rechnung'}-Entwurf gespeichert`
          : r.typ === 'eingang' ? `${dokBezeichnung(r)} erfasst`
          : `${dokBezeichnung(r)} finalisiert`,
      )
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: RechnungUpdate }) => updateRechnung(id, data),
    onSuccess: (r, { id }) => {
      const warEntwurf = (rechnungen?.find((x) => x.id === id) ?? pendingEditRechnung)?.ist_entwurf
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      setFormModus(null)
      setFehler(null)
      toast.success(
        r.ist_entwurf ? `${r.dokument_typ || 'Rechnung'}-Entwurf gespeichert`
          : warEntwurf && r.typ === 'ausgang' ? `${dokBezeichnung(r)} finalisiert`
          : `${dokBezeichnung(r)} gespeichert`,
      )
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteRechnung,
    onSuccess: (_r, id) => {
      const geloescht = rechnungen?.find((x) => x.id === id)
      toast.success(geloescht?.ist_entwurf ? `${geloescht.dokument_typ || 'Rechnung'}-Entwurf gelöscht` : `${geloescht ? dokBezeichnung(geloescht) : 'Rechnung'} gelöscht`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      qc.invalidateQueries({ queryKey: ['auftraege'] })
      setSelectedId(null)
      setFehler(null)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const lieferscheinAusRechnungMutation = useMutation({
    mutationFn: lieferscheinAusRechnung,
    onSuccess: (ls) => {
      toast.success(`${dokBezeichnung(ls)} aus Rechnung erstellt`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      // Auf Lieferscheine-Seite navigieren statt Modus intern wechseln
      navigate(`/lieferscheine?id=${ls.id}`)
    },
    onError: (e: Error) => alert((e as Error).message),
  })

  const rechnungAusLsMutation = useMutation({
    mutationFn: rechnungAusLieferschein,
    onSuccess: (r) => {
      toast.success(r.ist_entwurf ? 'Rechnungsentwurf aus Lieferschein erstellt' : `${dokBezeichnung(r)} aus Lieferschein erstellt`)
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      setSelectedLsIds(new Set())
      setZeigSammelrechnung(false)
      setFehler(null)
      // Auf Rechnungen-Seite navigieren statt Modus intern wechseln
      navigate(`/rechnungen?id=${r.id}`)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const sammelrechnungMutation = useMutation({
    mutationFn: sammelrechnungErstellen,
    onSuccess: (r, data) => {
      toast.success(r.ist_entwurf || !r.rechnungsnummer ? 'Sammelrechnung erstellt' : `Sammelrechnung ${r.rechnungsnummer} erstellt`, {
        description: `Aus ${data.lieferschein_ids.length} Lieferscheinen`,
      })
      qc.invalidateQueries({ queryKey: ['rechnungen'] })
      setZeigSammelrechnung(false)
      setSelectedLsIds(new Set())
      // Auf Rechnungen-Seite navigieren
      navigate(`/rechnungen?id=${r.id}`)
      setFehler(null)
    },
    onError: (e: Error) => setFehler(e.message),
  })

  const alleRechnungen = rechnungen ?? []
  const liste = suche.trim()
    ? alleRechnungen.filter(r => {
        const q = suche.trim().toLowerCase()
        return (
          (r.rechnungsnummer ?? '').toLowerCase().includes(q) ||
          (r.kunde_name ?? '').toLowerCase().includes(q) ||
          (r.lieferant_name ?? '').toLowerCase().includes(q) ||
          (r.externe_belegnr ?? '').toLowerCase().includes(q) ||
          (r.lieferschein_zu_rechnung_nr ?? '').toLowerCase().includes(q)
        )
      })
    : alleRechnungen

  const listeGefiltert = (() => {
    let result = lsFilterRechnungId != null && lieferscheinModus
      ? liste.filter(r => r.lieferschein_zu_rechnung_id === lsFilterRechnungId)
      : liste
    if (nurUnversendet) {
      result = result.filter(r => r.typ === 'ausgang' && !r.ist_entwurf && !r.storniert && !r.letzter_versand)
    }
    if (lieferscheinModus && lsAbrechnungFilter) {
      result = result.filter(r => {
        if (lsAbrechnungFilter === 'offen') return !r.lieferschein_zu_rechnung_id
        if (lsAbrechnungFilter === 'entwurf') return r.lieferschein_zu_rechnung_id != null && !!r.lieferschein_rechnung_ist_entwurf
        if (lsAbrechnungFilter === 'abgerechnet') return r.lieferschein_zu_rechnung_id != null && !r.lieferschein_rechnung_ist_entwurf
        return true
      })
    }
    return result
  })()

  const listeSortiert = sortFaellig
    ? [...listeGefiltert].sort((a, b) => {
        const fa = a.faellig_am ?? ''
        const fb = b.faellig_am ?? ''
        return sortFaellig === 'asc' ? fa.localeCompare(fb) : fb.localeCompare(fa)
      })
    : listeGefiltert

  // Keyboard-Navigation: globaler Listener damit der Focus-Zustand
  // des Detail-Panels oder anderer Elemente nicht stört.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      // Nicht aktiv wenn der Nutzer in ein Feld tippt oder ein Formular offen ist
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      if (formModus) return
      if (!listeSortiert.length) return
      e.preventDefault()
      const idx = selectedId != null ? listeSortiert.findIndex(r => r.id === selectedId) : -1
      const nextIdx = e.key === 'ArrowDown'
        ? Math.min(idx + 1, listeSortiert.length - 1)
        : Math.max(idx - 1, 0)
      const next = listeSortiert[nextIdx]
      if (!next) return
      setSelectedId(next.id)
      // Fokus auf den Listen-Container (outline-none) damit kein Browser-Fokus-Ring
      // auf dem Detail-Panel oder zuletzt geklickten Element sichtbar bleibt
      listContainerRef.current?.focus({ preventScroll: true })
      requestAnimationFrame(() => {
        const row = listContainerRef.current?.querySelector(`[data-rechnung-id="${next.id}"]`)
        row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [listeSortiert, selectedId, formModus])

  const ueberfaellig = (r: Rechnung) =>
    !!r.faellig_am && r.zahlungsstatus !== 'bezahlt' && !r.storniert && !r.verrechnet_in_rechnung_id && r.faellig_am < heuteIso()

  const rechnungsSpalten: TableColumn<Rechnung>[] = [
    {
      key: 'datum',
      header: 'Datum',
      width: '7rem',
      verticalAlign: 'middle',
      // data-rechnung-id: Ziel für das Scrollen bei Pfeiltasten-Navigation
      cell: (r) => <span data-rechnung-id={r.id} className="text-muted-foreground tabular-nums">{formatDatum(r.datum)}</span>,
    },
    {
      key: 'nummer',
      header: 'Nummer',
      width: '1.4fr',
      verticalAlign: 'middle',
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-xs text-muted-foreground">{r.rechnungsnummer ?? (r.ist_entwurf ? 'Entwurf' : '—')}</span>
          {r.dokument_typ === 'Gutschrift' && <Badge size="sm" shape="rounded" variant="merged">Gutschrift</Badge>}
          {r.dokument_typ === 'Lieferschein' && (
            lieferscheinModus
              ? (r.herkunft_angebot_nr ?? r.herkunft_auftrag_nr)
                ? <Badge size="sm" shape="rounded" variant="outline">aus {r.herkunft_angebot_nr ?? r.herkunft_auftrag_nr}</Badge>
                : null
              : <Badge size="sm" shape="rounded" variant={!r.lieferschein_zu_rechnung_id ? 'info' : r.lieferschein_rechnung_ist_entwurf ? 'warning' : 'success'}>
                  {!r.lieferschein_zu_rechnung_id ? 'Lieferschein' : r.lieferschein_rechnung_ist_entwurf ? 'Entwurf' : '✓ abgerechnet'}
                </Badge>
          )}
          {!lieferscheinModus && r.dokument_typ !== 'Lieferschein' && r.dokument_typ !== 'Gutschrift' && (r.herkunft_auftrag_nr ?? r.herkunft_proforma_nr) && (
            <Badge size="sm" shape="rounded" variant="outline">aus {r.herkunft_auftrag_nr ?? r.herkunft_proforma_nr}</Badge>
          )}
          {r.dokument_typ === 'Abschlagsrechnung' && r.abschlag_zu_dokument_nr && (
            <Badge size="sm" shape="rounded" variant="outline">aus {r.abschlag_zu_dokument_nr}</Badge>
          )}
          {r.ist_entwurf && <Badge size="sm" shape="rounded" variant="warning">Entwurf</Badge>}
          {r.storniert && <Badge size="sm" shape="rounded" variant="secondary">Storniert</Badge>}
          {r.rechnungs_kette.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-5 px-1.5 text-[11px]"
              title="Nur die Ersatzrechnungs-Kette dieser Rechnung anzeigen"
              onClick={(ev) => { ev.stopPropagation(); setKetteFilterId(r.id) }}
            >
              🔗 Kette anzeigen
            </Button>
          )}
          {r.typ === 'eingang' && r.externe_belegnr && (
            // Issue #581: Rechnungsnummer des Lieferanten sichtbar (war nur durchsuchbar)
            <div className="w-full text-[11px] text-muted-foreground" title="Rechnungsnummer des Lieferanten">
              Lief.-Nr. {r.externe_belegnr}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'partner',
      header: 'Partner',
      width: '1.2fr',
      verticalAlign: 'middle',
      cell: (r) => (
        <span className="text-foreground">
          {r.typ === 'ausgang' ? (r.kunde_name ?? r.partner_freitext ?? '—') : (r.lieferant_name ?? r.partner_freitext ?? '—')}
        </span>
      ),
    },
    ...(lieferscheinModus
      ? [{
          key: 'rechnung',
          header: 'Rechnung',
          width: '8rem',
          verticalAlign: 'middle',
          cell: (r: Rechnung) => r.lieferschein_zu_rechnung_nr
            ? <span className={cn('font-mono text-xs', r.lieferschein_rechnung_ist_entwurf ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400')}>{r.lieferschein_zu_rechnung_nr}</span>
            : <span className="text-muted-foreground/60">—</span>,
        } satisfies TableColumn<Rechnung>]
      : [
          {
            key: 'faellig',
            header: 'Fällig bis',
            width: '9.5rem',
            sortable: true,
            verticalAlign: 'middle',
            collapsePriority: 2,
            cell: (r: Rechnung) => r.faellig_am ? (
              <span className={cn('inline-flex flex-wrap items-center gap-1.5 tabular-nums', ueberfaellig(r) ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
                {formatDatum(r.faellig_am)}
                {ueberfaellig(r) && (
                  mahnwesenEinst?.aktiv && r.mahnstufe_aktuell > 0
                    ? <Badge size="sm" shape="rounded" variant="warning">{mahnstufeBezeichnung(r.mahnstufe_aktuell)}</Badge>
                    : <Badge size="sm" shape="rounded" variant="destructive">Überfällig</Badge>
                )}
              </span>
            ) : <span className="text-muted-foreground/60">—</span>,
          } satisfies TableColumn<Rechnung>,
          {
            key: 'brutto',
            header: 'Brutto',
            hint: 'mit MwSt',
            width: '8rem',
            align: 'right',
            verticalAlign: 'middle',
            cell: (r: Rechnung) => <span className="font-medium text-foreground tabular-nums">{formatEuro(r.brutto_gesamt)}</span>,
          } satisfies TableColumn<Rechnung>,
        ]),
    {
      key: 'status',
      header: 'Status',
      width: '9.5rem',
      verticalAlign: 'middle',
      cell: (r) => <RechnungStatusBadge r={r} />,
    },
    ...(typ !== 'eingang'
      ? [{
          key: 'versand',
          header: 'Versand',
          hint: 'Zuletzt gedruckt oder versendet',
          width: '5.5rem',
          align: 'center',
          verticalAlign: 'middle',
          collapsePriority: 1,
          cell: (r: Rechnung) => r.typ === 'ausgang' && !r.ist_entwurf ? <VersandSymbol eintrag={r.letzter_versand} /> : null,
        } satisfies TableColumn<Rechnung>]
      : []),
    ...(typ !== 'ausgang'
      ? [{
          key: 'beleg',
          header: <span className="sr-only">Beleg</span>,
          hint: 'Beleg angehängt',
          width: '3.5rem',
          align: 'center',
          verticalAlign: 'middle',
          cell: (r: Rechnung) => r.typ === 'eingang' && r.beleg ? (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto size-3.5 text-muted-foreground">
              <title>{r.beleg.original_name}</title>
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/>
            </svg>
          ) : null,
        } satisfies TableColumn<Rechnung>]
      : []),
  ]

  // Summen (Entwürfe + Stornierte werden aus dem offenen Saldo ausgeschlossen)
  const gesamt = liste.reduce(
    (acc, r) => ({
      brutto: acc.brutto + (r.ist_entwurf || r.storniert ? 0 : parseFloat(r.brutto_gesamt)),
      offen: acc.offen + (r.ist_entwurf || r.storniert || r.zahlungsstatus === 'uneinbringlich'
        ? 0
        : Math.max(0, parseFloat(r.brutto_gesamt) - parseFloat(r.bezahlt_betrag))),
    }),
    { brutto: 0, offen: 0 }
  )

  return (
    <div className="flex h-full">
      {zeigPostfach && (
        <PostfachDialog
          meldung={postfachMeldung}
          onClose={() => { setZeigPostfach(false); setPostfachMeldung(null) }}
          onUebernehmen={async (eintrag) => {
            try {
              const datei = await ladePostfachDatei(eintrag)
              setZeigPostfach(false)
              setPostfachMeldung(null)
              setImportPostfachId(eintrag.id)
              setImportStartDatei(datei)
              setZeigImport(true)
            } catch (e) {
              setFehler((e as Error).message)
            }
          }}
        />
      )}
      {zeigImport && (
        <ImportDialog
          startDatei={importStartDatei}
          onClose={() => { setZeigImport(false); setImportStartDatei(null); setImportPostfachId(null) }}
          onWeiter={(ergebnis, datei) => {
            setZeigImport(false)
            setImportStartDatei(null)
            setImportPrefill(ergebnis)
            setImportDatei(datei)
            setTyp('eingang')
            setFormModus('neu')
            setSelectedId(null)
            setImportKey(k => k + 1)
          }}
        />
      )}
      {/* Linke Spalte – Inhalt wie auf dem Dashboard begrenzt und ausgerichtet */}
      <div
        className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}
      >
        <div className="px-6 pt-8 pb-6">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-5xl font-normal tracking-tight text-foreground">{lieferscheinModus ? 'Lieferscheine' : istAbschlagSeite ? 'Abschlagsrechnungen' : 'Rechnungen'}</h2>
            <div className="flex gap-2">
              {typ === 'eingang' && postfachAktiv && (
                <Button
                  onClick={() => setZeigPostfach(true)}
                  title="Rechnungen aus dem Mailpostfach übernehmen"
                  variant="outline"
                  size="lg"
                >
                  📬 Postfach{postfachOffen > 0 && <span className="ml-1.5 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 text-xs font-semibold bg-blue-600 text-white rounded-full">{postfachOffen}</span>}
                </Button>
              )}
              {typ === 'eingang' && (
                <Button
                  onClick={() => { setImportPostfachId(null); setImportStartDatei(null); setZeigImport(true) }}
                  variant="outline"
                  size="lg"
                >
                  ↑ Importieren
                </Button>
              )}
              <Button
                onClick={() => { setFormModus('neu'); setSelectedId(null); setImportPrefill(null); setImportPostfachId(null) }}
                size="lg"
              >
                {lieferscheinModus ? '+ Neuer Lieferschein' : istAbschlagSeite ? '+ Neue Abschlagsrechnung' : '+ Neue Rechnung'}
              </Button>
              {!lieferscheinModus && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon-lg" loading={exportLaedt} aria-label="Weitere Aktionen" title="Weitere Aktionen">
                      <HugeiconsIcon icon={MoreHorizontalIcon} size={18} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-max">
                    <DropdownMenuItem className="whitespace-nowrap" onSelect={() => handleRechnungenExport('pdf')}>
                      <HugeiconsIcon icon={Pdf01Icon} size={16} />
                      Als PDF exportieren
                    </DropdownMenuItem>
                    <DropdownMenuItem className="whitespace-nowrap" onSelect={() => handleRechnungenExport('csv')}>
                      <HugeiconsIcon icon={Csv01Icon} size={16} />
                      Als CSV exportieren
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* Zeile 1: Typ links, Zeitraum rechts */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!istLieferscheinSeite && !istAbschlagSeite ? (
              <SegmentTabs<'eingang' | 'ausgang'>
                value={typ}
                onChange={(t) => { setTyp(t); setSelectedId(null); setSelectedLsIds(new Set()); setLsFilterRechnungId(null) }}
                aria-label="Rechnungstyp"
                tabs={[
                  { value: 'ausgang', label: 'Ausgang', icon: ArrowUpRight01Icon },
                  { value: 'eingang', label: 'Eingang', icon: ArrowDownLeft01Icon },
                ]}
              />
            ) : <span />}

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

          {/* Zeile 2: Suche + Status */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
              <HugeiconsIcon icon={Search01Icon} size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                data-search-input
                placeholder={lieferscheinModus ? 'Nummer, Partner oder Rechnung suchen…' : 'Nummer oder Partner suchen…'}
                value={suche}
                onChange={(e) => setSuche(e.target.value)}
                aria-label="Rechnungen durchsuchen"
                className="h-9 pl-9"
              />
            </div>

            {lieferscheinModus ? (
              <SelectFeld
                value={lsAbrechnungFilter}
                onChange={(e) => setLsAbrechnungFilter(e.target.value as typeof lsAbrechnungFilter)}
                aria-label="Abrechnungsstatus"
                className="min-w-44"
              >
                <option value="">Alle Status</option>
                <option value="offen">Nicht abgerechnet</option>
                <option value="entwurf">Rechnungsentwurf</option>
                <option value="abgerechnet">Abgerechnet</option>
              </SelectFeld>
            ) : (
              <StatusMultiSelect value={zahlungsstatus} onChange={setZahlungsstatus} />
            )}

            {typ !== 'eingang' && (
              <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-muted-foreground select-none hover:text-foreground">
                <Checkbox checked={nurUnversendet} onCheckedChange={(c) => setNurUnversendet(c === true)} />
                Noch nicht versendet
              </label>
            )}
          </div>

          {/* Fehlermeldung */}
          {fehler && (
            <div className="mt-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-xl px-4 py-2.5 text-sm text-red-700 dark:text-red-300 flex items-center justify-between">
              <span>{fehler}</span>
              <Button onClick={() => setFehler(null)} variant="ghost-muted" size="icon-xs" aria-label="Fehlermeldung schließen">×</Button>
            </div>
          )}
        </div>

        {/* Kennzahlen */}
        {liste.length > 0 && (
          <div className="shrink-0 px-6 pb-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(lieferscheinModus
                ? [
                    { label: 'Lieferscheine', wert: String(liste.length) },
                    { label: 'Nicht abgerechnet', wert: String(liste.filter(r => !r.lieferschein_zu_rechnung_id).length), farbe: 'text-amber-600 dark:text-amber-400' },
                    { label: 'Abgerechnet', wert: String(liste.filter(r => r.lieferschein_zu_rechnung_id != null && !r.lieferschein_rechnung_ist_entwurf).length), farbe: 'text-emerald-600 dark:text-emerald-400' },
                  ]
                : [
                    { label: 'Rechnungen', wert: String(liste.length) },
                    { label: 'Gesamt', wert: formatEuro(gesamt.brutto) },
                    { label: 'Offen', wert: formatEuro(gesamt.offen), farbe: 'text-amber-600 dark:text-amber-400' },
                  ]
              ).map(k => (
                <TitleCard key={k.label} heading={k.label} headingAs="h2" contentClassName="px-4 py-3">
                  <p className={cn('text-2xl leading-none font-semibold tracking-tight tabular-nums', k.farbe ?? 'text-foreground')}>{k.wert}</p>
                </TitleCard>
              ))}
            </div>
          </div>
        )}

        {ketteFilterId !== null && (
          <div className="shrink-0 px-6 pb-3">
            <div className="flex items-center gap-3 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg px-4 py-2.5 text-sm text-blue-800 dark:text-blue-300">
              <span className="shrink-0">🔗</span>
              <span>Zeigt nur die Ersatzrechnungs-Kette dieser Rechnung – andere Filter sind währenddessen deaktiviert.</span>
              <Button onClick={() => setKetteFilterId(null)} variant="ghost" size="sm" className="ml-auto">
                Zurücksetzen ✕
              </Button>
            </div>
          </div>
        )}

        {/* Tabelle */}
        <div ref={listContainerRef} tabIndex={0} className="flex-1 overflow-y-auto min-h-0 px-6 pb-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 dark:focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-sm">
          {lieferscheinModus && lsFilterRechnungId != null && (
            <div className="mb-3 flex items-center gap-3 bg-teal-50 dark:bg-teal-950 border border-teal-200 dark:border-teal-800 rounded-xl px-4 py-2.5">
              <span className="text-sm text-teal-700 dark:text-teal-300 flex-1">
                Filter: Lieferscheine zu <span className="font-mono font-semibold">{lsFilterLabel}</span>
              </span>
              <Button type="button" onClick={() => setLsFilterRechnungId(null)}
                variant="ghost" size="xs">
                Filter aufheben ×
              </Button>
            </div>
          )}
          {lieferscheinModus && selectedLsIds.size > 0 && (
            <div className="mb-3 flex items-center gap-3 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-2.5">
              <span className="text-sm text-blue-700 dark:text-blue-300 font-medium flex-1">
                {selectedLsIds.size} Lieferschein{selectedLsIds.size !== 1 ? 'e' : ''} ausgewählt
              </span>
              <Button type="button" onClick={() => setSelectedLsIds(new Set())}
                variant="ghost" size="xs">
                Auswahl aufheben
              </Button>
              <Button type="button"
                onClick={() => {
                  const selectedLs = (rechnungen ?? []).filter(r => selectedLsIds.has(r.id))
                  const dates = selectedLs.map(r => r.datum).sort()
                  setSrDatum(heuteIso())
                  setSrLeistungVon(dates[0] ?? '')
                  setSrLeistungBis(dates[dates.length - 1] ?? '')
                  setZeigSammelrechnung(true)
                }}
                size="sm">
                Sammelrechnung erstellen →
              </Button>
            </div>
          )}
          <DataTable<Rechnung>
            data={listeSortiert}
            columns={rechnungsSpalten}
            getRowId={(r) => String(r.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            onRowClick={(r) => { setSelectedId(r.id); setFormModus(null) }}
            getRowClassName={(r) => cn(
              selectedId === r.id && 'bg-muted hover:bg-muted',
              r.storniert && 'opacity-50',
            )}
            selectable={lieferscheinModus}
            selectedRowIds={[...selectedLsIds].map(String)}
            onSelectionChange={(ids) => {
              // Abgerechnete Lieferscheine können nicht in eine Sammelrechnung
              const erlaubt = new Set(listeSortiert.filter(r => !r.lieferschein_zu_rechnung_id).map(r => r.id))
              setSelectedLsIds(new Set(ids.map(Number).filter(id => erlaubt.has(id))))
            }}
            manualSort
            sort={sortFaellig ? { key: 'faellig', direction: sortFaellig } : null}
            onSortChange={(sort) => setSortFaellig(sort?.key === 'faellig' ? sort.direction : null)}
            emptyState={<p className="p-5 text-sm text-muted-foreground">Keine Rechnungen im gewählten Zeitraum.</p>}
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
              {formModus === 'neu'
                ? lieferscheinModus
                  ? 'Neuer Lieferschein'
                  : `Neue ${typ === 'ausgang' ? 'Ausgangsrechnung' : 'Eingangsrechnung'}`
                : selectedRechnung?.dokument_typ === 'Gutschrift'
                  ? 'Gutschrift bearbeiten'
                  : selectedRechnung?.dokument_typ === 'Lieferschein'
                    ? 'Lieferschein bearbeiten'
                    : 'Rechnung bearbeiten'}
            </h3>
            <ShadcnButton onClick={() => setFormModus(null)} variant="ghost" size="icon" aria-label="Schließen">
              <XIcon />
            </ShadcnButton>
            </div>
          </div>
          <div className="p-6">
            <RechnungForm
              key={importPrefill ? `import-${importKey}` : `manual-${formModus}-${selectedId ?? 'neu'}`}
              typ={formModus === 'bearbeiten' && selectedRechnung ? selectedRechnung.typ : typ}
              initial={formModus === 'bearbeiten' ? selectedRechnung ?? undefined : undefined}
              prefillFromAnalyse={formModus === 'neu' ? importPrefill ?? undefined : undefined}
              initialDokumentTyp={
                lieferscheinModus && formModus === 'neu' ? 'Lieferschein'
                  : istAbschlagSeite && formModus === 'neu' ? 'Abschlagsrechnung'
                  : undefined
              }
              vorKundeId={formModus === 'neu' ? vorKundeId : undefined}
              onSave={(data) => {
                setPendingEditRechnung(null)
                if (formModus === 'bearbeiten' && selectedId) {
                  return updateMutation.mutateAsync({ id: selectedId, data })
                }
                return createMutation.mutateAsync(data)
              }}
              onCancel={() => { setPendingEditRechnung(null); setFormModus(null) }}
            />
          </div>
        </div>
        </SeitenPanel>
      )}

      {/* Detail-Panel nur bei Auswahl, als eigene Karte rechts neben dem Seitenbereich */}
      {!formModus && selectedRechnung && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
        <div className="min-h-0 flex-1 overflow-hidden">
            <RechnungDetail
              key={`${selectedId ?? 0}-${detailVersion}`}
              rechnung={selectedRechnung}
              onClose={() => setSelectedId(null)}
              onEdit={() => setFormModus('bearbeiten')}
              onDelete={() => {
                if (confirm('Rechnung wirklich löschen?')) {
                  deleteMutation.mutate(selectedRechnung.id)
                }
              }}
              onFinalisiert={(r) => setPendingEditRechnung(r)}
              onZahlungErfasst={(r) => { setPendingEditRechnung(r); setDetailVersion(v => v + 1) }}
              onGutschriftCreated={(gs) => { setPendingEditRechnung(gs); setSelectedId(gs.id); setFormModus('bearbeiten') }}
              onErsatzrechnungCreated={(er) => { setPendingEditRechnung(er); setSelectedId(er.id); setFormModus('bearbeiten') }}
              onRechnungAusLs={(id) => rechnungAusLsMutation.mutate(id)}
              onSelectId={(id, isLieferschein, filterRechnungId) => {
                // Seitenwechsel wenn Ziel auf anderer Seite liegt
                if (isLieferschein && !istLieferscheinSeite) {
                  navigate(filterRechnungId !== undefined
                    ? `/lieferscheine?filterRechnungId=${filterRechnungId}`
                    : `/lieferscheine?id=${id}`)
                  return
                }
                if (!isLieferschein && istLieferscheinSeite) {
                  navigate(`/rechnungen?id=${id}`)
                  return
                }
                setTyp('ausgang')
                if (filterRechnungId !== undefined) {
                  setLsFilterRechnungId(filterRechnungId)
                  const r = (rechnungen ?? []).find(r => r.id === filterRechnungId)
                  setLsFilterLabel(r?.rechnungsnummer ?? `Rechnung #${filterRechnungId}`)
                  setSelectedId(null)
                } else {
                  setLsFilterRechnungId(null)
                  setSelectedId(id)
                }
              }}
              onLieferscheinAusRechnung={lieferscheinAktiv ? (id) => lieferscheinAusRechnungMutation.mutate(id) : undefined}
            />
        </div>
        </SeitenPanel>
      )}

      {/* Sammelrechnung-Dialog */}
      <Dialog open={zeigSammelrechnung} onOpenChange={(open) => { if (!open) setZeigSammelrechnung(false) }}>
          <DialogContent
            className="sm:max-w-sm p-6 gap-0 space-y-4"
            onInteractOutside={(e) => e.preventDefault()}
          >
            <div className="flex items-center justify-between pr-8">
              <DialogTitle>Sammelrechnung erstellen</DialogTitle>
            </div>
            <DialogDescription className="text-sm text-slate-500 dark:text-slate-400">
              Aus {selectedLsIds.size} Lieferschein{selectedLsIds.size !== 1 ? 'en' : ''} wird eine Sammelrechnung (Entwurf) erstellt.
            </DialogDescription>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Rechnungsdatum *</label>
                <DateInput value={srDatum} onChange={setSrDatum} required
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Leistung von</label>
                  <DateInput value={srLeistungVon} onChange={setSrLeistungVon}
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Leistung bis</label>
                  <DateInput value={srLeistungBis} onChange={setSrLeistungBis}
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-100" />
                </div>
              </div>
            </div>
            {sammelrechnungMutation.isError && (
              <p className="text-sm text-red-600 dark:text-red-400">{(sammelrechnungMutation.error as Error).message}</p>
            )}
            <div className="flex gap-2 pt-1">
              <Button
                onClick={() => sammelrechnungMutation.mutate({
                  lieferschein_ids: Array.from(selectedLsIds),
                  datum: srDatum,
                  leistung_von: srLeistungVon || undefined,
                  leistung_bis: srLeistungBis || undefined,
                })}
                disabled={!srDatum || sammelrechnungMutation.isPending}
                size="lg"
                className="flex-1"
              >
                {sammelrechnungMutation.isPending ? '…' : 'Sammelrechnung erstellen'}
              </Button>
              <Button onClick={() => setZeigSammelrechnung(false)}
                variant="outline" size="lg">
                Abbrechen
              </Button>
            </div>
          </DialogContent>
      </Dialog>
    </div>
  )
}
