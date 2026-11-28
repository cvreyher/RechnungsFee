import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  berechneJahresUStVA, getJahresUStVAPdfUrl,
  getUnternehmen, openUrl,
} from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { ExportButtons } from '../../components/ExportButtons'
import { useBuchungsjahre } from '../../hooks/useBuchungsjahre'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import type { ReactNode } from 'react'
import { Alert02Icon, Calculator01Icon, Coins01Icon, InformationCircleIcon, Invoice03Icon, PercentSquareIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { cn } from 'cn'
import { TitleCard } from '@/components/card/components/title-card'
import { MetricPanel, MetricPanelGrid, MetricPanelItem, MetricPanelLabel, MetricPanelValue } from '@/components/metric-panel/components/metric-panel'

const KZ_META: [string, string, string, boolean][] = [
  ['A. Steuerpflichtige Ausgangsumsätze', '81', 'Umsätze 19 % – Bemessungsgrundlage', false],
  ['', '86', 'Umsätze 7 % – Bemessungsgrundlage', false],
  ['B. Steuerfreie Umsätze mit Vorsteuerabzug', '41', 'Innergemeinschaftliche Lieferungen (§4 Nr. 1b)', false],
  ['', '43', 'Weitere steuerfreie Umsätze mit Vorsteuerabzug (z. B. Ausfuhrlieferungen)', false],
  // Issue #492 - bei Kleinunternehmern zeigt die Seite Kz 48 gesondert (§19-Umsätze)
  ['Steuerfreie Umsätze ohne Vorsteuerabzug', '48', 'Umsätze nach §4 Nr. 8 bis 29 UStG (z. B. Heilberufe, Unterricht)', false],
  ['Nicht im Inland steuerbare Umsätze', '21', 'Nicht steuerbare sonstige Leistungen im übrigen Gemeinschaftsgebiet (§3a Abs. 2 UStG)', false],
  ['', '45', 'Übrige nicht im Inland steuerbare Umsätze (u. a. §3a Abs. 2 UStG Drittland)', false],
  ['C. Innergemeinschaftliche Erwerbe', '89', 'Steuerpflichtige Erwerbe 19 % – Bemessungsgrundlage', false],
  ['', '93', 'Steuerpflichtige Erwerbe 7 % – Bemessungsgrundlage', false],
  ['', '90', 'Steuerpflichtige Erwerbe 0 % – Bemessungsgrundlage', false],
  ['', '95', 'Steuerpflichtige Erwerbe zu anderen Steuersätzen – Bemessungsgrundlage', false],
  ['', '98', 'Umsatzsteuer zu anderen Steuersätzen (ig. Erwerb)', true],
  ['D. Leistungsempfänger als Steuerschuldner (§13b UStG)', '46', 'Sonstige Leistungen EU-Unternehmer (§13b Abs. 1)', false],
  ['', '47', 'Umsatzsteuer §13b Abs. 1', true],
  ['', '84', 'Andere §13b-Leistungen (Abs. 2 Nr. 1, 2, 4–12)', false],
  ['', '85', 'Umsatzsteuer §13b Abs. 2', true],
  ['F. Abziehbare Vorsteuerbeträge', '66', 'Vorsteuer aus Rechnungen (§15 Abs. 1 Satz 1 Nr. 1 UStG)', false],
  ['', '61', 'Vorsteuer ig. Erwerb (§15 Abs. 1 Satz 1 Nr. 3 UStG)', false],
  ['', '67', 'Vorsteuer aus §13b-Leistungen (§15 Abs. 1 Satz 1 Nr. 4 UStG)', false],
]

// Issue #459: Kennzahlen, für die auch ein Kleinunternehmer selbst Steuer schuldet (wie _KU_KZ im Backend)
const KU_SONDERFALL_KZ: [string, string, boolean][] = KZ_META
  .filter(([, nr]) => ['89', '93', '90', '95', '98', '46', '47', '84', '85'].includes(nr))
  .map(([, nr, label, istSteuer]) => [nr, label, istSteuer])

function euroFmt(v: string | number): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function KZZeile({ kz, label, wert, istSteuer = false, bold = false }:
  { kz: string; label: string; wert: string; istSteuer?: boolean; bold?: boolean }) {
  const n = parseFloat(wert)
  const negativ = n < 0
  return (
    <div className={cn('flex items-center gap-3 px-4 py-2.5', bold && 'bg-muted/40')}>
      <span className={cn(
        'inline-flex h-6 w-9 shrink-0 items-center justify-center rounded-md font-mono text-xs font-medium tabular-nums',
        bold ? 'bg-foreground text-background' : 'border border-border bg-muted text-foreground',
      )}>
        {kz}
      </span>
      <span className={cn('flex-1 text-sm', istSteuer ? 'text-xs text-muted-foreground' : bold ? 'font-medium text-foreground' : 'text-foreground')}>
        {label}
      </span>
      <span className={cn('text-sm font-medium tabular-nums', negativ ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground', bold && 'text-base')}>
        {n === 0 ? <span className="text-muted-foreground/50">—</span> : euroFmt(wert)}
      </span>
    </div>
  )
}

function Abschnitt({ titel, icon, children }: { titel: string; icon?: IconSvgElement; children: ReactNode }) {
  return (
    <TitleCard heading={titel} headingAs="h2" icon={icon ? <HugeiconsIcon icon={icon} /> : undefined} contentClassName="p-0">
      <div className="divide-y divide-border/60">{children}</div>
    </TitleCard>
  )
}

const HINWEIS = {
  info: 'border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300',
  warnung: 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-300',
  fehler: 'border-red-500/30 bg-red-500/5 text-red-700 dark:text-red-300',
  neutral: 'border-border bg-muted/40 text-muted-foreground',
} as const

function Hinweis({ ton, children }: { ton: keyof typeof HINWEIS; children: ReactNode }) {
  return (
    <div className={cn('flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm', HINWEIS[ton])}>
      <HugeiconsIcon icon={ton === 'info' || ton === 'neutral' ? InformationCircleIcon : Alert02Icon} size={16} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

export function JahresUStPage() {
  const mxAuto = useMxAuto()
  const now = new Date()
  const [jahr, setJahr] = useState(now.getFullYear() - 1)
  const jahre = useBuchungsjahre(jahr)  // Issue #589: Jahre mit Buchungen + aktuelles + gewähltes
  const [pdfFehler, setPdfFehler] = useState<string | null>(null)
  const [pdfOk, setPdfOk] = useState(false)

  const { data: unt } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })

  const { data, isLoading, error } = useQuery({
    queryKey: ['jahres-ustva', jahr],
    queryFn: () => berechneJahresUStVA(jahr),
    enabled: !!unt,
  })

  // Kennzahlwert per Nummer (z. B. "81") - die Felder heißen kz_81, kz_86 …
  const kzWert = (nr: string): string =>
    String((data as unknown as Record<string, string | number | undefined> | undefined)?.[`kz_${nr}`] ?? '0')

  async function handlePdf() {
    setPdfFehler(null); setPdfOk(false)
    try {
      await openUrl(await getJahresUStVAPdfUrl(jahr))
      setPdfOk(true)
    } catch (e) {
      setPdfFehler(e instanceof Error ? e.message : 'PDF-Export fehlgeschlagen')
    }
  }

  // KZ-Tabelle nur Zeilen ≠ 0, nach Abschnitt gruppiert
  const gruppen = data && !data.ist_kleinunternehmer ? (() => {
    const result: { abschnitt: string; zeilen: typeof KZ_META }[] = []
    let aktGruppe: { abschnitt: string; zeilen: typeof KZ_META } | null = null
    for (const meta of KZ_META) {
      const [abschnitt, nr] = meta
      const wert = parseFloat(kzWert(nr))
      if (wert === 0) continue
      const eff: string = abschnitt || aktGruppe?.abschnitt || ''
      if (!aktGruppe || (abschnitt && abschnitt !== aktGruppe.abschnitt)) {
        aktGruppe = { abschnitt: eff, zeilen: [] }
        result.push(aktGruppe)
      }
      aktGruppe.zeilen.push(meta)
    }
    return result
  })() : []

  const zahllast = data ? parseFloat(data.zahllast) : 0
  const restschuld = data ? parseFloat(data.restschuld) : 0

  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-5xl font-normal tracking-tight text-foreground">Jahresumsatzsteuererklärung</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Anzeigehilfe für die USt 2A – berechnet aus allen Journalbuchungen des Wirtschaftsjahres (Ist-Versteuerung).
            Übertrage die Kennziffern in{' '}
            <Button variant="link" type="button" onClick={() => openUrl('https://www.elster.de')}
              className="h-auto p-0 align-baseline">ELSTER</Button>{' '}
            oder gib sie an deinen Steuerberater.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SelectFeld value={jahr} onChange={e => setJahr(Number(e.target.value))} aria-label="Wirtschaftsjahr" className="w-28">
            {jahre.map(j => <option key={j} value={j}>{j}</option>)}
          </SelectFeld>
          {data && <ExportButtons formats={['pdf']} onExport={handlePdf} />}
        </div>
      </div>

      <div className="space-y-6">
        {isLoading && <p className="text-sm text-muted-foreground">Berechne…</p>}
        {pdfOk && <Hinweis ton="info">PDF wurde geöffnet.</Hinweis>}
        {pdfFehler && <Hinweis ton="fehler">{pdfFehler}</Hinweis>}
        {error && <Hinweis ton="fehler">{(error as Error).message}</Hinweis>}

        {data && data.ist_kleinunternehmer && (
          <>
            <Abschnitt titel="Kleinunternehmer § 19 UStG – Zeile 23" icon={Invoice03Icon}>
              <KZZeile kz="48"
                label="Umsätze, für die als KU keine USt geschuldet wird (§19 Abs. 1 UStG)"
                wert={data.kz_48} bold />
            </Abschnitt>
            <Hinweis ton="info">
              Als Kleinunternehmer § 19 UStG schuldest du keine Umsatzsteuer.
              Trage den Gesamtumsatz ({euroFmt(data.kz_48)}) in ELSTER ein (USt 2A, Zeile 23 / KZ 48) –
              das Finanzamt prüft damit, ob du die § 19-Grenze eingehalten hast.
            </Hinweis>
            {/* Issue #459: Steuer als Leistungsempfänger schuldet auch der Kleinunternehmer */}
            {KU_SONDERFALL_KZ.some(([nr]) => parseFloat(kzWert(nr)) !== 0) && (
              <>
                <Abschnitt titel="Steuer als Leistungsempfänger (§13b UStG / ig. Erwerb)" icon={PercentSquareIcon}>
                  {KU_SONDERFALL_KZ.filter(([nr]) => parseFloat(kzWert(nr)) !== 0)
                    .map(([nr, label, istSteuer]) => (
                      <KZZeile key={nr} kz={nr} label={label} wert={kzWert(nr)} istSteuer={istSteuer} />
                    ))}
                </Abschnitt>
                <Hinweis ton="warnung">
                  Diese Umsatzsteuer schuldest du auch als Kleinunternehmer – ohne Vorsteuerabzug.
                  Zu zahlen sind {euroFmt(data.zahllast)}.
                </Hinweis>
              </>
            )}
          </>
        )}

        {data && !data.ist_kleinunternehmer && (
          <>
            {/* Ergebnis auf einen Blick */}
            <MetricPanel>
              <div className="border-table-card-border bg-table-card shadow-table-card mt-0.5 overflow-hidden rounded-[14px] border">
                <MetricPanelGrid columns={3}>
                  <MetricPanelItem>
                    <MetricPanelLabel>{zahllast < 0 ? 'Überschuss (Erstattung)' : 'Jahresumsatzsteuer'}</MetricPanelLabel>
                    <MetricPanelValue className={zahllast < 0 ? 'text-emerald-600 dark:text-emerald-400' : undefined}>{euroFmt(data.zahllast)}</MetricPanelValue>
                  </MetricPanelItem>
                  <MetricPanelItem>
                    <MetricPanelLabel>Vorauszahlungen (KZ 76)</MetricPanelLabel>
                    <MetricPanelValue muted={data.gespeicherte_perioden === 0}>
                      {data.gespeicherte_perioden > 0 ? euroFmt(data.summe_vorauszahlungen) : '—'}
                    </MetricPanelValue>
                  </MetricPanelItem>
                  <MetricPanelItem>
                    <MetricPanelLabel>{restschuld < 0 ? 'Verbleibender Überschuss' : 'Verbleibende Zahllast'}</MetricPanelLabel>
                    <MetricPanelValue
                      muted={data.gespeicherte_perioden === 0}
                      className={data.gespeicherte_perioden > 0 && restschuld < 0 ? 'text-emerald-600 dark:text-emerald-400' : undefined}
                    >
                      {data.gespeicherte_perioden > 0 ? euroFmt(data.restschuld) : '—'}
                    </MetricPanelValue>
                  </MetricPanelItem>
                </MetricPanelGrid>
              </div>
            </MetricPanel>

            {gruppen.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                Keine Buchungen im Wirtschaftsjahr {jahr}.
              </div>
            ) : gruppen.map(({ abschnitt, zeilen }) => (
              <Abschnitt key={abschnitt} titel={abschnitt}>
                {zeilen.map(([, nr, bezeichnung, istSteuer]) => (
                  <KZZeile key={nr} kz={nr} label={bezeichnung} wert={kzWert(nr)} istSteuer={istSteuer} />
                ))}
              </Abschnitt>
            ))}

            <Abschnitt titel="H. Jahressteuer" icon={Calculator01Icon}>
              <KZZeile kz="—"
                label={zahllast < 0 ? 'Verbleibender Überschuss (Erstattung)' : 'Jahresumsatzsteuer'}
                wert={data.zahllast} bold />
            </Abschnitt>

            {data.gespeicherte_perioden > 0 ? (
              <Abschnitt titel={`Vorauszahlungsanrechnung (${data.gespeicherte_perioden} Voranmeldungen gespeichert)`} icon={Coins01Icon}>
                <KZZeile kz="76" label="Summe geleistete Vorauszahlungen (aus gespeicherten Voranmeldungen)"
                  wert={data.summe_vorauszahlungen} />
                <KZZeile kz="—"
                  label={restschuld < 0 ? 'Verbleibender Überschuss (Erstattung)' : 'Verbleibende Zahllast'}
                  wert={data.restschuld} bold />
              </Abschnitt>
            ) : (
              <Hinweis ton="neutral">
                Keine Voranmeldungen für {jahr} gespeichert – trage geleistete Vorauszahlungen manuell in ELSTER ein (KZ 76).
              </Hinweis>
            )}

            {data.hat_ig_transaktionen && (
              <Hinweis ton="fehler">
                <span className="font-medium">Anlage UR erforderlich:</span> Im Journal existieren
                innergemeinschaftliche Umsätze (KZ 41/89/93) oder §13b-Leistungen (KZ 46/84).
                Die Anlage UR ist separat in ELSTER auszufüllen (Aufschlüsselung nach EU-Ländern).
              </Hinweis>
            )}

            <p className="text-xs text-muted-foreground">
              Grundlage: Journalbuchungen {data.von} bis {data.bis} (Ist-Versteuerung / Zuflussprinzip).
              Nicht abgedeckt: KZ 62 (Einfuhrumsatzsteuer), KZ 50 (unterjähriger §19-Wechsel), Reiseleistungen §25.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
