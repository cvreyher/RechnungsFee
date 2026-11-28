import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { berechneAnlageS, getAnlageSPdfUrl, getUnternehmen, openUrl, type AnlageSErgebnis } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { ExportButtons } from '../../components/ExportButtons'
import { formatWirtschaftsjahrLabel } from '../../utils/wirtschaftsjahr'
import { useBuchungsjahre } from '../../hooks/useBuchungsjahre'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import { Alert02Icon, Calculator01Icon, Car01Icon, Coins01Icon, HandHelpingIcon, InformationCircleIcon, UserIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { cn } from 'cn'
import { TitleCard } from '@/components/card/components/title-card'
import { MetricPanel, MetricPanelGrid, MetricPanelItem, MetricPanelLabel, MetricPanelValue } from '@/components/metric-panel/components/metric-panel'

function euroFmt(v: string | number): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(Math.abs(n))
}

function Abschnitt({ titel, icon, children }: { titel: string; icon?: IconSvgElement; children: ReactNode }) {
  return (
    <TitleCard heading={titel} headingAs="h2" icon={icon ? <HugeiconsIcon icon={icon} /> : undefined} contentClassName="p-0">
      <div className="divide-y divide-border/60">{children}</div>
    </TitleCard>
  )
}

function Zeile({ badge, label, wert, wertClassName, bold = false, tabular = true }: {
  badge?: string; label: ReactNode; wert?: ReactNode; wertClassName?: string; bold?: boolean; tabular?: boolean
}) {
  return (
    <div className={cn('flex items-center gap-3 px-4 py-2.5', bold && 'bg-muted/40')}>
      {badge ? (
        <span className={cn(
          'inline-flex h-6 min-w-12 shrink-0 items-center justify-center rounded-md px-1.5 font-mono text-xs font-medium tabular-nums',
          bold ? 'bg-foreground text-background' : 'border border-border bg-muted text-foreground',
        )}>
          {badge}
        </span>
      ) : (
        <span className="w-12 shrink-0" />
      )}
      <span className={cn('flex-1 text-sm text-foreground', bold && 'font-medium')}>{label}</span>
      <span className={cn('text-right text-sm font-medium', tabular && 'tabular-nums', bold && 'text-base', wertClassName ?? 'text-foreground')}>
        {wert ?? <span className="text-muted-foreground/50">—</span>}
      </span>
    </div>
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

export function AnlageSPage() {
  const mxAuto = useMxAuto()
  const now = new Date()
  const [jahr, setJahr] = useState(now.getFullYear() - (now.getMonth() < 3 ? 1 : 0))
  const jahre = useBuchungsjahre()  // Issue #589: nur Jahre mit Buchungen + aktuelles
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })

  const [pdfFehler, setPdfFehler] = useState<string | null>(null)

  async function handlePdf() {
    setPdfFehler(null)
    try { await openUrl(await getAnlageSPdfUrl(jahr)) }
    catch (e) { setPdfFehler(e instanceof Error ? e.message : 'PDF-Export fehlgeschlagen') }
  }

  const { data, isLoading, error } = useQuery<AnlageSErgebnis>({
    queryKey: ['anlage-s', jahr],
    queryFn: () => berechneAnlageS(jahr),
  })

  const gv = data ? parseFloat(data.gewinn_verlust) : 0
  const istGewinn = gv >= 0
  const stammdatenUnvollstaendig = data && (!data.steuernummer || !data.finanzamt || !data.berufsbezeichnung)
  const steuerfreiSumme = data ? data.nebentaetigkeiten.reduce((s, n) => s + parseFloat(String(n.steuerfrei)), 0) : 0
  const gvKlasse = istGewinn ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
  const gvText = `${istGewinn ? '' : '− '}${euroFmt(gv)}`

  return (
    <div className={`w-full max-w-5xl px-6 pt-8 pb-6 ${mxAuto}`}>
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-5xl font-normal tracking-tight text-foreground">
            Anlage S – Einkünfte aus selbstständiger Arbeit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Anzeigehilfe für die Einkommensteuererklärung (§18 EStG) · Gewinn/Verlust aus der EÜR.
            Übertrage die Werte in{' '}
            <Button variant="link" type="button" onClick={() => openUrl('https://www.elster.de')}
              className="h-auto p-0 align-baseline">ELSTER</Button>{' '}
            oder gib sie an deinen Steuerberater.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SelectFeld value={jahr} onChange={e => setJahr(Number(e.target.value))} aria-label="Wirtschaftsjahr" className="w-36">
            {jahre.map(j => <option key={j} value={j}>{formatWirtschaftsjahrLabel(j, unternehmen?.geschaeftsjahr_beginn)}</option>)}
          </SelectFeld>
          {data && !isLoading && <ExportButtons formats={['pdf']} onExport={handlePdf} />}
        </div>
      </div>

      <div className="space-y-6">
        {isLoading && <p className="text-sm text-muted-foreground">Berechne…</p>}
        {pdfFehler && <Hinweis ton="fehler">{pdfFehler}</Hinweis>}
        {error && <Hinweis ton="fehler">{(error as Error).message}</Hinweis>}

        {data?.taetigkeitsart === 'gemischt' && (
          <Hinweis ton="warnung">
            <span className="font-medium">Hinweis:</span> Du hast gemischte Tätigkeit (freiberuflich + gewerblich) angegeben. Die Anlage S gilt nur für den freiberuflichen Anteil (§18 EStG). Für gewerbliche Einkünfte ist zusätzlich die <span className="font-medium">Anlage G</span> auszufüllen.
          </Hinweis>
        )}

        {data && (
          <>
            {/* Ergebnis auf einen Blick */}
            <MetricPanel>
              <div className="border-table-card-border bg-table-card shadow-table-card mt-0.5 overflow-hidden rounded-[14px] border">
                <MetricPanelGrid columns={3}>
                  <MetricPanelItem>
                    <MetricPanelLabel>{istGewinn ? `Gewinn ${jahr} (KZ 100)` : `Verlust ${jahr} (KZ 100)`}</MetricPanelLabel>
                    <MetricPanelValue className={gvKlasse}>{gvText}</MetricPanelValue>
                  </MetricPanelItem>
                  <MetricPanelItem>
                    <MetricPanelLabel>Steuerfreie Nebeneinnahmen</MetricPanelLabel>
                    <MetricPanelValue muted={data.nebentaetigkeiten.length === 0}>
                      {data.nebentaetigkeiten.length > 0 ? euroFmt(steuerfreiSumme) : '—'}
                    </MetricPanelValue>
                  </MetricPanelItem>
                  <MetricPanelItem>
                    <MetricPanelLabel>Stammdaten</MetricPanelLabel>
                    <MetricPanelValue className={stammdatenUnvollstaendig ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                      {stammdatenUnvollstaendig ? 'Unvollständig' : 'Vollständig'}
                    </MetricPanelValue>
                  </MetricPanelItem>
                </MetricPanelGrid>
              </div>
            </MetricPanel>

            {/* Persönliche Angaben */}
            <Abschnitt titel="Persönliche Angaben" icon={UserIcon}>
              <Zeile badge="Z. 1" label="Name, Vorname" tabular={false}
                wert={[data.nachname, data.vorname].filter(Boolean).join(', ') || undefined} />
              <Zeile label="Finanzamt" tabular={false} wert={data.finanzamt || undefined} />
              <Zeile badge="Z. 3" label="Steuernummer" wert={data.steuernummer || undefined} />
              <Zeile badge="Z. 4" label="Art der Tätigkeit (Berufsbezeichnung)" tabular={false} wert={data.berufsbezeichnung || undefined} />
            </Abschnitt>

            {/* Laufende Einkünfte */}
            <Abschnitt titel="Laufende Einkünfte (aus EÜR)" icon={Coins01Icon}>
              <Zeile badge="KZ 100"
                label={istGewinn ? 'Gewinn aus freiberuflicher Tätigkeit' : 'Verlust aus freiberuflicher Tätigkeit'}
                wert={gvText}
                wertClassName={istGewinn ? undefined : 'text-red-600 dark:text-red-400'} />
            </Abschnitt>

            {/* Issue #567: Einnahmen aus nebenberuflicher Tätigkeit (§ 3 Nr. 26/26a EStG) */}
            {data.nebentaetigkeiten.length > 0 && (
              <TitleCard heading="Einnahmen aus nebenberuflicher Tätigkeit" headingAs="h2"
                icon={<HugeiconsIcon icon={HandHelpingIcon} />} contentClassName="p-0"
                footer={
                  <p className="text-xs text-muted-foreground">
                    Zeilen nach Vordruck 2025. Der Gewinn oben ist bereits um den steuerfreien Teil gemindert. In ELSTER zusätzlich angeben, in welcher Zeile der steuerpflichtige Rest enthalten ist.
                  </p>
                }>
                <div className="divide-y divide-border/60">
                  {data.nebentaetigkeiten.map(n => (
                    <div key={n.zeile} className="divide-y divide-border/60">
                      <Zeile badge={`Z. ${n.zeile}`} tabular={false}
                        label={n.zeile === 57 ? 'aus der Tätigkeit als' : 'aus allen weiteren Tätigkeiten'}
                        wert={n.taetigkeit} />
                      <Zeile badge={`KZ ${n.zeile === 57 ? 191 : 193}`} label="Gesamtbetrag" wert={euroFmt(n.einnahmen)} />
                      <Zeile badge={`KZ ${n.zeile === 57 ? 192 : 194}`} label="davon als steuerfrei behandelt" wert={euroFmt(n.steuerfrei)} />
                    </div>
                  ))}
                </div>
              </TitleCard>
            )}

            {/* KFZ */}
            {data.kfz_hinweise.length > 0 && (
              <Abschnitt titel="KFZ – Privatnutzung" icon={Car01Icon}>
                {data.kfz_hinweise.map((k, i) => (
                  <Zeile key={i} badge="Z. 18" tabular={false}
                    label={`${k.bezeichnung}${k.kennzeichen ? ` (${k.kennzeichen})` : ''} – ${parseFloat(k.privat_anteil_prozent).toFixed(0)} % Privatanteil`}
                    wert="Betrag manuell ermitteln"
                    wertClassName="text-amber-600 dark:text-amber-400"
                  />
                ))}
              </Abschnitt>
            )}

            {/* Ergebnis */}
            <Abschnitt titel="Ergebnis" icon={Calculator01Icon}>
              <Zeile badge="KZ 100" bold
                label={istGewinn ? `Gewinn ${jahr} (ELSTER KZ 100)` : `Verlust ${jahr} (ELSTER KZ 100)`}
                wert={gvText}
                wertClassName={gvKlasse} />
            </Abschnitt>

            {/* KFZ-Hinweis */}
            {data.kfz_hinweise.length > 0 && (
              <Hinweis ton="warnung">
                <span className="font-medium">Zeile 18 – KFZ-Privatnutzung:</span> Bei der <span className="font-medium">1 %-Methode</span> ist der geldwerte Vorteil in Zeile 18 einzutragen. Bei der <span className="font-medium">Fahrtenbuchmethode</span> oder der <span className="font-medium">km-Pauschale</span> (Privatfahrzeug) entfällt Zeile 18.
              </Hinweis>
            )}

            {/* Fehlende Stammdaten */}
            {stammdatenUnvollstaendig && (
              <Hinweis ton="info">
                Einige Felder sind leer.{' '}
                <a href="/unternehmen" className="font-medium underline underline-offset-2">Einstellungen → Unternehmen</a>{' '}
                → Steuernummer, Finanzamt und Berufsbezeichnung hinterlegen.
              </Hinweis>
            )}

            <p className="text-xs text-muted-foreground">
              Grundlage: EÜR {jahr} (Ist-Versteuerung / Zuflussprinzip) · Zeilen- und KZ-Nummern nach Anlage S {jahr}.
              Diese Anzeigehilfe ersetzt keine Steuerberatung.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
