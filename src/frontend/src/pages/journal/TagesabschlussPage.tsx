import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Alert02Icon,
  Calendar01Icon,
  Calendar03Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  GridViewIcon,
  LockIcon,
} from '@hugeicons/core-free-icons'
import {
  getTagesabschluesse,
  pruefeTagesabschlussSignatur,
  downloadTagesabschlussPdf,
  type Tagesabschluss,
} from '../../api/client'
import { TagesabschlussDialog } from './TagesabschlussDialog'
import { InfoTooltip } from '../../components/InfoTooltip'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useDetailBreite } from '../../hooks/useDetailBreite'
import { ExportButtons } from '../../components/ExportButtons'
import { Button } from '@/components/button/components/button'
import { Button as ShadcnButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SegmentTabs } from '@/components/SegmentTabs'
import { SeitenPanel } from '@/components/seiten-panel'
import { TitleCard } from '@/components/card/components/title-card'
import { StatusBadge } from '@/components/status-badge/components/status-badge'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

function formatEuro(val: string | number): string {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function formatDatum(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

function formatUhrzeit(hms: string): string {
  return hms.slice(0, 5) + ' Uhr'
}

function differenzKlasse(differenz: number): string {
  if (differenz < -0.005) return 'text-red-600 dark:text-red-400'
  if (differenz > 0.005) return 'text-blue-600 dark:text-blue-400'
  return 'text-emerald-600 dark:text-emerald-400'
}

function DifferenzStatus({ differenz }: { differenz: number }) {
  return Math.abs(differenz) > 0.005 ? (
    <StatusBadge label="Differenz" appearance={{ variant: 'warning', icon: Alert02Icon }} />
  ) : (
    <StatusBadge label="Ausgeglichen" appearance={{ variant: 'success', icon: CheckmarkCircle02Icon }} />
  )
}

// ---------------------------------------------------------------------------
// Zählprotokoll aus JSON parsen und darstellen
// ---------------------------------------------------------------------------

const SCHEINE_LABEL: Record<string, string> = {
  '500': '500,00 €', '200': '200,00 €', '100': '100,00 €',
  '50': '50,00 €',   '20': '20,00 €',   '10': '10,00 €',  '5': '5,00 €',
}
const MUENZEN_LABEL: Record<string, string> = {
  '200': '2,00 €',  '100': '1,00 €',  '50': '0,50 €', '20': '0,20 €',
  '10': '0,10 €',   '5': '0,05 €',    '2': '0,02 €',  '1': '0,01 €',
}

type ZaehlZeile = { label: string; anzahl: number; betrag: number }

function ZaehlGruppe({ titel, zeilen }: { titel: string; zeilen: ZaehlZeile[] }) {
  if (zeilen.length === 0) return null
  return (
    <>
      <div className="border-b border-border bg-muted px-3 py-1 font-medium text-muted-foreground">
        {titel}
      </div>
      {zeilen.map((z) => (
        <div key={z.label} className="grid grid-cols-[1fr_48px_88px] gap-2 border-b border-border px-3 py-1">
          <span className="text-foreground tabular-nums">{z.label}</span>
          <span className="text-right text-muted-foreground tabular-nums">× {z.anzahl}</span>
          <span className="text-right font-medium text-foreground tabular-nums">{formatEuro(z.betrag)}</span>
        </div>
      ))}
    </>
  )
}

function ZaehlprotokollAnzeige({ json }: { json: string }) {
  let parsed: { scheine?: Record<string, number>; muenzen_cent?: Record<string, number> }
  try {
    parsed = JSON.parse(json)
  } catch {
    return <p className="text-xs text-muted-foreground italic">Zählprotokoll-Daten ungültig.</p>
  }

  const scheineZeilen = Object.entries(parsed.scheine ?? {})
    .filter(([, anz]) => anz > 0)
    .map(([wert, anz]) => ({
      label: SCHEINE_LABEL[wert] ?? `${wert} €`,
      anzahl: anz,
      betrag: parseInt(wert) * anz,
    }))

  const muenzenZeilen = Object.entries(parsed.muenzen_cent ?? {})
    .filter(([, anz]) => anz > 0)
    .map(([cent, anz]) => ({
      label: MUENZEN_LABEL[cent] ?? `${cent} Ct`,
      anzahl: anz,
      betrag: (parseInt(cent) / 100) * anz,
    }))

  if (scheineZeilen.length === 0 && muenzenZeilen.length === 0) {
    return <p className="text-xs text-muted-foreground italic">Alle Positionen waren 0.</p>
  }

  const gesamt =
    scheineZeilen.reduce((s, z) => s + z.betrag, 0) +
    muenzenZeilen.reduce((s, z) => s + z.betrag, 0)

  return (
    <div className="overflow-hidden rounded-lg border border-border text-xs">
      <ZaehlGruppe titel="Scheine" zeilen={scheineZeilen} />
      <ZaehlGruppe titel="Münzen" zeilen={muenzenZeilen} />
      <div className="grid grid-cols-[1fr_48px_88px] gap-2 bg-muted px-3 py-1.5 font-semibold text-foreground">
        <span className="col-span-2">Gesamt</span>
        <span className="text-right tabular-nums">{formatEuro(gesamt)}</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Signatur-Block
// ---------------------------------------------------------------------------

type SignaturErgebnis = { gueltig: boolean; gespeichert: string | null; berechnet: string }

function SignaturBlock({ abschluss }: { abschluss: Tagesabschluss }) {
  const [ergebnis, setErgebnis] = useState<SignaturErgebnis | null>(null)
  const [laden, setLaden] = useState(false)

  async function pruefen() {
    setLaden(true)
    try {
      const res = await pruefeTagesabschlussSignatur(abschluss.id)
      setErgebnis(res)
    } catch (e) {
      toast.error('Signatur konnte nicht geprüft werden', { description: e instanceof Error ? e.message : undefined })
    } finally {
      setLaden(false)
    }
  }

  const hash = abschluss.signatur

  return (
    <TitleCard
      heading={
        <span className="inline-flex items-center gap-1">
          Integritätsprüfung (SHA-256)
          <InfoTooltip text="Jeder Eintrag wird mit einem SHA-256-Hash digital signiert. Damit kann bei einer Betriebsprüfung bewiesen werden, dass keine nachträglichen Änderungen vorgenommen wurden (GoBD-Konformität nach §146 AO)." />
        </span>
      }
      headingAs="div"
      action={
        <Button variant="outline" size="xs" onClick={pruefen} loading={laden} disabled={laden}>
          {laden ? 'Prüfe…' : ergebnis ? 'Erneut prüfen' : 'Prüfen'}
        </Button>
      }
      contentClassName="space-y-2 px-4 py-3"
    >
      {hash ? (
        <p className="font-mono text-[11px] break-all text-muted-foreground">{hash}</p>
      ) : (
        <p className="text-xs text-amber-600 italic dark:text-amber-400">Keine Signatur gespeichert (Altdaten vor GoBD-Update).</p>
      )}

      {ergebnis && (
        <div
          className={cn(
            'rounded-md border px-3 py-2 text-xs font-medium',
            ergebnis.gueltig
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
          )}
        >
          {ergebnis.gueltig ? (
            <span className="flex items-start gap-1.5">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="mt-px shrink-0" />
              Signatur gültig – Datensatz wurde seit dem Abschluss nicht verändert.
            </span>
          ) : (
            <>
              <span className="flex items-start gap-1.5">
                <HugeiconsIcon icon={CancelCircleIcon} size={14} className="mt-px shrink-0" />
                Signatur ungültig – mögliche Manipulation!
              </span>
              <div className="mt-1.5 space-y-0.5 font-mono text-[11px] font-normal break-all">
                <div><span className="text-red-500">Gespeichert:</span> {ergebnis.gespeichert ?? '(leer)'}</div>
                <div><span className="text-red-500">Berechnet:  </span> {ergebnis.berechnet}</div>
              </div>
            </>
          )}
        </div>
      )}
    </TitleCard>
  )
}

// ---------------------------------------------------------------------------
// Detail-Panel eines einzelnen Abschlusses
// ---------------------------------------------------------------------------

function Kennzahl({ label, wert, className }: { label: string; wert: ReactNode; className?: string }) {
  return (
    <div>
      <span className="mb-0.5 block text-xs text-muted-foreground">{label}</span>
      <span className={cn('font-medium text-foreground tabular-nums', className)}>{wert}</span>
    </div>
  )
}

function AbschlussDetail({ a, onClose }: { a: Tagesabschluss; onClose: () => void }) {
  const differenz = parseFloat(a.differenz)
  const hatDifferenz = Math.abs(differenz) > 0.005

  async function exportEinzel() {
    // Datum als Monat exportieren (einzelner Tag liegt immer in einem Monat)
    const monat = a.datum.slice(0, 7) // YYYY-MM
    try {
      await downloadTagesabschlussPdf({ zeitraum: 'monat', wert: monat })
    } catch (e) {
      toast.error('PDF-Export fehlgeschlagen', { description: e instanceof Error ? e.message : undefined })
    }
  }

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
          <h3 className="min-w-0 truncate text-2xl font-normal tracking-tight text-foreground tabular-nums">
            Tagesabschluss {formatDatum(a.datum)}
          </h3>
          <ExportButtons formats={['pdf']} onExport={exportEinzel} className="shrink-0" />
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
          Abgeschlossen um {formatUhrzeit(a.uhrzeit)} · {a.kassenbewegungen_anzahl} Buchungen
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <DifferenzStatus differenz={differenz} />
          {a.signatur ? (
            <StatusBadge label="Signiert" appearance={{ variant: 'secondary', icon: LockIcon }} />
          ) : (
            <StatusBadge label="Keine Signatur" appearance={{ variant: 'warning', icon: Alert02Icon }} />
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pb-6">
        {/* Kennzahlen */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <Kennzahl label="Anfangsbestand" wert={formatEuro(a.anfangsbestand)} />
          <Kennzahl label="Buchungen gesamt" wert={a.kassenbewegungen_anzahl} />
          <Kennzahl label="Einnahmen (Bar)" wert={formatEuro(a.einnahmen_bar)} className="text-emerald-600 dark:text-emerald-400" />
          <Kennzahl label="Ausgaben (Bar)" wert={formatEuro(a.ausgaben_bar)} className="text-red-600 dark:text-red-400" />
          <Kennzahl label="Soll-Endbestand" wert={formatEuro(a.soll_endbestand)} />
          <Kennzahl label="Ist-Endbestand" wert={formatEuro(a.ist_endbestand)} />
          <Kennzahl
            label="Differenz"
            wert={hatDifferenz ? formatEuro(differenz) : formatEuro(0)}
            className={differenzKlasse(differenz)}
          />
        </div>

        {/* Differenz-Begründung */}
        {hatDifferenz && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
            <span className="font-medium text-amber-700 tabular-nums dark:text-amber-300">
              Differenz {formatEuro(a.differenz)}
            </span>
            {a.differenz_buchungsart && (
              <span className="ml-2 text-xs text-amber-600 dark:text-amber-400">· {a.differenz_buchungsart}</span>
            )}
            {a.differenz_begruendung && (
              <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">{a.differenz_begruendung}</p>
            )}
          </div>
        )}

        {/* Zählprotokoll */}
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Zählprotokoll</p>
          {a.zaehlung_json ? (
            <ZaehlprotokollAnzeige json={a.zaehlung_json} />
          ) : (
            <p className="text-xs text-muted-foreground italic">Kein Zählprotokoll erfasst.</p>
          )}
        </div>

        {/* Signatur */}
        <SignaturBlock abschluss={a} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Differenz-Statistik
// ---------------------------------------------------------------------------

function DifferenzStatistik({ abschluesse }: { abschluesse: Tagesabschluss[] }) {
  if (abschluesse.length === 0) return null

  const gesamt = abschluesse.length
  const mitDifferenz = abschluesse.filter((a) => Math.abs(parseFloat(a.differenz)) > 0.005)
  const mankos = mitDifferenz.filter((a) => parseFloat(a.differenz) < -0.005)
  const ueberschuesse = mitDifferenz.filter((a) => parseFloat(a.differenz) > 0.005)

  const differenzQuote = mitDifferenz.length / gesamt
  const zeigeWarnung = differenzQuote > 0.05 && gesamt >= 5

  const durchschnittAbsolut =
    mitDifferenz.length > 0
      ? mitDifferenz.reduce((s, a) => s + Math.abs(parseFloat(a.differenz)), 0) /
        mitDifferenz.length
      : 0

  const maxManko = mankos.length > 0
    ? Math.min(...mankos.map((a) => parseFloat(a.differenz)))
    : null
  const maxUeberschuss = ueberschuesse.length > 0
    ? Math.max(...ueberschuesse.map((a) => parseFloat(a.differenz)))
    : null

  const wertKlasse = 'text-2xl leading-none font-semibold tracking-tight tabular-nums'

  return (
    <TitleCard
      heading="Differenz-Statistik"
      headingAs="h2"
      action={
        <span className={cn('text-xs tabular-nums', zeigeWarnung ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>
          {gesamt} {gesamt === 1 ? 'Abschluss' : 'Abschlüsse'}
        </span>
      }
      contentClassName="p-0"
      footer={
        mitDifferenz.length > 0 ? (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Ø Differenz (absolut):</span>
            <span className="font-semibold text-foreground tabular-nums">{formatEuro(durchschnittAbsolut)}</span>
          </div>
        ) : undefined
      }
    >
      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4 [&>*]:bg-table-card">
        <div className="px-4 py-3">
          <span className="mb-1.5 block text-xs text-muted-foreground">Ausgeglichen</span>
          <span className={cn(wertKlasse, 'text-emerald-600 dark:text-emerald-400')}>
            {gesamt - mitDifferenz.length}
          </span>
          <span className="ml-1 text-xs text-muted-foreground tabular-nums">
            ({Math.round(((gesamt - mitDifferenz.length) / gesamt) * 100)} %)
          </span>
        </div>

        <div className="px-4 py-3">
          <span className="mb-1.5 block text-xs text-muted-foreground">Mit Differenz</span>
          <span className={cn(wertKlasse, mitDifferenz.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground')}>
            {mitDifferenz.length}
          </span>
          <span className="ml-1 text-xs text-muted-foreground tabular-nums">
            ({Math.round(differenzQuote * 100)} %)
          </span>
        </div>

        <div className="px-4 py-3">
          <span className="mb-1.5 block text-xs text-muted-foreground">Mankos</span>
          <span className={cn(wertKlasse, mankos.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
            {mankos.length}
          </span>
          {maxManko !== null && (
            <span className="mt-1 block text-xs text-red-600/80 tabular-nums dark:text-red-400/80">
              bis {formatEuro(maxManko)}
            </span>
          )}
        </div>

        <div className="px-4 py-3">
          <span className="mb-1.5 block text-xs text-muted-foreground">Überschüsse</span>
          <span className={cn(wertKlasse, ueberschuesse.length > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-muted-foreground')}>
            {ueberschuesse.length}
          </span>
          {maxUeberschuss !== null && (
            <span className="mt-1 block text-xs text-blue-600/80 tabular-nums dark:text-blue-400/80">
              bis {formatEuro(maxUeberschuss)}
            </span>
          )}
        </div>
      </div>

      {/* Warnung >5% */}
      {zeigeWarnung && (
        <div className="flex items-start gap-2 border-t border-amber-500/30 bg-amber-500/10 px-4 py-2.5">
          <HugeiconsIcon icon={Alert02Icon} size={16} className="mt-px shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="text-xs text-amber-800 dark:text-amber-300">
            <span className="font-semibold">Häufige Differenzen: </span>
            Bei {mitDifferenz.length} von {gesamt} Abschlüssen (
            {Math.round(differenzQuote * 100)} %) wurde eine Kassendifferenz festgestellt.
            Ab 5 % empfiehlt sich eine Überprüfung der Kassiergewohnheiten.
          </p>
        </div>
      )}
    </TitleCard>
  )
}

// ---------------------------------------------------------------------------
// Hauptseite
// ---------------------------------------------------------------------------

type ExportZeitraum = 'monat' | 'jahr' | 'alle'

const spalten: TableColumn<Tagesabschluss>[] = [
  {
    key: 'datum',
    header: 'Datum',
    width: '8rem',
    sortable: true,
    verticalAlign: 'middle',
    sortValue: (a) => `${a.datum} ${a.uhrzeit}`,
    cell: (a) => (
      <div className="tabular-nums">
        <span className="block font-medium text-foreground">{formatDatum(a.datum)}</span>
        <span className="block text-xs text-muted-foreground">{formatUhrzeit(a.uhrzeit)}</span>
      </div>
    ),
  },
  {
    key: 'soll_endbestand',
    header: 'Soll',
    align: 'right',
    sortable: true,
    verticalAlign: 'middle',
    collapsePriority: 2,
    sortValue: (a) => parseFloat(a.soll_endbestand),
    cell: (a) => <span className="text-muted-foreground tabular-nums">{formatEuro(a.soll_endbestand)}</span>,
  },
  {
    key: 'ist_endbestand',
    header: 'Ist',
    align: 'right',
    sortable: true,
    verticalAlign: 'middle',
    sortValue: (a) => parseFloat(a.ist_endbestand),
    cell: (a) => <span className="font-medium text-foreground tabular-nums">{formatEuro(a.ist_endbestand)}</span>,
  },
  {
    key: 'differenz',
    header: 'Differenz',
    align: 'right',
    sortable: true,
    verticalAlign: 'middle',
    sortValue: (a) => parseFloat(a.differenz),
    cell: (a) => {
      const d = parseFloat(a.differenz)
      return (
        <span className={cn('font-medium tabular-nums', differenzKlasse(d))}>
          {Math.abs(d) > 0.005 ? formatEuro(d) : formatEuro(0)}
        </span>
      )
    },
  },
  {
    key: 'kassenbewegungen_anzahl',
    header: 'Buchungen',
    width: '7rem',
    align: 'right',
    sortable: true,
    verticalAlign: 'middle',
    collapsePriority: 1,
    cell: (a) => <span className="text-muted-foreground tabular-nums">{a.kassenbewegungen_anzahl}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    width: '10rem',
    verticalAlign: 'middle',
    sortable: true,
    sortValue: (a) => (Math.abs(parseFloat(a.differenz)) > 0.005 ? 1 : 0),
    cell: (a) => (
      <div className="flex items-center gap-2">
        <DifferenzStatus differenz={parseFloat(a.differenz)} />
        {a.signatur ? (
          <span title="Signiert" aria-label="Signiert" className="text-muted-foreground">
            <HugeiconsIcon icon={LockIcon} size={14} />
          </span>
        ) : (
          <span title="Keine Signatur" aria-label="Keine Signatur" className="text-amber-600 dark:text-amber-400">
            <HugeiconsIcon icon={Alert02Icon} size={14} />
          </span>
        )}
      </div>
    ),
  },
]

export function TagesabschlussPage() {
  const mxAuto = useMxAuto()
  const qc = useQueryClient()
  const detailBreite = useDetailBreite('tagesabschluss')
  const [ausgewaehltId, setAusgewaehltId] = useState<number | null>(null)
  const [dialogOffen, setDialogOffen] = useState(false)

  // Export-Leiste
  const heute = new Date()
  const aktuellesJahr = String(heute.getFullYear())
  const aktuellerMonat = `${aktuellesJahr}-${String(heute.getMonth() + 1).padStart(2, '0')}`
  const [exportZeitraum, setExportZeitraum] = useState<ExportZeitraum>('monat')
  const [exportWert, setExportWert] = useState(aktuellerMonat)

  const { data: abschluesse = [], isLoading } = useQuery({
    queryKey: ['tagesabschluss'],
    queryFn: getTagesabschluesse,
  })

  const ausgewaehlt = abschluesse.find((a) => a.id === ausgewaehltId) ?? null

  function toggleDetail(id: number) {
    setAusgewaehltId((prev) => (prev === id ? null : id))
  }

  function wechsleZeitraum(z: ExportZeitraum) {
    setExportZeitraum(z)
    if (z === 'monat' && exportWert.length !== 7) setExportWert(aktuellerMonat)
    if (z === 'jahr' && exportWert.length !== 4) setExportWert(aktuellesJahr)
  }

  async function handleExport() {
    try {
      if (exportZeitraum === 'alle') {
        await downloadTagesabschlussPdf({ zeitraum: 'alle' })
      } else {
        await downloadTagesabschlussPdf({ zeitraum: exportZeitraum, wert: exportWert })
      }
    } catch (e) {
      toast.error('PDF-Export fehlgeschlagen', { description: e instanceof Error ? e.message : undefined })
    }
  }

  return (
    <div className="flex h-full">
      <div className={cn('flex min-h-0 w-full min-w-0 max-w-5xl flex-1 flex-col', mxAuto)}>
        <div className="shrink-0 px-6 pt-8 pb-6">
          {/* Header */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-5xl font-normal tracking-tight text-foreground">
                Tagesabschlüsse
                <InfoTooltip text="Der Tagesabschluss dokumentiert den Kassenstand am Tagesende. Er ist nach §146 AO und den GoBD für jeden Tag vorgeschrieben, an dem Bargeschäfte stattfanden, und nach dem Erstellen unveränderlich. Bei einer Betriebsprüfung dient er als lückenloser Nachweis." side="bottom" />
              </h1>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                {abschluesse.length > 0
                  ? `${abschluesse.length} Abschlüsse gespeichert`
                  : 'Noch keine Abschlüsse vorhanden'}
              </p>
            </div>
            <Button size="lg" onClick={() => setDialogOffen(true)}>
              + Heute abschließen
            </Button>
          </div>

          {/* Export-Leiste */}
          {abschluesse.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">PDF-Export:</span>
              <SegmentTabs<ExportZeitraum>
                value={exportZeitraum}
                onChange={wechsleZeitraum}
                tabs={[
                  { value: 'monat', label: 'Monat', icon: Calendar03Icon },
                  { value: 'jahr', label: 'Jahr', icon: Calendar01Icon },
                  { value: 'alle', label: 'Alle', icon: GridViewIcon },
                ]}
                aria-label="Export-Zeitraum"
              />

              {exportZeitraum === 'monat' && (
                <Input
                  type="month"
                  value={exportWert}
                  onChange={(e) => setExportWert(e.target.value)}
                  aria-label="Monat"
                  className="w-auto tabular-nums"
                />
              )}

              {exportZeitraum === 'jahr' && (
                <Input
                  type="number"
                  value={exportWert}
                  onChange={(e) => setExportWert(e.target.value)}
                  min="2000"
                  max="2099"
                  aria-label="Jahr"
                  className="w-24 tabular-nums"
                />
              )}

              <div className="ml-auto">
                <ExportButtons formats={['pdf']} onExport={handleExport} />
              </div>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pb-6">
          {/* Differenz-Statistik */}
          {!isLoading && <DifferenzStatistik abschluesse={abschluesse} />}

          {/* Liste */}
          <DataTable<Tagesabschluss>
            data={abschluesse}
            columns={spalten}
            getRowId={(a) => String(a.id)}
            rowSizing="content"
            autoHeight
            height={320}
            loading={isLoading}
            defaultSort={{ key: 'datum', direction: 'desc' }}
            onRowClick={(a) => toggleDetail(a.id)}
            getRowClassName={(a) => cn(
              ausgewaehltId === a.id && 'bg-primary/10 shadow-[inset_2px_0_0_var(--color-primary)] hover:bg-primary/15',
            )}
            emptyState={
              <p className="p-8 text-center text-sm text-muted-foreground">Noch kein Tagesabschluss durchgeführt.</p>
            }
          />
        </div>
      </div>

      {/* Detail-Panel als eigene Karte rechts neben dem Seitenbereich */}
      {ausgewaehlt && (
        <SeitenPanel breite={detailBreite} className="shrink-0">
          <div className="min-h-0 flex-1 overflow-hidden">
            <AbschlussDetail key={ausgewaehlt.id} a={ausgewaehlt} onClose={() => setAusgewaehltId(null)} />
          </div>
        </SeitenPanel>
      )}

      {/* Dialog */}
      {dialogOffen && (
        <TagesabschlussDialog
          onClose={() => setDialogOffen(false)}
          onSuccess={() => {
            setDialogOffen(false)
            qc.invalidateQueries({ queryKey: ['tagesabschluss'] })
            qc.invalidateQueries({ queryKey: ['tagesabschluss-fehlt-gestern'] })
          }}
        />
      )}
    </div>
  )
}
