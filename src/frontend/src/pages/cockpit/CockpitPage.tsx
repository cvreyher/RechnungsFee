import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTip,
  ResponsiveContainer, ReferenceLine,
  type TooltipContentProps,
} from 'recharts'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowDown01Icon,
  Calendar01Icon,
  Calendar03Icon,
  Calendar04Icon,
  ChartColumnIcon,
  PieChartIcon,
  PercentIcon,
} from '@hugeicons/core-free-icons'
import { cn } from 'cn'
import { getCockpit, type CockpitDaten, type CockpitMonatsbalken } from '../../api/client'
import { useMxAuto } from '../../hooks/useAnsicht'
import { useBuchungsjahre } from '../../hooks/useBuchungsjahre'
import { SelectFeld } from '@/components/SelectFeld'
import { SegmentTabs } from '@/components/SegmentTabs'
import { InfoTooltip } from '../../components/InfoTooltip'
import { TrendBadge, type TrendTone } from '@/components/trend-badge'
import { TitleCard } from '@/components/card/components/title-card'
import { Button } from '@/components/button/components/button'
import { Badge } from '@/components/status-badge/components/ui/badge'
import { DataTable, type TableColumn } from '@/components/table/components/data-table'
import {
  MetricPanel,
  MetricPanelChart,
  MetricPanelChartAction,
  MetricPanelChartHeader,
  MetricPanelChartTitle,
  MetricPanelContent,
  MetricPanelDelta,
  MetricPanelGrid,
  MetricPanelItem,
  MetricPanelLabel,
  MetricPanelToggle,
  MetricPanelToggleGroup,
  MetricPanelValue,
} from '@/components/metric-panel/components/metric-panel'
import { OffeneAnschaffungenHinweis } from '../../components/OffeneAnschaffungenHinweis'

// ── Hilfsfunktionen ────────────────────────────────────────────────────────────

const eur = (v: number) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(v)

const pct = (v: number) =>
  new Intl.NumberFormat('de-DE', { style: 'decimal', maximumFractionDigits: 1 }).format(v) + ' %'

const vorzeichen = (v: number, suffix: string) =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(v) + suffix

// Y-Achse: unter 1.000 € volle Beträge, darüber in Tausend mit max. einer Nachkommastelle
// (vorher immer toFixed(0) in Tausend → Werte unter 500 € erschienen alle als „0k“, Issue #472)
const achse = (v: number) =>
  Math.abs(v) < 1000
    ? new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v)
    : new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }).format(v / 1000) + 'k'

const DONUT_FARBEN = [
  '#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#3b82f6',
  '#14b8a6','#f97316','#84cc16','#06b6d4','#a855f7','#ef4444',
]

const FARBE = {
  einnahmen: '#10b981',
  ausgaben: '#f87171',
  gewinn: '#3b82f6',
  verlust: '#ef4444',
  marge: '#8b5cf6',
} as const

const TEXT_POSITIV = 'text-emerald-600 dark:text-emerald-400'
const TEXT_NEGATIV = 'text-red-600 dark:text-red-400'

// Achsen/Raster erben die Farbe vom Wrapper (text-muted-foreground) – so passen sie zu hell/dunkel
const ACHSE_TICK = { fontSize: 11, fill: 'currentColor' }
const RASTER = { stroke: 'currentColor', strokeOpacity: 0.15, strokeDasharray: '3 3' }

// ── Recharts-Tooltip im Notra-Stil ─────────────────────────────────────────────

function ChartTooltip({
  active, payload, label, format = (v) => eur(v) + ' (netto)',
}: Pick<TooltipContentProps<number, string>, 'active' | 'payload' | 'label'> & { format?: (v: number) => string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
      {label !== undefined && <p className="mb-1 font-medium">{label}</p>}
      {payload.map((p) => (
        <p key={String(p.name ?? p.dataKey)} className="flex items-center gap-2 tabular-nums">
          <span className="size-2 shrink-0 rounded-full" style={{ background: p.color ?? p.payload?.fill }} />
          <span className="text-muted-foreground">{p.name}:</span>
          {p.value == null ? '—' : format(Number(p.value))}
        </p>
      ))}
    </div>
  )
}

// ── Zeitraum-Wahl ──────────────────────────────────────────────────────────────

type Zeitraum = 'monat' | 'quartal' | 'jahr'

