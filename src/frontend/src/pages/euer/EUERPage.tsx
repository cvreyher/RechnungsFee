import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowUpRight01Icon,
  Calculator01Icon,
  CreditCardIcon,
  Invoice01Icon,
  MoneyReceive01Icon,
  MoneySend01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons'
import { berechneEUER, berechneEUERDetail, getEUERPdfUrl, getJournalBelegUrl, getUnternehmen, openUrl, type EUERErgebnis, type EUERDetailErgebnis, type EUERKatBuchung } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { ExportButtons } from '../../components/ExportButtons'
import { OffeneAnschaffungenHinweis } from '../../components/OffeneAnschaffungenHinweis'
import { formatWirtschaftsjahrLabel } from '../../utils/wirtschaftsjahr'
import { useBuchungsjahre } from '../../hooks/useBuchungsjahre'
import { SelectFeld } from '@/components/SelectFeld'
import { Button } from '@/components/button/components/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { TitleCard } from '@/components/card/components/title-card'
import {
  MetricPanel,
  MetricPanelGrid,
  MetricPanelItem,
  MetricPanelLabel,
  MetricPanelValue,
} from '@/components/metric-panel/components/metric-panel'

const ABSCHNITT_LABEL: Record<string, string> = {
  A: 'A – Betriebseinnahmen',
  B: 'B – Betriebsausgaben',
  H: 'Entnahmen / Einlagen (nachrichtlich)',
}

const ABSCHNITT_ICON: Record<string, typeof MoneyReceive01Icon> = {
  A: MoneyReceive01Icon,
  B: MoneySend01Icon,
}

const HINWEIS_AMBER = 'rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-300'
const HINWEIS_BLAU = 'rounded-xl border border-blue-500/30 bg-blue-500/5 px-3 py-2 text-xs text-blue-700 dark:text-blue-300'
const HINWEIS_ROT = 'rounded-xl border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-700 dark:text-red-300'

function euroFmt(v: string | number): string {
  const n = typeof v === 'string' ? parseFloat(v) : v
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n)
}