function useZeitraum() {
  const jetzt = new Date()
  const aktJahr = jetzt.getFullYear()
  const aktMonat = jetzt.getMonth() + 1

  const [art, setArt] = useState<Zeitraum>('monat')
  const [jahr, setJahr] = useState(aktJahr)
  const [monat, setMonat] = useState(aktMonat)
  const [quartal, setQuartal] = useState(Math.ceil(aktMonat / 3))

  const wert =
    art === 'monat'   ? `${jahr}-${String(monat).padStart(2, '0')}` :
    art === 'quartal' ? `${jahr}-Q${quartal}` :
    String(jahr)

  const jahre = useBuchungsjahre()  // Issue #589: nur Jahre mit Buchungen + aktuelles

  return { art, setArt, jahr, setJahr, monat, setMonat, quartal, setQuartal, wert, jahre }
}

const MONATE_DE = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez']

// ── Kennzahlen + Vergleich mit der Vorperiode ──────────────────────────────────

type KpiKey = 'einnahmen' | 'ausgaben' | 'gewinn' | 'marge'

type Kennzahl = {
  key: KpiKey
  label: string
  wert: string
  farbe?: string
  tooltip: string
  delta: { text: string; tone: TrendTone } | null
}

const summe = (zeilen: CockpitMonatsbalken[], feld: 'einnahmen' | 'ausgaben' | 'gewinn') =>
  zeilen.reduce((s, z) => s + z[feld], 0)

const marge = (ein: number, gewinn: number) => (ein !== 0 ? (gewinn / ein) * 100 : null)

/** Vorperiode gleicher Länge im selben Jahr (Vormonat bzw. Vorquartal) – sonst null. */
function vorperiode(balken: CockpitMonatsbalken[]) {
  const aktuell = balken.filter((b) => b.in_periode)
  const n = aktuell.length
  if (n === 0 || n >= 12) return null
  const erster = Math.min(...aktuell.map((b) => b.monat_nr))
  if (erster - n < 1) return null
  const vorher = balken.filter((b) => b.monat_nr >= erster - n && b.monat_nr < erster)
  return { aktuell, vorher, label: n === 1 ? 'Vormonat' : n === 3 ? 'Vorquartal' : 'Vorperiode' }
}

function relDelta(jetzt: number, vorher: number, hoeherIstGut: boolean) {
  if (vorher === 0) return null
  const d = ((jetzt - vorher) / Math.abs(vorher)) * 100
  const tone: TrendTone = Math.abs(d) < 0.05 ? 'flat' : (d > 0) === hoeherIstGut ? 'up' : 'down'
  return { text: vorzeichen(d, ' %'), tone }
}

function kennzahlen(data: CockpitDaten) {
  const { kpis } = data
  const vp = vorperiode(data.monatsbalken)

  let deltas: Record<KpiKey, Kennzahl['delta']> = { einnahmen: null, ausgaben: null, gewinn: null, marge: null }
  if (vp) {
    const jetzt = {
      ein: summe(vp.aktuell, 'einnahmen'), aus: summe(vp.aktuell, 'ausgaben'), gew: summe(vp.aktuell, 'gewinn'),
    }
    const vor = {
      ein: summe(vp.vorher, 'einnahmen'), aus: summe(vp.vorher, 'ausgaben'), gew: summe(vp.vorher, 'gewinn'),
    }
    const mJetzt = marge(jetzt.ein, jetzt.gew)
    const mVor = marge(vor.ein, vor.gew)
    const pp = mJetzt !== null && mVor !== null ? mJetzt - mVor : null
    deltas = {
      einnahmen: relDelta(jetzt.ein, vor.ein, true),
      ausgaben: relDelta(jetzt.aus, vor.aus, false),
      gewinn: relDelta(jetzt.gew, vor.gew, true),
      marge: pp === null ? null : { text: vorzeichen(pp, ' Pp'), tone: Math.abs(pp) < 0.05 ? 'flat' : pp > 0 ? 'up' : 'down' },
    }
  }

  const liste: Kennzahl[] = [
    {
      key: 'einnahmen',
      label: 'Einnahmen',
      wert: eur(kpis.einnahmen),
      farbe: TEXT_POSITIV,
      tooltip: 'Summe aller Zahlungseingänge ohne Umsatzsteuer im gewählten Zeitraum.',
      delta: deltas.einnahmen,
    },
    {
      key: 'ausgaben',
      label: 'Ausgaben',
      wert: eur(kpis.ausgaben),
      farbe: TEXT_NEGATIV,
      tooltip: 'Summe aller Betriebsausgaben ohne abzugsfähige Vorsteuer im gewählten Zeitraum. Anschaffungen wie Software, Computer oder Fahrzeuge zählen über die Abschreibung (AfA) aus dem Anlagenverzeichnis, nicht mit dem Kaufpreis.',
      delta: deltas.ausgaben,
    },
    {
      key: 'gewinn',
      label: 'Gewinn',
      wert: eur(kpis.gewinn),
      farbe: kpis.gewinn >= 0 ? TEXT_POSITIV : TEXT_NEGATIV,
      tooltip: 'Einnahmen minus Ausgaben (netto). Entspricht dem Überschuss in deiner EÜR für den gewählten Zeitraum.',
      delta: deltas.gewinn,
    },
    {
      key: 'marge',
      label: 'Gewinnmarge',
      wert: pct(kpis.gewinn_marge_prozent),
      farbe: kpis.gewinn_marge_prozent < 0 ? TEXT_NEGATIV : undefined,
      tooltip: 'Anteil des Gewinns an den Einnahmen in Prozent. Je höher, desto effizienter wirtschaftest du.',
      delta: deltas.marge,
    },
  ]
  return { liste, vergleich: vp?.label ?? null }
}

// ── Hauptseite ─────────────────────────────────────────────────────────────────

export function CockpitPage() {
  const mxAuto = useMxAuto()
  const zr = useZeitraum()
  const [auswahl, setAuswahl] = useState<KpiKey>('einnahmen')

  const { data, isLoading, error } = useQuery<CockpitDaten>({
    queryKey: ['cockpit', zr.art, zr.wert],
    queryFn: () => getCockpit(zr.art, zr.wert),
    staleTime: 60_000,
  })

  const kz = useMemo(() => (data ? kennzahlen(data) : null), [data])
  const aktiv = kz?.liste.find((k) => k.key === auswahl) ?? kz?.liste[0]

  return (
    <div className={cn('w-full max-w-5xl px-6 pt-8 pb-6', mxAuto)}>

      {/* Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-5xl font-normal tracking-tight text-foreground">Cockpit</h1>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            Alle Beträge netto (ohne Umsatzsteuer)
            <InfoTooltip text="Netto bedeutet: ohne Umsatzsteuer. Die USt, die du auf Rechnungen ausweist, gehört dem Finanzamt – sie ist kein Gewinn. Hier siehst du deinen tatsächlichen Umsatz und Gewinn." />
          </div>
        </div>

        {/* Zeitraum-Wahl */}
        <div className="flex flex-wrap items-center gap-2">
          {zr.art === 'monat' && (
            <SelectFeld
              aria-label="Monat"
              value={zr.monat}
              onChange={e => zr.setMonat(Number(e.target.value))}
              className="w-24"
            >
              {MONATE_DE.map((m, i) => (
                <option key={i + 1} value={i + 1}>{m}</option>
              ))}
            </SelectFeld>
          )}

          {zr.art === 'quartal' && (
            <SelectFeld
              aria-label="Quartal"
              value={zr.quartal}
              onChange={e => zr.setQuartal(Number(e.target.value))}
              className="w-40"
            >
              <option value={1}>Q1 (Jan–Mär)</option>
              <option value={2}>Q2 (Apr–Jun)</option>
              <option value={3}>Q3 (Jul–Sep)</option>
              <option value={4}>Q4 (Okt–Dez)</option>
            </SelectFeld>
          )}

          <SelectFeld
            aria-label="Jahr"
            value={zr.jahr}
            onChange={e => zr.setJahr(Number(e.target.value))}
            className="w-24"
          >
            {zr.jahre.map(j => <option key={j} value={j}>{j}</option>)}
          </SelectFeld>

          <SegmentTabs<Zeitraum>
            value={zr.art}
            onChange={zr.setArt}
            aria-label="Zeitraum"
            tabs={[
              { value: 'monat', label: 'Monat', icon: Calendar01Icon },
              { value: 'quartal', label: 'Quartal', icon: Calendar03Icon },
              { value: 'jahr', label: 'Jahr', icon: Calendar04Icon },
            ]}
          />
        </div>
      </div>

      {isLoading && (
        <div className="py-16 text-center text-sm text-muted-foreground">Lade Auswertung…</div>
      )}
      {error && (
        <div className="py-16 text-center text-sm text-red-600 dark:text-red-400">Fehler beim Laden der Daten</div>
      )}

      {data && kz && aktiv && (
        <div className="space-y-6">

          {/* KPI-Kacheln – die gewählte Kachel steuert das Diagramm */}
          <MetricPanel>
            <MetricPanelToggleGroup<KpiKey>
              aria-label="Kennzahl im Diagramm"
              value={aktiv.key}
              onValueChange={setAuswahl}
              columns={4}
            >
              {kz.liste.map(k => (
                <MetricPanelItem key={k.key}>
                  <MetricPanelToggle value={k.key}>{k.label}</MetricPanelToggle>
                  <MetricPanelContent>
                    <MetricPanelValue className={k.farbe}>{k.wert}</MetricPanelValue>
                    {k.delta && (
                      <MetricPanelDelta title={`ggü. ${kz.vergleich}`}>
                        <TrendBadge tone={k.delta.tone}>{k.delta.text}</TrendBadge>
                      </MetricPanelDelta>
                    )}
                  </MetricPanelContent>
                </MetricPanelItem>
              ))}
            </MetricPanelToggleGroup>
            <MetricPanelChart aria-label={`${aktiv.label} – Jahresverlauf ${zr.jahr}`}>
              <MetricPanelChartHeader>
                <MetricPanelChartTitle className="flex items-center gap-1">
                  {aktiv.label} – Jahresverlauf {zr.jahr}
                  <InfoTooltip text={aktiv.tooltip} />
                </MetricPanelChartTitle>
                <MetricPanelChartAction className="text-xs text-muted-foreground">
                  {kz.vergleich ? `Veränderung ggü. ${kz.vergleich}` : data.zeitraum_label}
                </MetricPanelChartAction>
              </MetricPanelChartHeader>
              <KpiVerlauf kennzahl={aktiv.key} balken={data.monatsbalken} label={aktiv.label} />
            </MetricPanelChart>
          </MetricPanel>

          <OffeneAnschaffungenHinweis
            liste={data.offene_anschaffungen?.filter((o) => {
              const m = Number(o.datum.slice(5, 7))
              return zr.art === 'jahr' || (zr.art === 'monat' ? m === zr.monat : Math.ceil(m / 3) === zr.quartal)
            })}
          />

          {/* Einnahmen/Ausgaben im Vergleich + Donut */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

            <TitleCard
              heading="Einnahmen & Ausgaben"
              headingAs="h2"
              icon={<HugeiconsIcon icon={ChartColumnIcon} />}
              action={
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: FARBE.einnahmen }} />Einnahmen</span>
                  <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: FARBE.ausgaben }} />Ausgaben</span>
                </div>
              }
            >
              <div className="text-muted-foreground">
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={data.monatsbalken} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid {...RASTER} vertical={false} />
                    <XAxis dataKey="monat" tick={ACHSE_TICK} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={achse} tick={ACHSE_TICK} axisLine={false} tickLine={false} width={44} />
                    <RechartsTip cursor={{ fill: 'currentColor', fillOpacity: 0.06 }} content={(p) => <ChartTooltip {...p} />} />
                    <Bar dataKey="einnahmen" name="Einnahmen" fill={FARBE.einnahmen} radius={[3, 3, 0, 0]}>
                      {data.monatsbalken.map((entry, i) => (
                        <Cell key={i} fill={FARBE.einnahmen} fillOpacity={entry.in_periode ? 1 : 0.3} />
                      ))}
                    </Bar>
                    <Bar dataKey="ausgaben" name="Ausgaben" fill={FARBE.ausgaben} radius={[3, 3, 0, 0]}>
                      {data.monatsbalken.map((entry, i) => (
                        <Cell key={i} fill={FARBE.ausgaben} fillOpacity={entry.in_periode ? 1 : 0.3} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </TitleCard>

            <TitleCard
              heading="Ausgaben nach Kategorie"
              headingAs="h2"
              icon={<HugeiconsIcon icon={PieChartIcon} />}
            >
              {data.ausgaben_kategorien.length === 0 ? (
                <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
                  Keine Ausgaben im gewählten Zeitraum
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <ResponsiveContainer width={160} height={200}>
                    <PieChart>
                      <Pie
                        data={data.ausgaben_kategorien}
                        dataKey="betrag"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={72}
                        strokeWidth={0}
                      >
                        {data.ausgaben_kategorien.map((_, i) => (
                          <Cell key={i} fill={DONUT_FARBEN[i % DONUT_FARBEN.length]} />
                        ))}
                      </Pie>
                      <RechartsTip content={(p) => <ChartTooltip {...p} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {data.ausgaben_kategorien.slice(0, 8).map((k, i) => (
                      <div key={k.name} className="flex items-center gap-2 text-xs">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ background: DONUT_FARBEN[i % DONUT_FARBEN.length] }}
                        />
                        <span className="flex-1 truncate text-foreground">{k.name}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">{eur(k.betrag)}</span>
                      </div>
                    ))}
                    {data.ausgaben_kategorien.length > 8 && (
                      <p className="pl-4 text-xs text-muted-foreground">
                        + {data.ausgaben_kategorien.length - 8} weitere
                      </p>
                    )}
                  </div>
                </div>
              )}
            </TitleCard>
          </div>

          {/* Einnahmen nach USt-Satz */}
          {data.einnahmen_nach_ust.length > 0 && (
            <TitleCard
              heading="Einnahmen nach Umsatzsteuersatz"
              headingAs="h2"
              icon={<HugeiconsIcon icon={PercentIcon} />}
              action={<InfoTooltip align="right" text="Zeigt welcher Anteil deiner Einnahmen mit welchem USt-Satz versteuert wird. Relevant für die UStVA." />}
              contentClassName="p-0"
            >
              <UStRaster saetze={data.einnahmen_nach_ust} />
            </TitleCard>
          )}

          {/* Detailtabelle */}
          <KategorienTabelle
            einnahmen={data.einnahmen_nach_ust.reduce((s, u) => s + u.betrag, 0)}
            ausgaben_kategorien={data.ausgaben_kategorien}
            zeitraum_label={data.zeitraum_label}
          />

        </div>
      )}
    </div>
  )
}