function formatDatumKurz(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

/** Einzelposten einer Kategorie: Rechnungs- und Zahlungsnummer mit Link. Storno-Gegenbuchungen
 *  werden als eingerückte Unterzeile direkt unter ihr Original gebündelt (Badge „storniert"
 *  am Original); mit stornierteAusblenden werden komplette Paare (Original + Gegenbuchung)
 *  zusammen ausgeblendet, nie einzeln - nur so summiert die Liste weiterhin zur Kategorie-Summe. */
function KatBuchungen({ buchungen, stornierteAusblenden }: { buchungen: EUERKatBuchung[]; stornierteAusblenden: boolean }) {
  const navigate = useNavigate()
  const [fehler, setFehler] = useState<string | null>(null)

  async function oeffneZahlungsbeleg(id: number) {
    setFehler(null)
    try { await openUrl(await getJournalBelegUrl(id)) }
    catch (e) { setFehler(e instanceof Error ? e.message : 'Zahlungsbeleg konnte nicht geöffnet werden') }
  }

  // Paarbildung: Gegenbuchung -> ihr Original (über storno_von_belegnr = Belegnr. des Originals)
  const eintraege = new Map(buchungen.map(b => [b.belegnr, b]))
  const gruppiert: { original: EUERKatBuchung; gegenbuchung: EUERKatBuchung | null }[] = []
  for (const b of buchungen) {
    if (b.ist_storno) {
      const original = b.storno_von_belegnr ? eintraege.get(b.storno_von_belegnr) : undefined
      if (original) {
        const paar = gruppiert.find(g => g.original === original)
        if (paar) paar.gegenbuchung = b
        else gruppiert.push({ original, gegenbuchung: b })
        continue
      }
      // Original nicht in derselben Kategorie/Zeitrums-Sicht (z. B. Storno in anderem Jahr):
      // Gegenbuchung bleibt als eigene Zeile sichtbar.
      gruppiert.push({ original: b, gegenbuchung: null })
    } else {
      gruppiert.push({ original: b, gegenbuchung: null })
    }
  }
  // Original hat die Gegenbuchung als Eigenschaft (storniert/storno_belegnr) - nachträglich verdrahten,
  // falls die Gegenbuchung im gleichen Durchlauf schon einer anderen Original-Referenz zugeordnet war
  for (const g of gruppiert) {
    if (!g.gegenbuchung && g.original.storniert && g.original.storno_belegnr) {
      g.gegenbuchung = eintraege.get(g.original.storno_belegnr) ?? null
    }
  }

  const sichtbar = stornierteAusblenden
    ? gruppiert.filter(g => !(g.original.storniert || (g.original.ist_storno && g.gegenbuchung == null)))
    : gruppiert

  if (sichtbar.length === 0) return null

  const zeile = (b: EUERKatBuchung, stornoVariante: boolean, durchgestrichen: boolean) => (
    <div key={`${b.id}-${stornoVariante}`} className={cn('flex items-center gap-2 py-0.5 pr-4 text-[11px]', stornoVariante ? 'pl-20' : 'pl-14')}>
      <span className="shrink-0 tabular-nums text-muted-foreground/70">{formatDatumKurz(b.datum)}</span>
      <span className={cn('min-w-0 flex-1 truncate', durchgestrichen ? 'text-muted-foreground/70 line-through' : 'text-muted-foreground')}>
        {b.beschreibung}
        {durchgestrichen && b.storno_belegnr && (
          <Badge variant="warning" size="sm" shape="rounded" className="ml-1.5 align-baseline no-underline">
            storniert ↯ {b.storno_belegnr}
          </Badge>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {b.rechnung_id != null && b.rechnungsnummer && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            title="Zur Rechnung springen"
            onClick={() => navigate(`/rechnungen?open=${b.rechnung_id}`)}
            className="h-5 gap-1 px-1.5 text-[10px] text-blue-600 dark:text-blue-400"
          >
            <HugeiconsIcon icon={Invoice01Icon} className="size-3" />
            {b.rechnungsnummer}
            <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-3" />
          </Button>
        )}
        <Button
          type="button"
          variant="ghost-muted"
          size="xs"
          title="Zahlungsbeleg öffnen"
          onClick={() => oeffneZahlungsbeleg(b.id)}
          className="h-5 gap-1 px-1.5 font-mono text-[10px]"
        >
          <HugeiconsIcon icon={CreditCardIcon} className="size-3" />
          {b.belegnr}
          <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-3" />
        </Button>
      </span>
      <span className={cn('w-24 shrink-0 text-right tabular-nums', parseFloat(b.betrag) < 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
        {euroFmt(b.betrag)}
      </span>
    </div>
  )

  return (
    <div className="pb-1.5">
      {fehler && <p className="pb-1 pl-14 pr-4 text-[10px] text-red-600 dark:text-red-400">{fehler}</p>}
      {sichtbar.map(g => (
        <div key={g.original.id} className={g.original.storniert ? 'opacity-60' : ''}>
          {zeile(g.original, false, g.original.storniert)}
          {g.gegenbuchung && zeile(g.gegenbuchung, true, false)}
        </div>
      ))}
    </div>
  )
}

function SummenZeile({ label, betrag }: { label: ReactNode; betrag: string }) {
  const n = parseFloat(betrag)
  return (
    <div className="flex w-full items-center justify-between gap-3 text-sm font-medium">
      <span>{label}</span>
      <span className={cn('text-right tabular-nums', n < 0 && 'text-red-600 dark:text-red-400')}>
        {euroFmt(betrag)}
      </span>
    </div>
  )
}

export function EUERPage() {
  const mxAuto = useMxAuto()
  const now = new Date()
  const [jahr, setJahr] = useState(now.getFullYear() - (now.getMonth() < 3 ? 1 : 0))
  const [pdfFehler, setPdfFehler] = useState<string | null>(null)
  const [detailansicht, setDetailansicht] = useState(false)
  const [stornierteAusblenden, setStornierteAusblenden] = useState(false)
  const jahre = useBuchungsjahre()  // Issue #589: nur Jahre mit Buchungen + aktuelles
  const { data: unternehmen } = useQuery({ queryKey: ['unternehmen'], queryFn: getUnternehmen })

  const { data: ergebnis, isLoading, error } = useQuery<EUERErgebnis>({
    queryKey: ['euer-berechnen', jahr],
    queryFn: () => berechneEUER(jahr),
  })

  const { data: detail } = useQuery<EUERDetailErgebnis>({
    queryKey: ['euer-kategorien', jahr],
    queryFn: () => berechneEUERDetail(jahr),
    enabled: detailansicht,
  })

  async function handlePdf() {
    setPdfFehler(null)
    try { await openUrl(await getEUERPdfUrl(jahr)) }
    catch (e) { setPdfFehler(e instanceof Error ? e.message : 'PDF-Export fehlgeschlagen') }
  }

  // Zeilen nach Abschnitt gruppieren
  const abschnitte = ergebnis
    ? Object.entries(
        ergebnis.zeilen.reduce<Record<string, typeof ergebnis.zeilen>>((acc, z) => {
          ;(acc[z.abschnitt] ??= []).push(z)
          return acc
        }, {})
      ).sort(([a], [b]) => a.localeCompare(b))
    : []

  // Detail-Index für schnellen Zugriff per Zeilen-Nr.
  const detailByZeile = detail
    ? Object.fromEntries(detail.zeilen.map(z => [z.zeile, z]))
    : {}

  const gewinn = ergebnis ? parseFloat(ergebnis.gewinn_verlust) : 0

  return (
    <div className={cn('w-full max-w-5xl px-6 pt-8 pb-6', mxAuto)}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-5xl font-normal tracking-tight text-foreground">
            EÜR
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Einnahmen-Überschuss-Rechnung · berechnet aus Journalbuchungen nach Ist-Versteuerung (Zuflussprinzip). Anzeigehilfe für ELSTER oder Steuerberater.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isLoading && <span className="text-sm text-muted-foreground">Berechne…</span>}
          <SelectFeld
            aria-label="Wirtschaftsjahr"
            title="Wirtschaftsjahr"
            value={jahr}
            onChange={e => setJahr(Number(e.target.value))}
            className="w-44"
          >
            {jahre.map(j => <option key={j} value={j}>{formatWirtschaftsjahrLabel(j, unternehmen?.geschaeftsjahr_beginn)}</option>)}
          </SelectFeld>
          {ergebnis && <ExportButtons formats={['pdf']} onExport={handlePdf} />}
        </div>
      </div>

      <div className="space-y-6">
        {pdfFehler && <div className={HINWEIS_ROT}>{pdfFehler}</div>}

        {error && (
          <div role="alert" className={HINWEIS_ROT}>
            {(error as Error).message}
          </div>
        )}

        {ergebnis && (
          <>
            <MetricPanel>
              <div className="border-table-card-border bg-table-card shadow-table-card mt-0.5 overflow-hidden rounded-[14px] border">
                <MetricPanelGrid columns={3}>
                  <MetricPanelItem>
                    <MetricPanelLabel>Betriebseinnahmen</MetricPanelLabel>
                    <MetricPanelValue className="tabular-nums text-emerald-600 dark:text-emerald-400">
                      {euroFmt(ergebnis.summe_einnahmen)}
                    </MetricPanelValue>
                  </MetricPanelItem>
                  <MetricPanelItem>
                    <MetricPanelLabel>Betriebsausgaben</MetricPanelLabel>
                    <MetricPanelValue className="tabular-nums text-red-600 dark:text-red-400">
                      {euroFmt(ergebnis.summe_ausgaben)}
                    </MetricPanelValue>
                  </MetricPanelItem>
                  <MetricPanelItem>
                    <MetricPanelLabel>{gewinn >= 0 ? 'Gewinn' : 'Verlust'}</MetricPanelLabel>
                    <MetricPanelValue className={cn('tabular-nums', gewinn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                      {euroFmt(ergebnis.gewinn_verlust)}
                    </MetricPanelValue>
                  </MetricPanelItem>
                </MetricPanelGrid>
              </div>
            </MetricPanel>

            {(ergebnis.ist_kleinunternehmer || (ergebnis.nicht_zugeordnet ?? []).length > 0) && (
              <div className="space-y-2">
                {ergebnis.ist_kleinunternehmer && (
                  <div className={HINWEIS_AMBER}>
                    Kleinunternehmer §19 UStG – Umsatzsteuer-Zeilen (15, 48) sind 0.
                  </div>
                )}

                {/* Issue #470: Beträge auf unbekannten Zeilen fließen in keine Summe ein */}
                {(ergebnis.nicht_zugeordnet ?? []).map(nz => (
                  <div key={nz.zeile} role="alert" className={HINWEIS_ROT}>
                    <strong className="font-medium">Nicht in der Summe enthalten:</strong> {euroFmt(nz.betrag)} aus {nz.kategorien.length === 1 ? 'der Kategorie' : 'den Kategorien'} „{nz.kategorien.join('“, „')}“ stehen auf EÜR-Zeile {nz.zeile}, die RechnungsFee nicht kennt. Der Gewinn ist dadurch falsch. Ordne unter <strong className="font-medium">Stammdaten → Kategorien</strong> eine Zeile aus der Liste zu.
                  </div>
                ))}
              </div>
            )}

            {ergebnis.zeilen.length > 0 && (
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  variant={detailansicht ? 'default' : 'outline'}
                  size="sm"
                  aria-pressed={detailansicht}
                  onClick={() => setDetailansicht(v => !v)}
                >
                  <HugeiconsIcon icon={Search01Icon} />
                  Aufschlüsselung
                </Button>
                {detailansicht && (
                  <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-muted-foreground">
                    <Checkbox
                      checked={stornierteAusblenden}
                      onCheckedChange={v => setStornierteAusblenden(v === true)}
                    />
                    Stornierte ausblenden
                  </label>
                )}
              </div>
            )}

            {abschnitte.map(([abschnitt, zeilen]) => {
              const icon = ABSCHNITT_ICON[abschnitt]
              const footer = abschnitt === 'A'
                ? <SummenZeile label={`Summe Betriebseinnahmen (Z. ${ergebnis.zeile_summe_einnahmen})`} betrag={ergebnis.summe_einnahmen} />
                : abschnitt === 'B'
                  ? <SummenZeile label={`Summe Betriebsausgaben (Z. ${ergebnis.zeile_summe_ausgaben})`} betrag={ergebnis.summe_ausgaben} />
                  : undefined
              return (
                <TitleCard
                  key={abschnitt}
                  heading={ABSCHNITT_LABEL[abschnitt] ?? abschnitt}
                  headingAs="h2"
                  icon={icon ? <HugeiconsIcon icon={icon} /> : undefined}
                  contentClassName="p-0"
                  footer={footer}
                >
                  <div className="divide-y divide-border/60">
                    {zeilen.map(z => {
                      const d = detailByZeile[z.zeile]
                      return (
                        <div key={z.zeile}>
                          <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                            <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">Z. {z.zeile}</span>
                            <span className="min-w-0 flex-1 text-foreground">{z.bezeichnung}</span>
                            <span className={cn('shrink-0 text-right font-medium tabular-nums', parseFloat(z.betrag) < 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground')}>
                              {euroFmt(z.betrag)}
                            </span>
                          </div>
                          {detailansicht && d && d.kategorien.length > 0 && (
                            <div className="divide-y divide-border/40 bg-muted/40">
                              {d.kategorien.map(k => (
                                <div key={k.name}>
                                  <div className="flex items-center gap-3 py-1.5 pl-10 pr-4">
                                    <span className="shrink-0 text-xs text-muted-foreground/60">└</span>
                                    <span className="flex-1 text-xs text-muted-foreground">{k.name}</span>
                                    <span className={cn('text-right text-xs tabular-nums', parseFloat(k.betrag) < 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>
                                      {euroFmt(k.betrag)}
                                    </span>
                                  </div>
                                  {/* Einzelposten: Rechnungsnummer (→ Rechnung) und Zahlungsnummer (→ Zahlungsbeleg) */}
                                  <KatBuchungen buchungen={k.buchungen} stornierteAusblenden={stornierteAusblenden} />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </TitleCard>
              )
            })}

            {/* Ergebnis: ggf. Gewinnermittlung (Issue #567: steuerfreie Einnahmen § 3 Nr. 26/26a wieder abziehen) + Gewinn/Verlust */}
            <TitleCard
              heading="Ergebnis"
              headingAs="h2"
              icon={<HugeiconsIcon icon={Calculator01Icon} />}
              contentClassName="p-0"
              footer={
                <div className="flex w-full items-center justify-between gap-3 text-base font-medium">
                  <span>{gewinn >= 0 ? 'Gewinn' : 'Verlust'}</span>
                  <span className={cn('text-right tabular-nums', gewinn >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
                    {euroFmt(ergebnis.gewinn_verlust)}
                  </span>
                </div>
              }
            >
              <div className="divide-y divide-border/60">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 text-foreground">Überschuss (Betriebseinnahmen − Betriebsausgaben)</span>
                  <span className="shrink-0 text-right tabular-nums">{euroFmt(ergebnis.ueberschuss)}</span>
                </div>
                {parseFloat(ergebnis.abzug_steuerfrei) > 0 && (
                  <>
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">Z. {ergebnis.zeile_steuerfrei}</span>
                      <span className="min-w-0 flex-1 text-foreground">
                        abzüglich steuerfreier Einnahmen nach § 3 Nr. 26, 26a, 26b EStG
                        <span className="block text-xs text-muted-foreground">
                          {ergebnis.steuerfrei_taetigkeiten.map(t =>
                            `${t.taetigkeit}: ${euroFmt(t.steuerfrei)} von ${euroFmt(t.einnahmen)} (Freibetrag ${euroFmt(t.freibetrag)})`
                          ).join(' · ')}
                        </span>
                      </span>
                      <span className="shrink-0 text-right tabular-nums text-red-600 dark:text-red-400">−{euroFmt(ergebnis.abzug_steuerfrei)}</span>
                    </div>
                    <p className="px-4 py-2.5 text-xs text-muted-foreground">
                      Der Freibetrag gilt je Person und Jahr für alle begünstigten Tätigkeiten zusammen. Hast du ihn schon anderweitig genutzt (z. B. als Arbeitnehmer im Verein), passe den Betrag in ELSTER an. Betriebsausgaben, die mit den steuerfreien Einnahmen zusammenhängen, sind nur abziehbar, soweit sie den Freibetrag übersteigen.
                    </p>
                  </>
                )}
              </div>
            </TitleCard>

            {/* Anlage AVEÜR – AfA automatisch oder Hinweis */}
            {parseFloat(ergebnis.aveur_afa) > 0 ? (
              <div className={HINWEIS_BLAU}>
                <strong className="font-medium">Anlage AVEÜR:</strong> AfA {ergebnis.jahr} ({euroFmt(ergebnis.aveur_afa)}) wurde automatisch aus dem Anlagenverzeichnis in Zeile {ergebnis.zeile_afa} eingetragen.
                {parseFloat(ergebnis.anlage_zugaenge) > 0 && (
                  <span className="ml-1">Anlagezugänge {ergebnis.jahr}: {euroFmt(ergebnis.anlage_zugaenge)}.</span>
                )}
              </div>
            ) : ergebnis.offene_anschaffungen?.length ? null : parseFloat(ergebnis.anlage_zugaenge) > 0 ? (
              <div className={HINWEIS_AMBER}>
                <strong className="font-medium">Anlagezugänge {ergebnis.jahr}:</strong> {euroFmt(ergebnis.anlage_zugaenge)} (KFZ, EDV o.ä.) – erfasse die Wirtschaftsgüter unter <strong className="font-medium">Auswertung → Anlage AVEÜR</strong>, damit die AfA automatisch in Zeile {ergebnis.zeile_afa} einfließt.
              </div>
            ) : null}

            <OffeneAnschaffungenHinweis liste={ergebnis.offene_anschaffungen} />

            {ergebnis.zeilen.length === 0 && (
              <div className="rounded-xl border border-dashed border-border bg-muted/40 p-6 text-center text-sm text-muted-foreground">
                Keine Buchungen für {jahr} gefunden.
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Grundlage: Journalbuchungen {ergebnis.jahr} · Ist-Versteuerung (Zahlungsdatum).
            </p>
          </>
        )}
      </div>
    </div>
  )
}