// ── Verlauf der gewählten Kennzahl ─────────────────────────────────────────────

function KpiVerlauf({ kennzahl, balken, label }: { kennzahl: KpiKey; balken: CockpitMonatsbalken[]; label: string }) {
  if (kennzahl === 'marge') {
    const reihe = balken.map((b) => ({ monat: b.monat, marge: marge(b.einnahmen, b.gewinn) }))
    return (
      <div className="text-muted-foreground">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={reihe} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...RASTER} vertical={false} />
            <XAxis dataKey="monat" tick={ACHSE_TICK} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v: number) => `${v} %`} tick={ACHSE_TICK} axisLine={false} tickLine={false} width={48} />
            <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.4} />
            <RechartsTip content={(p) => <ChartTooltip {...p} format={pct} />} />
            <Line
              type="monotone"
              dataKey="marge"
              name={label}
              stroke={FARBE.marge}
              strokeWidth={2}
              connectNulls
              dot={{ r: 3, fill: FARBE.marge }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    )
  }

  const farbe = (b: CockpitMonatsbalken) =>
    kennzahl === 'gewinn' ? (b.gewinn >= 0 ? FARBE.gewinn : FARBE.verlust) : FARBE[kennzahl]

  return (
    <div className="text-muted-foreground">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={balken} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...RASTER} vertical={false} />
          <XAxis dataKey="monat" tick={ACHSE_TICK} axisLine={false} tickLine={false} />
          <YAxis tickFormatter={achse} tick={ACHSE_TICK} axisLine={false} tickLine={false} width={48} />
          {kennzahl === 'gewinn' && <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.4} />}
          <RechartsTip cursor={{ fill: 'currentColor', fillOpacity: 0.06 }} content={(p) => <ChartTooltip {...p} />} />
          <Bar dataKey={kennzahl} name={label} fill={FARBE[kennzahl === 'gewinn' ? 'gewinn' : kennzahl]} radius={[3, 3, 0, 0]}>
            {balken.map((b, i) => (
              <Cell key={i} fill={farbe(b)} fillOpacity={b.in_periode ? 1 : 0.3} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Einnahmen nach USt-Satz ────────────────────────────────────────────────────

function UStRaster({ saetze }: { saetze: { satz: string; betrag: number }[] }) {
  const gesamt = saetze.reduce((s, u) => s + u.betrag, 0)
  return (
    <div className="@container/metric-panel">
      <MetricPanelGrid columns={3} className="pb-0">
        {saetze.map(u => (
          <MetricPanelItem key={u.satz}>
            <MetricPanelLabel>{u.satz}</MetricPanelLabel>
            <MetricPanelContent>
              <MetricPanelValue className={cn('text-xl @4xl/metric-panel:text-2xl', TEXT_POSITIV)}>
                {eur(u.betrag)}
              </MetricPanelValue>
              {gesamt !== 0 && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {pct((u.betrag / gesamt) * 100)}
                </span>
              )}
            </MetricPanelContent>
          </MetricPanelItem>
        ))}
      </MetricPanelGrid>
    </div>
  )
}

// ── Detailtabelle ──────────────────────────────────────────────────────────────

type DetailZeile = { id: string; art: 'einnahme' | 'ausgabe'; name: string; betrag: number }

function KategorienTabelle({
  einnahmen,
  ausgaben_kategorien,
  zeitraum_label,
}: {
  einnahmen: number
  ausgaben_kategorien: { name: string; betrag: number }[]
  zeitraum_label: string
}) {
  const [offen, setOffen] = useState(false)

  const ausgaben_gesamt = ausgaben_kategorien.reduce((s, k) => s + k.betrag, 0)
  const gewinn = einnahmen - ausgaben_gesamt
  const anteil = (v: number) => (einnahmen > 0 ? ((v / einnahmen) * 100).toFixed(1).replace('.', ',') + ' %' : '—')

  const zeilen: DetailZeile[] = [
    { id: 'einnahmen', art: 'einnahme', name: 'Betriebseinnahmen gesamt', betrag: einnahmen },
    ...ausgaben_kategorien.map((k) => ({ id: `ausgabe-${k.name}`, art: 'ausgabe' as const, name: k.name, betrag: k.betrag })),
  ]

  const spalten: TableColumn<DetailZeile>[] = [
    {
      key: 'name',
      header: 'Kategorie',
      sortable: true,
      cell: (z) => <span className={cn(z.art === 'einnahme' && 'font-medium')}>{z.name}</span>,
    },
    {
      key: 'art',
      header: 'Art',
      width: '120px',
      collapsePriority: 1,
      cell: (z) => (
        <Badge size="sm" variant={z.art === 'einnahme' ? 'success' : 'destructive'}>
          {z.art === 'einnahme' ? 'Einnahme' : 'Ausgabe'}
        </Badge>
      ),
    },
    {
      key: 'betrag',
      header: 'Betrag (netto)',
      hint: 'ohne MwSt',
      align: 'right',
      width: '160px',
      sortable: true,
      cell: (z) => (
        <span className={cn('tabular-nums', z.art === 'einnahme' && cn('font-medium', TEXT_POSITIV))}>{eur(z.betrag)}</span>
      ),
    },
    {
      key: 'anteil',
      header: 'Anteil',
      align: 'right',
      width: '100px',
      sortable: true,
      sortValue: (z) => z.betrag,
      cell: (z) => <span className="tabular-nums text-muted-foreground">{z.art === 'einnahme' ? (einnahmen > 0 ? '100 %' : '—') : anteil(z.betrag)}</span>,
    },
  ]

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-medium text-foreground">Detailansicht – {zeitraum_label}</h2>
        <Button variant="ghost" size="sm" onClick={() => setOffen(v => !v)} aria-expanded={offen}>
          {offen ? 'Ausblenden' : 'Einblenden'}
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            className={cn('transition-transform duration-200', offen && 'rotate-180')}
          />
        </Button>
      </div>

      {offen && (
        <DataTable<DetailZeile>
          data={zeilen}
          columns={spalten}
          getRowId={(z) => z.id}
          rowSizing="content"
          autoHeight
          height={240}
          isRowPinned={(z) => z.art === 'einnahme'}
          emptyState={<p className="p-8 text-center text-sm text-muted-foreground">Keine Daten im gewählten Zeitraum</p>}
          footer={
            <div className="flex w-full flex-wrap items-center justify-end gap-x-6 gap-y-1 text-sm">
              <span className="text-muted-foreground">
                Ausgaben gesamt{' '}
                <span className={cn('font-medium tabular-nums', TEXT_NEGATIV)}>{eur(ausgaben_gesamt)}</span>
                <span className="ml-1.5 tabular-nums">({anteil(ausgaben_gesamt)})</span>
              </span>
              <span className="font-semibold text-foreground">
                Gewinn / Verlust{' '}
                <span className={cn('tabular-nums', gewinn >= 0 ? TEXT_POSITIV : TEXT_NEGATIV)}>{eur(gewinn)}</span>
                <span className={cn('ml-1.5 tabular-nums', gewinn >= 0 ? TEXT_POSITIV : TEXT_NEGATIV)}>({anteil(gewinn)})</span>
              </span>
            </div>
          }
        />
      )}
    </section>
  )
}
